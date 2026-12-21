// 무료 검사 종료 (2026-12-22): 사이트 어디에서도 무료 검사로 보내지 않고, 샘플 결과지가 약식 형태로 열리는지 확인
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('홈, 마이페이지, 결제, 샘플, 404, 정밀 검사 화면에 무료 검사 링크가 없다',()=>{
  for(const f of ['index.html','payment.html','skopos_sample_result.html','404.html','skopos_premium_quiz.html']){
    assert.ok(!/skopos_quiz/.test(read(f)), f+' 에 skopos_quiz 링크가 남아 있음');
  }
  // 마이페이지는 저장된 기초 결과 보기(?r=) 링크만 허용
  const my=read('mypage.html').match(/skopos_quiz[^"'`\s]*/g)||[];
  assert.deepEqual(my.filter(x=>!x.startsWith('skopos_quiz.html?r=')),[]);
});
test('홈과 샘플 화면에 무료 검사 안내 문구가 없다',()=>{
  for(const f of ['index.html','skopos_sample_result.html']) assert.ok(!/무료 (검사|진단)/.test(read(f)), f);
});
test('기초 검사 화면은 결과 보기(?r=)가 아니면 샘플 결과지로 보낸다',()=>{
  const s=read('skopos_quiz.html');
  assert.match(s,/id="sk-closed-guard"/);
  assert.match(s,/location\.replace\('\/skopos_sample_result'/);
  assert.match(s,/<meta name="robots" content="noindex, follow">/);
});
test('사이트맵과 짧은 주소가 무료 검사를 가리키지 않는다',()=>{
  assert.ok(!/skopos_quiz/.test(read('sitemap.xml')));
  assert.ok(!/skopos_quiz/.test(read('_redirects')));
});
test('샘플 결과지는 약식: 구성 안내가 있고 2, 3순위와 조명 외 처방 본문은 싣지 않는다',()=>{
  const s=read('skopos_sample_result.html');
  assert.match(s,/이런 형태로 제공됩니다/);
  assert.match(s,/class="abbr-toc"/);
  assert.equal((s.match(/class="top-card"/g)||[]).length,1);
  for(const t of ['가구·소재 처방</h3>','수납 처방</h3>','조금 덜 맞을 수 있어요</h3>']) assert.ok(!s.includes(t), t);
  assert.ok(s.includes('조명 처방</h3>'));
  assert.ok(!/palette-grid">/.test(s.slice(s.indexOf('<body>'))));
  assert.match(s,/SkoposTrack\.event\('sample_view'\)/);
});
