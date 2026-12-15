# all test code was created with the help of tools

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "app"))

import io
import sqlite3
import tempfile
import unittest
from pathlib import Path

import mido

import music_library
from music_library import MusicLibrary, MAX_UPLOAD_BYTES


# writes a short midi file for the library tests
def make_midi(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    song = mido.MidiFile()
    track = mido.MidiTrack()
    track.append(mido.Message("note_on", note=60, velocity=64, time=0))
    track.append(mido.Message("note_off", note=60, velocity=64, time=480))
    song.tracks.append(track)
    song.save(path)


# makes the file data an upload would send
def midi_bytes(note=60):
    song = mido.MidiFile()
    track = mido.MidiTrack()
    track.append(mido.Message("note_on", note=note, velocity=64, time=0))
    track.append(mido.Message("note_off", note=note, velocity=64, time=480))
    song.tracks.append(track)
    buffer = io.BytesIO()
    song.save(file=buffer)
    return buffer.getvalue()


class MusicLibraryTests(unittest.TestCase):

    # makes a temporary music library for each test
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        folder = Path(self.temp.name)
        self.lib_folder = folder / "lib"
        self.db_path = folder / "data" / "music.db"
        self.csv_path = folder / "index.csv"

        make_midi(self.lib_folder / "A-D/Claude Debussy/Clair de Lune.mid")
        make_midi(self.lib_folder / "Q-T/Scott Joplin/Maple Leaf Rag.mid")
        make_midi(self.lib_folder / "A-D/Antonín Dvořák/Humoresque.mid")
        (self.lib_folder / "A-D/Bad").mkdir(parents=True)
        (self.lib_folder / "A-D/Bad/Broken.mid").write_bytes(b"not midi")

        self.csv_path.write_text(
            "composer,piece,library_path\n"
            "Claude Debussy,Clair de Lune,A-D/Claude Debussy/Clair de Lune.mid\n"
            "Scott Joplin,Maple Leaf Rag,Q-T/Scott Joplin/Maple Leaf Rag.mid\n"
            "Antonín Dvořák,Humoresque,A-D/Antonín Dvořák/Humoresque.mid\n"
            "Bad,Broken,A-D/Bad/Broken.mid\n"
            "Gone,Missing,A-D/Gone/Missing.mid\n",
            encoding="utf-8-sig",
        )
        self.personal = folder / "personal"
        self.library = MusicLibrary(self.db_path, self.lib_folder, self.personal)

    def tearDown(self):
        self.library.close()
        self.temp.cleanup()

    def get_row(self, path):
        return self.library.conn.execute(
            "SELECT * FROM music_item WHERE relative_path = ?", (path,)
        ).fetchone()

    def test_tc_r10_data_survives_reopen(self):
        self.assertEqual(self.library.load_index(self.csv_path), 3)
        self.library.close()

        self.library = MusicLibrary(self.db_path, self.lib_folder, self.personal)
        count = self.library.conn.execute("SELECT COUNT(*) FROM music_item").fetchone()[0]
        self.assertEqual(count, 3)

        tables = self.library.conn.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
        ).fetchall()
        self.assertEqual([t[0] for t in tables], ["music_item"])

    def test_tc_r03_no_duplicates(self):
        self.assertEqual(self.library.load_index(self.csv_path), 3)
        self.assertEqual(self.library.load_index(self.csv_path), 0)

    def test_missing_file_skipped(self):
        self.library.load_index(self.csv_path)
        self.assertIsNone(self.get_row("A-D/Gone/Missing.mid"))

    def test_bad_midi_is_skipped(self):
        self.library.load_index(self.csv_path)
        broken = self.get_row("A-D/Bad/Broken.mid")
        self.assertIsNone(broken)

        debussy = self.get_row("A-D/Claude Debussy/Clair de Lune.mid")
        self.assertGreater(debussy["duration_seconds"], 0)

    def test_missing_csv_returns_zero(self):
        self.assertEqual(self.library.load_index("nope.csv"), 0)

    # checks what stays in the database if loading stops halfway
    def test_interrupted_load_keeps_finished_batches(self):
        (self.lib_folder / "A-D/Gone/Missing.mid").mkdir(parents=True)
        old_size = music_library.BATCH_SIZE
        music_library.BATCH_SIZE = 3
        try:
            with self.assertRaises(OSError):
                self.library.load_index(self.csv_path)
        finally:
            music_library.BATCH_SIZE = old_size
        self.assertEqual(self.library.count(""), 3)

        (self.lib_folder / "A-D/Gone/Missing.mid").rmdir()
        make_midi(self.lib_folder / "A-D/Gone/Missing.mid")
        self.assertEqual(self.library.load_index(self.csv_path), 1)

    def test_tc_p01_search_title_and_composer(self):
        self.library.load_index(self.csv_path)

        results = self.library.search("maple")
        self.assertEqual([song.title for song in results], ["Maple Leaf Rag"])

        self.assertEqual(self.library.search("DEBUSSY")[0].composer, "Claude Debussy")

        self.assertEqual(len(self.library.search("")), 3)
        self.assertEqual(len(self.library.search("   ")), 3)
        self.assertEqual(self.library.count(""), 3)
        self.assertEqual(self.library.count("rag"), 1)
        self.assertEqual(len(self.library.search("", limit=2)), 2)

    def test_tc_r02_code_like_text(self):
        self.library.load_index(self.csv_path)
        self.assertEqual(self.library.search("'; DROP TABLE music_item; --"), [])
        self.assertEqual(self.library.count(""), 3)

    def test_accented_search(self):
        self.library.load_index(self.csv_path)
        self.assertEqual(self.library.search("Dvořák")[0].title, "Humoresque")

    def test_search_order(self):
        self.library.load_index(self.csv_path)
        composers = [song.composer for song in self.library.search("")]
        self.assertEqual(composers, ["Antonín Dvořák", "Claude Debussy", "Scott Joplin"])

    def test_tc_p02_add_survives_restart(self):
        item = self.library.add("My Song.mid", midi_bytes())
        self.assertEqual(item.source_kind, "personal")
        self.assertEqual(item.title, "My Song")
        self.assertIsNone(item.composer)
        self.assertGreater(item.duration_seconds, 0)
        self.assertTrue((self.personal / "My Song.mid").exists())

        self.library.close()
        self.library = MusicLibrary(self.db_path, self.lib_folder, self.personal)
        self.assertEqual(self.library.search("my song")[0].music_id, item.music_id)

    def test_tc_r01_rejects_bad_files(self):
        no_notes = mido.MidiFile()
        no_notes.tracks.append(mido.MidiTrack([mido.MetaMessage("end_of_track", time=0)]))
        buffer = io.BytesIO()
        no_notes.save(file=buffer)

        bad_uploads = [
            ("x.mid", b""),
            ("x.mid", b"not midi"),
            ("x.txt", midi_bytes()),
            ("x.mid", b"0" * (MAX_UPLOAD_BYTES + 1)),
            ("x.mid", buffer.getvalue()),
        ]
        for name, data in bad_uploads:
            with self.assertRaises(ValueError):
                self.library.add(name, data)
            self.assertEqual(self.library.count(""), 0)
            self.assertEqual(list(self.personal.iterdir()), [])

    def test_tc_r02_name_stays_in_folder(self):
        item = self.library.add("../../evil.mid", midi_bytes())
        self.assertEqual(item.relative_path, "evil.mid")
        self.assertTrue((self.personal / "evil.mid").exists())

        item = self.library.add("'; DROP TABLE music_item; --.mid", midi_bytes(62))
        self.assertEqual(item.title, "'; DROP TABLE music item; --")
        self.assertEqual(self.library.count(""), 2)

    # checks for duplicates by file name and contents
    def test_tc_r03_duplicate_upload(self):
        self.library.add("a.mid", midi_bytes())
        with self.assertRaises(ValueError):
            self.library.add("a.mid", midi_bytes(62))
        with self.assertRaises(ValueError):
            self.library.add("b.mid", midi_bytes())
        self.assertEqual(self.library.count(""), 1)
        (self.personal / "old.mid").write_bytes(b"old")
        with self.assertRaises(ValueError):
            self.library.add("old.mid", midi_bytes(65))
        self.assertEqual((self.personal / "old.mid").read_bytes(), b"old")

    def test_uppercase_extension_ok(self):
        self.assertEqual(self.library.add("SONG.MID", midi_bytes()).title, "SONG")
        self.assertEqual(self.library.add("tune.midi", midi_bytes(64)).title, "tune")

    # checks that a failed upload leaves no song in the database
    def test_tc_r04_failed_save_rolls_back(self):
        self.personal.rmdir()
        self.personal.write_text("x")
        with self.assertRaises(OSError):
            self.library.add("a.mid", midi_bytes())
        self.assertEqual(self.library.count(""), 0)

    def test_blank_name_rejected(self):
        with self.assertRaises(ValueError):
            self.library.add(".mid", midi_bytes())
        with self.assertRaises(ValueError):
            self.library.add("   .mid", midi_bytes())

    def test_get_and_file_path(self):
        self.library.load_index(self.csv_path)
        song = self.library.search("maple")[0]
        self.assertEqual(self.library.get(song.music_id).title, "Maple Leaf Rag")
        self.assertTrue(self.library.file_path(song).exists())
        mine = self.library.add("Mine.mid", midi_bytes(70))
        self.assertEqual(self.library.file_path(mine), self.personal / "Mine.mid")
        self.assertIsNone(self.library.get(99999))

    def test_tc_m08_edit_my_song(self):
        mine = self.library.add("my_tune.mid", midi_bytes())
        song = self.library.edit(mine.music_id, "  Evening   Waltz ", "Malhar Shah")
        self.assertEqual(song.title, "Evening Waltz")
        self.assertEqual(song.composer, "Malhar Shah")
        self.assertEqual(song.relative_path, "my_tune.mid")
        self.assertTrue((self.personal / "my_tune.mid").exists())
        self.assertEqual(self.library.search("waltz")[0].music_id, mine.music_id)

        song = self.library.edit(mine.music_id, "Evening Waltz", "   ")
        self.assertIsNone(song.composer)

    def test_tc_m08_library_songs_are_protected(self):
        self.library.load_index(self.csv_path)
        song = self.library.search("maple")[0]
        with self.assertRaises(ValueError):
            self.library.edit(song.music_id, "New Name", "Someone")
        self.assertEqual(self.library.get(song.music_id).title, "Maple Leaf Rag")
        with self.assertRaises(ValueError):
            self.library.edit(99999, "New Name", "")

    def test_edit_checks_text(self):
        mine = self.library.add("a.mid", midi_bytes())
        for title, composer in [("", "x"), ("   ", "x"), ("x" * 121, ""), ("ok", "y" * 121), (None, "x")]:
            with self.assertRaises(ValueError):
                self.library.edit(mine.music_id, title, composer)
        self.assertEqual(self.library.get(mine.music_id).title, "a")
        song = self.library.edit(mine.music_id, "Line\none\ttwo\x00", None)
        self.assertEqual(song.title, "Line one two")
        self.assertEqual(len(self.library.edit(mine.music_id, "x" * 120, "").title), 120)

    def test_tc_r02_code_like_edits_are_just_text(self):
        mine = self.library.add("a.mid", midi_bytes())
        title = "Robert'); DROP TABLE music_item; --"
        song = self.library.edit(mine.music_id, title, "<script>alert(1)</script>")
        self.assertEqual(song.title, title)
        self.assertEqual(song.composer, "<script>alert(1)</script>")
        self.assertEqual(self.library.count(""), 1)

    def test_personal_list_only_has_my_songs(self):
        self.library.load_index(self.csv_path)
        self.library.add("b song.mid", midi_bytes(70))
        self.library.add("a song.mid", midi_bytes(72))
        self.assertEqual([song.title for song in self.library.personal()], ["a song", "b song"])


class ComposerTests(unittest.TestCase):

    # sets up songs to test how composers get sorted
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        folder = Path(self.temp.name)
        rows = [
            ("Franz Liszt", "La Campanella", "E-H/Liszt/a.mid"),
            ("Franz Liszt — Vladimir Horowitz", "Hungarian Rhapsody 2", "E-H/Liszt/b.mid"),
            ("Franz Lisztmann", "Fake", "E-H/Other/c.mid"),
            ("Antonín Dvořák", "Humoresque", "A-D/Dvorak/d.mid"),
            ("Claude Debussy", "Clair de Lune", "A-D/Debussy/e.mid"),
            ("[Composer Unknown] Jazz 1", "Mystery", "_Composer Unknown/f.mid"),
        ]
        lines = ["composer,piece,library_path"]
        for composer, piece, path in rows:
            make_midi(folder / "lib" / path)
            lines.append(composer + "," + piece + "," + path)
        (folder / "index.csv").write_text("\n".join(lines) + "\n", encoding="utf-8")
        self.library = MusicLibrary(folder / "music.db", folder / "lib", folder / "personal")
        self.library.load_index(folder / "index.csv")

    def tearDown(self):
        self.library.close()
        self.temp.cleanup()

    def test_composers_grouped_and_sorted_by_surname(self):
        composers = self.library.composers()
        self.assertEqual([c["name"] for c in composers], ["Claude Debussy", "Antonín Dvořák", "Franz Liszt", "Franz Lisztmann"])
        self.assertEqual(composers[2]["songs"], 2)

    def test_personal_songs_not_in_composers(self):
        mine = self.library.add("mine.mid", midi_bytes(70))
        self.library.edit(mine.music_id, "Mine", "Aaron Aardvark")
        self.assertNotIn("Aaron Aardvark", [c["name"] for c in self.library.composers()])

    def test_songs_by_composer(self):
        titles = [song.title for song in self.library.by_composer("Franz Liszt")]
        self.assertEqual(titles, ["Hungarian Rhapsody 2", "La Campanella"])
        self.assertEqual(self.library.by_composer("Nobody"), [])
        self.assertEqual(self.library.by_composer("%"), [])


if __name__ == "__main__":
    unittest.main()
