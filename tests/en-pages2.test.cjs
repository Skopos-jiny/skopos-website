// 영어판 2차 화면 점검: 로그인, 마이페이지, 약관, 개인정보처리방침, 커플, 공간 가이드 6쪽, 없는 주소 화면
// 이 화면들도 tools/build-en.cjs 가 한국어 원본 + 번역 사전 + 영어판 전용 설정으로 만든다 (/en/ 아래 파일은 손으로 고치지 않는다).
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const HAN = /[\u3131-\u318E\uAC00-\uD7A3]/;
const SITE = 'https://skopos.kr';
const SLUGS = ['find-interior-taste', 'home-not-restful', 'interior-consultation-prep', 'moving-furniture-order', 'newlywed-home-different-tastes'];
const GUIDES = [{ko: 'guide/index.html', en: 'en/guide/index.html', koUrl: '/guide/', enUrl: '/en/guide/'}, ...SLUGS.map(s => ({ko: 'guide/' + s + '.html', en: 'en/guide/' + s + '.html', koUrl: '/guide/' + s, enUrl: '/en/guide/' + s}))];
const PAGES = [
  {ko: 'login.html', en: 'en/login.html', koUrl: '/login', enUrl: '/en/login'},
  {ko: 'mypage.html', en: 'en/mypage.html', koUrl: '/mypage', enUrl: '/en/mypage'},
  {ko: 'terms.html', en: 'en/terms.html', koUrl: '/terms', enUrl: '/en/terms'},
  {ko: 'privacy.html', en: 'en/privacy.html', koUrl: '/privacy', enUrl: '/en/privacy'},
  {ko: 'couple.html', en: 'en/couple.html', koUrl: '/couple', enUrl: '/en/couple'},
  {ko: '404.html', en: 'en/404.html', koUrl: '/', enUrl: '/en/'},   // 없는 주소 화면의 언어 링크는 홈으로 간다
  ...GUIDES,
];
// 영어판이 있는 한국어 화면 주소 (영어 화면에서 이리로 가는 링크는 언어 전환 링크뿐이어야 한다)
const HAS_EN = new Set(['/', '/index.html', '/index', '/payment', '/payment.html', '/skopos_premium_quiz', '/skopos_premium_quiz.html', '/skopos_sample_result', '/skopos_sample_result.html',
  '/login', '/login.html', '/mypage', '/mypage.html', '/terms', '/terms.html', '/privacy', '/privacy.html', '/couple', '/couple.html', '/guide/', ...SLUGS.map(s => '/guide/' + s), '/interior-beta', '/interior-beta.html', '/interior-pay', '/interior-pay.html']);
const enHtml = () => fs.readdirSync(path.join(ROOT, 'en')).filter(f => f.endsWith('.html')).map(f => 'en/' + f).concat(fs.readdirSync(path.join(ROOT, 'en/guide')).filter(f => f.endsWith('.html')).map(f => 'en/guide/' + f));

test('2차 화면: 영어 화면은 lang="en" 이고, 한국어·영어 화면에 서로 가는 링크가 짝으로 있다', () => {
  for (const p of PAGES) {
    const ko = read(p.ko), en = read(p.en);
    assert.match(en, /<html lang="en">/, p.en);
    assert.match(ko, /<html lang="ko">/, p.ko);
    assert.ok(new RegExp('<a href="' + p.enUrl + '" hreflang="en" lang="en"[^>]*>English</a>').test(ko), p.ko + ' 의 English 링크');
    assert.ok(new RegExp('<a href="' + p.koUrl + '" hreflang="ko" lang="ko"[^>]*>한국어</a>').test(en), p.en + ' 의 한국어 링크');
    assert.ok(!ko.includes('/* English version'), p.ko + ': 영어판 전용 모양 손질은 영어 화면에만');
  }
});

test('영어 화면의 링크와 옮겨 가는 주소는 영어 화면으로 이어진다 (모든 영어 화면)', () => {
  for (const f of enHtml()) {
    const en = read(f);
    for (const m of en.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>/g)) {
      const href = m[1].split('#')[0].split('?')[0];
      if (HAS_EN.has(href)) assert.ok(/hreflang="ko"/.test(m[0]), f + ': 한국어 화면으로 가는 링크 ' + m[0].slice(0, 120));
      if (!/^(https?:|mailto:|tel:|#|\/|\$\{)/.test(m[1])) assert.fail(f + ': /en/ 아래에서는 상대 주소를 쓰지 않는다 ' + m[0].slice(0, 120));
    }
    for (const m of en.matchAll(/location\.href\s*=\s*'([^']+)'/g)) {
      const href = m[1].split('#')[0].split('?')[0];
      assert.ok(!HAS_EN.has(href), f + ': 한국어 화면으로 옮겨 감 ' + m[0]);
      assert.ok(href.startsWith('/') || /^https?:/.test(href), f + ': 상대 주소로 옮겨 감 ' + m[0]);
    }
    assert.ok(!/redirect=(?:mypage|couple|payment|index)\.html/.test(en), f + ': 로그인 뒤 한국어 화면으로 돌아감');
  }
});

test('로그인: 영어 화면은 로그인 뒤 영어 화면으로 가고, 네이버에 등록한 돌아올 주소는 그대로 쓴다', () => {
  const en = read('en/login.html'), ko = read('login.html');
  assert.ok(en.includes("return sameOriginPath(raw) || '/en/mypage';"), '기본으로 돌아갈 곳');
  assert.ok(en.includes("if(/^\\/(en\\/)?login(\\.html)?$/i.test(u.pathname)) return '';"), '로그인 화면 자신으로 돌려보내지 않는다');
  assert.ok(en.includes("redirect_uri:  window.location.origin + '/naver-callback.html',"), '네이버 돌아올 주소는 한 곳');
  assert.ok(en.includes("redirectTo: window.location.origin + '/en/login',"), '비밀번호 재설정 메일의 돌아올 주소');
  assert.match(en, /html\[lang="en"\] \.btn-google\{order:-2\}/, 'Google 로그인을 맨 위에');
  assert.ok(en.includes('<a href="/en/#terms" target="_blank">') && en.includes('<a href="/en/#privacy" target="_blank">'), '약관 링크');
  for (const h of [ko, en]) { assert.ok(h.includes('function swapLang(p){'), '언어 전환 링크가 돌아갈 주소를 가져간다'); assert.ok(h.includes("id=\"langAlt\"")); }
  assert.match(en, /<meta name="robots" content="noindex">/);
  // 네이버에서 돌아오는 화면은 하나다. 영어 화면에서 시작한 로그인이면 안내를 영어로 보여 준다
  const cb = read('naver-callback.html');
  assert.ok(!fs.existsSync(path.join(ROOT, 'en/naver-callback.html')), '영어 사본을 따로 두지 않는다');
  assert.ok(cb.includes("sessionStorage.getItem('naver_redirect')") && cb.includes("login: '/en/login',") && cb.includes("login: 'login.html',"));
  assert.ok(cb.includes("redirect_uri: window.location.origin + '/naver-callback.html'"));
});

test('마이페이지: 저장된 한국어 값은 비교에만 쓰고 영어로 보여 준다. 회원 탈퇴는 서버가 받는 확인 문구를 보낸다', () => {
  const en = read('en/mypage.html');
  assert.ok(en.includes("r.quiz_type.includes('정밀')"), '검사 종류 비교는 저장된 값 그대로');
  assert.ok(en.includes("${isPrem?'SDTI Full Test':'SDTI Basic Test'} · ${date}"));
  assert.ok(en.includes("if(/커플/.test(n)) return 'Couple Test'") && en.includes("if(!n || /정밀/.test(n)) return 'SDTI Full Test';"), '주문 이름');
  assert.equal((en.match(/toLocaleDateString\('en-CA'\)/g) || []).length, 6);
  assert.ok(!en.includes("'ko-KR'"));
  assert.ok(en.includes("go.disabled = input.value.trim().toUpperCase() !== 'DELETE';"));
  assert.ok(en.includes("confirm: input.value.trim().toUpperCase() === 'DELETE' ? '\\uD0C8\\uD1F4\\uD569\\uB2C8\\uB2E4' : input.value.trim(),"), '서버에는 약속된 확인 문구를 보낸다');
  assert.equal('\uD0C8\uD1F4\uD569\uB2C8\uB2E4', (read('supabase/functions/delete-account/index.ts').match(/const CONFIRM_PHRASE = '([^']+)'/) || [])[1], '서버의 확인 문구와 같아야 한다');
  assert.ok(en.includes("window.location.href = '/en/login?redirect=/en/mypage';"));
  // 결과 카드: 좁은 화면에서 설명 칸이 눌리지 않게 (한국어 원본에서 고친 것)
  const ko = read('mypage.html');
  assert.match(ko, /\.result-card\{[^}]*flex-wrap:wrap/);
  assert.match(ko, /\.result-info\{flex:1 1 150px;min-width:0\}/);
});

test('마이페이지·커플: 서버가 보내는 한국어 안내를 영어로 바꿔 보여 준다', () => {
  for (const f of ['en/mypage.html', 'en/couple.html']) {
    const en = read(f);
    const src = (en.match(/function enMsg\(m,fb\)\{[\s\S]*?\n\}\n/) || [])[0];
    assert.ok(src, f + ' enMsg 함수');
    const enMsg = new Function(src + ';return enMsg;')();
    for (const fn of ['delete-account', 'couple']) {
      const code = read('supabase/functions/' + fn + '/index.ts');
      const found = [...code.matchAll(/message:\s*[`']([^`']*)[`']/g)].map(m => m[1]).filter(x => HAN.test(x));
      assert.ok(found.length > 0, fn);
      for (const msg of found) assert.ok(!HAN.test(enMsg(msg.replace(/\$\{[^}]*\}/g, 'X'), 'FB')), f + ' ' + fn + ': 영어 짝이 없는 안내 "' + msg + '"');
    }
  }
  assert.ok(read('en/mypage.html').includes("enMsg(r.data&&r.data.message,'Please try again in a moment.')") || /enMsg\(r\.data&&r\.data\.message,'[^']+'\)/.test(read('en/mypage.html')));
  assert.ok(/joinMsg = enMsg\(j\.message, '[^']+'\);/.test(read('en/couple.html')));
});

test('커플: 영어 결과지는 날짜를 2026-12-23 꼴로 쓰고, 인쇄용 쪽은 글자를 줄여 한 쪽에 맞춘다', () => {
  const en = read('en/couple.html');
  assert.ok(en.includes("function today(){ return new Date().toLocaleDateString('en-CA'); }"));
  assert.ok(en.includes("['mid','Medium']"), '점수 수준 "보통"');
  assert.match(en, /html\[lang="en"\] #printArea \.kv\{[^}]*font-size:8\.1pt/);
  assert.match(en, /html\[lang="en"\] #printArea \.ft\{font-size:6\.3pt/);
  assert.ok(en.includes("function inviteUrl(code){ return location.origin + '/en/couple?invite=' + encodeURIComponent(code); }"), '초대 링크는 영어 화면으로');
  // 채점에 쓰는 표(영역 키, 유형 키, 공간별 영역)는 한국어판과 같다
  const keys = h => [...h.matchAll(/\{key:'([a-z]+)',\s*label:/g)].map(m => m[1]).join();
  assert.equal(keys(en), keys(read('couple.html')));
  const rooms = h => [...h.matchAll(/d:\[([^\]]+)\]\}/g)].map(m => m[1]).join('|');
  assert.equal(rooms(en), rooms(read('couple.html')));
});

test('공간 가이드: 영어판의 대표 주소, 대체 주소, 공유 이미지, 구조화 데이터가 영어 주소를 가리킨다', () => {
  for (const g of GUIDES) {
    const en = read(g.en), ko = read(g.ko);
    const meta = (h, re) => (h.match(re) || [])[1];
    assert.equal(meta(en, /<link rel="canonical" href="([^"]+)">/), SITE + g.enUrl, g.en);
    assert.equal(meta(en, /<meta property="og:url" content="([^"]+)">/), SITE + g.enUrl, g.en);
    for (const h of [en, ko]) {
      assert.ok(h.includes('<link rel="alternate" hreflang="ko" href="' + SITE + g.koUrl + '">'), 'hreflang ko');
      assert.ok(h.includes('<link rel="alternate" hreflang="en" href="' + SITE + g.enUrl + '">'), 'hreflang en');
      assert.ok(h.includes('<link rel="alternate" hreflang="x-default" href="' + SITE + g.koUrl + '">'), 'hreflang x-default');
    }
    const title = meta(en, /<title>([^<]+)<\/title>/), desc = meta(en, /<meta name="description" content="([^"]+)">/);
    assert.ok(title.length >= 15 && title.length <= 75, g.en + ' 제목 ' + title.length + '자');
    assert.ok(desc.length >= 60 && desc.length <= 220, g.en + ' 설명 ' + desc.length + '자');
    assert.equal(meta(en, /<meta property="og:title" content="([^"]+)">/), title, g.en);
    assert.equal(meta(en, /<meta property="og:locale" content="([^"]+)">/), 'en_US', g.en);
    const img = meta(en, /<meta property="og:image" content="([^"]+)">/);
    assert.ok(img.startsWith(SITE + '/en/guide/og/'), g.en + ' 공유 이미지 ' + img);
    const buf = fs.readFileSync(path.join(ROOT, img.slice(SITE.length)));
    assert.equal(buf.readUInt16BE(0), 0xFFD8, 'JPEG'); assert.ok(buf.length < 200 * 1024, '공유 이미지 크기');
    const lds = [...en.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
    assert.ok(lds.length >= 2, g.en);
    const urls = JSON.stringify(lds).match(/https:\/\/skopos\.kr[^"]*/g) || [];
    for (const u of urls) assert.ok(/\/en\/|logo\.png$/.test(u) || u === SITE + '/', g.en + ' 구조화 데이터에 한국어 주소 ' + u);
    assert.ok(!HAN.test(JSON.stringify(lds)), g.en + ' 구조화 데이터에 한글');
    const h1 = [...en.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map(m => m[1].replace(/<[^>]+>/g, '').trim());
    assert.equal(h1.length, 1, g.en);
    const art = lds.find(x => x['@type'] === 'Article');
    if (art) { assert.equal(art.headline, h1[0], g.en); assert.equal(art.inLanguage, 'en'); assert.equal(art.mainEntityOfPage['@id'], SITE + g.enUrl); }
    assert.ok(!en.includes('rss.xml'), g.en + ': 새 글 알림(RSS)은 한국어 글만');
    assert.ok(!/[\u2014\u2013]/.test(en), g.en + ' 줄표');
    assert.match(en, /<script src="\/en\/skopos-track\.js" defer><\/script>/, g.en);
    // 언어 안내: 브라우저 언어가 화면 언어와 다를 때만 보인다
    assert.ok(ko.includes('<p class="lang-hint"><a href="' + g.enUrl + '" hreflang="en" lang="en">View this page in English →</a></p>'), g.ko);
    assert.ok(en.includes('<p class="lang-hint"><a href="' + g.koUrl + '" hreflang="ko" lang="ko">한국어로 보기 →</a></p>'), g.en);
    assert.ok(ko.includes("if(!/^ko\\b/i.test(navigator.language||''))document.documentElement.classList.add('lang-other');"), g.ko);
    assert.ok(en.includes("if(/^ko\\b/i.test(navigator.language||''))document.documentElement.classList.add('lang-other');"), g.en);
  }
  const css = read('guide/guide.css');
  assert.match(css, /\.lang-hint\{display:none;/); assert.match(css, /html\.lang-other \.lang-hint\{display:block\}/);
  // 영어 글에서도 연구 안내 문장과 진단이 아니라는 안내가 빠지지 않는다
  for (const s of SLUGS) { const en = read('en/guide/' + s + '.html'); assert.ok(en.includes('it is not research validating the SDTI test itself'), s); assert.ok(en.includes('not a medical or psychological diagnosis'), s); }
});

test('약관·개인정보처리방침: 영어 번역은 편의를 위한 것이고 한국어판이 기준이라고 적는다', () => {
  for (const [f, ko] of [['en/terms.html', '/terms'], ['en/privacy.html', '/privacy']]) {
    const en = read(f);
    assert.ok(en.includes('This English translation is provided for convenience. If it differs from the Korean version, the <a href="' + ko + '" hreflang="ko" lang="ko">Korean version</a> applies.'), f);
    assert.ok(en.includes('₩29,900') || f.includes('privacy'));
  }
});

test('영어 화면 주소가 사이트맵에 있고, 영어 화면의 떠 있는 문의 버튼 주소가 맞다', () => {
  const map = read('sitemap.xml');
  for (const u of ['/en/guide/', ...SLUGS.map(s => '/en/guide/' + s), '/en/terms', '/en/privacy']) assert.ok(map.includes('<loc>' + SITE + u + '</loc>'), u);
  for (const u of ['/en/login', '/en/mypage', '/en/couple', '/en/404']) assert.ok(!map.includes(SITE + u + '<'), u + ' 는 검색 제외');
  for (const f of ['en/login.html', 'en/mypage.html', 'en/couple.html', 'en/404.html']) assert.match(read(f), /<meta name="robots" content="noindex">/, f);
  assert.ok(read('en/skopos-track.js').includes('if(/^\\/en(\\/(index|mypage|payment|couple|skopos_sample_result))?$/.test(path)){'));
});
