// 정밀검사: 답을 빠르게 두 번 눌러도 다음 문항으로 한 번만 넘어가고 중간 문항이 비지 않는지 (2026-11-19)
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const page = fs.readFileSync(path.join(__dirname,'..','skopos_premium_quiz.html'),'utf8').replace(/\r\n/g,'\n');
const between=(a,b)=>{const i=page.indexOf(a),j=page.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return page.slice(i,j);};
const constant=n=>{const a=page.indexOf('const '+n+'=[');return page.slice(a,page.indexOf('\n];',a)+3);};

function load(){
  const el={classList:{add(){},remove(){}}};
  const ctx=vm.createContext({setTimeout,clearTimeout,setInterval,clearInterval,
    document:{querySelectorAll:()=>[el,el,el,el,el,el,el,el],querySelector:()=>el}});
  vm.runInContext(constant('SECS')+constant('QS')+
    'let cur=0,ans={},qTimer=null,timerEl=null,elapsed=0;let _advanceT=null;let renders=0;let results=0;'+
    'let retryPass=false,_reAsked=0;const toasts=[];function toast(m){toasts.push(m);} function trackEvent(){}'+
    'function saveProgress(){} function runResult(){results++;}'+
    'function renderQ(){clearInterval(qTimer);clearTimeout(_advanceT);_advanceT=null;renders++;}'+
    between('function recordAns(','// ── COMPUTE')+
    'globalThis.api={QS,selectOpt,nextQ,recordAns,toasts,get cur(){return cur},get ans(){return ans},set cur(v){cur=v},get retry(){return retryPass},get reAsked(){return _reAsked},get results(){return results}};',ctx);
  return ctx.api;
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));

for(const start of [0,5]){
  test('double click 40ms apart on Q'+(start+1)+' advances exactly one question', async()=>{
    const a=load(); a.cur=start;
    a.selectOpt(0); await wait(40); a.selectOpt(1);
    await wait(500);
    assert.equal(a.cur,start+1);
    assert.equal(a.ans[start].idx,1); // 마지막으로 누른 답이 기록됨
    assert.equal(a.ans[start+1],undefined);
  });
}
test('single click still advances once', async()=>{
  const a=load(); a.selectOpt(2); await wait(500); assert.equal(a.cur,1);
});

// 시간이 지나 넘어간 문항을 마지막에 한 번 더 묻는다 (2026-12-22)
test('모든 문항에 답했으면 마지막 문항 뒤에 바로 결과로 간다', ()=>{
  const a=load();
  for(let i=0;i<a.QS.length;i++){ a.cur=i; a.recordAns(i,0); }
  a.cur=a.QS.length-1; a.nextQ();
  assert.equal(a.results,1); assert.equal(a.retry,false);
});
test('넘어간 문항이 있으면 앞에서부터 한 번씩만 다시 묻고, 다 지나면 결과로 간다', ()=>{
  const a=load(), skipped=[3,40,143];
  for(let i=0;i<a.QS.length;i++){ if(!skipped.includes(i)){ a.cur=i; a.recordAns(i,1); } }
  a.cur=a.QS.length-1; a.nextQ();             // 마지막 문항(143번)도 시간 초과
  assert.equal(a.retry,true); assert.equal(a.reAsked,3); assert.equal(a.cur,3); assert.equal(a.results,0);
  assert.equal(a.toasts.length,1);
  a.recordAns(3,2); a.nextQ();                // 3번에 답함
  assert.equal(a.cur,40);
  a.nextQ();                                  // 40번은 또 시간 초과: 응답 없음으로 두고 다음으로
  assert.equal(a.cur,143); assert.equal(a.results,0);
  a.recordAns(143,0); a.nextQ();
  assert.equal(a.results,1);
  assert.equal(a.ans[40],undefined);          // 두 번 넘긴 문항은 응답 없음
  assert.equal(a.ans[3].idx,2); assert.equal(a.ans[143].idx,0);
});
test('다시 묻는 중에 모두 또 넘겨도 끝없이 돌지 않는다', ()=>{
  const a=load();
  a.cur=a.QS.length-1; a.nextQ();             // 144문항 모두 응답 없음
  assert.equal(a.retry,true); assert.equal(a.cur,0);
  let steps=0; while(a.results===0&&steps<1000){ a.nextQ(); steps++; }
  assert.equal(a.results,1); assert.equal(steps,a.QS.length);
});
