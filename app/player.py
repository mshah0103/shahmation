
import hashlib
import io
import threading
import time
from pathlib import Path

import mido

PING_EVERY = 0.5
SLOWEST = 0.5
FASTEST = 2.0


# checks for midi control 64 which is the sustain pedal
def is_pedal(msg):
    return msg.type == "control_change" and msg.control == 64


class Player:

    def __init__(self, board):
        self.board = board
        self.thread = None
        self.controls = threading.RLock()
        self.stopping = threading.Event()
        self.paused = False
        self.state = "idle"
        self.song = None
        self.music_id = None
        self.title = None
        self.position = 0.0
        self.length = 0.0
        self.speed = 1.0
        self.pedal_down = False
        self.last_ping = 0.0
        self.error = None

    # checks the new song before stopping the current one
    def play(self, path, sha256, title, music_id=None):
        if not self.board.connected:
            raise ValueError("Connect the board first")
        path = Path(path)
        if not path.exists():
            raise ValueError("That song's file is missing")
        data = path.read_bytes()
        # checks if the file changed since it went in the library
        if sha256 and hashlib.sha256(data).hexdigest() != sha256:
            raise ValueError("That song's file has changed since it was added")
        try:
            song = mido.MidiFile(file=io.BytesIO(data))
        except Exception:
            raise ValueError("That file isn't a valid MIDI file")

        with self.controls:
            self.stop()
            if not self.board.connected:
                raise ValueError("Connect the board first")
            self.song = song
            self.music_id = music_id
            self.title = title
            self.length = song.length
            self.error = None
            self.start(0.0, False)

    # gives each playback thread its own stop signal
    def start(self, start_at, paused):
        self.stopping = threading.Event()
        self.paused = paused
        if paused:
            self.state = "paused"
        else:
            self.state = "playing"
        self.position = start_at
        self.pedal_down = False
        # plays the song in its own thread so the controls still work
        self.thread = threading.Thread(target=self.run, args=(self.song, start_at), daemon=True)
        self.thread.start()

    # keeps track of song time and when each message should play
    def run(self, song, start_at):
        try:
            due = time.monotonic()
            self.last_ping = due
            song_time = 0.0
            caught_up = False
            # goes through the midi messages in order
            for msg in song:
                song_time += msg.time
                # skips ahead but remembers if the pedal was down
                if song_time < start_at:
                    if is_pedal(msg):
                        self.pedal_down = msg.value >= 64
                    continue
                # at double speed each wait is half as long
                due += (song_time - self.position) / self.speed
                # adds back the time spent paused so the song stays in sync
                due += self.wait(due - time.monotonic())
                if self.stopping.is_set():
                    break
                self.position = song_time
                if not caught_up:
                    caught_up = True
                    if self.pedal_down:
                        self.board.pedal(True)
                self.send(msg)
        except (ConnectionError, ValueError) as e:
            self.error = str(e)
        finally:
            # lets go of everything even if playback failed
            try:
                self.board.all_off()
            except (ConnectionError, ValueError):
                pass
            self.state = "idle"

    # turns midi messages into key and pedal commands
    def send(self, msg):
        if is_pedal(msg):
            down = msg.value >= 64
            if down != self.pedal_down:
                self.pedal_down = down
                self.board.pedal(down)
        elif msg.type in ("note_on", "note_off") and self.board.plays(msg.note):
            # a note with zero velocity counts as letting go
            if msg.type == "note_on" and msg.velocity > 0:
                self.board.note_on(msg.note, msg.velocity)
            else:
                self.board.note_off(msg.note)

    def wait(self, seconds):
        paused_for = 0
        # keeps checking if its time to play the next message
        while not self.stopping.is_set():
            if self.paused:
                started = time.monotonic()
                self.stopping.wait(0.1)
                paused_for += time.monotonic() - started
                continue
            # pings the boards during long gaps between notes
            if time.monotonic() - self.last_ping >= PING_EVERY:
                self.board.ping()
                self.last_ping = time.monotonic()
            if seconds <= 0:
                return paused_for
            step = min(seconds, PING_EVERY)
            self.stopping.wait(step)
            seconds -= step
        return paused_for

    # lets go of the keys while keeping place in the song
    def pause(self):
        if self.state == "playing":
            self.paused = True
            self.state = "paused"
            self.board.all_off()

    # puts the pedal back down if it was down before paused
    def resume(self):
        if self.state == "paused":
            self.paused = False
            self.state = "playing"
            if self.pedal_down:
                self.board.pedal(True)

    def seek(self, seconds):
        with self.controls:
            if self.state == "idle":
                raise ValueError("Play a song first")
            if not 0 <= seconds <= self.length:
                raise ValueError("Pick a spot inside the song")
            # keeps the song paused if user jump ahead while paused
            paused = self.state == "paused"
            self.stop()
            self.start(seconds, paused)

    def set_speed(self, speed):
        if not SLOWEST <= speed <= FASTEST:
            raise ValueError("Speed has to be between 0.5x and 2x")
        self.speed = speed

    def stop(self):
        with self.controls:
            self.stopping.set()
            if self.thread is not None:
                # gives the old song up to 2 seconds to stop
                self.thread.join(2)
                if self.thread.is_alive():
                    self.error = "Still stopping the previous song"
                    raise ValueError(self.error)
            self.paused = False
            self.state = "idle"

    # gives the page the latest song and playback details
    def status(self):
        return {
            "state": self.state,
            "music_id": self.music_id,
            "title": self.title,
            "position": round(self.position, 1),
            "length": round(self.length, 1),
            "speed": self.speed,
            "error": self.error,
        }
