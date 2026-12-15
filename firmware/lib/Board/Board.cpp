
#include "Board.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

struct Command {
  const char* word;
  int numbers;
};

// lists how many numbers go with each command
static const Command COMMANDS[] = {
  {"HELLO", 0}, {"PING", 0}, {"ALLOFF", 0}, {"ON", 2}, {"OFF", 1}, {"PEDAL", 1},
  {"SET", 3}, {"GET", 1}, {"SETPEDAL", 1}, {"GETPEDAL", 0}, {"SAVE", 0},
};
static const int NUM_COMMANDS = sizeof(COMMANDS) / sizeof(COMMANDS[0]);

static bool readNumber(const char* text, long* number, const char** after) {
  if (text[0] != ' ' || text[1] < '0' || text[1] > '9') {
    return false;
  }
  char* end;
  *number = strtol(text + 1, &end, 10);
  if (end - text - 1 > 5) {
    return false;
  }
  if (*end != ' ' && *end != '\0') {
    return false;
  }
  *after = end;
  return true;
}

static int numbersWanted(const char* word, int wordLength) {
  // looks for the command in the list
  for (int i = 0; i < NUM_COMMANDS; i++) {
    if ((int)strlen(COMMANDS[i].word) == wordLength && strncmp(word, COMMANDS[i].word, wordLength) == 0) {
      return COMMANDS[i].numbers;
    }
  }
  return -1;
}

Board::Board(int boardNumber) {
  number = boardNumber;
  if (number == MASTER) {
    first = 0;
    last = 0;
  } else {
    first = LOWEST_NOTE + (number - 1) * NUM_KEYS;
    last = first + NUM_KEYS - 1;
    // stops at the highest note on the piano
    if (last > HIGHEST_NOTE) {
      last = HIGHEST_NOTE;
    }
  }
  length = 0;
  tooLong = false;
  saveWanted = false;
  reply[0] = '\0';
  now = 0;
  timer.reset(0);
  allOff();
}

void Board::update(unsigned long time) {
  now = time;
  // updates the timer for each key
  for (int i = 0; i < NUM_KEYS; i++) {
    keys[i].update(now);
  }
  pedal.update(now);
  // lets go of everything if the app stops checking in
  if (timer.expired(now) && (onCount() > 0 || pedal.isDown())) {
    allOff();
  }
}

void Board::allOff() {
  for (int i = 0; i < NUM_KEYS; i++) {
    keys[i].release();
  }
  pedal.release();
}

void Board::useSettings(KeySettings saved) {
  // keeps the current settings if the saved ones are invalid
  if (!saved.isValid()) {
    return;
  }
  keySettings = saved;
  // sets the strike and hold power for each key
  for (int i = 0; i < NUM_KEYS; i++) {
    keys[i].setPower(keySettings.strike(i), keySettings.hold(i));
  }
  pedal.setHold(keySettings.pedalHold());
}

KeySettings& Board::settings() {
  return keySettings;
}

bool Board::wantsSave() {
  bool wanted = saveWanted;
  saveWanted = false;
  return wanted;
}

bool Board::isMaster() {
  return number == MASTER;
}

bool Board::hasNote(long note) {
  return !isMaster() && note >= first && note <= last;
}

bool Board::isOn(int note) {
  if (!hasNote(note)) {
    return false;
  }
  return keys[note - first].isOn();
}

int Board::onCount() {
  int count = 0;
  for (int i = 0; i < NUM_KEYS; i++) {
    if (keys[i].isOn()) {
      count++;
    }
  }
  return count;
}

int Board::power(int channel) {
  if (channel < 0 || channel >= NUM_KEYS) {
    return 0;
  }
  return keys[channel].power();
}

int Board::pedalPower() {
  return pedal.power();
}

bool Board::pedalDown() {
  return pedal.isDown();
}

int Board::firstNote() {
  return first;
}

int Board::lastNote() {
  return last;
}

// collects characters until the end of the line
const char* Board::feed(char c) {
  if (c == '\r') {
    return nullptr;
  }
  if (c != '\n') {
    if (length < MAX_LINE) {
      line[length] = c;
      length++;
    } else {
      tooLong = true;
    }
    return nullptr;
  }

  line[length] = '\0';
  bool wasTooLong = tooLong;
  int wasLength = length;
  length = 0;
  tooLong = false;

  // rejects the whole command if it didnt fit
  if (wasTooLong) {
    snprintf(reply, sizeof(reply), "ERR line too long");
    return reply;
  }
  if (wasLength == 0) {
    return nullptr;
  }
  return receive(line);
}

const char* Board::receive(const char* text) {
  const char* rest = strchr(text, ' ');
  int wordLength;
  if (rest == nullptr) {
    wordLength = strlen(text);
    rest = text + wordLength;
  } else {
    wordLength = rest - text;
  }

  long n[3] = {0, 0, 0};
  int count = 0;
  bool numbersOk = true;
  // reads one number at a time
  while (*rest != '\0') {
    if (count == 3 || !readNumber(rest, &n[count], &rest)) {
      numbersOk = false;
      break;
    }
    count++;
  }

  // checks the command and how many numbers came with it
  int wanted = numbersWanted(text, wordLength);
  if (wanted < 0) {
    snprintf(reply, sizeof(reply), "ERR unknown command");
  } else if (!numbersOk || count != wanted) {
    snprintf(reply, sizeof(reply), "ERR bad format");
  } else {
    char word[12];
    strncpy(word, text, wordLength);
    word[wordLength] = '\0';
    run(word, n);
  }

  // only restarts the timer if the command worked
  if (strncmp(reply, "ERR", 3) != 0) {
    timer.reset(now);
  }
  return reply;
}

void Board::run(const char* word, long* n) {
  if (strcmp(word, "HELLO") == 0) {
    snprintf(reply, sizeof(reply), "ID SHAHMATION %s %d %d %d", isMaster() ? "MASTER" : "KEY", number, first, last);
  } else if (strcmp(word, "PING") == 0) {
    snprintf(reply, sizeof(reply), "PONG");
  } else if (strcmp(word, "ALLOFF") == 0) {
    allOff();
    snprintf(reply, sizeof(reply), "OK");
  } else if (strcmp(word, "SAVE") == 0) {
    saveWanted = true;
    snprintf(reply, sizeof(reply), "OK");
  } else if (strcmp(word, "ON") == 0) {
    if (!hasNote(n[0])) {
      snprintf(reply, sizeof(reply), "ERR note out of range");
    } else if (n[1] < 1 || n[1] > 127) {
      snprintf(reply, sizeof(reply), "ERR bad velocity");
    } else {
      // subtracts the first note to get the key number on this board
      keys[n[0] - first].strike(n[1], now);
      snprintf(reply, sizeof(reply), "OK");
    }
  } else if (strcmp(word, "OFF") == 0) {
    if (!hasNote(n[0])) {
      snprintf(reply, sizeof(reply), "ERR note out of range");
    } else {
      keys[n[0] - first].release();
      snprintf(reply, sizeof(reply), "OK");
    }
  } else if (strcmp(word, "SET") == 0) {
    if (!hasNote(n[0])) {
      snprintf(reply, sizeof(reply), "ERR note out of range");
    } else if (!keySettings.set(n[0] - first, n[1], n[2])) {
      snprintf(reply, sizeof(reply), "ERR bad setting");
    } else {
      keys[n[0] - first].setPower(n[1], n[2]);
      snprintf(reply, sizeof(reply), "OK");
    }
  } else if (strcmp(word, "GET") == 0) {
    if (!hasNote(n[0])) {
      snprintf(reply, sizeof(reply), "ERR note out of range");
    } else {
      int key = n[0] - first;
      snprintf(reply, sizeof(reply), "KEY %ld %d %d", n[0], keySettings.strike(key), keySettings.hold(key));
    }
  } else if (!isMaster()) {
    snprintf(reply, sizeof(reply), "ERR no pedal");
  } else if (strcmp(word, "PEDAL") == 0) {
    if (n[0] == 1) {
      pedal.press(now);
      snprintf(reply, sizeof(reply), "OK");
    } else if (n[0] == 0) {
      pedal.release();
      snprintf(reply, sizeof(reply), "OK");
    } else {
      snprintf(reply, sizeof(reply), "ERR bad format");
    }
  } else if (strcmp(word, "SETPEDAL") == 0) {
    if (!keySettings.setPedalHold(n[0])) {
      snprintf(reply, sizeof(reply), "ERR bad setting");
    } else {
      pedal.setHold(n[0]);
      snprintf(reply, sizeof(reply), "OK");
    }
  } else if (strcmp(word, "GETPEDAL") == 0) {
    snprintf(reply, sizeof(reply), "PEDALHOLD %d", keySettings.pedalHold());
  }
}
