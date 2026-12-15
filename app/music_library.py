
import csv
import hashlib
import io
import sqlite3
import unicodedata
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

import mido

BATCH_SIZE = 500

MAX_UPLOAD_BYTES = 2 * 1024 * 1024

MAX_TEXT = 120


# cleans up extra spaces and removes characters you cant print
def clean_text(text):
    text = " ".join(str(text).split())
    return "".join(c for c in text if c.isprintable())


# ignores accents when sorting by last name
def surname_key(name):
    plain = unicodedata.normalize("NFKD", name)
    plain = "".join(c for c in plain if c.isalpha() or c == " ").lower()
    words = plain.split()
    if len(words) == 0:
        return ("", plain)
    return (words[-1], plain)


@dataclass
class MusicItem:
    music_id: int
    source_kind: str
    relative_path: str
    title: str
    composer: str | None
    duration_seconds: float | None
    sha256: str | None
    added_at: str


class MusicLibrary:

    # opens the database and creates the song table if needed
    def __init__(self, db_path, library_folder, personal_folder):
        self.library_folder = Path(library_folder)
        self.personal_folder = Path(personal_folder)
        self.personal_folder.mkdir(parents=True, exist_ok=True)

        Path(db_path).parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(db_path)
        self.conn.row_factory = sqlite3.Row

        self.conn.executescript("""
            CREATE TABLE IF NOT EXISTS music_item (
                music_id INTEGER PRIMARY KEY,
                source_kind TEXT NOT NULL CHECK (source_kind IN ('library', 'personal')),
                relative_path TEXT NOT NULL,
                title TEXT NOT NULL,
                composer TEXT,
                duration_seconds REAL,
                sha256 TEXT,
                added_at TEXT NOT NULL,
                UNIQUE (source_kind, relative_path)
            );
            CREATE INDEX IF NOT EXISTS idx_music_title ON music_item(title);
            CREATE INDEX IF NOT EXISTS idx_music_composer ON music_item(composer);
            CREATE INDEX IF NOT EXISTS idx_music_sha256 ON music_item(sha256);
        """)

    def close(self):
        self.conn.close()

    def load_index(self, csv_path):
        if not Path(csv_path).exists():
            print("Warning: couldn't find", csv_path, "so the library is empty")
            return 0

        # clears songs with no length so they get checked again
        with self.conn:
            self.conn.execute("DELETE FROM music_item WHERE source_kind = 'library' AND duration_seconds IS NULL")
        rows = self.conn.execute(
            "SELECT relative_path FROM music_item WHERE source_kind = 'library'"
        ).fetchall()
        already_have = set(row["relative_path"] for row in rows)

        added = 0
        with self.conn, open(csv_path, newline="", encoding="utf-8-sig") as file:
            # loops through each song in the csv
            for row in csv.DictReader(file):
                path = row["library_path"]
                if path in already_have:
                    continue

                full_path = self.library_folder / path
                if not full_path.exists():
                    print("Warning: missing file, skipping", path)
                    continue

                data = full_path.read_bytes()
                sha256 = hashlib.sha256(data).hexdigest()

                try:
                    length = mido.MidiFile(full_path).length
                except Exception:
                    print("Warning: invalid MIDI file, skipping", path)
                    continue

                self.conn.execute(
                    "INSERT INTO music_item (source_kind, relative_path, title, composer, "
                    "duration_seconds, sha256, added_at) VALUES ('library', ?, ?, ?, ?, ?, ?)",
                    (path, row["piece"], row["composer"], length, sha256,
                     datetime.now().isoformat(timespec="seconds")),
                )
                added += 1
                # saves the songs in batches as they load
                if added % BATCH_SIZE == 0:
                    self.conn.commit()
                    print("Loaded", added, "songs so far...")
        return added

    # looks for the search text anywhere in the title or composer
    def make_where(self, text):
        text = text.strip()
        if text == "":
            return "", []
        pattern = "%" + text + "%"
        return " WHERE title LIKE ? OR composer LIKE ?", [pattern, pattern]

    def search(self, text, limit=200):
        where, params = self.make_where(text)
        rows = self.conn.execute(
            "SELECT * FROM music_item" + where + " ORDER BY composer, title LIMIT ?",
            params + [limit],
        ).fetchall()
        return [MusicItem(**dict(row)) for row in rows]

    # counts all the matches even if the page only shows the first 200
    def count(self, text):
        where, params = self.make_where(text)
        return self.conn.execute("SELECT COUNT(*) FROM music_item" + where, params).fetchone()[0]

    def get(self, music_id):
        row = self.conn.execute("SELECT * FROM music_item WHERE music_id = ?", [music_id]).fetchone()
        if row is None:
            return None
        return MusicItem(**dict(row))

    def personal(self):
        rows = self.conn.execute(
            "SELECT * FROM music_item WHERE source_kind = 'personal' ORDER BY title"
        ).fetchall()
        return [MusicItem(**dict(row)) for row in rows]

    def edit(self, music_id, title, composer):
        song = self.get(music_id)
        if song is None:
            raise ValueError("Couldn't find that song")
        # only lets you rename songs you uploaded
        if song.source_kind != "personal":
            raise ValueError("Only your own MIDI files can be edited")
        title = clean_text(title or "")
        composer = clean_text(composer or "")
        if title == "":
            raise ValueError("The title can't be empty")
        if len(title) > MAX_TEXT or len(composer) > MAX_TEXT:
            raise ValueError("Keep the title and composer under " + str(MAX_TEXT) + " characters")
        if composer == "":
            composer = None
        with self.conn:
            self.conn.execute(
                "UPDATE music_item SET title = ?, composer = ? WHERE music_id = ?",
                (title, composer, music_id),
            )
        return self.get(music_id)

    def composers(self):
        rows = self.conn.execute(
            "SELECT composer, COUNT(*) AS songs FROM music_item WHERE source_kind = 'library' "
            "AND composer IS NOT NULL AND composer NOT LIKE '[%' GROUP BY composer"
        ).fetchall()
        counts = {}
        # adds up the songs for each composer
        for row in rows:
            # groups songs under the name before the dash
            name = row["composer"].split(" — ")[0].strip()
            if name != "":
                counts[name] = counts.get(name, 0) + row["songs"]
        names = sorted(counts, key=surname_key)
        return [{"name": name, "songs": counts[name]} for name in names]

    # includes songs with an arranger after the composers name
    def by_composer(self, name):
        rows = self.conn.execute(
            "SELECT * FROM music_item WHERE source_kind = 'library' "
            "AND (composer = ? OR substr(composer, 1, ?) = ?) ORDER BY title",
            (name, len(name) + 3, name + " — "),
        ).fetchall()
        return [MusicItem(**dict(row)) for row in rows]

    # picks the right folder for library songs and uploads
    def file_path(self, song):
        if song.source_kind == "personal":
            return self.personal_folder / song.relative_path
        return self.library_folder / song.relative_path

    # checks the file before adding it to your songs
    def add(self, name, data):
        name = Path(name).name.strip()
        if Path(name).suffix.lower() not in (".mid", ".midi"):
            raise ValueError("Please pick a .mid or .midi file")
        title = Path(name).stem.replace("_", " ").strip()
        if title == "":
            raise ValueError("The file needs a name")

        if len(data) == 0:
            raise ValueError("The file is empty")
        if len(data) > MAX_UPLOAD_BYTES:
            raise ValueError("The file is too big (2 MB max)")

        try:
            song = mido.MidiFile(file=io.BytesIO(data))
            length = song.length
            # checks that the song actually plays a note
            has_notes = any(m.type == "note_on" and m.velocity > 0 for m in song)
        except Exception:
            raise ValueError("The file isn't a valid MIDI file")
        if not has_notes:
            raise ValueError("The MIDI file has no notes in it")

        sha256 = hashlib.sha256(data).hexdigest()
        row = self.conn.execute(
            "SELECT 1 FROM music_item WHERE source_kind = 'personal' AND relative_path = ?",
            (name,),
        ).fetchone()
        if row:
            raise ValueError("You already have a song with that file name")
        # catches duplicate files even if the names are different
        row = self.conn.execute(
            "SELECT title FROM music_item WHERE sha256 = ?", (sha256,)
        ).fetchone()
        if row:
            raise ValueError("That song is already in the library as '" + row["title"] + "'")

        path = self.personal_folder / name
        if path.exists():
            raise ValueError("You already have a song with that file name")

        try:
            with self.conn:
                cursor = self.conn.execute(
                    "INSERT INTO music_item (source_kind, relative_path, title, composer, "
                    "duration_seconds, sha256, added_at) VALUES ('personal', ?, ?, NULL, ?, ?, ?)",
                    (name, title, length, sha256, datetime.now().isoformat(timespec="seconds")),
                )
                path.write_bytes(data)
        except Exception:
            # cleans up the file if the save failed
            if path.exists():
                path.unlink()
            raise

        row = self.conn.execute(
            "SELECT * FROM music_item WHERE music_id = ?", (cursor.lastrowid,)
        ).fetchone()
        return MusicItem(**dict(row))
