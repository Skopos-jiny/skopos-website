// 채점 안정성 점검 (2026-12-03)
// 1) 정밀검사 유형 판정: 무작위 응답에서 10유형이 고르게 나오는지 (합성 표준화. 2026-12-22 개편으로 12유형에서 10유형)
// 2) 정밀검사 영역 동점 정렬: 동점이면 유형 대표 프로파일이 높은 영역이 앞, 그다음 영역 순서
// 3) 인테리어 검사: 동점이면 "매우 그렇다"가 많은 영역이 앞, 무작위 응답에서 1위가 한 영역에 쏠리지 않는지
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
    'globalThis.api={QS,TYPES,SECS,recordAns,compute,bySecScore,reset(){ans={};}};',ctx);
  return ctx.api;
}

// 재현 가능한 난수
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}

test('정밀검사: 무작위 응답 6,000명에서 10유형이 모두 7%~14% 안에 분포', ()=>{
  const a=loadPremium(), r=rng(7), N=6000, d={};
  for(let i=0;i<N;i++){
    a.reset();
    a.QS.forEach((q,qi)=>a.recordAns(qi,Math.floor(r()*(q.type==='scale'?5:q.o.length))));
    const id=a.compute().type.id; d[id]=(d[id]||0)+1;
  }
  assert.equal(a.TYPES.length,10);
  assert.equal(Object.keys(d).length,10);
  for(const [id,c] of Object.entries(d)){
    const p=c/N*100;
    assert.ok(p>=7&&p<=14,`${id} ${p.toFixed(1)}%`);
  }
});

test('정밀검사: 같은 응답이면 항상 같은 유형', ()=>{
  const a=loadPremium(), r=rng(11);
  const resp=a.QS.map(q=>Math.floor(r()*(q.type==='scale'?5:q.o.length)));
  const run=()=>{a.reset();resp.forEach((k,i)=>a.recordAns(i,k));return a.compute().type.id;};
  assert.equal(run(),run());
});

test('정밀검사: 영역 동점이면 유형 대표 프로파일이 높은 영역이 먼저', ()=>{
  const a=loadPremium();
  const t=a.TYPES.find(x=>x.bars&&Object.keys(x.bars).length>=2);
  // 유형 대표 프로파일이 가장 높은 영역과 가장 낮은 영역을 같은 점수로 둔다
  const withBar=a.SECS.map((s,i)=>({i,v:t.bars[s.legacyLabel]})).filter(x=>typeof x.v==='number').sort((x,y)=>y.v-x.v);
  const hi=withBar[0].i, lo=withBar[withBar.length-1].i;
  const items=a.SECS.map((sec,i)=>({sec,originalIndex:i,val:(i===hi||i===lo)?70:40}));
  // 낮은 쪽을 앞에 둔 순서로 넣어도 결과는 높은 쪽이 먼저
  items.sort((x,y)=>(x.originalIndex===lo?-1:0)-(y.originalIndex===lo?-1:0));
  const sorted=items.slice().sort(a.bySecScore(t));
  assert.equal(sorted[0].originalIndex,hi);
  assert.equal(sorted[1].originalIndex,lo);
  // 대표 프로파일에 없는 영역끼리 동점이면 원래 영역 순서
  const rest=sorted.slice(2).map(x=>x.originalIndex);
  const restNoBar=rest.filter(i=>typeof t.bars[a.SECS[i].legacyLabel]!=='number');
  assert.deepEqual(restNoBar,restNoBar.slice().sort((x,y)=>x-y));
});

test('정밀검사: 라벨만 있는 공유 카드 항목도 같은 순서로 정렬', ()=>{
  const a=loadPremium();
  const t=a.TYPES[0];
  const byIndex=a.SECS.map((sec,i)=>({sec,originalIndex:i,val:50})).sort(a.bySecScore(t)).map(x=>x.sec.label);
  const byLabel=a.SECS.map(sec=>({label:sec.label,val:50})).sort(a.bySecScore(t)).map(x=>x.label);
  assert.deepEqual(byLabel,byIndex);
});

function loadInterior(){
  const src=fs.readFileSync(path.join(__dirname,'..','functions','api','interior-beta.js'),'utf8');
  const html=JSON.parse(src.match(/^const content = (".*");$/m)[1]);
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
  const code=scripts.find(s=>s.includes('function score(answers'));
  const ctx={module:{exports:{}}}; ctx.globalThis=ctx; vm.createContext(ctx); vm.runInContext(code,ctx);
  return ctx.module.exports;
}

test('인테리어: 평균이 같으면 "매우 그렇다"가 더 많은 영역이 먼저', ()=>{
  const M=loadInterior();
  const a={}; M.questions.forEach(q=>a[q.id]={raw:3});
  const fwd=d=>M.questions.filter(q=>q.dimension===d&&q.kind!=='current'&&!q.reverse);
  const s=fwd('sensory'), r=fwd('restore');
  a[s[0].id].raw=4; a[s[1].id].raw=4;   // 감각: 그렇다 2개 (+2)
  a[r[0].id].raw=5;                     // 쉼: 매우 그렇다 1개 (+2)
  const b=M.brief(a);
  assert.equal(b.ranked[0].score,b.ranked[1].score);
  assert.equal(b.ranked[0].id,'restore');
  assert.equal(b.ranked[1].id,'sensory');
  assert.equal(b.results.find(x=>x.id==='restore').rank,1);
});

test('인테리어: 무작위 응답 8,000명에서 1위 영역이 한쪽에 쏠리지 않음 (각 10.5%~14.5%)', ()=>{
  const M=loadInterior(), r=rng(3), N=8000, top={};
  for(let i=0;i<N;i++){
    const a={}; M.questions.forEach(q=>a[q.id]={raw:1+Math.floor(r()*5)});
    const id=M.brief(a).ranked[0].id; top[id]=(top[id]||0)+1;
  }
  for(const [id,c] of Object.entries(top)){
    const p=c/N*100;
    assert.ok(p>=10.5&&p<=14.5,`${id} ${p.toFixed(1)}%`);
  }
});
