/* 문제의 C 프로그램과 함께 링크한다. 출력을 바로 파일에 남기고, 빌린 메모리를 세고, 안 쓴 칸을 0xFE로 채워 "?"로 보이게 한다 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <fcntl.h>
#include <io.h>
struct rt_block { char *p; long long size; int freed; } rt_blocks[64];
int rt_n = 0, rt_bad = 0;
static int find(void *p) { int i; for (i = rt_n - 1; i >= 0; i--) if (rt_blocks[i].p == p) return i; return -1; }
static void add(void *p, size_t n) { if (p && rt_n < 64) { rt_blocks[rt_n].p = p; rt_blocks[rt_n].size = (long long)n; rt_blocks[rt_n].freed = 0; rt_n++; } }
/* 빌린 땅 뒤에 감시 칸 8바이트를 두어, 빌린 크기를 넘겨 쓰면 끝날 때 안다 */
static void *guard(void *p, size_t n) { if (p) memset((char *)p + n, 0xA5, 8); return p; }
void *rt_malloc(size_t n) { void *p = n > 100000000 ? NULL : guard(malloc(n + 8), n); if (p) memset(p, 0xFE, n); add(p, n); return p; }
void *rt_calloc(size_t a, size_t b) { void *p = guard(calloc(1, a * b + 8), a * b); add(p, a * b); return p; }
void rt_free(void *p) { int i; if (!p) return; i = find(p); if (i < 0 || rt_blocks[i].freed) { rt_bad |= 1; return; } rt_blocks[i].freed = 1; /* 주소가 다시 쓰이지 않게 실제로는 두고 내용만 지운다 */ memset(p, 0xFE, (size_t)rt_blocks[i].size); }
void *rt_realloc(void *o, size_t n) { void *p = rt_malloc(n); int i; if (o && p) { i = find(o); if (i >= 0) memcpy(p, o, (size_t)rt_blocks[i].size < n ? (size_t)rt_blocks[i].size : n); rt_free(o); } return p; }
void *(*rt_imp_malloc)(size_t) = rt_malloc; void *(*rt_imp_calloc)(size_t, size_t) = rt_calloc; void *(*rt_imp_realloc)(void *, size_t) = rt_realloc; void (*rt_imp_free)(void *) = rt_free;
static void done(void) { FILE *f = fopen("rt.end", "w"); int i, k, left = 0; for (i = 0; i < rt_n; i++) { left += !rt_blocks[i].freed; for (k = 0; k < 8; k++) if (((unsigned char *)rt_blocks[i].p)[rt_blocks[i].size + k] != 0xA5) rt_bad |= 2; } if (f) { fprintf(f, "%d %d", left, rt_bad); fclose(f); } }
__attribute__((constructor)) static void start(void) { freopen("rt.in", "r", stdin); freopen("rt.out", "wb", stdout); setvbuf(stdout, NULL, _IONBF, 0); _setmode(_fileno(stdout), _O_BINARY); atexit(done); }
