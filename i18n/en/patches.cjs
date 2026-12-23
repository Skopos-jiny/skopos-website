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
// 영어는 한국어보다 글이 길어서 생기는 넘침·겹침을 잡는 모양 손질 (각 화면 첫 <style> 의 언어 전환 규칙 뒤에 붙인다).
// 뒤에 오는 원래 규칙에 지지 않도록 선택자 앞에 html[lang="en"] 을 붙인다.
const CSS_ANCHOR = '@media(max-width:520px){.lang-foot{display:block}}\n';
const R = (sel, body) => sel.split(',').map(x => 'html[lang="en"] ' + x.trim()).join(',') + '{' + body + '}\n';
const M = (cond, rules) => '@media(' + cond + '){\n' + rules + '}\n';
const CSS_COMMON = '/* English version: text runs longer than Korean */\n' +
  R('.toast', 'white-space:normal;width:max-content;max-width:calc(100vw - 32px);text-align:center;border-radius:18px;line-height:1.45');
const css = extra => [CSS_ANCHOR, CSS_ANCHOR + CSS_COMMON + (extra || '')];
const CSS_INDEX = R('.nav-pill-label,.nav-pill-price', 'white-space:nowrap') +
  M('max-width:480px', R('.nav-pill', 'padding:6px 9px') + R('.nav-pill-label', 'font-size:.6rem') + R('.nav-pill-price', 'font-size:.66rem'));
const CSS_SAMPLE = R('.score-label', 'white-space:normal;line-height:1.3') + R('.score-tier', 'white-space:nowrap') + R('.nav-cta', 'white-space:nowrap');
const CSS_QUIZ = R('.nav-tag,.nav-right a', 'white-space:nowrap') + R('.age-opt-label', 'display:block') +
  R('.q-count,.q-timer-txt', 'white-space:nowrap;flex:none') + R('.q-section-info', 'min-width:0') + R('.q-meta', 'gap:10px') +
  R('.r-bar-label', 'white-space:normal;overflow:visible;line-height:1.25') + R('.pdf-radar-label', 'width:142px') +
  // PDF 13쪽 "취향 이야기": 영어는 줄 수가 늘어 한 쪽을 넘으므로 글자와 줄 간격을 조금 줄인다
  R('.pdf-behavior-text', 'font-size:11.5px;line-height:1.75');
module.exports = {
  'index.html': [LANG, TYPO, LOCALE, css(CSS_INDEX), ...url('https://skopos.kr/', 'https://skopos.kr/en/'), sw('/en/', '/'), foot('/en/', '/'), OG,
    ['"inLanguage": "ko"', '"inLanguage": "en"'],
  ],
  'skopos_sample_result.html': [LANG, TYPO, LOCALE, css(CSS_SAMPLE), ...url('https://skopos.kr/skopos_sample_result', 'https://skopos.kr/en/skopos_sample_result'), sw('/en/skopos_sample_result', '/skopos_sample_result'), foot('/en/skopos_sample_result', '/skopos_sample_result'), OG],
  'payment.html': [LANG, TYPO, css(''), sw('/en/payment', '/payment'), foot('/en/payment', '/payment'), OG],
  'skopos_premium_quiz.html': [LANG, TYPO, LOCALE, css(CSS_QUIZ), ...url('https://skopos.kr/skopos_premium_quiz', 'https://skopos.kr/en/skopos_premium_quiz'), sw('/en/skopos_premium_quiz', '/skopos_premium_quiz'), foot('/en/skopos_premium_quiz', '/skopos_premium_quiz'), OG,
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
