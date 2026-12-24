// 문항 세트가 바뀌는 날의 이어하기 점검 (2026-12-24)
// 운영에서 P2.0으로 검사를 시작한 사람이 P2.1 반영 뒤 24시간 안에 돌아오면, P2.0 문구와 판정 재료 그대로 끝까지 마치고
// 결과도 P2.0으로 남아야 한다. 새로 시작하는 사람에게는 P2.1을 쓴다.
// 기준값(P2.0 문항 해시, 응답 ID 해시, 고정 응답 6건의 결과)은 P2.0 운영 화면(b2eec6b)에서 따로 계산해 적은 것이다.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const page = fs.readFileSync(path.join(__dirname,'..','skopos_premium_quiz.html'),'utf8').replace(/\r\n/g,'\n');
const between=(a,b)=>{const i=page.indexOf(a),j=page.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return page.slice(i,j);};
const constant=n=>{const a=page.indexOf('const '+n+'=[');assert.ok(a>=0,n);return page.slice(a,page.indexOf('\n];',a)+3);};
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');

const P20_ITEMS_SHA='341f8fb855f38554f23c77f3e82253beef31dfaf1a9aa8f898258e2a2af15e7b';   // P2.0의 144문항 [문구, 판정 재료]
const P20_IDS_SHA='a79971bea5ec5e7e773143ca18d4430571c645f8d8a79544f5b87c9d527c77d3';     // P2.0의 응답 ID 144개
const P20_CASES=[
  {seed:11,p:'agree',miss:0,type:'artistic_indie',second:'minimal_pure',margin:0.043995,scores:[68,62,67,79,72,56,62,54]},
  {seed:23,p:'disagree',miss:0,type:'artistic_wild',second:'nature_forest',margin:0.446717,scores:[42,41,56,56,33,26,49,33]},
  {seed:37,p:'flat',miss:0,type:'sanctuary_deep',second:'nature_forest',margin:1.171152,scores:[66,55,59,50,52,62,47,63]},
  {seed:41,p:'mid',miss:0,type:'luxe_gallery',second:'sanctuary_deep',margin:0.433016,scores:[46,45,46,36,62,47,53,53]},
  {seed:59,p:'flat',miss:9,type:'sanctuary_deep',second:'minimal_pure',margin:0.650968,scores:[49,53,60,31,52,48,56,66]},
  {seed:73,p:'agree',miss:13,type:'luxe_gallery',second:'cozy_hearth',margin:0.342367,scores:[51,60,68,56,59,61,63,71]},
];
const VERSIONS=between("const QUIZ_VERSION=","const CONSENT_KEY=");   // 문항 세트, 채점 버전, 이전 세트, useItemSet

// 채점 부분만 불러온다
function loadScoring(){
  const ctx=vm.createContext({Math});
  vm.runInContext(constant('SECS')+constant('QS')+constant('TYPES')+'let ans={},elapsed=0;'+VERSIONS+
    between('function krText(','\n}\n')+'\n}\n'+
    between('// 영역 점수 내림차순.','function show(id)')+
    between('function recordAns(','function selectOpt(')+
    between('const SEC_ITEM_DIR','// ── LOADING')+
    between('const P2_ITEMS=','function buildResponses(')+
    'globalThis.api={QS,SECS,QUIZ_VERSION,SCORING_VERSION,LEGACY_SETS,recordAns,compute,useItemSet,qid,reset(){ans={};},get qv(){return _qv},get sv(){return _sv}};',ctx);
  return ctx.api;
}
const itemsOf=a=>JSON.stringify(JSON.parse(JSON.stringify(a.QS)).map(q=>[q.t,q.keys||null]));
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
const DIST={agree:[.30,.40,.20,.07,.03],disagree:[.03,.07,.20,.40,.30],flat:[.2,.2,.2,.2,.2],mid:[.1,.2,.4,.2,.1]};
function sample(a,r,p,missEvery){
  return a.QS.map((q,i)=>{
    if(missEvery&&i%missEvery===7) return -1;
    if(q.type==='scale'){ const x=r(); let c=0; for(let j=0;j<5;j++){ c+=p[j]; if(x<c) return j; } return 4; }
    return Math.floor(r()*q.o.length);
  });
}
function run(a,c){
  const resp=sample(a,rng(c.seed),DIST[c.p],c.miss); a.reset(); resp.forEach((k,i)=>{ if(k>=0) a.recordAns(i,k); });
  const res=a.compute();
  return {seed:c.seed,p:c.p,miss:c.miss,type:res.type.id,second:res.second?res.second.id:null,margin:Math.round(res.margin*1e6)/1e6,scores:Array.from(a.SECS,s=>res.scores[s.label])};
}

test('지금 세트는 P2.1이고, 이어서 마칠 수 있는 이전 세트는 P2.0 하나다', ()=>{
  const a=loadScoring();
  assert.equal(a.QUIZ_VERSION,'P2.1');
  assert.equal(a.SCORING_VERSION,'2026-12-24-t10');
  assert.deepEqual(Object.keys(a.LEGACY_SETS),['P2.0']);
  assert.equal(a.LEGACY_SETS['P2.0'].sv,'2026-12-22-t10');
  const it=a.LEGACY_SETS['P2.0'].items;
  assert.deepEqual(Object.keys(it).map(Number),[1,2,11,12,29,30,57,66,71,78,94,95,98,103,109,110,112,115,118,125,128,130,136,142]);
  assert.equal(Object.values(it).filter(x=>x.t).length,21);      // 문구가 다른 문항
  assert.deepEqual(Object.keys(it).filter(n=>it[n].keys).map(Number),[29,78,95,125,142]);   // 판정 재료가 다른 문항
  assert.equal(a.qv,'P2.1'); assert.equal(a.sv,'2026-12-24-t10');
});

test('이전 세트로 바꾸면 144문항의 문구와 판정 재료가 P2.0 운영 화면과 글자 하나까지 같다', ()=>{
  const a=loadScoring(); const now=itemsOf(a);
  assert.notEqual(sha(now),P20_ITEMS_SHA);
  assert.equal(a.useItemSet('P2.0'),'P2.0');
  assert.equal(sha(itemsOf(a)),P20_ITEMS_SHA);
  assert.equal(a.qv,'P2.0'); assert.equal(a.sv,'2026-12-22-t10');
  assert.equal(a.QS[70].t,'계절에 따라 컬러 포인트를 바꾸는 것(봄=핑크, 겨울=딥 블루)을 해보고 싶다.');   // 71번
  assert.equal(a.QS[93].t,'함께 사는 사람과 인테리어 취향이 다르다면, 내 취향을 조금 양보하고 맞춰 갈 수 있다.');   // 94번
});

test('지금 세트로 되돌리면 P2.1 그대로이고, 여러 번 오가도 값이 섞이지 않는다', ()=>{
  const a=loadScoring(); const now=itemsOf(a);
  a.useItemSet('P2.0'); a.useItemSet('P2.0'); a.useItemSet('P2.1');
  assert.equal(itemsOf(a),now); assert.equal(a.qv,'P2.1'); assert.equal(a.sv,'2026-12-24-t10');
  a.useItemSet('P2.0'); assert.equal(sha(itemsOf(a)),P20_ITEMS_SHA);
  a.useItemSet(undefined); assert.equal(itemsOf(a),now); assert.equal(a.qv,'P2.1');   // 세트 이름이 없는 예전 임시 저장
  a.useItemSet('P2.0'); a.useItemSet('P9.9'); assert.equal(itemsOf(a),now); assert.equal(a.qv,'P2.1');   // 모르는 세트는 지금 세트
});

test('이전 세트로 마친 고정 응답 6건의 결과가 P2.0 운영 화면의 결과와 같다', ()=>{
  const a=loadScoring(); a.useItemSet('P2.0');
  for(const c of P20_CASES) assert.deepEqual(run(a,c),c,`seed ${c.seed}`);
});

test('한 화면에서 이전 세트로 채점한 뒤 지금 세트로 돌아와도 채점 값이 섞이지 않는다(유형별 기여도 표를 다시 만든다)', ()=>{
  const fresh=loadScoring();                                   // 세트를 바꾼 적 없는 화면
  const want=P20_CASES.map(c=>run(fresh,c));
  // 같은 응답이라도 지금 세트(P2.1)의 결과는 P2.0과 달라야 이 점검이 의미가 있다
  assert.ok(want.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(P20_CASES[i])).length>=3);
  const a=loadScoring(); a.useItemSet('P2.0'); P20_CASES.forEach(c=>run(a,c));   // 이전 세트로 먼저 채점
  a.useItemSet('P2.1');
  assert.deepEqual(P20_CASES.map(c=>run(a,c)),want);
  a.useItemSet('P2.0');
  for(const c of P20_CASES) assert.deepEqual(run(a,c),c,`seed ${c.seed}`);
});

test('응답 ID: 이전 세트에는 P3-를 붙이지 않고 P2.0 운영 화면과 같다. 지금 세트는 바뀐 21문항이 P3-', ()=>{
  const a=loadScoring();
  const ids=()=>Array.from(a.QS,(q,i)=>a.qid(q,i));
  assert.equal(ids().filter(x=>x.startsWith('P3-')).length,21);
  a.useItemSet('P2.0');
  assert.equal(ids().filter(x=>x.startsWith('P3-')).length,0);
  assert.equal(sha(ids().join(',')),P20_IDS_SHA);
  assert.equal(a.qid(a.QS[0],0),'P1-001'); assert.equal(a.qid(a.QS[93],93),'P2-094');
  a.useItemSet('P2.1');
  assert.equal(a.qid(a.QS[0],0),'P3-001'); assert.equal(a.qid(a.QS[93],93),'P3-094');
});

// 임시 저장, 이어하기, 응답 원본 부분을 화면 없이 불러온다
function loadFlow(store){
  const el=()=>({textContent:'',style:{},classList:{add(){},remove(){}}});
  const log={shown:[],toasts:[],events:[],renders:0};
  const ctx=vm.createContext({Math,Date,JSON,Object,Number,String,console:{warn(){}},setTimeout:(f)=>0,
    localStorage:{get length(){return Object.keys(store).length},key:i=>Object.keys(store)[i]??null,getItem:k=>(k in store?store[k]:null),setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}},
    document:{getElementById:el,body:{style:{}}},window:{}});
  ctx.__log=log; ctx.__entitled=true;
  vm.runInContext(constant('SECS')+constant('QS')+
    between('const AGE_TIMES=','function applyLoggedInUser(')+
    'const runResult={_running:false};function show(id){__log.shown.push(id);} function renderQ(){__log.renders++;} function toast(m){__log.toasts.push(m);} function trackEvent(n,p){__log.events.push([n,p]);}'+
    'async function checkEntitlement(){return __entitled;} function qualityFlags(){return {};} let _pendingPaid=false;'+
    between('function beginQuiz(','function renderQ(){')+
    between('const P2_ITEMS=','function qualityFlags(')+
    between('let _pendingResume = null;','// ── 초기화: 로그인 게이트')+
    'globalThis.api={QS,saveProgress,loadProgress,clearProgress,showResumeModal,resumeContinue,resumeRestart,beginQuiz,buildResponses,useItemSet,'+
    'login(u){_currentUser=u;_authed=true;},state(){return {cur,answered:Object.keys(ans).length,isPaid,qv:_qv,sv:_sv,run:_runId,consent:_runConsent,age:ageGroup,retry:retryPass};},'+
    'answer(i,idx){ans[i]={idx,rt:1.2};cur=i+1;},setRun(id){_runId=id;},setPaid(v){isPaid=v;}};',ctx);
  return {a:ctx.api,log,ctx};
}
const UID='user-1', KEY='skopos_premium_progress:'+UID;
// 임시 저장은 답을 고른 순간에 남는다. 71번까지 답했으면 cur는 70(71번 문항)이고, 돌아오면 71번 문항부터 다시 보인다.
const progress=(over)=>Object.assign({uid:UID,qv:'P2.0',run:'run-a',consent:true,cur:70,ans:Object.fromEntries(Array.from({length:71},(_, i)=>[i,{idx:i%5,rt:2}])),paid:true,age:'senior',retry:false,re:0,ts:Date.now()-3*60*60*1000},over||{});

test('P2.0으로 71번까지 응답한 임시 저장은 24시간 안이면 불러온다', ()=>{
  const store={[KEY]:JSON.stringify(progress())}; const {a}=loadFlow(store); a.login({id:UID});
  const d=a.loadProgress();
  assert.ok(d,'이전 세트의 진행분을 불러와야 한다');
  assert.equal(d.qv,'P2.0'); assert.equal(d.cur,70); assert.equal(Object.keys(d.ans).length,71);
});

test('24시간이 지났거나, 이어서 마칠 수 없는 세트이거나, 다른 계정의 임시 저장은 불러오지 않는다', ()=>{
  { const store={[KEY]:JSON.stringify(progress({ts:Date.now()-25*60*60*1000}))}; const {a}=loadFlow(store); a.login({id:UID});
    assert.equal(a.loadProgress(),null); assert.equal(KEY in store,false); }           // 기한이 지난 것은 지운다
  { const store={[KEY]:JSON.stringify(progress({qv:'P1.0'}))}; const {a}=loadFlow(store); a.login({id:UID}); assert.equal(a.loadProgress(),null); }
  { const store={[KEY]:JSON.stringify(progress({uid:'someone-else'}))}; const {a}=loadFlow(store); a.login({id:UID}); assert.equal(a.loadProgress(),null); }
  { const store={[KEY]:JSON.stringify(progress({qv:'P2.1'}))}; const {a}=loadFlow(store); a.login({id:UID}); assert.equal(a.loadProgress().qv,'P2.1'); }
});

test('이어서 진행하면 71번 문항부터 P2.0 문구로 이어지고, 그 뒤의 임시 저장과 응답 원본도 P2.0으로 남는다', async()=>{
  const store={[KEY]:JSON.stringify(progress())}; const {a,log}=loadFlow(store); a.login({id:UID});
  const now94=a.QS[93].t, now71=a.QS[70].t;
  a.showResumeModal(a.loadProgress());
  await a.resumeContinue();
  const st=a.state();
  assert.equal(st.cur,70); assert.equal(st.answered,71); assert.equal(st.isPaid,true);
  assert.equal(st.qv,'P2.0'); assert.equal(st.sv,'2026-12-22-t10');
  assert.equal(st.run,'run-a'); assert.equal(st.consent,true); assert.equal(st.age,'senior');   // 회차, 동의, 연령대는 처음 것 그대로
  assert.deepEqual(log.shown,['sq']); assert.equal(log.renders,1);
  assert.notEqual(a.QS[93].t,now94); assert.notEqual(a.QS[70].t,now71);
  assert.equal(a.QS[70].t,'계절에 따라 컬러 포인트를 바꾸는 것(봄=핑크, 겨울=딥 블루)을 해보고 싶다.');   // 돌아와서 처음 보는 71번 문항
  assert.equal(a.QS[93].t,'함께 사는 사람과 인테리어 취향이 다르다면, 내 취향을 조금 양보하고 맞춰 갈 수 있다.');
  a.answer(70,2); a.answer(71,2); a.saveProgress();
  assert.equal(JSON.parse(store[KEY]).qv,'P2.0');
  const r=a.buildResponses();
  assert.equal(r.v,'P2.0'); assert.equal(r.sv,'2026-12-22-t10');
  assert.equal(r.items.length,144); assert.equal(r.items.filter(x=>x[0].startsWith('P3-')).length,0);
  assert.equal(r.items[70][0],'P1-071'); assert.equal(r.items[93][0],'P2-094');
});

test('결제 확인이 되지 않으면 이어가지 않고 문항 세트도 바꾸지 않는다', async()=>{
  const store={[KEY]:JSON.stringify(progress())}; const {a,log,ctx}=loadFlow(store); a.login({id:UID});
  ctx.__entitled=false;
  a.showResumeModal(a.loadProgress());
  await a.resumeContinue();
  assert.deepEqual(log.shown,['sp']); assert.equal(a.state().qv,'P2.1'); assert.equal(a.state().isPaid,false); assert.equal(log.toasts.length,1);
});

test('처음부터 새로 시작하거나 새로 검사를 시작하면 지금 세트(P2.1)를 쓴다', async()=>{
  { const store={[KEY]:JSON.stringify(progress())}; const {a}=loadFlow(store); a.login({id:UID});
    a.showResumeModal(a.loadProgress()); a.resumeRestart();
    assert.equal(KEY in store,false); assert.equal(a.state().qv,'P2.1'); }
  { const store={[KEY]:JSON.stringify(progress())}; const {a}=loadFlow(store); a.login({id:UID});
    a.showResumeModal(a.loadProgress()); await a.resumeContinue(); assert.equal(a.state().qv,'P2.0');
    const p21=a.QS[93].t; a.beginQuiz(true);                                    // 이어 하다가 처음부터 다시 시작
    const st=a.state(); assert.equal(st.qv,'P2.1'); assert.equal(st.sv,'2026-12-24-t10'); assert.equal(st.cur,0); assert.equal(st.answered,0);
    assert.notEqual(a.QS[93].t,p21); assert.equal(a.QS[93].t,'함께 사는 사람과 취향이 다르면 내 취향을 접고 맞추는 편이다.');
    a.setRun('run-b'); a.answer(0,1); a.saveProgress(); assert.equal(JSON.parse(store[KEY]).qv,'P2.1');
    const r=a.buildResponses(); assert.equal(r.v,'P2.1'); assert.equal(r.sv,'2026-12-24-t10'); assert.equal(r.items[0][0],'P3-001'); }
});

test('저장할 때는 응답 원본에 적힌 세트와 채점 버전을 쓴다(나중에 다시 저장해도 응답한 세트가 남게)', ()=>{
  assert.match(page,/quiz_version: \(responses&&responses\.v\)\|\|_qv, scoring_version: \(responses&&responses\.sv\)\|\|_sv,/);
  assert.equal((page.match(/quiz_version:/g)||[]).length,1);
  // 화면 코드가 버전 상수를 직접 적어 넣는 곳은 정의와 useItemSet뿐이어야 한다
  const body=page.slice(page.indexOf('function useItemSet('));
  const uses=(body.slice(body.indexOf('\n}\n')).match(/\b(?:QUIZ|SCORING)_VERSION\b/g)||[]);
  // useItemSet(QUIZ_VERSION) 두 번(새로 시작, 다시 하기), 임시 저장 확인 한 번, 주석 한 번
  assert.deepEqual(uses.sort(),['QUIZ_VERSION','QUIZ_VERSION','QUIZ_VERSION','SCORING_VERSION']);
});

test('영어판에도 이전 세트가 영어 문구로 들어 있다', ()=>{
  const en=fs.readFileSync(path.join(__dirname,'..','en','skopos_premium_quiz.html'),'utf8').replace(/\r\n/g,'\n');
  const i=en.indexOf('const LEGACY_SETS={'); assert.ok(i>0);
  const block=en.slice(i,en.indexOf('let _qv=',i));
  assert.equal(/[\u3130-\u318F\uAC00-\uD7AF]/.test(block.replace(/\/\/.*$/gm,'')),false,'이전 세트 문구에 한글이 남아 있다');
  const ctx=vm.createContext({});
  vm.runInContext(block+'globalThis.L=LEGACY_SETS;',ctx);
  const it=ctx.L['P2.0'].items;
  assert.equal(Object.values(it).filter(x=>x.t).length,21);
  assert.equal(it[71].t,'I would like to try changing color accents with the seasons (pink in spring, deep blue in winter).');
  assert.match(en,/data\.qv !== QUIZ_VERSION && !LEGACY_SETS\[data\.qv\]/);
  assert.match(en,/useItemSet\(_pendingResume\.qv\);/);
});
