// 유형 기준 안내 점검 (2026-12-22)
// 한 그룹에 유형이 둘인 그룹에서, 그룹 기준 안내가 맞지 않던 4유형은 유형 기준 안내를 쓴다.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const page = fs.readFileSync(path.join(__dirname,'..','skopos_premium_quiz.html'),'utf8').replace(/\r\n/g,'\n');
const between=(a,b)=>{const i=page.indexOf(a),j=page.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return page.slice(i,j);};
const constant=n=>{const a=page.indexOf('const '+n+'=[');assert.ok(a>=0,n);return page.slice(a,page.indexOf('\n];',a)+3);};
const obj=(n,sp)=>{const a=page.indexOf('const '+n+(sp||'')+'={');const a2=a>=0?a:page.indexOf('const '+n+' = {');assert.ok(a2>=0,n);return page.slice(a2,page.indexOf('\n};',a2)+3);};
const ctx=vm.createContext({});
vm.runInContext(constant('TYPES')+obj('FALLBACK_BY_GROUP')+obj('GROUP_INSIGHTS')+obj('GROUP_ACTION_PLAN')+obj('TYPE_GUIDE')+
  between('function getTypeField(type, field){','\n}\n')+'\n}\n'+between('function typeInsights(t){','\n// ═')+between('function krText(s){','\n}\n')+'\n}\n'+
  'globalThis.api={TYPES,FALLBACK_BY_GROUP,GROUP_INSIGHTS,GROUP_ACTION_PLAN,TYPE_GUIDE,getTypeField,typeInsights,typePlan,krText};',ctx);
const A=ctx.api; const T=id=>Array.from(A.TYPES).find(t=>t.id===id);
const FOUR=['nature_earth','luxe_gallery','artistic_wild','cozy_family'];
const plain=x=>JSON.parse(JSON.stringify(x));

test('유형 기준 안내는 4유형에 있고, 항목이 모두 채워져 있다', ()=>{
  assert.deepEqual(Object.keys(A.TYPE_GUIDE).sort(),[...FOUR].sort());
  for(const id of FOUR){
    const g=plain(A.TYPE_GUIDE[id]); assert.ok(T(id),id);
    assert.deepEqual(Object.keys(g.insights),['strength','caution','surprise']);
    for(const k of ['strength','caution','surprise']){ assert.ok(g.insights[k].title.length>=6&&g.insights[k].body.length>=60,id+' '+k); }
    assert.deepEqual(g.plan.map(p=>p.day),['30','60','90']);
    for(const p of g.plan){ assert.ok(p.title.length>=6&&p.desc.length>=60,id+' '+p.day); }
    assert.equal(Object.keys(g.budget).length,4);
    assert.equal(Object.values(g.budget).reduce((x,y)=>x+y,0),100,id+' 예산 합');
    for(const name of Object.keys(g.budget)) assert.ok(name.length<=7,id+' 예산 항목 이름: '+name);
    assert.deepEqual(Object.keys(g.rooms),['거실','침실','주방','서재']);
    const all=JSON.stringify(g);
    assert.doesNotMatch(all,/[\u2014\u2013]/,id+' 줄표');
    assert.ok(!A.krText(all).includes('러그(작은 카펫)'),id);
  }
});

test('4유형은 유형 기준 안내를, 나머지 유형은 그룹 기준 안내를 쓴다', ()=>{
  for(const t of Array.from(A.TYPES)){
    const own=FOUR.includes(t.id);
    assert.equal(A.typeInsights(t)===A.TYPE_GUIDE[t.id]?.insights,own,t.id+' 좋은 점');
    assert.equal(A.typePlan(t)===A.TYPE_GUIDE[t.id]?.plan,own,t.id+' 플랜');
    if(!own){ assert.equal(A.typeInsights(t),A.GROUP_INSIGHTS[t.group]); assert.equal(A.typePlan(t),A.GROUP_ACTION_PLAN[t.group]); }
    assert.equal(A.getTypeField(t,'budget')===(own?A.TYPE_GUIDE[t.id].budget:A.FALLBACK_BY_GROUP[t.group].budget),true,t.id+' 예산');
    assert.equal(A.getTypeField(t,'rooms')===(own?A.TYPE_GUIDE[t.id].rooms:A.FALLBACK_BY_GROUP[t.group].rooms),true,t.id+' 공간별 추천');
    // 컬러 팔레트와 궁합은 그룹 기준 그대로
    assert.equal(A.getTypeField(t,'palette'),A.FALLBACK_BY_GROUP[t.group].palette);
    assert.equal(A.getTypeField(t,'compat'),A.FALLBACK_BY_GROUP[t.group].compat);
  }
});

test('유형 이름과 어긋나던 안내가 고쳐졌다', ()=>{
  const txt=id=>JSON.stringify(plain(A.TYPE_GUIDE[id]));
  // 핸드메이드 감성형: 식물 이야기가 아니라 손으로 만든 것과 자연 소재
  assert.ok(!txt('nature_earth').includes('식물')); assert.match(txt('nature_earth'),/도자기/); assert.match(txt('nature_earth'),/원목/);
  // 갤러리 큐레이터형: 작품과 전시, 조명
  assert.match(JSON.stringify(plain(A.TYPE_GUIDE.luxe_gallery.plan)),/작품/); assert.match(txt('luxe_gallery'),/전시/);
  // 개성 표현형: 벼룩시장 답사가 아니라 색과 패턴
  assert.ok(!txt('artistic_wild').includes('벼룩시장')&&!txt('artistic_wild').includes('빈티지 마켓')); assert.match(txt('artistic_wild'),/포인트 색/);
  // 함께하는 공간형: 예산에 식탁이 있고 첫 달 계획이 식탁
  assert.ok(Object.keys(plain(A.TYPE_GUIDE.cozy_family.budget)).some(k=>k.includes('식탁')));
  assert.match(A.TYPE_GUIDE.cozy_family.plan[0].title,/식탁/);
});

test('결과 화면과 PDF가 유형 기준 안내를 읽는다', ()=>{
  assert.equal((page.match(/GROUP_INSIGHTS\[t\.group\]/g)||[]).length,1);       // typeInsights 안 한 곳
  assert.equal((page.match(/GROUP_ACTION_PLAN\[t\.group\]/g)||[]).length,1);    // typePlan 안 한 곳
  assert.equal((page.match(/= typeInsights\(t\);/g)||[]).length,2);             // 화면, PDF
  assert.equal((page.match(/= typePlan\(t\);/g)||[]).length,3);                 // 화면, PDF 플랜 쪽, PDF 한 장 요약
  assert.ok(!page.includes('가장 만족도 높은 투자 비율'));
  assert.ok(!page.includes('만족도가 높은 투자 비율'));
});
