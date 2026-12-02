// 안드로이드 프로젝트를 새로 만들고(없을 때만) 아이콘, 버전, 출시용 서명 설정을 넣어요.
// 깃허브 액션이 앱을 만들 때 자동으로 실행돼요. 컴퓨터에서 직접 만들 때는: npm run prepare-android
import { existsSync, readFileSync, writeFileSync } from "node:fs";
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
writeFileSync(gradlePath, g);

// 설정 → 앱 정보에 보이는 버전도 package.json과 맞춰요.
const htmlPath = "www/index.html";
const html = readFileSync(htmlPath, "utf8");
writeFileSync(htmlPath, html.replace(/const APP_VERSION="[^"]*"/, `const APP_VERSION="${pkg.version}"`));

run("npx cap sync android");
console.log("안드로이드 프로젝트 준비 끝!");
