// 처음 온 사람이 가격과 구성을 보기 전에 로그인 창에 막히지 않게 하는 약속 (2027-01-01)
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
test('검사 화면: 결제 직후가 아니면 로그인 창을 먼저 띄우지 않는다(한국어, 영어)', () => {
  for (const f of ['skopos_premium_quiz.html', 'en/skopos_premium_quiz.html']) { const s = read(f); assert.match(s, /passive: p\.get\('paid'\) !== '1',\s+subtitle:[^\n]+\n\s+onReady: afterLogin/, f); assert.match(s, /async function initPayment\(\)\{[\s\S]{0,200}if\(!_authed\)\{\s+if\(window\.SkoposAuth\) SkoposAuth\.showGate\(/, f + ': 시작을 누르면 로그인을 묻는다'); }
});
test('카톡 문의 단추: 결제 화면의 좁은 폭에서는 작은 단추', () => { const s = read('skopos-track.js'); assert.ok(s.includes("path==='/payment' ? ' mini' : ''") && s.includes('.skk-fab.mini{')); assert.ok(s.includes("a.setAttribute('aria-label','카카오톡으로 문의하기')")); });
test('추첨 화면: 첫 장면에 응모 칸으로 가는 단추가 있고, 응모한 뒤에는 감춘다', () => { const s = read('event/index.html'); assert.ok(s.indexOf('class="ev-go"') < s.indexOf('class="ev-facts"')); assert.ok(s.includes('href="#entry-form"') && s.includes('id="entry-form"')); assert.ok(s.includes("if(go) go.hidden=true")); });
