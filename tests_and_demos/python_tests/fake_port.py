# all test code was created with the help of tools

# sets up the replies for each fake board
IDS = {
    "master": "ID SHAHMATION MASTER 0 0 0",
    "board1": "ID SHAHMATION KEY 1 21 36",
    "board2": "ID SHAHMATION KEY 2 37 52",
    "board6": "ID SHAHMATION KEY 6 101 108",
    "copy1": "ID SHAHMATION KEY 1 21 36",
}


# acts like a usb port so the tests can run without a piano
class FakePort:
    def __init__(self, name, baud, timeout=None, exclusive=False):
        self.name = name
        self.exclusive = exclusive
        self.lines = []
        self.replies = []
        self.closed = False
        self.silent = False
        self.fail_on = None
        self.forget_on_save = False
        self.settings = {}
        self.pedal_hold = 150

    # records the command and makes a reply
    def write(self, data):
        line = data.decode().strip()
        self.lines.append(line)
        parts = line.split()
        if line == "HELLO":
            reply = IDS.get(self.name, "hi im an arduino")
        elif line == self.fail_on:
            reply = "ERR something broke"
        elif line == "PING":
            reply = "PONG"
        elif parts[0] == "GET":
            # uses the default powers until the test sets new ones
            strike, hold = self.settings.get(parts[1], (90, 45))
            reply = "KEY " + parts[1] + " " + str(strike) + " " + str(hold)
        elif parts[0] == "SET":
            self.settings[parts[1]] = (int(parts[2]), int(parts[3]))
            reply = "OK"
        elif parts[0] == "GETPEDAL":
            reply = "PEDALHOLD " + str(self.pedal_hold)
        elif parts[0] == "SETPEDAL":
            self.pedal_hold = int(parts[1])
            reply = "OK"
        elif parts[0] == "SAVE" and self.forget_on_save:
            # pretends the board saved but forgot the settings
            self.settings = {}
            reply = "OK"
        else:
            reply = "OK"
        self.replies.append(reply)

    # returns the oldest reply first
    def readline(self):
        if self.silent or not self.replies:
            return b""
        return (self.replies.pop(0) + "\n").encode()

    def close(self):
        self.closed = True
