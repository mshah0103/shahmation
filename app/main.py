import os
import sqlite3
from pathlib import Path

from starlette.applications import Starlette
from starlette.responses import FileResponse, JSONResponse
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from key_setup import KeySetup
from music_library import MusicLibrary, MAX_UPLOAD_BYTES
from piano import Piano
from player import Player

STATIC = Path(__file__).parent / "static"
ROOT = Path(__file__).parent.parent
MIDI_FOLDER = ROOT / "ShahMation Midi Library"

library = MusicLibrary(ROOT / "data" / "music.db", MIDI_FOLDER, ROOT / "data" / "personal")
print("Added", library.load_index(MIDI_FOLDER / "LIBRARY_INDEX.csv"), "songs")

simulated = os.environ.get("SHAHMATION_SIM") == "1"
piano = Piano(simulated=simulated)
if simulated:
    print("Simulator mode: Connect will use the pretend boards")
player = Player(piano)
key_setup = KeySetup(piano, ROOT / "data" / "key_settings")


def song_json(song):
    return {
        "music_id": song.music_id,
        "title": song.title,
        "composer": song.composer,
        "duration_seconds": song.duration_seconds,
    }


def songs_json(found):
    song_list = []
    for song in found:
        song_list.append(song_json(song))
    return song_list


def error(message, status=400):
    return JSONResponse({"error": message}, status_code=status)


def read_int(request, name):
    try:
        return int(request.query_params.get(name, ""))
    except ValueError:
        raise ValueError("Type a whole number for " + name)


def read_float(request, name):
    try:
        return float(request.query_params.get(name, ""))
    except ValueError:
        raise ValueError("Type a number for " + name)


async def home(request):
    return FileResponse(STATIC / "index.html")


async def songs(request):
    text = request.query_params.get("q", "")
    try:
        found = library.search(text)
        total = library.count(text)
    except sqlite3.Error:
        return error("Music library is unavailable", 503)
    return JSONResponse({"total": total, "songs": songs_json(found)})


async def personal_songs(request):
    try:
        return JSONResponse({"songs": songs_json(library.personal())})
    except sqlite3.Error:
        return error("Music library is unavailable", 503)


async def upload(request):
    name = request.query_params.get("name", "")
    if int(request.headers.get("content-length", 0)) > MAX_UPLOAD_BYTES:
        return error("That file is too big (2 MB max)")
    data = await request.body()
    try:
        song = library.add(name, data)
    except ValueError as e:
        return error(str(e))
    except (OSError, sqlite3.Error):
        return error("Couldn't save the file", 503)
    return JSONResponse(song_json(song), status_code=201)


async def edit_song(request):
    try:
        music_id = read_int(request, "music_id")
    except ValueError as e:
        return error(str(e))
    try:
        details = await request.json()
        title = details["title"]
        composer = details["composer"]
    except (ValueError, KeyError, TypeError):
        return error("Send a title and a composer")
    try:
        song = library.edit(music_id, title, composer)
    except ValueError as e:
        return error(str(e))
    except sqlite3.Error:
        return error("Couldn't save the changes", 503)
    if player.music_id == music_id:
        player.title = song.title
    return JSONResponse(song_json(song))


async def composers(request):
    try:
        return JSONResponse({"composers": library.composers()})
    except sqlite3.Error:
        return error("Music library is unavailable", 503)


async def composer_songs(request):
    name = request.query_params.get("name", "")
    try:
        return JSONResponse({"songs": songs_json(library.by_composer(name))})
    except sqlite3.Error:
        return error("Music library is unavailable", 503)


def board_status(request):
    return JSONResponse(piano.info())


def board_connect(request):
    player.stop()
    try:
        piano.connect()
    except ConnectionError as e:
        return error(str(e), 503)
    return JSONResponse(piano.info())


def ready_for_setup():
    if not piano.connected:
        raise ValueError("Connect the boards first")
    if player.state != "idle":
        raise ValueError("Stop the song first")


def board_test(request):
    try:
        note = read_int(request, "note")
        ready_for_setup()
        piano.test_note(note)
    except ValueError as e:
        return error(str(e))
    except ConnectionError as e:
        return error(str(e), 503)
    return JSONResponse({"tested": note})


def panic(request):
    player.stop()
    piano.panic()
    return JSONResponse(piano.info())


def key_settings(request):
    try:
        note = read_int(request, "note")
        ready_for_setup()
        strike, hold = key_setup.read_key(note)
        board = piano.board_for(note)
    except ValueError as e:
        return error(str(e))
    except ConnectionError as e:
        return error(str(e), 503)
    return JSONResponse({"note": note, "board": board.board_number, "strike": strike, "hold": hold})


def key_test(request):
    try:
        note = read_int(request, "note")
        strike = read_int(request, "strike")
        hold = read_int(request, "hold")
        ready_for_setup()
        key_setup.test_key(note, strike, hold)
    except ValueError as e:
        return error(str(e))
    except ConnectionError as e:
        return error(str(e), 503)
    return JSONResponse({"tested": note})


def key_save(request):
    try:
        note = read_int(request, "note")
        ready_for_setup()
        name = key_setup.save_key(note)
    except ValueError as e:
        return error(str(e))
    except (ConnectionError, OSError) as e:
        return error(str(e), 503)
    return JSONResponse({"saved": piano.board_for(note).board_number, "file": name})


def pedal_settings(request):
    try:
        ready_for_setup()
        hold = key_setup.read_pedal()
    except ValueError as e:
        return error(str(e))
    except ConnectionError as e:
        return error(str(e), 503)
    return JSONResponse({"hold": hold})


def pedal_test(request):
    try:
        hold = read_int(request, "hold")
        ready_for_setup()
        key_setup.test_pedal(hold)
    except ValueError as e:
        return error(str(e))
    except ConnectionError as e:
        return error(str(e), 503)
    return JSONResponse({"tested": hold})


def pedal_save(request):
    try:
        ready_for_setup()
        name = key_setup.save_pedal()
    except ValueError as e:
        return error(str(e))
    except (ConnectionError, OSError) as e:
        return error(str(e), 503)
    return JSONResponse({"saved": 0, "file": name})


def player_status(request):
    return JSONResponse(player.status())


async def play(request):
    try:
        song = library.get(read_int(request, "music_id"))
    except (ValueError, sqlite3.Error):
        song = None
    if song is None:
        return error("Couldn't find that song")
    try:
        player.play(library.file_path(song), song.sha256, song.title, song.music_id)
    except ValueError as e:
        return error(str(e))
    return JSONResponse(player.status())


def pause(request):
    try:
        player.pause()
    except (ConnectionError, ValueError):
        pass
    return JSONResponse(player.status())


def resume(request):
    try:
        player.resume()
    except (ConnectionError, ValueError):
        pass
    return JSONResponse(player.status())


def stop(request):
    player.stop()
    return JSONResponse(player.status())


def seek(request):
    try:
        player.seek(read_float(request, "seconds"))
    except ValueError as e:
        return error(str(e))
    return JSONResponse(player.status())


def speed(request):
    try:
        player.set_speed(read_float(request, "value"))
    except ValueError as e:
        return error(str(e))
    return JSONResponse(player.status())


app = Starlette(routes=[
    Route("/", home),
    Route("/api/songs", songs),
    Route("/api/songs/personal", personal_songs),
    Route("/api/songs/upload", upload, methods=["POST"]),
    Route("/api/songs/edit", edit_song, methods=["POST"]),
    Route("/api/composers", composers),
    Route("/api/composer", composer_songs),
    Route("/api/board", board_status),
    Route("/api/board/connect", board_connect, methods=["POST"]),
    Route("/api/board/test", board_test, methods=["POST"]),
    Route("/api/panic", panic, methods=["POST"]),
    Route("/api/key", key_settings),
    Route("/api/key/test", key_test, methods=["POST"]),
    Route("/api/key/save", key_save, methods=["POST"]),
    Route("/api/pedal", pedal_settings),
    Route("/api/pedal/test", pedal_test, methods=["POST"]),
    Route("/api/pedal/save", pedal_save, methods=["POST"]),
    Route("/api/player", player_status),
    Route("/api/play", play, methods=["POST"]),
    Route("/api/pause", pause, methods=["POST"]),
    Route("/api/resume", resume, methods=["POST"]),
    Route("/api/stop", stop, methods=["POST"]),
    Route("/api/seek", seek, methods=["POST"]),
    Route("/api/speed", speed, methods=["POST"]),
    Mount("/static", StaticFiles(directory=STATIC), name="static"),
])
