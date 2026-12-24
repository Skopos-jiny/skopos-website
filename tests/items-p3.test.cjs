// 문항 3차 개정 점검 (2026-12-24, 문항 세트 P2.1): 누구나 동의하기 쉬운 문항, 긴 문항, 의견을 묻는 꼴, 어긋난 판정 재료
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const page = fs.readFileSync(path.join(__dirname,'..','skopos_premium_quiz.html'),'utf8').replace(/\r\n/g,'\n');
const constant=n=>{const a=page.indexOf('const '+n+'=[');assert.ok(a>=0,n);return page.slice(a,page.indexOf('\n];',a)+3);};
const ctx=vm.createContext({});
const dirSrc=page.slice(page.indexOf('const SEC_ITEM_DIR={'),page.indexOf('\n};',page.indexOf('const SEC_ITEM_DIR={'))+3);
vm.runInContext(constant('QS')+dirSrc+'globalThis.api={QS,SEC_ITEM_DIR};',ctx);
const {QS,SEC_ITEM_DIR}=JSON.parse(JSON.stringify(ctx.api));
const Q=n=>QS[n-1];
const scale=QS.map((q,i)=>[i+1,q]).filter(x=>x[1].type==='scale');

test('P2.1에서 고친 21문항의 문구', ()=>{
  const want={
    1:'집에서 천장 등을 환하게 켜 두면 긴장이 잘 풀리지 않는다.',
    2:'옆방 TV 소리 같은 작은 생활 소음에도 하던 일이나 쉼이 자주 끊긴다.',
    11:'금속이나 유리보다 나무나 천처럼 따뜻한 소재가 곁에 있어야 쉬어진다.',
    12:'원색이나 강한 색이 많은 공간에서는 오래 머물기 불편하다.',
    29:'가구를 들일 때 생김새보다 지나다닐 길이 넉넉한지를 먼저 따진다.',
    30:'방 하나는 한 가지 용도로만 쓰는 편이 좋다.',
    57:'쿠션, 담요, 러그를 여러 겹 겹쳐 두는 것을 좋아한다.',
    66:'유광 타일이나 크롬처럼 반짝이는 소재보다 무광 소재가 좋다.',
    71:'계절마다 쿠션이나 커튼 색을 바꿔 보고 싶다.',
    94:'함께 사는 사람과 취향이 다르면 내 취향을 접고 맞추는 편이다.',
    95:'집을 꾸밀 때 손님 눈에 어떻게 보일지를 많이 생각한다.',
    98:'집에 방 한구석이라도 나만의 자리가 있어야 숨통이 트인다.',
    103:'다른 사람의 물건이 내 책상이나 옷장에 넘어와 있으면 불편하다.',
    109:'집을 보면 내가 어떤 사람인지 알 수 있었으면 좋겠다.',
    110:'유행하는 것보다 내 취향에 맞는 것만 골라 집에 들인다.',
    112:'인테리어 잡지나 SNS의 집 사진을 자주 찾아본다.',
    115:'다른 데서 아끼더라도 집을 꾸미는 데는 돈을 쓰고 싶다.',
    118:'지금 눈에 띄는 스타일보다 10년 뒤에도 질리지 않을 스타일을 고른다.',
    128:'힘든 날일수록 약속을 줄이고 집에 일찍 들어가고 싶다.',
    130:'집을 꾸민다면 다른 곳보다 잠자리에 먼저 돈과 공을 들이고 싶다.',
    136:'쉬는 날 집에서 아무것도 하지 않고 보내는 시간이 꼭 필요하다.',
  };
  assert.equal(Object.keys(want).length,21);
  for(const [n,t] of Object.entries(want)){ assert.equal(Q(+n).type,'scale',n+'번'); assert.equal(Q(+n).t,t,n+'번'); }
  // 문구가 바뀐 문항 번호 표(P3_ITEMS)가 위 21문항과 같다
  const m=page.match(/const P3_ITEMS=new Set\(\[([^\]]*)\]\)/); assert.ok(m,'P3_ITEMS');
  assert.deepEqual(m[1].split(',').map(Number),Object.keys(want).map(Number));
});

test('척도 문항은 45자를 넘지 않는다 (문항마다 제한 시간이 같으므로 긴 문항은 불리하다)', ()=>{
  for(const [n,q] of scale) assert.ok([...q.t].length<=45,`${n}번 ${[...q.t].length}자: ${q.t}`);
});

test('척도 문항에 의견을 묻는 꼴, 기호 표기, "너무"와 "중 하나"가 남아 있지 않다', ()=>{
  for(const [n,q] of scale){
    assert.doesNotMatch(q.t,/다고 생각한다\.$|해야 한다\.$/,`${n}번 의견을 묻는 꼴: ${q.t}`);
    assert.doesNotMatch(q.t,/[가-힣]=[가-힣]/,`${n}번 기호 표기: ${q.t}`);
    assert.doesNotMatch(q.t,/너무|중 하나다\.$/,`${n}번 누구나 동의하기 쉬운 말: ${q.t}`);
  }
});

test('반대 뜻 문항 12개는 그대로이고 부정 표현으로 끝나지 않는다', ()=>{
  const rev=[];
  for(const a of Object.keys(SEC_ITEM_DIR)) for(const [i,d] of Object.entries(SEC_ITEM_DIR[a])) if(d<0) rev.push(+i+1);
  assert.deepEqual(rev.sort((x,y)=>x-y),[16,20,52,62,86,98,101,103,106,107,124,134]);
  for(const n of rev) assert.doesNotMatch(Q(n).t,/않는다\.$|않다\.$|없다\.$|아니다\.$/,n+'번: '+Q(n).t);
});

test('판정 재료: 문항 내용과 어긋나던 5곳', ()=>{
  assert.deepEqual(Q(29).keys.D,{aesthetic:1});                         // 길보다 생김새를 먼저 본다는 뜻
  assert.ok(!('luxe' in Q(78).keys.A));                                  // 욕실에서 보내는 시간은 고급 취향과 무관
  assert.deepEqual(Q(95).keys.A,{social_s:1,aesthetic:1,display:1});     // 보여 주는 쪽
  assert.deepEqual(Q(125).keys.A,{identity:2});                          // 정돈과 무관
  assert.deepEqual(Q(142).keys.A,{restore:2,sensory_low:1});             // 자기표현이 아니라 자극 민감도
});
