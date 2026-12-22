// 채점 보정값 점검 (2026-12-22)
// 1) "그렇다"를 자주 고르는 응답 습관이 유형과 영역 순위를 좌우하지 않는지
// 2) 누구와 사는지를 묻는 문항이 유형을 좌우하지 않는지
// 3) 고정 응답의 결과가 사이트 코드와 따로 만든 계산(시뮬레이션 엔진)으로 낸 값과 같은지
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const page = fs.readFileSync(path.join(__dirname,'..','skopos_premium_quiz.html'),'utf8').replace(/\r\n/g,'\n');
const between=(a,b)=>{const i=page.indexOf(a),j=page.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return page.slice(i,j);};
const constant=n=>{const a=page.indexOf('const '+n+'=[');assert.ok(a>=0,n);return page.slice(a,page.indexOf('\n];',a)+3);};

function loadPremium(){
  const ctx=vm.createContext({Math});
  vm.runInContext(constant('SECS')+constant('QS')+constant('TYPES')+'let ans={},elapsed=0;'+
    between('function krText(','\n}\n')+'\n}\n'+
    between('// 영역 점수 내림차순.','function show(id)')+
    between('function recordAns(','function selectOpt(')+
    between('const SEC_ITEM_DIR','// ── LOADING')+
    'globalThis.api={QS,TYPES,SECS,CAL,HOUSEHOLD_ITEMS,recordAns,compute,bySecScore,reset(){ans={};}};',ctx);
  return ctx.api;
}

// 재현 가능한 난수
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
// 척도 답을 정해진 확률(매우 그렇다, 그렇다, 보통, 아니다, 전혀 아니다)로, 선택형은 무작위로 고른 응답. -1은 시간 초과.
function sample(a,r,p,missEvery){
  return a.QS.map((q,i)=>{
    if(missEvery&&i%missEvery===7) return -1;
    if(q.type==='scale'){ const x=r(); let c=0; for(let j=0;j<5;j++){ c+=p[j]; if(x<c) return j; } return 4; }
    return Math.floor(r()*q.o.length);
  });
}
function score(a,resp){ a.reset(); resp.forEach((k,i)=>{ if(k>=0) a.recordAns(i,k); }); return a.compute(); }
function order(a,res){
  return a.SECS.map((sec,i)=>({sec,originalIndex:i,val:res.scores[sec.label]})).sort(a.bySecScore(res.type)).map(x=>x.sec.key);
}
const AGREE=[.30,.40,.20,.07,.03], DISAGREE=[.03,.07,.20,.40,.30];

test('보정값과 가구 형태 문항 번호가 정해 둔 값과 같다', ()=>{
  const a=loadPremium();
  assert.deepEqual({...a.CAL},{shift:0.75,own:1,household:0.25,level:0.5,kappa:10,nRef:10});
  assert.deepEqual([...a.HOUSEHOLD_ITEMS],[72,78,92,95,96,98,103,104]);
  // 문항 순서가 바뀌면 번호도 고쳐야 한다. 번호가 가리키는 문항을 낱말로 확인한다.
  const words={72:'평일 아침',78:'저녁',92:'이상적인 집의 형태',95:'거실',96:'아이',98:'가족·파트너',103:'가족과 함께 식사',104:'다이닝'};
  for(const [qi,w] of Object.entries(words)) assert.ok(a.QS[qi].t.replace(/\[\[\/?\w+\]\]/g,'').includes(w),`${qi}번 문항: ${a.QS[qi].t}`);
});

test('"그렇다"를 자주 고르는 응답 4,000명에서도 12유형이 모두 5%~12%, 상위 4개 유형 합이 45% 미만', ()=>{
  const a=loadPremium(), r=rng(7), N=4000, d={};
  for(let i=0;i<N;i++){ const id=score(a,sample(a,r,AGREE)).type.id; d[id]=(d[id]||0)+1; }
  assert.equal(Object.keys(d).length,12);
  const ps=Object.entries(d).map(([id,c])=>[id,c/N*100]);
  for(const [id,p] of ps) assert.ok(p>=5&&p<=12,`${id} ${p.toFixed(1)}%`);
  const top4=ps.map(x=>x[1]).sort((x,y)=>y-x).slice(0,4).reduce((x,y)=>x+y,0);
  assert.ok(top4<45,`상위 4개 합 ${top4.toFixed(1)}%`);
});

test('응답 습관만으로 "함께 사는 방식"이 꼴찌나 1위로 몰리지 않는다 (각 8%~18%)', ()=>{
  const a=loadPremium(), N=3000;
  let last=0, r=rng(21);
  for(let i=0;i<N;i++){ const res=score(a,sample(a,r,AGREE)); if(order(a,res)[7]==='social') last++; }
  let first=0; r=rng(22);
  for(let i=0;i<N;i++){ const res=score(a,sample(a,r,DISAGREE)); if(order(a,res)[0]==='social') first++; }
  const pl=last/N*100, pf=first/N*100;
  assert.ok(pl>=8&&pl<=18,`긍정 경향에서 꼴찌 ${pl.toFixed(1)}%`);
  assert.ok(pf>=8&&pf<=18,`부정 경향에서 1위 ${pf.toFixed(1)}%`);
});

test('모든 척도 문항에 같은 답을 하면 8개 영역 점수가 모두 같다', ()=>{
  const a=loadPremium(), r=rng(5);
  const choice=a.QS.map(q=>q.type==='scale'?0:Math.floor(r()*q.o.length));
  for(const [idx,expected] of [[0,75],[2,50],[4,25]]){
    const res=score(a,a.QS.map((q,i)=>q.type==='scale'?idx:choice[i]));
    for(const s of a.SECS) assert.equal(res.scores[s.label],expected,`${s.label} (답 ${idx})`);
    assert.ok(a.TYPES.some(t=>t.id===res.type.id));
  }
});

test('가구 형태 문항 8개만 바꿨을 때 유형이 달라지는 응답자가 절반 미만', ()=>{
  const a=loadPremium(), r=rng(88), N=1500;
  // 혼자, 둘, 아이 있는 가족으로 답한 경우 (문항 번호: 답 번호)
  const SIT=[{92:0,95:0,96:4,98:1,103:3,104:3,72:0,78:0},{92:1,95:1,96:3,98:2,103:2,104:1,72:3,78:0},{92:2,95:2,96:0,98:0,103:0,104:0,72:2,78:2}];
  let diff=0;
  for(let i=0;i<N;i++){
    const base=sample(a,r,AGREE);
    const ids=SIT.map(set=>{ const x=base.slice(); for(const qi in set) x[qi]=set[qi]; return score(a,x).type.id; });
    if(new Set(ids).size>1) diff++;
  }
  const p=diff/N*100;
  assert.ok(p<50,`유형이 달라진 응답자 ${p.toFixed(1)}%`);
});

test('고정 응답 5건의 유형과 영역 점수가 따로 만든 계산과 같다', ()=>{
  const a=loadPremium();
  const cases=[
    {seed:101,p:[.2,.2,.2,.2,.2],miss:0,type:'nature_earth',scores:[38,53,86,41,31,38,51,51]},
    {seed:202,p:AGREE,miss:0,type:'luxe_gallery',scores:[68,65,67,60,54,63,75,57]},
    {seed:303,p:DISAGREE,miss:0,type:'cozy_family',scores:[38,35,45,45,23,37,33,40]},
    {seed:404,p:[.45,.40,.10,.04,.01],miss:13,type:'minimal_grid',scores:[68,73,71,66,64,70,65,62]},
    {seed:505,p:[.05,.15,.60,.15,.05],miss:0,type:'sanctuary_deep',scores:[45,51,56,34,51,47,56,48]},
  ];
  for(const c of cases){
    const res=score(a,sample(a,rng(c.seed),c.p,c.miss));
    assert.equal(res.type.id,c.type,`seed ${c.seed}`);
    // Array.from: 사이트 코드는 별도 실행 환경(vm)에서 돌므로 그 안에서 만든 배열을 이쪽 배열로 옮겨 비교한다
    assert.deepEqual(Array.from(a.SECS,s=>res.scores[s.label]),c.scores,`seed ${c.seed}`);
  }
});

test('시간 초과가 섞이거나 응답이 없어도 유형과 0~100 정수 점수가 나온다', ()=>{
  const a=loadPremium(), r=rng(31);
  const check=res=>{
    assert.ok(a.TYPES.some(t=>t.id===res.type.id));
    for(const t of a.TYPES) assert.ok(Number.isFinite(res.typeScores[t.id]),t.id);
    for(const s of a.SECS){ const v=res.scores[s.label]; assert.ok(Number.isInteger(v)&&v>=0&&v<=100,`${s.label} ${v}`); }
  };
  for(let n=0;n<200;n++){
    const resp=sample(a,r,[.2,.2,.2,.2,.2]);
    for(let k=0;k<(n%40);k++) resp[Math.floor(r()*resp.length)]=-1;
    check(score(a,resp));
  }
  check(score(a,a.QS.map(()=>-1)));
  check(score(a,a.QS.map(q=>q.type==='scale'?-1:0)));
});
