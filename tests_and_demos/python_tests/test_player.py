# all test code was created with the help of tools

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "app"))

import hashlib
import tempfile
import time
import unittest
from pathlib import Path

import mido

from player import Player


# records what the player sends instead of moving real keys
class FakeBoard:
    def __init__(self):
        self.connected = True
        self.first_note = 21
        self.last_note = 36
        self.sent = []
        self.lose_connection = False

    def note_on(self, note, velocity):
        if self.lose_connection:
            raise ConnectionError("Lost the board")
        self.sent.append("ON " + str(note) + " " + str(velocity))

    def note_off(self, note):
        self.sent.append("OFF " + str(note))

    def all_off(self):
        self.sent.append("ALLOFF")

    def ping(self):
        self.sent.append("PING")
        return "PONG"

    def plays(self, note):
        return self.first_note <= note <= self.last_note

    def pedal(self, down):
        if down:
            self.sent.append("PEDAL 1")
        else:
            self.sent.append("PEDAL 0")


# makes a midi file from the notes and pedal changes in the test
def write_song(path, events):
    song = mido.MidiFile()
    track = mido.MidiTrack()
    for kind, note, ticks in events:
        if kind == "pedal":
            track.append(mido.Message("control_change", control=64, value=note, time=ticks))
        else:
            track.append(mido.Message(kind, note=note, velocity=64, time=ticks))
    song.tracks.append(track)
    song.save(path)
    return hashlib.sha256(path.read_bytes()).hexdigest()


class PlayerTests(unittest.TestCase):

    # creates a player that sends notes to a fake board
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.folder = Path(self.temp.name)
        self.board = FakeBoard()
        self.player = Player(self.board)

    def tearDown(self):
        self.player.stop()
        self.temp.cleanup()

    # plays the test song and waits for it to finish
    def play_and_wait(self, events):
        path = self.folder / "song.mid"
        sha = write_song(path, events)
        self.player.play(path, sha, "Test Song")
        self.player.thread.join(10)

    def test_tc_p04_plays_in_order_then_releases(self):
        self.play_and_wait([
            ("note_on", 30, 0), ("note_off", 30, 48),
            ("note_on", 32, 0), ("note_off", 32, 48),
        ])
        self.assertEqual(self.board.sent, ["ON 30 64", "OFF 30", "ON 32 64", "OFF 32", "ALLOFF"])
        self.assertEqual(self.player.status()["state"], "idle")

    def test_out_of_range_notes_skipped(self):
        self.play_and_wait([("note_on", 60, 0), ("note_on", 22, 10), ("note_off", 60, 10), ("note_off", 22, 10)])
        self.assertEqual(self.board.sent, ["ON 22 64", "OFF 22", "ALLOFF"])

    def test_long_rest_sends_ping(self):
        self.play_and_wait([("note_on", 30, 0), ("note_off", 30, 1150)])
        self.assertIn("PING", self.board.sent)
        self.assertEqual(self.board.sent[-2:], ["OFF 30", "ALLOFF"])

    def test_tc_p07_stop_releases_and_sends_nothing_more(self):
        path = self.folder / "song.mid"
        sha = write_song(path, [("note_on", 30, 0), ("note_off", 30, 2880)])
        self.player.play(path, sha, "Long")
        time.sleep(0.3)
        self.player.stop()
        self.assertEqual(self.board.sent[-1], "ALLOFF")
        self.assertNotIn("OFF 30", self.board.sent)
        sent_at_stop = len(self.board.sent)
        time.sleep(0.6)
        self.assertEqual(len(self.board.sent), sent_at_stop)
        self.assertEqual(self.player.status()["state"], "idle")

    def test_tc_p05_pause_and_resume(self):
        path = self.folder / "song.mid"
        sha = write_song(path, [("note_on", 30, 0), ("note_off", 30, 384), ("note_on", 32, 0), ("note_off", 32, 48)])
        self.player.play(path, sha, "Pause Me")
        time.sleep(0.1)
        self.player.pause()
        self.assertEqual(self.player.status()["state"], "paused")
        self.assertEqual(self.board.sent, ["ON 30 64", "ALLOFF"])
        time.sleep(0.8)
        self.assertNotIn("ON 32 64", self.board.sent)
        self.player.resume()
        self.player.thread.join(10)
        self.assertEqual(self.board.sent.count("ON 30 64"), 1)
        self.assertEqual(self.board.sent.count("ON 32 64"), 1)
        self.assertEqual(self.board.sent[-1], "ALLOFF")

    def test_tc_r01_missing_or_changed_file_blocked(self):
        with self.assertRaises(ValueError):
            self.player.play(self.folder / "nope.mid", "abc", "Missing")
        path = self.folder / "song.mid"
        write_song(path, [("note_on", 30, 0)])
        with self.assertRaises(ValueError):
            self.player.play(path, "0" * 64, "Changed")
        bad = self.folder / "bad.mid"
        bad.write_bytes(b"not midi")
        with self.assertRaises(ValueError):
            self.player.play(bad, hashlib.sha256(b"not midi").hexdigest(), "Bad")
        self.assertEqual(self.board.sent, [])

    def test_needs_connected_board(self):
        self.board.connected = False
        path = self.folder / "song.mid"
        sha = write_song(path, [("note_on", 30, 0)])
        with self.assertRaises(ValueError):
            self.player.play(path, sha, "No Board")
        self.assertEqual(self.board.sent, [])

    def test_lost_board_shows_error(self):
        self.board.lose_connection = True
        self.play_and_wait([("note_on", 30, 0), ("note_off", 30, 48)])
        status = self.player.status()
        self.assertEqual(status["state"], "idle")
        self.assertEqual(status["error"], "Lost the board")

    def test_slow_board_doesnt_make_song_late(self):
        # adds a small delay to every note to see if the delays add up
        def slow_note_on(note, velocity):
            time.sleep(0.005)
            self.board.sent.append("ON " + str(note) + " " + str(velocity))
        self.board.note_on = slow_note_on
        events = []
        for i in range(40):
            events.append(("note_on", 30, 24))
        start = time.time()
        self.play_and_wait(events)
        self.assertLess(time.time() - start, 1.12)

    # starts a song so the test can use the controls while it plays
    def start_song(self, events, title="Song"):
        path = self.folder / "song.mid"
        sha = write_song(path, events)
        self.player.play(path, sha, title)

    def test_tc_p04_pedal_plays_in_order(self):
        self.play_and_wait([
            ("pedal", 127, 0), ("note_on", 30, 0), ("note_off", 30, 48),
            ("pedal", 100, 0), ("pedal", 30, 10), ("pedal", 0, 10),
        ])
        self.assertEqual(self.board.sent, ["PEDAL 1", "ON 30 64", "OFF 30", "PEDAL 0", "ALLOFF"])

    def test_pause_lets_go_of_pedal_and_resume_presses_it_again(self):
        self.start_song([("pedal", 127, 0), ("note_on", 30, 0), ("note_off", 30, 384), ("note_on", 32, 0), ("note_off", 32, 48)])
        time.sleep(0.1)
        self.player.pause()
        self.assertEqual(self.board.sent, ["PEDAL 1", "ON 30 64", "ALLOFF"])
        self.player.resume()
        self.player.thread.join(10)
        self.assertEqual(self.board.sent[3], "PEDAL 1")
        self.assertEqual(self.board.sent.count("ON 30 64"), 1)
        self.assertEqual(self.board.sent[-1], "ALLOFF")

    def test_pings_even_when_notes_never_stop(self):
        events = []
        for i in range(60):
            events.append(("note_on", 30, 24))
        self.play_and_wait(events)
        self.assertGreaterEqual(self.board.sent.count("PING"), 2)

    def test_tc_p06_double_speed(self):
        self.assertEqual(self.player.status()["speed"], 1.0)
        self.player.set_speed(2.0)
        start = time.time()
        self.play_and_wait([("note_on", 30, 0), ("note_off", 30, 960)])
        self.assertLess(time.time() - start, 0.8)
        self.assertGreater(time.time() - start, 0.4)
        notes = [line for line in self.board.sent if line != "PING"]
        self.assertEqual(notes, ["ON 30 64", "OFF 30", "ALLOFF"])
        self.assertEqual(self.player.status()["speed"], 2.0)

    def test_tc_r07_bad_speed_rejected(self):
        for speed in [0.4, 2.1, 0, -1, float("nan"), float("inf")]:
            with self.assertRaises(ValueError):
                self.player.set_speed(speed)
        self.assertEqual(self.player.speed, 1.0)

    def test_tc_p06_seek_skips_ahead(self):
        self.start_song([("note_on", 30, 0), ("note_off", 30, 480), ("note_on", 32, 0),
                         ("note_off", 32, 480), ("note_on", 34, 0), ("note_off", 34, 48)])
        time.sleep(0.1)
        self.player.seek(0.9)
        self.assertEqual(self.player.status()["position"], 0.9)
        self.player.thread.join(10)
        self.assertNotIn("ON 32 64", self.board.sent)
        self.assertEqual(self.board.sent.count("ON 30 64"), 1)
        on_34 = self.board.sent.index("ON 34 64")
        self.assertLess(on_34, self.board.sent.index("OFF 34"))
        self.assertEqual(self.board.sent[-1], "ALLOFF")

    def test_tc_r08_seek_while_paused_stays_silent(self):
        self.start_song([("note_on", 30, 0), ("note_off", 30, 480), ("note_on", 32, 0),
                         ("note_off", 32, 480), ("note_on", 34, 0), ("note_off", 34, 48)])
        time.sleep(0.1)
        self.player.pause()
        self.player.seek(0.9)
        time.sleep(0.5)
        self.assertEqual(self.player.status()["state"], "paused")
        self.assertEqual([line for line in self.board.sent if line.startswith("ON")], ["ON 30 64"])
        self.player.resume()
        self.player.thread.join(10)
        self.assertIn("ON 34 64", self.board.sent)
        self.assertNotIn("ON 32 64", self.board.sent)

    # checks if jumping into a held pedal puts it back down
    def test_seek_catches_up_the_pedal(self):
        self.start_song([("pedal", 127, 0), ("note_on", 30, 0), ("note_off", 30, 480), ("note_on", 32, 0), ("note_off", 32, 48)])
        time.sleep(0.05)
        self.player.seek(0.4)
        self.player.thread.join(10)
        after_seek = self.board.sent[self.board.sent.index("ALLOFF") + 1:]
        self.assertEqual(after_seek, ["PEDAL 1", "OFF 30", "ON 32 64", "OFF 32", "ALLOFF"])

    def test_tc_r07_bad_seek_rejected(self):
        with self.assertRaises(ValueError):
            self.player.seek(1)
        self.start_song([("note_on", 30, 0), ("note_off", 30, 960)])
        for seconds in [-1, 5, float("nan")]:
            with self.assertRaises(ValueError):
                self.player.seek(seconds)
        self.assertEqual(self.player.status()["state"], "playing")


if __name__ == "__main__":
    unittest.main()
