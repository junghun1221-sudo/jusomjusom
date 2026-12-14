/* 주섬주섬 자동 확인 — 브라우저만으로 돌아가는 작은 테스트 모음
   tests/serve.ps1로 저장소 루트를 띄운 뒤 /tests/harness.html을 열고 "전체 실행"을 누르면 돼요.
   결과는 window.__results 에도 남아요. */
"use strict";
const F = document.getElementById("f");
const W = () => F.contentWindow, D = () => F.contentDocument;
const $$ = (s, root) => [...(root || D()).querySelectorAll(s)];
const $1 = (s, root) => (root || D()).querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let errs = [];

async function wait(fn, ms = 4000, what = "조건") {
  const t0 = Date.now();
  for (;;) {
    let v; try { v = fn(); } catch (e) { v = null; }
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error(what + " 기다리다 시간 초과");
    await sleep(40);
  }
}
function clearStore() {
  return new Promise(res => {
    try { localStorage.clear(); } catch (e) {}
    const r = indexedDB.deleteDatabase("jusom");
    r.onsuccess = r.onerror = r.onblocked = () => res();
  });
}
async function boot(opt = {}) {
  const { fresh = true, hash = "dogam" } = opt;
  F.src = "about:blank"; await sleep(30);
  if (fresh) await clearStore();
  await new Promise(res => { F.onload = res; F.src = "/www/index.html?v=" + (window.__bust || (window.__bust = Date.now())) + "#" + hash; /* 고친 앱 파일을 캐시 말고 새로 읽어요 */ });
  const w = W();
  w.addEventListener("error", e => errs.push(String(e.message)));
  w.addEventListener("unhandledrejection", e => errs.push("rej: " + String(e.reason && (e.reason.message || e.reason))));
  const ce = w.console.error; w.console.error = function () { errs.push([...arguments].join(" ")); ce.apply(w.console, arguments); };
  await wait(() => $1("#main") && $1("#main").children.length, 4000, "첫 화면");
  await sleep(150);
}
function btn(text, root) {
  const vis = $$("button", root).filter(b => b.offsetParent !== null);
  /* 글자가 없는 동그란 버튼(진열장 꾸미기 등)은 aria-label로 찾음 */
  return vis.find(b => b.textContent.replace(/\s+/g, " ").trim().includes(text)) || vis.find(b => b.getAttribute("aria-label") === text);
}
/* 진열장 머리말 '보기' → 책장과 테마 */
async function openTierBtn() { $1("#viewBtn").click(); (await wait(() => $1("#sheet #tierBtn"), 1500, "보기 창")).click(); }
async function clickEdit() { const b = await wait(() => $1("#editBtn"), 3000, "편집 버튼"); b.click(); await sleep(80); return b; }
async function clickText(text, root) { const b = await wait(() => btn(text, root), 3000, "'" + text + "' 버튼"); b.click(); await sleep(80); return b; }
function readStore() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("jusom", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => {
      try {
        const q = r.result.transaction("kv").objectStore("kv").get("memory-box-v1");
        q.onsuccess = () => { r.result.close(); const v = q.result; res(v ? (typeof v === "string" ? JSON.parse(v) : v) : null); };
        q.onerror = () => rej(q.error);
      } catch (e) { r.result.close(); res(null); }
    };
    r.onerror = () => rej(r.error);
  });
}
async function storeAfterSave() { await sleep(250); return readStore(); }
function eq(a, b, msg) { if (a !== b) throw new Error((msg || "값") + ": 기대 " + JSON.stringify(b) + ", 실제 " + JSON.stringify(a)); }
function ok(v, msg) { if (!v) throw new Error(msg || "확인 실패"); }
async function loadSamples() {
  await boot();
  await clickText("샘플로 먼저 둘러보기");
  await wait(() => $$("#main [data-id]").length >= 20, 5000, "샘플 카드");
  await sleep(200);
}
function cards() { return $$("#main .jitem [data-id]"); }
function setInput(el, v) { el.value = v; el.dispatchEvent(new (W().Event)("input", { bubbles: true })); }
function pointer(el, type, x, y, extra) {
  const r = el.getBoundingClientRect();
  const o = Object.assign({ bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x == null ? r.left + r.width / 2 : x, clientY: y == null ? r.top + r.height / 2 : y }, extra || {});
  el.dispatchEvent(new (W().PointerEvent)(type, o));
}
async function longPress(el, ms = 650) { pointer(el, "pointerdown"); await sleep(ms); pointer(el, "pointerup"); el.dispatchEvent(new (W().MouseEvent)("click", { bubbles: true, cancelable: true })); await sleep(120); }

const TESTS = [];
const T = (name, fn) => TESTS.push({ name, fn });

/* ---------- 기본 기능 ---------- */
T("빈 도감에 샘플 버튼이 보이고, 누르면 23개가 들어와요", async () => {
  await loadSamples();
  const st = await storeAfterSave();
  eq(st.entries.length, 23, "저장된 기록 수");
  ok(/VOL\. 20/.test($1("#head").textContent), "머리말 VOL. 20");
});
T("카드를 누르면 기억 보기가 열리고, 고쳐 쓰기로 제목을 바꿀 수 있어요", async () => {
  await loadSamples();
  const c = $$("#main [data-id]").find(b => b.getAttribute("aria-label").includes("아몬드"));
  ok(c, "아몬드 카드"); c.click(); await sleep(150);
  ok(!$1("#overlay").hidden, "기억 보기 열림");
  await clickText("고쳐 쓰기");
  setInput(await wait(() => $1("#fTitle")), "아몬드 (다시 읽음)");
  await clickText("고쳐 두기");
  const st = await storeAfterSave();
  ok(st.entries.some(e => e.title === "아몬드 (다시 읽음)"), "바뀐 제목 저장");
});
T("새 기억을 담고, 지우기를 두 번 눌러 지울 수 있어요", async () => {
  await loadSamples();
  $1("#fab").click(); await sleep(100);
  setInput(await wait(() => $1("#fTitle")), "테스트 기록");
  await clickText("도감에 담기");
  await sleep(200);
  const ok1 = btn("좋아요", $1("#found")); if (ok1) ok1.click();
  let st = await storeAfterSave();
  const e = st.entries.find(x => x.title === "테스트 기록"); ok(e, "새 기록 저장");
  const c = $1('#main [data-id="' + e.id + '"]'); ok(c, "새 카드 표시"); c.click(); await sleep(120);
  await clickText("지우기"); await clickText("정말 지울까요?");
  st = await storeAfterSave();
  ok(!st.entries.some(x => x.title === "테스트 기록"), "지워짐");
});
T("평범하게 담으면 축하 카드가 버튼 없이 잠깐 떴다가 저절로 닫혀요", async () => {
  await loadSamples();
  $1("#fab").click(); await sleep(100);
  setInput(await wait(() => $1("#fTitle")), "저절로 닫힘");
  await clickText("도감에 담기");
  const f = await wait(() => !$1("#found").hidden && $1("#found"), 2000, "축하 카드");
  ok(/새로운 기억을 주웠어요/.test(f.textContent), "문구");
  ok(!$1("#found button"), "버튼 없음");
  await wait(() => $1("#found").hidden, 3500, "저절로 닫힘");
});
T("특별한 소식(첫 발견)이 있으면 축하 카드가 조금 더 오래 남았다가 닫히고, 누르면 바로 닫혀요", async () => {
  await boot();
  $1("#fab").click(); await sleep(100);
  setInput(await wait(() => $1("#fTitle")), "첫 기록");
  await clickText("도감에 담기");
  await wait(() => !$1("#found").hidden, 2000, "축하 카드");
  ok(!$1("#found button"), "버튼 없음");
  await sleep(2600);
  ok(!$1("#found").hidden, "아직 열려 있음");
  $1("#found .box").click(); await sleep(60); ok($1("#found").hidden, "누르면 닫힘");
});
T("처음 종류 순서는 책이 맨 앞이고, 설정에서 순서를 바꾸면 담기 화면과 도감에도 그대로 나와요", async () => {
  await boot();
  $1("#fab").click(); await sleep(100);
  const chips = () => $$("#fCats .chip").map(b => b.textContent.trim());
  eq(chips()[0], "책", "처음 맨 앞"); eq($1("#fCats .chip[aria-pressed=true]").textContent.trim(), "책", "책이 골라져 있음");
  await clickText("취소", $1("#sheet"));
  $1('.tab[data-v="more"]').click(); await sleep(200);
  await clickText("순서 바꾸기");
  $1('[data-cdn="0"]').click(); await sleep(250);
  await clickText("다 했어요");
  const st = await storeAfterSave(); const order = (st.cats || st.categories || []).map(c => c.id);
  eq(order.slice(0, 2).join(), "movie,book", "저장된 순서");
  $1('.tab[data-v="dogam"]').click(); await sleep(150);
  $1("#fab").click(); await sleep(100);
  eq(chips().slice(0, 2).join(), "영화,책", "담기 화면 순서");
  eq($1("#fCats .chip[aria-pressed=true]").textContent.trim(), "영화", "맨 앞이 골라져 있음");
});
T("책은 장소 칸 대신 지은이 칸이 나오고, 지은이로 저장돼요", async () => {
  await loadSamples();
  $1("#fab").click(); await sleep(100);
  setInput(await wait(() => $1("#fTitle")), "지은이 테스트");
  await clickText("영화", $1("#fCats")); await sleep(60);
  setInput($1("#fPlace"), "CGV");
  await clickText("책", $1("#fCats")); await sleep(60);
  eq($1("#fPlaceL").textContent, "지은이", "칸 이름"); eq($1("#fPlace").value, "", "장소 값은 따로 둠");
  setInput($1("#fPlace"), "한강");
  await clickText("도감에 담기"); await sleep(200);
  const ok1 = btn("좋아요", $1("#found")); if (ok1) ok1.click();
  const st = await storeAfterSave();
  const e = st.entries.find(x => x.title === "지은이 테스트"); ok(e, "저장");
  eq(e.author, "한강", "지은이"); eq(e.place, "", "장소는 비어 있음");
  $1('#main [data-id="' + e.id + '"]').click(); await sleep(150);
  ok(/지은이\s*한강/.test($1("#sheet").textContent), "자세히 보기에 지은이");
});
T("같은 작품을 또 담으면 '두 번째' 표시가 붙고, 자세히 보기에 지난 기록이 나란히 보여요", async () => {
  await loadSamples();
  const old = (await readStore()).entries.find(x => x.title === "아몬드"); ok(old, "샘플 아몬드");
  $1("#fab").click(); await sleep(100);
  setInput(await wait(() => $1("#fTitle")), "아몬드 !");
  await clickText("책", $1("#fCats")); await sleep(60);
  await clickText("도감에 담기"); await sleep(200);
  const ok1 = btn("좋아요", $1("#found")); if (ok1) ok1.click();
  const st = await storeAfterSave();
  const e = st.entries.find(x => x.title === "아몬드 !"); ok(e, "저장");
  const c = await wait(() => $1('#main [data-id="' + e.id + '"]'), 3000, "새 카드");
  ok(/두 번째/.test(c.getAttribute("aria-label")), "카드 이름에 두 번째");
  ok(!/번째/.test($1('#main [data-id="' + old.id + '"]').getAttribute("aria-label")), "첫 기록엔 표시 없음");
  c.click(); await sleep(150);
  const items = $$("#sheet .rvi"); eq(items.length, 2, "나란히 보이는 기록 수");
  ok(items[1].classList.contains("cur"), "지금 보는 기록은 두 번째");
  items[0].click(); await sleep(150);
  ok($1("#sheet .rvi.cur") === $$("#sheet .rvi")[0], "첫 번째 기록으로 넘어감");
  ok(/아몬드/.test($1("#sheet .dtitle").textContent) && !/!/.test($1("#sheet .dtitle").textContent), "지난 기록 제목");
});
T("도감 · 명예의 전당 분류를 고르면 별 5개만 보이고, 다른 종류를 누르면 풀려요", async () => {
  await loadSamples();
  const chip = $1('#main .chip[data-f="rare"]'); ok(chip, "명예의 전당 칩"); chip.click(); await sleep(120);
  const labs = $$("#main .jitem [data-id]").map(b => b.getAttribute("aria-label") || "");
  ok(labs.length > 0 && labs.every(l => /명예의 전당/.test(l)), "별 5개만 보임 (" + labs.length + ")");
  eq($1('#main .chip[data-f="rare"]').getAttribute("aria-pressed"), "true", "칩 눌림");
  eq($1('#main .chip[data-f="all"]').getAttribute("aria-pressed"), "false", "전체는 꺼짐");
  $1('#main .chip[data-f="movie"]').click(); await sleep(120);
  eq($1('#main .chip[data-f="rare"]').getAttribute("aria-pressed"), "false", "다른 종류를 누르면 풀림");
  ok($$("#main .jitem [data-id]").some(b => !/명예의 전당/.test(b.getAttribute("aria-label"))), "다시 다 보임");
});
T("종류 필터와 검색이 동작해요", async () => {
  await loadSamples();
  const chip = $$('#main .chip[data-f="book"]')[0]; chip.click(); await sleep(120);
  const n = cards().length; eq(n, 3, "책 카드 수");
  $$('#main .chip[data-f="all"]')[0].click(); await sleep(80);
  $1("#searchBtn").click(); await sleep(80);
  setInput($1("#q"), "아몬드"); await sleep(150);
  eq(cards().length, 1, "검색 결과");
});
T("진열장이 열리고 20개가 진열돼요", async () => {
  await loadSamples();
  $1('.tab[data-v="shelf"]').click(); await sleep(250);
  const n = $$("#main [data-id]").length; ok(n >= 20, "진열된 수 " + n);
});
T("다시 열어도 기록이 남아 있어요", async () => {
  await loadSamples();
  await boot({ fresh: false });
  await wait(() => cards().length >= 20, 4000, "다시 연 뒤 카드");
});
T("개인 백업 파일을 불러오면 기록이 하나도 빠지지 않아요", async () => {
  await boot();
  const raw = await (await fetch("/samples/my-backup.json", { cache: "no-store" })).text();
  const src = JSON.parse(raw);
  const file = new File([raw], "my-backup.json", { type: "application/json" });
  const inp = $1("#importFile"); const dt = new (W().DataTransfer)(); dt.items.add(file); inp.files = dt.files;
  inp.dispatchEvent(new (W().Event)("change", { bubbles: true }));
  await wait(() => cards().length >= 10, 6000, "불러온 카드");
  const st = await storeAfterSave();
  eq(st.entries.length, src.entries.length, "기록 수");
  for (const e of src.entries) {
    const g = st.entries.find(x => x.id === e.id); ok(g, "빠진 기록 " + e.id);
    ["title", "date", "memo", "line", "place", "rating", "photo"].forEach(k => eq(String(g[k] || ""), String(e[k] || ""), e.title + " " + k));
  }
});

T("도감 · 늘어놓기에서 진열 방식을 전체로 바꾸면 달 구분 없이 한 줄기로 보여요", async () => {
  await loadSamples();
  ok($$("#main .sect").length > 1, "처음엔 월별");
  $1("#sortBtn").click(); await wait(() => $1('#sheet [data-grp="all"]'), 2000, "진열 방식");
  $1('#sheet [data-grp="all"]').click(); await sleep(100);
  eq($$("#main .sect").length, 1, "전체는 한 덩어리");
  $1('#sheet [data-grp="month"]').click(); await sleep(100);
  ok($$("#main .sect").length > 1, "월별로 돌아옴");
  $1("#soDone").click();
});

T("표 백업: 엑셀로 받은 걸 다시 읽으면 같고, 다른 앱 CSV도 칸 이름으로 맞춰 불러와요", async () => {
  await loadSamples();
  const J = W().jusomTable, rows = J.tableRows();
  const back = await J.parseXLSX(await J.toXLSX(rows).arrayBuffer());
  eq(back.length, rows.length, "엑셀 줄 수");
  eq(String(back[1][2]), String(rows[1][2]), "엑셀 제목");
  eq(J.parseCSV(J.toCSV(rows)).length, rows.length, "CSV 줄 수");
  const csv = '도서명,저자,읽은 날짜,평점,독후감\n표테스트책,김작가,2024년 3월 5일,8,"두\n줄"\n표테스트책2,이작가,,10,\n';
  const file = new File([csv], "other.csv", { type: "text/csv" });
  const inp = $1("#tableFile"); const dt = new (W().DataTransfer)(); dt.items.add(file); inp.files = dt.files;
  inp.dispatchEvent(new (W().Event)("change", { bubbles: true }));
  await wait(() => $1("#tblGo"), 3000, "미리 보기");
  ok(/기록 2개/.test($1(".tblsum").textContent), "미리 보기 개수");
  $1("#tblGo").click();
  const st = await storeAfterSave();
  const a = st.entries.find(e => e.title === "표테스트책"), b = st.entries.find(e => e.title === "표테스트책2");
  ok(a && b, "불러온 기록");
  eq(a.date, "2024-03-05", "날짜"); eq(a.author, "김작가", "지은이"); eq(a.rating, 4, "10점 만점 별점"); eq(a.memo, "두\n줄", "메모");
  ok(b.pocket, "날짜 없으면 정리 전");
});

T("표지 자동 찾기: 제목이 딱 맞는 것만 표지·빈 칸을 채우고, 애매하면 비워 둬요", async () => {
  await loadSamples();
  const cv = W().document.createElement("canvas"); cv.width = 20; cv.height = 30; cv.getContext("2d").fillRect(0, 0, 20, 30);
  const blob = await new Promise(res => cv.toBlob(res, "image/png"));
  W().jusomKeys = { kakao: "k" };
  W().jusomHttp = async (url, h, asBlob) => {
    if (asBlob) return blob;
    const q = decodeURIComponent((/query=([^&]+)/.exec(url) || [])[1] || "");
    if (/표지맞는책/.test(q)) return { documents: [{ title: "표지 맞는 책", authors: ["가작가"], thumbnail: "https://x/a.jpg", isbn: "9780000000001" }] };
    if (/같은제목/.test(q)) return { documents: [{ title: "같은 제목", authors: ["갑"], thumbnail: "https://x/b.jpg" }, { title: "같은 제목", authors: ["을"], thumbnail: "https://x/c.jpg" }] };
    return { documents: [{ title: "전혀 다른 책", authors: ["병"], thumbnail: "https://x/d.jpg" }] };
  };
  const csv = "제목,종류,날짜\n표지맞는책,책,2024-01-01\n같은제목,책,2024-01-02\n없는책제목,책,2024-01-03\n";
  const inp = $1("#tableFile"); const dt = new (W().DataTransfer)(); dt.items.add(new File([csv], "c.csv", { type: "text/csv" })); inp.files = dt.files;
  inp.dispatchEvent(new (W().Event)("change", { bubbles: true }));
  (await wait(() => $1("#tblGo"), 3000, "미리 보기")).click();
  W().jusomCover.gap = 0;
  const act = await wait(() => { const b = $1("#toast .tact"); return b && /표지를 찾아볼까요/.test($1("#toast").textContent) ? b : null; }, 6000, "표지 찾기 물음");
  act.click();
  await wait(() => /표지를 채웠어요/.test($1("#toast").textContent), 6000, "다 찾음");
  ok(/3개 중 1개/.test($1("#toast").textContent), "1개만 채움: " + $1("#toast").textContent);
  const st = await storeAfterSave();
  const g = t => st.entries.find(e => e.title === t);
  ok(g("표지맞는책").photo, "딱 맞으면 표지"); eq(g("표지맞는책").author, "가작가", "빈 지은이 채움");
  ok(!g("같은제목").photo, "같은 제목이 여럿이면 비워 둠"); ok(!g("없는책제목").photo, "안 맞으면 비워 둠");
  ok(!$1("#cvBar"), "진행 막대 닫힘");
  delete W().jusomHttp; delete W().jusomKeys;
});

T("인스타그램 가져오기: 게시물만 읽어 정리 전에 넣고, 표지 글자로 책 제목을 찾아요", async () => {
  await boot();
  const cv = W().document.createElement("canvas"); cv.width = 30; cv.height = 40; cv.getContext("2d").fillRect(0, 0, 30, 40);
  const png = new Uint8Array(await (await new Promise(res => cv.toBlob(res, "image/png"))).arrayBuffer());
  const moji = s => String.fromCharCode(...new TextEncoder().encode(s));/* 인스타 파일의 깨진 한글 모양 */
  const posts = [{ media: [{ uri: "media/posts/111.png", creation_timestamp: 1700000000, title: moji("심작가 책 세 권째. 좋았다\n둘째 줄") }] },
    { title: moji("여러 장 올린 날"), media: [{ uri: "media/posts/222.png", creation_timestamp: 1700100000, title: "" }, { uri: "media/posts/223.png" }] }];
  const enc = new TextEncoder();
  const zip = W().jusomIG.zipStore([["your_instagram_activity/media/posts_1.json", enc.encode(JSON.stringify(posts))],
    ["your_instagram_activity/messages/inbox/a/message_1.json", enc.encode("{}")],
    ["media/posts/111.png", png], ["media/posts/222.png", png], ["media/posts/223.png", png]]);
  let n = 0;
  W().jusomOCR = async () => (++n === 1 ? { text: "아몬드\n손원평", lines: [{ text: "아몬드", h: 80 }, { text: "손원평", h: 30 }] } : { text: "흐릿", lines: [{ text: "흐릿", h: 20 }] });
  W().jusomKeys = { kakao: "k" };
  W().jusomHttp = async url => /%EC%95%84%EB%AA%AC%EB%93%9C/.test(url) ? { documents: [{ title: "아몬드", authors: ["손원평"], isbn: "" }] } : { documents: [] };
  W().jusomCover.gap = 0;
  const send = () => { const inp = $1("#igFile"); const dt = new (W().DataTransfer)(); dt.items.add(new File([zip], "instagram.zip", { type: "application/zip" })); inp.files = dt.files; inp.dispatchEvent(new (W().Event)("change", { bubbles: true })); };
  send();
  const go = await wait(() => $1("#igGo"), 4000, "미리 보기");
  ok(/게시물 2개/.test($1(".tblsum").textContent), "게시물 수");
  go.click();
  await wait(() => /책 제목을 찾았어요/.test($1("#toast").textContent), 8000, "제목 찾기 끝");
  const st = await storeAfterSave();
  const a = st.entries.find(e => e.id === "ig111"), b = st.entries.find(e => e.id === "ig222");
  ok(a && b, "두 게시물이 기록으로");
  eq(a.title, "아몬드", "표지 글자로 찾은 제목"); eq(a.author, "손원평", "지은이"); ok(!a.pocket, "제목 찾으면 정리 전에서 빠짐");
  ok(/좋았다/.test(a.memo), "깨진 한글을 바로잡아 메모로"); ok(a.photo, "첫 사진이 표지"); ok(/^2023-11-1[45]$/.test(a.date), "올린 날");
  ok(b.pocket && b.photo, "못 찾으면 사진과 함께 정리 전"); eq(b.title, "여러 장 올린 날", "글 첫 줄이 임시 제목");
  W().jusomBack(); await sleep(100);
  send();
  await wait(() => $1("#igGo"), 4000, "다시 미리 보기");
  ok(/이미 가져온 2개/.test($1(".tblsum").textContent) && $1("#igGo").disabled, "같은 파일은 다시 안 들어감");
  delete W().jusomHttp; delete W().jusomKeys; delete W().jusomOCR;
});

/* ---------- 1차: 도감 편집 ---------- */
const inEdit = () => document.body && $1("#etool") && !$1("#etool").hidden;
async function enterDogamEdit() { await loadSamples(); await clickEdit(); await wait(() => inEdit(), 2000, "편집 모드"); }
const jitems = () => $$("#main .jitem[data-eid]");
const firstSect = () => { const s = $1("#main .sect + .jgrid") || $1("#main .jgrid"); return $$(".jitem[data-eid]", s); };
async function dragTo(srcIt, dstIt, after) {
  const h = $1(".ehdl", srcIt) || srcIt;
  pointer(h, "pointerdown"); await sleep(200);
  const r = dstIt.getBoundingClientRect(); const x = after ? r.right - 6 : r.left + 6, y = r.top + r.height / 2;
  pointer(D().documentElement, "pointermove", x, y); await sleep(60);
  pointer(D().documentElement, "pointermove", x + (after ? -1 : 1), y); await sleep(60);
  pointer(D().documentElement, "pointerup", x, y); await sleep(150);
}
T("1차 · 편집 버튼으로 도감 편집이 열리고, 하단이 편집 도구로 바뀌어요", async () => {
  await enterDogamEdit();
  ok(/도감 편집/.test($1("#head").textContent), "머리말 '도감 편집'");
  ok(btn("취소", $1("#head")) && btn("완료", $1("#head")), "취소·완료 버튼");
  eq(W().getComputedStyle($1("nav.bar")).display, "none", "아래 메뉴 숨김");
  eq(W().getComputedStyle($1("#fab")).display, "none", "담기 버튼 숨김");
  ["이동", "크기", "디자인", "초기화", "삭제"].forEach(l => ok(btn(l, $1("#etool")), l + " 버튼"));
  ok(jitems().length >= 20 && $$(".echk", $1("#main")).length >= 20, "체크 표시");
  ok(/끌어서 옮기거나/.test($1("#main").textContent), "안내 문구");
});
T("1차 · 카드를 골라 크기를 크게 바꾸고 완료하면 다시 열어도 남아 있어요", async () => {
  await enterDogamEdit();
  const it = jitems()[0], id = it.dataset.eid; $1("[data-id]", it).click(); await sleep(80);
  ok(/1개 선택/.test($1("#eCount").textContent), "1개 선택 표시");
  await clickText("크기", $1("#etool")); await clickText("크게", $1("#sheet"));
  await clickText("완료", $1("#head"));
  let st = await storeAfterSave(); eq(st.looks.dogam.items[id] && st.looks.dogam.items[id].size, "big", "저장된 크기");
  const orig = (await (await fetch("/www/samples.json", { cache: "no-store" })).json()).entries.find(e => e.id === id);
  eq(st.entries.find(e => e.id === id).size || "", orig.size || "", "기록 자체는 바뀌지 않음");
  await boot({ fresh: false }); await wait(() => jitems().length >= 20);
  st = await readStore(); eq(st.looks.dogam.items[id].size, "big", "다시 연 뒤 크기");
});
T("1차 · 취소하면 편집 전 모습으로 돌아가요", async () => {
  await enterDogamEdit();
  const it = jitems()[0], id = it.dataset.eid; const w0 = it.getBoundingClientRect().width;
  $1("[data-id]", it).click(); await sleep(60);
  await clickText("크기", $1("#etool")); await clickText("크게", $1("#sheet")); await sleep(80);
  await clickText("취소", $1("#head")); await clickText("버리기", $1("#sheet"));
  ok(!inEdit(), "편집 끝남");
  const st = await storeAfterSave(); ok(!(st.looks && st.looks.dogam.items[id]), "저장 안 됨");
  const w1 = $1('#main .jitem[data-eid="' + id + '"]').getBoundingClientRect().width; ok(Math.abs(w1 - w0) < 2, "크기 그대로");
});
T("1차 · 되돌리기로 방금 바꾼 것을 되돌려요", async () => {
  await enterDogamEdit();
  ok($1("#eUndo").disabled, "처음엔 되돌리기 꺼짐");
  $1("[data-id]", jitems()[0]).click(); await clickText("크기", $1("#etool")); await clickText("작게", $1("#sheet")); await sleep(60);
  ok(!$1("#eUndo").disabled, "되돌리기 켜짐"); $1("#eUndo").click(); await sleep(60);
  ok($1("#eUndo").disabled, "되돌린 뒤 꺼짐");
});
T("1차 · 카드를 길게 누르면 그 카드가 골라진 채로 편집이 시작돼요", async () => {
  await loadSamples();
  const it = jitems()[2], id = it.dataset.eid;
  await longPress($1("[data-id]", it), 700);
  await wait(() => inEdit(), 1500, "편집 모드");
  ok($1('#main .jitem[data-eid="' + id + '"]').classList.contains("sel"), "길게 누른 카드 골라짐");
  ok($1("#overlay").hidden, "기억 보기는 안 열림");
});
/* 꾹 누르지 않고 바로 끌기: 먼저 옆으로 20px 움직여 끌기를 시작하고 목표로 간다 */
async function quickDrag(srcIt, dstIt, hold) {
  const r0 = srcIt.getBoundingClientRect(), x0 = r0.left + r0.width / 2, y0 = r0.top + r0.height / 2;
  pointer(srcIt, "pointerdown", x0, y0); await sleep(hold || 0);
  pointer(D().documentElement, "pointermove", x0 - 20, y0); await sleep(60);
  const r = (typeof dstIt === "function" ? dstIt() : dstIt).getBoundingClientRect(), x = r.left + 6, y = r.top + r.height / 2;
  pointer(D().documentElement, "pointermove", x, y); await sleep(250);
  pointer(D().documentElement, "pointermove", x + 1, y); await sleep(60);
  pointer(D().documentElement, "pointerup", x, y); await sleep(150);
}
T("1차 · 편집 중에는 꾹 누르지 않고 옆으로 끌기만 해도 옮겨져요", async () => {
  await enterDogamEdit();
  const its = firstSect(); ok(its.length >= 3, "첫 달 카드 3개 이상");
  const c = its[2].dataset.eid;
  await quickDrag($1("[data-id]", its[2]), its[0]);
  eq(firstSect()[0].dataset.eid, c, "끈 카드가 맨 앞");
});
T("1차 · 카드를 길게 눌러 편집이 켜지면 손을 떼지 않고 바로 끌어 옮겨요", async () => {
  await loadSamples(); await wait(() => firstSect().length >= 3, 3000, "카드");
  const c = firstSect()[2].dataset.eid;
  await quickDrag($1("[data-id]", firstSect()[2]), () => firstSect()[0], 650);
  ok(inEdit(), "편집 켜짐");
  eq(firstSect()[0].dataset.eid, c, "끈 카드가 맨 앞");
  ok($1("#overlay").hidden, "기억 보기는 안 열림");
});
T("1차 · 끌어서 같은 달 안에서 순서를 바꾸고 저장해요", async () => {
  await enterDogamEdit();
  const its = firstSect(); ok(its.length >= 3, "첫 달 카드 3개 이상");
  const a = its[0].dataset.eid, c = its[2].dataset.eid;
  await dragTo(its[2], its[0], false);
  const now = firstSect().map(x => x.dataset.eid); eq(now[0], c, "끈 카드가 맨 앞");
  await clickText("완료", $1("#head"));
  const st = await storeAfterSave(); const o = st.looks.dogam.order;
  ok(o.indexOf(c) < o.indexOf(a), "저장된 순서");
});
T("1차 · 끄는 동안 카드가 미리 새 자리로 가고, 주변 카드가 비켜나요", async () => {
  await enterDogamEdit();
  const its = firstSect(); ok(its.length >= 3, "첫 달 카드 3개 이상");
  const a = its[0].dataset.eid, c = its[2].dataset.eid;
  pointer($1(".ehdl", its[2]), "pointerdown"); await sleep(200);
  const r = its[0].getBoundingClientRect();
  pointer(D().documentElement, "pointermove", r.left + 6, r.top + r.height / 2); await sleep(120);
  const mid = firstSect().map(x => x.dataset.eid);
  eq(mid[0], c, "놓기 전에 이미 맨 앞");
  eq(mid[1], a, "원래 첫 카드는 한 칸 비켜남");
  ok(firstSect()[0].classList.contains("dragging"), "새 자리는 흐린 자리 표시");
  ok($1(".dghost"), "손에 든 카드가 따라다님");
  pointer(D().documentElement, "pointercancel", r.left + 6, r.top + r.height / 2); await sleep(150);
  eq(firstSect()[0].dataset.eid, a, "취소되면 제자리로");
  ok(!$1(".dghost") && !$1(".dhold"), "끌기 흔적 정리");
  await dragTo(firstSect()[2], firstSect()[0], false);
  eq(firstSect()[0].dataset.eid, c, "놓으면 그대로 확정");
  $1("#eUndo").click(); await sleep(120);
  eq(firstSect()[0].dataset.eid, a, "되돌리기 한 번에 끌기 전으로");
});
T("2차 · 진열장에서도 끄는 동안 수집품이 미리 비켜나요", async () => {
  await enterShelfEdit();
  const sids = () => $$("#main [data-sid^='e:']");
  const s = sids(); ok(s.length >= 3, "수집품 3개 이상");
  const a = s[0].dataset.sid, c = s[2].dataset.sid;
  pointer(s[2], "pointerdown"); await sleep(400);
  const r = s[0].getBoundingClientRect();
  pointer(D().documentElement, "pointermove", r.left + 3, r.top + r.height / 2); await sleep(120);
  const mid = sids().map(x => x.dataset.sid);
  eq(mid[0], c, "놓기 전에 이미 맨 앞");
  ok(mid.indexOf(a) > 0, "원래 첫 수집품이 뒤로 비켜남");
  pointer(D().documentElement, "pointerup", r.left + 3, r.top + r.height / 2); await sleep(150);
  eq(sids()[0].dataset.sid, c, "놓으면 확정");
});
T("1차 · 삭제는 확인을 받고, 완료할 때 지워져요", async () => {
  await enterDogamEdit();
  const id = jitems()[1].dataset.eid; $1("[data-id]", jitems()[1]).click();
  await clickText("삭제", $1("#etool")); await clickText("1개 지우기", $1("#sheet"));
  ok(!$1('#main .jitem[data-eid="' + id + '"]'), "화면에서 빠짐");
  let st = await storeAfterSave(); eq(st.entries.length, 23, "완료 전엔 그대로");
  await clickText("완료", $1("#head"));
  st = await storeAfterSave(); eq(st.entries.length, 22, "완료 후 지워짐");
});
T("1차 · 종류 필터를 건 채 옮겨도 숨은 카드 순서는 그대로예요", async () => {
  await enterDogamEdit();
  const before = jitems().map(x => x.dataset.eid);
  $1('#main .chip[data-f="place"]').click(); await sleep(120);
  const its = firstSect(); ok(its.length >= 2, "장소 카드 2개 이상");
  const moved = its[its.length - 1].dataset.eid;
  await dragTo(its[its.length - 1], its[0], false);
  await clickText("완료", $1("#head"));
  const st = await storeAfterSave();
  const order = st.looks.dogam.order.filter(id => id !== moved), base = before.filter(id => id !== moved);
  const ents = new Map(st.entries.map(e => [e.id, e]));
  const others = o => o.filter(id => ents.get(id) && ents.get(id).cat !== "place");
  eq(others(order).join(","), others(base).join(","), "다른 종류 순서");
});
T("1차 · 도감 순서를 바꿔도 진열장 순서는 그대로예요", async () => {
  await loadSamples();
  $1('.tab[data-v="shelf"]').click(); await sleep(200);
  const s0 = $$("#main [data-id]").map(b => b.dataset.id).join(",");
  $1('.tab[data-v="dogam"]').click(); await sleep(150);
  await clickEdit(); const its = firstSect(); await dragTo(its[2], its[0], false); await clickText("완료", $1("#head"));
  $1('.tab[data-v="shelf"]').click(); await sleep(200);
  eq($$("#main [data-id]").map(b => b.dataset.id).join(","), s0, "진열장 순서");
});
T("1차 · 바꾼 채로 다른 화면으로 가려 하면 저장할지 물어봐요", async () => {
  await enterDogamEdit();
  $1("[data-id]", jitems()[0]).click(); await clickText("크기", $1("#etool")); await clickText("크게", $1("#sheet")); await sleep(60);
  W().location.hash = "shelf"; await sleep(200);
  ok(btn("저장하기", $1("#sheet")), "저장 여부 확인");
  await clickText("버리기", $1("#sheet")); await sleep(150);
  ok(!inEdit(), "편집 끝남"); ok(/진열장/.test($1("#head").textContent), "진열장으로 이동");
});

/* ---------- 2차: 진열장 꾸미기 ---------- */
const sItems = () => $$('#main [data-sid^="e:"]');
const sProps = () => $$('#main [data-sid^="p:"]');
async function toShelf() { $1('.tab[data-v="shelf"]').click(); await sleep(200); }
async function enterShelfEdit() { await loadSamples(); await toShelf(); await clickText("꾸미기"); await wait(() => inEdit(), 2000, "꾸미기 모드"); }
async function done() { await clickText("완료", $1("#head")); await sleep(150); }
T("2차 · 꾸미기로 들어가면 하단이 배치·선반·소품·테마·보관함으로 바뀌어요", async () => {
  await enterShelfEdit();
  ok(/진열장 꾸미기/.test($1("#head").textContent), "머리말");
  ["배치", "선반", "소품", "테마", "보관함"].forEach(l => ok(btn(l, $1("#etool")), l + " 버튼"));
  eq(W().getComputedStyle($1("nav.bar")).display, "none", "아래 메뉴 숨김");
  eq(sItems().length, 20, "진열된 수");
});
T("2차 · 수집품을 고르면 이름과 크기·디자인 변경·보관함으로 메뉴가 나와요", async () => {
  await enterShelfEdit();
  const b = sItems()[0]; const title = b.getAttribute("aria-label").replace(/^No\.\d+ /, "").replace(/, 명예의 전당$/, "");
  b.click(); await sleep(120);
  const p = $1(".spanel"); ok(p, "편집 메뉴"); ok(p.textContent.includes(title), "이름 표시");
  ["크기", "디자인 변경", "보관함으로"].forEach(l => ok(btn(l, p), l));
  ok($1("#main .ssel"), "점선 테두리");
});
T("2차 · 수집품은 선반 바닥에 붙어 있어요", async () => {
  await loadSamples(); await toShelf();
  const row = $1("#main .shelfwall .srow"); ok(row, "선반 줄");
  eq(W().getComputedStyle(row).alignItems, "flex-end", "아래 맞춤");
});
T("2차 · 빈자리에 저절로 놓인 소품도 꾸미기에서 옮기고 치울 수 있어요", async () => {
  await loadSamples(); await toShelf();
  const autoN = $$("#main .deco").length; ok(autoN > 0, "자동 소품이 보임");
  await clickText("꾸미기"); await wait(() => inEdit(), 2000, "꾸미기 모드");
  eq(sProps().length, autoN, "진짜 소품으로 바뀜");
  sProps()[0].click(); await sleep(120);
  await clickText("치우기", $1(".spanel")); eq(sProps().length, autoN - 1, "하나 치움");
  await done();
  eq($$("#main .deco").length, 0, "자동 소품이 다시 생기지 않음");
  eq($$("#main .pobj").length, autoN - 1, "남은 소품 그대로");
});
T("2차 · 보관함으로 넣어도 기록은 그대로이고, 다시 진열할 수 있어요", async () => {
  await enterShelfEdit();
  const id = sItems()[0].dataset.id; sItems()[0].click(); await sleep(80);
  await clickText("보관함으로", $1(".spanel")); eq(sItems().length, 19, "진열 수");
  await done();
  let st = await storeAfterSave(); eq(st.entries.length, 23, "기록 수 그대로"); ok(st.looks.shelf.items[id].archived, "보관 표시");
  eq(sItems().length, 19, "꾸미기 끝난 뒤 진열 수");
  $1('.tab[data-v="dogam"]').click(); await sleep(150); eq(cards().length, 20, "도감은 그대로");
  await toShelf(); await clickText("꾸미기"); await clickText("보관함", $1("#etool"));
  await clickText("다시 진열", $1("#sheet")); await clickText("닫기", $1("#sheet")); await done();
  st = await storeAfterSave(); ok(!(st.looks.shelf.items[id] && st.looks.shelf.items[id].archived), "보관 해제"); eq(sItems().length, 20, "다시 20개");
});
async function addQuick(title) {
  $1("#fab").click(); await sleep(100);
  setInput(await wait(() => $1("#fTitle")), title);
  await clickText("도감에 담기"); await sleep(200);
  const ok1 = btn("좋아요", $1("#found")); if (ok1) ok1.click(); else if (!$1("#found").hidden) $1("#found").click(); /* 저절로 닫히는 축하 카드도 바로 닫기 */
  const st = await storeAfterSave(); return st.entries.find(x => x.title === title);
}
const trayIts = () => $$("#main .wtray .witem");
T("2차 · 꾸미지 않은 진열장은 새 기록이 맨 앞에 바로 들어가요", async () => {
  await loadSamples(); await toShelf();
  const e = await addQuick("자동 진열 테스트"); await toShelf();
  ok(!$1("#waitGo"), "기다림 줄 없음");
  eq(sItems()[0] ? sItems()[0].dataset.id : $$("#main [data-id]")[0].dataset.id, e.id, "맨 앞");
});
T("2차 · 꾸민 진열장에 새로 담으면 '전시를 기다려요'에 모이고, 뒤에서부터 놓을 수 있어요", async () => {
  await enterShelfEdit();
  const its = sItems(); const moved = its[2].dataset.sid;
  await quickDrag(its[2], its[0]); eq(sItems()[0].dataset.sid, moved, "옮김");
  await done();
  let st = await storeAfterSave(); ok(st.looks.shelf.custom, "꾸민 진열장으로 저장");
  const before = $$("#main [data-id]").map(b => b.dataset.id);
  const e = await addQuick("대기 테스트"); await toShelf();
  const pill = await wait(() => $1("#waitGo"), 3000, "기다림 줄");
  ok(/1개가 전시를 기다려요/.test(pill.textContent), "문구");
  ok(!$1('#main [data-id="' + e.id + '"]'), "선반엔 아직 없음");
  eq($$("#main [data-id]").map(b => b.dataset.id).join(), before.join(), "꾸민 배치 그대로");
  pill.click(); await wait(() => inEdit(), 2000, "꾸미기 열림");
  eq(trayIts().length, 1, "대기 칸 1개");
  ok(/직접 놓을 수 있어요/.test($1("#main .wtray").textContent), "직접 놓기 안내");
  await clickText("뒤에서부터 놓기");
  ok(!$1("#main .wtray"), "대기 칸 사라짐");
  const all = sItems(); eq(all[all.length - 1].dataset.sid, "e:" + e.id, "마지막 선반 끝");
  await done();
  ok(!$1("#waitGo"), "기다림 줄 사라짐");
  st = await storeAfterSave(); ok(st.looks.shelf.order.includes(e.id), "자리 저장");
});
T("2차 · 기다리는 기록은 끌어서 원하는 자리에 놓거나, 앞에서부터 놓을 수 있어요", async () => {
  await enterShelfEdit();
  const its = sItems(); await quickDrag(its[2], its[0]); await done();
  const a = await addQuick("대기 끌기"); const b = await addQuick("대기 앞에");
  await toShelf(); (await wait(() => $1("#waitGo"), 3000, "기다림 줄")).click(); await wait(() => inEdit(), 2000, "꾸미기");
  eq(trayIts().length, 2, "대기 칸 2개");
  const t = trayIts().find(x => x.dataset.sid === "e:" + a.id);
  await quickDrag(t, () => sItems().filter(x => x.closest(".wtray") === null)[1], 350);
  eq(trayIts().length, 1, "하나 남음");
  const sh = sItems().filter(x => !x.closest(".wtray")).map(x => x.dataset.sid);
  ok(sh.indexOf("e:" + a.id) >= 0 && sh.indexOf("e:" + a.id) <= 2, "끈 자리 근처에 놓임");
  await clickText("앞에서부터 놓기");
  eq(sItems()[0].dataset.sid, "e:" + b.id, "첫 선반 맨 앞");
  ok(!$1("#main .wtray"), "대기 칸 사라짐");
});
T("2차 · 선반을 더하고, 다른 선반으로 끌어 옮겨요", async () => {
  await enterShelfEdit();
  await clickText("선반", $1("#etool")); await clickText("선반 추가", $1("#sheet")); await clickText("닫기", $1("#sheet"));
  const zone = await wait(() => $$("#main [data-shelfzone]").pop(), 1000, "새 선반 자리");
  const src = sItems()[sItems().length - 1], id = src.dataset.id;
  zone.scrollIntoView({ block: "center" }); await sleep(50);
  pointer(src, "pointerdown"); await sleep(380);
  const r = zone.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
  pointer(D().documentElement, "pointermove", x, y); await sleep(60); pointer(D().documentElement, "pointermove", x + 1, y); await sleep(60);
  pointer(D().documentElement, "pointerup", x, y); await sleep(150);
  await done();
  const st = await storeAfterSave(); const sh = st.looks.shelf.shelves; ok(sh && sh.length === 2, "선반 2개");
  ok(sh[1].slots.includes("e:" + id), "두 번째 선반에 옮겨짐");
  eq($$("#main .ushelf").length, 2, "선반 두 개 표시");
});
T("2차 · 소품을 놓고 저장하면 다시 열어도 남아 있어요", async () => {
  await enterShelfEdit(); const base = sProps().length;
  await clickText("소품", $1("#etool")); $1('[data-pk="bear"]').click(); await sleep(120);
  eq(sProps().length, base + 1, "곰인형 놓임");
  await clickText("크기", $1(".spanel")); await clickText("크게", $1("#sheet"));
  await done(); eq(sProps().length, base + 1, "꾸미기 뒤에도 보임");
  await boot({ fresh: false, hash: "shelf" }); await sleep(200);
  eq(sProps().length, base + 1, "다시 연 뒤에도 보임");
  /* 빈자리에 저절로 놓인 곰인형이 있을 수 있어서, 크게 바꾼 곰인형을 찾는다 */
  const st = await readStore(); const bears = Object.values(st.looks.shelf.props).filter(x => x.kind === "bear"); ok(bears.length >= 1, "곰인형 저장"); ok(bears.some(x => x.size === "big"), "크게 바꾼 크기");
});
T("2차 · 취소하면 꾸미기 전으로 돌아가요", async () => {
  await enterShelfEdit();
  await clickText("소품", $1("#etool")); $1('[data-pk="plant"]').click(); await sleep(100);
  await clickText("취소", $1("#head")); await clickText("버리기", $1("#sheet"));
  eq(sProps().length, 0, "소품 없음");
  const st = await storeAfterSave(); ok(!st.looks || !Object.keys(st.looks.shelf.props).length, "저장 안 됨");
});
T("2차 · 진열장 크기를 바꿔도 도감 크기는 그대로예요", async () => {
  await enterShelfEdit();
  const id = sItems()[3].dataset.id; sItems()[3].click(); await sleep(80);
  await clickText("크기", $1(".spanel")); await clickText("크게", $1("#sheet")); await done();
  const st = await storeAfterSave(); eq(st.looks.shelf.items[id].size, "big", "진열장 크기"); ok(!st.looks.dogam.items[id], "도감 쪽은 그대로");
});
T("2차 · 새 기록은 꾸민 선반에 끼어들지 않고 전시를 기다려요", async () => {
  await enterShelfEdit();
  await clickText("선반", $1("#etool")); await clickText("선반 추가", $1("#sheet")); await clickText("닫기", $1("#sheet"));
  const zone = $$("#main [data-shelfzone]").pop(); const src = sItems()[sItems().length - 2], moved = src.dataset.id;
  zone.scrollIntoView({ block: "center" }); await sleep(50);
  pointer(src, "pointerdown"); await sleep(380); const r = zone.getBoundingClientRect();
  pointer(D().documentElement, "pointermove", r.left + 20, r.top + 10); await sleep(60); pointer(D().documentElement, "pointerup", r.left + 20, r.top + 10); await sleep(120);
  await done();
  $1("#fab").click(); await sleep(100); setInput(await wait(() => $1("#fTitle")), "새로 주운 것"); await clickText("도감에 담기"); await sleep(200);
  const okb = btn("좋아요", $1("#found")); if (okb) okb.click(); await sleep(150);
  await toShelf();
  const shelves = $$("#main .ushelf");
  ok(!$$("#main [aria-label]").some(b => /새로 주운 것/.test(b.getAttribute("aria-label")) && b.closest(".ushelf")), "선반엔 아직 없음");
  ok(/1개가 전시를 기다려요/.test((await wait(() => $1("#waitGo"), 3000, "기다림 줄")).textContent), "기다림 줄");
  ok($1('[data-id="' + moved + '"]', shelves[1]), "두 번째 선반 그대로");
});
T("2차 · 월별 보기에서도 보관함에 둔 것은 빠져요", async () => {
  await enterShelfEdit();
  sItems()[0].click(); await sleep(60); await clickText("보관함으로", $1(".spanel")); await done();
  $1("#viewBtn").click(); await clickText("월별", $1("#sheet")); await clickText("확인", $1("#sheet")); await sleep(150);
  eq(sItems().length, 19, "월별 보기 진열 수");
});

/* ---------- 3차: 수집품 디자인 ---------- */
async function designFromDogamEdit(match) {
  await enterDogamEdit();
  const it = jitems().find(x => match($1("[data-id]", x).getAttribute("aria-label"))); ok(it, "카드 찾기");
  $1("[data-id]", it).click(); await sleep(60); await clickText("디자인", $1("#etool"));
  await wait(() => $1("#dgPrev"), 1500, "디자인 화면"); return it.dataset.eid;
}
T("3차 · 형태를 바꾸면 미리보기와 도감 카드가 바뀌고, 진열장에는 영향이 없어요", async () => {
  const id = await designFromDogamEdit(l => /영화/.test(l));
  ok($1("#dgPrev .s-poster"), "처음엔 포스터");
  ok($$("#sheet [data-ps]").length >= 3, "형태 3가지 이상");
  $1('#sheet [data-ps="ticket"]').click(); await sleep(80);
  ok($1("#dgPrev .s-ticket"), "미리보기가 티켓");
  await clickText("적용하기", $1("#sheet"));
  ok($1('#main .jitem[data-eid="' + id + '"] .s-ticket'), "도감 카드가 티켓");
  await done();
  const st = await storeAfterSave(); eq(st.looks.dogam.items[id].design.shape, "ticket", "저장된 형태");
  ok(!st.looks.shelf.items[id], "진열장 설정은 그대로");
});
T("3차 · 프레임·색상·정보 표시를 바꾸고, 기록은 그대로예요", async () => {
  const id = await designFromDogamEdit(l => /장소/.test(l));
  $1('#sheet [data-fr="gold"]').click(); $1('#sheet [data-col="#5E6B4E"]').click(); $1('#sheet [data-hd="title"]').click(); await sleep(60);
  ok($1("#dgPrev .d-fr-gold"), "미리보기 금색 프레임"); ok($1("#dgPrev .d-h-title"), "미리보기 제목 숨김");
  await clickText("적용하기", $1("#sheet")); await done();
  const st = await storeAfterSave(); const d = st.looks.dogam.items[id].design;
  eq(d.frame, "gold", "프레임"); eq(d.color, "#5E6B4E", "색상"); ok(d.hide.title, "제목 숨김");
  const orig = (await (await fetch("/www/samples.json")).json()).entries.find(e => e.id === id);
  eq(st.entries.find(e => e.id === id).title, orig.title, "기록 제목 그대로");
});
T("3차 · 기억 보기에서도 디자인을 바꿀 수 있고, 기본으로 되돌릴 수 있어요", async () => {
  await loadSamples();
  const c = cards()[0], id = c.dataset.id; c.click(); await sleep(120);
  await clickText("디자인 변경", $1("#sheet")); await wait(() => $1("#dgPrev"));
  $1('#sheet [data-dsz="big"]').click(); $1('#sheet [data-col="#1A1917"]').click(); await clickText("적용하기", $1("#sheet"));
  let st = await storeAfterSave(); eq(st.looks.dogam.items[id].design.color, "#1A1917", "바로 저장");
  c.click; $1('#main [data-id="' + id + '"]').click(); await sleep(120); await clickText("디자인 변경", $1("#sheet")); await wait(() => $1("#dgPrev"));
  await clickText("기본으로", $1("#sheet")); await clickText("적용하기", $1("#sheet"));
  st = await storeAfterSave(); ok(!st.looks.dogam.items[id].design, "디자인 지워짐"); eq(st.looks.dogam.items[id].size, "", "기본 크기");
});
T("3차 · 디자인 화면에서 취소하면 바뀌지 않아요", async () => {
  const id = await designFromDogamEdit(l => /, 책(,|$)/.test(l));
  $1('#sheet [data-ps="quote"]').click(); await clickText("취소", $1("#sheet"));
  ok(!$1('#main .jitem[data-eid="' + id + '"] .s-memo'), "카드 그대로"); ok($1("#eUndo").disabled, "바뀐 것 없음");
});
T("3차 · 진열장에서는 책등·책 표지·양장본을 고를 수 있어요", async () => {
  await enterShelfEdit();
  const b = sItems().find(x => /어린 왕자/.test(x.getAttribute("aria-label"))); b.click(); await sleep(80);
  await clickText("디자인 변경", $1(".spanel")); await wait(() => $1("#dgPrev"));
  ["spine", "cover", "hardcover"].forEach(p => ok($1('#sheet [data-ps="' + p + '"]'), p));
  $1('#sheet [data-ps="spine"]').click(); await clickText("적용하기", $1("#sheet"));
  ok($1('#main [data-id="' + b.dataset.id + '"].sp'), "책등으로 꽂힘");
});

/* ---------- 4차: 진열장 테마 ---------- */
async function openTheme() { await loadSamples(); await toShelf(); await openTierBtn(); await wait(() => $1("#thPrev"), 1500, "테마 화면"); }
T("4차 · 테마 6가지가 있고, 고르면 미리보기가 바뀌고, 적용하면 다시 열어도 남아요", async () => {
  await openTheme();
  eq($$("#sheet .tgrid")[0].querySelectorAll("[data-thm]").length, 6, "기본 테마 수");
  $1('#sheet [data-thm="walnut"]').click(); await sleep(60);
  ok(/walnut/.test($1("#thPrev").dataset.th), "미리보기 바뀜");
  await clickText("적용하기", $1("#sheet"));
  ok(/walnut/.test($1("#main").dataset.th), "진열장에 적용");
  ok(/빈티지 월넛/.test($1("#viewBtn").getAttribute("aria-label")), "보기 버튼에 테마 이름");
  await boot({ fresh: false, hash: "shelf" }); await sleep(150);
  ok(/walnut/.test($1("#main").dataset.th), "다시 연 뒤에도 유지");
});
T("4차 · 테마 화면에서 취소하면 원래 테마로 돌아가요", async () => {
  await openTheme();
  $1('#sheet [data-thm="midnight"]').click(); await sleep(60);
  ok(/midnight/.test($1("#main").dataset.th), "미리 보는 동안 적용");
  await clickText("취소", $1("#sheet"));
  ok(/natural/.test($1("#main").dataset.th), "원래 테마");
});
T("4차 · 직접 꾸미기 설정이 저장되고, 도감에는 영향이 없어요", async () => {
  await openTheme();
  $1("#sheet details").open = true;
  $1('#sheet [data-tsh="none"]').click(); $1('#sheet [data-tli="warm"]').click(); $1('#sheet [data-tmat="walnut"]').click(); await sleep(50);
  await clickText("적용하기", $1("#sheet"));
  const st = await storeAfterSave(); eq(st.looks.theme.shadow, "none", "그림자"); eq(st.looks.theme.light, "warm", "조명"); eq(st.looks.theme.material, "walnut", "소재");
  $1('.tab[data-v="dogam"]').click(); await sleep(120); ok(!$1("#main").dataset.th, "도감에는 테마 없음");
});
T("4차 · 테마를 바꿔도 배치·크기·소품은 그대로예요", async () => {
  await enterShelfEdit(); const base = sProps().length;
  await clickText("소품", $1("#etool")); $1('[data-pk="clock"]').click(); await sleep(80);
  const id = sItems()[2].dataset.id; sItems()[2].click(); await sleep(60); await clickText("크기", $1(".spanel")); await clickText("작게", $1("#sheet"));
  await done();
  const before = sItems().map(b => b.dataset.id).join(",");
  await openTierBtn(); await wait(() => $1("#thPrev")); $1('#sheet [data-thm="lavender"]').click(); await clickText("적용하기", $1("#sheet"));
  eq(sItems().map(b => b.dataset.id).join(","), before, "순서 그대로"); eq(sProps().length, base + 1, "소품 그대로");
  const st = await storeAfterSave(); eq(st.looks.shelf.items[id].size, "small", "크기 그대로");
});

/* ---------- 모아보기 ---------- */
async function toStats() { await loadSamples(); W().location.hash = "stats"; await wait(() => $1("#main .stv"), 2000, "모아보기"); await sleep(100); }
T("모아보기 · 이모지 없이, 성취 칸의 뱃지마다 브론즈~다이아 등급과 다음 목표가 보여요", async () => {
  await toStats();
  ok(!/\p{Extended_Pictographic}/u.test($1("#main").textContent), "모아보기에 이모지 없음");
  ok(!$1("#main .badge") && !$1("#tierOpen"), "처음엔 통계만, 책장 고르기 줄 없음");
  $1('#main [data-st="ach"]').click(); await sleep(120);
  const bs = $$("#main .badge"); ok(bs.length >= 10, "뱃지 10개 이상");
  ok(bs.some(b => b.classList.contains("bt-silver")), "실버 등급 뱃지가 있음");
  ok(bs.every(b => $$(".bpip i", b).length === 5), "뱃지마다 등급 점 5개");
  bs[0].click(); await sleep(150);
  const t = $1("#sheet").textContent;
  ["브론즈", "실버", "골드", "플래티넘", "다이아"].forEach(n => ok(t.includes(n), n + " 단계 안내"));
  ok(t.includes("다음 목표"), "다음 목표 표시");
});
T("모아보기 · 성취의 도감 완성도는 금빛 고리, 목표를 모두 0으로 두면 고리가 숨어요", async () => {
  await toStats(); $1('#main [data-st="ach"]').click(); await sleep(120);
  ok($1("#main .gring"), "샘플에는 목표가 있어 고리가 보임");
  $1("#goalBtn").click(); await sleep(80);
  $$("[data-goal]").forEach(i => { i.value = "0"; }); $1("#goalBtn").click(); await sleep(150);
  ok(!$1("#main .gring"), "고리 숨김");
  eq($1("#goalBtn").textContent.trim(), "목표 정하기", "다시 정하는 버튼");
  const st = await storeAfterSave(); eq(Object.keys(st.goals || {}).length, 0, "저장된 목표 없음");
});
T("모아보기 · 통계는 한 장에 촘촘하게, 검은 막대 없이 종류에 맞는 통계가 나와요 (책: 권수·페이지·장르)", async () => {
  await toStats();
  const t0 = $1("#statCard").textContent;
  ok(/최근 12개월/.test(t0) && /종류별/.test(t0), "처음엔 전체 통계");
  const ink = [...$$("#statCard .fill, #statCard .stk i, #statCard .wb i")].filter(x => /rgb\(26, 25, 23\)/.test(getComputedStyle(x).backgroundColor));
  eq(ink.length, 0, "먹색 막대 없음");
  $1('#statCard .cleg [data-sc="book"]').click(); await sleep(150);
  const t = $1("#statCard").textContent;
  ok(/월별 읽은 권수/.test(t) && /월별 읽은 페이지/.test(t), "권수·페이지 차트");
  ok(/616쪽/.test(t.replace(/\s/g, "")), "샘플 책 페이지 합계 616쪽");
  ok(/장르/.test(t) && /소설/.test(t), "장르 순위");
  $1('#main .stabs [data-sc="movie"]').click(); await sleep(120);
  ok(/자주 간 극장|월별 본 영화/.test($1("#statCard").textContent), "영화 통계로 바뀜");
});
T("달력 · 루틴 도장: 여러 개를 골라 한 번에 찍고, 지난날도 찍고, 다가올 날은 안 찍혀요", async () => {
  await loadSamples(); W().location.hash = "calendar"; await wait(() => $1(".cal") && !$1("#fabR").hidden, 2000, "달력의 +루틴");
  ok(!$1("#stampBtn"), "달력 머리말 체크 버튼 없음");
  $1("#fabR").click(); await wait(() => $1("#habName"), 2000, "할 일 만들기");
  setInput($1("#habName"), "헬스"); $1("#habSave").click(); await sleep(200);
  ok($1(".cal.stamping"), "만들면 바로 도장 모드");
  $1("#habAdd").click(); await wait(() => $1("#habName"), 2000, "할 일 만들기");
  setInput($1("#habName"), "산책"); $1("#habSave").click(); await sleep(200);
  [...$$("[data-hs]")].find(b => b.getAttribute("aria-pressed") === "false").click(); await sleep(100);
  eq($$('[data-hs][aria-pressed="true"]').length, 2, "둘 다 고름");
  const d = new Date(), pd = n => String(n).padStart(2, "0"), ym = d.getFullYear() + "-" + pd(d.getMonth() + 1);
  const past = ym + "-01", fut = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  $1('.day[data-d="' + past + '"]').click(); await sleep(150);
  ok($1('.day[data-d="' + past + '"] .hstamp'), "지난날 도장");
  const fd = fut.getFullYear() + "-" + pd(fut.getMonth() + 1) + "-" + pd(fut.getDate());
  const fb = $1('.day[data-d="' + fd + '"]'); if (fb) { fb.click(); await sleep(120); ok(!$1('.day[data-d="' + fd + '"] .hstamp'), "다가올 날은 안 찍힘"); }
  const st = await storeAfterSave(); ok(st.habits && st.habits.length === 2 && st.habits.every(h => h.days.includes(past)), "둘 다 저장");
  $1('.day[data-d="' + past + '"]').click(); await sleep(150);
  const st2 = await storeAfterSave(); ok(st2.habits.every(h => !h.days.includes(past)), "다시 누르면 둘 다 지워짐");
  $1('.day[data-d="' + past + '"]').click(); await sleep(150);
  ok($1("#fabR").hidden && $1("#fab").hidden, "도장 모드에서는 아래 버튼 숨김");
  $1("#stampDone").click(); await sleep(150);
  ok(parseFloat(getComputedStyle($1(".cal")).getPropertyValue("--dayH")) >= 80, "달력 칸이 화면에 맞춰 커짐");
  ok(!$1(".cal.stamping") && $1('.day[data-d="' + past + '"] .hring svg'), "평소 달력엔 날짜 옆 체크 고리");
});
T("모아보기 · 기록에 장르와 페이지를 적으면 저장되고, 페이지 칸은 책에만 보여요", async () => {
  await loadSamples();
  $1("#fab").click(); await wait(() => $1("#fTitle"), 2000, "담기 화면");
  [...$$("#fCats button")].find(b => b.textContent.includes("영화")).click(); await sleep(50);
  ok($1("#fPagesF").hidden, "영화에는 페이지 칸 없음");
  [...$$("#fCats button")].find(b => b.textContent.includes("책")).click(); await sleep(50);
  ok(!$1("#fPagesF").hidden, "책에는 페이지 칸");
  setInput($1("#fTitle"), "장르 확인용 책"); setInput($1("#fGenre"), "에세이, 시"); setInput($1("#fPages"), "180");
  $1("#fSave").click(); await sleep(400);
  const st = await storeAfterSave(); const e = st.entries.find(x => x.title === "장르 확인용 책");
  ok(e, "저장됨"); eq(e.genre, "에세이, 시", "장르"); eq(e.pages, 180, "페이지");
});

/* ---------- 안드로이드 뒤로 버튼, 머리말 ---------- */
T("뒤로 버튼 · 열린 창만 닫고, 편집은 취소하고, 다른 화면에서는 처음 화면으로 가요", async () => {
  await loadSamples();
  const back = W().jusomBack; ok(back, "뒤로 처리 함수");
  $1("#fab").click(); await wait(() => $1("#fTitle"), 2000, "담기 화면");
  ok(back() === true, "처리함"); ok($1("#overlay").hidden, "담기 창만 닫힘"); ok(/주섬주섬/.test($1("#head h1").textContent), "도감 그대로");
  await clickEdit(); await wait(() => inEdit(), 2000, "편집 모드");
  back(); await sleep(120); ok(!inEdit(), "바꾼 게 없으면 편집이 바로 끝남");
  $1('.tab[data-v="stats"]').click(); await sleep(150);
  back(); await sleep(150); ok(/주섬주섬/.test($1("#head h1").textContent), "도감으로 돌아옴");
  back(); await sleep(80); ok(!$1("#overlay").hidden && /앱을 닫을까요/.test($1("#sheet").textContent), "처음 화면에서는 닫을지 물어봄");
  ok(btn("머무르기", $1("#sheet")) && btn("닫기", $1("#sheet")), "머무르기·닫기 버튼");
  back(); await sleep(80); ok($1("#overlay").hidden, "한 번 더 누르면 물음창만 닫힘");
  back(); await sleep(80); await clickText("머무르기", $1("#sheet")); ok($1("#overlay").hidden && /주섬주섬/.test($1("#head h1").textContent), "머무르기는 그대로");
});
T("머리말 · 도감 편집은 검색 옆 아이콘이에요", async () => {
  await loadSamples();
  const hb = $1("#head .hb"); ok(hb && hb.querySelector("#editBtn") && hb.querySelector("#searchBtn"), "검색 옆에 편집 아이콘");
  ok(!btn("편집", $1("#main")), "본문에는 편집 글자 버튼 없음");
});

/* ---------- 제목 검색 자동 채우기 ---------- */
T("제목 찾기 · 키가 없으면 찾기 버튼이 숨어 있어요", async () => {
  await loadSamples();
  $1("#fab").click(); await wait(() => $1("#fTitle"), 2000, "담기 화면");
  [...$$("#fCats button")].find(b => b.textContent.includes("책")).click(); await sleep(50);
  ok($1("#fFindBtn").hidden, "찾기 숨김");
});
T("제목 찾기 · 책을 찾아 고르면 제목·장르·쪽수·표지가 채워져요 (카카오·국립중앙도서관 흉내)", async () => {
  await loadSamples();
  const cv = W().document.createElement("canvas"); cv.width = 20; cv.height = 30; cv.getContext("2d").fillRect(0, 0, 20, 30);
  const coverBlob = await new Promise(res => cv.toBlob(res, "image/png"));
  const seen = [];
  W().jusomKeys = { kakao: "k", nlk: "n", tmdb: "t" };
  const heads = [];
  W().jusomHttp = async (url, h, asBlob) => { seen.push(url); heads.push(h || {});
    if (asBlob) return coverBlob;
    if (/dapi\.kakao\.com\/v3\/search\/book/.test(url)) return { documents: [{ title: "작별하지 않는다", authors: ["한강"], datetime: "2021-09-09T00:00:00.000+09:00", publisher: "문학동네", thumbnail: "https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F1467038%3Ftimestamp%3D20240101", isbn: "8954682154 9788954682152" }] };
    if (/nl\.go\.kr\/seoji/.test(url)) return { PAGE_NO: "1", TOTAL_COUNT: "1", docs: [{ PAGE: "332 p.", EA_ADD_CODE: "03810", KDC: "813.7" }] };
    if (/search\/movie/.test(url)) return { results: [{ id: 1, title: "헤어질 결심", release_date: "2022-06-29", poster_path: "/p.jpg", genre_ids: [18, 9648] }] };
    if (/\/movie\/1/.test(url)) return { runtime: 138, genres: [{ name: "드라마" }], credits: { crew: [{ job: "Director", name: "박찬욱" }] } };
    throw new Error("unknown " + url); };
  $1("#fab").click(); await wait(() => $1("#fTitle"), 2000, "담기 화면");
  [...$$("#fCats button")].find(b => b.textContent.includes("책")).click(); await sleep(50);
  ok(!$1("#fFindBtn").hidden, "책에는 찾기 버튼");
  setInput($1("#fTitle"), "작별하지"); $1("#fFindBtn").click();
  const pick = await wait(() => $1("#fFind [data-fd]"), 3000, "찾은 목록");
  ok(/작별하지 않는다/.test(pick.textContent) && /2021/.test(pick.textContent), "결과에 제목·연도");
  ok(/카카오/.test($1("#fFind").textContent), "출처 표시");
  ok(heads.some(x => x.Authorization === "KakaoAK k"), "카카오 키는 머리글로");
  pick.click(); await wait(() => !$1("#fFind").textContent.trim(), 3000, "채우기 끝");
  eq($1("#fTitle").value, "작별하지 않는다", "제목"); eq($1("#fGenre").value, "한국문학", "장르(부가기호 810)"); eq($1("#fPages").value, "332", "쪽수");
  const bg = W().jusomBookGenre;
  eq(bg("03813", ""), "한국소설", "813"); eq(bg("03840", ""), "외국문학", "840"); eq(bg("03843", ""), "외국소설", "843");
  eq(bg("03320", ""), "경제경영", "320"); eq(bg("77810", ""), "어린이 한국문학", "아동"); eq(bg("", "981.1"), "여행", "KDC로");
  eq(bg("", ""), "", "없으면 비움");
  ok($1("#fPrev img"), "표지 사진"); eq($1("#fMemo").value, "", "기록은 비워 둠"); ok(/문장/.test($1("#fMemo").placeholder), "책 기록 예시");
  ok(seen.includes("https://t1.daumcdn.net/lbook/image/1467038?timestamp=20240101"), "표지는 썸네일 대신 원본(https)으로");
  ok($1("#fWithF").hidden, "책은 함께한 사람 칸이 처음엔 꺼져 있음");
  ok(seen.some(u => /search\/book/.test(u) && u.includes(encodeURIComponent("작별하지"))), "적은 제목만 검색에 보냄");
  ok(seen.some(u => /seoji/.test(u) && u.includes("9788954682152")), "쪽수는 ISBN으로");
  /* 영화 */
  W().location.hash = "dogam"; await sleep(80); $1("#overlay").hidden || W().jusomBack(); await sleep(80);
  $1("#fab").click(); await wait(() => $1("#fTitle"), 2000, "담기 화면");
  [...$$("#fCats button")].find(b => b.textContent.includes("영화")).click(); await sleep(50);
  setInput($1("#fTitle"), "헤어질"); $1("#fFindBtn").click();
  const mp = await wait(() => $1("#fFind [data-fd]"), 3000, "영화 목록"); mp.click();
  await wait(() => !$1("#fFind").textContent.trim(), 3000, "채우기 끝");
  eq($1("#fTitle").value, "헤어질 결심", "영화 제목"); ok(/드라마/.test($1("#fGenre").value), "영화 장르"); eq($1("#fMemo").value, "", "영화도 기록은 비워 둠");
  ok(!$1("#fWithF").hidden, "영화는 함께한 사람 칸이 있음");
  delete W().jusomHttp; delete W().jusomKeys;
});
T("제목 찾기 · 공연(KOPIS)과 전시(문화정보원)를 찾아 고르면 장소·장르·러닝타임·포스터가 채워져요", async () => {
  await loadSamples();
  const cv = W().document.createElement("canvas"); cv.width = 20; cv.height = 30; cv.getContext("2d").fillRect(0, 0, 20, 30);
  const img = await new Promise(res => cv.toBlob(res, "image/png"));
  const seen = [];
  W().jusomKeys = { kopis: "kp", culture: "a+b/c==" };
  W().jusomHttp = async (url, h, mode) => { seen.push(url);
    if (mode === true) return img;
    if (/kopis\.or\.kr\/openApi\/restful\/pblprfr\?/.test(url)) { eq(mode, "text", "XML은 글자로"); return '<?xml version="1.0" encoding="UTF-8"?><dbs><db><mt20id>PF1</mt20id><prfnm>레미제라블</prfnm><prfpdfrom>2026.11.01</prfpdfrom><prfpdto>2027.01.31</prfpdto><fcltynm>블루스퀘어 신한카드홀</fcltynm><poster>http://www.kopis.or.kr/upload/p.gif</poster><genrenm>뮤지컬</genrenm><area>서울특별시</area></db></dbs>'; }
    if (/pblprfr\/PF1\?/.test(url)) return '<dbs><db><mt20id>PF1</mt20id><prfnm>레미제라블</prfnm><prfruntime>2시간 50분</prfruntime><genrenm>뮤지컬</genrenm><fcltynm>블루스퀘어 신한카드홀</fcltynm></db></dbs>';
    if (/cultureinfo\/realm2/.test(url)) return '<response><header><resultCode>00</resultCode></header><body><items><item><seq>77</seq><title>모네와 친구들 &amp;amp; 빛</title><startDate>20261101</startDate><endDate>20270228</endDate><place>국립현대미술관</place><realmName>전시</realmName><area>서울</area><thumbnail>http://www.culture.go.kr/t.jpg</thumbnail></item></items></body></response>';
    throw new Error("unknown " + url); };
  const open = async name => { $1("#fab").click(); await wait(() => $1("#fTitle"), 2000, "담기 화면");
    [...$$("#fCats button")].find(b => b.textContent.includes(name)).click(); await sleep(50); };
  await open("공연");
  ok(!$1("#fFindBtn").hidden, "공연에는 찾기 버튼");
  setInput($1("#fDate"), "2026-12-04"); setInput($1("#fTitle"), "레미"); $1("#fFindBtn").click();
  const p = await wait(() => $1("#fFind [data-fd]"), 3000, "공연 목록");
  ok(/레미제라블/.test(p.textContent) && /블루스퀘어/.test(p.textContent), "결과에 제목·공연장");
  ok(/KOPIS/.test($1("#fFind").textContent), "출처 표시");
  const lu = seen.find(u => /pblprfr\?/.test(u));
  ok(/stdate=20261120/.test(lu) && /eddate=20261218/.test(lu), "날짜 앞뒤 2주로 찾음 " + lu);
  ok(lu.includes(encodeURIComponent("레미")), "적은 제목을 보냄");
  p.click(); await wait(() => !$1("#fFind").textContent.trim(), 3000, "채우기 끝");
  eq($1("#fTitle").value, "레미제라블", "제목"); eq($1("#fPlace").value, "블루스퀘어 신한카드홀", "장소"); eq($1("#fGenre").value, "뮤지컬", "장르");
  ok($1("#fPrev img"), "포스터"); ok(seen.includes("https://www.kopis.or.kr/upload/p.gif"), "포스터는 https로");
  /* 전시 */
  W().location.hash = "dogam"; await sleep(80); $1("#overlay").hidden || W().jusomBack(); await sleep(80);
  await open("전시");
  setInput($1("#fTitle"), "모네"); $1("#fFindBtn").click();
  const x = await wait(() => $1("#fFind [data-fd]"), 3000, "전시 목록");
  ok(/모네와 친구들 & 빛/.test(x.textContent), "두 번 감싼 글자도 풀어서 " + x.textContent);
  ok(/2026\.11\.01/.test(x.textContent), "기간 표시");
  const cu = seen.find(u => /realm2/.test(u)); ok(/realmCode=D000/.test(cu), "전시만"); ok(cu.includes("serviceKey=" + encodeURIComponent("a+b/c==")), "키는 한 번만 인코딩");
  x.click(); await wait(() => !$1("#fFind").textContent.trim(), 3000, "채우기 끝");
  eq($1("#fPlace").value, "국립현대미술관", "전시 장소"); ok($1("#fPrev img"), "전시 사진");
  delete W().jusomHttp; delete W().jusomKeys;
});
T("제목 찾기 · 띄어쓰기를 빼거나 앞부분만 적어도 책이 나오고, 맞는 책이 먼저 와요", async () => {
  await loadSamples();
  const qs = [];
  W().jusomKeys = { kakao: "k" };
  const doc = (t, i) => ({ title: t, authors: ["한강"], datetime: "2021-09-09T00:00:00.000+09:00", publisher: "문학동네", thumbnail: "", isbn: "000000000" + i + " 978000000000" + i });
  W().jusomHttp = async url => { const q = decodeURIComponent((url.match(/query=([^&]*)/) || [])[1] || ""); qs.push(q);
    if (q === "작별") return { documents: [doc("작별 인사", 1), doc("작별하지 않는다", 2)] };
    return { documents: [] }; };
  $1("#fab").click(); await wait(() => $1("#fTitle"), 2000, "담기 화면");
  [...$$("#fCats button")].find(b => b.textContent.includes("책")).click(); await sleep(50);
  ok(!$1("#fStart").classList.contains("one"), "두 갈래 시작 칸");
  ok($1("#fFindBtn") && $1("#fPick"), "제목으로 찾기 · 사진으로 채우기");
  $1("#fFindBtn").click(); await sleep(50);
  ok(!$1("#fQ").hidden, "제목이 비어 있으면 찾기 칸이 열림");
  setInput($1("#fQIn"), "작별하지않는"); $1("#fQGo").click();
  const first = await wait(() => $1("#fFind [data-fd]"), 4000, "찾은 목록");
  ok(/작별하지 않는다/.test(first.textContent), "띄어쓰기 없이 앞부분만 적어도 맞는 책이 맨 위 " + first.textContent);
  ok(qs.includes("작별"), "줄여 가며 다시 찾음 " + qs.join("/"));
  eq($$("#fFind [data-fd]").length, 1, "제목에 적은 글자가 든 책만");
  first.click(); await wait(() => !$1("#fFind").textContent.trim(), 3000, "채우기 끝");
  eq($1("#fTitle").value, "작별하지 않는다", "제목 칸에 들어감"); ok($1("#fQ").hidden, "찾기 칸은 닫힘");
  /* 찾기 키가 없는 종류는 사진만 */
  [...$$("#fCats button")].find(b => b.textContent.includes("장소")).click(); await sleep(50);
  ok($1("#fStart").classList.contains("one") && $1("#fFindBtn").hidden, "장소는 사진으로 채우기만");
  delete W().jusomHttp; delete W().jusomKeys;
});
T("함께한 사람 · 추천을 누르면 쉼표 없이 들어가고, 더 고르면 ', 이름'으로 붙어요", async () => {
  await loadSamples();
  $1("#fab").click(); await wait(() => $1("#fTitle"), 2000, "담기 화면");
  [...$$("#fCats button")].find(b => b.textContent.includes("영화")).click(); await sleep(50);
  const inp = $1("#fWith"); inp.focus(); inp.dispatchEvent(new Event("focus")); await sleep(50);
  const s1 = await wait(() => $1("#fWithF .sg"), 2000, "추천 이름"); const n1 = s1.dataset.v; s1.click(); await sleep(50);
  eq(inp.value, n1, "첫 이름은 쉼표 없이");
  const s2 = await wait(() => $1("#fWithF .sugg:not([hidden]) .sg"), 2000, "남은 추천"); const n2 = s2.dataset.v;
  ok(n2 !== n1, "고른 이름은 추천에서 빠짐"); s2.click(); await sleep(50);
  eq(inp.value, n1 + ", " + n2, "두 번째는 ', 이름'으로");
});

/* ---------- 티켓 읽기 ---------- */
T("티켓 읽기 · 여러 티켓 문구에서 날짜와 장소를 찾아요", async () => {
  await boot({ fresh: true });
  const P = W().jusomParseTicket; ok(P, "찾기 함수");
  const y = new Date().getFullYear();
  let r = P("CGV 용산아이파크몰\n위키드\n2026.11.29(토) 19:30~22:10\nIMAX관 H열 12번\n예매일 2026.11.20", null, []);
  eq(r.date, "2026-11-29", "영화 날짜(예매일 아님)"); eq(r.place, "CGV 용산아이파크몰", "영화관(관·좌석 뺌)");
  r = P("뮤지컬 <레베카>\n관람일시 2026년 11월 22일(토) 14:00\n공연장: 블루스퀘어 신한카드홀\n결제일 2026.10.01", null, []);
  eq(r.date, "2026-11-22", "공연 날짜"); eq(r.place, "블루스퀘어 신한카드홀", "공연장 라벨");
  r = P("관람일 26.10.03\n샤롯데씨어터 1층 B열", null, ["샤롯데씨어터"]);
  eq(r.date, "2026-10-03", "두 자리 연도"); eq(r.place, "샤롯데씨어터", "예전에 적은 장소 먼저");
  r = P("MEGABOX 코엑스\n11.08(금) 20:10 5관", null, []);
  ok(/^\d{4}-11-08$/.test(r.date), "연도 없는 날짜"); eq(r.place, "MEGABOX 코엑스", "메가박스");
  r = P("CGV 강남\n위키드\n2026.11.29 19:30", [{ text: "CGV 강남", h: 20 }, { text: "위키드", h: 48 }, { text: "2026.11.29 19:30", h: 22 }], []);
  eq(r.title, "위키드", "가장 큰 글자를 제목으로");
  r = P("오늘 날씨 맑음\n하늘이 예뻐요", null, []); ok(!r.date && !r.place, "티켓이 아니면 빈칸");
});
T("티켓 읽기 · 사진을 고르면 찾은 날짜·장소를 눌러서 채워요 (안드로이드 글자 읽기 흉내)", async () => {
  await loadSamples();
  W().jusomOCR = async () => ({ text: "롯데시네마 월드타워\n2026.10.12(일) 18:40\n8관 F열 9번", lines: [] });
  $1("#fab").click(); await wait(() => $1("#fTitle"), 2000, "담기 화면");
  [...$$("#fCats button")].find(b => b.textContent.includes("영화")).click(); await sleep(50);
  const cv = W().document.createElement("canvas"); cv.width = 60; cv.height = 40; cv.getContext("2d").fillRect(0, 0, 60, 40);
  const blob = await new Promise(res => cv.toBlob(res, "image/png")); const file = new (W().File)([blob], "ticket.png", { type: "image/png" });
  const inp = $1("#fPhoto"); const dt = new (W().DataTransfer)(); dt.items.add(file); inp.files = dt.files; inp.dispatchEvent(new (W().Event)("change", { bubbles: true }));
  await wait(() => $1("#fScan [data-tk]"), 4000, "찾았어요 칸");
  ok(/티켓에서 찾았어요/.test($1("#fScan").textContent), "안내 문구");
  const before = $1("#fDate").value; ok(before !== "2026-10-12", "누르기 전에는 그대로");
  $1('#fScan [data-tk="date"]').click(); eq($1("#fDate").value, "2026-10-12", "날짜 채움");
  $1('#fScan [data-tk="place"]').click(); eq($1("#fPlace").value, "롯데시네마 월드타워", "장소 채움");
  delete W().jusomOCR;
});

/* ---------- 설정 ---------- */
async function toMore() { await loadSamples(); W().location.hash = "more"; await wait(() => $1("#main .guide"), 2000, "설정"); await sleep(80); }
T("설정 · 이모지와 '앱처럼 쓰기'가 없고, 책 모양은 한 줄, 사용 안내가 항목별로 정리돼요", async () => {
  await toMore();
  const t = $1("#main").textContent;
  ok(!/\p{Extended_Pictographic}/u.test(t), "설정에 이모지 없음");
  ok(!/앱처럼 쓰기/.test(t), "앱처럼 쓰기 없음");
  ok(!$1("#newEmo"), "새 종류 이모지 입력칸 없음");
  const row = $$("#main .prow").find(r => /원목 책장의 책/.test(r.textContent));
  ok(row && row.offsetHeight < 56, "책등/앞표지가 한 줄");
  ok($$("#main .guide li").length >= 8, "사용 안내 항목 8개 이상");
  ok(/앱 정보/.test(t) && /버전/.test(t), "앱 정보");
});
T("설정 · 종류마다 기록 항목과 숫자 칸을 정하면 담기 화면과 통계가 따라 바뀌어요", async () => {
  await toMore();
  setInput($1("#newName"), "러닝"); $1("#addCat").click(); await sleep(250);
  const nb = $$("#main [data-cfld]").find(b => b.textContent.includes("러닝")); ok(nb, "기록 항목 버튼"); nb.click();
  await wait(() => $1("#cfSave"), 2000, "기록 항목 화면");
  $1('#sheet [data-cn="own"]').click(); setInput($1("#cfLab"), "거리"); setInput($1("#cfUnit"), "km");
  $1('#sheet [data-cf="genre"]').click(); $1('#sheet [data-cf="rating"]').click(); setInput($1("#cfCount"), "번");
  ok(/월별 거리 \(km\) 합계/.test($1("#cfPrev").textContent), "미리 보기");
  $1("#cfSave").click(); await sleep(250);
  const st0 = await readStore(); const cl = st0.cats || (st0.profile && st0.profile.cats) || []; const c = cl.find(x => x.name === "러닝");
  ok(c, "종류 저장"); if (c) { eq(c.num && c.num.label, "거리", "숫자 칸 저장"); eq(c.fields && c.fields.genre, false, "장르 끔"); eq(c.count, "번", "세는 단위"); }
  $1("#fab").click(); await wait(() => $1("#fTitle"), 2000, "담기 화면");
  [...$$("#fCats button")].find(b => b.textContent === "러닝").click(); await sleep(50);
  ok($1("#fGenreF").hidden && $1("#fRateF").hidden, "장르·별점 칸 숨김");
  ok(!$1("#fPagesF").hidden && /거리 \(km\)/.test($1("#fPagesL").textContent), "거리 칸");
  setInput($1("#fTitle"), "한강 러닝"); setInput($1("#fPages"), "5.2"); $1("#fSave").click(); await sleep(500);
  const fb = $1("#found button"); if (fb && !$1("#found").hidden) { fb.click(); await sleep(150); }
  const st = await storeAfterSave(); const e = st.entries.find(x => x.title === "한강 러닝"); ok(e, "저장됨"); eq(e.pages, 5.2, "소수 거리");
  W().location.hash = "stats"; await wait(() => $1("#statCard"), 2000, "모아보기");
  [...$$("#main .stabs [data-sc]")].find(b => b.textContent === "러닝").click(); await sleep(150);
  const t = $1("#statCard").textContent;
  ok(/월별 거리 \(km\)/.test(t) && /거리 합계/.test(t), "거리 통계");
  ok(!/장르/.test(t) && !/평균 별점/.test(t), "꺼 둔 칸 통계 없음");
  ok(/1번/.test(t), "세는 단위");
});
T("달력 · 하루에 여러 개면 네 칸까지 나눠 보이고, 종류 칩으로 골라 볼 수 있어요", async () => {
  await boot();
  const add = async (title, cat) => { $1("#fab").click(); await wait(() => $1("#fTitle"), 2000, "담기 화면");
    [...$$("#fCats button")].find(b => b.textContent.includes(cat)).click(); await sleep(40);
    setInput($1("#fTitle"), title); await clickText("도감에 담기"); await sleep(150);
    if (!$1("#found").hidden) $1("#found").click(); await sleep(60); };
  for (const [t, c] of [["책1", "책"], ["책2", "책"], ["책3", "책"], ["영화1", "영화"], ["영화2", "영화"]]) await add(t, c);
  W().location.hash = "calendar"; await wait(() => $1(".wds"), 2000, "달력");
  const td = () => $1('.day[data-d="' + W().document.querySelector(".day.today").dataset.d + '"]');
  ok($1(".cmulti.g4", td()), "네 칸으로 나눔"); eq($1(".more", td()).textContent, "+1", "넘친 개수");
  const chips = $$("#main .chip[data-cf]").map(b => b.textContent.replace(/\s+/g, ""));
  ok(chips.includes("전체5") && chips.includes("책3") && chips.includes("영화2"), "종류 칩 " + chips.join(","));
  $1('#main .chip[data-cf="movie"]').click(); await sleep(120);
  ok($1(".cmulti.g2", td()) && !$1(".more", td()), "영화만 두 칸");
  eq($$("#main .sect ~ * [data-id]").length || $$("#main [data-id]").length, 2, "이날 목록도 영화만");
  ok(!/주웠어요/.test($1(".calhead").textContent), "머리말에 개수 문구 없음");
  $1('#main .chip[data-cf="all"]').click(); await sleep(80);
});
T("담기 · 모으는 중의 메모 칸은 이름만 '메모'이고 예시 문구가 없어요", async () => {
  await boot(); $1("#fab").click(); await wait(() => $1("#segW"), 2000, "담기 화면");
  $1("#segW").click(); await sleep(40);
  eq($1("#memoLab").textContent, "메모", "칸 이름"); eq($1("#fMemo").placeholder, "", "예시 없음");
  [...$$("#fCats button")].find(b => b.textContent.includes("영화")).click(); await sleep(40);
  eq($1("#fMemo").placeholder, "", "종류를 바꿔도 예시 없음");
  $1("#segC").click(); await sleep(40); ok($1("#fMemo").placeholder.length > 0, "다 모았어요로 돌아오면 기록 예시");
});
T("담기 · 장르 칸이 페이지 칸보다 넓어요", async () => {
  await boot(); $1("#fab").click(); await wait(() => $1("#fTitle"), 2000, "담기 화면");
  [...$$("#fCats button")].find(b => b.textContent.includes("책")).click(); await sleep(40);
  ok($1("#fGenreF").offsetWidth > $1("#fPagesF").offsetWidth * 1.5, "장르 " + $1("#fGenreF").offsetWidth + " / 페이지 " + $1("#fPagesF").offsetWidth);
});
T("설정 · 달력 시작 요일을 월요일로 바꾸면 달력이 월요일부터 시작해요", async () => {
  await toMore();
  $1('#main [data-wstart="1"]').click(); await sleep(80);
  W().location.hash = "calendar"; await wait(() => $1(".wds"), 2000, "달력");
  eq($1(".wds span").textContent, "월", "첫 칸");
  const d1 = $1('.day[data-d$="-01"]'); const dow = new Date(d1.dataset.d + "T00:00").getDay();
  eq([...d1.parentNode.children].indexOf(d1), (dow + 6) % 7, "1일 위치");
  W().location.hash = "more"; await sleep(120); $1('#main [data-wstart="0"]').click(); await sleep(60);
});
T("설정 · '앱을 열면'을 진열장으로 정하면 다음에 진열장으로 열려요", async () => {
  await toMore();
  $1('#main [data-start="shelf"]').click(); await sleep(80);
  await boot({ fresh: false, hash: "" });
  ok(/진열장/.test($1("#head h1").textContent), "진열장으로 열림");
  W().localStorage.removeItem("jusom-pref-start");
});

T("설정 · 종류의 대표 색을 바꾸면 저장되고, 취소하면 그대로예요", async () => {
  await toMore();
  ok($$("#main .catrow").every(r => r.offsetHeight < 60), "종류 줄이 한 줄");
  $1('#main .btn[data-ccol="book"]').click(); await sleep(120);
  $1('#sheet [data-cc="#D06A5A"]').click(); await sleep(40); $1("#ccCancel").click(); await sleep(150);
  let st = await storeAfterSave(); ok(!st.cats || (st.cats.find(c => c.id === "book") || {}).color !== "#D06A5A", "취소하면 안 바뀜");
  $1('#main .btn[data-ccol="book"]').click(); await sleep(120);
  $1('#sheet [data-cc="#5E8FC2"]').click(); await sleep(40); $1("#ccSave").click(); await sleep(150);
  st = await storeAfterSave(); eq(st.cats.find(c => c.id === "book").color, "#5E8FC2", "저장된 색");
  ok(/94, 143, 194/.test($1('#main .cic[data-ccol="book"]').style.background), "목록에도 새 색");
});

/* ---------- 디자인 확장 · 테마 확장 · 진열장 사진 ---------- */
async function openDesignFromDogam(i) {
  $$("#main .jitem [data-id]")[i].click(); await wait(() => $1("#dDesign"), 2000, "기억 보기");
  $1("#dDesign").click(); await wait(() => $1("#dgApply"), 2000, "디자인 화면");
}
T("디자인 · 종이 질감, 스티커, 입체 효과를 고르면 미리보기와 도감에 보이고 저장돼요", async () => {
  await loadSamples();
  const id = $$("#main .jitem [data-id]")[0].dataset.id;
  await openDesignFromDogam(0);
  $1('#sheet [data-tx="kraft"]').click(); $1('#sheet [data-stk="star"]').click(); $1('#sheet [data-sp="bl"]').click(); $1('#sheet [data-fx="holo"]').click(); await sleep(60);
  ok($1("#dgPrev .dtx") && $1("#dgPrev .dstk-star.sp-bl") && $1("#dgPrev .dgl"), "미리보기에 질감·스티커·광택");
  $1("#dgApply").click(); await sleep(200);
  const card = $1('#main [data-id="' + id + '"]');
  ok(card.classList.contains("d-tx-kraft") && card.classList.contains("d-fx-holo"), "도감 카드에 질감·효과");
  ok($1(".dstk-star", card), "도감 카드에 스티커");
  const st = await storeAfterSave(); const d = st.looks.dogam.items[id].design;
  eq(d.tex, "kraft", "질감 저장"); eq(d.stk, "star", "스티커 저장"); eq(d.stkPos, "bl", "스티커 위치"); eq(d.fx, "holo", "효과 저장");
});
T("디자인 · 진열장에서도 스티커가 붙고, 이상한 값은 저장할 때 걸러져요", async () => {
  await loadSamples(); await toShelf();
  const b = $1("#main [data-sid^='e:']"); const id = b.dataset.id; b.click(); await wait(() => $1("#dDesign"), 2000, "기억 보기");
  $1("#dDesign").click(); await wait(() => $1("#dgApply"), 2000, "디자인 화면");
  $1('#sheet [data-stk="crown"]').click(); $1('#sheet [data-fx="lift"]').click(); $1("#dgApply").click(); await sleep(200);
  ok($1('#main [data-id="' + id + '"] .dstk-crown'), "진열장 수집품에 스티커");
  ok($1('#main [data-id="' + id + '"]').classList.contains("d-fx-lift"), "띄우기 효과");
  const st = await storeAfterSave(); eq(st.looks.shelf.items[id].design.stk, "crown", "진열장 디자인 저장");
  ok(!$1("#main .deco") || !/\p{Extended_Pictographic}/u.test($1("#main").textContent), "진열장 장식에 이모지 없음");
});
T("테마 · 계절·스페셜 테마가 묶여 보이고, 고르면 장식 무늬가 진열장에 깔려요", async () => {
  await loadSamples(); await toShelf();
  await openTierBtn(); await wait(() => $1("#thApply"), 2000, "테마 화면");
  const groups = $$("#sheet .tgh").map(x => x.textContent);
  ok(groups.some(g => /계절/.test(g)) && groups.some(g => /스페셜/.test(g)), "계절·스페셜 묶음");
  ok($$("#sheet [data-thm]").length >= 14, "테마 14가지 이상");
  ok($1("#sheet .nowtag"), "이번 계절 표시");
  $1('#sheet [data-thm="starry"]').click(); await sleep(60); $1("#thApply").click(); await sleep(200);
  const m = $1("#main"); ok(/svg/.test(m.style.getPropertyValue("--th-deco")), "장식 무늬 변수");
  ok(/starry/.test(m.dataset.th) && /dark/.test(m.dataset.th), "어두운 테마 표시");
  const st = await storeAfterSave(); eq(st.looks.theme.id, "starry", "테마 저장");
});
T("진열장 사진 · 사진으로 남기기를 누르면 미리보기 이미지가 만들어져요", async () => {
  await loadSamples(); await toShelf();
  $1("#shotBtn").click();
  const img = await wait(() => $1("#shotPrev img"), 8000, "진열장 사진");
  await img.decode();
  ok(img.naturalWidth > 300 && img.naturalHeight > 300, "사진 크기 " + img.naturalWidth + "x" + img.naturalHeight);
  ok(btn("저장하기", $1("#sheet")), "저장하기 버튼");
});
T("진열장 머리말 · 꾸미기·사진·보기가 동그란 버튼으로 올라가고, 보기에서 월별로 바꿀 수 있어요", async () => {
  await loadSamples(); await toShelf();
  ok($1("#head #ordStart") && $1("#head #shotBtn") && $1("#head #viewBtn"), "머리말 버튼 세 개");
  ok(!$1("#main .orderbar"), "선반 위 조작 줄 없음");
  ok(/진열해 두었어요/.test($1("#head .sub").textContent), "회색 설명 글은 그대로");
  $1("#viewBtn").click(); await clickText("월별", $1("#sheet")); await clickText("확인", $1("#sheet")); await sleep(150);
  ok($1("#main .sect"), "월별 묶음"); ok($1("#viewBtn").classList.contains("on"), "보기 버튼에 표시");
  $1("#viewBtn").click(); await clickText("전체", $1("#sheet")); await clickText("확인", $1("#sheet")); await sleep(150);
  ok(!$1("#viewBtn").classList.contains("on"), "전체로 돌아옴");
  $1("#ordStart").click(); await wait(() => inEdit(), 2000, "꾸미기 모드");
});
T("진열장 티켓 · 귀퉁이가 파인 크림색 종이 티켓 안에 사진이 들어가고, 찢긴 가장자리는 없어요", async () => {
  await loadSamples(); await toShelf();
  const tks = $$("#main .v-tk"); ok(tks.length >= 2, "티켓 " + tks.length + "개");
  ok(tks.every(t => !t.style.getPropertyValue("--tm")), "찢긴 가장자리 없음");
  const t0 = tks[0], p = t0.querySelector(".tkp"), ph = t0.querySelector(".tkp>i img, .tkp>i .vph");
  ok(ph, "종이 안 사진");
  ok(/radial-gradient/.test(getComputedStyle(p).webkitMaskImage || getComputedStyle(p).maskImage), "귀퉁이 파임");
  const d = t0.getBoundingClientRect().height - ph.getBoundingClientRect().height;
  ok(d > 4 && d < 12, "사진 둘레 종이 테두리 " + Math.round(d));
  ok(!errs.length, errs.join(" | "));
});
T("지난 배치 · 꾸미기를 마치면 전 모습이 남고, 알림이나 보기 → 지난 배치에서 되돌리고 이름 붙여 보관할 수 있어요", async () => {
  await loadSamples(); await toShelf();
  const shelfKey = s => JSON.stringify(s.looks.shelf);
  const orig = shelfKey(await readStore());
  await clickText("꾸미기"); await wait(() => inEdit(), 2000, "꾸미기 모드"); const base = sProps().length;
  await clickText("소품", $1("#etool")); $1('[data-pk="frame"]').click(); await sleep(60); await done();
  ok(sProps().length === base + 1, "소품 하나 놓음");
  let st = await storeAfterSave(); eq(st.looks.hist.length, 1, "지난 배치 하나");
  const edited = shelfKey(st);
  /* 완료 직후 알림의 되돌리기 */
  const ub = await wait(() => $1("#toast .tact"), 1500, "되돌리기 알림"); ub.click(); await sleep(200);
  st = await storeAfterSave(); eq(shelfKey(st), orig, "되돌리기로 꾸미기 전 모습");
  eq(st.looks.hist.length, 1, "되돌리기 뒤에도 하나(서로 바뀜)");
  /* 보기 → 지난 배치에서 다시 앞 모습으로 */
  $1("#viewBtn").click(); (await wait(() => $1("#sheet #histBtn"), 1500, "지난 배치 줄")).click();
  await wait(() => $1("#sheet #lhPv .room, #sheet #lhPv .shelf, #sheet #lhPv [data-sid]"), 1500, "미리보기");
  ok($1('#sheet [data-lh="now"]'), "지금 모습 줄");
  await clickText("이 배치로 되돌리기", $1("#sheet")); await sleep(200);
  st = await storeAfterSave(); eq(shelfKey(st), edited, "지난 배치로 꾸민 모습이 돌아옴");
  ok(sProps().length === base + 1, "소품이 다시 보임");
  /* 지금 배치를 이름 붙여 보관 */
  $1("#viewBtn").click(); (await wait(() => $1("#sheet #histBtn"))).click();
  $1('#sheet [data-lh="now"]').click(); await sleep(60);
  await clickText("이름 붙여 보관", $1("#sheet"));
  setInput(await wait(() => $1("#lhIn")), "겨울 진열장"); await clickText("보관하기", $1("#sheet")); await sleep(200);
  st = await storeAfterSave(); const p = st.looks.hist.find(h => h.pin);
  ok(p && p.name === "겨울 진열장", "보관한 배치 이름");
  ok(/겨울 진열장/.test($1("#sheet").textContent), "목록에 이름");
  ok(!errs.length, errs.join(" | "));
});

/* ---------- 통합 확인 ---------- */
T("통합 · 책장 종류 4가지 모두에서 꾸민 진열장이 오류 없이 그려져요", async () => {
  await enterShelfEdit(); const base = sProps().length;
  await clickText("소품", $1("#etool")); $1('[data-pk="frame"]').click(); await sleep(60); await done();
  for (const t of ["glass", "gallery", "museum", "wood"]) {
    await openTierBtn(); await wait(() => $1("#thPrev"));
    const b = $1('#sheet [data-tier="' + t + '"]'); ok(b, t + " 고르기"); b.click(); await sleep(150);
    ok(sItems().length >= 20, t + " 진열 수"); ok(sProps().length === base + 1, t + " 소품");
  }
});
T("통합 · 수집품 300개에서도 도감과 진열장이 빨리 열려요", async () => {
  await boot();
  const base = (await (await fetch("/www/samples.json")).json()).entries.filter(e => !e.wish);
  const many = []; for (let i = 0; i < 300; i++) { const b = base[i % base.length]; many.push({ ...b, id: "perf" + i, title: b.title + " " + i, collectedAt: 1700000000000 + i }); }
  const raw = JSON.stringify({ app: "jusom", entries: many });
  const inp = $1("#importFile"); const dt = new (W().DataTransfer)(); dt.items.add(new File([raw], "p.json", { type: "application/json" })); inp.files = dt.files;
  inp.dispatchEvent(new (W().Event)("change", { bubbles: true }));
  await wait(() => cards().length >= 300, 8000, "300장");
  let t0 = performance.now(); $1('.tab[data-v="shelf"]').click(); await sleep(0); const ts = performance.now() - t0;
  t0 = performance.now(); $1('.tab[data-v="dogam"]').click(); await sleep(0); const td = performance.now() - t0;
  t0 = performance.now(); await clickEdit(); const te = performance.now() - t0;
  ok(ts < 1500 && td < 1500 && te < 1500, "진열장 " + Math.round(ts) + "ms, 도감 " + Math.round(td) + "ms, 편집 " + Math.round(te) + "ms");
});
T("통합 · 좁은 화면(320px)에서도 가로로 넘치지 않아요", async () => {
  const wrap = document.getElementById("frameWrap"); const w0 = wrap.style.width; wrap.style.width = "320px";
  try {
    await enterShelfEdit();
    const over = () => D().documentElement.scrollWidth - D().documentElement.clientWidth;
    ok(over() <= 1, "진열장 꾸미기 " + over() + "px 넘침");
    await clickText("취소", $1("#head")); $1('.tab[data-v="dogam"]').click(); await sleep(120); await clickEdit();
    ok(over() <= 1, "도감 편집 " + over() + "px 넘침");
    $1("[data-id]", jitems()[0]).click(); await clickText("디자인", $1("#etool")); await wait(() => $1("#dgPrev"));
    ok($1("#sheet").scrollWidth <= $1("#sheet").clientWidth + 1, "디자인 화면 넘침");
  } finally { wrap.style.width = w0; }
});

/* 각 차수의 확인은 아래에 이어서 추가돼요 */
const EXTRA = [];

async function runAll() {
  const out = document.getElementById("out"); out.innerHTML = "";
  const results = []; window.__results = { done: false, results };
  /* ?grep=제목 찾기 처럼 주면 이름에 그 말이 든 것만 돌려요(쉼표로 여러 개). 작은 수정 뒤에 빠르게 확인할 때 */
  const grep = (new URLSearchParams(location.search).get("grep") || "").split(",").map(s => s.trim()).filter(Boolean);
  const list = TESTS.concat(EXTRA).filter(t => !grep.length || grep.some(g => t.name.includes(g)));
  for (const t of list) {
    errs = [];
    const li = document.createElement("li"); li.textContent = t.name + " …"; out.appendChild(li);
    let pass = true, msg = "";
    try { await t.fn(); if (errs.length) { pass = false; msg = "콘솔 오류: " + errs.join(" | "); } }
    catch (e) { pass = false; msg = (e && e.message || String(e)) + (errs.length ? "\n콘솔 오류: " + errs.join(" | ") : ""); }
    li.className = pass ? "ok" : "ng"; li.innerHTML = (pass ? "통과 · " : "실패 · ") + t.name + (msg ? "<small></small>" : "");
    if (msg) li.querySelector("small").textContent = msg;
    results.push({ name: t.name, pass, msg });
  }
  const p = results.filter(r => r.pass).length;
  document.getElementById("sum").textContent = p + " / " + results.length + " 통과";
  window.__results.done = true; window.__results.summary = p + "/" + results.length;
  return results;
}
document.getElementById("run").onclick = runAll;
if (new URLSearchParams(location.search).get("grep")) { document.getElementById("run").textContent = "골라서 실행"; setTimeout(runAll, 300); }
document.getElementById("only").onchange = e => document.querySelectorAll("#out li.ok").forEach(li => li.hidden = e.target.checked);
