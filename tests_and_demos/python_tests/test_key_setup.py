# all test code was created with the help of tools

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "app"))

import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import key_setup
from fake_port import FakePort
from key_setup import KeySetup
from piano import Piano


class KeySetupTests(unittest.TestCase):

    # makes a temporary folder for the settings
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.folder = Path(self.temp.name)
        self.ports = {}

        def open_port(name, baud, timeout=None, exclusive=False):
            port = FakePort(name, baud, timeout, exclusive)
            self.ports[name] = port
            return port

        self.piano = Piano(open_port=open_port)
        self.piano.connect(["board1", "master"])
        self.setup = KeySetup(self.piano, self.folder)
        for name in ["KEY_TEST_SECONDS", "PEDAL_TEST_SECONDS"]:
            patcher = mock.patch.object(key_setup, name, 0)
            patcher.start()
            self.addCleanup(patcher.stop)

    def tearDown(self):
        self.temp.cleanup()

    # skips the first command and returns the rest
    def sent(self, name):
        return self.ports[name].lines[1:]

    # opens the settings file so the test can check whats inside
    def read_json(self, kind, name):
        return json.loads((self.folder / kind / name).read_text())

    def test_read_key(self):
        self.assertEqual(self.setup.read_key(30), (90, 45))
        self.assertEqual(self.sent("board1"), ["GET 30"])

    def test_tc_m03_test_sets_then_strikes(self):
        self.setup.test_key(30, 120, 60)
        self.assertEqual(self.sent("board1"), ["GET 30", "SET 30 120 60", "ON 30 1", "OFF 30"])
        self.assertEqual(self.setup.read_key(30), (120, 60))

    def test_bad_values_never_reach_the_board(self):
        for strike, hold in [(0, 45), (256, 45), (90, -1), (90, 121)]:
            with self.assertRaises(ValueError):
                self.setup.test_key(30, strike, hold)
        self.assertEqual(self.sent("board1"), [])

    def test_tc_r12_failed_test_puts_old_settings_back(self):
        self.ports["board1"].fail_on = "ON 30 1"
        with self.assertRaises(ValueError):
            self.setup.test_key(30, 120, 60)
        self.assertEqual(self.sent("board1")[-1], "SET 30 90 45")
        self.assertEqual(self.setup.read_key(30), (90, 45))

    def test_note_with_no_board(self):
        with self.assertRaises(ValueError):
            self.setup.test_key(60, 90, 45)

    # compares the original settings with what the board saved
    def test_tc_m04_save_backs_up_then_reads_back(self):
        self.setup.test_key(30, 120, 60)
        self.setup.test_key(30, 130, 50)
        name = self.setup.save_key(30)
        self.assertIn("SAVE", self.sent("board1"))
        backup = self.read_json("backups", name)
        readback = self.read_json("readback", name)
        self.assertEqual(backup["keys"]["30"], [90, 45])
        self.assertEqual(readback["keys"]["30"], [130, 50])
        self.assertEqual(len(readback["keys"]), 16)
        self.assertEqual(readback["board"], 1)

    def test_tc_m03_must_test_before_saving(self):
        self.setup.read_key(30)
        with self.assertRaises(ValueError):
            self.setup.save_key(30)
        with self.assertRaises(ValueError):
            self.setup.save_pedal()
        self.assertNotIn("SAVE", self.sent("board1"))
        self.setup.test_key(30, 100, 40)
        self.setup.save_key(30)
        with self.assertRaises(ValueError):
            self.setup.save_key(30)

    def test_failed_test_does_not_count_as_tested(self):
        self.ports["board1"].fail_on = "ON 30 1"
        with self.assertRaises(ValueError):
            self.setup.test_key(30, 120, 60)
        with self.assertRaises(ValueError):
            self.setup.save_key(30)

    # checks if the app notices when the board forgets a setting
    def test_save_mismatch_is_an_error(self):
        self.setup.test_key(30, 120, 60)
        self.ports["board1"].forget_on_save = True
        with self.assertRaises(ValueError):
            self.setup.save_key(30)
        self.assertEqual(len(list((self.folder / "readback").iterdir())), 1)

    def test_pedal_test_and_save(self):
        self.setup.test_pedal(100)
        self.assertEqual(self.sent("master"), ["GETPEDAL", "SETPEDAL 100", "PEDAL 1", "PEDAL 0"])
        name = self.setup.save_pedal()
        self.assertEqual(self.read_json("backups", name)["pedal_hold"], 150)
        self.assertEqual(self.read_json("readback", name)["pedal_hold"], 100)
        self.assertTrue(name.startswith("board0_"))

    def test_bad_pedal_hold(self):
        for hold in [39, 256]:
            with self.assertRaises(ValueError):
                self.setup.test_pedal(hold)
        self.assertEqual(self.sent("master"), [])

    def test_failed_pedal_test_puts_old_hold_back(self):
        self.ports["master"].fail_on = "PEDAL 1"
        with self.assertRaises(ValueError):
            self.setup.test_pedal(100)
        self.assertEqual(self.setup.read_pedal(), 150)

    def test_pedal_needs_the_master(self):
        self.piano.connect(["board1"])
        with self.assertRaises(ValueError):
            self.setup.test_pedal(100)
        with self.assertRaises(ValueError):
            self.setup.save_pedal()


if __name__ == "__main__":
    unittest.main()
