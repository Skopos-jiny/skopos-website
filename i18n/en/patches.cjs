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
const OG = { all: 'og-image-v3.jpg', rep: 'og-image-en.jpg' };   // 영어 글자가 들어간 대표 이미지
const url = (ko, en) => [
  ['<link rel="canonical" href="' + ko + '">', '<link rel="canonical" href="' + en + '">'],
  ['<meta property="og:url" content="' + ko + '">', '<meta property="og:url" content="' + en + '">'],
];
module.exports = {
  'index.html': [LANG, TYPO, LOCALE, ...url('https://skopos.kr/', 'https://skopos.kr/en/'), sw('/en/', '/'), foot('/en/', '/'), OG,
    ['"inLanguage": "ko"', '"inLanguage": "en"'],
  ],
  'skopos_sample_result.html': [LANG, TYPO, LOCALE, ...url('https://skopos.kr/skopos_sample_result', 'https://skopos.kr/en/skopos_sample_result'), sw('/en/skopos_sample_result', '/skopos_sample_result'), foot('/en/skopos_sample_result', '/skopos_sample_result'), OG],
  'payment.html': [LANG, TYPO, sw('/en/payment', '/payment'), foot('/en/payment', '/payment'), OG],
  'skopos_premium_quiz.html': [LANG, TYPO, LOCALE, ...url('https://skopos.kr/skopos_premium_quiz', 'https://skopos.kr/en/skopos_premium_quiz'), sw('/en/skopos_premium_quiz', '/skopos_premium_quiz'), foot('/en/skopos_premium_quiz', '/skopos_premium_quiz'), OG,
    // 방 이름으로 아이콘을 찾는 표: 방 이름이 번역되므로 키도 같은 영어로 맞춘다 (dict.json 의 거실·침실·주방·서재 번역과 같아야 한다)
    ["const icons={거실:'🛋️',침실:'🛏️',주방:'🍳',서재:'💻'};", "const icons={'Living room':'🛋️','Bedroom':'🛏️','Kitchen':'🍳','Study':'💻'};"],
    ["const roomIcons = {거실:'🛋️',침실:'🛏️',주방:'🍳',서재:'💻'};", "const roomIcons = {'Living room':'🛋️','Bedroom':'🛏️','Kitchen':'🍳','Study':'💻'};"],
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
