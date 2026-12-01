import json
import time
from datetime import datetime
from pathlib import Path

MAX_STRIKE = 255
MAX_HOLD = 120
MIN_PEDAL_HOLD = 40
KEY_TEST_SECONDS = 1.0
PEDAL_TEST_SECONDS = 1.5


def read_numbers(reply, word):
    parts = reply.split()
    if len(parts) < 2 or parts[0] != word or not all(p.isdigit() for p in parts[1:]):
        raise ValueError("Board sent a strange reply: " + reply)
    return [int(p) for p in parts[1:]]


class KeySetup:

    def __init__(self, piano, folder):
        self.piano = piano
        self.folder = Path(folder)
        self.before = {}
        self.pedal_before = None
        self.tested = set()
        self.pedal_tested = False

    def board_for(self, note):
        board = self.piano.board_for(note)
        if board is None:
            raise ValueError("No board plays note " + str(note))
        return board

    def pedal_board(self):
        board = self.piano.master()
        if board is None:
            raise ValueError("The pedal board isn't connected")
        return board

    def read_key(self, note):
        board = self.board_for(note)
        strike, hold = read_numbers(board.send_checked("GET " + str(note)), "KEY")[1:]
        if note not in self.before:
            self.before[note] = (strike, hold)
        return strike, hold

    def test_key(self, note, strike, hold):
        if strike < 1 or strike > MAX_STRIKE:
            raise ValueError("Minimum strike has to be 1 to " + str(MAX_STRIKE))
        if hold < 0 or hold > MAX_HOLD:
            raise ValueError("Hold has to be 0 to " + str(MAX_HOLD))
        board = self.board_for(note)
        old_strike, old_hold = self.read_key(note)
        board.send_checked("SET " + str(note) + " " + str(strike) + " " + str(hold))
        try:
            board.note_on(note, 1)
            time.sleep(KEY_TEST_SECONDS)
            board.note_off(note)
        except (ConnectionError, ValueError):
            try:
                board.send_checked("SET " + str(note) + " " + str(old_strike) + " " + str(old_hold))
            except (ConnectionError, ValueError):
                pass
            raise
        self.tested.add(note)

    def read_pedal(self):
        hold = read_numbers(self.pedal_board().send_checked("GETPEDAL"), "PEDALHOLD")[0]
        if self.pedal_before is None:
            self.pedal_before = hold
        return hold

    def test_pedal(self, hold):
        if hold < MIN_PEDAL_HOLD or hold > MAX_STRIKE:
            raise ValueError("Pedal hold has to be " + str(MIN_PEDAL_HOLD) + " to " + str(MAX_STRIKE))
        board = self.pedal_board()
        old_hold = self.read_pedal()
        board.send_checked("SETPEDAL " + str(hold))
        try:
            board.pedal(True)
            time.sleep(PEDAL_TEST_SECONDS)
            board.pedal(False)
        except (ConnectionError, ValueError):
            try:
                board.send_checked("SETPEDAL " + str(old_hold))
            except (ConnectionError, ValueError):
                pass
            raise
        self.pedal_tested = True

    def read_board(self, board):
        settings = {"board": board.board_number, "keys": {}}
        if board.is_master:
            settings["pedal_hold"] = read_numbers(board.send_checked("GETPEDAL"), "PEDALHOLD")[0]
        else:
            for note in range(board.first_note, board.last_note + 1):
                strike, hold = read_numbers(board.send_checked("GET " + str(note)), "KEY")[1:]
                settings["keys"][str(note)] = [strike, hold]
        return settings

    def write_file(self, path, settings):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(settings, indent=2))

    def save(self, board):
        wanted = self.read_board(board)
        backup = json.loads(json.dumps(wanted))
        for note, values in self.before.items():
            if str(note) in backup["keys"]:
                backup["keys"][str(note)] = list(values)
        if board.is_master and self.pedal_before is not None:
            backup["pedal_hold"] = self.pedal_before

        name = "board" + str(board.board_number) + "_" + datetime.now().strftime("%Y-%m-%d_%H%M%S") + ".json"
        self.write_file(self.folder / "backups" / name, backup)
        board.send_checked("SAVE")
        readback = self.read_board(board)
        self.write_file(self.folder / "readback" / name, readback)
        if readback != wanted:
            raise ValueError("Board " + str(board.board_number) + " read back different settings (see " + name + ")")

        if board.is_master:
            self.pedal_before = None
            self.pedal_tested = False
        else:
            for note in range(board.first_note, board.last_note + 1):
                self.before.pop(note, None)
                self.tested.discard(note)
        return name

    def save_key(self, note):
        board = self.board_for(note)
        if note not in self.tested:
            raise ValueError("Test the key before saving")
        return self.save(board)

    def save_pedal(self):
        board = self.pedal_board()
        if not self.pedal_tested:
            raise ValueError("Test the pedal before saving")
        return self.save(board)
