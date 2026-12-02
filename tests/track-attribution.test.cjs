// 유입 추적 보완 (2026-12-02): 로그인 복귀 화면 이벤트 보존, 직접 방문 표시, 결제 화면 조회 중복 방지
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const src = fs.readFileSync(path.join(__dirname,'..','skopos-track.js'),'utf8');
function store(){const m={};return{getItem:k=>k in m?m[k]:null,setItem:(k,v)=>{m[k]=String(v)},removeItem:k=>{delete m[k]},m};}
function run({search='',hash='',referrer='',pathname='/interior-pay'}={},shared){
  const posts=[], gtagCalls=[];
  const ls=shared?.ls||store(), ss=shared?.ss||store();
  const el=()=>({style:{},classList:{contains:()=>false},appendChild(){},addEventListener(){},setAttribute(){},children:[]});
  const document={referrer,readyState:'complete',head:{appendChild(){}},body:{appendChild(){}},createElement:el,getElementById:()=>null,getElementsByTagName:()=>[{parentNode:{insertBefore(){}}}]};
  const location={pathname,search,hash};
  const window={location,gtag(...a){gtagCalls.push(a)},fbq(){}};
  const ctx=vm.createContext({window,document,localStorage:ls,sessionStorage:ss,URLSearchParams,URL,Date,Math,JSON,String,Number,setTimeout,
    fetch:(u,o)=>{posts.push(JSON.parse(o.body));return Promise.resolve({});},MutationObserver:function(){this.observe=()=>{}}});
  vm.runInContext(src,ctx);
  return {posts,ls,ss,window,location};
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));

test('직접 방문은 첫 출처를 (direct) 로 표시하고 landing_view 는 남기지 않는다',()=>{
  const a=run();
  assert.equal(a.posts.length,0);
  a.window.SkoposTrack.event('checkout_view',{value:59900,result_type:'interior_single'});
  assert.equal(a.posts[0].first_source,'(direct)');
  assert.equal(a.posts[0].utm_source,null);
});

test('직접 방문 뒤 광고로 다시 오면 첫 출처를 광고로 채운다',()=>{
  const a=run();
  const b=run({search:'?utm_source=instagram&utm_medium=paid_social&utm_campaign=qa_test_1202'},{ls:a.ls,ss:store()});
  b.window.SkoposTrack.event('signup',{user_id:'u'});
  const s=b.posts.find(p=>p.event==='signup');
  assert.equal(s.first_source,'instagram'); assert.equal(s.utm_campaign,'qa_test_1202');
});

test('로그인 복귀 주소(#access_token)에서는 주소가 정리될 때까지 기다렸다가 이벤트를 보낸다',async()=>{
  const first=run({search:'?utm_source=instagram&utm_campaign=qa_test_1202',pathname:'/interior-beta'});
  const a=run({hash:'#access_token=SECRET&refresh_token=X',pathname:'/interior-pay'},{ls:first.ls,ss:first.ss});
  assert.equal(a.window.SkoposTrack.__deferred,true);
  a.window.SkoposTrack.event('purchase',{value:59900,order_id:'SKOPOS-INT-1'});
  assert.equal(a.posts.length,0,'토큰이 주소에 있는 동안은 아무것도 보내지 않음');
  a.location.hash='';
  await wait(450);
  const p=a.posts.filter(x=>x.event==='purchase');
  assert.equal(p.length,1); assert.equal(p[0].utm_source,'instagram'); assert.equal(p[0].utm_campaign,'qa_test_1202');
  assert.ok(!JSON.stringify(a.posts).includes('SECRET'));
});

test('결제 화면 조회는 같은 세션·같은 화면에서 한 번만, 구매는 같은 주문번호로 한 번만',()=>{
  const a=run({pathname:'/payment'});
  const T=a.window.SkoposTrack;
  T.event('checkout_view',{value:49900,result_type:'couple'}); T.event('checkout_view',{value:49900,result_type:'couple'});
  T.event('purchase',{value:49900,order_id:'M1'}); T.event('purchase',{value:49900,order_id:'M1'});
  assert.equal(a.posts.filter(p=>p.event==='checkout_view').length,1);
  assert.equal(a.posts.filter(p=>p.event==='purchase').length,1);
  T.event('checkout_view',{value:29900,result_type:'single'});
  assert.equal(a.posts.filter(p=>p.event==='checkout_view').length,2,'다른 상품은 따로 집계');
});
