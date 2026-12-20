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
  - 테스트용 APK(debug)는 `native/android/test-signing.p12`(테스트 전용 키, 비밀번호 android)로 늘 같은 서명을 한다. 그래서 폰에서 지우지 않고 덮어 설치(업데이트)된다. 출시용 키와는 따로다. 이 파일을 바꾸면 폰에서 한 번 지웠다 깔아야 하니 바꾸지 말 것.
- `scripts/sync-web.mjs` — Claude 웹 버전 HTML을 www/index.html로 옮길 때만 사용(구글 폰트 링크 → 로컬 글꼴).
- `native/android/` — 안드로이드 전용 자바 코드 원본(`TicketReaderPlugin.java`: ML Kit 한국어 글자 인식). `prepare-android`가 android 폴더로 복사하고 MainActivity에 등록, build.gradle에 `text-recognition-korean` 의존성을 넣는다.
- `android/` — 자동 생성물. 저장소에 올리지 않는다(.gitignore).
- `.github/workflows/` — 테스트용 APK(푸시마다), 출시용 AAB(수동 실행, 서명 키 Secrets 필요).
- `store/` — 플레이 스토어 등록 자료(설명 문구, 개인정보처리방침, 아이콘 512, 그래픽, 스크린샷).
- `tests/` — 브라우저만으로 도는 자동 확인(`harness.html`, `tests.js`)과 작은 PowerShell 서버(`serve.ps1`). 앱에는 들어가지 않는다.
- `.checkpoints/` — 큰 작업 전 손으로 남긴 복사본(저장소에 올리지 않음).

## 자주 하는 일
- 로컬 실행: `npx serve www` 또는 `python3 -m http.server -d www` 후 브라우저로 열기 (file://로 열면 samples.json을 못 읽음)
  - Node/Python이 없을 때: `powershell -ExecutionPolicy Bypass -File tests/serve.ps1 -Root www -Port 8765`
- 자동 확인: `tests/serve.ps1 -Root . -Port 8766`으로 저장소 루트를 띄우고 `http://localhost:8766/tests/harness.html` → "전체 실행". 테스트는 `tests/tests.js`에 있고 버튼을 직접 눌러 확인한다. 작은 수정 뒤에는 `harness.html?grep=제목 찾기,뒤로`처럼 이름에 든 말로 관련 테스트만 돌리고(바로 시작됨), 큰 작업 뒤에도 관련 테스트만 돌리고, 전체 실행(몇 분 걸림)은 커밋 바로 전에만 한다. 같은 주소(8766)로 앱을 다른 탭에 열어 두면 저장소를 잡고 있어서 테스트가 멈추니 닫고 돌릴 것.
- 안드로이드 준비: `npm install && npm run prepare-android`, 열기: `npx cap open android`
  - 개발 PC에는 Node가 없다. APK는 GitHub에 올리면 Actions가 만든다(`npm install`로 package.json에 새로 넣은 것까지 설치하므로 package-lock.json이 조금 뒤처져도 된다).
- 버전 올리기: `package.json`의 `version`과 `androidVersionCode`(+1). 설정 → 앱 정보의 `APP_VERSION`은 `prepare-android`가 맞춰 준다.
- git: PC에 git이 없으면 GitHub Desktop에 들어 있는 것을 쓴다 (`%LOCALAPPDATA%\GitHubDesktop\app-*\resources\app\git\cmd\git.exe`). 올리기(push)는 로그인 때문에 GitHub Desktop에서 한다.

## 앱 코드 요점 (www/index.html)
- 저장: 앱/브라우저에서는 IndexedDB(`IDB`), Claude 웹 버전에서는 `window.claude` db. `mode`가 "cloud"|"local".
- 기록 모델: `cleanEntry()` 참고 (cat, title, date, place, with, rating, line, memo, genre, pages(책), photo(dataURL), photoAR, wish(모으는 중), pocket(정리 전), face, size …).
- 책 모양 종류(`isBookCat`)는 장소 칸이 '지은이' 칸이 된다. 값은 `entry.author`에 따로 두고(장소 뱃지·추천에 안 섞이게), 화면은 `placeLab()`/`whereOf()`/`placeView()`로 바꿔 보여 준다. 예전에 책에 적은 place 값은 숨기기만 한다.
- 종류별 기록 항목: `cat.fields`(끈 칸만 false: place, with, genre, rating, line. 단 책 모양은 with가 기본으로 꺼져 있고 켜면 true), `cat.num`({label,unit} 숫자 칸, null=일부러 끔, 없으면 책 모양은 페이지/쪽), `cat.count`(세는 단위). `catFields()`/`catNum()`/`catUnit()`, 설정 화면 `openCatFields()`. 숫자 칸 값은 예전 이름 그대로 `entry.pages`에 둔다(소수 한 자리). 꺼 둔 칸의 값은 지우지 않고 숨기기만 한다.
- 종류 순서는 `cats` 배열 순서 그대로(칩·담기 기본 종류·통계). 기본(`DEFAULT_CATS`)은 책이 맨 앞. 설정 → 종류 관리 "순서 바꾸기"(`catOrderMode`, 위·아래 화살표)로 바꾼다.
- 담기 화면 순서: 종류 → 두 갈래 시작 칸(`#fPhotoTop` 안 `startField`/`#fStart`: "제목으로 찾기" `#fFindBtn` → 찾기 칸 `#fQ`/`#fQIn`, "사진으로 채우기" `#fPick` → 티켓 읽기. 찾기 키가 없는 종류는 `.one`으로 사진만, 사진이 들어가면 `.has`로 작아짐) → 제목 → 날짜·장소 … 주머니 화면은 예전 `photoField` 그대로. 버튼 글자는 `pickLab()`으로 바꾼다.
- 책 찾기 `findBooks()`: 적은 그대로·띄어쓰기 뺀 것·가장 긴 낱말로 카카오를 함께 찾고, 적은 글자가 든 제목이 없으면 뒤에서부터 줄여 다시 찾고, 그래도 없으면 국립중앙도서관 제목 검색. `normT()`(띄어쓰기·문장부호 무시)로 맞는 정도를 매겨 줄 세운다.
- 축하 창 `showFound()`: 버튼 없이 저절로 닫힘(평범하면 2.2초, 첫 발견·명예의 전당·뱃지 등 특별한 소식은 4~5초). 누르면 바로 닫힘.
- 달력 `renderCal()`: 칸 높이는 `fitCal()`이 화면 높이에 맞춰 `--dayH`/`--ph`로 정한다(한 화면 꽉 차게). 종류 칩(`calFilter`, `.calchips`, 이번 달에 기록이 있는 종류만)으로 거르고, 하루에 여러 개면 네 개까지 한 칸을 나눠 보여 준다(`.cmulti.g2~g4`, 넘치면 `.more` +N). `.mgrid`는 도감 배치용 이름이라 쓰지 말 것.
- 모아보기: `renderStats()` 위쪽 나눔 `statTab` "stats"(처음, 흰 종이 한 장 `.ssheet`/`.ssec`에 촘촘한 통계 `statBlock()`, 전체는 종류 색으로 쌓은 막대·별점 금빛·요일 모래빛, 먹색 막대 없음) / "ach"(도감 완성도 금빛 고리 `.gring` + 등급 뱃지 `badgeList()`, 브론즈~다이아 5단계, 기준 `th`, `BTIERS`). 모아보기에 책장 고르기 줄은 없다(진열장 → 보기에서).
- 루틴 도장(화면 이름 "루틴"): 도감 기록과 따로 `habits` [{id,name,color,days:["YYYY-MM-DD"]}] (`cleanHabits()`, 프로필·백업에 함께 저장). 달력 담기 왼쪽 `+ 루틴` 버튼 `#fabR` → 도장 모드(`calStamp`): 위쪽 루틴 칩(`stampSel`, 여러 개 함께 고르기)으로 날짜를 누르면 고른 일이 한꺼번에 찍히고 다시 누르면 지워짐(`stampDay()`, 지난날 가능, 다가올 날 막음). 평소 달력엔 날짜 옆 체크 고리(`.hring`, 날짜는 가운데 그대로 두고 숫자 오른쪽에 absolute, 찍은 루틴 색으로 나눈 conic, 몇 개든 같은 크기), 고른 날 아래 "했어요" 줄(`.hdone`). 만들기·고치기 `openHabitForm()`, 설정 → 루틴 관리. 조사는 `jo(s,"은","는")`.
- 카드 모양 9가지: poster, book, ticket, photo, polaroid, postcard, receipt, record, memo → `cardHTML()`.
  - 사진이 없으면 아이콘 대신 `noArt(e,sh)` 그림(포스터 무늬·풍경·LP 슬리브 + 제목). 색은 `artColor(e)`(기록마다 `ART_COL`에서 고정, 디자인 색 우선). 진열장 `vis0`도 같은 그림.
  - photo는 위아래가 물결처럼 파인 옛날 사진(`printV`, CSS mask라 그림자는 `.s-photo`의 drop-shadow로), 책 표지 사진은 직각 모서리에 표지 비율 그대로(`bookAR`, 잘리지 않게), polaroid는 두 장 겹친 즉석 사진(`polV`, 아래 여백에 제목·날짜), ticket은 귀퉁이가 파인 종이 티켓 안의 사진 창(`tkC`, 글자는 사진 밖 종이에만). 시안 비교는 `docs/mockups/card-designs.html`.
- 도감 배치: 줄 맞춤(justified) `justifiedHTML()` — 줄마다 높이를 조정해 폭을 꽉 채움.
- 진열장 머리말: 동그란 버튼 꾸미기(`#ordStart`)·사진으로 남기기(`#shotBtn`)·보기(`#viewBtn` → `openShelfView()`: 전체/월별, 책장과 테마 `#tierBtn` → `openThemePicker()`). 회색 설명 글("N개를 진열해 두었어요")은 둔다.
- 원목 책장 `woodHTML()`: 책 크기는 쪽수(`bookPages()`, 책 모양 종류의 숫자 칸이 '쪽'일 때)에 따라 책등 두께·높이, 표지 크기가 조금씩 다르다. 줄마다 남은 자리가 넓으면 다음 것을 86%까지 줄여 하나 더 넣고, 좁으면 116%까지 키워 꽉 채운다(마지막 줄은 그대로). 폭 계산에 북엔드(13px)도 넣는다.
- 진열장 4단계: 원목 책장 → 유리 진열장(30) → 조명 갤러리(60) → 나만의 미술관(100). `TIERS`, `woodHTML()`, `gridHTML()`. 유리·미술관 칸(`SPAN_G`)은 모양만이 아니라 `itemAR()`로 고른다(가로 1.25 이상은 가로 칸, 네모는 네모 칸). 갤러리 벽은 액자 가로/세로에 맞는 것을 바로 뒤 4개 안에서 당겨 온다. 꾸미기 → 테마에서도 책장 종류를 고를 수 있다(바로 저장).
- 보이는 모습은 기록과 따로 `looks`에 저장한다 (`cleanLooks()` 참고). 기록(entry)은 건드리지 않는다.
  - `looks.dogam` {order, items:{id:{size,design}}} — 도감 편집
  - `looks.shelf` {order, items:{id:{size,archived,design}}, shelves:[{id,name,slots:["e:id"|"p:id"]}]|null, props, noDeco} — 진열장 꾸미기·보관함·소품
    - 원목 책장 빈자리 자동 소품은 꾸미기에 들어갈 때 진짜 소품(props)으로 바뀌고 `noDeco:true`가 붙는다(다시 저절로 생기지 않음). "처음 모습으로"가 지운다.
    - 꾸민 진열장(`shelfCustom()`: shelves가 있거나 `custom:true`)에서는 새 기록이 선반에 끼어들지 않고 `shelfModel().wait`에 모인다. 진열장에 "새로 담은 N개가 전시를 기다려요" 줄(`.spwait`, 누르면 꾸미기), 꾸미기 위에 대기 칸(`.wtray`, `editWaiting()`, 끌어서 놓기 또는 `placeWaiting("front"|"back")`). `finishEdit`이 저절로 놓이는 모습(최신순 한 줄)과 같으면 custom을 지운다.
    - CSS `.srow`는 선반 줄 전용이다. 설정 줄은 `.prow`. 클래스 이름이 겹치지 않게 조심(`.v`, `.hbtn`도 이미 있음).
  - `looks.theme` — 진열장 테마 (`THEMES`, `themeSpec()`)
  - `looks.hist` — 지난 배치 [{id,t,shelf,theme,pin?,name?}]. 꾸미기 `finishEdit`이나 `restoreLayout()`으로 모습이 바뀌면 바뀌기 전 모습을 `pushHist()`로 맨 앞에 남긴다(저절로 남은 것 `HIST_AUTO`=10개, 이름 붙여 보관한 pin은 `HIST_PIN`=20개). 완료 직후 알림의 "되돌리기"(`toast(msg,{label,fn})`), 보기 → 지난 배치 `openShelfHist()`(미리보기는 `withLayout()`으로 잠깐 바꿔 그림).
  - order가 null이면 예전 공용 `shelfOrder`, size가 없으면 예전 `entry.size`를 따른다(하위 호환). 화면은 `asLook(ctx,e)`로 만든 복사본을 그린다.
- 편집 모드: `edit`(draft·undo·sel) — `startEdit()`/`finishEdit()`. 도감 편집과 진열장 꾸미기가 같은 구조, 길게 누르기·끌기는 `onPressDown`/`onPressMove`/`beginDrag`. 길게 눌러 편집이 켜진 뒤 손을 떼지 않고 끌면 바로 옮기고(`press.armed`, 누른 칸은 `.dhold`에 맡겨 터치 유지), 편집 중에는 끌기만 해도 옮긴다(터치는 옆으로 끌 때만, 위아래는 화면 넘기기).
- 도감 한 줄은 3칸(`justifiedHTML`, 크게 한 카드는 가로로 넓을 때만 2칸이라 세로 둘만 있는 줄은 없다). 카드 사이 3px. 덜 찬 마지막 줄도 카드가 폭의 1/3쯤만 차지한다. 아주 넓은 카드가 모여 줄 높이가 BASE의 0.4보다 낮아질 때만 일찍 줄을 넘긴다.
- 도감 진열 방식: 늘어놓기(`openSort`)의 "진열 방식" 전체/월별(`groupMode("dogam")`, 처음 월별, 기기별 localStorage). 전체는 달 구분 없이 한 덩어리. 편집 중에는 늘 월별.
- 다시 보기·다시 가기: 같은 종류 + 같은 제목(띄어쓰기·문장부호 무시, `rvKey`)이면 날짜 순으로 센다(`revisitMap()`, 한 번 그리는 동안만 저장). 두 번째부터 카드 글줄에 `.pk.rv` "두 번째" 표시, 자세히 보기에 "같은 기억, 다른 날" 줄(`.rvrow`, 누르면 그 기록으로).
- 진열장 티켓(`vis0` ticket): 네 귀퉁이가 둥글게 파인 크림색 종이 티켓(`.tkp`, radial-gradient mask) 안에 귀퉁이가 작게 파인 사진(`.tkp>i`), 글자 없음. 도감 티켓 카드(`.s-ticket .ppr` + `.tkw`)도 같은 모양. 바닥 그림자는 `.v-tk::after`. 칸은 세로(`WOOD_BOX.ticket`, `SPAN_G` [1,2]). 시안 `docs/mockups/shelf-ticket2.html`의 1.
- 수집품 디자인: `PRESETS`(기존 9가지 모양을 재사용), `openDesign(ctx,id)`, `designCls()`. 질감·스티커·입체 효과는 `decoLayers()`(`TEXTURES`, `STK_SVG`, `FXS`).
- 테마: `THEMES`(grp: 기본/season/special), 배경 무늬 `DECOS`, 선반 소재 `MATERIALS`.
- 진열장 사진: `shelfImage()`/`openShelfShot()` — SVG foreignObject로 그려 PNG 저장·공유.
- 티켓 읽기: 담기 화면에서 사진을 고르면 `scanTicket()` → `ticketReader()`(안드로이드 `TicketReader.readText`, 브라우저에서는 꺼짐, 자동 확인은 `window.jusomOCR`로 흉내) → `parseTicket(text,lines,places)`가 날짜·장소·제목 후보를 찾아 `#fScan`에 보여 준다. 누르기 전에는 아무 칸도 바꾸지 않는다.
- 제목 찾기: 담기 화면 제목 옆 '찾기' → `openFind()` → `findTitles()`(책 카카오 책 검색, 영화 TMDB search. 알라딘 Open API는 종료됨) → 고르면 `pickFound()`가 `findMore()`(책 쪽수는 국립중앙도서관 서지정보 키가 있을 때만, 영화 감독·러닝타임)와 표지까지 채운다(빈 칸만). 통신은 `httpGet()`(안드로이드는 CapacitorHttp, 자동 확인은 `window.jusomHttp`). 키 `API_KEYS`{kakao,nlk,tmdb}는 저장소에서 늘 빈 값이고, `prepare-android`가 GitHub Secrets `JUSOM_KAKAO_KEY`, `JUSOM_NLK_KEY`, `JUSOM_TMDB_TOKEN`을 앱 안 복사본(android/.../public/index.html)에만 넣는다. 키가 없으면 찾기 버튼이 숨는다.
  - 공연(`isShowCat`)은 KOPIS 공연목록(`pblprfr`, 담기 날짜 앞뒤 2주, 31일 제한) → 상세에서 러닝타임·장르·공연장·포스터. 전시(`isExhibitCat`)는 한국문화정보원 `cultureinfo/realm2`(realmCode D000, keyword) → 장소·사진. 둘 다 XML이라 `httpGet(url,null,"text")` + `xmlItems()`. 키 `kopis`, `culture` ← Secrets `JUSOM_KOPIS_KEY`, `JUSOM_CULTURE_KEY`(공공데이터포털 키는 인코딩/디코딩 어느 쪽이든 됨, `dataKey()`).
- 표 백업(설정 → 백업 아래 "엑셀로 받기"/"CSV로 받기"/"표 불러오기" `#tableFile`): 기록과 루틴을 한 시트에, 맨 앞 `구분` 칸(기록|루틴)으로 나눈다(`TBL_COLS`, `tableRows()`). 사진·진열장 꾸밈은 빠짐(그건 JSON 백업). 엑셀은 라이브러리 없이 직접 만들고 읽는다(`toXLSX`/`zipStore`, `parseXLSX`/`unzip`은 DecompressionStream). 불러오기는 칸 이름 사전 `TBL_SYN`으로 다른 앱 표도 맞추고(`tblMap`), 날짜 `tblDate`(엑셀 날짜 숫자 포함), 별점 `tblRatings`(10점·100점 만점 자동), 미리 보기 `openTableImport()` → `applyTable()`. 같은 종류·제목·날짜는 건너뛰고, 날짜 없으면 정리 전. 자동 확인용 `window.jusomTable`. 불러온 뒤 "표지를 찾아볼까요?" 알림 → `runCovers(ids)`: 사진 없는 기록을 한 개씩(`cover.gap` 1초) `findTitles`로 찾아 `coverPick()`(제목이 띄어쓰기 무시하고 똑같고 하나로 좁혀질 때만)으로 표지와 빈 칸만 채운다. 진행 막대 `#cvBar`(`.cvbar`, 멈추기), 남은 목록은 pref `coverQ`로 앱을 다시 열면 이어서(`resumeCovers`). 설정에 "사진 없는 기록에 표지 채우기" `#coverBtn`(찾기 키가 있을 때만).
- 인스타그램 가져오기(설정 → 백업 "인스타그램에서 가져오기" `#igFile`): 인스타 "내 정보 다운로드"(JSON) zip에서 `posts_N.json`과 그 사진만 읽는다(`readIG`, 메시지·연락처 등은 열지 않음). 깨진 한글은 `igFix`. 미리 보기에서 연도·게시물별로 골라서(`.iglist`) 게시물 하나 = 기록 하나(id `ig`+사진 번호라 다시 넣어도 안 겹침, 날짜는 올린 날, 첫 사진 표지, 글은 메모, 임시 제목 `igTitle`, 정리 전). 휴대폰에서는 이어서 `runCovers(ids,"ig")` → `igOne()`: 표지 글자(ticketReader, 큰 글자 순)로 카카오 책 검색, 찾은 제목이 표지 글자나 글에 들어 있을 때만(짧은 제목은 지은이도) 제목·지은이·쪽수·장르를 채우고 정리 전에서 뺀다. 큐는 `QUEUE`{cover,ig}.
- 안드로이드 뒤로 버튼: `@capacitor/app`의 backButton → `handleBack()` (축하 창 → 시트 → 편집 취소 → 검색 닫기 → 처음 화면 → "앱을 닫을까요?" 물음창, 닫기를 누르면 `App.exitApp()`).
- 시스템 막대 여백: CSS는 `env()` 대신 `var(--sat)`/`var(--sab)`를 쓴다(env, Capacitor가 넣는 `--safe-area-inset-*`, 기기에서 못 받을 때 `fixInsets()`가 넣는 기본값 중 큰 값). `capacitor.config.json`의 SystemBars `insetsHandling`은 "css".
- 안드로이드 전용: `CAP`(Capacitor Filesystem/Share)로 백업·카드 이미지 저장.

## 지킬 것
- 사용자 말투: 한국어, 다정하고 쉬운 말. 화면 문구도 같은 톤.
- 이모지는 쓰지 않는다. 종류 아이콘도 카드 모양 선 아이콘(`shapeIcon`)으로 보여 준다. `cat.emoji` 값은 예전 데이터 호환용으로만 남아 있다.
- 기기별 보기 설정(앱을 열면, 달력 시작 요일, 마지막 백업)은 `pref()`/`setPref()`로 localStorage `jusom-pref-*`에 둔다.
- 빌드 전 확인: `node --check` 대신 브라우저로 열어 콘솔 오류가 없는지 본다.
