// 커플 결제 후 초대 코드가 없고 결제 화면의 재확인 기록도 사라진 경우: 커플 화면 상태 조회로 추가 결제 없이 1회만 복구 (2026-12-02)
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const src = fs.readFileSync(path.join(__dirname,'..','supabase/functions/couple/index.ts'),'utf8').replace(/^import .*;\r?\n/gm,'');
const COUPLE='SKOPOS SDTI 커플 진단 (2인)';

function setup(opts={}){
  const db = {
    users:{A:{id:'owner',email:'a@x'},B:{id:'partner',email:'b@x'},C:{id:'solo',email:'c@x'}},
    couples:opts.couples||[],
    payments:opts.payments||[{user_id:'owner',imp_uid:'imp_1',merchant_uid:'m_1',status:'paid',order_name:COUPLE,paid_at:'2026-12-01'}],
    premium_results:[],
  };
  let failInsert=opts.failInsert||0, inserts=0;
  const sb = {
    auth:{getUser:async t=>({data:{user:db.users[t]},error:db.users[t]?null:{}}),
      admin:{getUserById:async id=>({data:{user:Object.values(db.users).find(u=>u.id===id)}})}},
    from(table){
      const q={f:[],op:'select'};
      const match=r=>q.f.every(([k,op,v])=>op==='eq'?r[k]===v:op==='in'?v.includes(r[k]):op==='neq'?(r[k]!=null&&r[k]!==v):true);
      const run=async()=>{
        if(q.op==='insert'){
          if(failInsert>0){failInsert--;return{error:{message:'mock'}};}
          for(const r of q.row){
            if(table==='couples'&&r.imp_uid&&db.couples.some(c=>c.imp_uid===r.imp_uid))return{error:{code:'23505',message:'dup imp_uid'}};
          }
          inserts++; db[table].push(...q.row.map(r=>Object.assign({partner_id:null},r))); return{error:null};
        }
        if(q.op==='update'){const m=db[table].filter(match);m.forEach(r=>Object.assign(r,q.upd));return{data:m.map(r=>({id:r.id})),error:null};}
        if(table==='couples'&&q.or){return{data:db.couples.filter(c=>c.owner_id===q.or||c.partner_id===q.or),error:null};}
        let m=db[table].filter(match); if(q.lim) m=m.slice(0,q.lim);
        return{data:q.single?(m[0]||null):m,error:null};
      };
      const b={select(){return b},eq(k,v){q.f.push([k,'eq',v]);return b},in(k,v){q.f.push([k,'in',v]);return b},
        neq(k,v){q.f.push([k,'neq',v]);return b},is(){return b},
        or(s){q.or=(s.match(/owner_id\.eq\.([^,]+)/)||[])[1];return b},order(){return b},limit(n){q.lim=n;return b},
        maybeSingle(){q.single=true;return run()},insert(r){q.op='insert';q.row=r;return run()},
        update(u){q.op='update';q.upd=u;return b},then(res,rej){return run().then(res,rej)}};
      return b;
    }
  };
  const ctx = vm.createContext({createClient:()=>sb,process:{env:{}},console:{error(){}},serveNetlifyHandler:h=>{ctx.handler=h;}});
  vm.runInContext(src,ctx);
  const call = async(tok,body)=>{const r=await ctx.handler({httpMethod:'POST',headers:{authorization:'Bearer '+tok},body:JSON.stringify(body)});return {status:r.statusCode,body:JSON.parse(r.body)};};
  return {db,call,inserts:()=>inserts};
}

test('코드 없는 커플 결제자는 상태 조회 때 같은 결제로 코드 1개를 발급받는다',async()=>{
  const {db,call}=setup();
  const r=await call('A',{action:'status'});
  assert.equal(r.status,200); assert.equal(r.body.couple.role,'owner'); assert.match(r.body.couple.code,/^[A-Z0-9]{6}$/);
  assert.equal(db.couples.length,1); assert.equal(db.couples[0].imp_uid,'imp_1');
  const r2=await call('A',{action:'status'});
  assert.equal(r2.body.couple.code,r.body.couple.code); assert.equal(db.couples.length,1,'새로고침해도 코드가 늘지 않음');
  assert.equal(db.payments.length,1,'결제·이용권 기록이 늘지 않음');
});

test('복구한 코드로 파트너가 참여하면 파트너 이용권은 1개만 발급된다',async()=>{
  const {db,call}=setup();
  const code=(await call('A',{action:'status'})).body.couple.code;
  const j=await call('B',{action:'join',code}); assert.equal(j.status,200);
  await call('B',{action:'join',code}); await call('B',{action:'status'});
  assert.equal(db.payments.filter(p=>p.user_id==='partner').length,1);
  const o=await call('A',{action:'status'}); assert.equal(o.body.couple.paired,true);
});

test('이미 코드가 있으면 새로 만들지 않는다',async()=>{
  const {db,call,inserts}=setup({couples:[{id:1,code:'ABC123',owner_id:'owner',partner_id:null,imp_uid:'imp_1'}]});
  const r=await call('A',{action:'status'}); assert.equal(r.body.couple.code,'ABC123'); assert.equal(inserts(),0); assert.equal(db.couples.length,1);
});

test('취소된 커플 결제·단일 정밀검사 결제·파트너 이용권은 코드를 만들지 않는다',async()=>{
  const {db,call}=setup({payments:[
    {user_id:'owner',imp_uid:'imp_1',merchant_uid:'m_1',status:'cancelled',order_name:COUPLE},
    {user_id:'solo',imp_uid:'imp_2',merchant_uid:'m_2',status:'paid',order_name:'SKOPOS SDTI 정밀 검사'},
    {user_id:'partner',imp_uid:null,merchant_uid:'COUPLE-X',status:'free',order_name:'SKOPOS SDTI 커플 진단 (파트너 이용권)'},
  ]});
  for(const t of ['A','C','B']){const r=await call(t,{action:'status'});assert.equal(r.body.couple,null);}
  assert.equal(db.couples.length,0);
});

test('발급이 일시 실패해도 다음 조회에서 복구되고 중복되지 않는다',async()=>{
  const {db,call}=setup({failInsert:5});
  const r=await call('A',{action:'status'}); assert.equal(r.body.couple,null);
  const r2=await call('A',{action:'status'}); assert.match(r2.body.couple.code,/^[A-Z0-9]{6}$/); assert.equal(db.couples.length,1);
});
