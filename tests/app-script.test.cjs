// 앱 전용 스크립트(app/skopos-app.js)가 지켜야 할 것을 확인한다.
// 화면 동작 자체는 앱 프로젝트 쪽의 브라우저 시험에서 본다. 여기서는 사이트를 고칠 때 앱이 조용히 깨지는 일을 막는다.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.join(__dirname,'..');
const read = (f) => fs.readFileSync(path.join(ROOT,f),'utf8');
const APP = read('app/skopos-app.js');

test('문법이 맞고 판 번호가 있다', () => {
  assert.doesNotThrow(() => new vm.Script(APP));
  const m = APP.match(/var VERSION = (\d+);/);
  assert.ok(m && Number(m[1]) >= 1, 'VERSION 은 1 이상의 정수');
});

test('앱이 아닌 곳에서는 아무 일도 하지 않는다', () => {
  const win = {};
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(APP, ctx);
  assert.deepEqual(Object.keys(win), ['window'], '일반 브라우저에서 열려도 전역에 아무것도 남기지 않는다');
});

test('사이트의 어떤 화면도 이 파일을 불러오지 않는다', () => {
  const skip = new Set(['node_modules','.git','tests','app','mobile']);
  const hits = [];
  (function walk(dir){
    for (const name of fs.readdirSync(dir)) {
      if (skip.has(name)) continue;
      const full = path.join(dir,name); const st = fs.statSync(full);
      if (st.isDirectory()) { walk(full); continue; }
      if (!/\.(html|js|css|json|txt|xml)$/.test(name) || /^README\.txt$/.test(name)) continue;
      if (fs.readFileSync(full,'utf8').includes('skopos-app.js')) hits.push(path.relative(ROOT,full));
    }
  })(ROOT);
  assert.deepEqual(hits, [], '앱만 이 파일을 쓴다(웹 방문자에게는 영향이 없어야 한다)');
  assert.ok(!/^\/app\//m.test(read('_redirects')), '/app/ 경로는 막혀 있지 않다');
});

test('앱 안에서 웹 결제로 이끄는 말을 쓰지 않는다', () => {
  // 사용자에게 보이는 글은 모두 t('한국어', 'English') 모양이다
  const pairs = [...APP.matchAll(/\bt\('((?:[^'\\]|\\.)*)',\s*'((?:[^'\\]|\\.)*)'\)/g)].map(m => [m[1], m[2]]);
  assert.ok(pairs.length >= 25, '문구 ' + pairs.length + '개');
  const banKo = /skopos\.kr|웹에서|웹으로|홈페이지|브라우저|사이트에서|카드|할인|쿠폰 코드를/;
  const banEn = /skopos\.kr|\bweb\b|website|browser|\bcard\b|discount|coupon/i;
  for (const [ko, en] of pairs) {
    assert.ok(!banKo.test(ko), '한국어 문구: ' + ko);
    assert.ok(!banEn.test(en), '영어 문구: ' + en);
    assert.ok(!/[\u2013\u2014]/.test(ko + en), '줄표를 쓰지 않는다: ' + ko);
  }
  assert.ok(!/[\u2013\u2014]/.test(APP), '파일 전체에 줄표가 없다');
});

test('앱 스크립트가 기대는 화면 요소와 함수가 사이트에 그대로 있다', () => {
  const need = (file, list) => { const s = read(file); for (const x of list) assert.ok(s.includes(x), file + ' 에 ' + x + ' 가 있어야 한다(바꿨다면 app/skopos-app.js 도 함께 고친다)'); };
  for (const f of ['payment.html','en/payment.html']) {
    need(f, ['id="payBtn"','onclick="requestPay()"','id="couponBox"','id="discountRow"','id="payNotice"','id="payAlert"','id="payHold"','class="badge-row"','id="panelPay"','id="panelLogin"',
      'id="btnGoogle"','id="googleInapp"','function requestPay(','function updatePriceView(','function showAlert(','function hideAlert(','function setStep(','function showPanel(',
      'let currentPlan','let currentUser','async function authHeaders(']);
    assert.match(read(f), /const sb\s*=\s*createClient\(/, f + ' 의 클라이언트 이름은 sb');
  }
  assert.match(read('payment.html'), /window\.location\.href='couple\.html\?new=1'/);
  assert.match(read('payment.html'), /window\.location\.href='skopos_premium_quiz\.html\?paid=1'/);
  assert.match(read('en/payment.html'), /window\.location\.href='\/en\/couple\?new=1'/);
  assert.match(read('en/payment.html'), /window\.location\.href='\/en\/skopos_premium_quiz\?paid=1'/);
  for (const f of ['login.html','en/login.html']) need(f, ['id="btnGoogle"','id="googleInapp"']);
  for (const f of ['skopos-auth.js','en/skopos-auth.js']) need(f, ['id="skGoogle"','id="skGoogleInapp"']);
  for (const f of ['interior-pay.html','en/interior-pay.html']) need(f, ['id="buyCard"']);
  for (const f of ['skopos_premium_quiz.html','en/skopos_premium_quiz.html']) {
    need(f, ['id="sq" class="screen"','id="pdfSheet"','function hidePdfSheet(','id="instaPreviewOverlay"','function closeInstaCard(','data-inapp-notice','pdf.save(filename)']);
  }
  // 사이트의 "다른 앱 안 브라우저" 판정에 우리 앱이 걸리면 PDF 저장이 다른 길로 빠진다
  const ua = 'Mozilla/5.0 (Linux; Android 14; SM-S911N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 SkoposApp/1.0';
  const m = read('skopos_premium_quiz.html').match(/function isInApp\(\)\{\s*return (\/.+\/i)\.test\(navigator\.userAgent \|\| ''\);/);
  assert.ok(m, '검사 화면의 isInApp 판정식을 찾을 수 있다');
  assert.equal(eval(m[1]).test(ua), false, '앱의 화면은 "다른 앱 안 브라우저"로 판정되지 않는다');
});

test('세션 저장 이름과 서버 주소가 사이트와 같다', () => {
  const ref = read('payment.html').match(/const SUPABASE_URL\s*=\s*'https:\/\/([a-z0-9]+)\.supabase\.co'/)[1];
  assert.ok(APP.includes("'sb-" + ref + "-auth-token'"), '로그인 정보 저장 이름');
  assert.ok(APP.includes("'https://" + ref + ".supabase.co/functions/v1/'"), '서버 함수 주소');
  assert.ok(fs.existsSync(path.join(ROOT,'supabase/functions/verify-iap/index.ts')), '결제 확인 함수 원본이 저장소에 있다');
  assert.equal(read('supabase/functions/verify-iap/adapter.ts'), read('supabase/functions/verify-payment/adapter.ts'), '허용 출처 규칙은 카드 결제 확인과 같다');
});

test('앱 틀(mobile/)의 설정이 사이트와 맞고, 웹에서는 열리지 않는다', () => {
  assert.match(read('_redirects'), /^\/mobile\/\*\s+\/\s+301$/m, 'mobile 폴더는 웹에서 막혀 있다');
  const cfg = JSON.parse(read('mobile/capacitor.config.json'));
  assert.equal(cfg.appId, 'kr.skopos.app');
  assert.equal(new URL(cfg.server.url).origin, 'https://skopos.kr');
  const ref = read('payment.html').match(/const SUPABASE_URL\s*=\s*'https:\/\/([a-z0-9]+)\.supabase\.co'/)[1];
  assert.ok(cfg.server.allowNavigation.includes(ref + '.supabase.co'), '로그인이 거쳐 가는 서버 주소가 앱 안에서 열린다');
  for (const host of ['*.kakao.com', 'nid.naver.com']) assert.ok(cfg.server.allowNavigation.includes(host), host);
  assert.ok(APP.includes("PACKAGE_NAME = '" + cfg.appId + "'"), '앱 스크립트의 패키지 이름');
  assert.ok(read('supabase/functions/verify-iap/index.ts').includes("DEFAULT_PACKAGE = '" + cfg.appId + "'"), '서버 함수의 패키지 이름');
  const loader = read('mobile/www/app/loader.js');
  for (const token of ['"__BUNDLED__"', "'__ORIGIN__'", "'__VERSION__'", "'__BUILD__'"]) assert.equal(loader.split(token).length - 1, 1, '로더의 자리 표시 ' + token + ' 는 코드에 한 번만');
  const main = read('mobile/android/app/src/main/java/kr/skopos/app/MainActivity.java');
  assert.ok(main.includes('"https://skopos.kr"') && main.includes('public/app/loader.js') && main.includes('public/app/skopos-app.js'));
  assert.ok(!/[\u2028\u2029]/.test(APP), '앱 안에 문자열로 넣을 때 문제가 되는 줄 구분 문자가 없다');
  const ignore = read('mobile/.gitignore');
  for (const line of ['*.jks', '*.keystore', 'keystore.properties', 'www/app/skopos-app.js']) assert.ok(ignore.includes(line), '.gitignore: ' + line);
  const tracked = fs.readdirSync(path.join(ROOT, 'mobile', 'www', 'app'));
  assert.ok(tracked.includes('loader.js'));
});

test('앱 안에서는 광고 성과 측정(메타 픽셀)을 켜지 않는다', () => {
  // 사이트의 방문 기록 도구는 fbq 가 이미 있으면 픽셀을 불러오지 않는다. 앱 스크립트가 그 자리를 먼저 채운다.
  assert.match(read('skopos-track.js'), /if \(CFG\.pixelId && !w\.fbq\)/, '방문 기록 도구의 픽셀 조건');
  assert.ok(APP.includes('W.fbq = noPixel'), '앱 스크립트가 fbq 자리를 채운다');
  const win = { __skoposAppDefine(v, fn) { win.__fn = fn; }, location: { pathname: '/' }, document: { readyState: 'complete', documentElement: null, head: null, addEventListener() {}, getElementById() { return null; } },
    navigator: {}, MutationObserver: function () { this.observe = () => {}; this.disconnect = () => {}; }, HTMLAnchorElement: function () {}, EventTarget: function () {}, sessionStorage: { getItem() { return '1'; }, setItem() {} }, setTimeout() {} };
  win.window = win; win.HTMLAnchorElement.prototype = {}; win.EventTarget.prototype = { dispatchEvent() {} };
  const ctx = vm.createContext(win);
  vm.runInContext(APP, ctx);
  win.__fn({ platform: 'android' });
  assert.equal(typeof win.fbq, 'function');
  assert.equal(win.fbq.skoposApp, true);
  assert.equal(win.fbq('track', 'PageView'), undefined);
});
