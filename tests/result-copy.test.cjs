// 결과 화면과 PDF의 설명 점검 (2026-12-22)
// 유형과 영역 점수의 계산 방식 설명, 근거 없이 단정하는 문장, 영역 해설의 "~형" 이름, 해설문 구간, 레이더 축 이름, 검사일과 발급일
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const page = fs.readFileSync(path.join(__dirname,'..','skopos_premium_quiz.html'),'utf8').replace(/\r\n/g,'\n');
const between=(a,b)=>{const i=page.indexOf(a),j=page.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return page.slice(i,j);};
const constant=n=>{const a=page.indexOf('const '+n+'=[');assert.ok(a>=0,n);return page.slice(a,page.indexOf('\n];',a)+3);};
const insightsSrc=between('const SECTION_INSIGHTS = {','\n};')+'\n};';
const ctx=vm.createContext({});
vm.runInContext(constant('SECS')+constant('TYPES')+insightsSrc+between('function getScoreLevel(','// 영역별 해석문 안전 조회')+between('function getScoreScale(','const SECS=[')+
  'globalThis.api={SECS,TYPES,SECTION_INSIGHTS,getScoreLevel,getScoreScale};',ctx);
const {SECS,TYPES,SECTION_INSIGHTS,getScoreLevel,getScoreScale}=ctx.api;

test('영역 해설: 8개 영역마다 4단계 해설이 있고, 제목과 본문에 유형처럼 읽히는 "~형" 이름이 없다', ()=>{
  const typeWords=Array.from(TYPES,t=>t.plain.split(' ').pop());   // 회복형, 충전형, 감성형, …
  for(const sec of SECS){
    const d=SECTION_INSIGHTS[sec.key]; assert.ok(d,sec.key);
    for(const lv of ['low','mid','high','veryhigh']){
      const x=d[lv]; assert.ok(x&&x.headline&&x.body&&x.behavior&&x.impl,sec.key+' '+lv);
      assert.doesNotMatch(x.headline,/형$/,sec.key+' '+lv+' 제목: '+x.headline);
      for(const w of typeWords.concat(['마스터형','큐레이터형','정돈형','중심형','활용형','컬러리스트'])){
        assert.ok(!(x.headline+x.body+x.behavior).includes(w),sec.key+' '+lv+': '+w);
      }
    }
  }
});

test('영역 해설: 남과 비교하거나 타고났다고 단정하는 문장이 없다', ()=>{
  const all=JSON.stringify(SECTION_INSIGHTS);
  for(const w of ['다른 사람보다','남들보다','타고난','화가 수준','1~2일은','거의 매주','1분 안에','친구들이']) assert.ok(!all.includes(w),w);
});

test('해설문 구간이 단계 이름 구간과 같다 (0~100점 모두)', ()=>{
  const want={1:'low',2:'mid',3:'mid',4:'high',5:'veryhigh'};
  for(let v=0;v<=100;v++) assert.equal(getScoreLevel(v),want[getScoreScale(v).tier],v+'점');
  assert.equal(getScoreLevel(20),'low'); assert.equal(getScoreLevel(21),'mid');
  assert.equal(getScoreLevel(60),'mid'); assert.equal(getScoreLevel(61),'high');
  assert.equal(getScoreLevel(80),'high'); assert.equal(getScoreLevel(81),'veryhigh');
});

test('레이더 그림의 축 이름은 점수표 영역 이름의 앞부분이다', ()=>{
  for(const sec of SECS){
    const short=String(sec.short||'').replace(/\|/g,' ');
    assert.ok(short.length>=3,sec.key);
    assert.ok(sec.label.startsWith(short),sec.key+': '+short+' / '+sec.label);
  }
  const radar=between('function buildRadarSVG(t,scores){','\n}\n');
  assert.match(radar,/SECS\.map\(sec=>String\(sec\.short\|\|sec\.label\)/);
  assert.ok(!page.includes("['감각','공간','소품','컬러','라이프','관계','정체성','회복']"));
  assert.ok(!page.includes('감각·공간·소품·컬러·라이프·관계·정체성·회복'));
});

test('유형과 영역 점수를 따로 계산한다고 화면과 PDF에 적혀 있다', ()=>{
  assert.equal((page.match(/8개 영역 점수의 조합/g)||[]).length,0);
  assert.match(page,/유형은 144문항 전체의 답으로, 영역 점수는 영역을 직접 묻는 문항으로 따로 계산해요\. 그래서 유형과 TOP 3 영역이 조금 다르게 보일 수 있어요\./);
  assert.match(page,/8개 영역 점수와는 따로 계산해서, 유형과 TOP 3 영역이 조금 다르게 보일 수 있어요\./);
});

test('근거 없이 단정하던 문장이 결과 화면과 PDF에 남아 있지 않다', ()=>{
  for(const w of ['타고난 공간 성향','유행이 바뀌어도 잘 변하지 않아요','언제나 더 정확합니다','대체로 안정적으로 유지됩니다','가장 확실한 증거',
                  'Winston Churchill (1943)','사람을 만들어내는 도구다','정식 등록된 검사 도구']){
    assert.ok(!page.includes(w),w);
  }
  assert.match(page,/"우리가 건물을 만들지만, 그 뒤에는 건물이 우리를 만든다\."/);
  assert.match(page,/윈스턴 처칠, 1943년 영국 하원 연설/);
  // PDF의 저작권 고지 두 곳
  assert.equal((page.match(/SDTI의 검사 문항과 검사 엔진은 한국저작권위원회에 저작권 등록되어 법적으로 보호받고 있습니다\./g)||[]).length,2);
});

test('PDF 검사일은 검사한 날, 발급일은 PDF를 만든 날이다', ()=>{
  const pdf=between('async function downloadPDF(){','// ── 저장 (iOS');
  assert.match(pdf,/const testDay = \(resultInfo && resultInfo\.date instanceof Date/);
  assert.match(pdf,/검사일 \$\{testDay\}/);
  assert.match(pdf,/발급일 \$\{today\}/);
  assert.doesNotMatch(pdf,/검사일 \$\{today\}/);
  // 저장된 결과에서 검사 정보 읽기
  const c2=vm.createContext({QS:{length:144}});
  vm.runInContext(between('function infoFromStored(row){','function typeLine(')+'globalThis.f=infoFromStored;',c2);
  const a=c2.f({id:77,created_at:'2026-12-01T03:00:00+00:00',quiz_version:'P2.0',scoring_version:'2026-12-22-t10',responses:{v:'P2.0',re:2,items:[['P1-001',3,900],['P2-004',null,null],['P1-005',0,700]]}});
  assert.equal(a.date.toISOString(),'2026-12-01T03:00:00.000Z');
  assert.equal(a.qv,'P2.0'); assert.equal(a.sv,'2026-12-22-t10'); assert.equal(a.answered,2); assert.equal(a.total,3); assert.equal(a.re,2); assert.equal(a.id,'77');
  // 예전 결과(응답 원본이 없는 결과)도 오류 없이 읽는다
  const b=c2.f({id:5,created_at:'2026-11-18T10:00:00Z',scoring_version:null,responses:null});
  assert.equal(b.qv,''); assert.equal(b.answered,null); assert.equal(b.total,144); assert.equal(b.re,0); assert.equal(b.id,'5');
  const c=c2.f({}); assert.equal(c.date,null); assert.equal(c.id,'');
});

test('샘플 결과지의 TOP 1 해설이 정밀 검사의 영역 해설과 같은 글이다', ()=>{
  const sample = fs.readFileSync(path.join(__dirname,'..','skopos_sample_result.html'),'utf8');
  const x=SECTION_INSIGHTS.restore.veryhigh;
  assert.ok(sample.includes('<strong>'+x.headline+'</strong> '+x.body),'제목과 본문');
  assert.ok(sample.includes(x.behavior),'일상 행동 패턴');
  assert.ok(sample.includes(x.impl),'인테리어 시사점');
  for(const w of ['회복 최우선형','다른 사람보다 회복']) assert.ok(!sample.includes(w),w);
});
