# 메모리 던전

몬스터를 물리치며 C와 러스트를 익히는 게임이다. C는 골렘과 함께 17개 단원 230문제, 러스트는 꽃게와 함께 23개 단원 280문제를 푼다. 제목 화면의 "단원 고르기"에서 C와 러스트를 고른다.

**바로 하기: https://cys123431-ship-it.github.io/memory-dungeon/**

폰에서는 위 주소를 크롬으로 열고 "앱으로 설치"(또는 메뉴의 "홈 화면에 추가")를 누른다. 한 번 열면 인터넷이 없어도 된다. 진도는 그 기기의 브라우저에만 저장된다.

## 고치기

| 할 일 | 명령 |
|---|---|
| PC에서 열기 | `node serve.mjs` → http://127.0.0.1:8311/ |
| 문제 고치기 | `content/chNN.txt`를 고치고 `node tools/build.mjs NN` (gcc, gdb 필요) |
| 러스트 문제 고치기 | `content/rNN.txt`를 고치고 `node tools/build.mjs rNN` (rustc의 windows-gnu 판, gcc, gdb 필요) |
| 올리기 전 | `node tools/pack.mjs` (인터넷 없이 열 때 쓰는 파일 목록을 새로 쓴다) |
| 글 검사 | `node tests/content.test.mjs`, `node tests/rust.test.mjs` |
| 화면 시험 | `node tests/play.test.mjs 단원`, `node tests/webapp.test.mjs`, `node tests/habits.test.mjs`(뒤로 단추, 이어하기, 소리 같은 게임 점검표) (옆 폴더의 Playwright 필요) |
| 화면 전수 검사 | `node tests/audit.mjs 단원…` 뒤에 `python -X utf8 tests/audit-sum.py` |

1장과 11장은 `app/js/ch01.js`, `app/js/ch11.js`에 직접 적혀 있다. 나머지 단원의 정답과 변수 변화는 프로그램을 실제로 컴파일하고 실행해서 얻는다.

화면 시험에 적는 단원 번호는 C가 1~17, 러스트가 100~122(100 + 장 번호)다.

`main`에 올리면 웹앱이 저절로 새로 배포된다.

## 출처

러스트 단원의 차례와 내용은 Dave MacLeod의 [Easy Rust](https://github.com/Dhghomon/easy_rust)(MIT License, Copyright (c) 2020 Dhghomon)를 따랐다. 문제와 설명은 새로 썼다.
