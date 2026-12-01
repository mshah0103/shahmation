#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include "Board.h"

unsigned long millisNow() {
  static auto start = std::chrono::steady_clock::now();
  auto gone = std::chrono::steady_clock::now() - start;
  return std::chrono::duration_cast<std::chrono::milliseconds>(gone).count();
}

void showOnScreen(Board& board, int number, const char* command, const char* reply) {
  fprintf(stderr, "B%d %-16s %-24s ", number, command, reply);
  if (board.isMaster()) {
    fprintf(stderr, "pedal %s", board.pedalDown() ? "down" : "up");
  } else {
    for (int note = board.firstNote(); note <= board.lastNote(); note++) {
      fputc(board.isOn(note) ? '#' : '.', stderr);
    }
  }
  fprintf(stderr, "\n");
}

int main(int argc, char** argv) {
  int number = 1;
  if (argc > 1) {
    number = atoi(argv[1]);
  }
  Board board(number);
  char command[MAX_LINE + 1];
  int length = 0;
  board.allOff();
  printf("Board %d ready, type a command (Ctrl+C to quit)\n", number);
  fflush(stdout);

  int c;
  while ((c = getchar()) != EOF) {
    board.update(millisNow());
    if (c != '\n' && c != '\r' && length < MAX_LINE) {
      command[length] = (char)c;
      length++;
    }
    const char* reply = board.feed((char)c);
    if (c == '\n') {
      command[length] = '\0';
      length = 0;
    }
    if (reply) {
      showOnScreen(board, number, command, reply);
      printf("%s\n", reply);
      fflush(stdout);
    }
  }
  return 0;
}
