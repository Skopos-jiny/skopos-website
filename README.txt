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
- 정밀 검사 문항(skopos_premium_quiz.html 의 QS)을 고칠 때는 같은 파일의 P2_ITEMS(문구가 바뀐 문항 번호)와
  SEC_ITEM_DIR(영역 점수에 쓰는 문항과 방향)를 함께 확인하고, tests/scoring-calibration.test.cjs 의 고정 응답 기준값을 갱신합니다.
  이미 배포된 문항 세트의 문구를 바꾸면 QUIZ_VERSION 을 올립니다 (P2.0 은 2026-12-22 두 차례 개정을 합친 세트입니다).
- 결과 안내는 그룹(6개) 기준이 기본이고, 그룹 기준 안내가 맞지 않는 4유형(핸드메이드 감성형, 갤러리 큐레이터형,
  개성 표현형, 함께하는 공간형)은 TYPE_GUIDE 에 유형 기준 안내(좋은 점·챙길 점, 30/60/90일 플랜, 예산 비율, 공간별 추천)를 따로 둡니다.
- PDF 결과지(downloadPDF)는 22쪽입니다. 쪽 순서를 바꿀 때는 쪽 번호 표 PG 를 고치면 본문의 "몇 페이지" 안내가 함께 바뀝니다.
  2쪽은 한 장 요약과 검사 정보, 5쪽에 점수 읽는 법, 22쪽에 검사의 성격과 참고한 연구가 있습니다.
  검사일은 결과를 저장한 날(premium_results.created_at), 발급일은 PDF를 만든 날입니다.
  참고한 연구 목록(REFS_COMMON, REF_BY_GROUP)에는 서지를 원문 기록과 대조한 것만 넣습니다.
  html2canvas 는 ::before 를 실제 요소로 바꿔 그리므로, PDF 쪽 안에서는 nth-child 로 색을 주지 않습니다.
- 샘플 결과지(skopos_sample_result.html)의 TOP 1 해설은 정밀 검사의 영역 해설(SECTION_INSIGHTS.restore.veryhigh)과 같은 글입니다. 한쪽을 고치면 함께 고칩니다.
