// 안드로이드 프로젝트를 새로 만들고(없을 때만) 아이콘, 버전, 출시용 서명 설정을 넣어요.
// 깃허브 액션이 앱을 만들 때 자동으로 실행돼요. 컴퓨터에서 직접 만들 때는: npm run prepare-android
import { existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { execSync } from "node:child_process";

const run = (cmd) => execSync(cmd, { stdio: "inherit" });
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

if (!existsSync("android")) run("npx cap add android");

run("npx capacitor-assets generate --android --iconBackgroundColor '#FDF3EA' --iconBackgroundColorDark '#FDF3EA' --splashBackgroundColor '#FAF8FC' --splashBackgroundColorDark '#FAF8FC'");

const gradlePath = "android/app/build.gradle";
let g = readFileSync(gradlePath, "utf8");
g = g.replace(/versionCode\s+\d+/, `versionCode ${pkg.androidVersionCode || 1}`)
     .replace(/versionName\s+"[^"]*"/, `versionName "${pkg.version}"`);
if (!g.includes("JUSOM_KEYSTORE_PATH")) {
  g = g.replace(/buildTypes\s*\{\s*release\s*\{/, `signingConfigs {
        release {
            def ks = System.getenv("JUSOM_KEYSTORE_PATH")
            if (ks) {
                storeFile file(ks)
                storePassword System.getenv("JUSOM_KEYSTORE_PASSWORD")
                keyAlias System.getenv("JUSOM_KEY_ALIAS")
                keyPassword System.getenv("JUSOM_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        release {
            if (System.getenv("JUSOM_KEYSTORE_PATH")) {
                signingConfig signingConfigs.release
            }`);
}
// 테스트용 APK 서명을 늘 같은 키로: 깃허브 액션은 실행마다 새 debug 키를 만들어서, 그대로면 폰에서 '업데이트'가 안 되고 지웠다 다시 깔아야 해요.
// native/android/test-signing.p12 는 테스트용 키(비밀번호 android)일 뿐, 출시용 키와는 따로예요.
const testKs = "native/android/test-signing.p12";
if (existsSync(testKs) && !g.includes("test-signing.p12")) {
  let alias = "jusomtest";
  try {
    const out = execSync(`keytool -list -v -storetype pkcs12 -keystore ${testKs} -storepass android`, { encoding: "utf8" });
    const m = out.match(/^Alias name:\s*(.+)$/m) || out.match(/^별칭 이름:\s*(.+)$/m);
    if (m) alias = m[1].trim();
  } catch (e) { console.warn("keytool로 테스트 키 별칭을 못 읽었어요. 'jusomtest'로 해 볼게요."); }
  g = g.replace(/android\s*\{/, `android {
    signingConfigs {
        debug {
            storeFile rootProject.file("../${testKs}")
            storeType "pkcs12"
            storePassword "android"
            keyAlias "${alias}"
            keyPassword "android"
        }
    }`);
  console.log("테스트용 APK는 고정 키로 서명해요. 별칭:", alias);
}
// 티켓 읽기: 폰 안에서 글자를 읽는 ML Kit 한국어 인식기
if (!g.includes("text-recognition-korean")) {
  g = g.replace(/dependencies\s*\{/, `dependencies {\n    implementation 'com.google.mlkit:text-recognition-korean:16.0.1'`);
}
writeFileSync(gradlePath, g);

// 티켓 읽기 플러그인을 넣고 MainActivity에 등록해요.
const pkgDir = "android/app/src/main/java/com/jusomjusom/app";
mkdirSync(pkgDir, { recursive: true });
copyFileSync("native/android/TicketReaderPlugin.java", `${pkgDir}/TicketReaderPlugin.java`);
const mainPath = `${pkgDir}/MainActivity.java`;
if (existsSync(mainPath)) {
  let m = readFileSync(mainPath, "utf8");
  if (!m.includes("TicketReaderPlugin")) {
    if (/class MainActivity extends BridgeActivity\s*\{\s*\}/.test(m)) {
      m = m.replace(/class MainActivity extends BridgeActivity\s*\{\s*\}/, `class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(TicketReaderPlugin.class);
        super.onCreate(savedInstanceState);
    }
}`);
      writeFileSync(mainPath, m);
    } else {
      console.warn("MainActivity.java 모양이 예상과 달라요. registerPlugin(TicketReaderPlugin.class)를 onCreate의 super 앞에 직접 넣어 주세요.");
    }
  }
} else {
  console.warn("MainActivity.java를 찾지 못했어요. 티켓 읽기 플러그인을 직접 등록해 주세요.");
}

// 설정 → 앱 정보에 보이는 버전도 package.json과 맞춰요.
const htmlPath = "www/index.html";
const html = readFileSync(htmlPath, "utf8");
writeFileSync(htmlPath, html.replace(/const APP_VERSION="[^"]*"/, `const APP_VERSION="${pkg.version}"`));

run("npx cap sync android");

// 제목 검색 키: 저장소의 www/index.html은 건드리지 않고, 앱에 들어가는 복사본에만 넣어요.
// 깃허브 Secrets(JUSOM_KAKAO_KEY, JUSOM_NLK_KEY, JUSOM_TMDB_TOKEN)나 컴퓨터 환경 변수에서 읽어요. 없으면 그 검색만 꺼져요.
const pubPath = "android/app/src/main/assets/public/index.html";
const kakao = process.env.JUSOM_KAKAO_KEY || "", nlk = process.env.JUSOM_NLK_KEY || "", tmdb = process.env.JUSOM_TMDB_TOKEN || "";
const kopis = process.env.JUSOM_KOPIS_KEY || "", culture = process.env.JUSOM_CULTURE_KEY || "";
if (existsSync(pubPath) && (kakao || nlk || tmdb || kopis || culture)) {
  const p = readFileSync(pubPath, "utf8");
  writeFileSync(pubPath, p.replace(/const API_KEYS=\{[^}]*\};/, `const API_KEYS=${JSON.stringify({ kakao, nlk, tmdb, kopis, culture })};`));
  console.log("제목 검색 키를 넣었어요:", [kakao && "카카오", nlk && "국립중앙도서관", tmdb && "TMDB", kopis && "KOPIS(공연)", culture && "문화정보원(전시)"].filter(Boolean).join(", "));
} else console.log("제목 검색 키가 없어서 책·영화·공연·전시 찾기는 꺼진 채로 만들어요.");
console.log("안드로이드 프로젝트 준비 끝!");
