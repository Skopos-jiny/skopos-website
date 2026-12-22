// 문항 2차 개정 점검 (2026-12-22): 표기와 문구, 유형 판정 재료(태그), 영역 점수 구성
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const page = fs.readFileSync(path.join(__dirname,'..','skopos_premium_quiz.html'),'utf8').replace(/\r\n/g,'\n');
const constant=n=>{const a=page.indexOf('const '+n+'=[');assert.ok(a>=0,n);return page.slice(a,page.indexOf('\n];',a)+3);};
const ctx=vm.createContext({});
const dirSrc=page.slice(page.indexOf('const SEC_ITEM_DIR={'),page.indexOf('\n};',page.indexOf('const SEC_ITEM_DIR={'))+3);
vm.runInContext(constant('SECS')+constant('QS')+constant('TYPES')+dirSrc+'globalThis.api={QS,SECS,TYPES,SEC_ITEM_DIR};',ctx);
const {QS,SECS,TYPES,SEC_ITEM_DIR}=JSON.parse(JSON.stringify(ctx.api));
const Q=n=>QS[n-1];
// 문항 n에서 태그가 붙은 곳을 모두 모은다: 척도는 답 쪽(A, D 등), 선택형은 보기 번호
function tagSources(tag){
  const out=[];
  QS.forEach((q,i)=>{
    if(q.type==='scale'){ for(const side of Object.keys(q.keys)) if(q.keys[side]&&q.keys[side][tag]) out.push((i+1)+side); }
    else q.o.forEach((o,j)=>{ if(o.g&&o.g[tag]) out.push((i+1)+'#'+(j+1)); });
  });
  return out;
}

test('문항은 144개(척도 99, 선택형 45)이고 영역마다 18개씩이다', ()=>{
  assert.equal(QS.length,144);
  assert.equal(QS.filter(q=>q.type==='scale').length,99);
  for(let a=0;a<8;a++) assert.equal(QS.filter(q=>q.s===a).length,18,SECS[a].label);
  for(const q of QS.filter(x=>x.type==='choice')) assert.equal(q.o.length,4,q.t);
});

test('표기: 더하기 기호 띄어쓰기, 물음표, 겹친 낱말', ()=>{
  QS.forEach((q,i)=>{
    const texts=[q.t].concat(q.type==='choice'?q.o.map(o=>o.l):[]);
    for(const t of texts){
      assert.ok(!/\S\+|\+\S/.test(t),`${i+1}번 더하기 기호: ${t}`);       // "소파 + TV"처럼 양쪽을 띄운다
      assert.ok(!/ {2,}/.test(t),`${i+1}번 겹친 빈칸`);
      assert.ok(!/[\u2014\u2013]/.test(t),`${i+1}번 줄표`);
    }
    if(q.type==='choice') assert.match(q.t,/\?$/,`${i+1}번 선택형 문항은 물음표로 끝난다`);
    else assert.match(q.t,/다\.$/,`${i+1}번 척도 문항은 "~다."로 끝난다`);
    assert.ok(!(q.t.includes('캔들')&&q.t.includes('향초')),`${i+1}번 캔들과 향초는 같은 말`);
  });
});

test('문구: 승인된 개정 문구가 들어가 있다 (대표 문항)', ()=>{
  const want={
    4:'까슬하거나 차가운 소재가 살에 닿으면 금방 신경이 쓰인다.',
    13:'카페나 식당에서 조명·소음·온도 때문에 자리를 옮기거나 일찍 나오는 편이다.',
    18:'카페에서는 사람이 오가는 자리보다 벽을 등진 조용한 구석 자리를 먼저 찾는다.',
    20:'물건이 조금 나와 있어야 오히려 사람 사는 집 같아 편하다.',
    43:'조명은 밝기만큼 생김새도 따져서 고른다.',
    46:'벼룩시장이나 중고 가게에서 오래된 물건을 구경하는 일이 즐겁다.',
    52:'장식용 소품은 되도록 두지 않는 편이 좋다.',
    72:'대리석이나 벨벳처럼 묵직하고 고급스러운 소재에 끌린다.',
    82:'집에서 가장 공들이고 싶은 시간은?',
    102:'손님에게 집을 보여줄 때 가장 신경 쓰이는 것은?',
    120:'10년 뒤 내 집에서 가장 바라는 장면은?',
    124:'집은 취향을 드러내는 곳이라기보다 무난하고 깔끔하면 되는 곳이다.',
    142:'조명이나 가구 배치가 조금만 달라져도 쉬는 느낌이 크게 달라진다.',
  };
  for(const [n,t] of Object.entries(want)) assert.equal(Q(+n).t,t,n+'번');
  assert.deepEqual(Q(51).o.map(o=>o.l),['손이 덜 가는 말린 꽃','철마다 바꾸는 생화','오래 키우는 화분','따로 두지 않는다']);
  assert.equal(Q(51).t,'집에 두는 꽃과 식물은 어느 쪽이 좋은가요?');
  assert.equal(new Set(Q(132).o.map(o=>o.l)).size,4);
  assert.ok(!Q(132).o.some(o=>o.l.includes('핸드폰')));
});

test('문구: 일반론("~다고 생각한다", "~해 보인다")과 겪은 적("~한 적이 있다")으로 끝나는 문항이 고친 문항에 남아 있지 않다', ()=>{
  for(const n of [9,33,35,43,59,63,69,72,125,13,142]){
    assert.doesNotMatch(Q(n).t,/다고 생각한다\.$|보인다\.$|적이 있다\.$|경험이 있다\.$/,n+'번: '+Q(n).t);
  }
});

test('반대 뜻 문항은 부정 표현으로 끝나지 않는다 ("아니다"로 답할 때 이중 부정이 되지 않게)', ()=>{
  const rev=[];
  for(const a of Object.keys(SEC_ITEM_DIR)) for(const [i,d] of Object.entries(SEC_ITEM_DIR[a])) if(d<0) rev.push(+i+1);
  assert.equal(rev.length,12);
  for(const n of rev) assert.doesNotMatch(Q(n).t,/않는다\.$|않다\.$|없다\.$|아니다\.$/,n+'번: '+Q(n).t);
});

test('유형 판정 재료: 태그가 문항 내용과 어긋나던 곳을 뺐다', ()=>{
  // 줄 맞춤(grid)은 가구 배치가 어긋나면 거슬린다는 19번에만 붙는다
  assert.deepEqual(tagSources('grid'),['19A']);
  // 눈에 보이는 정돈(visual)은 6번 보기 4(어수선함, 색깔 충돌)에만 붙는다
  assert.deepEqual(tagSources('visual'),['6#4']);
  // 트인 공간(open): 사람이 드나드는 집을 묻는 보기와 문항에는 붙지 않는다
  for(const s of ['93#4','96#3','100A']) assert.ok(!tagSources('open').includes(s),s);
  assert.deepEqual(tagSources('open'),['23A','24A','36A','85#4']);
  // 자유로움(free): 물건을 줄이겠다는 보기에는 붙지 않는다
  for(const s of ['28#4','54#4']) assert.ok(!tagSources('free').includes(s),s);
  // 자연광(light): 빛이 불편하다는 보기에는 붙지 않는다
  for(const s of ['6#1','14#2']) assert.ok(!tagSources('light').includes(s),s);
  assert.equal(tagSources('light').length,5);
  assert.ok(!tagSources('luxe').includes('23A'));
  assert.ok(!tagSources('quality').includes('113D'));
  assert.ok(!tagSources('natural_n').includes('18D'));
  // 물건을 줄이겠다는 보기는 깔끔 정돈형 재료(minimal_m)만 남는다
  assert.deepEqual(Q(28).o[3].g,{minimal_m:2});
  assert.deepEqual(Q(54).o[3].g,{minimal_m:3});
});

test('영역 점수 구성: 동선·정리 욕구 9문항(133번, 143번 포함), 함께 사는 방식에서 95번 제외', ()=>{
  const count=a=>Object.keys(SEC_ITEM_DIR[a]).length;
  assert.deepEqual([0,1,2,3,4,5,6,7].map(count),[14,9,11,11,11,11,9,9]);
  assert.equal(SEC_ITEM_DIR[1][132],1); assert.equal(SEC_ITEM_DIR[1][142],1);
  assert.equal(SEC_ITEM_DIR[5][94],undefined);
  // 한 문항이 두 영역 점수에 함께 들어가지 않고, 영역 점수에는 척도 문항만 쓴다
  const seen=new Set();
  for(const a of Object.keys(SEC_ITEM_DIR)) for(const i of Object.keys(SEC_ITEM_DIR[a])){
    assert.ok(!seen.has(i),'겹침 '+(+i+1)); seen.add(i);
    assert.equal(QS[+i].type,'scale',(+i+1)+'번');
  }
  // 다른 영역의 문항을 빌려 쓰는 곳은 133번, 143번 두 곳뿐이다
  const borrowed=[];
  for(const a of Object.keys(SEC_ITEM_DIR)) for(const i of Object.keys(SEC_ITEM_DIR[a])) if(QS[+i].s!==+a) borrowed.push(+i+1);
  assert.deepEqual(borrowed.sort((x,y)=>x-y),[133,143]);
});

test('유형마다 판정 재료가 붙은 곳이 충분하다 (가장 적은 유형도 30곳 이상)', ()=>{
  for(const t of TYPES){
    let n=0;
    QS.forEach(q=>{
      if(q.type==='scale'){ for(const side of Object.keys(q.keys)){ const g=q.keys[side]||{}; if(Object.keys(t.weight).some(k=>g[k])) n++; } }
      else q.o.forEach(o=>{ if(Object.keys(t.weight).some(k=>o.g&&o.g[k])) n++; });
    });
    assert.ok(n>=30,`${t.plain}: ${n}곳`);
  }
});
