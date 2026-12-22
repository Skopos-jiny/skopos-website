SKOPOS (스코포스) 웹사이트 저장소
skopos.kr

■ 구성
- 화면: Cloudflare Pages (이 저장소 main 브랜치에 올리면 자동 배포, 빌드 없음)
- 서버 기능: Supabase Edge Functions (supabase/functions 폴더가 원본)
  verify-payment, validate-coupon, redeem-free-coupon, couple, naver-auth, portone-webhook
- 데이터: Supabase (결제, 검사 결과, 쿠폰, 커플 진단, 유입 기록)

■ 주요 페이지
- /                     홈
- /skopos_quiz          SDTI 기초 검사 (2026-12-22 신규 검사 종료. ?r= 저장 결과 보기만 동작, 그 밖에는 샘플 결과지로 이동)
- /skopos_premium_quiz  SDTI 정밀 검사
- /payment              결제 (정밀 검사, 커플 진단)
- /couple               커플 진단 결과지
- /mypage               마이페이지
- /skopos_sample_result 정밀 검사 결과 샘플
- /guide/               공간 가이드 (검색으로 들어오는 정보 글. guide 폴더)

■ 공간 가이드와 검색 설정 (2026-12-22)
- 글은 guide/글주소.html 한 파일이 한 편입니다. 모양은 guide/guide.css, 공유 이미지는 guide/og/글주소.jpg (1200x630).
- 글을 추가하거나 제목·설명을 바꾸면 guide/index.html(목록), sitemap.xml, rss.xml 을 함께 고칩니다.
  tests/guide.test.cjs 가 세 곳이 서로 맞는지, 제목 40자·설명 80자(네이버 기준) 안인지, 줄표가 없는지 확인합니다.
- 글에 인용하는 연구는 서지를 확인한 것만 쓰고, "SDTI 검사 자체를 검증한 연구가 아니다"라는 안내를 유지합니다.
- 유입 출처는 skopos-track.js 가 나눕니다. 주소에 utm 이 없으면 들어온 곳으로 구분합니다:
  검색은 매체 organic(naver, google, bing, daum), AI 답변은 ai, 네이버 블로그·카페는 blog·cafe, 그 밖은 referral.
  로그인·결제 화면에서 돌아온 것은 출처로 보지 않습니다. 2026-12-22 이전 기록은 검색도 referral 로 남아 있습니다.
- 새 글 알림(IndexNow): 사이트 맨 위에 있는 32자 이름의 .txt 파일이 확인용 키입니다(공개되는 값, 비밀 아님).
  글을 추가해 배포한 뒤 네이버·빙에 새 주소를 알릴 때 씁니다. 파일 이름과 내용이 같아야 하므로 지우거나 바꾸지 않습니다.

■ 운영 메모
- 비밀번호, API 키 등 비밀 정보는 이 저장소에 적지 않습니다 (공개 저장소).
- 서버 비밀 값은 Supabase 대시보드의 Edge Function Secrets 에서 관리합니다.
- _redirects, _headers 는 Cloudflare Pages 설정 파일입니다.
