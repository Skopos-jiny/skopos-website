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

■ 운영 메모
- 비밀번호, API 키 등 비밀 정보는 이 저장소에 적지 않습니다 (공개 저장소).
- 서버 비밀 값은 Supabase 대시보드의 Edge Function Secrets 에서 관리합니다.
- _redirects, _headers 는 Cloudflare Pages 설정 파일입니다.
- 정밀 검사 유형은 2026-12-22 개편으로 10가지입니다 (문항 세트 P2.0, 채점 버전 2026-12-22-t10).
  예전 12가지 가운데 합쳐진 유형 id(sanctuary_zen, minimal_grid)로 저장된 결과는 지우거나 다시 계산하지 않고,
  각 화면의 TYPE_ALIAS(이어받은 유형 연결)로 고요한 회복형, 깔끔 정돈형에 이어서 보여 줍니다.
  유형을 바꿀 때는 skopos_premium_quiz.html, couple.html, mypage.html, interior-beta.js, skopos-characters.js,
  skopos_quiz.html, index.html 을 함께 고치고 tests/scoring-calibration.test.cjs 의 기준값을 갱신합니다.
- 유형 캐릭터 10종의 이름, 생김새, 성격 설정은 skopos-characters.js 한 곳에서 관리합니다 (2026-12-22 정리).
  고요한 회복형의 캐릭터 이름은 '고요'입니다 (예전 이름 '포근'은 포근한 회복형과 겹쳐서 바꿨습니다).
  홈(index.html)의 유형 카드, 샘플 결과지, 예전 기초 검사 페이지에는 같은 이름이 글로 적혀 있으니 함께 고칩니다.
  두 유형이 가깝게 나왔을 때 보여 주는 조합 안내 45쌍은 skopos_premium_quiz.html 의 PAIR_TIPS 에 있습니다.
  tests/characters.test.cjs 가 화면마다 이름이 같은지, 45쌍이 모두 있는지 확인합니다.
