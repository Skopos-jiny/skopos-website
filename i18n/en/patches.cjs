// 영어판을 만들 때 원본에 먼저 적용하는 손질 목록 (글자 번역이 아니라 동작·표시 설정을 바꾸는 것).
// [찾을 글, 바꿀 글, 나오는 횟수(기본 1)] 또는 {from, to, rep}(from 부터 그 뒤 처음 나오는 to 까지를 rep 으로).
// 찾을 글이 원본에서 사라지거나 횟수가 달라지면 만들기가 실패한다. 그때는 이 목록을 원본에 맞춰 고친다.
'use strict';
const LANG = ['<html lang="ko">', '<html lang="en">'];
const TYPO = ['<script src="/skopos-typo.js?v=20261222" defer></script>', ''];   // 한글 문단 양쪽 맞춤 스크립트는 영어판에서 쓰지 않는다
const LOCALE = ['<meta property="og:locale" content="ko_KR">', '<meta property="og:locale" content="en_US">'];
const sw = (enHref, koHref) => ['<a class="nav-lang" href="' + enHref + '" hreflang="en" lang="en" aria-label="English version">EN</a>',
  '<a class="nav-lang" href="' + koHref + '" hreflang="ko" lang="ko" aria-label="Korean version">한국어</a>'];
const foot = (enHref, koHref) => ['<a href="' + enHref + '" hreflang="en" lang="en">English</a>', '<a href="' + koHref + '" hreflang="ko" lang="ko">한국어</a>'];
// 좁은 화면 안내: 한국어 화면에서는 "브라우저 언어가 한국어가 아닐 때 영어판 안내", 영어 화면에서는 "브라우저 언어가 한국어일 때 한국어판 안내"
const HINT_JS = ["if(!/^ko\\b/i.test(navigator.language||''))document.documentElement.classList.add('lang-other');", "if(/^ko\\b/i.test(navigator.language||''))document.documentElement.classList.add('lang-other');"];
const hint = (enHref, koHref) => ['<p class="lang-hint"><a href="' + enHref + '" hreflang="en" lang="en">View this page in English →</a></p>', '<p class="lang-hint"><a href="' + koHref + '" hreflang="ko" lang="ko">한국어로 보기 →</a></p>'];
const OG = { all: 'og-image-v3.jpg', rep: 'og-image-en.jpg' };   // 영어 글자가 들어간 대표 이미지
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
    { from: 'function payName(p){', to: "return n.replace('SKOPOS SDTI ','SDTI ');\n}", rep: "function payName(p){\n  const n = String(p.order_name || '');\n  if(/커플/.test(n)) return 'Couple Test' + (/파트너/.test(n) ? ' · partner pass' : ' (2 people)');\n  if(/인테리어/.test(n)) return 'SDTI Interior Test' + (/10회/.test(n) ? ' · 10 passes' : ' · 1 pass');\n  if(/업체용/.test(n)) return 'SDTI Full Test · business pass';\n  if(!n || /정밀/.test(n)) return 'SDTI Full Test';\n  return n.replace('SKOPOS SDTI ','SDTI ');\n}" },
    // 이름이 없을 때 쓰는 말
    ["my = esc(c.my_name || '나')", "my = esc(c.my_name || 'You')"],
    // 이름 뒤에 말이 붙는 곳은 영어 어순으로 다시 적는다
    ["st(c.partner_done,(c.paired?pt+'님':'파트너')+' 검사')", "st(c.partner_done,(c.paired?pt:'Partner')+\"'s test\")"],
    ["onclick=\"coupleSend(\\'nudge\\')\">'+pt+'님께 검사 알림 보내기</button>'", "onclick=\"coupleSend(\\'nudge\\')\">Send '+pt+' a reminder</button>'"],
    ["deleteItems += '<li>검사 결과 '+quizTotal+'건 (기초, 정밀)</li>';", "deleteItems += '<li>Test results (Basic, Full): '+quizTotal+'</li>';"],
    ["deleteItems += '<li>설문 응답 '+s.intake_responses+'건 (휴대폰 번호 포함)</li>';", "deleteItems += '<li>Survey responses (including your phone number): '+s.intake_responses+'</li>';"],
    ["deleteItems += '<li>인테리어 공간욕구검사 결과 '+ir.count+'건</li>';", "deleteItems += '<li>Interior Space Desire Test results: '+ir.count+'</li>';"],
    ["'<li>결제 기록 '+payTotal+'건: 5년 보관 (전자상거래법 제6조)</li>'", "'<li>Payment records: '+payTotal+', kept for 5 years (Article 6 of the Act on the Consumer Protection in Electronic Commerce)</li>'"],
    // 영어판이 아직 없는 화면으로 가는 링크에는 표시를 붙인다 (인테리어 검사 영어판을 올리면 지운다)
    ['<a href="/interior-beta">인테리어 검사 알아보기</a>', '<a href="/interior-beta" hreflang="ko">인테리어 검사 알아보기</a>'],
    // 회원 탈퇴: 서버는 한국어 확인 문구를 받는다. 영어 화면에서는 DELETE 를 입력받고, 서버에는 약속된 문구를 보낸다
    [">취소</button>'", ">Cancel</button>'"],
    ["go.disabled = input.value.trim() !== '탈퇴합니다';", "go.disabled = input.value.trim().toUpperCase() !== 'DELETE';"],
    ["    confirm: input.value.trim(),", "    confirm: input.value.trim().toUpperCase() === 'DELETE' ? '\\uD0C8\\uD1F4\\uD569\\uB2C8\\uB2E4' : input.value.trim(),"],
    // 서버가 보내는 한국어 안내는 영어로 바꿔 보여 준다
    ['// ── 회원 탈퇴 ────────────────────────────────────────────────', EN_MSG + '// ── 회원 탈퇴 ────────────────────────────────────────────────'],
    ["((r.data&&r.data.message)||'잠시 후 다시 시도해 주세요.')", "enMsg(r.data&&r.data.message,'잠시 후 다시 시도해 주세요.')"],
    ["toast((r.data && r.data.message) || '잠시 후 다시 시도해 주세요.');", "toast(enMsg(r.data && r.data.message, '잠시 후 다시 시도해 주세요.'));"],
  ],
  'terms.html': [LANG, TYPO, css2(''), alt('/en/terms', '/terms'), LEGAL_NOTE('이용약관', '/terms')],
  'privacy.html': [LANG, TYPO, css2(''), alt('/en/privacy', '/privacy'), LEGAL_NOTE('개인정보처리방침', '/privacy')],
  'couple.html': [LANG, TYPO, css2(CSS_COUPLE), alt('/en/couple', '/couple'),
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
