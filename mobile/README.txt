스코포스 안드로이드 앱 (mobile/)

■ 무엇인가
- skopos.kr 화면을 그대로 보여 주는 앱의 틀입니다(Capacitor 8). 화면과 기능은 사이트가 원본이고,
  앱에서만 달라야 하는 동작은 저장소 맨 위의 app/skopos-app.js(앱 전용 스크립트)에 있습니다.
- 그래서 사이트를 고쳐 배포하면 앱 화면도 함께 바뀝니다. 앱을 스토어에 다시 올려야 하는 경우는
  아래 "앱을 다시 올려야 하는 때"뿐입니다.
- 이 폴더는 웹에서 열리지 않게 _redirects 로 막아 두었습니다(/mobile/*).

■ 구성
- capacitor.config.json   앱 이름, 패키지 이름(kr.skopos.app), 불러올 주소, 앱 안에서 열어 둘 로그인 주소 목록
- www/app/loader.js        화면이 열릴 때 맨 먼저 실행되는 짧은 스크립트의 틀(로더)
- www/app/skopos-app.js    빌드할 때 저장소의 app/skopos-app.js 를 복사해 오는 자리(저장소에는 올리지 않음)
- www/offline.html         화면을 불러오지 못했을 때 보여 주는 안내
- android/                 안드로이드 프로젝트
    app/src/main/java/kr/skopos/app/MainActivity.java         로더 넣기, 뒤로 가기
    app/src/main/java/kr/skopos/app/SkoposWebViewClient.java  다른 앱을 부르는 주소(intent://) 처리, 카카오 채널은 바깥에서 열기
    app/src/main/java/kr/skopos/app/SkoposFilesPlugin.java    파일을 다운로드 폴더에 넣기, 넣은 파일 열기
- scripts/sync-site-script.sh   앱 전용 스크립트 복사와 문법 확인
- scripts/assemble-loader.cjs   앱이 하는 것과 같은 방식으로 로더를 조립(시험·문법 확인용)

■ 앱 전용 스크립트가 쓰이는 방식
- 같은 스크립트가 두 곳에 있습니다. (1) 앱 안에 넣어 둔 것 (2) 사이트의 /app/skopos-app.js
- 앱은 사이트 것을 받아 저장해 두었다가, 다음 화면부터 둘 중 VERSION 이 높은 쪽을 씁니다.
- 사이트 화면(결제 화면의 버튼 이름 등)을 바꿔서 앱 동작을 맞춰야 하면 app/skopos-app.js 를 고치고 VERSION 을 1 올려 배포합니다.
  앱을 다시 올리지 않아도 반영됩니다. tests/app-script.test.cjs 가 사이트와 스크립트가 어긋났는지 알려 줍니다.
- 스토어 정책: 앱 안에서는 디지털 상품을 구글 플레이 결제로만 팔 수 있고, 웹 결제로 가는 길을 안내하면 안 됩니다.
  그래서 앱에서는 쿠폰 입력과 카드 결제를 숨깁니다. 문구를 고칠 때도 "웹에서 결제" 같은 말을 넣지 않습니다.

■ 빌드
- 필요한 것: Node 22, JDK 21, Android SDK(platforms;android-36, build-tools;36.0.0)
- 처음 한 번:  npm ci
- 시험용(바로 설치해 볼 수 있는 파일):  npm run build:debug    → android/app/build/outputs/apk/debug/app-debug.apk
- 스토어에 올리는 파일:                npm run build:release  → android/app/build/outputs/bundle/release/app-release.aab
- 두 명령 모두 먼저 앱 전용 스크립트를 복사하고(sync-script) 안드로이드 프로젝트에 반영합니다(cap sync).

■ 서명 (스토어에 올리는 파일에만 필요)
- 서명 키와 비밀번호는 저장소에 올리지 않습니다(.gitignore 로 막아 둠).
- android/keystore.properties 를 만들어 아래 네 줄을 적거나, 같은 값을 환경 변수로 줍니다.
    storeFile=/키 파일의 전체 경로.jks
    storePassword=...
    keyAlias=...
    keyPassword=...
  환경 변수 이름: SKOPOS_KEYSTORE_FILE, SKOPOS_KEYSTORE_PASSWORD, SKOPOS_KEY_ALIAS, SKOPOS_KEY_PASSWORD
- 이 키는 "업로드 키"입니다. 구글 플레이 앱 서명을 쓰면 실제 배포용 키는 구글이 보관하고,
  업로드 키를 잃어버려도 Play Console 에서 새 키로 바꿔 달라고 요청할 수 있습니다.

■ 앱을 다시 올려야 하는 때
- 버전 번호를 올립니다: android/app/build.gradle 의 versionCode(올릴 때마다 +1), versionName
- 해마다 8월 31일까지 구글이 정한 대상 API 수준으로 올려야 합니다(variables.gradle 의 targetSdkVersion, 지금 36).
- 결제 라이브러리 지원 기한(지금 쓰는 플러그인은 Play Billing 9 계열)이 끝나기 전에 플러그인을 올립니다.
- 앱 틀 자체를 고쳤을 때(아이콘, 앱 이름, 로그인에 쓰는 주소 목록, 네이티브 코드)

■ 결제 (구글 플레이)
- 상품 ID: sdti_premium(1인 정밀 검사 29,900원), sdti_couple(커플 진단 49,900원). Play Console 의 인앱 상품에 같은 ID 로 만듭니다.
- 흐름: 앱이 결제창을 엶 → 결제되면 구매 토큰을 서버 함수 verify-iap 로 보냄 → 서버가 구글에 직접 확인하고 payments 에 기록
  → 서버가 구매를 마무리(consume). 확인을 마치지 못한 구매는 결제 화면을 다시 열면 스스로 이어서 확인합니다.
- 서버 함수 원본: supabase/functions/verify-iap (설정값과 환불 처리 방법은 그 파일 맨 위 설명 참고)
- 인테리어 이용권과 쿠폰은 앱에서 다루지 않습니다.

■ 실제 휴대폰에서 꼭 확인할 것 (자동 시험으로는 볼 수 없는 것)
- 카카오 로그인(카카오톡 앱으로 로그인 포함), 네이버 로그인, 이메일 로그인 뒤 앱으로 잘 돌아오는지
- 결과지 PDF 가 다운로드 폴더에 저장되고 "열기"로 열리는지, 이미지 카드 공유가 되는지
- 뒤로 가기(검사 도중 묻기, 첫 화면에서 앱 내리기), 화면 위아래가 상태 표시줄과 겹치지 않는지
- 인터넷을 끄고 켰을 때 안내 화면과 "다시 시도"
- 결제: Play Console 에 올린 뒤 라이선스 테스터 계정으로 시험 결제(실제 청구 없음)

■ 지금 되지 않는 것
- 구글 로그인: 구글이 앱 안 화면에서의 로그인을 막아서 앱에서는 버튼을 숨겼습니다.
  넣으려면 바깥 브라우저로 로그인하고 앱으로 돌아오는 방식을 추가해야 합니다(Supabase 의 허용 주소 추가 필요).
- 아이폰 앱: 아직 없습니다.
- 알림(푸시): 없습니다.
