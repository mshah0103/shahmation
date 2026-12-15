
import serial

from board_connection import BoardConnection

# all simulator code was created with the help of tools
SIM_BOARDS = 7


class Piano:

    def __init__(self, open_port=serial.Serial, simulated=False):
        self.open_port = open_port
        self.simulated = simulated
        self.boards = []

    @property
    # checks that every board found is still connected
    def connected(self):
        if len(self.boards) == 0:
            return False
        for board in self.boards:
            if not board.connected:
                return False
        return True

    # uses numbered ports when running the simulator
    def port_names(self):
        if self.simulated:
            return ["sim" + str(number) for number in range(SIM_BOARDS)]
        return BoardConnection().find_ports()

    def connect(self, port_names=None):
        self.disconnect()
        if port_names is None:
            port_names = self.port_names()

        found = []
        # tries to connect to each port
        for name in port_names:
            board = BoardConnection(self.open_port, self.simulated)
            try:
                board.connect([name])
            except ConnectionError:
                continue
            # disconnects everything if two boards have the same number
            if board.board_number in [b.board_number for b in found]:
                for b in found + [board]:
                    b.disconnect()
                raise ConnectionError("Two boards both say they are board " + str(board.board_number))
            found.append(board)

        if len(found) == 0:
            if self.simulated:
                raise ConnectionError("Simulator isn't built, run tests_and_demos/firmware_demo/build_sim.sh")
            raise ConnectionError("No ShahMation board found")
        found.sort(key=lambda b: b.board_number)
        self.boards = found

    def disconnect(self):
        for board in self.boards:
            board.disconnect()
        self.boards = []

    # finds the board that controls the pedal
    def master(self):
        for board in self.boards:
            if board.is_master and board.connected:
                return board
        return None

    def board_for(self, note):
        # checks which board plays this note
        for board in self.boards:
            if board.connected and board.plays(note):
                return board
        return None

    def plays(self, note):
        return self.board_for(note) is not None

    def note_on(self, note, velocity):
        board = self.board_for(note)
        if board is None:
            raise ValueError("No board plays note " + str(note))
        return board.note_on(note, velocity)

    def note_off(self, note):
        board = self.board_for(note)
        if board is None:
            raise ValueError("No board plays note " + str(note))
        return board.note_off(note)

    def pedal(self, down):
        board = self.master()
        if board is not None:
            board.pedal(down)

    # lets each board know the app is still running
    def ping(self):
        for board in self.boards:
            board.ping()

    # still tries the other boards if one fails
    def all_off(self):
        for board in self.boards:
            if board.connected:
                try:
                    board.all_off()
                except (ConnectionError, ValueError):
                    pass

    def test_note(self, note):
        board = self.board_for(note)
        if board is None:
            raise ValueError("No board plays note " + str(note))
        board.test_note(note)

    # checks if every board confirmed it turned everything off
    def panic(self):
        confirmed = bool(self.boards)
        for board in self.boards:
            if not board.panic():
                confirmed = False
        self.boards = []
        return confirmed

    # puts the board details together for the page
    def info(self):
        boards = []
        first = None
        last = None
        # gets the info for each board
        for board in self.boards:
            boards.append({
                "board_number": board.board_number,
                "master": board.is_master,
                "first_note": board.first_note,
                "last_note": board.last_note,
            })
            # leaves the pedal board out of the key range
            if not board.is_master:
                if first is None or board.first_note < first:
                    first = board.first_note
                if last is None or board.last_note > last:
                    last = board.last_note
        return {
            "connected": self.connected,
            "simulated": self.simulated,
            "boards": boards,
            "first_note": first,
            "last_note": last,
            "pedal": self.master() is not None,
        }
