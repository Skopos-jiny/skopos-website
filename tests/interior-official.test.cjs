// 인테리어 정식판 결과지 문구·날짜 (2026-12-08): 정식판 화면에는 베타 표기가 없고, 저장 결과는 검사일을 표시
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname,'..','functions','api','interior-beta.js'),'utf8');
const content = JSON.parse(src.match(/const content = ("(?:[^"\\]|\\.)*")/)[1]);
const body = src.match(/export function officialHtml\(html\)\{[\s\S]*?\n\}/)[0].replace('export ','');
const officialHtml = new Function(body+';return officialHtml;')();

test('정식판 결과지에는 BETA·무료 베타 표기가 남지 않는다',()=>{
  const o=officialHtml(content);
  assert.equal((o.match(/BETA/g)||[]).length,0);
  assert.ok(!o.includes('11월 무료 베타'));
  assert.ok(!o.includes('저장돼요(베타)'));
  assert.ok(!o.includes('베타 기간이 끝나'));
});
test('베타 기간 결과지 원문은 바뀌지 않는다',()=>{
  assert.ok(content.includes('11월 무료 베타'));
  assert.ok(content.includes("+' · BETA'"));
});
test('결과지 날짜는 저장된 검사일을 우선 쓴다',()=>{
  assert.ok(!content.includes("new Date().toLocaleDateString('ko-KR')"));
  assert.equal(content.split("new Date(window.__sdtiDate||Date.now()).toLocaleDateString('ko-KR')").length-1,3);
  assert.ok(content.includes('window.__sdtiDate=d.date'));
});
