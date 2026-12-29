// 추첨 이벤트 (2026-12-29): 응모 화면(/event/), 접수 함수(/api/event-entry), DB 정의, 피클 미니앱(/pickle/)이 서로 맞는지 확인한다.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname,'..');
const read = p => fs.readFileSync(path.join(ROOT,p),'utf8');
const SITE = 'https://skopos.kr';
const PAGE = read('event/index.html');
const FN_SRC = read('functions/api/event-entry.js');
const SQL = read('supabase/sql/2026-12-29_event_entries.sql');
const SQL_START = read('supabase/sql/2026-12-29_event_start_1229.sql');
const MINI = read('pickle/index.html');
const APP = read('pickle/app.py');
const decode = s => s.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#x27;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
const meta = (h,re) => { const m=h.match(re); return m?decode(m[1]):null; };
const visible = h => decode(h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' '));
const DAY = ['일','월','화','수','목','금','토'];
const kday = iso => DAY[new Date(iso+'T12:00:00+09:00').getUTCDay()];   // 정오(KST)는 UTC 로도 같은 날이다
function resolves(href){
  const p = href.split('#')[0].split('?')[0];
  if(p==='/'||p==='') return true;
  const f = path.join(ROOT,p);
  if(p.endsWith('/')) return fs.existsSync(path.join(f,'index.html'));
  return fs.existsSync(f) || fs.existsSync(f+'.html');
}
// 접수 함수를 시험용 시계와 가짜 DB 로 불러온다
// 운영에서는 Cloudflare 가 env.ASSETS 로 사이트 파일을 내준다. 시험에서는 저장소의 파일을 그대로 내준다.
function siteEnv(log){
  return { ASSETS: { fetch: async (req) => { const p = new URL(req.url).pathname; if(log) log.push(p); const f = path.join(ROOT,p); return fs.existsSync(f) ? new Response(fs.readFileSync(f,'utf8'),{status:200}) : new Response('not found',{status:404}); } } };
}
function loadFn(now, fetchImpl, env){
  const code = FN_SRC.replace(/^export (const|function|async function) /gm,'$1 ') + '\nreturn {EVENT, stateAt, onRequest};';
  class FakeDate extends Date { static now(){ return typeof now==='function'?now():now; } }
  const fn = new Function('fetch','Date', code)(fetchImpl || (async()=>{ throw new Error('DB 를 부르면 안 되는 경우'); }), FakeDate);
  const base = env === undefined ? siteEnv() : env;
  return { ...fn, onRequest: (ctx) => fn.onRequest({ env: base, ...ctx }) };
}
const OPEN = Date.parse('2027-01-05T10:00:00+09:00');
const post = (body, headers) => new Request(SITE+'/api/event-entry',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:typeof body==='string'?body:JSON.stringify(body)});
const okDb = (calls, answer) => async (url, init) => { calls.push({url, init}); return new Response(JSON.stringify(answer||{ok:true,status:'entered',receipt:'S1A2B3C4D',announce_on:'2027-01-18'}),{status:200,headers:{'Content-Type':'application/json'}}); };

test('응모 화면: 제목과 설명, 대표 주소, 사이트맵이 맞다',()=>{
  const title = meta(PAGE,/<title>([^<]*)<\/title>/), desc = meta(PAGE,/<meta name="description" content="([^"]*)"/);
  assert.ok(title.length<=40, '제목 '+title.length+'자'); assert.ok(desc.length<=80, '설명 '+desc.length+'자');
  assert.equal(meta(PAGE,/<link rel="canonical" href="([^"]*)"/), SITE+'/event/');
  assert.equal(meta(PAGE,/<meta property="og:url" content="([^"]*)"/), SITE+'/event/');
  assert.equal(meta(PAGE,/<meta property="og:title" content="([^"]*)"/), title);
  assert.equal(meta(PAGE,/<meta property="og:description" content="([^"]*)"/), desc);
  assert.match(PAGE,/<meta name="robots" content="index, follow/);
  assert.match(PAGE,/<html lang="ko">/);
  assert.ok(read('sitemap.xml').includes('<loc>'+SITE+'/event/</loc>'));
  const og = meta(PAGE,/<meta property="og:image" content="([^"]*)"/); assert.ok(resolves(og.slice(SITE.length)), og);
  for(const m of PAGE.matchAll(/href="(\/[^"#]*)[^"]*"/g)) assert.ok(resolves(m[1]), '사이트 안 링크 '+m[1]);
  for(const j of PAGE.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(j[1]);
});

test('응모 화면: 문구 규칙(줄표, 끝난 무료 검사 안내, 옛 유형 수, 과장 표현이 없다)',()=>{
  for(const [name,src] of [['응모 화면',visible(PAGE)],['미니앱',visible(MINI)],['접수 함수',FN_SRC],['미니앱 백엔드',APP]]){
    assert.ok(!/[\u2014\u2013\u2015]/.test(src), name+': 줄표');
    for(const w of ['무료 검사','무료검사','3분 검사','12가지','특허','국내 최초','100%','셀인하자','굿파트너','견적','선착순','진단해','치료']) assert.ok(!src.includes(w), name+': '+w);
  }
  const t = visible(PAGE);
  for(const w of ['144문항','8개 영역','10가지 공간 욕구 유형','22쪽','35분 안팎','정가 29,900원','구매하기 전에, 리모델링하기 전에 내 공간 욕구부터']) assert.ok(t.includes(w), w);
  const m = visible(MINI);
  for(const w of ['144문항','8개 영역','10가지 공간 욕구 유형','22쪽','35분 안팎','정가 29,900원','구매하기 전에, 리모델링하기 전에 내 공간 욕구부터']) assert.ok(m.includes(w), '미니앱 '+w);
});

test('응모 화면: 폼은 로그인 없이 이메일과 필수 동의 하나로 끝나고, 스크립트 없이도 보내진다',()=>{
  const form = PAGE.match(/<form[^>]*id="entry-form"[\s\S]*?<\/form>/)[0];
  assert.match(form,/action="\/api\/event-entry"/); assert.match(form,/method="post"/);
  assert.match(form,/<input type="email" id="entry-email" name="email" required/);
  assert.match(form,/<label for="entry-email">이메일 주소<\/label>/);
  assert.match(form,/<input type="checkbox" id="entry-agree" name="agree" value="yes" required>/);
  assert.match(form,/<input type="checkbox" id="entry-agent" name="via_agent" value="yes">/);
  assert.match(form,/<button class="ev-submit" id="entry-submit" type="submit">응모하기<\/button>/);
  const required = [...form.matchAll(/<input[^>]*\brequired\b[^>]*>/g)].map(x=>x[0].match(/name="([^"]+)"/)[1]).sort();
  assert.deepEqual(required,['agree','email'],'필수 입력은 이메일과 동의뿐');
  const fn = loadFn(OPEN);
  const radios = [...form.matchAll(/<input type="radio" name="situation" value="([a-z]+)">/g)].map(x=>x[1]);
  assert.deepEqual(radios,['move','newlywed','remodel','rest']);
  for(const v of radios) assert.ok(SQL.includes("'"+v+"'"), 'DB 허용값 '+v);
  for(const n of ['channel','utm_source','utm_medium','utm_campaign']) assert.match(form,new RegExp('<input type="hidden" name="'+n+'"'));
  assert.ok(!/password|tel"|name="name"|name="phone"/.test(form),'이메일 말고는 받지 않는다');
  assert.ok(!/captcha|recaptcha|turnstile/i.test(PAGE),'자동 입력 방지 문자가 없다');
  assert.ok(!/\balert\(|\bconfirm\(/.test(PAGE),'알림 창을 띄우지 않는다');
  assert.ok(fn.EVENT.id==='sdti30-2701');
});

test('기간과 발표일이 화면, 접수 함수, DB 정의, 미니앱에서 모두 같고 요일이 맞다',()=>{
  const fn = loadFn(OPEN);
  const seed = SQL.match(/values \('sdti30-2701', '([^']+)', '([^']+)', '([^']+)', '([^']+)', (\d+)\)/);
  assert.ok(seed,'DB 이벤트 정의');
  assert.equal(seed[1], fn.EVENT.title);
  // 시작일은 처음 정의(2027-01-02)를 같은 날 앞당겼다. 처음 정의는 기록으로 두고, 지금 값은 시작일 변경 SQL 에 있다
  assert.equal(seed[2], '2027-01-02T00:00:00+09:00','처음 적용한 정의는 기록으로 그대로 둔다');
  const moved = SQL_START.match(/update public\.events\s+set starts_at = '([^']+)'\s+where id = 'sdti30-2701';/);
  assert.ok(moved,'시작일 변경 SQL');
  assert.match(SQL_START,/^-- 적용 상태: 2026-12-29 운영 DB에 적용/m,'시작일 변경을 운영 DB 에 적용한 날이 머리말에 적혀 있다');
  assert.equal(Date.parse(moved[1]), fn.EVENT.startsAt); assert.equal(Date.parse(seed[3]), fn.EVENT.endsAt);
  assert.equal(seed[4], fn.EVENT.announceOn); assert.equal(Number(seed[5]), fn.EVENT.winners);
  assert.equal(fn.EVENT.startsAt, Date.parse('2026-12-29T00:00:00+09:00'));
  assert.equal(fn.EVENT.endsAt, Date.parse('2027-01-16T00:00:00+09:00'));
  assert.equal(fn.EVENT.endsAt-fn.EVENT.startsAt, 18*86400000,'12월 29일부터 1월 15일까지 18일');
  // 화면과 미니앱의 스크립트 상수
  for(const [name,src] of [['응모 화면',PAGE],['미니앱',MINI]]){
    assert.ok(src.includes("startsAt:Date.parse('2026-12-29T00:00:00+09:00')"), name+' 시작');
    assert.ok(src.includes("endsAt:Date.parse('2027-01-16T00:00:00+09:00')"), name+' 마감');
  }
  assert.ok(PAGE.includes("announceOn:'2027-01-18'")); assert.ok(MINI.includes("announce:Date.parse('2027-01-18T00:00:00+09:00')"));
  // 글로 적은 날짜와 요일
  assert.equal(kday('2026-12-29'),'화'); assert.equal(kday('2027-01-15'),'금'); assert.equal(kday('2027-01-18'),'월');
  for(const [name,src] of [['응모 화면',visible(PAGE)],['미니앱',visible(MINI)],['접수 함수',FN_SRC]]){
    assert.ok(!src.includes('1월 2일'), name+': 예전 시작일이 글로 남아 있지 않다');
    for(const m of src.matchAll(/(?:(\d{4})년 )?(\d{1,2})월 (\d{1,2})일\(([일월화수목금토])\)/g)){
      // 해를 적지 않은 날짜는 12월이면 2026년, 그 밖은 2027년이다
      const iso = (m[1] || (m[2]==='12' ? '2026' : '2027'))+'-'+String(m[2]).padStart(2,'0')+'-'+String(m[3]).padStart(2,'0');
      assert.equal(m[4], kday(iso), name+': '+m[0]);
      assert.ok(['2026-12-29','2027-01-15','2027-01-18'].includes(iso), name+': 모르는 날짜 '+m[0]);
    }
  }
  const t = visible(PAGE);
  assert.ok(t.replace(/ /g,'').includes('2026년12월29일(화)부터2027년1월15일(금)23시59분까지'),'응모 화면의 기간 글');
  assert.ok(visible(MINI).replace(/ /g,'').includes('2026년12월29일(화)부터2027년1월15일(금)23시59분까지'),'미니앱의 기간 글');
  for(const src of [t, visible(MINI)]) assert.ok(!src.includes('밤 12시'),'마감 시각은 23시 59분으로 적는다(밤 12시는 어느 쪽 자정인지 헷갈린다)');
  assert.ok(t.includes('2027년 1월 18일(월)'));
  // 보관 기간: 발표 30일 뒤
  const purge = new Date(Date.parse('2027-01-18T12:00:00+09:00')+30*86400000);
  assert.equal(purge.getUTCMonth()+1, 2); assert.equal(purge.getUTCDate(), 17);
  assert.ok(t.includes('2027년 2월 17일')); assert.ok(visible(MINI).includes('2027년 2월 17일'));
  // 화면의 날짜 표시(time 요소)가 접수 함수의 날짜와 같다
  const times = [...PAGE.matchAll(/<time datetime="([^"]+)">/g)].map(x=>x[1]);
  assert.deepEqual(times,['2026-12-29','2027-01-15','2027-01-18']);
  assert.equal(Date.parse(times[0]+'T00:00:00+09:00'), fn.EVENT.startsAt);
  assert.equal(Date.parse(times[1]+'T23:59:59+09:00'), fn.EVENT.endsAt-1000);
  assert.equal(times[2], fn.EVENT.announceOn);
  // 구조화 데이터에 Event 를 쓰지 않는다: 구글은 쿠폰·이용권 같은 것을 Event 로 표시하는 것을 지침 위반으로 보고, 사이트 전체의 구조화 데이터를 쓰지 않을 수 있다
  const types = [...PAGE.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(x=>JSON.parse(x[1])['@type']);
  assert.deepEqual(types,['BreadcrumbList']);
});

test('접수 함수: 상태 조회는 서버 시계로 기간을 알려 준다',async()=>{
  for(const [at,state] of [['2026-12-28T23:59:59+09:00','before'],['2026-12-29T00:00:00+09:00','open'],['2027-01-15T23:59:59+09:00','open'],['2027-01-16T00:00:00+09:00','closed']]){
    const fn = loadFn(Date.parse(at));
    const res = await fn.onRequest({request:new Request(SITE+'/api/event-entry')});
    assert.equal(res.status,200); assert.equal(res.headers.get('Cache-Control'),'no-store');
    const d = await res.json();
    assert.equal(d.state,state,at); assert.equal(d.ok,true); assert.equal(d.event.winners,30); assert.equal(d.event.announceOn,'2027-01-18');
    assert.equal(d.configured,true,'공개 키를 읽을 수 있다');
  }
  const bare = await (await loadFn(OPEN, undefined, {}).onRequest({request:new Request(SITE+'/api/event-entry')})).json();
  assert.equal(bare.ok,true); assert.equal(bare.configured,false,'사이트 파일을 읽을 길이 없으면 준비되지 않았다고 알린다');
});

test('접수 함수: 공개 키를 파일에 적지 않고 사이트 파일에서 읽어 쓴다',async()=>{
  assert.ok(!/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/.test(FN_SRC),'접수 함수 파일에 토큰 꼴의 글자가 없다');
  const key = read('skopos-track.js').match(/sbAnon:\s*'([^']+)'/)[1];
  const send = (fn) => fn.onRequest({request:post({email:'a@example.com',agree:true})});
  // 사이트 파일에서 한 번만 읽고 기억한다
  let calls=[], seen=[]; let fn = loadFn(OPEN, okDb(calls), siteEnv(seen));
  assert.equal((await send(fn)).status,200); assert.equal((await send(fn)).status,200);
  assert.deepEqual(seen,['/skopos-track.js']); assert.equal(calls.length,2);
  for(const c of calls){ assert.equal(c.init.headers.apikey,key); assert.equal(c.init.headers.Authorization,'Bearer '+key); }
  // 환경 변수가 있으면 그것을 쓴다
  calls=[]; seen=[]; const custom = 'k'.repeat(48);
  fn = loadFn(OPEN, okDb(calls), { ...siteEnv(seen), SUPABASE_ANON_KEY: custom });
  assert.equal((await send(fn)).status,200); assert.equal(calls[0].init.headers.apikey,custom); assert.deepEqual(seen,[]);
  // 읽지 못하면 DB 를 부르지 않고 준비 중이라고 답한다
  for(const env of [{}, null, { ASSETS: { fetch: async()=>new Response('x',{status:404}) } }, { ASSETS: { fetch: async()=>new Response('const CFG={};',{status:200}) } }, { ASSETS: { fetch: async()=>{ throw new Error('down'); } } }, { SUPABASE_ANON_KEY: 'short' }]){
    calls=[]; const r = await send(loadFn(OPEN, okDb(calls), env));
    assert.equal(r.status,503); assert.equal((await r.json()).reason,'not_ready'); assert.equal(calls.length,0);
  }
});

test('접수 함수: 동의, 이메일 형식, 크기, 기간을 DB 를 부르기 전에 걸러 낸다',async()=>{
  const fn = loadFn(OPEN);
  const j = async (req) => { const r = await fn.onRequest({request:req}); return [r.status, await r.json()]; };
  let [s,d] = await j(post({email:'a@example.com'})); assert.equal(s,400); assert.equal(d.reason,'consent_required'); assert.equal(d.ok,false);
  [s,d] = await j(post({email:'a@example.com',agree:'no'})); assert.equal(d.reason,'consent_required');
  for(const bad of ['','a','a@b','a b@c.com','@c.com','a@c','한글@c.com',123,null,{x:1}]){ [s,d] = await j(post({email:bad,agree:true})); assert.equal(s,400,String(bad)); assert.equal(d.reason,'invalid_email',String(bad)); }
  [s,d] = await j(post('{not json')); assert.equal(s,400); assert.equal(d.reason,'bad_request');
  [s,d] = await j(post('[1,2]')); assert.equal(d.reason,'bad_request');
  [s,d] = await j(post({email:'a@example.com',agree:true,pad:'x'.repeat(5000)})); assert.equal(s,413); assert.equal(d.reason,'too_large');
  [s,d] = await j(new Request(SITE+'/api/event-entry',{method:'POST',headers:{'Content-Type':'multipart/form-data; boundary=x'},body:'--x--'})); assert.equal(d.reason,'bad_request');
  [s,d] = await j(new Request(SITE+'/api/event-entry',{method:'DELETE'})); assert.equal(s,405);
  for(const [at,status,reason] of [['2026-12-28T12:00:00+09:00',409,'not_started'],['2027-01-16T00:00:01+09:00',410,'closed']]){
    const r = await loadFn(Date.parse(at)).onRequest({request:post({email:'a@example.com',agree:true})});
    assert.equal(r.status,status); assert.equal((await r.json()).reason,reason);
  }
});

test('접수 함수: 정상 응모는 DB 함수에 필요한 값만 넘기고 접수 번호를 돌려준다',async()=>{
  const calls=[]; const fn = loadFn(OPEN, okDb(calls));
  const res = await fn.onRequest({request:post({email:'  Hong@Example.com ',agree:true,situation:'move',via_agent:true,channel:'pickle_agent',utm_source:'pickle',utm_medium:'miniapp_prompt',utm_campaign:'sdti30_2701',extra:'버려지는 값'},{'CF-Connecting-IP':'203.0.113.9','User-Agent':'x'})});
  assert.equal(res.status,200);
  assert.deepEqual(await res.json(),{ok:true,status:'entered',message:'응모가 접수되었습니다.',receipt:'S1A2B3C4D',announceOn:'2027-01-18'});
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,'https://rgbukqphcqptnfeqipfn.supabase.co/rest/v1/rpc/event_enter');
  assert.deepEqual(JSON.parse(calls[0].init.body),{p_event:'sdti30-2701',p_email:'Hong@Example.com',p_situation:'move',p_agree:true,p_channel:'pickle_agent',p_via_agent:true,p_utm_source:'pickle',p_utm_medium:'miniapp_prompt',p_utm_campaign:'sdti30_2701'});
  const key = read('skopos-track.js').match(/sbAnon:\s*'([^']+)'/)[1];
  assert.equal(calls[0].init.headers.apikey,key,'사이트 공개 키와 같은 값'); assert.equal(calls[0].init.headers.Authorization,'Bearer '+key);
  assert.ok(!/CF-Connecting-IP|x-forwarded-for|User-Agent/i.test(FN_SRC),'접속 주소와 기기 정보를 읽지 않는다');
  // 모르는 값은 기본값으로
  calls.length=0;
  await fn.onRequest({request:post({email:'b@example.com',agree:'on',situation:'party',channel:'hack',utm_source:'s'.repeat(200)})});
  const a = JSON.parse(calls[0].init.body);
  assert.equal(a.p_situation,null); assert.equal(a.p_channel,'web'); assert.equal(a.p_via_agent,false); assert.equal(a.p_utm_source.length,60); assert.equal(a.p_utm_medium,null);
});

test('접수 함수: 스크립트 없이 보낸 폼에는 읽을 수 있는 화면으로 답한다',async()=>{
  const calls=[]; const fn = loadFn(OPEN, okDb(calls));
  const form = 'email=hong%40example.com&agree=yes&via_agent=yes&situation=rest&channel=web&utm_source=&utm_medium=&utm_campaign=';
  const res = await fn.onRequest({request:new Request(SITE+'/api/event-entry',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'text/html,application/xhtml+xml'},body:form})});
  assert.equal(res.status,200); assert.match(res.headers.get('Content-Type'),/text\/html/);
  const html = await res.text();
  assert.match(html,/<h1 id="result" data-ok="true" data-reason="entered">응모가 접수되었습니다\.<\/h1>/); assert.ok(html.includes('S1A2B3C4D')); assert.ok(html.includes('2027년 1월 18일(월)'));
  assert.match(html,/<meta name="robots" content="noindex">/);
  const a = JSON.parse(calls[0].init.body); assert.equal(a.p_email,'hong@example.com'); assert.equal(a.p_via_agent,true); assert.equal(a.p_situation,'rest'); assert.equal(a.p_utm_source,null);
  // 같은 폼이라도 JSON 을 바라면 JSON 으로
  const r2 = await fn.onRequest({request:new Request(SITE+'/api/event-entry',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body:form})});
  assert.equal((await r2.json()).receipt,'S1A2B3C4D');
  // 오류도 화면으로, 넣은 글자가 그대로 실행되지 않는다
  const r3 = await fn.onRequest({request:new Request(SITE+'/api/event-entry',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'text/html'},body:'email=%3Cscript%3E&agree=yes'})});
  assert.equal(r3.status,400); const h3 = await r3.text(); assert.match(h3,/data-ok="false" data-reason="invalid_email"/); assert.ok(!h3.includes('<script>'));
});

test('접수 함수: DB 가 준비되지 않았거나 응답이 이상하면 접수되지 않았다고 분명히 답한다',async()=>{
  const mk = (status, body) => loadFn(OPEN, async()=>new Response(typeof body==='string'?body:JSON.stringify(body),{status}));
  const run = async (fn) => { const r = await fn.onRequest({request:post({email:'a@example.com',agree:true})}); return [r.status, await r.json()]; };
  let [s,d] = await run(mk(404,{code:'PGRST202'})); assert.equal(s,503); assert.equal(d.reason,'not_ready'); assert.equal(d.ok,false);
  [s,d] = await run(mk(500,'oops')); assert.equal(s,503); assert.equal(d.reason,'unavailable');
  [s,d] = await run(mk(200,'not json')); assert.equal(d.reason,'unavailable');
  [s,d] = await run(loadFn(OPEN, async()=>{ throw new Error('network'); })); assert.equal(s,503); assert.equal(d.reason,'unavailable');
  for(const [reason,status,out] of [['not_started',409,'not_started'],['closed',410,'closed'],['full',409,'full'],['invalid_email',400,'invalid_email'],['consent_required',400,'consent_required'],['no_event',503,'not_ready'],['weird',503,'weird']]){
    [s,d] = await run(mk(200,{ok:false,reason})); assert.equal(s,status,reason); assert.equal(d.reason,out); assert.ok(d.message.length>0); assert.ok(!('receipt' in d));
  }
  assert.ok(JSON.parse(read('_routes.json')).include.includes('/api/event-entry'),'함수 주소가 켜져 있다');
});

test('DB 정의: 표는 밖에서 읽고 쓸 수 없고, 응모 함수만 열려 있다',()=>{
  for(const t of ['events','event_entries']){
    assert.ok(SQL.includes('alter table public.'+t+' enable row level security;'));
    assert.ok(SQL.includes('revoke all on public.'+t+' from anon, authenticated;'));
  }
  assert.ok(!/create policy/i.test(SQL),'정책을 만들지 않는다(직접 접근 없음)');
  assert.match(SQL,/language plpgsql security definer set search_path = public, pg_temp/);
  assert.ok(SQL.includes('grant execute on function public.event_enter(text, text, text, boolean, text, boolean, text, text, text) to anon, authenticated;'));
  assert.ok(SQL.includes('revoke all on function public.event_enter(text, text, text, boolean, text, boolean, text, text, text) from public;'));
  assert.ok(SQL.includes('constraint event_entries_one_per_email unique (event_id, email_norm)'));
  assert.ok(!/\bip\b|user_agent/i.test(SQL.replace(/--.*$/gm,'')),'접속 주소와 기기 정보 칸이 없다');
  assert.match(SQL,/^-- 적용 상태: 2026-12-29 운영 DB에 적용/m,'운영 DB 에 적용한 날이 머리말에 적혀 있다');
});

test('피클 미니앱 화면: 바깥 자원을 불러오지 않고, 열리는 링크는 적어 둔 고정 주소뿐이다',()=>{
  assert.ok(!/<script[^>]+src=|<link[^>]+rel="stylesheet"|@import|<img|<iframe|url\(\s*['"]?https?:/i.test(MINI),'바깥 스크립트, 스타일, 그림 없음');
  assert.ok(!/\balert\(|\bconfirm\(|\bwindow\.prompt\(|[^.]\bprompt\(/.test(MINI),'알림 창 없음');
  assert.ok(!/\.href\s*=|setAttribute\(\s*['"]href|window\.open|location\.(href|assign|replace)/.test(MINI),'스크립트로 주소를 만들거나 바꾸지 않는다');
  assert.ok(!/navigator\.clipboard/.test(MINI),'복사 기능에 기대지 않는다');
  const hrefs = [...MINI.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)].map(x=>decode(x[1]));
  assert.ok(new Set(hrefs).size<=100);
  const web = hrefs.filter(h=>!h.startsWith('prompt:'));
  assert.deepEqual(web.sort(),['https://skopos.kr/event/','https://skopos.kr/event/?utm_source=pickle&utm_medium=miniapp&utm_campaign=sdti30_2701','https://skopos.kr/skopos_sample_result?utm_source=pickle&utm_medium=miniapp&utm_campaign=sdti30_2701'].sort());
  const ask = hrefs.filter(h=>h.startsWith('prompt:')).map(h=>h.slice('prompt:'.length));
  assert.equal(ask.length,1,'부탁 문장은 하나: 응모 맡기기. 응모가 열려 있어 기간 전에 쓰던 미리 맡겨 두기 칸은 두지 않는다');
  assert.ok(!/way-reserve|ask-reserve|mark-reserve/.test(MINI),'미리 맡겨 두기 칸의 흔적이 없다');
  for(const text of ask){
    assert.ok(!/[?&#%"'<>\n]/.test(text),'부탁 문장에 주소가 끊길 수 있는 글자가 없다');
    assert.ok(text.includes('https://skopos.kr/event/pickle')); assert.ok(text.includes('필수 동의')); assert.ok(text.includes('AI 비서 칸')); assert.ok(text.includes('접수 번호'));
    // 피클은 prompt: 링크의 문장이 120자를 넘으면 눌러도 동작하지 않게 막는다(2026-12-29 실제 앱에서 확인). 여유를 두고 110자 안으로 쓴다.
    assert.ok([...text].length<=110, '부탁 문장 '+[...text].length+'자');
    assert.ok([...('prompt:'+text)].length<=120, 'prompt: 를 더해도 120자 안');
  }
  assert.equal(meta(MINI,/<p class="say" id="ask-text">([^<]*)<\/p>/), ask[0],'보이는 문장과 버튼의 문장이 같다(응모 맡기기)');
  assert.match(MINI,/<meta name="robots" content="noindex">/); assert.ok(!read('sitemap.xml').includes('/pickle'));
  assert.match(MINI,/viewport-fit=cover/); assert.match(MINI,/env\(safe-area-inset-bottom/); assert.match(MINI,/prefers-color-scheme:dark/);
  assert.match(MINI,/fetch\('api\/health'/); assert.match(MINI,/fetch\('api\/enter'/);
  // 기기에 남기는 것: 접수 번호, 응모한 때, 맡김 표시, 메모 세 줄. 이메일은 남기지 않는다
  const keys = [...MINI.matchAll(/'(sk30\.[a-zA-Z0-9]+)'/g)].map(x=>x[1]).sort();
  assert.deepEqual(keys,['sk30.enteredAt','sk30.memo1','sk30.memo2','sk30.memo3','sk30.receipt','sk30.viaAgent']);
  assert.ok(!/set\(K\.[a-z0-9]+,\s*email/i.test(MINI));
});

test('피클 미니앱 백엔드와 주소 설정: 바깥 접속은 skopos.kr 접수 주소 하나다',()=>{
  const urls = [...APP.matchAll(/https?:\/\/[^\s"')]+/g)].map(x=>x[0]);
  assert.deepEqual([...new Set(urls)].sort(),['https://skopos.kr/api/event-entry','https://skopos.kr/event/'].sort());
  assert.equal((APP.match(/urlopen\(/g)||[]).length,1);
  assert.match(APP,/"User-Agent": "skopos-pickle-miniapp\/[0-9.]+ \(\+https:\/\/skopos\.kr\/event\/\)"/,'자기 이름을 밝힌다(파이썬 기본 User-Agent 는 skopos.kr 앞단에서 403 으로 막힌다. 2026-12-29 확인)');
  assert.ok(!/\bopen\(|\bos\.|subprocess|socket|eval\(|exec\(|pickle\.load|print\(|logging/.test(APP.replace(/"""[\s\S]*?"""/g,'')),'파일, 명령, 기록을 쓰지 않는다');
  assert.match(APP,/@app\.route\("\/api\/health"\)/); assert.match(APP,/@app\.route\("\/api\/enter", methods=\["POST"\]\)/);
  assert.match(APP,/^app = Flask\(__name__\)$/m);
  const imports = [...APP.matchAll(/^(?:import|from) ([a-z_.]+)/gm)].map(x=>x[1]).sort();
  assert.deepEqual(imports,['flask','json','urllib.error','urllib.request']);
  assert.ok(APP.includes('"channel": "pickle_app"')); assert.ok(loadFn(OPEN) && FN_SRC.includes("'pickle_app'") && SQL.includes("'pickle_app'"));
  assert.match(read('_redirects'),/^\/event\/pickle\s+\/event\/\?utm_source=pickle&utm_medium=miniapp_prompt&utm_campaign=sdti30_2701\s+302$/m);
  assert.match(read('_headers'),/^\/pickle\/app\.py\n  Content-Type: text\/plain; charset=utf-8$/m);
  assert.ok(!/^\/pickle/m.test(read('_redirects')),'미니앱 파일은 웹에서 받아 갈 수 있어야 한다');
});
