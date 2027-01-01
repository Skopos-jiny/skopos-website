// 영어판을 만들 때 원본에 먼저 적용하는 손질 목록 (글자 번역이 아니라 동작·표시 설정을 바꾸는 것).
// [찾을 글, 바꿀 글, 나오는 횟수(기본 1)] 또는 {from, to, rep}(from 부터 그 뒤 처음 나오는 to 까지를 rep 으로).
// 찾을 글이 원본에서 사라지거나 횟수가 달라지면 만들기가 실패한다. 그때는 이 목록을 원본에 맞춰 고친다.
'use strict';
const LANG = ['<html lang="ko">', '<html lang="en">'];
// 인테리어 엔진은 서버 함수 안의 문자열(\" \n \\ 로 적힌 글)이라, 찾을 글을 그 표기로 바꿔서 쓴다
const J = s => JSON.stringify(s).slice(1, -1);
const E = (find, rep, count) => [J(find), J(rep), count];
const TYPO = ['<script src="/skopos-typo.js?v=20261222" defer></script>', ''];   // 한글 문단 양쪽 맞춤 스크립트는 영어판에서 쓰지 않는다
const LOCALE = ['<meta property="og:locale" content="ko_KR">', '<meta property="og:locale" content="en_US">'];
const sw = (enHref, koHref) => ['<a class="nav-lang" href="' + enHref + '" hreflang="en" lang="en" aria-label="English version">EN</a>',
  '<a class="nav-lang" href="' + koHref + '" hreflang="ko" lang="ko" aria-label="Korean version">한국어</a>'];
const foot = (enHref, koHref) => ['<a href="' + enHref + '" hreflang="en" lang="en">English</a>', '<a href="' + koHref + '" hreflang="ko" lang="ko">한국어</a>'];
// 좁은 화면 안내: 한국어 화면에서는 "브라우저 언어가 한국어가 아닐 때 영어판 안내", 영어 화면에서는 "브라우저 언어가 한국어일 때 한국어판 안내"
const HINT_JS = ["if(!/^ko\\b/i.test(navigator.language||''))document.documentElement.classList.add('lang-other');", "if(/^ko\\b/i.test(navigator.language||''))document.documentElement.classList.add('lang-other');"];
const hint = (enHref, koHref) => ['<p class="lang-hint"><a href="' + enHref + '" hreflang="en" lang="en">View this page in English →</a></p>', '<p class="lang-hint"><a href="' + koHref + '" hreflang="ko" lang="ko">한국어로 보기 →</a></p>'];
const OG = { all: 'og-image-v4.jpg', rep: 'og-image-en-v2.jpg' };   // 영어 글자가 들어간 대표 이미지
const url = (ko, en) => [
  ['<link rel="canonical" href="' + ko + '">', '<link rel="canonical" href="' + en + '">'],
  ['<meta property="og:url" content="' + ko + '">', '<meta property="og:url" content="' + en + '">'],
];
// 영어는 한국어보다 글이 길어서 생기는 넘침·겹침을 잡는 모양 손질 (각 화면 첫 <style> 의 언어 전환 규칙 뒤에 붙인다).
// 뒤에 오는 원래 규칙에 지지 않도록 선택자 앞에 html[lang="en"] 을 붙인다.
const CSS_ANCHOR = '@media(max-width:520px){.lang-foot{display:block}}\n';
const R = (sel, body) => sel.split(',').map(x => 'html[lang="en"] ' + x.trim()).join(',') + '{' + body + '}\n';
const M = (cond, rules) => '@media(' + cond + '){\n' + rules + '}\n';
const CSS_COMMON = '/* English version: text runs longer than Korean */\n' +
  R('.toast', 'white-space:normal;width:max-content;max-width:calc(100vw - 32px);text-align:center;border-radius:18px;line-height:1.45');
const css = extra => [CSS_ANCHOR, CSS_ANCHOR + CSS_COMMON + (extra || '')];
const CSS_INDEX = R('.nav-pill-label,.nav-pill-price', 'white-space:nowrap') +
  // 첫 화면 제목: 영어는 줄이 길어 글자를 조금 줄인다 (좁은 화면에서 "before you remodel," 이 한 줄에 들어가게)
  R('.hero-title', 'font-size:clamp(2.2rem,3.6vw,2.9rem)') + M('max-width:560px', R('.hero-title', 'font-size:clamp(1.75rem,8.6vw,2.3rem)')) +
  M('max-width:480px', R('.nav-pill', 'padding:6px 9px') + R('.nav-pill-label', 'font-size:.6rem') + R('.nav-pill-price', 'font-size:.66rem'));
const CSS_SAMPLE = R('.score-label', 'white-space:normal;line-height:1.3') + R('.score-tier', 'white-space:nowrap') + R('.nav-cta', 'white-space:nowrap');
const CSS_QUIZ = R('.nav-tag,.nav-right a', 'white-space:nowrap') + R('.age-opt-label', 'display:block') +
  R('.q-count,.q-timer-txt', 'white-space:nowrap;flex:none') + R('.q-section-info', 'min-width:0') + R('.q-meta', 'gap:10px') +
  R('.r-bar-label', 'white-space:normal;overflow:visible;line-height:1.25') + R('.pdf-radar-label', 'width:142px') +
  // PDF 13쪽 "취향 이야기": 영어는 줄 수가 늘어 한 쪽을 넘으므로 글자와 줄 간격을 조금 줄인다
  R('.pdf-behavior-text', 'font-size:11.5px;line-height:1.75');
// 결제 화면(영어판)에 넣는 함수: 서버·결제사의 한국어 안내를 영어로 바꾼다. 짝은 supabase/functions 의 안내 문장과 맞춘다.
const EN_MSG = [
  'function enMsg(m,fb){',
  "  m=String(m||''); if(!m) return fb;",
  '  if(!/[\\u3131-\\u318E\\uAC00-\\uD7A3]/.test(m)) return m;',
  '  const id=(m.match(/\\(([A-Za-z0-9_\\-]{6,})\\)/)||[])[1]||\'\';',
  '  const T=[',
  "    [/자동 취소도 완료되지/, 'Payment verification failed and the automatic cancellation did not go through. Please send your payment number'+(id?' ('+id+')':'')+' to skopos@skopos.kr and we will refund you right away.'],",
  "    [/커플 초대 코드 발급이 잠시 지연/, 'Your payment is complete. The couple invite code is taking a moment, so we will try again. Please do not pay again.'],",
  "    [/로그인 세션이 만료/, 'Your sign-in session has expired. Please sign in again.'],",
  "    [/결제한 계정으로 로그인한 뒤/, 'Please sign in with the account you paid with, then check again.'],",
  "    [/이미 다른 계정으로 처리된 결제/, 'This payment has already been used by another account. Please contact us.'],",
  "    [/인테리어 검사 이용권 결제/, 'This payment is for the Interior Test pass. Please check it on the Interior Test page.'],",
  "    [/취소된 결제입니다/, 'This payment was canceled.'],",
  "    [/포트원 인증에 실패|결제 정보를 조회하지 못했습니다/, 'We could not look up the payment with the payment provider.'],",
  "    [/결제 정보가 일치하지 않습니다/, 'The payment details do not match. Please contact us.'],",
  "    [/결제가 완료되지 않았습니다/, 'The payment was not completed.'],",
  "    [/커플 진단은 로그인 후 쿠폰 없이/, 'The Couple Test can be paid for after signing in, without a coupon. The payment was canceled automatically.'],",
  "    [/쿠폰 사용에는 로그인이 필요/, 'You need to sign in to use a coupon. The payment was canceled automatically, so please sign in and try again.'],",
  "    [/쿠폰 검증에 실패하여 결제를 자동 취소|쿠폰을 사용할 수 없어 결제를 자동 취소/, 'The coupon could not be used, so the payment was canceled automatically.'],",
  "    [/결제 금액이 일치하지 않아 자동 취소/, 'The payment amount did not match, so the payment was canceled automatically.'],",
  "    [/결제 금액이 올바르지 않습니다/, 'The payment amount is not valid.'],",
  "    [/쿠폰 처리와 결제 취소에 실패/, 'The coupon could not be applied and the cancellation did not go through. Please contact us so we can check the payment.'],",
  "    [/결제 기록을 확인할 수 없습니다/, 'We could not find the payment record. Please contact us.'],",
  "    [/결제 기록 저장에 실패/, 'We could not save the payment record. Please check again. If it keeps happening, please contact us.'],",
  "    [/이용권 적립에 실패/, 'We could not add the pass. Please contact us'+(id?' with your payment number ('+id+')':'')+' and we will take care of it right away.'],",
  "    [/정밀검사 횟수권은 등록 업체 전용/, 'Full Test credits are only for registered businesses, so the payment was canceled automatically.'],",
  "    [/10회 이용권은 등록 업체 전용/, 'The 10-test pass is only for registered businesses, so the payment was canceled automatically.'],",
  "    [/정식판 이용권은 12월 1일부터/, 'Passes go on sale on December 1.'],",
  "    [/이용권 코드가 아니에요/, 'This coupon is not a pass code. Please contact us.'],",
  "    [/이용권 종류가 올바르지/, 'The pass type is not valid.'],",
  "    [/인테리어 검사 결제가 아닙니다|인테리어 검사 이용권 주문이 아닙니다/, 'This payment is not for an Interior Test pass.'],",
  "    [/쿠폰 코드를 확인/, 'Please check the coupon code.'],",
  "    [/사용 기한이 지난 쿠폰/, 'This coupon has expired.'],",
  "    [/쿠폰이 모두 소진/, 'This coupon has reached its usage limit.'],",
  "    [/쿠폰을 적용하지 못했/, 'We could not apply the coupon. Please try again in a moment.'],",
  "    [/형식이 올바르지 않습니다|imp_uid가 없습니다/, 'The payment number is not in a valid format.'],",
  "    [/쿠폰 코드를 입력|쿠폰 코드가 없습니다/, 'Please enter a coupon code.'],",
  "    [/로그인 후 쿠폰을 적용|로그인이 필요합니다/, 'Please sign in first.'],",
  "    [/아직 사용할 수 없는 쿠폰/, 'This coupon cannot be used yet.'],",
  "    [/만료된 쿠폰/, 'This coupon has expired.'],",
  "    [/최소 결제 금액을 충족하지/, 'This order does not meet the minimum amount for the coupon.'],",
  "    [/사용 가능 횟수가 모두 소진/, 'This coupon has reached its usage limit.'],",
  "    [/이미 사용한 쿠폰/, 'You have already used this coupon.'],",
  "    [/사용할 수 없는 쿠폰/, 'This coupon cannot be used.'],",
  "    [/이미 이용권이 있습니다/, 'You already have a pass.'],",
  "    [/무료 발급 대상 쿠폰이 아닙니다/, 'This coupon does not cover the full price. Please pay by card.'],",
  "    [/본인이 결제한 커플 진단의 초대 코드/, 'This is the invite code for the Couple Test you paid for. Please send the link to your partner.'],",
  "    [/이미 다른 분이 연결된 초대 코드/, 'This invite code is already linked to someone else.'],",
  "    [/결제가 취소되어 더 이상 사용할 수 없는 초대 코드/, 'This invite code can no longer be used because the payment was canceled.'],",
  "    [/존재하지 않는 초대 코드/, 'This invite code does not exist.'],",
  "    [/초대 코드를 확인해 주세요/, 'Please check the invite code.'],",
  "    [/파트너 연결은 완료됐지만/, 'You are linked with your partner, but the test pass has not been issued yet. Please try again with the same invite code in a moment.'],",
  "    [/알 수 없는 요청/, 'Unknown request.'],",
  "    [/확인을 위해 .* 정확히 입력/, 'Please type the confirmation word exactly as shown.'],",
  "    [/탈퇴 처리 중 문제/, 'Something went wrong while deleting your account. Please try again in a moment.'],",
  "    [/계정 삭제 중 문제/, 'Something went wrong while deleting your account. Please contact skopos@skopos.kr.'],",
  "    [/탈퇴가 완료/, 'Your account has been deleted.'],",
  "    [/잠시 후 다시 시도|오류가 발생/, 'Something went wrong. Please try again in a moment.'],",
  '  ];',
  '  for(const t of T){ if(t[0].test(m)) return t[1]; }',
  "  return fb+' ('+m+')';",
  '}',
  '',
].join('\n');
// ── 2차 화면(로그인, 마이페이지, 약관, 커플, 가이드, 없는 주소 화면) ──
// 이 화면들은 언어 전환 링크가 하나다. 영어판 전용 모양 손질은 원본의 "/* lang-css */" 자리에 넣는다.
const alt = (enHref, koHref, extra) => ['<a href="' + enHref + '" hreflang="en" lang="en"' + (extra || '') + '>English</a>', '<a href="' + koHref + '" hreflang="ko" lang="ko"' + (extra || '') + '>한국어</a>'];
const css2 = extra => ['/* lang-css */\n', '/* English version */\n' + CSS_COMMON + (extra || '')];
const DATE = n => ["toLocaleDateString('ko-KR')", "toLocaleDateString('en-CA')", n];   // 2026-12-23 꼴
// 약관·개인정보처리방침: 영어 번역은 편의를 위한 것이고 한국어판이 기준이라는 안내를 제목 아래에 넣는다
const LEGAL_NOTE = (h1, koHref) => ['<main><h1>' + h1 + '</h1>', '<main><h1>' + h1 + '</h1>\n<p style="margin:-6px 0 20px;padding:12px 14px;background:#fff;border:1px solid #E3E3EA;border-radius:10px;font-size:.86rem;color:#5A5A6E">This English translation is provided for convenience. If it differs from the Korean version, the <a href="' + koHref + '" hreflang="ko" lang="ko">Korean version</a> applies.</p>'];
const CSS_LOGIN = R('.btn-google', 'order:-2') + R('#googleInapp', 'order:-1') +   // 영어 화면은 Google 로그인을 맨 위에
  R('.tab', 'white-space:nowrap') + R('.pw-toggle', 'font-size:.7rem');
const CSS_INTERIOR = '';
// 인테리어 검사 엔진(검사 화면·결과지) 안에 넣는 영어판 모양 손질. 영어는 글이 길어 표의 칸과 인쇄 쪽 나눔이 달라진다
const CSS_ENGINE = '<style id="en-fit">' +
  // 상담 실장님용 "범위·조건 체크" 표: 첫 칸 줄바꿈을 허용하고 두 표를 위아래로 놓는다 (한국어는 좌우로 나란히)
  R('.ca-chk', 'grid-template-columns:1fr') + R('.ca-chk-t td:first-child', 'white-space:normal;width:36%') +
  R('.ca-chk-t th:last-child', 'font-size:.7rem;width:54px') + R('.ca-chk-t td.ca-box', 'width:54px') +
  // 한국어용 글자 사이 양쪽 맞춤은 영어에서 낱말이 벌어져 보이므로 왼쪽 맞춤으로 둔다
  R('#report .fm p,#report .fm li,#report .rp-tip p', 'text-align:left;text-justify:auto') +
  '@media print{' +
  // 인쇄: 소개 쪽과 "상담 전 생각 정리" 쪽이 한국어처럼 한 쪽에 들어가도록 글자와 간격을 조금 줄인다
  R('#report .fm-theory p,#report .fm-theory li', 'font-size:10.9px;line-height:1.55;margin:0 0 4px') +
  R('.fm-theory h3', 'margin:8px 0 3px!important;font-size:12.5px!important') + R('.fm-box', 'padding:6px 9px!important') + R('.fm-box p', 'font-size:10.7px!important;margin:3px 0 0!important') +
  R('.fm-case', 'padding:6px 11px 2px!important') + R('.fm-theory>p.muted', 'margin-top:5px!important;padding-top:5px!important;font-size:9.6px!important') +
  // 영역 이름이 길어 두 줄이 되면 "8개 영역 분석" 쪽의 해석 TIP 이 다음 쪽으로 밀린다: 이름 칸을 넓히고 줄 간격을 조금 줄인다
  R('.na-row', 'grid-template-columns:24px minmax(164px,1.1fr) 2fr auto auto 40px;padding:8px 12px!important;margin-bottom:5px') +
  R('.rp-prep-list', 'gap:6px;margin-top:8px') + R('.rp-prep-row', 'padding:5px 12px') + R('.rp-prep-row p', 'font-size:10.4px!important;line-height:1.42!important') +
  R('.rp-prep-write', 'margin-top:9px;padding:8px 14px') + R('.rp-prep-note', 'margin-top:8px!important') +
  '}</style>';
const CSS_MYPAGE = R('.pay-right', 'max-width:46%') + R('.pay-status', 'white-space:nowrap');
// 커플 결과지 인쇄용(A4) 쪽: 영어는 글이 길어 3쪽(부딪히기 쉬운 영역)이 넘치고 꼬리말이 두 줄이 되므로 글자와 간격을 조금 줄인다
const CSS_COUPLE = R('#printArea .cf', 'padding:3.4mm 5mm;margin-bottom:3mm') + R('#printArea .cf-h', 'margin-bottom:2mm') + R('#printArea .cf-h h3', 'font-size:11pt') +
  R('#printArea .two', 'margin-bottom:2mm') + R('#printArea .two div', 'padding:2.2mm 3mm;font-size:8pt;line-height:1.42') +
  R('#printArea .kv', 'grid-template-columns:23mm 1fr;gap:.9mm 3mm;font-size:8.1pt;line-height:1.42') + R('#printArea .kv dt', 'font-size:7.6pt') +
  R('#printArea .ft', 'font-size:6.3pt;gap:4mm') + R('#printArea .ft span:first-child,#printArea .ft span:last-child', 'white-space:nowrap;flex:none') +
  R('#printArea .cmp .jd', 'width:30mm') + R('#printArea .chip', 'white-space:nowrap') + R('#printArea .sec-t p', 'text-align:right');
const guide = slug => {
  const ko = slug === 'index' ? '/guide/' : '/guide/' + slug, en = '/en' + ko, S = 'https://skopos.kr';
  return [LANG, TYPO, LOCALE, HINT_JS, hint(en, ko), alt(en, ko),
    // 대표 주소, 공유 정보, 공유 이미지, 구조화 데이터의 주소를 모두 영어판 주소(/en/guide/…)로
    { all: S + '/guide/', rep: S + '/en/guide/' },
    ['<link rel="alternate" hreflang="ko" href="' + S + en + '">', '<link rel="alternate" hreflang="ko" href="' + S + ko + '">'],
    ['<link rel="alternate" hreflang="x-default" href="' + S + en + '">', '<link rel="alternate" hreflang="x-default" href="' + S + ko + '">'],
    ['"item": "' + S + '/"', '"item": "' + S + '/en/"'],
    ['"inLanguage": "ko"', '"inLanguage": "en"'],
    // 새 글 알림(RSS)은 한국어 글만 싣는다
    ['<link rel="alternate" type="application/rss+xml" title="스코포스 공간 가이드" href="https://skopos.kr/rss.xml">\n', ''],
  ];
};
module.exports = {
  'index.html': [LANG, TYPO, LOCALE, css(CSS_INDEX), ...url('https://skopos.kr/', 'https://skopos.kr/en/'), sw('/en/', '/'), foot('/en/', '/'), HINT_JS, hint('/en/', '/'), OG,
    // 디브리퍼 과정(/course/)은 한국어 화면만 있어서, 영어 홈에서는 안내 구역과 아래쪽 링크를 뺀다
    { from: '<!-- 디브리퍼 과정 안내 (', to: '<!-- 디브리퍼 과정 안내 끝 -->\n\n', rep: '' },
    ['        <a href="/course/">디브리퍼 과정</a>\n', ''],
    ['"inLanguage": "ko"', '"inLanguage": "en"'],
    // 검색 엔진용 설명(JSON-LD)의 화면 주소도 영어판 주소로
    ['"url": "https://skopos.kr/skopos_premium_quiz",', '"url": "https://skopos.kr/en/skopos_premium_quiz",'],
    ['"target": "https://skopos.kr/skopos_sample_result",', '"target": "https://skopos.kr/en/skopos_sample_result",'],
    ['"target": "https://skopos.kr/skopos_premium_quiz",', '"target": "https://skopos.kr/en/skopos_premium_quiz",'],
    ['"item": "https://skopos.kr/"', '"item": "https://skopos.kr/en/"'],
    ['"item": "https://skopos.kr/skopos_premium_quiz"', '"item": "https://skopos.kr/en/skopos_premium_quiz"', 2],
    // 로그인 화면(한국어)에서 로그인한 뒤 영어 홈으로 돌아오게 한다
    ['<a class="nav-login-btn" href="login.html" id="navLoginBtn">', '<a class="nav-login-btn" href="login.html?redirect=en/" id="navLoginBtn">'],
    ['  <a href="login.html" style="display:block;text-decoration:none;background:linear-gradient(135deg,#0F0F1A 0%,#2a2440 100%)', '  <a href="login.html?redirect=en/" style="display:block;text-decoration:none;background:linear-gradient(135deg,#0F0F1A 0%,#2a2440 100%)'],
    ["      btn.href = 'login.html';", "      btn.href = '/login.html?redirect=en/';"],
  ],
  'skopos_sample_result.html': [LANG, TYPO, LOCALE, css(CSS_SAMPLE), ...url('https://skopos.kr/skopos_sample_result', 'https://skopos.kr/en/skopos_sample_result'), sw('/en/skopos_sample_result', '/skopos_sample_result'), foot('/en/skopos_sample_result', '/skopos_sample_result'), HINT_JS, hint('/en/skopos_sample_result', '/skopos_sample_result'), OG],
  'payment.html': [LANG, TYPO, css(''), sw('/en/payment', '/payment'), foot('/en/payment', '/payment'), HINT_JS, hint('/en/payment', '/payment'), OG,
    // 로그인 뒤 돌아올 주소: 영어판은 주소가 /en/ 아래라서 "/" 를 한 번 더 붙이면 //en/payment 가 된다
    ["redirectTo:window.location.origin+'/'+payReturnPath()", 'redirectTo:window.location.origin+payReturnPath()', 2],
    // 회원가입·비밀번호 찾기 링크: /en/ 아래에서 상대 주소(login.html)는 없는 주소가 되므로 맨 앞 "/" 를 지우지 않는다
    ["a.href=u.pathname.replace(/^\\//,'')+u.search;", 'a.href=u.pathname+u.search;'],
    { all: 'login.html?redirect=payment.html', rep: 'login.html?redirect=en/payment' },
    // 서버와 결제사가 보내는 안내는 한국어다. 아는 문장은 영어로 바꿔 보여 주고, 모르는 문장은 영어 기본 안내 뒤에 원문을 괄호로 붙인다.
    // (결제가 끝났는지 가르는 판단(paymentSettled)은 원문 그대로 본다. 여기서는 보여 주는 글만 바꾼다.)
    ['function payReturnPath(){', EN_MSG + 'function payReturnPath(){'],
    ["inviteMsg(j.message||'초대 코드를 확인하지 못했어요.','error')", "inviteMsg(enMsg(j.message,'초대 코드를 확인하지 못했어요.'),'error')"],
    ["showCouponMessage(result.message||'사용할 수 없는 쿠폰입니다.','error')", "showCouponMessage(enMsg(result.message,'사용할 수 없는 쿠폰입니다.'),'error')"],
    ["showAlert('payAlert','결제 실패: '+msg);", "showAlert('payAlert','결제 실패: '+enMsg(msg,'카드 결제가 승인되지 않았어요. 카드를 확인한 뒤 다시 시도해 주세요.'));"],
    ["showAlert('payAlert',result.message||'무료 이용권 발급에 실패했습니다. 잠시 후 다시 시도해 주세요.');", "showAlert('payAlert',enMsg(result.message,'무료 이용권 발급에 실패했습니다. 잠시 후 다시 시도해 주세요.'));"],
    ["showAlert('payAlert','결제 검증 실패: '+(result.message||'관리자에게 문의해 주세요'));", "showAlert('payAlert','결제 검증 실패: '+enMsg(result.message,'관리자에게 문의해 주세요'));"],
    ["showPayHold(result.message||'결제 확인을 마치지 못했어요.',impUid);", "showPayHold(enMsg(result.message,'결제 확인을 마치지 못했어요.'),impUid);"],
  ],
  'login.html': [LANG, TYPO, css2(CSS_LOGIN),
    ['<a href="/en/login" hreflang="en" lang="en" id="langAlt">English</a>', '<a href="/login" hreflang="ko" lang="ko" id="langAlt">한국어</a>'],
    // 비밀번호 보기·숨기기 버튼: "보기"는 다른 화면에서 "View"로 쓰여 따로 적는다
    ['onclick="togglePw(this)">보기</button>', 'onclick="togglePw(this)">Show</button>', 2],
    ["btn.textContent = show ? '숨기기' : '보기';", "btn.textContent = show ? 'Hide' : 'Show';"],
    // 로그인 화면 자신으로는 돌려보내지 않는다 (영어 로그인 화면 주소도 포함)
    ["if(/^\\/login\\.html$/i.test(u.pathname)) return '';", "if(/^\\/(en\\/)?login(\\.html)?$/i.test(u.pathname)) return '';"],
  ],
  'mypage.html': [LANG, TYPO, css2(CSS_MYPAGE), alt('/en/mypage', '/mypage'), DATE(6),
    ["toLocaleTimeString('ko-KR', {hour:'2-digit',minute:'2-digit'})", "toLocaleTimeString('en-GB', {hour:'2-digit',minute:'2-digit'})"],
    // 검사 종류(quiz_type)는 DB 에 한국어로 저장돼 있다. 비교는 원문으로 하고, 보여 줄 때만 영어로 바꾼다
    ["<div class=\"result-meta\">${esc(r.quiz_type||'기초')} 검사 · ${date}</div>", "<div class=\"result-meta\">${isPrem?'SDTI Full Test':'SDTI Basic Test'} · ${date}</div>"],
    ["<span class=\"badge-type ${isPrem?'badge-premium':'badge-free'}\">${esc(r.quiz_type||'기초')}</span>", "<span class=\"badge-type ${isPrem?'badge-premium':'badge-free'}\">${isPrem?'Full':'Basic'}</span>"],
    // 주문 이름(order_name)도 한국어로 저장돼 있어, 아는 상품은 영어 이름으로 보여 준다
    { from: 'function payName(p){', to: "return n.replace('SKOPOS SDTI ','SDTI ');\n}", rep: "function payName(p){\n  const n = String(p.order_name || '');\n  if(/커플/.test(n)) return 'Couple Test' + (/파트너/.test(n) ? ' · partner pass' : ' (2 people)');\n  if(/인테리어/.test(n)) return 'SDTI Interior Test' + (/10회/.test(n) ? ' · 10 passes' : ' · 1 pass');\n  if(/업체용/.test(n)) return 'SDTI Full Test · business pass';\n  if(/디브리퍼/.test(n)) return 'SDTI Debriefer Course · 1st class';\n  if(!n || /정밀/.test(n)) return 'SDTI Full Test';\n  return n.replace('SKOPOS SDTI ','SDTI ');\n}" },
    // 이름이 없을 때 쓰는 말
    ["my = esc(c.my_name || '나')", "my = esc(c.my_name || 'You')"],
    // 이름 뒤에 말이 붙는 곳은 영어 어순으로 다시 적는다
    ["st(c.partner_done,(c.paired?pt+'님':'파트너')+' 검사')", "st(c.partner_done,(c.paired?pt:'Partner')+\"'s test\")"],
    ["onclick=\"coupleSend(\\'nudge\\')\">'+pt+'님께 검사 알림 보내기</button>'", "onclick=\"coupleSend(\\'nudge\\')\">Send '+pt+' a reminder</button>'"],
    ["deleteItems += '<li>검사 결과 '+quizTotal+'건 (기초, 정밀)</li>';", "deleteItems += '<li>Test results (Basic, Full): '+quizTotal+'</li>';"],
    ["deleteItems += '<li>설문 응답 '+s.intake_responses+'건 (휴대폰 번호 포함)</li>';", "deleteItems += '<li>Survey responses (including your phone number): '+s.intake_responses+'</li>';"],
    ["deleteItems += '<li>인테리어 공간욕구검사 결과 '+ir.count+'건</li>';", "deleteItems += '<li>Interior Space Desire Test results: '+ir.count+'</li>';"],
    ["'<li>결제 기록 '+payTotal+'건: 5년 보관 (전자상거래법 제6조)</li>'", "'<li>Payment records: '+payTotal+', kept for 5 years (Article 6 of the Act on the Consumer Protection in Electronic Commerce)</li>'"],
    // 회원 탈퇴: 서버는 한국어 확인 문구를 받는다. 영어 화면에서는 DELETE 를 입력받고, 서버에는 약속된 문구를 보낸다
    [">취소</button>'", ">Cancel</button>'"],
    ["go.disabled = input.value.trim() !== '탈퇴합니다';", "go.disabled = input.value.trim().toUpperCase() !== 'DELETE';"],
    ["    confirm: input.value.trim(),", "    confirm: input.value.trim().toUpperCase() === 'DELETE' ? '\\uD0C8\\uD1F4\\uD569\\uB2C8\\uB2E4' : input.value.trim(),"],
    // 서버가 보내는 한국어 안내는 영어로 바꿔 보여 준다
    ['// ── 회원 탈퇴 ────────────────────────────────────────────────', EN_MSG + '// ── 회원 탈퇴 ────────────────────────────────────────────────'],
    ["((r.data&&r.data.message)||'잠시 후 다시 시도해 주세요.')", "enMsg(r.data&&r.data.message,'잠시 후 다시 시도해 주세요.')"],
    ["toast((r.data && r.data.message) || '잠시 후 다시 시도해 주세요.');", "toast(enMsg(r.data && r.data.message, '잠시 후 다시 시도해 주세요.'));"],
  ],
  'terms.html': [LANG, TYPO, css2(''), alt('/en/terms', '/terms'), LEGAL_NOTE('이용약관', '/terms'),
    ['<link rel="canonical" href="https://skopos.kr/terms">', '<link rel="canonical" href="https://skopos.kr/en/terms">']],
  'privacy.html': [LANG, TYPO, css2(''), alt('/en/privacy', '/privacy'), LEGAL_NOTE('개인정보처리방침', '/privacy'),
    ['<link rel="canonical" href="https://skopos.kr/privacy">', '<link rel="canonical" href="https://skopos.kr/en/privacy">']],
  'couple.html': [LANG, TYPO, { all: 'og-couple-v2.jpg', rep: 'og-couple-en.jpg' }, css2(CSS_COUPLE), alt('/en/couple', '/couple'),
    // 날짜: 2026-12-23 꼴로
    { from: 'function today(){', to: "+d.getDate()+'.'; }", rep: "function today(){ return new Date().toLocaleDateString('en-CA'); }" },
    // 점수 수준 "보통"은 문항의 보기 "보통(Neutral)"과 글자가 같아 따로 적는다
    ["['mid','보통']", "['mid','Medium']"],
    ["an:A.name||'나'", "an:A.name||'You'"],
    // 이름·영역 이름 뒤에 말이 붙는 곳은 영어 어순으로 다시 적는다
    ["esc(partner)+'님의 검사를 기다리고 있어요'", "'Waiting for '+esc(partner)+' to take the test'"],
    ["커플 진단 ${c.role==='owner'?'결제':'연결'} 완료</li>", "${c.role==='owner'?'Couple Test paid':'Linked to the Couple Test'}</li>"],
    ["esc(x.gap.s.label)+' 기준을 정하고 작은 변화 하나를 바로 실행해 보세요.'", "'Set a standard for '+esc(x.gap.s.label)+' and try one small change right away.'"],
    ["esc(x.base.s.label)+'을 살리는 소품이나 배치 하나를 함께 골라 보세요.'", "'Choose together one object or arrangement that brings out '+esc(x.base.s.label)+'.'"],
    ["esc(x.gap.s.label)+' 기준을 정하고 작은 변화 하나를 바로 실행해요.'", "'Set a standard for '+esc(x.gap.s.label)+' and try one small change.'"],
    ["esc(x.base.s.label)+'을 살리는 소품이나 배치 하나를 함께 골라요.'", "'Choose one object or arrangement that brings out '+esc(x.base.s.label)+'.'"],
    // 서버가 보내는 한국어 안내는 영어로 바꿔 보여 준다
    ['function inviteUrl(code){', EN_MSG + 'function inviteUrl(code){'],
    ["else joinMsg = j.message || '초대 코드를 확인하지 못했어요.';", "else joinMsg = enMsg(j.message, '초대 코드를 확인하지 못했어요.');"],
    ["viewCheckFail(st && st.message, st && st._status===401);", "viewCheckFail(st && st.message ? enMsg(st.message, '') : '', st && st._status===401);"],
  ],
  'interior-beta.html': [LANG, TYPO, LOCALE, css2(CSS_INTERIOR),
    ['<a href="/en/interior-beta" hreflang="en" lang="en" id="langAlt">English</a>', '<a href="/interior-beta" hreflang="ko" lang="ko" id="langAlt">한국어</a>'],
    // 대표 주소, 공유 정보, 구조화 데이터의 주소를 영어판 주소로 (대체 주소 표시의 한국어 줄은 되돌린다)
    { all: 'https://skopos.kr/interior-beta', rep: 'https://skopos.kr/en/interior-beta' },
    ['<link rel="alternate" hreflang="ko" href="https://skopos.kr/en/interior-beta">', '<link rel="alternate" hreflang="ko" href="https://skopos.kr/interior-beta">'],
    ['<link rel="alternate" hreflang="x-default" href="https://skopos.kr/en/interior-beta">', '<link rel="alternate" hreflang="x-default" href="https://skopos.kr/interior-beta">'],
    ['"item": "https://skopos.kr/"', '"item": "https://skopos.kr/en/"'],
    { all: 'https://skopos.kr/og-interior.jpg', rep: 'https://skopos.kr/og-image-en-v2.jpg' },   // 한국어 글자가 든 그림 대신 영어 대표 이미지
  ],
  'interior-pay.html': [LANG, css2(''),
    ['<a href="/en/interior-pay" hreflang="en" lang="en" id="langAlt">English</a>', '<a href="/interior-pay" hreflang="ko" lang="ko" id="langAlt">한국어</a>'],
    // 금액 표기: ₩59,900
    ["function won(n){ return Number(n).toLocaleString('ko-KR') + '원'; }", "function won(n){ return '₩' + Number(n).toLocaleString('en-US'); }"],
    // 버튼 글과 적립 안내는 영어 어순으로 다시 적는다
    ["LABELS[plan] + won(PRICES[plan]) + ' 결제하기';", "'Pay ' + won(PRICES[plan]) + ' · ' + LABELS[plan].trim();"],
    ["done((p === 'pack10' ? '10회' : '1회') + ' 이용권이 적립됐어요. 지금 바로 검사를 시작할 수 있어요.', j.credits);", "done((p === 'pack10' ? '10 passes have' : '1 pass has') + ' been added. You can start the test right now.', j.credits);"],
    // 서버와 결제사가 보내는 한국어 안내는 영어로 바꿔 보여 준다 (다시 결제해도 되는지 가르는 판단(settled)은 원문 그대로 본다)
    ["  function won(n){", EN_MSG.split('\n').map(x => x ? '  ' + x : x).join('\n') + "  function won(n){"],
    ["setMsg($('payMsg'), j.message || '이용권 정보를 불러오지 못했어요.'); return; }", "setMsg($('payMsg'), enMsg(j.message, '이용권 정보를 불러오지 못했어요.')); return; }"],
    ["setMsg($('payMsg'), j.message); return; }", "setMsg($('payMsg'), enMsg(j.message, '결제를 확인하지 못했어요.')); return; }"],
    ["setMsg($('payMsg'), (j.message || '결제를 확인하지 못했어요.') + HOLD_NOTE + impUid);", "setMsg($('payMsg'), enMsg(j.message, '결제를 확인하지 못했어요.') + HOLD_NOTE + impUid);"],
    ["setMsg($('payMsg'), m.includes('취소') ? '' : '결제 실패: ' + m); }", "setMsg($('payMsg'), m.includes('취소') ? '' : '결제 실패: ' + enMsg(m, '카드 결제가 승인되지 않았어요. 카드를 확인한 뒤 다시 시도해 주세요.')); }"],
    // 결제 창을 닫았을 때는 안내를 띄우지 않는다: 결제사가 사유를 주지 않으면 "취소"로 본다 (비교용 글자라 그대로 둔다)
    ["const m = rsp.error_msg || '결제가 취소됐어요';", "const m = rsp.error_msg || '\\uCDE8\\uC18C';"],
    ["setMsg($('codeMsg'), j.message || '코드를 등록하지 못했어요.'); return; }", "setMsg($('codeMsg'), enMsg(j.message, '코드를 등록하지 못했어요.')); return; }"],
  ],
  'interior-beta.js': [
    // 영어 검사 엔진은 /en/api/interior-beta 가 준다
    { all: "fetch('/api/interior-beta',", rep: "fetch('/en/api/interior-beta'," },
    // 업체 이름 뒤에 말이 붙는 문장은 영어 어순으로 다시 적는다 (이름이 없을 때 쓰는 말은 the business)
    ["subtitle:(inviteBiz||'업체')+'에서 보낸 검사예요.<br>로그인하면 바로 시작할 수 있고, 결과는 로그인한 계정에 저장돼요.'", "subtitle:'This test was sent by '+(inviteBiz||'the business')+'.<br>Sign in to start right away. The result is saved to the account you sign in with.'"],
    ["clear((inviteBiz||'업체')+'의 이용권이 부족해 지금은 시작할 수 없어요. 초대한 업체에 알려 주세요. 따로 결제하실 필요는 없어요.');", "clear('The test can\\'t start right now because '+(inviteBiz||'the business')+' has no passes left. Please let them know. You do not need to pay anything.');"],
    ["message.textContent='결과가 내 계정에 저장됐어요. '+(inviteBiz||'업체')+'가 상담 가이드를 확인할 수 있어요.';", "message.textContent='The result is saved to your account, and '+(inviteBiz||'the business')+' can now see the consultation guide.';"],
    { all: "(inviteBiz||'업체')", rep: "(inviteBiz||'the business')" },
  ],
  // ── 인테리어 검사 엔진 (서버 함수 안의 문자열). 찾을 글은 J()로 파일 안의 표기(\" \n \\)에 맞춘다 ──
  'functions/api/interior-beta.js': [
    // 정식판만 있으므로 베타 표기를 미리 지우고, 서버에서 바꿔 끼우는 목록은 비운다
    { from: 'export function officialHtml(html){\n for(const [a,b] of [', to: ' ])html=html.split(a).join(b);\n', rep: 'export function officialHtml(html){\n' },
    ["const gh=content.replace('베타 기간이 끝나 보기만 할 수 있어요','고객이 공유한 결과 · 보기 전용');", "const gh=content.replace(' · 보기 전용',' · 고객이 공유한 결과 · 보기 전용');"],
    E('<html lang="ko">', '<html lang="en">'),
    E('</head><body>', CSS_ENGINE.replace(/\n/g, '') + '</head><body>'),
    // 영역별 막대 줄의 점수 칸은 좁아서 숫자만 적는다 ("67 points"는 두 줄이 된다)
    E("h('span',r.score+'점','na-sc')", "h('span',String(r.score),'na-sc')"),
    E(' · 11월 무료 베타</span>', '</span>'),
    E("+' · BETA'", ''),
    E('공간욕구검사 BETA · skopos.kr', '공간욕구검사 · skopos.kr'),
    E('<span class="sx-beta">BETA</span>', ''),
    E('저장돼요(베타)', '저장돼요'),
    E("' · 베타 기간이 끝나 보기만 할 수 있어요'", "' · 보기 전용'"),
    // 저장되는 응답에 언어를 적는다 (저장된 결과는 검사한 언어의 화면에서만 연다)
    E('var st={v:{},c:[]};', "var st={v:{},c:[],lang:'en'};"),
    // 한글로 비교하는 정규식은 영어 번역에 맞춘다 (번역을 바꾸면 여기도 함께 바꾼다. tests/en-interior.test.cjs 가 확인한다)
    E('/미정|확인 필요|모르|상담 후/', '/undecided|needs checking|not sure|after consultation/i'),
    E('/미정|모르겠음|특별한 불편 없음/', '/undecided|not sure yet|no particular discomfort/i'),
    E('/건너뛰기/', '/Skip this step/'),
    E('/\\s*\\(선택\\)\\s*$/', '/\\s*\\(optional\\)\\s*$/', 2),
    E('[/8개 영역 분석/,', '[/Analysis of 8 areas/,'),
    E('[/TOP 3/,', '[/Top 3 core desires/,'),
    E('[/생활과 상담 포인트/,', '[/ifestyle and consultation points/,'),
    E('[/핵심 요구/,', '[/core need/,'),
    E('[/공사 범위|변경·유지/,', '[/Scope of work|Change, keep|Scope and conditions check/,'),
    E('[/소통 성향/,', '[/communication tendencies/,'),
    E('[/영역별 소통 가이드/,', '[/Communication guide by area/,'),
    E('[/상담·합의 기록/,', '[/Consultation and agreement record/,'),
    E('var SKIP=/내가 전달한 설계 조건|비용·색상·3D 선택 가이드|고객 설계 조건|상담 준비 상태/;', "var SKIP=/Design conditions I passed on|Guide to cost, color and 3D choices|Customer's design conditions|Consultation readiness/;"),
    E('var SPLIT=/8개 영역 분석|TOP 3|소통 성향|공사 범위·조건 체크/;', 'var SPLIT=/Analysis of 8 areas|Top 3 core desires|communication tendencies|Scope and conditions check/;'),
    E('/집 전체 공사 범위|내가 전달한 설계 조건/', '/Scope of work for the whole home|Design conditions I passed on/'),
    E('/^[^\\w가-힣]+/', '/^[^\\w]+/'),
    E('/설계 확정 전 확인/', '/Checks before the design is finalized/'),
    E('/^(다음|검사 시작하기)$/', '/^(Next|Start the test)$/', 2),
    E("toLocaleDateString('ko-KR')", "toLocaleDateString('en-CA')", 3),
    // 이름: 영어에서는 "님"을 붙이지 않고, 이름이 없을 때는 Customer. 이름 뒤에 붙는 말은 영어 어순으로 적는다
    E("const address=()=>input.value.trim()?input.value.trim()+'님':'고객님';window.InteriorPerson={address};", "const address=()=>input.value.trim()||'Customer';window.InteriorPerson={address,named:()=>!!input.value.trim()};"),
    E("const labels={profile_occupation:who+'의 주요 직업·역할 (선택)',profile_workTime:who+'의 주된 생활 시간',profile_workFrequency:who+'이 집에서 업무·학습하는 빈도',profile_familyUse:who+'과 함께 사는 사람에게 필요한 공간·앞으로의 변화 (선택)',profile_respondent:who+'이 작성하는 답변은 누구의 의견인가요?'};",
      "const labels={profile_occupation:'Your main job or role (optional)',profile_workTime:'Your main active hours',profile_workFrequency:'How often you work or study at home',profile_familyUse:'Space needed by the people you live with, and upcoming changes (optional)',profile_respondent:'Whose view do your answers reflect?'};"),
    E("document.querySelector('[data-flow-key=profile]>h2').textContent=who+'의 생활을 알려 주세요';", "document.querySelector('[data-flow-key=profile]>h2').textContent=(input.value.trim()?input.value.trim()+', tell':'Tell')+' us about your daily life';"),
    E("h('h2',who+'의 공간욕구 분석')", "h('h2',(root.InteriorPerson&&root.InteriorPerson.named&&root.InteriorPerson.named()?who+\"'s\":'Your')+' space desire analysis')"),
    E("h('h2',who+' 상담 준비 시트')", "h('h2','Consultation prep sheet'+(root.InteriorPerson&&root.InteriorPerson.named&&root.InteriorPerson.named()?' · '+who:''))"),
    E("$('reportTitle').textContent=customer?(window.InteriorPerson?.address()||'고객님')+'의 공간욕구 리포트':(window.InteriorPerson?.address()||'고객님')+' 상담 가이드';",
      "$('reportTitle').textContent=customer?(window.InteriorPerson?.named?.()?window.InteriorPerson.address()+\"'s\":'Your')+' space desire report':'Consultation guide'+(window.InteriorPerson?.named?.()?' · '+window.InteriorPerson.address():'');"),
    E("el('h2',(window.InteriorPerson?.address()||'고객님')+'의 생활과 상담 포인트')", "el('h2',(window.InteriorPerson?.named?.()?window.InteriorPerson.address()+\"'s lifestyle\":'Lifestyle')+' and consultation points')"),
    E("h('div',c?name+'의':name,'fm-name')", "h('div',c?(window.InteriorPerson&&window.InteriorPerson.named&&window.InteriorPerson.named()?name+\"'s\":'Your'):name,'fm-name')"),
    E("'이 리포트는 '+(c?'고객용':'상담 실장님용')+'입니다. '+(c?", "(c?'This is the customer report. ':'This is the consultant guide. ')+(c?"),
    // 숫자·이름 뒤에 말이 붙는 곳은 영어 어순으로
    E("r.name+' 높음'", "r.name+': high'"),
    E("r.name+' 차이 '+r.gap", "r.name+' gap '+r.gap"),
    E(".map((x,i)=>(i+1)+'순위 '+x)", ".map((x,i)=>'#'+(i+1)+' '+x)", 2),
    E("return (i+1)+'순위 '+x;", "return '#'+(i+1)+' '+x;"),
    E("el('label',i+'순위')", "el('label','Priority '+i)"),
    E("(window.__autoRank?'공간욕구 분석 상위 '+n.rank+'위':'직접 고른 '+n.rank+'순위')", "(window.__autoRank?'Space desire analysis: top '+n.rank:'Your own choice: priority '+n.rank)"),
    E("(k+1)+'순위'", "'#'+(k+1)"),
    E("['공간','고객 응답','확인']", "['공간','고객 응답','Checked']"),
    E("['항목','고객 입력','확인']", "['항목','고객 입력','Checked']"),
    // "개"는 다른 화면에서 개수(left)로 쓰여 번역이 겹친다. 여기서는 반려동물 종류다
    { all: J("['개','고양이','기타']"), rep: J("['Dog','고양이','기타']") },
    { all: J(".join('·')"), rep: J(".join(', ')") },
    E("box.querySelector('p').textContent=fmt(d.ts)+'에 이 기기에서 '+(answered?'문항 '+answered+'개까지 답한':'기초 정보를 입력하던')+' 기록이에요.';",
      "box.querySelector('p').textContent='Saved on this device on '+fmt(d.ts)+': '+(answered?'you had answered '+answered+(answered===1?' question':' questions'):'you were filling in the basics')+'.';"),
  ],
  '404.html': [LANG, css2(''), alt('/en/', '/')],
  'guide/index.html': guide('index'),
  'guide/find-interior-taste.html': guide('find-interior-taste'),
  'guide/home-not-restful.html': guide('home-not-restful'),
  'guide/interior-consultation-prep.html': guide('interior-consultation-prep'),
  'guide/moving-furniture-order.html': guide('moving-furniture-order'),
  'guide/newlywed-home-different-tastes.html': guide('newlywed-home-different-tastes'),
  // 떠 있는 카톡 문의 버튼은 주소를 보고 붙이므로, 영어판 주소(/en/, /en/payment, /en/skopos_sample_result)에 맞춘다
  'skopos-track.js': [
    ["if(/^\\/(index|mypage|payment|couple|skopos_sample_result)$/.test(path)){", "if(/^\\/en(\\/(index|mypage|payment|couple|skopos_sample_result))?$/.test(path)){"],
  ],
  'skopos_premium_quiz.html': [LANG, TYPO, LOCALE, css(CSS_QUIZ), ...url('https://skopos.kr/skopos_premium_quiz', 'https://skopos.kr/en/skopos_premium_quiz'), sw('/en/skopos_premium_quiz', '/skopos_premium_quiz'), foot('/en/skopos_premium_quiz', '/skopos_premium_quiz'), HINT_JS, hint('/en/skopos_premium_quiz', '/skopos_premium_quiz'), OG,
    // 검색 엔진용 설명(JSON-LD)의 화면 주소도 영어판 주소로
    ['"url": "https://skopos.kr/skopos_premium_quiz"', '"url": "https://skopos.kr/en/skopos_premium_quiz"'],
    ['"item": "https://skopos.kr" }', '"item": "https://skopos.kr/en/" }'],
    ['"item": "https://skopos.kr/skopos_premium_quiz" }', '"item": "https://skopos.kr/en/skopos_premium_quiz" }'],
    // 방 이름으로 아이콘을 찾는 표: 방 이름이 번역되므로 키도 같은 영어로 맞춘다 (dict.json 의 거실·침실·주방·서재 번역과 같아야 한다)
    ["const icons={거실:'🛋️',침실:'🛏️',주방:'🍳',서재:'💻'};", "const icons={'Living room':'🛋️','Bedroom':'🛏️','Kitchen':'🍳','Study':'💻'};"],
    ["const roomIcons = {거실:'🛋️',침실:'🛏️',주방:'🍳',서재:'💻'};", "const roomIcons = {'Living room':'🛋️','Bedroom':'🛏️','Kitchen':'🍳','Study':'💻'};"],
    // 레이더 그림의 축 이름: 그림 옆 자리가 좁아 긴 이름은 두 줄로 적는다 ("|" 가 줄바꿈). 영역 이름(label)과 같은 말이어야 한다
    ["short:'빛·소리·촉감'", "short:'Sensory Sensitivity'"],
    ["short:'소품·살림'", "short:'Objects &|Belongings'"],
    ["short:'색감·소재'", "short:'Color &|Material'"],
    ["short:'나를 드러내는|취향'", "short:'Self-|Expression'"],
    ["short:'함께 사는|방식'", "short:'Living|Together'"],
    // PDF 5쪽 "영역 점수를 계산하는 문항 수" 줄: 두 줄로 나눈 축 이름 대신 영역 이름을 그대로 쓴다 (Self-|Expression 이 "Self- Expression" 이 되지 않게)
    ["${String(sec.short||sec.label).replace('|',' ')} ${Objec", "${sec.label} ${Objec"],
    // 첫 문항이 그려지기 전에 잠깐 보이는 영역 이름 (옛 영역 이름과 글자가 같아 번역에서 빠지므로 비워 둔다)
    ['id="qSecLabel">감각·자극 처리</div>', 'id="qSecLabel"></div>'],
    // 날짜: 2026-12-23 꼴로 (PDF 파일 이름에도 쓰인다)
    ["toLocaleDateString('ko-KR')", "toLocaleDateString('en-CA')", 2],
    // 어려운 인테리어 용어를 쉬운 한국어로 바꾸는 함수는 영어판에서 그대로 통과시킨다
    { from: 'function krText(s){', to: ".replace(/시그니처/g,'대표');\n}", rep: "function krText(s){ return (s===undefined || s===null) ? '' : String(s); }" },
    // 검사 직후 보상 설문(커피 쿠폰, 국내 휴대폰 번호 필요)은 영어판에서 띄우지 않는다
    { from: 'const RV = {', to: "  if(btn) btn.disabled = !(rvPhoneOk(RV.st.phone) && RV.st.c1 && RV.st.c2);\n});\n", rep: 'function rvEligibleQuick(){ return Promise.resolve(null); }\nfunction rvStart(ctx, typeId, onDone){ if(onDone) onDone(); }\n' },
  ],
};
