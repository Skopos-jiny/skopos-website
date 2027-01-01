// 교육 과정 신청·결제 서버 함수(supabase/functions/course-order/core.ts, 2027-01-01)
// 포트원, DB, 메일은 대역이다. 자리와 금액을 판단하는 SQL 은 실제 Postgres 에서 따로 시험했고, 여기서는 서버 함수의 흐름과 SQL 의 접근 권한을 확인한다.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.join(__dirname,'..',p),'utf8').replace(/\r\n/g,'\n');
const SQL = read('supabase/sql/2027-01-01_course_applications.sql');
const EARLY = read('supabase/sql/2027-01-01_course_early_bird.sql');
const CORE = read('supabase/functions/course-order/core.ts').replace(/^export /gm,'');

// DB 함수 대역: 신청서 한 장과 결제 기록만 흉내 낸다
function fakeDb(o={}){
  const D={app:null,orders:{},pays:{},offer:o.offer||{price:290000,name:null,rate:0},tierGone:false,paid:o.paid||0,state:o.state||'open',calls:[],mailBuyer:!!o.mailBuyer};
  const fn={
    course_state:()=>({ok:true,state:D.state,price:290000,closes_at:'x',offer:D.offer,tiers:[{no:1,name:'1차',state:'open'}]}),
    course_me:()=>({ok:true,state:D.state,offer:D.offer,course:{id:'debriefer-1',price:290000},application:D.app&&{status:D.app.status,name:D.app.name},open_orders:Object.keys(D.orders).filter(k=>!(D.app&&D.app.muid===k))}),
    course_apply:({p_uid,p_form})=>{ if(D.app&&D.app.status==='paid')return{ok:false,reason:'already_paid'}; if(D.state!=='open')return{ok:false,reason:D.state}; if(!p_form.name)return{ok:false,reason:'invalid',field:'name'}; if(p_form.terms!==true)return{ok:false,reason:'invalid',field:'terms'}; if(p_form.expect!==D.offer.price)return{ok:false,reason:'price',offer:D.offer};
      const muid='SKOPOS-CRS-270101000000-'+String(Object.keys(D.orders).length+1).padStart(6,'0'); D.app={uid:p_uid,status:'submitted',name:p_form.name}; D.orders[muid]=D.offer.price; D.app.tier=D.offer.name; return{ok:true,merchant_uid:muid,amount:D.offer.price,order_name:'수강료',buyer:{name:p_form.name}}; },
    course_confirm:({p_uid,p_pay})=>{ if(!(p_pay.merchant_uid in D.orders))return{ok:false,reason:'no_order'}; if(D.app.uid!==p_uid)return{ok:false,reason:'other_account'}; const ex=D.pays[p_pay.imp_uid]; if(ex)return ex==='paid'&&D.app.status==='paid'?{ok:true,already:true}:{ok:false,reason:'cancelled'};
      if(D.app.status==='paid')return{ok:false,reason:'duplicate',cancel:true}; if(p_pay.amount!==D.orders[p_pay.merchant_uid])return{ok:false,reason:'amount',cancel:true}; if(D.tierGone)return{ok:false,reason:'tier',cancel:true}; if(D.paid>=8)return{ok:false,reason:'full',cancel:true};
      D.paid++; D.pays[p_pay.imp_uid]='paid'; D.app.status='paid'; D.app.muid=p_pay.merchant_uid; return{ok:true,already:false,paid:D.paid,seats:8,min_seats:4,mail_buyer:D.mailBuyer,title:'과정',name:D.app.name,email:'who@example.invalid',amount:p_pay.amount,tier_name:D.app.tier,merchant_uid:p_pay.merchant_uid}; },
    course_reject:({p_pay})=>{ D.pays[p_pay.imp_uid]='cancelled'; return true; },
  };
  return {D,rpc:async(name,args)=>{D.calls.push(name); return o.dbDown?{data:null,error:{message:'down'}}:{data:fn[name](args),error:null};}};
}
function setup(o={}){
  const db=fakeDb(o), pays={}, log=[], mails=[], errors=[]; let n=0;
  const P={down:false,cancelFails:0,approve(muid,amount,status='paid'){const id='imp_'+(100000000000+(++n));pays[id]={imp_uid:id,merchant_uid:muid,amount,status,paid_at:1798700000};return id;},pays};
  const res=(status,code,response)=>({ok:status<300,status,json:async()=>({code,response,message:code?'x':null})});
  const fetch=async(url,init={})=>{ const u=new URL(url); log.push(u.pathname); if(P.down)throw new TypeError('network');
    if(u.pathname==='/users/getToken')return res(200,0,{access_token:'T'});
    assert.equal(init.headers.Authorization,'T'); let m;
    if(u.pathname==='/payments/cancel'){const b=JSON.parse(init.body);if(P.cancelFails-->0)return res(200,1,null);pays[b.imp_uid].status='cancelled';return res(200,0,pays[b.imp_uid]);}
    if((m=u.pathname.match(/^\/payments\/find\/(.+)\/paid$/))){const p=Object.values(pays).find(x=>x.merchant_uid===m[1]&&x.status==='paid');return p?res(200,0,p):res(404,-1,null);}
    const p=pays[u.pathname.split('/').pop()];return p?res(200,0,p):res(404,-1,null); };
  const {makeHandler}=new Function('console',CORE+'\nreturn {makeHandler};')({error:(...a)=>errors.push(a.join(' '))});
  const sb={auth:{getUser:async t=>t==='ANON'?{data:{user:{id:'a',is_anonymous:true}},error:null}:/^u\d$/.test(t)?{data:{user:{id:t}},error:null}:{data:{user:null},error:{}}},rpc:db.rpc};
  const waits=[]; const h=makeHandler({sb,fetch,env:{PORTONE_IMP_KEY:'k',PORTONE_IMP_SECRET:'s'},send:o.noMail?null:async m=>{mails.push(m);return{ok:true};},later:p=>waits.push(p)});
  const post=async(who,body,method='POST')=>{if(body&&body.action==='apply'&&!('expect' in body))body={...body,expect:290000};const r=await h({httpMethod:method,headers:who?{authorization:'Bearer '+who}:{},body:JSON.stringify(body)});await Promise.all(waits);return{status:r.statusCode,...JSON.parse(r.body)};};
  return {post,P,db:db.D,mails,log,errors};
}
const FORM={name:'시험',phone:'01012345678',email:'who@example.invalid',job:'코치',attend:true,notice:true,terms:true,privacy:true};

test('로그인한 회원만 쓸 수 있다',async()=>{
  const s=setup(); for(const w of [null,'bad','ANON']) assert.equal((await s.post(w,{action:'status'})).status,401); assert.deepEqual(s.db.calls,[]);
  assert.equal((await s.post('u1',{},'PUT')).status,405); assert.equal((await s.post('u1',{action:'zzz'})).status,400);
});
test('신청, 결제 확인, 새로고침: 자리는 한 번만 잡고 대표 알림에는 신청자 정보가 없다',async()=>{
  const s=setup(); const a=await s.post('u1',{action:'apply',form:FORM}); assert.equal(a.status,200); assert.equal(a.order.amount,290000); assert.ok(!s.log.length,'첫 신청에는 포트원을 부르지 않는다');
  const id=s.P.approve(a.order.merchant_uid,290000); const v=await s.post('u1',{action:'verify',imp_uid:id,merchant_uid:a.order.merchant_uid}); assert.equal(v.status,200); assert.equal(v.already,false); assert.equal(v.application.status,'paid');
  assert.equal((await s.post('u1',{action:'verify',imp_uid:id})).already,true); assert.equal(s.db.paid,1); assert.equal(s.mails.length,1,'신청한 분께 가는 확인 메일은 꺼져 있다'); assert.equal(s.mails[0].to,'skopos@skopos.kr'); assert.ok(!/시험|who@|0101/.test(JSON.stringify(s.mails[0]))); assert.ok(!('open_orders' in v));
});
test('로그인하지 않아도 지금 받는 금액과 상태는 볼 수 있다. DB 가 응답하지 않으면 화면의 글을 그대로 둔다',async()=>{
  const s=setup({offer:{price:203000,name:'1차 얼리버드',rate:30}}); const g=await s.post(null,{},'GET'); assert.equal(g.status,200); assert.equal(g.success,true); assert.equal(g.offer.price,203000); assert.equal(g.tiers.length,1); assert.deepEqual(s.db.calls,['course_state']);
  assert.equal((await setup({dbDown:true}).post(null,{},'GET')).success,false);
});
test('얼리버드: 본 금액과 지금 금액이 다르면 주문 없이 새 금액을 알리고, 늦게 낸 얼리버드 결제는 자동으로 취소한다',async()=>{
  const s=setup({offer:{price:232000,name:'2차 얼리버드',rate:20}}); for(const expect of [203000,null,'232000',232000.5]){ const a=await s.post('u1',{action:'apply',form:FORM,expect}); assert.equal(a.status,409); assert.equal(a.reason,'price'); assert.equal(a.offer.price,232000); assert.match(a.message,/지금은 2차 얼리버드 232,000원입니다/); assert.ok(!a.order); } assert.deepEqual(s.db.orders,{});
  const a=await s.post('u1',{action:'apply',form:FORM,expect:232000}); assert.equal(a.order.amount,232000); const v=await s.post('u1',{action:'verify',imp_uid:s.P.approve(a.order.merchant_uid,232000)}); assert.equal(v.application.status,'paid'); assert.match(s.mails[0].text,/이번 결제: 232,000원 \(2차 얼리버드\)/); assert.ok(!/시험|who@|0101/.test(JSON.stringify(s.mails[0])));
  const t=setup({offer:{price:203000,name:'1차 얼리버드',rate:30}}); const b=await t.post('u1',{action:'apply',form:FORM,expect:203000}); t.db.tierGone=true; const id=t.P.approve(b.order.merchant_uid,203000); const w=await t.post('u1',{action:'verify',imp_uid:id}); assert.equal(w.reason,'tier'); assert.equal(w.settled,true); assert.match(w.message,/자동으로 취소했습니다/); assert.equal(t.P.pays[id].status,'cancelled');
});
test('금액이 다르거나, 자리가 찼거나, 두 번째 결제면 자동으로 취소하고 다시 결제해도 된다고 알린다',async()=>{
  for(const [o,amount,reason] of [[{},1000,'amount'],[{paid:8},290000,'full']]){ const s=setup(o); const a=await s.post('u1',{action:'apply',form:FORM}); const id=s.P.approve(a.order.merchant_uid,amount); const v=await s.post('u1',{action:'verify',imp_uid:id}); assert.equal(v.reason,reason); assert.equal(v.settled,true); assert.match(v.message,/자동으로 취소/); assert.equal(s.P.pays[id].status,'cancelled'); assert.equal(s.db.pays[id],'cancelled'); assert.equal(s.mails.length,0); }
  const s=setup(); const a=await s.post('u1',{action:'apply',form:FORM}), b=await s.post('u1',{action:'apply',form:FORM}); const ia=s.P.approve(a.order.merchant_uid,290000), ib=s.P.approve(b.order.merchant_uid,290000);
  await s.post('u1',{action:'verify',imp_uid:ia}); const d=await s.post('u1',{action:'verify',imp_uid:ib}); assert.equal(d.reason,'duplicate'); assert.equal(s.P.pays[ia].status,'paid'); assert.equal(s.P.pays[ib].status,'cancelled');
});
test('자동 취소가 실패하면 결제 번호를 알려 주고 새 결제를 막는다',async()=>{
  const s=setup(); const a=await s.post('u1',{action:'apply',form:FORM}); const id=s.P.approve(a.order.merchant_uid,5); s.P.cancelFails=1; const v=await s.post('u1',{action:'verify',imp_uid:id}); assert.equal(v.status,500); assert.equal(v.settled,false); assert.ok(v.message.includes(id)); assert.ok(!(id in s.db.pays));
});
test('결제하고 창을 닫았어도 다음에 이어서 처리한다. 새로 결제하게 하지 않는다',async()=>{
  const s=setup(); let a=await s.post('u1',{action:'apply',form:FORM}); s.P.approve(a.order.merchant_uid,290000); const r=await s.post('u1',{action:'status'}); assert.equal(r.recovered,true); assert.equal(r.application.status,'paid');
  const t=setup(); a=await t.post('u1',{action:'apply',form:FORM}); t.P.approve(a.order.merchant_uid,290000); const again=await t.post('u1',{action:'apply',form:FORM}); assert.equal(again.paid,true); assert.ok(!again.order); assert.equal(Object.keys(t.db.orders).length,1);
});
test('포트원이나 DB 가 응답하지 않으면 새 주문을 만들지 않고, 살아 있는 결제가 있을 수 있다고 알린다',async()=>{
  const s=setup(); const a=await s.post('u1',{action:'apply',form:FORM}); const id=s.P.approve(a.order.merchant_uid,290000); s.P.down=true;
  const v=await s.post('u1',{action:'verify',imp_uid:id}); assert.equal(v.status,500); assert.equal(v.settled,false); const b=await s.post('u1',{action:'apply',form:FORM}); assert.equal(b.status,500); assert.ok(!b.order); assert.equal((await s.post('u1',{action:'status'})).status,200);
  const d=setup({dbDown:true}); assert.equal((await d.post('u1',{action:'status'})).status,500);
});
test('다른 상품과 다른 사람의 결제는 취소하지 않는다',async()=>{
  const s=setup(); const a=await s.post('u1',{action:'apply',form:FORM}); const mine=s.P.approve(a.order.merchant_uid,290000), other=s.P.approve('SKOPOS-INT-1',59900), lost=s.P.approve('SKOPOS-CRS-none',290000);
  assert.equal((await s.post('u2',{action:'verify',imp_uid:mine})).reason,'other_account'); assert.equal((await s.post('u1',{action:'verify',imp_uid:other})).reason,'not_course'); assert.equal((await s.post('u1',{action:'verify',imp_uid:lost})).reason,'no_order'); assert.equal((await s.post('u1',{action:'verify',imp_uid:'imp_999999999999'})).reason,'not_found'); assert.equal((await s.post('u1',{action:'verify',imp_uid:'../x'})).reason,'bad_id');
  assert.ok(Object.values(s.P.pays).every(p=>p.status==='paid')); assert.ok(!s.log.includes('/payments/cancel'));
});
test('신청서가 모자라거나 받지 않는 때에는 까닭을 알려 준다',async()=>{
  const s=setup(); const a=await s.post('u1',{action:'apply',form:{...FORM,terms:'true'}}); assert.equal(a.status,400); assert.equal(a.field,'terms'); assert.match(a.message,/환불 기준/); assert.equal((await s.post('u1',{action:'apply'})).field,'name');
  for(const [st,code] of [['closed',403],['paused',403],['full',409],['held',409]]){ const r=await setup({state:st}).post('u1',{action:'apply',form:FORM}); assert.equal(r.status,code,st); assert.equal(r.reason,st); assert.ok(r.message); }
});
test('확인 메일(켰을 때만)의 금액과 날짜, 환불 기준은 신청 화면과 같다',async()=>{
  const s=setup({mailBuyer:true}); const a=await s.post('u1',{action:'apply',form:{...FORM,name:'시<험'}}); await s.post('u1',{action:'verify',imp_uid:s.P.approve(a.order.merchant_uid,290000)}); assert.equal(s.mails.length,2); const m=s.mails[1]; assert.equal(m.to,'who@example.invalid'); assert.match(m.text,/^안녕하세요\. 스코포스입니다\.\n\n시<험님, /); assert.ok(m.html.includes('시&lt;험님'));
  const page=read('course/apply.html').replace(/<[^>]+>/g,''); for(const w of ['290,000원','2월 20일(토)','3월 6일(토)','2월 18일(목)','2월 17일(수)','10,000원']) assert.ok(m.text.includes(w)&&page.includes(w),w); assert.ok(!/[\u2013\u2014]/.test(m.text));
});
test('얼리버드 SQL: 차수 표는 밖에서 읽을 수 없고, 화면에는 결제한 사람 수를 주지 않는다',()=>{
  assert.ok(EARLY.includes('alter table public.course_tiers enable row level security;')&&EARLY.includes('revoke all on public.course_tiers from anon, authenticated;')); assert.ok(!/create policy|grant /i.test(EARLY));
  for(const f of ['private.course_tier_rows(text,uuid)','private.course_offer(public.courses,uuid)','private.course_tier_list(public.courses)']) assert.ok(EARLY.includes("'"+f+"'"),f); assert.match(EARLY,/revoke all on function %s from public, anon, authenticated/);
  for(const m of EARLY.matchAll(/create or replace function (\S+?)\([\s\S]*?as \$\$/g)) assert.match(m[0],/security definer set search_path = ''/,m[1]);
  const list=EARLY.slice(EARLY.indexOf('function private.course_tier_list'),EARLY.indexOf('function public.course_state')); assert.ok(!/'(?:paid|held)', t\./.test(list)); assert.ok(EARLY.slice(EARLY.indexOf('function public.admin_course_applications')).includes("if not private.is_admin(uid) then return jsonb_build_object('ok', false, 'reason', 'forbidden')"));
});
test('SQL: 표는 밖에서 읽을 수 없고, 신청과 결제 함수는 서버만, 관리자 함수는 안에서 관리자인지 본다',()=>{
  for(const t of ['courses','course_applications','course_orders']) assert.ok(SQL.includes('alter table public.'+t+' enable row level security;'),t);
  assert.ok(SQL.includes('revoke all on public.courses, public.course_applications, public.course_orders from anon, authenticated;')); assert.ok(!/create policy/i.test(SQL));
  const svc=SQL.match(/-- 서버 함수\(service_role\)만[\s\S]*?end loop;/)[0]; for(const f of ['course_me','course_apply','course_confirm','course_reject']) assert.ok(svc.includes('public.'+f+'('),f); assert.match(svc,/revoke all on function %s from public, anon, authenticated/);
  for(const f of ['admin_course_applications','admin_course_cancel','admin_course_open']){ const i=SQL.indexOf('function public.'+f+'('); assert.ok(SQL.slice(i,i+900).includes("if not private.is_admin(uid) then return jsonb_build_object('ok', false, 'reason', 'forbidden')"),f); }
  for(const m of SQL.matchAll(/create or replace function (\S+?)\([\s\S]*?as \$\$/g)) if(!/clean_line/.test(m[1])) assert.match(m[0],/security definer set search_path = ''/,m[1]);
  assert.match(SQL,/check \(product in \('premium', 'couple', 'interior', 'course'\)\)/); assert.match(SQL,/mail_buyer\s+boolean not null default false/);
});
