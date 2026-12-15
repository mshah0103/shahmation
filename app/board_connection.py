
import os
import subprocess
import threading
import time
from pathlib import Path

import serial
from serial.tools import list_ports

# all simulator code was created with the help of tools
SIM_PROGRAM = Path(__file__).parent.parent / "tests_and_demos" / "firmware_demo" / "board_sim"
if os.name == "nt":
    SIM_PROGRAM = SIM_PROGRAM.with_suffix(".exe")
SIM_SCREEN = Path(__file__).parent.parent / "data" / "board_sim.log"


# lets the app talk to the simulator like a usb board
class SimPort:
    def __init__(self, name, baud, timeout=None, exclusive=False):
        SIM_SCREEN.parent.mkdir(parents=True, exist_ok=True)
        self.screen = open(SIM_SCREEN, "a")
        # gets the board number from a name like sim2
        number = name.replace("sim", "")
        self.program = subprocess.Popen([str(SIM_PROGRAM), number], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=self.screen)
        # skips the ready message so the first reply goes to the right command
        self.program.stdout.readline()

    def write(self, data):
        self.program.stdin.write(data)
        self.program.stdin.flush()

    def readline(self):
        return self.program.stdout.readline()

    # stops the simulator and closes its files
    def close(self):
        self.program.kill()
        self.program.wait()
        self.program.stdin.close()
        self.program.stdout.close()
        self.screen.close()


# keeps track of one board and its usb port
class BoardConnection:

    def __init__(self, open_port=serial.Serial, simulated=False):
        self.open_port = open_port
        self.simulated = simulated
        if simulated:
            self.open_port = SimPort
        self.port = None
        # keeps two commands from getting each others replies
        self.lock = threading.Lock()
        self.role = None
        self.board_number = None
        self.first_note = None
        self.last_note = None

    @property
    def connected(self):
        return self.port is not None

    @property
    def is_master(self):
        return self.role == "MASTER"

    def plays(self, note):
        return self.role == "KEY" and self.first_note <= note <= self.last_note

    def find_ports(self):
        names = []
        # loops through the ports on the computer
        for port in list_ports.comports():
            if "usbmodem" in port.device or "ttyACM" in port.device or port.device.startswith("COM"):
                names.append(port.device)
        return names

    def connect(self, port_names=None):
        self.disconnect()
        if port_names is None:
            if self.simulated:
                port_names = ["sim1"]
            else:
                port_names = self.find_ports()

        # tries one port at a time
        for name in port_names:
            try:
                port = self.open_port(name, 115200, timeout=1, exclusive=True)
            except (serial.SerialException, OSError):
                continue

            # asks the board for its number and which notes it plays
            try:
                port.write(b"HELLO\n")
                reply = port.readline().decode(errors="replace").strip()
            except (serial.SerialException, OSError):
                reply = ""
            parts = reply.split()

            if self.valid_id(parts):
                self.port = port
                self.role = parts[2]
                self.board_number = int(parts[3])
                self.first_note = int(parts[4])
                self.last_note = int(parts[5])
                return
            port.close()

        if self.simulated:
            raise ConnectionError("Simulator isn't built, run tests_and_demos/firmware_demo/build_sim.sh")
        raise ConnectionError("No ShahMation board found")

    # checks that the notes match the board number
    def valid_id(self, parts):
        if parts == ["ID", "SHAHMATION", "MASTER", "0", "0", "0"]:
            return True
        if len(parts) != 6 or parts[:3] != ["ID", "SHAHMATION", "KEY"]:
            return False
        if parts[3] not in ("1", "2", "3", "4", "5", "6"):
            return False
        first = 21 + (int(parts[3]) - 1) * 16
        return parts[4:] == [str(first), str(min(first + 15, 108))]

    def close_port(self):
        if self.port is not None:
            try:
                self.port.close()
            except (serial.SerialException, OSError):
                pass
        self.port = None

    def disconnect(self):
        with self.lock:
            self.close_port()

    # sends one command and waits for its reply
    def send(self, line):
        with self.lock:
            if self.port is None:
                raise ConnectionError("Board is not connected")
            try:
                self.port.write((line + "\n").encode())
                reply = self.port.readline().decode(errors="replace").strip()
            except (serial.SerialException, OSError):
                reply = ""
            # treats a missing reply as a lost connection
            if reply == "":
                self.close_port()
                raise ConnectionError("Lost the board")
            return reply

    # turns an error from the board into a python error
    def send_checked(self, line):
        reply = self.send(line)
        if reply.startswith("ERR"):
            raise ValueError("Board said: " + reply)
        return reply

    def note_on(self, note, velocity):
        return self.send_checked("ON " + str(note) + " " + str(velocity))

    def note_off(self, note):
        return self.send_checked("OFF " + str(note))

    def all_off(self):
        return self.send_checked("ALLOFF")

    def ping(self):
        return self.send_checked("PING")

    def pedal(self, down):
        if down:
            return self.send_checked("PEDAL 1")
        return self.send_checked("PEDAL 0")

    # plays the key for 0.3 seconds
    def test_note(self, note):
        self.note_on(note, 64)
        time.sleep(0.3)
        self.note_off(note)

    # disconnects even if the board never answers
    def panic(self):
        try:
            return self.send("ALLOFF") == "OK"
        except ConnectionError:
            return False
        finally:
            self.disconnect()
