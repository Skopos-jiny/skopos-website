// 유입 출처 구분 (2026-12-22): 검색은 organic, AI 답변은 ai, 네이버 블로그·카페는 blog·cafe.
// 로그인·결제 화면에서 돌아온 주소는 출처로 보지 않는다.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const src = fs.readFileSync(path.join(__dirname,'..','skopos-track.js'),'utf8');

function store(){const m={};return{getItem:k=>k in m?m[k]:null,setItem:(k,v)=>{m[k]=String(v)},removeItem:k=>{delete m[k]},m};}
function run({search='',hash='',referrer='',pathname='/'}={},shared){
  const posts=[];
  const ls=shared?.ls||store(), ss=shared?.ss||store();
  const el=()=>({style:{},classList:{contains:()=>false},appendChild(){},addEventListener(){},setAttribute(){},children:[]});
  const document={referrer,readyState:'complete',head:{appendChild(){}},body:{appendChild(){}},createElement:el,getElementById:()=>null,getElementsByTagName:()=>[{parentNode:{insertBefore(){}}}]};
  const window={location:{pathname,search,hash},gtag(){},fbq(){}};
  const ctx=vm.createContext({window,document,localStorage:ls,sessionStorage:ss,URLSearchParams,URL,Date,Math,JSON,String,Number,setTimeout,
    fetch:(u,o)=>{posts.push(JSON.parse(o.body));return Promise.resolve({});},MutationObserver:function(){this.observe=()=>{}}});
  vm.runInContext(src,ctx);
  return {posts,ls,ss,window};
}
function landing(referrer,extra){
  const a=run({referrer,...(extra||{})});
  const lv=a.posts.filter(p=>p.event==='landing_view');
  return lv.length?[lv[0].utm_source,lv[0].utm_medium]:null;
}

test('검색에서 온 방문은 매체를 organic 으로 남긴다',()=>{
  const cases={
    'https://search.naver.com/search.naver?query=x':['naver','organic'],
    'https://m.search.naver.com/search.naver?query=x':['naver','organic'],
    'https://www.google.com/':['google','organic'],
    'https://www.google.co.kr/':['google','organic'],
    'android-app://com.google.android.googlequicksearchbox/':['google','organic'],
    'https://www.bing.com/':['bing','organic'],
    'https://bing.com/search?q=x':['bing','organic'],
    'https://search.daum.net/search?q=x':['daum','organic'],
    'https://m.search.daum.net/search?q=x':['daum','organic'],
    'https://duckduckgo.com/':['duckduckgo','organic'],
    'https://search.yahoo.com/search?p=x':['yahoo','organic'],
    'https://search.zum.com/search.zum?query=x':['zum','organic'],
  };
  for(const [ref,exp] of Object.entries(cases)) assert.deepEqual(landing(ref),exp,ref);
});

test('AI 답변, 네이버 블로그·카페는 따로 구분하고 그 밖은 referral',()=>{
  const cases={
    'https://chatgpt.com/':['chatgpt','ai'],
    'https://chat.openai.com/':['chatgpt','ai'],
    'https://www.perplexity.ai/search/x':['perplexity','ai'],
    'https://gemini.google.com/app':['gemini','ai'],
    'https://copilot.microsoft.com/':['copilot','ai'],
    'https://claude.ai/chat/x':['claude','ai'],
    'https://blog.naver.com/someone/123':['naver','blog'],
    'https://m.blog.naver.com/someone/123':['naver','blog'],
    'https://cafe.naver.com/somecafe/1':['naver','cafe'],
    'https://m.cafe.naver.com/somecafe/1':['naver','cafe'],
    'https://link.naver.com/bridge?url=x':['naver','referral'],
    'android-app://com.nhn.android.search/':['naver','referral'],
    'https://mail.google.com/mail/u/0/':['google','referral'],
    'https://l.instagram.com/?u=x':['instagram','referral'],
    'https://m.facebook.com/':['facebook','referral'],
    'https://pf.kakao.com/_dtGjX':['kakao','referral'],
    'android-app://com.kakao.talk/':['kakao','referral'],
    'https://cafe.daum.net/x':['daum','referral'],
    'https://www.frip.co.kr/products/1':['frip','referral'],
    'https://www.daangn.com/':['daangn','referral'],
    'https://www.example.org/post':['example.org','referral'],
  };
  for(const [ref,exp] of Object.entries(cases)) assert.deepEqual(landing(ref),exp,ref);
});

test('로그인·결제 화면, 우리 주소, 로컬 주소에서 돌아온 것은 출처로 보지 않는다',()=>{
  for(const ref of [
    'https://nid.naver.com/oauth2.0/authorize',
    'https://accounts.kakao.com/login',
    'https://kauth.kakao.com/oauth/authorize',
    'https://accounts.google.com/o/oauth2/auth',
    'https://appleid.apple.com/auth/authorize',
    'https://rgbukqphcqptnfeqipfn.supabase.co/auth/v1/callback',
    'https://checkout.portone.io/x',
    'https://pay.kcp.co.kr/x',
    'https://stdpay.inicis.com/x',
    'https://skopos.kr/payment',
    'https://www.skopos.kr/',
    'https://claude-inflow-20261222.skopos-22w.pages.dev/',
    'http://localhost:8765/login.html',
    'http://127.0.0.1:3000/',
  ]) assert.equal(landing(ref),null,ref);
});

test('로그인 화면에서 돌아와도 처음 들어온 검색 출처가 가입·결제까지 유지된다',()=>{
  const first=run({referrer:'https://m.search.naver.com/search.naver?query=x',pathname:'/guide/find-interior-taste'});
  assert.equal(first.posts.filter(p=>p.event==='landing_view').length,1);
  const back=run({referrer:'https://nid.naver.com/oauth2.0/authorize',pathname:'/payment'},{ls:first.ls,ss:first.ss});
  assert.equal(back.posts.filter(p=>p.event==='landing_view').length,0,'로그인 복귀는 새 유입이 아님');
  back.window.SkoposTrack.event('checkout_view',{value:29900,result_type:'single'});
  const c=back.posts.find(p=>p.event==='checkout_view');
  assert.equal(c.utm_source,'naver'); assert.equal(c.utm_medium,'organic'); assert.equal(c.first_source,'naver');
});

test('결제를 마치고 돌아온 주소에서는 결제사 주소를 출처로 삼지 않는다',()=>{
  const first=run({search:'?utm_source=naver&utm_medium=blog&utm_campaign=guide_2612',pathname:'/skopos_sample_result'});
  const back=run({search:'?imp_uid=imp_1&merchant_uid=M1',referrer:'https://card.example-bank.co.kr/acs',pathname:'/payment'},{ls:first.ls,ss:first.ss});
  assert.equal(back.posts.filter(p=>p.event==='landing_view').length,0);
  back.window.SkoposTrack.event('purchase',{value:29900,order_id:'M1'});
  const p=back.posts.find(x=>x.event==='purchase');
  assert.equal(p.utm_source,'naver'); assert.equal(p.utm_medium,'blog'); assert.equal(p.utm_campaign,'guide_2612');
});

test('주소에 utm 이 있으면 들어온 곳보다 utm 을 따른다',()=>{
  const a=run({search:'?utm_source=kakao&utm_medium=channel&utm_campaign=guide_2612',referrer:'https://m.search.naver.com/'});
  const lv=a.posts.filter(p=>p.event==='landing_view');
  assert.equal(lv.length,1); assert.equal(lv[0].utm_source,'kakao'); assert.equal(lv[0].utm_medium,'channel');
});

test('같은 세션에서 같은 검색 출처는 한 번만, 직접 방문은 남기지 않는다(기존 규칙 유지)',()=>{
  const a=run({referrer:'https://www.google.com/'});
  const b=run({referrer:'https://www.google.com/'},{ls:a.ls,ss:a.ss});
  assert.equal(a.posts.filter(p=>p.event==='landing_view').length,1);
  assert.equal(b.posts.filter(p=>p.event==='landing_view').length,0);
  assert.equal(run({}).posts.length,0);
});
