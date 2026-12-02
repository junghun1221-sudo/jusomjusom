// 주섬주섬 웹 버전(HTML 한 파일)을 안드로이드 앱용 www/index.html 로 바꿔줍니다.
// 사용법: node scripts/sync-web.mjs <받은 HTML 파일 경로>
// 하는 일: 인터넷 글꼴(Google Fonts) 링크를 앱 안에 들어 있는 글꼴로 바꿔서
//         인터넷이 없어도 글씨가 똑같이 보이게 합니다.
import { readFileSync, writeFileSync } from "node:fs";

const src = process.argv[2];
if (!src) {
  console.error("사용법: node scripts/sync-web.mjs <HTML 파일 경로>");
  process.exit(1);
}
let html = readFileSync(src, "utf8");
html = html
  .replace(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\s*/g, "")
  .replace(/<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin>\s*/g, "")
  .replace(/<link href="https:\/\/fonts\.googleapis\.com\/css2[^"]*" rel="stylesheet">/,
`<style>
@font-face{font-family:"Gowun Dodum";src:url("fonts/GowunDodum-Regular.woff2") format("woff2");font-display:swap;}
@font-face{font-family:"Space Grotesk";src:url("fonts/SpaceGrotesk.woff2") format("woff2");font-weight:300 700;font-display:swap;}
</style>`);
writeFileSync(new URL("../www/index.html", import.meta.url), html);
console.log("www/index.html 을 만들었어요.");
