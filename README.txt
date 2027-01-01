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
- /event/               추첨 이벤트 응모 (2027-01 SDTI 정밀 검사 이용권 30명 추첨. event 폴더)
- /course/              SDTI 디브리퍼 과정(가칭) 소개 (course 폴더)
- /course/apply         디브리퍼 과정 신청서와 수강료 결제 (로그인 필요, 검색 제외)
- /pickle/              피클(Pickle) 미니앱 원본 (index.html 화면, app.py 백엔드. 피클이 주소로 받아 간다. 검색 제외)

■ 문구 기준 (2027-01-01). 같은 사실은 모든 화면에서 같은 말로 씁니다. tests/message-consistency.test.cjs 가 확인합니다.
- 상품 이름: 정밀 검사(29,900원), 커플 진단(49,900원, 정밀 검사 2인), 인테리어 공간욕구검사(1회 59,900원). "정밀 진단"은 쓰지 않습니다.
  업체용 횟수권 이름은 "SDTI 정밀검사 횟수권"(붙여 씀)입니다.
- 정밀 검사의 사실: 144문항, 8개 영역, 10가지 공간 욕구 유형, 35분 내외, 22쪽(22페이지) PDF. 공간별 처방은 거실·침실·주방·서재, 실천 플랜은 30·60·90일, 핵심 욕구는 TOP 3.
  결과지에는 공간 사진이 없으므로 "추천 이미지"를 준다고 쓰지 않습니다.
- 8개 영역 이름은 skopos_premium_quiz.html 의 SECS 에 적힌 label 을 그대로 씁니다. 공유 그림(og-*.jpg) 안의 이름도 같습니다.
- 이어하기: "24시간 안에 같은 기기와 브라우저에서". 진행 내용은 그 기기에만 저장됩니다. 결과와 PDF: "기간 제한 없이 열람"(약관 제3조).
- 근거 표현: 연구를 "참고해 설계", 신뢰도·타당도 연구는 "준비 단계". 단계가 바뀌면 결과지, 샘플, 과정 화면을 함께 고칩니다.
- 이용권은 업체가 결과(상담 가이드, 리포트)를 구매할 때 1회 쓰입니다. 고객에게 링크를 보내거나 고객이 검사할 때는 쓰이지 않습니다.
- 바닥글 저작권 연도는 "© 2026-2027"입니다. 해가 바뀌면 모든 화면과 결과지 PDF를 함께 바꿉니다.
- 공유 그림: 한국어 og-image-v4.jpg, 영어 og-image-en-v2.jpg, 커플 og-couple-v2.jpg 와 og-couple-en.jpg. 그림을 바꿀 때는 이름도 바꿔야 메신저에 남은 옛 그림이 새로 바뀝니다.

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

■ 영어판 (/en/)
- 영어 화면: /en/(홈), /en/skopos_sample_result(샘플 결과지), /en/payment(결제), /en/skopos_premium_quiz(정밀 검사·결과·PDF),
  /en/login(로그인), /en/mypage(마이페이지), /en/terms·/en/privacy(약관·개인정보처리방침), /en/couple(커플 진단),
  /en/guide/(공간 가이드 목록과 글 5편), /en/404.html(/en/ 아래의 없는 주소에서 보이는 화면),
  /en/interior-beta(인테리어 검사 안내·검사·결과지), /en/interior-pay(인테리어 이용권 결제).
  업체 화면(/business), 관리자 화면(/admin)은 한국어만 있습니다.
- 업체가 고객에게 보내는 정밀검사 초대 링크(?i=코드)와 업체의 고객 리포트 열람(?bg=)은 skopos-premium-biz.js 가 맡습니다.
  이 파일도 영어 사본(/en/skopos-premium-biz.js)이 만들어지고, 초대 동의 안내 창 안에 언어 전환 링크가 있어 초대 코드를 그대로 들고 다른 언어 화면으로 옮겨 갑니다.
  업체 화면이 만드는 초대 링크는 한국어 주소이므로, 영어를 쓰는 고객은 그 링크를 연 뒤 창 안의 English 를 누르면 됩니다.
- 인테리어 검사 엔진(문항·결과지)은 서버 함수 functions/api/interior-beta.js 안의 글입니다. 영어 엔진은 같은 도구로
  functions/en/api/interior-beta.js 에 만들어지고 /en/api/interior-beta 가 줍니다(_routes.json 에 두 주소가 모두 있어야 합니다).
  영어 엔진에는 베타 표기가 없고(officialHtml 이 바꿀 것이 없음), 한글로 비교하던 정규식은 i18n/en/patches.cjs 에서 영어 번역에 맞춰 둡니다.
  엔진의 제목·선택지 번역을 바꾸면 그 정규식도 함께 바꿉니다. tests/en-interior.test.cjs 가 어긋남을 잡습니다.
- 인테리어 검사는 선택지 글자가 그대로 저장되므로, 저장된 결과와 임시 저장(이 기기)은 검사한 언어의 화면에서만 엽니다.
  영어로 검사한 결과에는 form_state.lang = "en" 이 들어가고, 다른 언어 화면에서 열면 맞는 화면(/interior-beta ↔ /en/interior-beta)으로 옮겨 갑니다.
- 영어 화면을 더할 때: tools/build-en.cjs 의 FILES(만들 파일)와 EN_PAGES(영어판이 있는 화면 주소 표)에 넣습니다.
  EN_PAGES 에 있는 화면으로 가는 링크는 영어 화면 안에서 자동으로 영어 주소(/en/…)로 바뀌고, 로그인 뒤 돌아올 주소(?redirect=)도 함께 바뀝니다.
- 네이버 로그인에서 돌아오는 화면(naver-callback.html)은 네이버에 등록한 주소가 하나라서 영어 사본을 두지 않습니다.
  영어 화면에서 시작한 로그인이면(돌아갈 주소가 /en/ 아래) 같은 화면이 안내를 영어로 보여 줍니다.
- 마이페이지와 커플 화면은 DB 에 한국어로 저장된 값(검사 종류, 주문 이름)을 비교에는 그대로 쓰고, 보여 줄 때만 영어로 바꿉니다.
  회원 탈퇴는 영어 화면에서 DELETE 를 입력받고, 서버에는 서버가 받는 확인 문구를 보냅니다 (patches.cjs 의 mypage.html 항목).
- 영어 가이드 글의 공유 이미지는 en/guide/og/ 에 따로 있습니다 (영어 제목이 들어간 1200x630 JPEG).
- /en/ 아래 파일은 손으로 고치지 않습니다. tools/build-en.cjs 가 한국어 원본에 번역 사전을 입혀서 만듭니다.
    한국어 원본 + i18n/en/dict.json("한국어 문장": "English") + i18n/en/patches.cjs(영어판에서만 다른 설정) → /en/*
- 한국어 원본을 고친 뒤 순서:
    1) node tools/build-en.cjs extract   번역할 문장 목록(i18n/en/units.json, 저장소에 올리지 않음)을 만들고 번역 없는 문장 수를 알려 줍니다.
    2) i18n/en/dict.json 에 새 문장의 번역을 넣습니다.
    3) node tools/build-en.cjs build     /en/* 을 다시 만듭니다. 번역 없는 문장이나 남은 한글이 있으면 만들지 않습니다.
    4) node --test tests/*.test.cjs      tests/en-build.test.cjs 가 원본과 영어판이 맞는지 확인합니다.
  한국어 원본만 고치고 3)을 빼먹으면 4)에서 실패합니다.
- 사전 값의 표시: ⟦1⟧ 은 코드 값이 들어갈 자리, <1>…</1> 은 속성이 있는 태그, ↵ 는 줄바꿈, ␣ 는 지우면 안 되는 앞뒤 빈칸,
  "=" 는 한국어 그대로 두기(저장된 값과 비교하는 글), "∅" 는 빈 글(조사처럼 영어에 없는 말)입니다.
- 문항·채점 재료·검사 버전은 한국어판과 같고 글자만 다릅니다. 결과는 유형 id 와 영역 점수로 저장하므로
  영어로 검사한 결과도 마이페이지와 한국어 화면에서 그대로 열립니다.
- 결제·마이페이지·커플 화면에서 서버와 결제사가 보내는 한국어 안내는 patches.cjs 의 EN_MSG 가 영어로 바꿔 보여 줍니다.
  supabase/functions 의 안내 문장을 추가하면 EN_MSG 에도 짝을 넣습니다 (테스트가 빠진 문장을 알려 줍니다).
- 같은 한국어 낱말이 화면마다 다른 영어로 옮겨져야 할 때(예: "보통", "보기")는 사전이 아니라 patches.cjs 에서 그 자리만 따로 적습니다.
  이름이나 영역 이름 뒤에 말이 붙는 문장도 patches.cjs 에서 영어 어순으로 다시 적습니다.
- 영어판의 가격, 결제 방식(NHN KCP 카드), 환불 규정은 한국어판과 같습니다. 약관 요약 창은 참고용 번역이며 한국어 약관이 기준입니다.

■ 스토어 앱 (안드로이드, 2026-12-25 준비 중)
- 앱은 skopos.kr 화면을 그대로 보여 주는 틀입니다. 틀의 원본은 mobile/ 폴더에 있고(웹에서는 열리지 않게 _redirects 로 막음),
  빌드·서명·확인 방법은 mobile/README.txt 에 있습니다.
- app/skopos-app.js 는 앱 안에서만 실행되는 스크립트입니다. 사이트의 어떤 화면도 이 파일을 불러오지 않으므로 웹 방문자에게는 영향이 없습니다.
  앱에서만 달라지는 것: 결제는 구글 플레이 결제(쿠폰·카드 결제 숨김), 결과지 PDF 는 휴대폰 다운로드 폴더에 저장,
  구글 로그인 버튼 숨김, 뒤로 가기 처리.
- 결제·로그인·검사 화면의 요소 이름(id)이나 함수 이름을 바꾸면 app/skopos-app.js 도 함께 고치고 그 파일의 VERSION 을 1 올립니다.
  tests/app-script.test.cjs 가 어긋난 곳을 알려 줍니다. 앱 안의 문구에는 웹 결제로 이끄는 말을 넣지 않습니다(스토어 정책).
- 앱 결제 확인은 서버 함수 supabase/functions/verify-iap 가 합니다(구글에 직접 확인한 뒤 payments 에 pg = 'Google Play' 로 기록).
  배포와 설정값(GOOGLE_PLAY_SERVICE_ACCOUNT)은 Play Console 에 앱과 상품을 만든 뒤에 합니다. tests/app-iap.test.cjs 가 동작을 확인합니다.
- 구글 플레이에서 환불한 주문은 자동으로 반영되지 않습니다. Play Console 에서 환불한 뒤 payments 의 그 행(imp_uid = 주문 번호) 상태를 직접 바꿉니다.

■ 디브리퍼 과정 소개와 신청·결제 (2026-12-31 소개, 2027-01-01 신청·결제와 얼리버드)
- 소개 화면은 course/index.html, 신청서와 결제는 course/apply.html 입니다. 메뉴와 아래쪽 틀은 guide/guide.css 를 함께 쓰고, 공유 그림은 og-course.jpg (1200x630).
- 과정 이름은 가칭입니다. 주소를 /course/ 로 둔 것은 이름이 바뀌어도 주소를 그대로 쓰기 위해서입니다.
  이름을 바꿀 때 함께 고칠 곳: course/index.html, course/apply.html, og-course.jpg, 홈(index.html)의 안내 구역과 아래쪽 링크, 약관(terms.html 과 홈 안의 약관·환불 창),
  서버 함수 course-order 의 메일 글, DB 의 courses 표(title, order_name), 마이페이지와 관리자 화면, 영어 번역(i18n/en), tests/course*.test.cjs.
- 흐름: 로그인 → 신청서 → 카드 결제(포트원 V1, NHN KCP) → 자리 확정. 먼저 결제한 순서로 정원까지 받습니다. 먼저 뽑고 나중에 결제하는 단계는 없습니다.
    화면 course/apply.html → 서버 함수 supabase/functions/course-order (core.ts 가 본체) → DB 함수 course_me, course_apply, course_confirm (supabase/sql/2027-01-01_course_applications.sql)
- 얼리버드(2027-01-01): 1월 31일까지 먼저 결제한 두 분은 30%(203,000원), 그다음 두 분은 20%(232,000원), 그 뒤로는 정가 290,000원입니다.
  할인율, 자리 수, 끝나는 때는 DB 의 course_tiers 표에 있고 금액은 courses.price 에서 계산합니다(supabase/sql/2027-01-01_course_early_bird.sql).
  화면이 보여 준 금액(expect)과 서버의 지금 금액이 다르면 주문을 만들지 않고 새 금액을 보여 줍니다. 결제창을 연 사람의 차수와 금액은 20분 동안 잡아 둡니다.
  잡아 둔 시간을 넘겨 얼리버드 금액으로 결제했는데 그 차수가 이미 찼거나 끝났으면 자동으로 취소합니다. 결제한 분이 취소하면 그 차수의 자리가 다시 열립니다(기간 안에서만).
  소개 화면은 서버에 물어(GET) 차수마다 지금 상태를 표시하고, 기간이 끝나면 data-early 를 붙인 글을 감춥니다. 몇 명이 결제했는지는 밖에 알려 주지 않습니다.
  날짜를 바꿀 때 함께 고칠 곳: course_tiers.ends_at, course/index.html(글과 스크립트의 END), 약관 제2조(terms.html 과 홈, 영어 번역). 그만둘 때: delete from public.course_tiers where course_id = 'debriefer-1';
  환불은 정가가 아니라 낸 금액을 기준으로 계산합니다(절반은 203,000원이면 101,500원, 232,000원이면 116,000원).
  수강료, 정원, 마감 시각, 동의한 약관의 판은 DB 의 courses 표가 기준입니다. 화면의 290,000원과 날짜는 안내 글이라 표를 바꾸면 화면, 약관, 메일 글도 함께 바꿉니다(테스트가 어긋남을 잡습니다).
- 자리: 결제창을 연 사람에게 20분 동안 자리를 잡아 둡니다(hold_until). 그래도 정원을 넘겨 결제되면 서버가 자동으로 취소하고 알려 줍니다.
  금액이 다르거나 같은 사람이 두 번 결제한 때에도 자동으로 취소합니다. 자동 취소한 결제는 payments 에 cancelled 로 남아 마이페이지에서 보입니다.
- 결제한 뒤 창을 닫아 기록이 없는 결제는, 그 사람이 신청 화면을 다시 열거나 다시 신청할 때 주문 번호(SKOPOS-CRS-…)로 포트원에 물어 이어서 처리합니다.
  그 사이에 웹훅이 payment_recovery_queue 에 no_payment_record 한 줄을 남길 수 있습니다. 같은 imp_uid 가 payments 에 있으면 이미 처리된 것이고, 없으면 그분께 신청 화면을 다시 열어 달라고 안내합니다.
- 결제 기록은 payments(product='course') 입니다. 정밀 검사 화면과 앱은 "인테리어가 아닌 결제"를 이용권으로 보므로, 수강생은 이용권을 따로 받지 않아도 본인 정밀 검사가 열립니다.
  이 조회 조건(.neq('product','interior'))을 바꾸면 수강생의 검사가 막히니 함께 확인합니다.
- 환불: 포트원 관리 화면에서 취소합니다. 모두 취소하면 웹훅이 payments 를 cancelled 로 바꾸고 신청도 취소되어 자리가 빕니다.
  일부만 환불한 때에는 관리자 화면(/admin#course)에서 "취소로 바꾸기"를 눌러야 자리가 빕니다.
  환불 기준은 네 곳에 있습니다: course/index.html, course/apply.html, 약관 제4조의2(terms.html 과 홈), 홈의 환불 창. 메일 글(core.ts)에도 요약이 있습니다.
- 관리자 화면 /admin#course: 신청 목록, 본인 검사를 마쳤는지, 결제한 분 이메일 모두 복사, 신청 받기 멈추기와 다시 받기.
- 알림 메일: 새로 결제되면 skopos@skopos.kr 로 인원수만 적은 메일이 갑니다(신청자 정보는 넣지 않습니다). 결제한 분께 가는 확인 메일은 만들어 두었지만 꺼져 있습니다.
  켜기: update public.courses set mail_buyer = true where id = 'debriefer-1';
- 개인정보: 받는 것과 지우는 때는 네 곳에 있습니다: course/apply.html, privacy.html, index.html 의 방침, 영어 번역(i18n/en/dict.json). 한 곳을 바꾸면 함께 바꿉니다.
  지우기는 DB 함수 private.course_cleanup() 이 합니다(신청, 상태 조회, 관리자 목록을 부를 때 함께 돕니다). 아무도 부르지 않으면 지워지지 않으니
  2027년 3월 18일과 6월 30일 전에 관리자 화면을 한 번 열어 확인합니다.
- 신청을 끝내거나 다음 기수를 열 때 고칠 곳: courses 표에 새 행, core.ts 와 apply.html, admin.html 의 과정 번호(debriefer-1), 소개 화면의 날짜와 안내, 홈의 안내 한 줄.
- 자격증, 인증, 합격 같은 말과 수입을 약속하는 말은 쓰지 않습니다(민간자격 등록 전). 검사 문항과 채점 값도 싣지 않습니다.
  날짜와 요일, 시간표, 40분의 합, 환불 기준과 개인정보 안내의 일치, 이 문구 기준을 tests/course.test.cjs 가, 서버 함수의 흐름을 tests/course-order.test.cjs 가 확인합니다.
- 한국어 화면만 있습니다. 홈의 안내 구역과 링크는 영어판에서 i18n/en/patches.cjs 가 뺍니다. 약관, 방침, 마이페이지의 과정 안내는 영어판에도 있습니다.

■ 추첨 이벤트와 피클 미니앱 (2026-12-29 운영 반영)
- 응모 화면은 event/index.html, 접수는 functions/api/event-entry.js(Cloudflare Pages 함수, 주소 /api/event-entry),
  저장은 Supabase 의 event_enter() 함수입니다(supabase/sql/2026-12-29_event_entries.sql. 2026-12-29 운영 DB 에 적용).
  로그인 없이 이메일과 필수 동의 하나만 받습니다. 접속 주소(IP)와 기기 정보는 읽지도 저장하지도 않습니다.
- 접수 함수는 Supabase 공개 키(anon)를 파일에 적지 않고, 사이트 파일(skopos-track.js 의 sbAnon)에서 읽어 씁니다(env.ASSETS).
  Cloudflare Pages 환경 변수 SUPABASE_ANON_KEY 를 넣으면 그 값을 먼저 씁니다. 읽지 못하면 접수하지 않고 "준비 중"으로 답하며,
  상태 조회(GET /api/event-entry)의 configured 로 읽혔는지 볼 수 있습니다. skopos-track.js 의 sbAnon 줄 모양을 바꾸면 tests/event.test.cjs 가 잡습니다.
- 운영 사이트는 파이썬 기본 User-Agent 요청을 403(error code: 1010)으로 막습니다. 미니앱 백엔드(app.py)는 자기 이름을 적어 부릅니다.
- 응모 표(event_entries)는 밖에서 직접 읽거나 쓸 수 없고, event_enter() 로만 들어옵니다. 한 이메일은 한 번만 인정하며
  같은 이메일이 다시 와도 새 응모와 똑같이 답합니다(어떤 이메일이 응모했는지 밖에서 알 수 없게).
- 사람과 AI 비서(피클 등)가 같은 화면으로 응모합니다. 그래서 자동 입력 방지 문자를 두지 않고, 입력 안내는 브라우저 말풍선이 아니라
  화면 안의 글로 보여 주며, 스크립트 없이 폼을 그대로 보내도 서버가 읽을 수 있는 화면으로 답합니다.
- 응모 기간은 2026-12-29(화) 0시부터 2027-01-15(금) 23시 59분까지, 발표는 2027-01-18(월)입니다. 시작일은 처음에 2027-01-02 였고
  같은 날 대표 요청으로 앞당겼습니다(supabase/sql/2026-12-29_event_start_1229.sql, 운영 DB 적용). 응모가 이미 열려 있어
  미니앱에서 기간 전에 쓰던 "미리 맡겨 두기" 칸은 뺐습니다.
- 기간과 발표일은 네 곳에 있습니다: event/index.html(글과 스크립트 상수), functions/api/event-entry.js(EVENT),
  supabase/sql 의 이벤트 정의, pickle/index.html. 한 곳을 바꾸면 나머지도 함께 바꿉니다. tests/event.test.cjs 가 어긋남과 요일을 잡습니다.
- 피클 미니앱(pickle/)은 화면 한 파일과 백엔드 한 파일입니다. 피클 미니앱의 규칙(이용자들이 공개한 설명 기준, 공식 문서는 없음)에 맞춰
  바깥 글꼴·그림·스크립트를 부르지 않고, 열리는 링크는 파일에 적어 둔 고정 주소뿐이며, 알림 창을 쓰지 않습니다.
  app.py 가 접속하는 곳은 skopos.kr/api/event-entry 하나입니다. 바깥 접속이 막힌 곳(미니앱 스토어판 등)에서는
  "피클에게 응모 맡기기"(prompt: 링크)가 /event/pickle 주소를 알려 주고, 그 주소는 응모 화면으로 넘어가며 유입 표시를 붙입니다(_redirects).
- 피클에 미니앱을 만들 때는 피클 채팅에 GitHub 원본 주소 두 개를 주고 "고치지 말고 그대로 미니앱으로 만들어 줘"라고 합니다.
  https://raw.githubusercontent.com/Skopos-jiny/skopos-website/main/pickle/index.html 와 같은 자리의 app.py 입니다.
  사이트 주소(skopos.kr/pickle/index.html)는 Cloudflare Pages 가 /pickle/ 로 넘기므로 받아 가는 주소로는 쓰지 않습니다.
  받아 온 파일로 만든 미니앱은 백엔드(app.py)가 꺼진 채로 만들어지고, 미니앱 위쪽 ⋯ 메뉴의 "이 미니앱 신뢰하기"를 눌러야 켜집니다
  (2026-12-29 실제 피클 앱에서 확인).
- 피클은 미니앱을 만들 때 파일을 살펴, prompt: 링크의 부탁 문장이 120자를 넘으면 그 버튼이 눌러도 동작하지 않게 막습니다
  (2026-12-29 확인. 처음 문장이 165자, 184자라 막혔습니다). 부탁 문장은 110자 안으로 쓰고 tests/event.test.cjs 가 길이를 봅니다.
- 추첨은 발표일에 관리자 권한으로 한 번 합니다(SQL 파일 머리말의 쿼리). 응모 기록은 발표 30일 뒤에 모두 지웁니다.

■ 운영 메모
- 비밀번호, API 키 등 비밀 정보는 이 저장소에 적지 않습니다 (공개 저장소).
- 서버 비밀 값은 Supabase 대시보드의 Edge Function Secrets 에서 관리합니다.
- _redirects, _headers 는 Cloudflare Pages 설정 파일입니다.
- 정밀 검사 유형은 2026-12-22 개편으로 10가지입니다 (지금 문항 세트 P2.1, 채점 버전 2026-12-24-t10. 12/22~12/24 사이에는 P2.0, 2026-12-22-t10).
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
  이미 배포된 문항 세트의 문구를 바꾸면 QUIZ_VERSION 을 올립니다 (P2.0 은 2026-12-22 두 차례 개정을 합친 세트, P2.1 은 2026-12-24 3차 개정입니다).
  P2.1 에서 문구가 바뀐 21문항은 P3_ITEMS 에 있고 응답 원본의 문항 ID 가 P3- 로 시작합니다. 판정 재료(태그)를 바꾸면 SCORING_VERSION 도 올립니다.
  문항 세트가 바뀌어도, 그 전에 시작한 검사는 24시간 안에 돌아오면 시작한 세트 그대로 끝까지 마칩니다. 새로 시작하는 검사는 항상 지금 세트를 씁니다.
  이전 세트는 LEGACY_SETS 에 둡니다(지금 세트와 다른 문항의 문구와 판정 재료, 그 세트의 채점 버전). 이어하기를 누르면 useItemSet 이 그 세트로 바꾸고,
  결과와 응답 원본도 시작한 세트와 채점 버전으로 저장됩니다(이전 세트의 답을 새 문항에 붙이지 않습니다). 지금은 P2.0 하나가 들어 있습니다.
  문항 세트를 다시 바꿀 때는 바꾸기 전 값을 LEGACY_SETS 에 옮겨 적고, 영어판 사전(i18n/en/dict.json)에 예전 문구의 번역을 남겨 두고,
  tests/items-legacy-resume.test.cjs 의 기준값(이전 세트의 문항 해시, 응답 ID 해시, 고정 응답 결과)을 그 세트의 운영 화면에서 다시 계산해 적습니다.
  문항을 쓸 때의 기준(tests/items-p3.test.cjs 가 확인): 척도 문항은 45자 이내, "~다고 생각한다" 같은 의견을 묻는 꼴과
  "너무", "~중 하나다"처럼 누구나 동의하기 쉬운 말, "침실=수면" 같은 기호 표기를 쓰지 않습니다.
- 결과 안내는 그룹(6개) 기준이 기본이고, 그룹 기준 안내가 맞지 않는 4유형(핸드메이드 감성형, 갤러리 큐레이터형,
  개성 표현형, 함께하는 공간형)은 TYPE_GUIDE 에 유형 기준 안내(좋은 점·챙길 점, 30/60/90일 플랜, 예산 비율, 공간별 추천)를 따로 둡니다.
  팔레트는 TYPE_PALETTE(핸드메이드 감성형, 갤러리 큐레이터형, 빈티지 스토리형), 가격대별 추천과 계절 가이드는
  TYPE_BUDGET_GUIDE, TYPE_SEASONAL(핸드메이드 감성형)에 유형 기준 값이 있으면 그것을 쓰고, 없으면 그룹 기준 값을 씁니다 (2026-12-24).
  공유 카드의 한 줄 소개(SHARE_COPY)는 10유형 모두 따로 있고, 공유 카드의 TOP 3는 결과 화면처럼 숫자 없이 단계 이름으로 보여 줍니다.
- PDF 결과지(downloadPDF)는 22쪽입니다. 쪽 순서를 바꿀 때는 쪽 번호 표 PG 를 고치면 본문의 "몇 페이지" 안내가 함께 바뀝니다.
  2쪽은 한 장 요약과 검사 정보, 5쪽에 점수 읽는 법, 22쪽에 검사의 성격과 참고한 연구가 있습니다.
  검사일은 결과를 저장한 날(premium_results.created_at), 발급일은 PDF를 만든 날입니다.
  참고한 연구 목록(REFS_COMMON, REF_BY_GROUP)에는 서지를 원문 기록과 대조한 것만 넣습니다.
  html2canvas 는 ::before 를 실제 요소로 바꿔 그리므로, PDF 쪽 안에서는 nth-child 로 색을 주지 않습니다.
- 샘플 결과지(skopos_sample_result.html)의 TOP 1 해설은 정밀 검사의 영역 해설(SECTION_INSIGHTS.restore.veryhigh)과 같은 글입니다. 한쪽을 고치면 함께 고칩니다.
