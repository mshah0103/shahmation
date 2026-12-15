# all test code was created with the help of tools

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "app"))

import unittest

from board_connection import SIM_PROGRAM, SIM_SCREEN
from fake_port import FakePort
from piano import Piano


class PianoTests(unittest.TestCase):

    # sets up fake ports for the boards
    def setUp(self):
        self.ports = {}

        def open_port(name, baud, timeout=None, exclusive=False):
            if name == "busy":
                raise OSError("port is busy")
            port = FakePort(name, baud, timeout, exclusive)
            self.ports[name] = port
            return port

        self.piano = Piano(open_port=open_port)

    # skips the hello message so we can check what happened next
    def sent(self, name):
        return self.ports[name].lines[1:]

    def test_connects_every_board_in_order(self):
        self.piano.connect(["board2", "arduino", "master", "busy", "board1"])
        self.assertTrue(self.piano.connected)
        self.assertEqual([b.board_number for b in self.piano.boards], [0, 1, 2])
        self.assertTrue(self.ports["arduino"].closed)
        for name in ["board1", "board2", "master"]:
            self.assertEqual(self.ports[name].lines, ["HELLO"])
            self.assertTrue(self.ports[name].exclusive)
        info = self.piano.info()
        self.assertEqual((info["first_note"], info["last_note"]), (21, 52))
        self.assertTrue(info["pedal"])
        self.assertEqual(len(info["boards"]), 3)

    def test_no_boards_found(self):
        with self.assertRaises(ConnectionError):
            self.piano.connect(["arduino", "busy"])
        self.assertFalse(self.piano.connected)

    def test_tc_r05_two_boards_with_the_same_number(self):
        with self.assertRaises(ConnectionError):
            self.piano.connect(["board1", "copy1"])
        self.assertTrue(self.ports["board1"].closed)
        self.assertTrue(self.ports["copy1"].closed)
        self.assertFalse(self.piano.connected)

    # checks which board actually got each note
    def test_tc_r06_notes_go_to_the_right_board(self):
        self.piano.connect(["board1", "board2", "board6"])
        self.piano.note_on(30, 64)
        self.piano.note_on(40, 100)
        self.piano.note_off(108)
        self.assertEqual(self.sent("board1"), ["ON 30 64"])
        self.assertEqual(self.sent("board2"), ["ON 40 100"])
        self.assertEqual(self.sent("board6"), ["OFF 108"])
        self.assertTrue(self.piano.plays(52))
        self.assertFalse(self.piano.plays(60))
        with self.assertRaises(ValueError):
            self.piano.note_on(60, 64)

    def test_pedal_goes_to_the_master(self):
        self.piano.connect(["board1", "master"])
        self.piano.pedal(True)
        self.piano.pedal(False)
        self.assertEqual(self.sent("master"), ["PEDAL 1", "PEDAL 0"])
        self.assertEqual(self.sent("board1"), [])

    def test_pedal_skipped_without_master(self):
        self.piano.connect(["board1"])
        self.piano.pedal(True)
        self.assertEqual(self.sent("board1"), [])
        self.assertFalse(self.piano.info()["pedal"])

    def test_ping_and_all_off_reach_every_board(self):
        self.piano.connect(["board1", "board2", "master"])
        self.piano.ping()
        self.piano.all_off()
        for name in ["board1", "board2", "master"]:
            self.assertEqual(self.sent(name), ["PING", "ALLOFF"])

    def test_tc_h03_lost_board_needs_reconnect(self):
        self.piano.connect(["board1", "board2"])
        self.ports["board2"].silent = True
        with self.assertRaises(ConnectionError):
            self.piano.ping()
        self.assertFalse(self.piano.connected)
        self.piano.all_off()
        self.assertEqual(self.sent("board1"), ["PING", "ALLOFF"])
        with self.assertRaises(ConnectionError):
            self.piano.ping()

    def test_tc_p07_panic_turns_off_and_disconnects_every_board(self):
        self.piano.connect(["board1", "master"])
        self.piano.panic()
        for name in ["board1", "master"]:
            self.assertEqual(self.sent(name), ["ALLOFF"])
            self.assertTrue(self.ports[name].closed)
        self.assertFalse(self.piano.connected)
        self.assertEqual(self.piano.boards, [])

    def test_connect_again_drops_old_boards(self):
        self.piano.connect(["board1"])
        self.piano.connect(["board2"])
        self.assertTrue(self.ports["board1"].closed)
        self.assertEqual([b.board_number for b in self.piano.boards], [2])

    def test_one_note_test_uses_the_right_board(self):
        self.piano.connect(["board1", "board2"])
        self.piano.test_note(40)
        self.assertEqual(self.sent("board2"), ["ON 40 64", "OFF 40"])
        with self.assertRaises(ValueError):
            self.piano.test_note(90)

    def test_simulator_port_names(self):
        self.assertEqual(Piano(simulated=True).port_names(), ["sim0", "sim1", "sim2", "sim3", "sim4", "sim5", "sim6"])


@unittest.skipUnless(SIM_PROGRAM.exists(), "simulator not built")
class SimulatedPianoTests(unittest.TestCase):

    # creates a piano that uses the simulator
    def setUp(self):
        self.piano = Piano(simulated=True)

    def tearDown(self):
        self.piano.disconnect()

    # runs the keys and pedal together on the simulator
    def test_whole_piano_and_pedal(self):
        self.piano.connect()
        info = self.piano.info()
        self.assertEqual(len(info["boards"]), 7)
        self.assertEqual((info["first_note"], info["last_note"]), (21, 108))
        self.assertTrue(info["pedal"])
        self.assertEqual(self.piano.note_on(60, 100), "OK")
        self.assertEqual(self.piano.board_for(60).board_number, 3)
        self.piano.pedal(True)
        self.piano.panic()
        log = SIM_SCREEN.read_text()
        self.assertIn("B3 ON 60 100", log)
        self.assertIn("pedal down", log)


if __name__ == "__main__":
    unittest.main()
