// all demo code was created with the help of tools

#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include "Board.h"

// counts milliseconds since the first call
unsigned long millisNow() {
  static auto start = std::chrono::steady_clock::now();
  auto gone = std::chrono::steady_clock::now() - start;
  return std::chrono::duration_cast<std::chrono::milliseconds>(gone).count();
}

// logs the command and reply separately from what the app reads
void showOnScreen(Board& board, int number, const char* command, const char* reply) {
  fprintf(stderr, "B%d %-16s %-24s ", number, command, reply);
  if (board.isMaster()) {
    fprintf(stderr, "pedal %s", board.pedalDown() ? "down" : "up");
  } else {
    // prints a # for each pressed key and a dot for the rest
    for (int note = board.firstNote(); note <= board.lastNote(); note++) {
      fputc(board.isOn(note) ? '#' : '.', stderr);
    }
  }
  fprintf(stderr, "\n");
}

int main(int argc, char** argv) {
  // uses board 1 if you dont pick a board
  int number = 1;
  if (argc > 1) {
    number = atoi(argv[1]);
  }
  // creates the board the demo will use
  Board board(number);
  char command[MAX_LINE + 1];
  int length = 0;
  board.allOff();
  printf("Board %d ready, type a command (Ctrl+C to quit)\n", number);
  fflush(stdout);

  int c;
  // reads one character at a time like the real board
  while ((c = getchar()) != EOF) {
    board.update(millisNow());
    // keeps a copy of the command for the log
    if (c != '\n' && c != '\r' && length < MAX_LINE) {
      command[length] = (char)c;
      length++;
    }
    const char* reply = board.feed((char)c);
    if (c == '\n') {
      command[length] = '\0';
      length = 0;
    }
    // prints the reply as soon as the board has one
    if (reply) {
      showOnScreen(board, number, command, reply);
      printf("%s\n", reply);
      fflush(stdout);
    }
  }
  return 0;
}
