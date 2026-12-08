// 무료 검사 유형 배분 (2026-12-09): 무작위 응답에서 12유형이 한쪽으로 쏠리지 않는지, 유형 가중치가 유형 정의와 맞는지 확인
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const s = fs.readFileSync(path.join(__dirname,'..','skopos_quiz.html'),'utf8');
function arr(name){let i=s.indexOf('const '+name+'=['),k=i+('const '+name+'=').length,d=0,q=null;for(;k<s.length;k++){const c=s[k];if(q){if(c==='\\'){k++;continue;}if(c===q)q=null;continue;}if(c==="'"||c==='"'||c==='`'){q=c;continue;}if(c==='[')d++;if(c===']'&&--d===0){k++;break;}}return s.slice(i,k).replace('const ','var ');}
const ci=s.indexOf('let _TAG_STATS=null;'),cj=s.indexOf('// ═══',ci);
const ctx=vm.createContext({});
vm.runInContext(arr('QS')+';'+arr('TYPES')+';var ans={};'+s.slice(ci,cj).replace('let _TAG_STATS','var _TAG_STATS'),ctx);
vm.runInContext(`var cnt={};(function(){let seed=12345;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
for(let n=0;n<20000;n++){ans={};QS.forEach((q,i)=>{ans[i]={tags:q.o[Math.floor(rnd()*q.o.length)].g};});const r=compute().type.id;cnt[r]=(cnt[r]||0)+1;}})()`,ctx);

test('22문항, 12유형',()=>{assert.equal(ctx.QS.length,22);assert.equal(ctx.TYPES.length,12);});
test('무작위 응답에서 모든 유형이 4~13% 사이로 나온다',()=>{
  for(const t of ctx.TYPES){const share=(ctx.cnt[t.id]||0)/20000;assert.ok(share>0.04&&share<0.13,t.id+' '+(share*100).toFixed(1)+'%');}
});
test('구조·정렬 추구형은 정돈·통제(control) 응답이 가장 큰 비중',()=>{
  const w=ctx.TYPES.find(t=>t.id==='minimal_grid').weight;
  assert.ok(w.control>=Math.max(...Object.entries(w).filter(([k])=>k!=='control').map(([,v])=>v)));
});
