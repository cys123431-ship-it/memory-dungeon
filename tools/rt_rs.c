/* 문제의 러스트 프로그램과 함께 링크한다. main보다 먼저 돌면서 화면 출력과 오류 출력을 rt.out에, 입력을 rt.in에 잇는다 */
#include <windows.h>
__attribute__((constructor)) static void start(void) {
  SECURITY_ATTRIBUTES s = { sizeof s, NULL, TRUE };
  HANDLE o = CreateFileA("rt.out", GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, &s, CREATE_ALWAYS, 0, NULL);
  HANDLE i = CreateFileA("rt.in", GENERIC_READ, FILE_SHARE_READ, &s, OPEN_EXISTING, 0, NULL);
  if (o != INVALID_HANDLE_VALUE) { SetStdHandle(STD_OUTPUT_HANDLE, o); SetStdHandle(STD_ERROR_HANDLE, o); }
  if (i != INVALID_HANDLE_VALUE) SetStdHandle(STD_INPUT_HANDLE, i);
}
