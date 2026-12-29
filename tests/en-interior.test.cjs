// 인테리어 검사 영어판 (2026-12-23): 안내 화면(/en/interior-beta), 이용권 결제(/en/interior-pay), 검사 엔진(/en/api/interior-beta)
// 엔진은 서버 함수 안의 문자열이고, 영어 엔진도 tools/build-en.cjs 가 한국어 원본 + 번역 사전 + 영어판 전용 손질(i18n/en/patches.cjs)로 만든다.
// 엔진에는 글자를 비교하는 곳(정규식, 선택지 값)이 있어서, 번역과 그 비교가 어긋나지 않는지를 여기서 확인한다.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const HAN = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/;
const dict = JSON.parse(read('i18n/en/dict.json'));
const P = x => JSON.parse(JSON.stringify(x));   // vm 안에서 만든 값은 원형이 달라서, 일반 값으로 옮겨 비교한다
const tr = k => { assert.ok(Object.prototype.hasOwnProperty.call(dict, k), '사전에 없는 문장: ' + k); return dict[k]; };

function load(file) {
  const src = read(file);
  const m = src.match(/^const content = (".*");$/m);
  assert.ok(m, file + ' 의 content');
  const content = JSON.parse(m[1]);
  const scripts = [...content.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(x => x[1]);
  const wrapper = src.slice(m.index + m[0].length);
  // 문항·채점 모델 (화면 없이 계산만 하는 부분)
  const box = {}; vm.createContext(box);
  vm.runInContext(scripts.find(s => s.includes('root.InteriorSurvey=api')), box);
  // 기초 정보 선택지 묶음
  const s3 = scripts.find(s => s.includes('const groups={'));
  const g0 = s3.indexOf('const groups={') + 'const groups='.length, g1 = s3.indexOf('\n };', g0) + 3;
  const groups = vm.runInNewContext('(' + s3.slice(g0, g1) + ')');
  return {src, content, scripts, wrapper, model: box.InteriorSurvey, groups: P(groups), all: scripts.join('\n')};
}
const KO = load('functions/api/interior-beta.js');
const EN = load('functions/en/api/interior-beta.js');
// 같은 자리의 정규식을 한국어·영어 엔진에서 꺼낸다 (앞뒤 글로 자리를 찾는다)
const reAfter = (E, before) => { const i = E.all.indexOf(before); assert.ok(i >= 0, '자리를 찾지 못함: ' + before); const m = /^\/((?:[^\/\\\n]|\\.)+)\/([a-z]*)/.exec(E.all.slice(i + before.length)); assert.ok(m, '정규식이 아님: ' + before); return new RegExp(m[1], m[2]); };

test('영어 엔진: 한글이 남지 않고, 구조(스타일·스크립트 수)가 한국어 엔진과 같으며, 스크립트가 모두 문법에 맞는다', () => {
  assert.ok(!HAN.test(EN.src), '영어 엔진 파일에 한글: ' + ((EN.src.match(/[\uAC00-\uD7AF][^\n]{0,30}/) || [''])[0]));
  assert.match(EN.content, /^<!doctype html>\n<html lang="en">/);
  assert.match(KO.content, /^<!doctype html>\n<html lang="ko">/);
  assert.equal(EN.scripts.length, KO.scripts.length);
  assert.equal(EN.scripts.length, 15);
  for (const [i, s] of EN.scripts.entries()) assert.doesNotThrow(() => new vm.Script(s), '스크립트 ' + i);
  // 영어판 전용 모양 손질은 영어 엔진에만 들어간다
  assert.ok(EN.content.includes('<style id="en-fit">') && !KO.content.includes('en-fit'));
  // 서버 함수 겉부분: 로그인 확인, 이용권 사용, 초대·상담 가이드 처리는 한국어 함수와 같은 코드다
  const strip = w => w.replace(/\/\/[^\n]*\n/g, '\n').replace(/export function officialHtml\(html\)\{[\s\S]*?\n\}/, '').replace(/const gh=content\.replace\([^;]+;/, '').replace(/\s+/g, ' ');
  assert.equal(strip(EN.wrapper), strip(KO.wrapper));
});

test('영어 엔진: 문항과 채점은 한국어 엔진과 같다 (글자만 다르다)', () => {
  const a = KO.model, b = EN.model;
  assert.equal(a.questions.length, 56); assert.equal(b.questions.length, 56);
  assert.deepEqual(P(b.dimensions.map(d => [d.id, d.icon])), P(a.dimensions.map(d => [d.id, d.icon])));
  assert.deepEqual(P(b.questions.map(q => [q.id, q.dimension, q.reverse, q.kind])), P(a.questions.map(q => [q.id, q.dimension, q.reverse, q.kind])));
  assert.deepEqual(P(b.context.map(c => c.id)), P(a.context.map(c => c.id)));
  assert.equal(b.rooms.length, a.rooms.length); assert.equal(b.consultation.length, a.consultation.length);
  for (const q of b.questions) assert.ok(q.text && !HAN.test(JSON.stringify(q)), q.id);
  let seed = 20261223; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const num = rows => P(rows.map(r => [r.id, r.score, r.current, r.gap, r.level && r.level.dots, r.band, !!r.varied, r.answered, r.total]));
  for (let t = 0; t < 300; t++) {
    const ans = {}; for (const q of a.questions) { const x = rnd(); ans[q.id] = {raw: x < 0.12 ? null : 1 + Math.floor(rnd() * 5)}; }
    assert.deepEqual(num(b.score(ans)), num(a.score(ans)));
    const cond = {budget: '', scope: '', schedule: '', priority: ''};
    assert.deepEqual(P(b.brief(ans, cond).top.map(r => r.id)), P(a.brief(ans, cond).top.map(r => r.id)));
  }
  // 단계 이름과 응답 눈금
  assert.deepEqual(P([1, 2, 3, 4, 5].map(n => b.scale[n])), ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree']);
  assert.deepEqual(P([90, 70, 50, 35, 10].map(p => b.level(p).name)), ['Very strong', 'Clear', 'Balanced', 'Mild', 'Low-key']);
  assert.deepEqual([90, 70, 50, 35, 10].map(p => b.level(p).dots), [90, 70, 50, 35, 10].map(p => a.level(p).dots));
});

test('영어 엔진: 선택지를 가르는 정규식이 번역된 선택지와 맞는다 (미정·모르겠음 처리, 상담 준비 상태)', () => {
  const pairs = [];
  for (const id of Object.keys(KO.groups)) {
    assert.equal(EN.groups[id].length, KO.groups[id].length, id);
    KO.groups[id].forEach(([title, opts, multi], gi) => {
      const [et, eo, em] = EN.groups[id][gi];
      assert.equal(et, tr(title)); assert.equal(!!em, !!multi); assert.equal(eo.length, opts.length);
      assert.equal(new Set(eo).size, eo.length, '같은 묶음 안에서 선택지 글이 겹침: ' + eo.join(' | '));
      opts.forEach((o, i) => { assert.equal(eo[i], tr(o)); pairs.push([o, eo[i]]); });
    });
  }
  assert.ok(pairs.length > 80, '선택지 ' + pairs.length + '개');
  // 여러 개 고르는 묶음에서 "미정" 같은 선택지는 다른 선택을 지운다
  const exKo = reAfter(KO, 'const exclusive=v=>'), exEn = reAfter(EN, 'const exclusive=v=>');
  for (const [k, e] of pairs) assert.equal(exEn.test(e), exKo.test(k), '단독 선택 판단이 다름: ' + k + ' / ' + e);
  assert.ok(pairs.filter(([k]) => exKo.test(k)).length >= 6);
  // 상담 준비 상태: 조건 글에 미정·모름·상담 후 같은 말이 있으면 "확인 필요"
  const stKo = reAfter(KO, "conditions[id]?.trim()?'미입력':"), stEn = reAfter(EN, "conditions[id]?.trim()?'Not entered':");
  for (const [k, e] of pairs) assert.equal(stEn.test(e), stKo.test(k), '확인 필요 판단이 다름: ' + k + ' / ' + e);
  const cond = t => ({budget: t, scope: t, schedule: t, priority: t});
  const st = t => P(EN.model.brief({}, cond(t)).checks.map(c => c.status));
  assert.deepEqual(st('Target construction budget: Still undecided'), Array(4).fill('Needs checking'));
  assert.deepEqual(st('Target construction budget: Under ₩30 million'), Array(4).fill('Entered · not yet confirmed in consultation'));
  assert.deepEqual(st(''), Array(4).fill('Not entered'));
});

test('영어 엔진: 결과지 제목으로 판단하는 곳(해석 TIP, 쪽 나눔, 숨김)이 번역된 제목과 맞는다', () => {
  // 결과지에 나오는 제목들 (한국어 → 영어). 이름이 붙는 제목은 영어에서 어순이 달라 따로 적는다
  const heads = ['한눈에 보는 요약', '📊 8개 영역 분석 · 강한 욕구 순', '🔍 TOP 3 핵심 욕구', '비용·색상·3D 선택 가이드', '나의 핵심 요구', '선택하기 전 세 가지 확인', '상담 전 생각 정리',
    '핵심 요구별 대안 비교', '공간별 변경·유지·확인 사항', '고객 설계 조건 · 원문', '상담 준비 상태', '신뢰를 주는 설명 순서', '고객과 함께 작성하는 상담·합의 기록', '집 전체 공사 범위', '내가 전달한 설계 조건',
    '📋 소통 순서와 영역별 점수', '🧭 고객 소통 성향 (응답 패턴 기반 추정)', '💬 영역별 소통 가이드 · 소통 순서대로', '✅ 공사 범위·조건 체크', '응답 근거와 추가 확인 질문', '설계 확정 전 확인', 'SDTI와 이 검사에 대하여', '목차']
    .map(k => [k, tr(k)]).concat([['지훈님의 공간욕구 분석', "Alex's space desire analysis"], ['고객님의 공간욕구 분석', 'Your space desire analysis'], ['지훈님 상담 준비 시트', 'Consultation prep sheet · Alex'], ['고객님 상담 준비 시트', 'Consultation prep sheet'],
      ['지훈님의 생활과 상담 포인트', "Alex's lifestyle and consultation points"], ['고객님의 생활과 상담 포인트', 'Lifestyle and consultation points']]);
  for (const [, e] of heads) assert.ok(!HAN.test(e), e);
  // 이름이 붙는 제목의 영어 글이 실제 엔진 코드에 있는지
  for (const s of ["' space desire analysis'", "'Consultation prep sheet'", "' and consultation points'", "'s lifestyle\":'Lifestyle')"]) assert.ok(EN.all.includes(s), s);
  const tips = E => { const i = E.all.indexOf('var TIPS=['); const body = E.all.slice(i, E.all.indexOf('];', i)); return [...body.matchAll(/\[\/((?:[^\/\\\n]|\\.)+)\/([a-z]*),\[/g)].map(m => new RegExp(m[1], m[2])); };
  const tk = tips(KO), te = tips(EN);
  assert.equal(tk.length, 8); assert.equal(te.length, 8);
  const first = (list, t) => list.findIndex(r => r.test(t));
  for (const [k, e] of heads) assert.equal(first(te, e), first(tk, k), '해석 TIP 이 붙는 자리가 다름: ' + k + ' / ' + e);
  assert.ok(heads.filter(([k]) => first(tk, k) >= 0).length >= 10);
  for (const before of ['var SKIP=', 'var SPLIT=', ".forEach(function(x){if(", "x.classList.contains('card')&&"]) {
    const rk = reAfter(KO, before), re = reAfter(EN, before);
    for (const [k, e] of heads) assert.equal(re.test(e), rk.test(k), before + ' 판단이 다름: ' + k + ' / ' + e);
    assert.ok(heads.some(([k]) => rk.test(k)), before);
  }
});

test('영어 엔진: 버튼 글·덧붙는 말을 글자로 찾는 곳이 번역과 맞는다', () => {
  assert.equal(EN.all.split('/^(' + tr('다음') + '|' + tr('검사 시작하기') + ')$/').length - 1, 2, '저장 결과를 되살릴 때 누르는 버튼');
  assert.ok(EN.all.includes("b.textContent.trim()==='" + tr('다음') + "'") && EN.all.includes("?'" + tr('검사 시작하기') + "':'" + tr('다음') + "'"));
  assert.ok(new RegExp(reAfter(EN, 'btns.forEach(function(b){if(').source).test(tr('이 단계 건너뛰기')));
  assert.equal(tr('(선택)'), '(optional)');
  assert.equal(EN.all.split('/\\s*\\(optional\\)\\s*$/').length - 1, 2);
  for (const k of Object.keys(dict)) if (/\(선택\)$/.test(k) && KO.content.includes(k)) assert.match(dict[k], /\(optional\)$/, k);
  // 생활 프로필을 끼워 넣을 자리를 제목의 낱말로 찾는다
  assert.ok(tr('2. 새집에서 원하는 공간 경험').includes(tr('새집')));
  assert.ok(EN.all.includes(".includes('" + tr('새집') + "')"));
  // 고객용 화면에서는 "고객과 확인"을 "상담에서 함께 확인"으로 바꿔 보여 준다
  const verify = KO.model ? [...KO.all.matchAll(/'([^']*고객과 확인[^']*)'/g)].map(m => m[1]).filter(s => s !== '고객과 확인') : [];
  assert.equal(verify.length, 3);
  for (const k of verify) assert.ok(tr(k).includes(tr('고객과 확인')), k);
  const want = [...KO.all.matchAll(/'([^']*고객이 원하는[^']*)'/g)].map(m => m[1]).filter(s => s !== '고객이 원하는' && /반영됐는지/.test(s));
  assert.equal(want.length, 1); assert.ok(tr(want[0]).includes(tr('고객이 원하는')));
  // 공간 상태 값은 화면 여러 곳에서 같은 글로 비교한다
  for (const k of ['변경', '유지', '상담 필요', '해당 없음', '미입력', '없음', '있음', '입양 계획', '원함', '원하지 않음', '평면 검토 완료', '색상·재료 조합', '공간 크기·배치', '배치와 색상 모두', '야간·교대']) assert.ok(EN.all.includes("'" + tr(k) + "'"), k);
  assert.equal(new Set(['변경', '유지', '상담 필요', '해당 없음'].map(tr)).size, 4);
  // 반려동물 종류의 "개"는 다른 화면의 개수 표현과 사전 글이 겹쳐서 엔진에서 따로 적는다
  assert.equal(EN.all.split("['Dog','Cat','Other']").length - 1, 2);
  assert.ok(!EN.all.includes("'left'"));
});

test('영어 엔진: 이름을 부르는 방식(님 없이 이름만, 없으면 Customer)과 날짜 표기', () => {
  assert.ok(EN.all.includes("const address=()=>input.value.trim()||'Customer';window.InteriorPerson={address,named:()=>!!input.value.trim()};"));
  assert.ok(KO.all.includes("const address=()=>input.value.trim()?input.value.trim()+'님':'고객님';window.InteriorPerson={address};"));
  assert.equal(EN.all.split("toLocaleDateString('en-CA')").length - 1, 3);
  assert.ok(!EN.all.includes('ko-KR'));
  assert.equal(KO.all.split("toLocaleDateString('ko-KR')").length - 1, 3);
});

test('영어 엔진: 베타 표기가 없고, 상담 가이드용 문구 바꾸기가 한 곳에만 적용된다', () => {
  assert.ok(!/BETA/.test(EN.content) && !/beta/i.test(EN.content.replace(/sx-beta/g, '')), '영어 엔진에 베타 표기');
  const body = EN.src.match(/export function officialHtml\(html\)\{[\s\S]*?\n\}/)[0].replace('export ', '');
  const officialHtml = new Function(body + ';return officialHtml;')();
  assert.equal(officialHtml(EN.content), EN.content);
  const m = EN.wrapper.match(/const gh=content\.replace\('([^']+)','([^']+)'\);/);
  assert.ok(m, '상담 가이드용 문구 바꾸기');
  assert.equal(EN.content.split(m[1]).length - 1, 1, '바꿀 글이 엔진에 한 번만 나와야 한다: ' + m[1]);
  assert.match(m[2], /shared by the customer · view only$/);
  const gh = EN.content.replace(m[1], m[2]);
  assert.ok(gh.includes("(readonly?'" + m[2] + "':"), '보기 전용 안내 자리에 들어간다');
  // 한국어 엔진의 같은 동작
  const mk = KO.wrapper.match(/const gh=content\.replace\('([^']+)','([^']+)'\);/);
  assert.equal(KO.content.split(mk[1]).length - 1, 1);
});

test('저장되는 응답에 언어가 적히고, 저장 결과·임시 저장은 검사한 언어의 화면에서만 연다', () => {
  assert.ok(EN.all.includes("var st={v:{},c:[],lang:'en'};"));
  assert.ok(KO.all.includes('var st={v:{},c:[]};') && !KO.all.includes("lang:'en'"));
  for (const f of ['interior-beta.js', 'en/interior-beta.js']) {
    const js = read(f);
    assert.ok(js.includes("const LANG=document.documentElement.lang==='en'?'en':'ko';"), f);
    assert.ok(js.includes("const langOf=st=>st&&st.lang==='en'?'en':'ko';"), f);
    assert.ok(js.includes("function goLang(l){location.replace((l==='en'?'/en':'')+location.pathname.replace(/^\\/en(?=\\/)/,'')+location.search);}"), f);
    assert.ok(js.includes('if(guideId&&result.state&&langOf(result.state)!==LANG){goLang(langOf(result.state));return;}'), f);
    assert.ok(js.includes('if(langOf(data.form_state)!==LANG){goLang(langOf(data.form_state));return;}'), f);
    assert.ok(js.includes("(d.lang||'ko')!==LANG"), f + ': 임시 저장을 꺼낼 때 언어 확인');
    assert.ok(js.includes('state:e.data.state,lang:LANG})'), f + ': 임시 저장에 언어 기록');
  }
  // goLang: 주소의 /en 만 붙이거나 떼고, 나머지(쿼리 포함)는 그대로
  const go = (l, pathname, search) => (l === 'en' ? '/en' : '') + pathname.replace(/^\/en(?=\/)/, '') + search;
  assert.equal(go('en', '/interior-beta', '?r=1'), '/en/interior-beta?r=1');
  assert.equal(go('ko', '/en/interior-beta', '?g=2'), '/interior-beta?g=2');
  assert.equal(go('ko', '/en/interior-beta.html', ''), '/interior-beta.html');
});

test('영어 안내·결제 화면: 영어 엔진 주소를 부르고, 영어 화면끼리 이어지며, 한국어 화면과 서로 링크가 있다', () => {
  const routes = JSON.parse(read('_routes.json'));
  assert.deepEqual(routes.include, ['/api/interior-beta', '/en/api/interior-beta', '/api/event-entry']);   // 세 번째는 추첨 이벤트 접수(2026-12-29, tests/event.test.cjs)
  const ldEn = read('en/interior-beta.js'), ldKo = read('interior-beta.js');
  assert.equal(ldEn.split("fetch('/en/api/interior-beta',").length - 1, 2);
  assert.ok(!ldEn.includes("fetch('/api/interior-beta'"));
  assert.equal(ldKo.split("fetch('/api/interior-beta',").length - 1, 2);
  assert.ok(!HAN.test(ldEn.replace(/\/[^\/\n]*[\uAC00-\uD7AF][^\/\n]*\/[a-z]*/g, '')), '영어 안내 화면 스크립트에 한글');
  for (const s of ["buyLink.href='/en/interior-pay'", "location.origin+'/en/interior-beta?r='+id", "m.href='/en/mypage'", "page:'/en/interior-beta'"]) assert.ok(ldEn.includes(s), s);
  assert.ok(ldEn.includes("location.replace('/en/skopos_premium_quiz?i='+inviteCode)"), '정밀 검사 초대는 영어 정밀 검사로');
  for (const [ko, en, koUrl, enUrl] of [['interior-beta.html', 'en/interior-beta.html', '/interior-beta', '/en/interior-beta'], ['interior-pay.html', 'en/interior-pay.html', '/interior-pay', '/en/interior-pay']]) {
    const k = read(ko), e = read(en);
    assert.match(e, /<html lang="en">/); assert.match(k, /<html lang="ko">/);
    assert.ok(k.includes('<a href="' + enUrl + '" hreflang="en" lang="en" id="langAlt">English</a>'), ko);
    assert.ok(e.includes('<a href="' + koUrl + '" hreflang="ko" lang="ko" id="langAlt">한국어</a>'), en);
    const text = e.replace(/<script[\s\S]*?<\/script>/g, s => s.replace(/\/\/[^\n]*/g, '')).replace(/한국어/g, '').replace("m.includes('취소')", '')   // 결제창을 닫았는지는 결제사가 주는 한국어 글로 가른다
     .replace(/\/[^\/\n]*[\uAC00-\uD7AF][^\/\n]*\/[a-z]*/g, '').replace(/\\u[0-9A-Fa-f]{4}/g, '');
    assert.ok(!HAN.test(text), en + ' 에 한글: ' + ((text.match(/[\uAC00-\uD7AF][^\n]{0,30}/) || [''])[0]));
  }
  const land = read('en/interior-beta.html');
  assert.ok(land.includes('<link rel="canonical" href="https://skopos.kr/en/interior-beta">'));
  assert.ok(land.includes('<link rel="alternate" hreflang="ko" href="https://skopos.kr/interior-beta">') && land.includes('<link rel="alternate" hreflang="en" href="https://skopos.kr/en/interior-beta">'));
  assert.ok(read('interior-beta.html').includes('<link rel="alternate" hreflang="en" href="https://skopos.kr/en/interior-beta">'));
  assert.match(land, /<script src="\/en\/interior-beta\.js\?v=\d+"/);
  assert.ok(read('sitemap.xml').includes('<loc>https://skopos.kr/en/interior-beta</loc>'));
  assert.ok(!read('sitemap.xml').includes('interior-pay'), '결제 화면은 검색 제외');
  assert.match(read('en/interior-pay.html'), /<meta name="robots" content="noindex[^"]*">/);
  // 영어 화면에서 인테리어 검사로 가는 링크는 영어 화면으로 간다 ("Korean only" 표시는 더 없다)
  for (const f of ['en/index.html', 'en/mypage.html', 'en/skopos_sample_result.html', 'en/payment.html', 'en/couple.html']) {
    const h = read(f);
    assert.ok(!/href="\/interior-(beta|pay)["?#]/.test(h), f + ': 한국어 인테리어 화면으로 가는 링크');
    assert.ok(!/Korean only|Available in Korean/.test(h), f);
  }
  assert.ok(read('en/mypage.html').includes('href="/en/interior-beta?r=${id}"'));
  // 로그인 화면의 언어 전환이 인테리어 화면으로 돌아갈 주소도 바꾼다
  for (const f of ['login.html', 'en/login.html']) assert.ok(read(f).includes("'privacy', 'interior-beta', 'interior-pay'];"), f);
});

test('영어 결제 화면: 서버가 보내는 한국어 안내를 모두 영어로 바꿔 보여 주고, 금액은 ₩ 로 적는다', () => {
  const en = read('en/interior-pay.html');
  const src = (en.match(/function enMsg\(m,fb\)\{[\s\S]*?\n\s*\}\n/) || [])[0];
  assert.ok(src, 'enMsg 함수');
  const enMsg = new Function(src + ';return enMsg;')();
  const code = read('supabase/functions/interior-order/index.ts');
  const found = [];
  for (const re of [/message:\s*'([^']*)'/g, /message:\s*"([^"]*)"/g, /message:\s*`([^`$]*)/g, /^\s*[?:]\s*'([^']*)'/gm, /fail\(\s*\d+\s*,\s*'([^']*)'/g, /json\(\{[^}]*message:\s*'([^']*)'/g]) for (const m of code.matchAll(re)) if (HAN.test(m[1])) found.push(m[1]);
  assert.ok(found.length >= 10, 'interior-order 안내 ' + found.length + '개');
  for (const msg of found) assert.ok(!HAN.test(enMsg(msg, 'FB')), '영어 짝이 없는 안내 "' + msg + '" → i18n/en/patches.cjs 의 EN_MSG 에 추가');
  assert.ok(en.includes("'₩' + Number(n).toLocaleString('en-US')"));
  assert.ok(!/[0-9]원/.test(en.replace(/\/[^\/\n]*[\uAC00-\uD7AF][^\/\n]*\/[a-z]*/g, '')), '금액에 "원" 표기');
});
