// PDF 결과지 구성 점검 (2026-12-22): 22쪽 순서와 쪽 번호, 한 장 요약과 검사 정보, 점수 읽는 법, 참고한 연구와 검사의 성격
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const page = fs.readFileSync(path.join(__dirname,'..','skopos_premium_quiz.html'),'utf8').replace(/\r\n/g,'\n');
const between=(a,b)=>{const i=page.indexOf(a),j=page.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return page.slice(i,j);};
const pdf=between('async function downloadPDF(){','// ── 저장 (iOS');
const PG=vm.runInNewContext('('+pdf.match(/const PG = (\{[^}]+\});/)[1]+')');

test('PDF는 22쪽이고, 쪽 번호 표가 1~22쪽을 빠짐없이 가리킨다', ()=>{
  assert.match(pdf,/const PDF_TOTAL = 22;/);
  // TOP 3은 세 쪽(top, top+1, top+2)을 쓴다
  const nums=[]; for(const [k,v] of Object.entries(PG)){ nums.push(v); if(k==='top'){ nums.push(v+1,v+2); } }
  assert.deepEqual(nums.sort((a,b)=>a-b),Array.from({length:22},(_,i)=>i+1));
  assert.equal(PG.summary,2); assert.equal(PG.back,22);
});

test('쪽을 만드는 순서가 쪽 번호 순서와 같다', ()=>{
  const order=[...pdf.matchAll(/await addPage\(\w+, (PG\.\w+|pageNum), PDF_TOTAL\);/g)].map(m=>m[1]);
  assert.deepEqual(order,['PG.cover','PG.summary','PG.about','PG.map','PG.areas','PG.gap','PG.points','pageNum','PG.psy','PG.guide','PG.rooms','PG.dict','PG.plan','PG.season','PG.fit','PG.price','PG.use','PG.together','PG.feedback','PG.back']);
  assert.match(pdf,/const pageNum = PG\.top \+ rankIdx;/);
  // 쪽 머리글의 번호도 같은 표에서 읽는다
  assert.equal((pdf.match(/innerHeader\(\d+,/g)||[]).length,0);
  assert.equal((pdf.match(/addPage\(\w+, \d+,/g)||[]).length,0);
});

test('본문에서 다른 쪽을 가리킬 때 숫자를 직접 적지 않는다', ()=>{
  const body=pdf.split('\n').filter(l=>!/^\s*\/\//.test(l)).join('\n');
  assert.deepEqual(body.match(/\d+페이지/g)||[],[]);
  for(const k of ['gap','together','areas','fit','price','dict','top','use','plan','map','back']) assert.ok(body.includes('PG.'+k),k);
});

test('2쪽 한 장 요약: 유형, 가까운 유형, TOP 3, 먼저 해 볼 것, 덜 맞을 수 있는 것, 검사 정보', ()=>{
  const sum=between('const pSumHtml = `','let cSum = makeContainer(pSumHtml);');
  for(const w of ['한 장으로 보는 나의 결과','나의 유형','그다음으로 가까운 유형','가장 뚜렷한 영역 TOP 3','먼저 해 볼 3가지','덜 맞을 수 있는 것 3가지','검사 정보']) assert.ok(sum.includes(w),w);
  const cells=between('const infoCells = [','];');
  for(const w of ['검사일','발급일','결과 번호','문항 세트','채점 버전','답한 문항','다시 물은 문항']) assert.ok(cells.includes("['"+w+"'"),w);
  assert.match(cells,/\['검사일', testDay\]/); assert.match(cells,/\['발급일', today\]/);
  // 기록이 없는 예전 결과에는 지어내지 않고 "기록 없음"이라고 적는다
  assert.ok((cells.match(/'기록 없음'/g)||[]).length>=4);
});

test('5쪽 점수 읽는 법: 내 답 평균과 비교한 점수이고, 유형은 따로 계산한다고 적는다', ()=>{
  const areas=between('const p2Html = `','let c2 = makeContainer(p2Html);');
  assert.match(areas,/점수 읽는 법/);
  assert.match(areas,/다른 사람과 비교한 값이 아니에요/);
  assert.match(areas,/내가 전체 문항에 답한 평균을 기준으로/);
  assert.match(areas,/유형은 영역 점수와 따로, 144문항 전체의 답으로 계산해요/);
  assert.match(areas,/Object\.keys\(SEC_ITEM_DIR\[i\]\|\|\{\}\)\.length/);   // 영역별 문항 수는 채점 구성에서 읽는다
});

test('22쪽: 검사의 성격과 한계, 참고한 연구', ()=>{
  const back=between('const REFS_COMMON = [','let cN8 = makeContainer(pBackHtml);');
  for(const w of ['자기 보고식','의학적 진단이나 심리 평가를 대신하지 않으며','신뢰도와 타당도를 확인하는 연구는 아직 준비 단계','SDTI 검사 자체를 검증한 연구가 아닙니다','나의 공간 다짐','C-2026-029862','C-2026-031790']) assert.ok(back.includes(w),w);
  const refs=vm.runInNewContext('['+between('const REFS_COMMON = [','];').slice('const REFS_COMMON = ['.length)+']');
  const byGroup=vm.runInNewContext('('+between('const REF_BY_GROUP = ','};').slice('const REF_BY_GROUP = '.length)+'})');
  assert.equal(refs.length,7);
  assert.deepEqual(Object.keys(byGroup).sort(),['artistic','cozy','luxe','nature']);
  for(const r of refs.concat(Object.values(byGroup))){
    assert.match(r,/^[A-Z][A-Za-z]+, [A-Z]\. .*\((19|20)\d\d\)\. .+\.$/,r);   // 저자 (연도). 제목. 출처.
    assert.doesNotMatch(r,/[\u2014\u2013]/,r);
  }
  // 지난 점검에서 원문과 대조한 연구 다섯 편과 이론의 출처
  for(const w of ['Ulrich, R. S. (1984)','Science, 224(4647), 420-421','Saxbe, D. E., & Repetti, R. (2010)','36(1), 71-81','Gosling, S. D., Ko, S. J., Mannarelli, T., & Morris, M. E. (2002)','82(3), 379-398',
                  'Graham, L. T., Gosling, S. D., & Travis, C. K. (2015)','10(3), 346-356','Aron, E. N., & Aron, A. (1997)','73(2), 345-368','Kaplan, S. (1995)','15(3), 169-182','Appleton, J. (1975)']) assert.ok(refs.join('\n').includes(w),w);
});

test('예전 21쪽(컬러 팔레트, 궁합, 체크리스트)의 내용은 17쪽, 18쪽, 20쪽으로 옮겼다', ()=>{
  assert.ok(!pdf.includes('const p5Html'));
  const fit=between('const p4Html = `','let c4 = makeContainer(p4Html);'); assert.match(fit,/나의 공간 컬러 팔레트/); assert.match(fit,/\$\{paletteHtml\}/);
  const price=between('const p8Html = `','let c8 = makeContainer(p8Html);'); assert.match(price,/구매하기 전에 한 번 더 보는 체크리스트/);
  const together=between('const pTogetherHtml = `','let cN6 = makeContainer(pTogetherHtml);'); assert.match(together,/함께 사는 분도 검사해 보세요/);
});

test('30/60/90일 플랜의 단계 색은 직접 준다 (html2canvas에서 nth-child가 밀려 90일 표시가 보이지 않던 문제)', ()=>{
  assert.match(pdf,/const planColors = \['#DC1478','#1A1A2E','#8A5A1F'\];/);
  assert.match(pdf,/class="pdf-timeline-day" style="background:\$\{planColors\[i%3\]\}"/);
  assert.match(pdf,/실천 기록/);
});

test('조사 자리 표시("이(가)", "을(를)")가 결과 화면과 PDF에 남아 있지 않다', ()=>{
  assert.deepEqual(page.match(/[가-힣]\((가|를|는|와|로)\)|을\(를\)|이\(가\)|과\(와\)/g)||[],[]);
});
