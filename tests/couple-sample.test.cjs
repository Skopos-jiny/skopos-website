// 커플 결과지 샘플(skopos_couple_sample.html)이 실제 커플 결과지 범위 안에 있는지,
// 결제 화면이 상품에 맞는 샘플로 연결하고 커플 선택을 유지하는지 확인 (2026-12-11)
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const sample = read('skopos_couple_sample.html');
const payment = read('payment.html');
const text = h => h.replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

// couple.html 의 결과지 생성 코드를 그대로 실행해, 가상 커플 점수로 실제 결과지 문장을 만든다
function realReport(data){
  const html = read('couple.html');
  const src = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const el = () => ({innerHTML:'', hidden:false, classList:{add(){},remove(){},toggle(){}}, setAttribute(){}, style:{}});
  const ctx = vm.createContext({
    document:{getElementById:el, querySelectorAll:()=>[], addEventListener(){}},
    window:{addEventListener(){}, scrollTo(){}}, location:{search:'', hash:'', pathname:'/couple', origin:'https://skopos.kr'},
    history:{replaceState(){}}, sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}}, navigator:{}, console,
    URLSearchParams, setTimeout(){}, setInterval(){}, clearInterval(){}, btoa:s=>Buffer.from(s).toString('base64'), fetch:async()=>({}),
  });
  vm.runInContext(src + `
    ;RPT = {A:__d.A, B:__d.B, an:__d.an, bn:__d.bn, ta:TYPES[__d.A.type], tb:TYPES[__d.B.type], code:'SAMPLE', role:'owner'};
    __out = coupleHTML();`, Object.assign(ctx, {__d:data, __out:''}));
  return ctx.__out;
}

const data = JSON.parse(sample.match(/<script id="sampleData">window\.SKOPOS_COUPLE_SAMPLE = ([\s\S]*?);<\/script>/)[1]);

test('샘플의 결과지 문장은 모두 실제 커플 결과지에 같은 문장으로 나온다', () => {
  const report = text(realReport(data));
  const parts = [...sample.matchAll(/<(\w+)[^>]*\sdata-rpt[^>]*>([\s\S]*?)<\/\1>/g)].map(m => text(m[2]));
  assert.ok(parts.length >= 12, 'data-rpt 문장 수: ' + parts.length);
  for (const p of parts) assert.ok(report.includes(p), '실제 결과지에 없는 문장: ' + p);
});

test('샘플은 공통점, 차이, 집 안 결정 예시를 하나씩 보여 주고 가상 사례임을 밝힌다', () => {
  for (const id of ['common', 'diff', 'use']) assert.equal((sample.match(new RegExp('<section[^>]*id="' + id + '"', 'g')) || []).length, 1, id);
  assert.match(text(sample), /가상 사례/);
  assert.match(text(sample), /실제 고객의 결과가 아닙니다/);
  // 막대에 적은 점수는 가상 커플 점수와 같아야 한다
  for (const v of [data.A.scores.life, data.B.scores.life, data.A.scores.social, data.B.scores.social]) {
    assert.ok(sample.includes('width:' + v + '%') && sample.includes('class="v">' + v + '<'), '점수 ' + v);
  }
});

test('샘플 하단: 시작 버튼, 가격, 초대 안내가 있고 커플 상품으로 돌아간다', () => {
  const m = sample.match(/<a class="btn-p" id="ctaStart" href="([^"]+)"[^>]*>([^<]+)<\/a>/);
  assert.ok(m);
  assert.equal(m[1], 'payment.html?plan=couple');
  assert.equal(m[2], '커플 검사 시작하기 · 2인 49,900원');
  assert.match(sample, /한 분이 결제하면 파트너는 초대로 참여해요/);
  assert.match(payment, /couple: 49900/);
  assert.doesNotMatch(sample, /—/);
});

test('결제 화면: 상품에 맞는 샘플 링크와 문구', () => {
  assert.match(payment, /couple:\{href:'skopos_couple_sample\.html', text:'두 사람의 결과지 샘플 보기'\}/);
  assert.match(payment, /single:\{href:'skopos_sample_result\.html', text:'결과지 샘플 보기'\}/);
  assert.match(payment, /id="pvSample"/); assert.match(payment, /id="prodSample"/);
  assert.ok(fs.existsSync(path.join(root, 'skopos_sample_result.html')));
});

test('결제 화면: 고른 상품을 주소에 남기되 결제 복귀 주소는 건드리지 않는다', () => {
  const fn = payment.match(/function syncPlanUrl\(\)\{[\s\S]*?\n\}/)[0];
  const run = (search, plan) => {
    let out = null;
    const ctx = vm.createContext({URLSearchParams, currentPlan:plan,
      location:{search, pathname:'/payment', hash:''}, history:{state:null, replaceState:(s,t,u)=>{out=u;}}});
    vm.runInContext(fn + ';syncPlanUrl();', ctx);
    return out;
  };
  assert.equal(run('', 'couple'), '/payment?plan=couple');
  assert.equal(run('?plan=couple', 'couple'), null);
  assert.equal(run('?plan=couple', 'single'), '/payment');
  assert.equal(run('', 'single'), null);
  assert.equal(run('?invite=ABC123', 'couple'), '/payment?invite=ABC123&plan=couple');
  assert.equal(run('?utm_source=kakao&plan=couple', 'single'), '/payment?utm_source=kakao');
  // 결제창 복귀: 플랜·쿠폰·금액·결제 번호가 그대로 남아야 결제 확인이 같은 조건으로 진행된다
  assert.equal(run('?plan=single&cc=ABC&amt=19900&imp_uid=imp_1&imp_success=true', 'single'), null);
  assert.equal(run('?plan=single&cc=&amt=29900&imp_uid=imp_1&imp_success=true', 'couple'), null);
});
