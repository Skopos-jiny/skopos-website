// 채점 보정값 점검 (2026-12-22, 같은 날 10유형 개편과 문항 2차 개정에 맞춰 기준값 갱신. 2026-12-24 문항 3차 개정에 맞춰 다시 갱신)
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
  const words={72:'평일 아침',78:'저녁 시간',92:'이상적인 집의 형태',95:'거실',96:'아이',98:'누군가와 집에서',103:'식사는 혼자보다',104:'다이닝'};
  for(const [qi,w] of Object.entries(words)) assert.ok(a.QS[qi].t.replace(/\[\[\/?\w+\]\]/g,'').includes(w),`${qi}번 문항: ${a.QS[qi].t}`);
});

// 4,000명으로는 표본 오차가 ±0.5%p쯤이라 가장 많은 유형(깔끔 정돈형, 12~13%)이 난수에 따라 14%에 닿는다. 12,000명으로 재서 기준(7%~14%)은 그대로 둔다.
test('"그렇다"를 자주 고르는 응답 12,000명에서도 10유형이 모두 7%~14%, 상위 4개 유형 합이 50% 미만', ()=>{
  const a=loadPremium(), r=rng(7), N=12000, d={};
  for(let i=0;i<N;i++){ const id=score(a,sample(a,r,AGREE)).type.id; d[id]=(d[id]||0)+1; }
  assert.equal(Object.keys(d).length,10);
  const ps=Object.entries(d).map(([id,c])=>[id,c/N*100]);
  for(const [id,p] of ps) assert.ok(p>=7&&p<=14,`${id} ${p.toFixed(1)}%`);
  const top4=ps.map(x=>x[1]).sort((x,y)=>y-x).slice(0,4).reduce((x,y)=>x+y,0);
  assert.ok(top4<50,`상위 4개 합 ${top4.toFixed(1)}%`);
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

test('고정 응답 5건의 유형, 그다음으로 가까운 유형, 점수 차이, 영역 점수가 따로 만든 계산과 같다', ()=>{
  const a=loadPremium();
  // 기대값은 사이트 코드와 별개로 만든 시뮬레이션 엔진(개편 설계: P2.1 문항과 10유형 판정 재료)에서 낸 값
  // 2026-12-24 문항 3차 개정(문구 21문항, 판정 재료 5곳)에 맞춰 갱신. 영역 점수는 영역 구성이 그대로라 같다.
  const cases=[
    {seed:101,p:[.2,.2,.2,.2,.2],miss:0,type:'artistic_indie',second:'nature_earth',margin:0.1595,scores:[38,45,77,36,34,40,50,45]},
    {seed:202,p:AGREE,miss:0,type:'luxe_gallery',second:'nature_earth',margin:0.4758,scores:[68,73,72,65,57,65,70,52]},
    {seed:303,p:DISAGREE,miss:0,type:'cozy_family',second:'artistic_wild',margin:0.7631,scores:[42,32,45,40,26,40,38,30]},
    {seed:404,p:[.45,.40,.10,.04,.01],miss:13,type:'nature_earth',second:'luxe_gallery',margin:0.0822,scores:[65,67,68,63,64,68,61,63]},
    {seed:505,p:[.05,.15,.60,.15,.05],miss:0,type:'sanctuary_deep',second:'nature_earth',margin:0.7003,scores:[49,48,55,44,53,47,56,48]},
  ];
  for(const c of cases){
    const res=score(a,sample(a,rng(c.seed),c.p,c.miss));
    assert.equal(res.type.id,c.type,`seed ${c.seed}`);
    assert.equal(res.second.id,c.second,`seed ${c.seed} 2순위`);
    assert.equal(res.rank[0],c.type); assert.equal(res.rank[1],c.second); assert.equal(res.rank.length,10);
    assert.ok(Math.abs(res.margin-c.margin)<0.0001,`seed ${c.seed} 점수 차이 ${res.margin}`);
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

test('유형은 10가지이고, 합쳐진 두 쌍과 판정 재료가 정해 둔 것과 같다', ()=>{
  const a=loadPremium();
  assert.deepEqual(Array.from(a.TYPES,t=>t.id),['sanctuary_deep','nature_forest','nature_earth','luxe_royal','luxe_gallery','artistic_wild','artistic_indie','minimal_pure','cozy_hearth','cozy_family']);
  const w=id=>({...a.TYPES.find(t=>t.id===id).weight});
  assert.deepEqual(w('sanctuary_deep'),{sensory_low:1,restore:1,solo:1});
  assert.deepEqual(w('minimal_pure'),{control:1,minimal_m:1,function:1,visual:1,grid:1,organised:1,blank:1});
  assert.deepEqual(w('luxe_gallery'),{display:2,art:1,aesthetic:1});
  assert.deepEqual(w('artistic_wild'),{bold:2,free:2,art:1});
  assert.deepEqual(w('artistic_indie'),{vintage:2,story:2,identity:1});
  assert.deepEqual(w('cozy_family'),{family:1,social_s:1});
  // 합치지 않기로 한 두 그룹: 세 유형은 판정 재료가 그대로이고, 함께하는 공간형(위)은 식물 관리 문항 하나(routine)만 뺐다
  assert.deepEqual(w('nature_forest'),{natural_n:1,open:1,light:1});
  assert.deepEqual(w('nature_earth'),{earth:1,material:1,quality:1});
  assert.deepEqual(w('cozy_hearth'),{warmth:1,cozy:1,intimacy:1});
  assert.equal(a.TYPES.find(t=>t.id==='minimal_pure').plain,'깔끔 정돈형');
  assert.equal(a.TYPES.find(t=>t.id==='sanctuary_deep').plain,'고요한 회복형');
  // 유형 판정에 쓰는 태그는 모두 문항 어딘가에 실제로 달려 있어야 한다
  const tags=new Set();
  a.QS.forEach(q=>{ if(q.type==='scale'){ Object.keys(q.keys.A||{}).forEach(k=>tags.add(k)); Object.keys(q.keys.D||{}).forEach(k=>tags.add(k)); } else q.o.forEach(o=>Object.keys(o.g||{}).forEach(k=>tags.add(k))); });
  for(const t of a.TYPES) for(const k of Object.keys(t.weight)) assert.ok(tags.has(k),`${t.id} ${k}`);
});

test('한 주제가 뚜렷한 응답은 그 주제의 유형으로 판정된다 (정리·비움은 깔끔 정돈형, 혼자 조용히는 고요한 회복형)', ()=>{
  const a=loadPremium();
  // 주제 태그가 붙은 답을 고르고(척도는 그렇다 쪽, 선택형은 그 태그가 가장 큰 보기), 나머지는 "그렇다"를 조금 더 자주 고르는 습관대로 답한 응답
  const theme=(tags,r)=>{
    const T=new Set(tags), sum=g=>Object.entries(g||{}).reduce((x,[k,v])=>x+(T.has(k)?v:0),0);
    return a.QS.map(q=>{
      if(q.type==='scale'){
        const up=sum(q.keys.A), down=sum(q.keys.D);
        if(up>down) return r()<0.5?0:1;
        if(down>up) return r()<0.5?4:3;
        const x=r(); let c=0; const p=[.22,.33,.25,.13,.07]; for(let j=0;j<5;j++){ c+=p[j]; if(x<c) return j; } return 4;
      }
      let best=-1,bv=0; q.o.forEach((o,i)=>{ const v=sum(o.g); if(v>bv){ bv=v; best=i; } });
      return best>=0?best:Math.floor(r()*q.o.length);
    });
  };
  const cases=[[['control','grid','organised'],'minimal_pure'],[['minimal_m','blank','visual'],'minimal_pure'],[['solo','sensory_low'],'sanctuary_deep'],[['restore'],'sanctuary_deep'],
               [['family','social_s'],'cozy_family'],[['cozy','warmth'],'cozy_hearth'],[['natural_n'],'nature_forest'],[['earth','material'],'nature_earth'],[['luxe'],'luxe_royal'],[['display'],'luxe_gallery'],[['bold','free'],'artistic_wild'],[['vintage','story'],'artistic_indie']];
  for(const [tags,expected] of cases){
    const r=rng(909); let hit=0; const N=200;
    for(let i=0;i<N;i++) if(score(a,theme(tags,r)).type.id===expected) hit++;
    assert.ok(hit/N>=0.9,`${tags.join('+')} → ${expected} ${(hit/N*100).toFixed(0)}%`);
  }
});

test('영역마다 반대 뜻 문항이 하나 이상 있고, 반대로 답하면 그 영역 점수가 내려간다', ()=>{
  const a=loadPremium();
  const dir=vm.runInNewContext(between('const SEC_ITEM_DIR=','\n};')+'\n};SEC_ITEM_DIR');
  a.SECS.forEach((sec,i)=>{
    const rev=Object.entries(dir[i]).filter(([,d])=>d<0).map(([qi])=>+qi);
    assert.ok(rev.length>=1,`${sec.label}: 반대 뜻 문항 없음`);
    for(const qi of rev) assert.equal(a.QS[qi].type,'scale',`${qi}`);
    // 모든 척도 문항에 "보통"으로 답한 상태에서 반대 뜻 문항 하나만 "매우 그렇다"로 바꾸면 그 영역 점수는 올라가지 않는다
    const base=a.QS.map(q=>q.type==='scale'?2:0);
    const before=score(a,base).scores[sec.label];
    const x=base.slice(); x[rev[0]]=0;
    assert.ok(score(a,x).scores[sec.label]<before,`${sec.label} ${rev[0]}번`);
  });
});
