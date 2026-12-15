// all test code was created with the help of tools

#include <unity.h>
#include <string.h>
#include <Board.h>

void setUp() {}
void tearDown() {}

// feeds in the command one character at a time and keeps the last reply
const char* send(Board& b, const char* text) {
  const char* last = nullptr;
  for (int i = 0; text[i] != '\0'; i++) {
    const char* r = b.feed(text[i]);
    if (r != nullptr) {
      last = r;
    }
  }
  return last;
}

void test_starts_off() {
  Board b;
  TEST_ASSERT_EQUAL_INT(0, b.onCount());
}

void test_hello_identity_plays_nothing() {
  Board b;
  TEST_ASSERT_EQUAL_STRING("ID SHAHMATION KEY 1 21 36", send(b, "HELLO\n"));
  TEST_ASSERT_EQUAL_INT(0, b.onCount());
}

void test_ping() {
  Board b;
  TEST_ASSERT_EQUAL_STRING("PONG", send(b, "PING\n"));
}

void test_on_off() {
  Board b;
  TEST_ASSERT_EQUAL_STRING("OK", send(b, "ON 30 100\n"));
  TEST_ASSERT_TRUE(b.isOn(30));
  TEST_ASSERT_EQUAL_STRING("OK", send(b, "OFF 30\n"));
  TEST_ASSERT_FALSE(b.isOn(30));
}

void test_alloff() {
  Board b;
  send(b, "ON 30 100\n");
  send(b, "ON 34 100\n");
  TEST_ASSERT_EQUAL_INT(2, b.onCount());
  TEST_ASSERT_EQUAL_STRING("OK", send(b, "ALLOFF\n"));
  TEST_ASSERT_EQUAL_INT(0, b.onCount());
}

// checks the error message for a bad command
void check_rejected(const char* text, const char* expected) {
  Board b;
  TEST_ASSERT_EQUAL_STRING(expected, send(b, text));
  TEST_ASSERT_EQUAL_INT(0, b.onCount());
}

void test_tc_r16_rejects_damaged() {
  check_rejected("ON 30\n", "ERR bad format");
  check_rejected("ON 30 abc\n", "ERR bad format");
  check_rejected("ON 30 64 9\n", "ERR bad format");
  check_rejected("ON30 64\n", "ERR unknown command");
  check_rejected("ON 20 64\n", "ERR note out of range");
  check_rejected("ON 37 64\n", "ERR note out of range");
  check_rejected("ON 30 0\n", "ERR bad velocity");
  check_rejected("ON 30 128\n", "ERR bad velocity");
  check_rejected("FOO\n", "ERR unknown command");
}

void test_crlf_and_junk() {
  Board b;
  TEST_ASSERT_EQUAL_STRING("PONG", send(b, "PING\r\n"));
  const char* r = send(b, "\x01\xff\x7f\n");
  TEST_ASSERT_NOT_NULL(r);
  TEST_ASSERT_EQUAL_INT(0, strncmp(r, "ERR", 3));
  TEST_ASSERT_EQUAL_STRING("PONG", send(b, "PING\n"));
}

// checks that a long command doesnt mess up the next one
void test_long_line_recovers() {
  Board b;
  int replies = 0;
  const char* last = nullptr;
  for (int i = 0; i < 1000; i++) {
    if (b.feed('A') != nullptr) {
      replies++;
    }
  }
  last = b.feed('\n');
  if (last != nullptr) {
    replies++;
  }
  TEST_ASSERT_EQUAL_INT(1, replies);
  TEST_ASSERT_EQUAL_STRING("ERR line too long", last);
  TEST_ASSERT_EQUAL_STRING("PONG", send(b, "PING\n"));
}

void test_empty_line_ignored() {
  Board b;
  TEST_ASSERT_NULL(b.feed('\n'));
}

void test_on_sets_key_power() {
  Board b;
  send(b, "ON 21 127\n");
  TEST_ASSERT_EQUAL_INT(255, b.power(0));
  TEST_ASSERT_EQUAL_INT(0, b.power(1));
}

void test_strike_then_hold() {
  Board b;
  b.update(0);
  send(b, "ON 22 127\n");
  b.update(STRIKE_MS);
  TEST_ASSERT_EQUAL_INT(HOLD_POWER, b.power(1));
}

void test_tc_r15_timeout_turns_all_off() {
  Board b;
  b.update(1000);
  send(b, "ON 30 100\n");
  b.update(1000 + TIMEOUT_MS - 1);
  TEST_ASSERT_TRUE(b.isOn(30));
  b.update(1000 + TIMEOUT_MS);
  TEST_ASSERT_EQUAL_INT(0, b.onCount());
}

void test_ping_keeps_notes_on() {
  Board b;
  b.update(0);
  send(b, "ON 30 100\n");
  b.update(1500);
  send(b, "PING\n");
  b.update(3000);
  TEST_ASSERT_TRUE(b.isOn(30));
}

// makes sure bad commands cant keep a key pressed
void test_tc_r16_bad_commands_dont_reset_timer() {
  Board b;
  b.update(0);
  send(b, "ON 30 100\n");
  b.update(1500);
  send(b, "garbage\n");
  b.update(TIMEOUT_MS);
  TEST_ASSERT_EQUAL_INT(0, b.onCount());
}

void test_other_boards_have_their_own_notes() {
  Board b2(2);
  TEST_ASSERT_EQUAL_STRING("ID SHAHMATION KEY 2 37 52", send(b2, "HELLO\n"));
  TEST_ASSERT_EQUAL_STRING("ERR note out of range", send(b2, "ON 36 64\n"));
  TEST_ASSERT_EQUAL_STRING("OK", send(b2, "ON 37 64\n"));
  TEST_ASSERT_TRUE(b2.isOn(37));
  TEST_ASSERT_TRUE(b2.power(0) > 0);
  Board b6(6);
  TEST_ASSERT_EQUAL_STRING("ID SHAHMATION KEY 6 101 108", send(b6, "HELLO\n"));
  TEST_ASSERT_EQUAL_STRING("OK", send(b6, "ON 108 64\n"));
  TEST_ASSERT_EQUAL_STRING("ERR note out of range", send(b6, "ON 109 64\n"));
}

void test_master_has_pedal_and_no_keys() {
  Board m(MASTER);
  TEST_ASSERT_EQUAL_STRING("ID SHAHMATION MASTER 0 0 0", send(m, "HELLO\n"));
  TEST_ASSERT_EQUAL_STRING("ERR note out of range", send(m, "ON 30 64\n"));
  TEST_ASSERT_FALSE(m.pedalDown());
  m.update(0);
  TEST_ASSERT_EQUAL_STRING("OK", send(m, "PEDAL 1\n"));
  TEST_ASSERT_TRUE(m.pedalDown());
  TEST_ASSERT_EQUAL_INT(PEDAL_PRESS_POWER, m.pedalPower());
  m.update(PEDAL_PRESS_MS);
  TEST_ASSERT_EQUAL_INT(PEDAL_HOLD_POWER, m.pedalPower());
  TEST_ASSERT_EQUAL_STRING("OK", send(m, "PEDAL 0\n"));
  TEST_ASSERT_FALSE(m.pedalDown());
  TEST_ASSERT_EQUAL_STRING("ERR bad format", send(m, "PEDAL 5\n"));
}

void test_key_board_has_no_pedal() {
  Board b;
  TEST_ASSERT_EQUAL_STRING("ERR no pedal", send(b, "PEDAL 1\n"));
  TEST_ASSERT_EQUAL_STRING("ERR no pedal", send(b, "SETPEDAL 100\n"));
  TEST_ASSERT_EQUAL_STRING("ERR no pedal", send(b, "GETPEDAL\n"));
  TEST_ASSERT_EQUAL_INT(0, b.pedalPower());
}

void test_alloff_and_timeout_let_go_of_pedal() {
  Board m(MASTER);
  send(m, "PEDAL 1\n");
  send(m, "ALLOFF\n");
  TEST_ASSERT_FALSE(m.pedalDown());
  m.update(1000);
  send(m, "PEDAL 1\n");
  m.update(1000 + TIMEOUT_MS - 1);
  TEST_ASSERT_TRUE(m.pedalDown());
  m.update(1000 + TIMEOUT_MS);
  TEST_ASSERT_FALSE(m.pedalDown());
}

void test_tc_m03_set_and_get_key() {
  Board b;
  TEST_ASSERT_EQUAL_STRING("KEY 30 90 45", send(b, "GET 30\n"));
  TEST_ASSERT_EQUAL_STRING("OK", send(b, "SET 30 120 60\n"));
  TEST_ASSERT_EQUAL_STRING("KEY 30 120 60", send(b, "GET 30\n"));
  b.update(0);
  send(b, "ON 30 1\n");
  TEST_ASSERT_EQUAL_INT(120, b.power(9));
  b.update(STRIKE_MS);
  TEST_ASSERT_EQUAL_INT(60, b.power(9));
  TEST_ASSERT_EQUAL_STRING("KEY 31 90 45", send(b, "GET 31\n"));
}

void test_bad_settings_rejected() {
  Board b;
  TEST_ASSERT_EQUAL_STRING("ERR bad setting", send(b, "SET 30 0 45\n"));
  TEST_ASSERT_EQUAL_STRING("ERR bad setting", send(b, "SET 30 256 45\n"));
  TEST_ASSERT_EQUAL_STRING("ERR bad setting", send(b, "SET 30 90 121\n"));
  TEST_ASSERT_EQUAL_STRING("ERR bad format", send(b, "SET 30 90 -1\n"));
  TEST_ASSERT_EQUAL_STRING("ERR bad format", send(b, "SET 30 4294967386 45\n"));
  TEST_ASSERT_EQUAL_STRING("ERR bad format", send(b, "SET 30 90\n"));
  TEST_ASSERT_EQUAL_STRING("ERR note out of range", send(b, "SET 40 90 45\n"));
  TEST_ASSERT_EQUAL_STRING("ERR note out of range", send(b, "GET 20\n"));
  TEST_ASSERT_EQUAL_STRING("KEY 30 90 45", send(b, "GET 30\n"));
}

void test_pedal_hold_setting() {
  Board m(MASTER);
  TEST_ASSERT_EQUAL_STRING("PEDALHOLD 150", send(m, "GETPEDAL\n"));
  TEST_ASSERT_EQUAL_STRING("OK", send(m, "SETPEDAL 100\n"));
  TEST_ASSERT_EQUAL_STRING("PEDALHOLD 100", send(m, "GETPEDAL\n"));
  TEST_ASSERT_EQUAL_STRING("ERR bad setting", send(m, "SETPEDAL 20\n"));
  TEST_ASSERT_EQUAL_STRING("ERR bad setting", send(m, "SETPEDAL 300\n"));
  m.update(0);
  send(m, "PEDAL 1\n");
  m.update(PEDAL_PRESS_MS);
  TEST_ASSERT_EQUAL_INT(100, m.pedalPower());
}

// checks that one save command only triggers one write
void test_tc_m04_save_asks_once() {
  Board b;
  TEST_ASSERT_FALSE(b.wantsSave());
  TEST_ASSERT_EQUAL_STRING("OK", send(b, "SAVE\n"));
  TEST_ASSERT_TRUE(b.wantsSave());
  TEST_ASSERT_FALSE(b.wantsSave());
}

void test_uses_saved_settings_but_not_blank_memory() {
  KeySettings saved;
  saved.set(9, 100, 50);
  saved.setPedalHold(80);
  Board b;
  b.useSettings(saved);
  TEST_ASSERT_EQUAL_STRING("KEY 30 100 50", send(b, "GET 30\n"));

  KeySettings blank;
  memset((void*)&blank, 0xFF, sizeof(blank));
  Board fresh;
  fresh.useSettings(blank);
  TEST_ASSERT_EQUAL_STRING("KEY 30 90 45", send(fresh, "GET 30\n"));

  Board m(MASTER);
  m.useSettings(saved);
  TEST_ASSERT_EQUAL_STRING("PEDALHOLD 80", send(m, "GETPEDAL\n"));
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_starts_off);
  RUN_TEST(test_hello_identity_plays_nothing);
  RUN_TEST(test_ping);
  RUN_TEST(test_on_off);
  RUN_TEST(test_alloff);
  RUN_TEST(test_tc_r16_rejects_damaged);
  RUN_TEST(test_crlf_and_junk);
  RUN_TEST(test_long_line_recovers);
  RUN_TEST(test_empty_line_ignored);
  RUN_TEST(test_on_sets_key_power);
  RUN_TEST(test_strike_then_hold);
  RUN_TEST(test_tc_r15_timeout_turns_all_off);
  RUN_TEST(test_ping_keeps_notes_on);
  RUN_TEST(test_tc_r16_bad_commands_dont_reset_timer);
  RUN_TEST(test_other_boards_have_their_own_notes);
  RUN_TEST(test_master_has_pedal_and_no_keys);
  RUN_TEST(test_key_board_has_no_pedal);
  RUN_TEST(test_alloff_and_timeout_let_go_of_pedal);
  RUN_TEST(test_tc_m03_set_and_get_key);
  RUN_TEST(test_bad_settings_rejected);
  RUN_TEST(test_pedal_hold_setting);
  RUN_TEST(test_tc_m04_save_asks_once);
  RUN_TEST(test_uses_saved_settings_but_not_blank_memory);
  return UNITY_END();
}
