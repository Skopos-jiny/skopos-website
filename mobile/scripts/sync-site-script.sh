#!/bin/sh
# 저장소의 앱 전용 스크립트(app/skopos-app.js)를 앱 안으로 복사하고 문법을 확인한다.
# 앱을 빌드하기 전에 반드시 실행한다. (npm run sync-script)
# 사용: scripts/sync-site-script.sh [사이트 저장소 맨 위 경로]   기본값은 이 폴더의 한 단계 위
set -e
HERE="$(cd "$(dirname "$0")/.." && pwd)"
SITE="${1:-$HERE/..}"
mkdir -p "$HERE/www/app"
cp "$SITE/app/skopos-app.js" "$HERE/www/app/skopos-app.js"
node --check "$HERE/www/app/skopos-app.js"
node "$HERE/scripts/assemble-loader.cjs" > "$HERE/.loader-check.js"
node --check "$HERE/.loader-check.js"
rm -f "$HERE/.loader-check.js"
echo "앱 전용 스크립트를 복사했고 문법을 확인했습니다."
