# 주섬주섬 — Claude Code 작업 안내

## 프로젝트 한 줄 요약
개인 취향 수집첩 앱. 영화·책·공연·전시·장소 등을 모양이 다른 카드로 모으고(도감), 책장에 진열해 구경하는(진열장) 안드로이드 앱이다.
제품 목표: **기록할 일이 없는 날에도 진열장을 열어보고 싶어지는 감성적 만족감** → `docs/product-goal.md`
디자인 규칙(색, 글꼴, 그림자, 카드 모양) → `docs/DESIGN.md`

## 구조
- `www/index.html` — 앱 전체(HTML/CSS/JS 한 파일). **이 파일이 원본**이다. 브라우저로 열어도 그대로 동작한다.
- `www/fonts/` — 고운돋움, Space Grotesk (woff2, OFL). 인터넷 없이 동작하도록 앱에 포함.
- `www/samples.json` — 앱에 들어가는 샘플 데이터. 설정 → "샘플 넣어보기", 빈 도감의 "샘플로 먼저 둘러보기"가 불러온다. 사진은 직접 그린 그림만 쓴다(저작권 문제 없는 것만).
- `samples/my-backup.json` — 개발자 개인 기록 백업(실제 포스터 사진 포함). 앱에 넣지 말 것. 앱의 설정 → 백업 불러오기로 쓰는 용도.
- `assets/` — 아이콘/시작 화면 원본. `npm run prepare-android`가 모든 크기로 변환.
- `scripts/prepare-android.mjs` — android 폴더 생성(없을 때) + 아이콘 + 버전 + 서명 설정 + `cap sync`.
- `scripts/sync-web.mjs` — Claude 웹 버전 HTML을 www/index.html로 옮길 때만 사용(구글 폰트 링크 → 로컬 글꼴).
- `android/` — 자동 생성물. 저장소에 올리지 않는다(.gitignore).
- `.github/workflows/` — 테스트용 APK(푸시마다), 출시용 AAB(수동 실행, 서명 키 Secrets 필요).
- `store/` — 플레이 스토어 등록 자료(설명 문구, 개인정보처리방침, 아이콘 512, 그래픽, 스크린샷).
- `tests/` — 브라우저만으로 도는 자동 확인(`harness.html`, `tests.js`)과 작은 PowerShell 서버(`serve.ps1`). 앱에는 들어가지 않는다.
- `.checkpoints/` — 큰 작업 전 손으로 남긴 복사본(저장소에 올리지 않음).

## 자주 하는 일
- 로컬 실행: `npx serve www` 또는 `python3 -m http.server -d www` 후 브라우저로 열기 (file://로 열면 samples.json을 못 읽음)
  - Node/Python이 없을 때: `powershell -ExecutionPolicy Bypass -File tests/serve.ps1 -Root www -Port 8765`
- 자동 확인: `tests/serve.ps1 -Root . -Port 8766`으로 저장소 루트를 띄우고 `http://localhost:8766/tests/harness.html` → "전체 실행". 테스트는 `tests/tests.js`에 있고 버튼을 직접 눌러 확인한다. 같은 주소(8766)로 앱을 다른 탭에 열어 두면 저장소를 잡고 있어서 테스트가 멈추니 닫고 돌릴 것.
- 안드로이드 준비: `npm install && npm run prepare-android`, 열기: `npx cap open android`
- 버전 올리기: `package.json`의 `version`과 `androidVersionCode`(+1)

## 앱 코드 요점 (www/index.html)
- 저장: 앱/브라우저에서는 IndexedDB(`IDB`), Claude 웹 버전에서는 `window.claude` db. `mode`가 "cloud"|"local".
- 기록 모델: `cleanEntry()` 참고 (cat, title, date, place, with, rating, line, memo, genre, pages(책), photo(dataURL), photoAR, wish(모으는 중), pocket(정리 전), face, size …).
- 모아보기: `renderStats()`, 종류별 통계 `statBlock()`, 등급 뱃지 `badgeList()`(브론즈~다이아 5단계, 기준 `th`), `BTIERS`.
- 카드 모양 9가지: poster, book, ticket, photo, polaroid, postcard, receipt, record, memo → `cardHTML()`.
- 도감 배치: 줄 맞춤(justified) `justifiedHTML()` — 줄마다 높이를 조정해 폭을 꽉 채움.
- 진열장 4단계: 원목 책장 → 유리 진열장(30) → 조명 갤러리(60) → 나만의 미술관(100). `TIERS`, `woodHTML()`, `gridHTML()`.
- 보이는 모습은 기록과 따로 `looks`에 저장한다 (`cleanLooks()` 참고). 기록(entry)은 건드리지 않는다.
  - `looks.dogam` {order, items:{id:{size,design}}} — 도감 편집
  - `looks.shelf` {order, items:{id:{size,archived,design}}, shelves:[{id,name,slots:["e:id"|"p:id"]}]|null, props} — 진열장 꾸미기·보관함·소품
  - `looks.theme` — 진열장 테마 (`THEMES`, `themeSpec()`)
  - order가 null이면 예전 공용 `shelfOrder`, size가 없으면 예전 `entry.size`를 따른다(하위 호환). 화면은 `asLook(ctx,e)`로 만든 복사본을 그린다.
- 편집 모드: `edit`(draft·undo·sel) — `startEdit()`/`finishEdit()`. 도감 편집과 진열장 꾸미기가 같은 구조, 길게 누르기·끌기는 `onPressDown`/`beginDrag`.
- 수집품 디자인: `PRESETS`(기존 9가지 모양을 재사용), `openDesign(ctx,id)`, `designCls()`.
- 안드로이드 전용: `CAP`(Capacitor Filesystem/Share)로 백업·카드 이미지 저장.

## 지킬 것
- 사용자 말투: 한국어, 다정하고 쉬운 말. 화면 문구도 같은 톤.
- 이모지는 사용자 지정 종류 아이콘 외에는 쓰지 않는다(선 아이콘 사용).
- 빌드 전 확인: `node --check` 대신 브라우저로 열어 콘솔 오류가 없는지 본다.
