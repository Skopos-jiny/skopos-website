// 유형 개편 점검 (2026-12-22): 12가지에서 10가지로 합친 뒤 화면마다 유형 이름과 예전 id 연결이 서로 맞는지
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname,'..');
const read = p => fs.readFileSync(path.join(root,p),'utf8').replace(/\r\n/g,'\n');
const premium = read('skopos_premium_quiz.html');
const between=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j);};
const constant=(s,n)=>{const a=s.indexOf('const '+n+'=[');assert.ok(a>=0,n);return s.slice(a,s.indexOf('\n];',a)+3);};

const IDS=['sanctuary_deep','nature_forest','nature_earth','luxe_royal','luxe_gallery','artistic_wild','artistic_indie','minimal_pure','cozy_hearth','cozy_family'];
const NAMES=['고요한 회복형','초록 충전형','핸드메이드 감성형','품격 감각형','갤러리 큐레이터형','개성 표현형','빈티지 스토리형','깔끔 정돈형','포근한 회복형','함께하는 공간형'];
const LEGACY={sanctuary_zen:'sanctuary_deep', minimal_grid:'minimal_pure'};
const OLD_NAMES=['비움 추구형','구조·정렬 추구형','순수 미니멀형'];

function premiumTypes(){
  const ctx=vm.createContext({});
  vm.runInContext(constant(premium,'TYPES')+between(premium,'const TYPE_MAP = {};','// ═══')+
    'globalThis.api={TYPES,TYPE_MAP,TYPE_ALIAS,canonTypeId};',ctx);
  return ctx.api;
}

test('정밀 검사: 유형 10가지의 id와 이름, 예전 id 연결', ()=>{
  const a=premiumTypes();
  assert.deepEqual(Array.from(a.TYPES,t=>t.id),IDS);
  assert.deepEqual(Array.from(a.TYPES,t=>t.plain),NAMES);
  assert.deepEqual({...a.TYPE_ALIAS},LEGACY);
  for(const [old,now] of Object.entries(LEGACY)){
    assert.equal(a.TYPE_MAP[old],a.TYPE_MAP[now]);      // 예전 id로 찾아도 이어받은 유형이 나온다
    assert.equal(a.canonTypeId(old),now);
  }
  assert.equal(a.canonTypeId('luxe_royal'),'luxe_royal');
  // 유형마다 화면에 쓰는 글이 모두 있어야 한다
  for(const t of a.TYPES){
    for(const k of ['name','plain','emoji','group','groupName','desc','insight']) assert.ok(typeof t[k]==='string'&&t[k].length>0,`${t.id}.${k}`);
    assert.ok(Array.isArray(t.keys)&&t.keys.length===5,`${t.id}.keys`);
  }
});

test('정밀 검사: 유형별 사전(피할 것, 공간 예시, 공간 이야기)에 10가지가 모두 있고 예전 id는 없다', ()=>{
  const ctx=vm.createContext({});
  vm.runInContext(between(premium,'const AVOID_BY_TYPE = {','\n};')+'\n};'+between(premium,'const SPACE_REFS={','\n};')+'\n};'+between(premium,'const BEHAVIOR_PROFILES={','\n};')+'\n};'+
    between(premium,'const FALLBACK_BY_GROUP = {','\n};')+'\n};globalThis.api={AVOID_BY_TYPE,SPACE_REFS,BEHAVIOR_PROFILES,FALLBACK_BY_GROUP};',ctx);
  const d=ctx.api;
  for(const [name,dict] of Object.entries({AVOID_BY_TYPE:d.AVOID_BY_TYPE,SPACE_REFS:d.SPACE_REFS,BEHAVIOR_PROFILES:d.BEHAVIOR_PROFILES})){
    assert.deepEqual(Object.keys(dict).sort(),IDS.slice().sort(),name);
  }
  for(const id of IDS){
    assert.ok(d.AVOID_BY_TYPE[id].length>=4,id);
    for(const room of ['living','bedroom','kitchen']) assert.equal(d.SPACE_REFS[id][room].length,2,`${id}.${room}`);
    assert.ok(d.BEHAVIOR_PROFILES[id].split('\n\n').length>=5,id);
    assert.match(d.BEHAVIOR_PROFILES[id],/추천 소품: /,id);
  }
  // 함께 살기 좋은 유형 목록은 지금 있는 유형만 가리킨다
  for(const [g,v] of Object.entries(d.FALLBACK_BY_GROUP)){
    assert.ok(v.compat.length>=2,g);
    for(const id of v.compat) assert.ok(IDS.includes(id),`${g}: ${id}`);
    assert.equal(new Set(v.compat).size,v.compat.length,g);
  }
});

test('정밀 검사: 문항 세트와 채점 버전, 문구가 바뀐 문항의 ID', ()=>{
  assert.match(premium,/const QUIZ_VERSION='P2\.1';/);
  assert.match(premium,/const SCORING_VERSION='2026-12-24-t10';/);
  const ctx=vm.createContext({});
  vm.runInContext(constant(premium,'QS')+between(premium,"const QUIZ_VERSION=",'const CONSENT_KEY=')+between(premium,'const P2_ITEMS=','function buildResponses(')+'globalThis.api={qid,P2_ITEMS,P3_ITEMS};',ctx);   // 응답 ID는 이번 회차의 문항 세트(_qv)를 본다. 이전 세트의 ID는 items-legacy-resume 시험에서 본다
  const {qid,P2_ITEMS,P3_ITEMS}=ctx.api;
  assert.equal(P2_ITEMS.size,63);        // 1차 개정 29문항 + 2차 개정에서 새로 바뀐 34문항
  assert.equal(P3_ITEMS.size,21);        // 3차 개정(P2.1, 2026-12-24)에서 문구가 바뀐 문항
  assert.equal(qid({},0),'P3-001');       // P2.1에서 문구가 바뀐 문항
  assert.equal(qid({},93),'P3-094');      // P2.0에서 바뀌고 P2.1에서 다시 바뀐 문항은 P3-
  assert.equal(qid({},129),'P3-130');
  assert.equal(qid({},4),'P1-005');       // 문구가 그대로인 문항은 예전 ID를 유지한다
  assert.equal(qid({},3),'P2-004');       // 문구가 바뀐 문항
  assert.equal(qid({},6),'P2-007');
  assert.equal(qid({},141),'P2-142');
  assert.equal(qid({},43),'P2-044');
  assert.equal(qid({},143),'P1-144');
  assert.equal(qid({id:'X-1'},3),'X-1');
});

test('커플, 마이페이지, 인테리어 검사, 캐릭터: 10가지 이름을 쓰고 예전 id는 이어받은 유형으로 보여 준다', ()=>{
  // 커플
  const couple=read('couple.html');
  const cctx=vm.createContext({});
  vm.runInContext(between(couple,'const TYPES = {','\n};')+'\n};'+between(couple,'const TYPE_ALIAS = ','const GROUP = ')+'globalThis.api={TYPES,TYPE_ALIAS,canonType};',cctx);
  assert.deepEqual(Object.keys(cctx.api.TYPES),IDS);
  assert.deepEqual(Array.from(IDS,id=>cctx.api.TYPES[id].n),NAMES);
  assert.deepEqual({...cctx.api.TYPE_ALIAS},LEGACY);
  assert.equal(cctx.api.canonType('sanctuary_zen'),cctx.api.canonType('sanctuary_deep'));
  assert.match(couple,/const sameType = canonType\(A\.type\)===canonType\(B\.type\)/);
  // 마이페이지
  const mypage=read('mypage.html');
  const mctx=vm.createContext({});
  vm.runInContext(between(mypage,'const TYPE_INFO = {','\n};')+'\n};globalThis.api=TYPE_INFO;',mctx);
  IDS.forEach((id,i)=>assert.equal(mctx.api[id].name,NAMES[i],id));
  for(const [old,now] of Object.entries(LEGACY)){ assert.equal(mctx.api[old].name,mctx.api[now].name,old); assert.equal(mctx.api[old].emoji,mctx.api[now].emoji,old); }
  // 인테리어 검사의 정밀검사 결과 불러오기
  const interior=read('interior-beta.js');
  const names=vm.runInNewContext('('+between(interior,'const TYPE_NAMES=','};').replace('const TYPE_NAMES=','')+'})');
  IDS.forEach((id,i)=>assert.equal(names[id],NAMES[i],id));
  for(const [old,now] of Object.entries(LEGACY)) assert.equal(names[old],names[now],old);
  // 캐릭터
  const chars=require(path.join(root,'skopos-characters.js'));
  for(const [old,now] of Object.entries(LEGACY)) assert.deepEqual(chars.get(old),chars.get(now),old);
  for(const id of IDS){ const c=chars.get(id); assert.ok(c&&fs.existsSync(path.join(root,c.src)),id); }
});

test('홈: 유형 카드 10장이 정밀 검사의 유형 순서, 이름과 같고 캐릭터 그림이 있다', ()=>{
  const home=read('index.html');
  const cards=[...home.matchAll(/<a class="type-card"[\s\S]*?<\/a>/g)].map(m=>m[0]);
  assert.equal(cards.length,10);
  assert.deepEqual(cards.map(c=>(c.match(/class="type-name">([^<]+)</)||[])[1]),NAMES);
  for(const c of cards){ const src=(c.match(/src="(quiz\/chars\/[a-z_]+\.webp)"/)||[])[1]; assert.ok(src&&fs.existsSync(path.join(root,src)),src); }
  assert.match(home,/grid-template-columns:repeat\(5,1fr\)/);
});

test('손님에게 보이는 화면에 "12가지 유형"과 합쳐진 예전 유형 이름이 남아 있지 않다', ()=>{
  // 예전 기초 검사 페이지(skopos_quiz.html)는 저장된 결과 보기만 동작하고 예전 채점 정의를 기록으로 남겨 두므로 따로 본다
  for(const p of ['index.html','payment.html','terms.html','skopos_sample_result.html','couple.html','mypage.html','interior-beta.js']){
    const s=read(p).replace(/<!--[\s\S]*?-->/g,'').split('\n').filter(l=>!/^\s*\/\//.test(l)&&!/\/\/ (예전|2026-12-22)/.test(l)).join('\n');
    assert.doesNotMatch(s,/12가지|12유형|12개 유형/,p);
    for(const n of OLD_NAMES) assert.ok(!s.includes(n),`${p}: ${n}`);
  }
  // 정밀 검사 페이지: 주석을 뺀 본문
  const body=premium.split('\n').filter(l=>!/^\s*\/\//.test(l)).join('\n');
  assert.doesNotMatch(body,/12가지|12유형|12개 유형/);
  for(const n of OLD_NAMES) assert.ok(!body.includes(n),n);
  // 미리보기 그림은 10가지로 바꾼 새 파일을 쓴다
  assert.ok(fs.existsSync(path.join(root,'og-image-v3.jpg')));
  for(const p of ['index.html','payment.html','skopos_sample_result.html','skopos_premium_quiz.html']) assert.ok(!read(p).includes('og-image-v2.jpg'),p);
});

test('예전 기초 검사 페이지: 저장된 결과를 열 때 합친 유형으로 연결한다', ()=>{
  const free=read('skopos_quiz.html');
  assert.match(free,/const TYPE_ALIAS=\{sanctuary_zen:'sanctuary_deep', minimal_grid:'minimal_pure'\};/);
  assert.match(free,/TYPES\.find\(t=>t\.id===canonTypeId\(typeId\)\)/);
  const ctx=vm.createContext({});
  vm.runInContext(constant(free,'TYPES')+'globalThis.api=TYPES;',ctx);
  assert.equal(ctx.api.find(t=>t.id==='minimal_pure').plain,'깔끔 정돈형');
  assert.equal(ctx.api.find(t=>t.id==='sanctuary_deep').plain,'고요한 회복형');
});

test('결과 화면: 그다음으로 가까운 유형과 공감 문항이 결과에 들어가고, 저장된 결과를 열 때 부가 정보를 함께 읽는다', ()=>{
  const render=between(premium,'function renderResult(t,scores){','\n// ');
  assert.match(render,/\$\{buildNearTypeBlock\(t\)\}/);
  assert.match(render,/\$\{buildFitAsk\(t\)\}/);
  const restore=between(premium,'const renderSharedResult = async','if(window.SkoposAuth){');
  assert.match(restore,/select\('id,scores,responses,scoring_version,quiz_version,created_at'\)/);   // 검사일과 문항 세트를 결과지에 적는다
  assert.match(restore,/resultMeta = metaFromStored\(data\[0\], id\)/);
  assert.match(restore,/resultInfo = infoFromStored\(data\[0\]\)/);
  // 안내 기준과 문구 고르기
  const ctx=vm.createContext({});
  vm.runInContext(between(premium,'const CLARITY=','// 저장된 결과(responses.m)')+'globalThis.api={CLARITY,clarityBand};',ctx);
  const {clarityBand}=ctx.api;
  assert.equal(clarityBand(1.0),'clear'); assert.equal(clarityBand(0.99),'mid'); assert.equal(clarityBand(0.5),'mid'); assert.equal(clarityBand(0.49),'close'); assert.equal(clarityBand(0),'close'); assert.equal(clarityBand(NaN),''); assert.equal(clarityBand(Infinity),'');
});
