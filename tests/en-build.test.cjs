// 영어판(/en/) 점검: 원본·번역과 맞는지, 채점 재료가 한국어판과 같은지, 화면끼리 이어지는 주소, 결제 안내
// 영어판은 tools/build-en.cjs 가 한국어 원본 + i18n/en/dict.json + i18n/en/patches.cjs 로 만든다.
// 한국어 원본을 고친 뒤에는 `node tools/build-en.cjs extract` → 사전에 새 문장 번역 추가 → `node tools/build-en.cjs build` 순서로 다시 만든다.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const HAN = /[\u3131-\u318E\uAC00-\uD7A3]/;
const PAGES = [
  {ko: 'index.html', en: 'en/index.html', koUrl: '/', enUrl: '/en/'},
  {ko: 'skopos_sample_result.html', en: 'en/skopos_sample_result.html', koUrl: '/skopos_sample_result', enUrl: '/en/skopos_sample_result'},
  {ko: 'payment.html', en: 'en/payment.html', koUrl: '/payment', enUrl: '/en/payment'},
  {ko: 'skopos_premium_quiz.html', en: 'en/skopos_premium_quiz.html', koUrl: '/skopos_premium_quiz', enUrl: '/en/skopos_premium_quiz'},
];

test('영어판 파일은 원본·번역과 맞고, 번역 없는 문장이나 남은 한글이 없다', () => {
  const {buildAll, FILES} = require('../tools/build-en.cjs');
  const res = buildAll();
  assert.equal(res.length, FILES.length);
  assert.ok(res.length >= 19, '영어판 파일 ' + res.length + '개');
  for (const r of res) {
    assert.deepEqual([...new Set(r.C.missing)], [], r.f.src + ': 번역 없는 문장');
    assert.deepEqual(r.C.warns, [], r.f.src + ': 자리 표시 경고');
    assert.deepEqual(r.left, [], r.f.out + ': 남은 한글');
    assert.equal(read(r.f.out), r.out.replace(/\r\n/g, '\n'), r.f.out + ': 원본이나 번역이 바뀌었으면 node tools/build-en.cjs build 로 다시 만든다');
  }
});

// 문항·영역·유형 표를 읽는다 (items-p2 점검과 같은 방법)
function tables(file) {
  const page = read(file);
  const constant = n => { const a = page.indexOf('const ' + n + '=['); assert.ok(a >= 0, file + ' ' + n); return page.slice(a, page.indexOf('\n];', a) + 3); };
  const dirSrc = page.slice(page.indexOf('const SEC_ITEM_DIR={'), page.indexOf('\n};', page.indexOf('const SEC_ITEM_DIR={')) + 3);
  const ctx = vm.createContext({});
  vm.runInContext(constant('SECS') + constant('QS') + constant('TYPES') + dirSrc + 'globalThis.api={QS,SECS,TYPES,SEC_ITEM_DIR};', ctx);
  const ver = n => (page.match(new RegExp("const " + n + "\\s*=\\s*'([^']+)'")) || [])[1];
  return {...JSON.parse(JSON.stringify(ctx.api)), QUIZ_VERSION: ver('QUIZ_VERSION'), SCORING_VERSION: ver('SCORING_VERSION')};
}

test('영어판의 문항 수, 채점 재료, 검사 버전은 한국어판과 같다 (글자만 다르다)', () => {
  const ko = tables('skopos_premium_quiz.html'), en = tables('en/skopos_premium_quiz.html');
  assert.equal(en.QUIZ_VERSION, ko.QUIZ_VERSION);
  assert.equal(en.SCORING_VERSION, ko.SCORING_VERSION);
  assert.equal(en.QS.length, 144);
  let texts = 0;
  // 두 표를 나란히 따라가며, 숫자·식별자는 같아야 하고 한글이던 글은 영어여야 한다
  (function walk(a, b, where) {
    if (Array.isArray(a)) { assert.ok(Array.isArray(b), where); assert.equal(b.length, a.length, where + ' 길이'); a.forEach((x, i) => walk(x, b[i], where + '[' + i + ']')); return; }
    if (a && typeof a === 'object') {
      assert.ok(b && typeof b === 'object', where);
      assert.deepEqual(Object.keys(b), Object.keys(a), where + ' 키');   // 태그 이름·영역 키는 번역하지 않는다
      for (const k of Object.keys(a)) walk(a[k], b[k], where + '.' + k);
      return;
    }
    if (typeof a === 'string' && HAN.test(a)) {
      if (/\.legacyLabel$/.test(where)) { assert.equal(b, a, where + ': 예전 영역 이름은 저장된 점수의 키라서 그대로 둔다'); return; }
      assert.equal(typeof b, 'string', where); assert.ok(b.trim().length > 0, where + ' 빈 번역'); assert.ok(!HAN.test(b), where + ' 한글이 남음: ' + b);
      texts++; return;
    }
    // 축 이름(short)은 영어판에서 줄바꿈 위치를 따로 잡는다
    if (/^SECS\[\d\]\.short$/.test(where)) { assert.equal(typeof b, 'string'); assert.ok(!HAN.test(b)); return; }
    assert.deepEqual(b, a, where);
  })({QS: ko.QS, SECS: ko.SECS, TYPES: ko.TYPES, SEC_ITEM_DIR: ko.SEC_ITEM_DIR}, {QS: en.QS, SECS: en.SECS, TYPES: en.TYPES, SEC_ITEM_DIR: en.SEC_ITEM_DIR}, '');
  assert.ok(texts > 400, '번역된 글 ' + texts + '개');   // 문항 144개 + 선택형 보기 180개 + 영역·유형 설명
});

test('레이더 축 이름은 영역 이름과 같은 말이다', () => {
  const en = tables('en/skopos_premium_quiz.html');
  for (const s of en.SECS) assert.equal(String(s.short).replace('|', ' ').replace('- ', '-'), s.label, s.key);
});

test('언어 전환 링크가 두 화면에 짝으로 있다', () => {
  for (const p of PAGES) {
    const ko = read(p.ko), en = read(p.en);
    assert.match(en, /<html lang="en">/, p.en);
    assert.ok(ko.includes('<a class="nav-lang" href="' + p.enUrl + '" hreflang="en"'), p.ko + ' 머리띠의 EN 링크');
    assert.ok(en.includes('<a class="nav-lang" href="' + p.koUrl + '" hreflang="ko"'), p.en + ' 머리띠의 한국어 링크');
    // 좁은 화면에서는 머리띠 링크를 숨기므로 아래쪽에도 링크가 있어야 한다
    assert.ok(new RegExp('<a href="' + p.enUrl.replace(/\//g, '\\/') + '" hreflang="en" lang="en">English</a>').test(ko), p.ko + ' 아래쪽 English 링크');
    assert.ok(new RegExp('<a href="' + p.koUrl.replace(/\//g, '\\/') + '" hreflang="ko" lang="ko">한국어</a>').test(en), p.en + ' 아래쪽 한국어 링크');
    assert.match(ko, /@media\(max-width:520px\)\{\.nav-lang\{display:none\}\}/, p.ko);
  }
  for (const p of PAGES.filter(x => x.ko !== 'payment.html')) {   // 결제 화면은 검색 제외(noindex)라 대체 주소 표시가 없다
    for (const f of [p.ko, p.en]) {
      const h = read(f);
      assert.ok(h.includes('<link rel="alternate" hreflang="ko" href="https://skopos.kr' + p.koUrl + '">'), f + ' hreflang ko');
      assert.ok(h.includes('<link rel="alternate" hreflang="en" href="https://skopos.kr' + p.enUrl + '">'), f + ' hreflang en');
    }
    assert.ok(read(p.en).includes('<link rel="canonical" href="https://skopos.kr' + p.enUrl + '">'), p.en + ' canonical');
  }
});

test('좁은 화면 언어 안내: 브라우저 언어가 화면 언어와 다를 때만 보이게 한 쌍으로 있다', () => {
  for (const p of PAGES) {
    const ko = read(p.ko), en = read(p.en);
    assert.ok(ko.includes("<script>try{if(!/^ko\\b/i.test(navigator.language||''))document.documentElement.classList.add('lang-other');}catch(e){}</script>"), p.ko + ' 머리의 언어 확인');
    assert.ok(en.includes("<script>try{if(/^ko\\b/i.test(navigator.language||''))document.documentElement.classList.add('lang-other');}catch(e){}</script>"), p.en + ' 머리의 언어 확인');
    assert.ok(ko.includes('<p class="lang-hint"><a href="' + p.enUrl + '" hreflang="en" lang="en">View this page in English →</a></p>'), p.ko + ' 영어판 안내');
    assert.ok(en.includes('<p class="lang-hint"><a href="' + p.koUrl + '" hreflang="ko" lang="ko">한국어로 보기 →</a></p>'), p.en + ' 한국어판 안내');
    for (const h of [ko, en]) {
      assert.match(h, /\.lang-hint\{display:none;/);   // 기본은 숨김
      assert.match(h, /@media\(max-width:520px\)\{html\.lang-other \.lang-hint\{display:block\}\}/);
    }
  }
});

test('영어 화면의 링크는 영어 화면으로 이어진다', () => {
  const KO_ONLY = new Set(PAGES.flatMap(p => [p.koUrl, p.koUrl + '.html', '/' + p.ko]));
  for (const p of PAGES) {
    const en = read(p.en);
    for (const m of en.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>/g)) {
      const href = m[1].split('#')[0].split('?')[0];
      if (!KO_ONLY.has(href)) continue;
      assert.ok(/hreflang="ko"/.test(m[0]), p.en + ': 한국어 화면으로 가는 링크 ' + m[0].slice(0, 120));
    }
    // 스크립트가 옮겨 가는 주소도 영어 화면이어야 한다
    for (const m of en.matchAll(/location\.href\s*=\s*'([^']+)'/g)) {
      const href = m[1].split('#')[0].split('?')[0];
      assert.ok(!KO_ONLY.has(href), p.en + ': 한국어 화면으로 옮겨 감 ' + m[0]);
      assert.ok(href.startsWith('/') || /^https?:/.test(href), p.en + ': /en/ 아래에서는 상대 주소를 쓰지 않는다 ' + m[0]);
    }
  }
});

test('결제 화면: 로그인 뒤 돌아올 주소가 영어 결제 화면이다', () => {
  const en = read('en/payment.html');
  assert.match(en, /return '\/en\/payment'\+\(s\?'\?'\+s:''\);/);
  assert.equal((en.match(/redirectTo:window\.location\.origin\+payReturnPath\(\)/g) || []).length, 2, '카카오·구글 로그인');
  assert.ok(!en.includes("origin+'/'+payReturnPath()"), '//en/payment 가 되지 않게');
  assert.ok(en.includes('a.href=u.pathname+u.search;'), '회원가입·비밀번호 찾기 링크');
  assert.ok(!/redirect=payment\.html/.test(en));
  assert.match(en, /window\.location\.href='\/en\/skopos_premium_quiz\?paid=1'/);
});

test('결제 화면: 서버가 보내는 한국어 안내를 모두 영어로 바꿔 보여 준다', () => {
  const en = read('en/payment.html');
  const src = (en.match(/function enMsg\(m,fb\)\{[\s\S]*?\n\}\n/) || [])[0];
  assert.ok(src, 'enMsg 함수');
  const enMsg = new Function(src + ';return enMsg;')();
  assert.equal(enMsg('', 'FB'), 'FB');
  assert.equal(enMsg('Method Not Allowed', 'FB'), 'Method Not Allowed');
  assert.equal(enMsg('처음 보는 안내', 'FB'), 'FB (처음 보는 안내)');   // 모르는 안내는 영어 기본 문장 뒤에 원문
  let n = 0;
  for (const fn of ['verify-payment', 'validate-coupon', 'redeem-free-coupon', 'couple']) {
    const code = read('supabase/functions/' + fn + '/index.ts');
    const found = [];
    for (const re of [/message:\s*'([^']*)'/g, /cancelNotice\(\w+,\s*'([^']*)'/g, /^\s*[?:]\s*'([^']*)'/gm]) for (const m of code.matchAll(re)) if (HAN.test(m[1])) found.push(m[1]);
    assert.ok(found.length > 0, fn);
    for (const msg of found) { n++; const out = enMsg(msg, 'FB'); assert.ok(!HAN.test(out), fn + ': 영어 짝이 없는 안내 "' + msg + '" → i18n/en/patches.cjs 의 EN_MSG 에 추가'); }
  }
  assert.ok(n >= 40, '확인한 안내 ' + n + '개');
  // 결제가 끝났는지 가르는 판단은 원문(한국어) 그대로 본다
  assert.ok(en.includes('paymentSettled(res.status,result.message)'));
});

test('방 이름으로 아이콘을 찾는 표가 번역과 맞는다', () => {
  const dict = JSON.parse(read('i18n/en/dict.json'));
  const names = ['거실', '침실', '주방', '서재'].map(k => dict[k]);
  assert.deepEqual(names, ['Living room', 'Bedroom', 'Kitchen', 'Study']);
  const en = read('en/skopos_premium_quiz.html');
  assert.ok(en.includes("const icons={'Living room':'🛋️','Bedroom':'🛏️','Kitchen':'🍳','Study':'💻'};"));
  assert.ok(en.includes("const roomIcons = {'Living room':'🛋️','Bedroom':'🛏️','Kitchen':'🍳','Study':'💻'};"));
});

test('영어판 문구 규칙: 줄표 없음, 가격은 정가 그대로, 저작권 등록(특허 아님)', () => {
  const dict = JSON.parse(read('i18n/en/dict.json'));
  for (const [k, v] of Object.entries(dict)) {
    assert.ok(!/[\u2014\u2013]/.test(v), '줄표: ' + v.slice(0, 60));
    assert.ok(!/\bpatent/i.test(v), '특허 표현: ' + v.slice(0, 60));
    assert.ok(!/\bfree (quiz|test)\b/i.test(v) || /for free/.test(v), '무료 검사 표현: ' + v.slice(0, 60));
  }
  const pay = read('en/payment.html'), home = read('en/index.html');
  assert.match(pay, /₩29,900/); assert.match(home, /₩29,900/); assert.match(home, /₩49,900/); assert.match(home, /₩59,900/);
  assert.match(pay, /const BASE_AMOUNT\s*=|BASE_AMOUNT/);
  assert.match(home, /Korea Copyright Commission/);
});

test('영어판 주소가 사이트맵에 있고, 만드는 도구와 사전은 웹에서 열리지 않는다', () => {
  const map = read('sitemap.xml');
  for (const u of ['https://skopos.kr/en/', 'https://skopos.kr/en/skopos_sample_result', 'https://skopos.kr/en/skopos_premium_quiz']) assert.ok(map.includes('<loc>' + u + '</loc>'), u);
  assert.ok(!map.includes('/en/payment'), '결제 화면은 검색 제외');
  const red = read('_redirects');
  assert.match(red, /^\/tools\/\*\s+\/\s+301$/m);
  assert.match(red, /^\/i18n\/\*\s+\/\s+301$/m);
  assert.match(read('en/payment.html'), /<meta name="robots" content="noindex">/);
});
