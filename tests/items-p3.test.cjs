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

// ── 같은 날 함께 고친 문구 (2026-12-24) ──
test('"정식 등록 검사 도구"와 "사기 전"이 고객이 보는 화면에 남아 있지 않다', ()=>{
  const root=path.join(__dirname,'..');
  // 종료한 기초 검사 화면(skopos_quiz.html)의 첫 화면 글은 열리지 않는 화면이라 "사기 전" 점검에서 뺀다
  const files=['index.html','payment.html','couple.html','skopos_premium_quiz.html','skopos_sample_result.html','interior-beta.html','interior-pay.html','mypage.html','login.html','guide/moving-furniture-order.html','functions/api/interior-beta.js'];
  for(const f of files){
    const s=fs.readFileSync(path.join(root,f),'utf8');
    assert.ok(!/정식 등록/.test(s),f+': 저작권 등록은 검사의 타당성을 평가하는 절차가 아니므로 "정식 등록 검사 도구"라고 쓰지 않는다');
    assert.ok(!/사기 전/.test(s),f+': "구매하기 전", "구매 전"으로 쓴다');
  }
  assert.ok(!/정식 등록/.test(fs.readFileSync(path.join(root,'skopos_quiz.html'),'utf8')));
});

test('인테리어 검사 결과지에 베타 기간 안내가 남아 있지 않고, 첫 문항에 "너무"가 없다', ()=>{
  const src=fs.readFileSync(path.join(__dirname,'..','functions','api','interior-beta.js'),'utf8');
  assert.ok(!src.includes('베타 기간에는 단계 기준값'));
  assert.ok(src.includes('단계 기준값은 응답이 쌓이는 대로 다듬어 갑니다.'));
  assert.ok(src.includes('조명이 밝은 흰빛이면 집에서도 긴장이 잘 풀리지 않는다.'));
  assert.ok(!src.includes('조명이 너무 밝거나 흰빛이면'));
});

// ── 결과 화면 (2026-12-24) ──
test('결제 안내 화면을 지나면 위 메뉴의 가격 표시를 감추고, 결과 화면에서는 마이페이지 링크를 보여 준다', ()=>{
  assert.match(page,/function show\(id\)\{[^}]*document\.body\.dataset\.screen=id;/);
  assert.match(page,/body\[data-screen\]:not\(\[data-screen="sp"\]\) \.nav-tag,body\[data-screen\]:not\(\[data-screen="sp"\]\) \.nav-sample\{display:none\}/);
  assert.match(page,/body\[data-screen="sr"\] \.nav-my\{display:inline-block\}/);
  assert.match(page,/<a class="nav-my" href="mypage\.html">마이페이지<\/a>/);
});

test('공유 카드: 한 줄 소개는 유형마다 따로, TOP 3는 숫자 대신 단계 이름', ()=>{
  const a=page.indexOf('const SHARE_COPY={'), b=page.indexOf('};',a);
  const ctx2=vm.createContext({});
  vm.runInContext(constant('TYPES')+page.slice(a,b+2).replace('const SHARE_COPY','globalThis.SHARE_COPY')+'globalThis.ids=TYPES.map(t=>t.id);',ctx2);
  const copy=JSON.parse(JSON.stringify(ctx2.SHARE_COPY)), ids=JSON.parse(JSON.stringify(ctx2.ids));
  assert.deepEqual(Object.keys(copy),ids);                       // 10유형 모두, 유형 순서대로
  assert.equal(new Set(Object.values(copy)).size,10);            // 서로 다른 문장
  for(const v of Object.values(copy)){ assert.match(v,/^내 공간은 .+ 곳$/); assert.ok([...v].length<=24,v); }
  assert.ok(!page.includes('const groupCopy'));                  // 그룹 기준 문구는 쓰지 않는다
  // 두 가지 그리기 방식 모두 숫자(b.val)를 글자로 찍지 않는다
  assert.ok(!page.includes('ctx.fillText(String(b.val)'));
  assert.ok(!/text-align:right">\$\{b\.val\}<\/span>/.test(page));
  assert.equal(page.split('getScoreScale(b.val).label').length-1,2);
});

// ── 유형 기준 팔레트, 가격대별 추천, 계절 가이드 (2026-12-24) ──
test('그룹 기준 값이 유형 키워드와 맞지 않던 곳은 유형 기준 값을 쓴다', ()=>{
  const obj=n=>{let a=page.indexOf('const '+n+'={');if(a<0)a=page.indexOf('const '+n+' = {');assert.ok(a>=0,n);return page.slice(a,page.indexOf('\n};',a)+3);};
  const fn=n=>{const a=page.indexOf('function '+n+'(');assert.ok(a>=0,n);return page.slice(a,page.indexOf('\n',a)+1);};
  const gtf=page.slice(page.indexOf('function getTypeField('),page.indexOf('// 안전한 avoid 데이터 조회'));
  const c=vm.createContext({});
  vm.runInContext(constant('TYPES')+obj('FALLBACK_BY_GROUP')+obj('TYPE_GUIDE')+obj('GROUP_BUDGET_GUIDE')+obj('GROUP_SEASONAL')+obj('TYPE_PALETTE')+obj('TYPE_BUDGET_GUIDE')+obj('TYPE_SEASONAL')+
    gtf+fn('typeBudgetGuide')+fn('typeSeasonal')+
    'globalThis.api={TYPES,FALLBACK_BY_GROUP,GROUP_BUDGET_GUIDE,GROUP_SEASONAL,TYPE_PALETTE,TYPE_BUDGET_GUIDE,TYPE_SEASONAL,getTypeField,typeBudgetGuide,typeSeasonal};',c);
  const A=c.api, T=id=>A.TYPES.find(t=>t.id===id), plain=x=>JSON.parse(JSON.stringify(x));
  // 팔레트: 세 유형만 따로, 나머지는 그룹 팔레트
  assert.deepEqual(Object.keys(plain(A.TYPE_PALETTE)).sort(),['artistic_indie','luxe_gallery','nature_earth']);
  for(const t of A.TYPES){
    const p=plain(A.getTypeField(t,'palette'));
    assert.equal(p.length,5,t.id); for(const hex of p) assert.match(hex,/^#[0-9A-F]{6}$/,t.id+' '+hex);
    const own=A.TYPE_PALETTE[t.id];
    assert.deepEqual(p,plain(own||A.FALLBACK_BY_GROUP[t.group].palette),t.id);
  }
  assert.notDeepEqual(plain(A.getTypeField(T('nature_earth'),'palette')),plain(A.getTypeField(T('nature_forest'),'palette')));
  // 가격대별 추천과 계절 가이드: 핸드메이드 감성형만 따로
  assert.deepEqual(Object.keys(plain(A.TYPE_BUDGET_GUIDE)),['nature_earth']);
  assert.deepEqual(Object.keys(plain(A.TYPE_SEASONAL)),['nature_earth']);
  for(const t of A.TYPES){
    const own=t.id==='nature_earth';
    assert.equal(A.typeBudgetGuide(t)===(own?A.TYPE_BUDGET_GUIDE[t.id]:A.GROUP_BUDGET_GUIDE[t.group]),true,t.id+' 가격대별 추천');
    assert.equal(A.typeSeasonal(t)===(own?A.TYPE_SEASONAL[t.id]:A.GROUP_SEASONAL[t.group]),true,t.id+' 계절 가이드');
  }
  const bg=plain(A.TYPE_BUDGET_GUIDE.nature_earth), grp=plain(A.GROUP_BUDGET_GUIDE.nature);
  assert.deepEqual(bg.map(x=>[x.tier,x.price,x.color]),grp.map(x=>[x.tier,x.price,x.color]));   // 단계 이름, 가격대, 색은 그룹 기준과 같다
  for(const x of bg){ assert.equal(x.items.length,3,x.tier); }
  const se=plain(A.TYPE_SEASONAL.nature_earth);
  assert.deepEqual(Object.keys(se),['spring','summer','autumn','winter']);
  for(const k of Object.keys(se)){ assert.ok(se[k].keyword&&se[k].shift,k); assert.equal(se[k].actions.length,3,k); for(const a of se[k].actions) assert.ok(a.icon&&a.title&&a.desc,k); }
  // 식물 중심 글이 아니다 (그룹 기준 글이 초록 충전형에 맞춰져 있던 것이 문제였다). 줄표도 쓰지 않는다
  const txt=JSON.stringify(bg)+JSON.stringify(se);
  assert.doesNotMatch(txt,/식물|분갈이|허브|몬스테라/);
  assert.doesNotMatch(txt,/[\u2014\u2013]/);
  // 쓰는 곳 네 곳이 모두 유형 기준 함수를 거친다
  assert.ok(!/GROUP_SEASONAL\[t\.group\]/.test(page.replace(fn('typeSeasonal'),'')));
  assert.ok(!/GROUP_BUDGET_GUIDE\[t\.group\]/.test(page.replace(fn('typeBudgetGuide'),'')));
});
