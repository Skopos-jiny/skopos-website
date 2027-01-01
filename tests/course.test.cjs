// 디브리퍼 과정 화면(/course/, 2026-12-31)과 신청·결제 화면(/course/apply, 2027-01-01):
// 날짜와 시간, 환불 기준과 개인정보의 일치, 문구 기준, 연결, 실으면 안 되는 내용을 확인한다. 서버 쪽은 course-order.test.cjs
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.join(__dirname,'..');
const read = p => fs.readFileSync(path.join(ROOT,p),'utf8').replace(/\r\n/g,'\n');
const SITE = 'https://skopos.kr';
const PAGE = read('course/index.html');
const HOME = read('index.html');
const APPLY = read('course/apply.html');
const SQL = read('supabase/sql/2027-01-01_course_applications.sql');
const EARLY = read('supabase/sql/2027-01-01_course_early_bird.sql');
const decode = s => s.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#x27;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
const meta = (h,re) => { const m=h.match(re); return m?decode(m[1]):null; };
const visible = h => decode(h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' '));
const TEXT = visible(PAGE), ATEXT = visible(APPLY);
const DAY = ['일','월','화','수','목','금','토'];
const kday = (y,m,d) => DAY[new Date(Date.UTC(y,m-1,d)).getUTCDay()];
const between = (a,b,h=PAGE) => { const i=h.indexOf(a); assert.ok(i>=0,a); const j=h.indexOf(b,i); assert.ok(j>i,b); return h.slice(i,j); };
function resolves(href){
  const p = href.split('#')[0].split('?')[0];
  if(p==='/'||p==='') return true;
  const f = path.join(ROOT,p);
  if(p.endsWith('/')) return fs.existsSync(path.join(f,'index.html'));
  return fs.existsSync(f) || fs.existsSync(f+'.html');
}
function jpegSize(buf){
  assert.equal(buf.readUInt16BE(0),0xFFD8,'JPEG 이 아님');
  let i=2;
  while(i<buf.length){
    assert.equal(buf[i],0xFF); const mk=buf[i+1]; const len=buf.readUInt16BE(i+2);
    if(mk>=0xC0&&mk<=0xCF&&mk!==0xC4&&mk!==0xC8&&mk!==0xCC) return [buf.readUInt16BE(i+7),buf.readUInt16BE(i+5)];
    i+=2+len;
  }
  throw new Error('크기를 찾지 못함');
}

test('제목과 설명, 대표 주소, 공유 그림, 사이트맵이 맞고 링크가 모두 이어진다',()=>{
  const title = meta(PAGE,/<title>([^<]*)<\/title>/), desc = meta(PAGE,/<meta name="description" content="([^"]*)"/);
  assert.ok(title.length<=40,'제목 '+title.length+'자'); assert.ok(desc.length>=40&&desc.length<=80,'설명 '+desc.length+'자');
  for(const [k,v] of [['og:title',title],['og:description',desc],['og:url',SITE+'/course/'],['og:image',SITE+'/og-course.jpg']]) assert.equal(meta(PAGE,new RegExp('<meta property="'+k+'" content="([^"]*)"')),v,k);
  for(const [k,v] of [['twitter:title',title],['twitter:description',desc],['twitter:image',SITE+'/og-course.jpg']]) assert.equal(meta(PAGE,new RegExp('<meta name="'+k+'" content="([^"]*)"')),v,k);
  assert.equal(meta(PAGE,/<link rel="canonical" href="([^"]*)"/),SITE+'/course/');
  assert.deepEqual(jpegSize(fs.readFileSync(path.join(ROOT,'og-course.jpg'))),[1200,630]);
  assert.ok(read('sitemap.xml').includes('<loc>'+SITE+'/course/</loc>'));
  for(const m of PAGE.matchAll(/(?:href|src)="(\/[^"]*)"/g)) assert.ok(resolves(m[1]),'사이트 안 링크 '+m[1]);
  for(const m of PAGE.matchAll(/href="#([^"]+)"/g)) assert.ok(PAGE.includes('id="'+m[1]+'"'),'화면 안 이동 #'+m[1]);
  for(const j of PAGE.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(j[1]);
  assert.equal((PAGE.match(/<h1[ >]/g)||[]).length,1);
});

test('날짜와 요일이 맞고, 일정이 앞뒤로 어긋나지 않는다',()=>{
  const seen=[];
  for(const m of (TEXT+ATEXT).matchAll(/(?:(\d{4})년 )?(\d{1,2})월 (\d{1,2})일\(([일월화수목금토])\)/g)){
    const y=Number(m[1]||2027); assert.equal(y,2027,m[0]);
    assert.equal(m[4],kday(y,Number(m[2]),Number(m[3])),'요일 '+m[0]); seen.push(m[2]+'/'+m[3]);
  }
  for(const d of ['2/16','2/17','2/18','2/20','2/21','3/3','3/5','3/6','3/25','4/22','5/20']) assert.ok(seen.includes(d),'일정에 있는 날짜 '+d);
  const line=[...between('<ol class="c-date">','</ol>').matchAll(/<li[^>]*><b>([\s\S]*?)<\/b>/g)].map(x=>x[1].match(/(\d+)월 (\d+)일/)).map(x=>Number(x[1])*100+Number(x[2]));
  assert.equal(line.length,6); assert.deepEqual(line,[...line].sort((a,b)=>a-b),'일정이 날짜 순서다');
  // 시간표 제목의 날짜와 일정표의 날짜가 같다
  assert.match(between('id="day-basic"','</caption>'),/2027년 2월 20일\(토\), 온라인/); assert.match(between('id="day-adv"','</caption>'),/2027년 3월 6일\(토\), 서울/);
});

test('40분 막대, 단계 글, 읽어 주는 글의 분이 서로 같고 합이 40이다',()=>{
  const bar=[...between('<div class="c-bar"','</div>').matchAll(/--m:(\d+)/g)].map(x=>Number(x[1]));
  assert.equal(bar.reduce((a,b)=>a+b,0),40);
  const steps=[...between('<ol class="c-steps">','</ol>').matchAll(/<span>(\d+)~(\d+)분<\/span>/g)].map(x=>[Number(x[1]),Number(x[2])]);
  assert.deepEqual(steps.map(([a,b])=>b-a),bar); steps.forEach(([a],i)=>assert.equal(a,i?steps[i-1][1]:0));
  assert.deepEqual([...between('<div class="c-tick"','</div>').matchAll(/--at:(\d+)/g)].map(x=>Number(x[1])),[0,...steps.map(x=>x[1])]);
  assert.deepEqual([...PAGE.match(/<div class="c-bar" role="img" aria-label="([^"]*)"/)[1].matchAll(/ (\d+)분(?:,|$)/g)].map(x=>Number(x[1])),bar);
  // 막대 안의 글자도 실제 분과 같다(2분은 칸이 좁아 적지 않는다)
  for(const m of between('<div class="c-bar"','</div>').matchAll(/--m:(\d+)">(\d+)분/g)) assert.equal(m[1],m[2]);
});

test('하루 시간표는 10시에 시작해 17시에 마치고, 점심을 빼면 6시간이다',()=>{
  for(const [id,n] of [['day-basic',7],['day-adv',6]]){
    const t=between('id="'+id+'"','</table>');
    const rows=[...t.matchAll(/<tr( class="br")?><th scope="row">(\d\d):(\d\d)<\/th><td>([\s\S]*?)<\/td>/g)].map(x=>({br:!!x[1],at:Number(x[2])*60+Number(x[3]),label:visible(x[4]).trim()}));
    assert.equal(rows[0].at,600,id); assert.equal(rows.at(-1).at,1020,id); assert.equal(rows.at(-1).label,'마침',id);
    for(let i=1;i<rows.length;i++) assert.ok(rows[i].at>rows[i-1].at,id+' 순서');
    assert.equal(rows.filter(r=>!r.br).length,n,id+' 교시 수');
    const i=rows.findIndex(r=>r.label==='점심'); const lunch=rows[i+1].at-rows[i].at;
    assert.equal(lunch,60,id+' 점심'); assert.equal(1020-600-lunch,360,id+' 수업 시간');
  }
  assert.ok(TEXT.includes('합해서 12시간'));
});

test('첫 화면의 결과지 그림은 공개 샘플 결과지와 같다',()=>{
  const sample=[...read('skopos_sample_result.html').matchAll(/<div class="score-row"[^>]*>([\s\S]*?)<span class="score-tier">([^<]*)<\/span>/g)].map(m=>[m[1].match(/<span class="score-label">([^<]*)</)[1],(m[1].match(/score-dot filled/g)||[]).length,m[2]]);
  const mine=[...between('<div class="c-sheet">','<div class="c-say">').matchAll(/<div class="c-row(?: on)?"><span>([^<]*)<\/span><span class="c-dots"[^>]*>([\s\S]*?)<\/span><em>([^<]*)<\/em>/g)].map(m=>[m[1],(m[2].match(/class="f"/g)||[]).length,m[3]]);
  assert.equal(sample.length,8); assert.equal(mine.length,5); assert.deepEqual(mine,sample.slice(0,5));
});

test('소개 화면: 신청은 로그인해서 바로 결제한다. 이 화면에는 입력 칸이 없고, 전문가 과정은 준비 중이다',()=>{
  const html=PAGE.replace(/<script[\s\S]*?<\/script>/g,'');
  assert.ok(!/<form|<input|<textarea|<select|<iframe/i.test(html),'입력 칸은 /course/apply 에만 있다');
  assert.ok(!/이메일로 (?:신청|받)|15분 통화|결과 안내|과정 설명서|양식 복사|email_off|먼저 모십니다/.test(PAGE),'예전 신청 방법의 글이 남아 있지 않다');
  assert.equal((PAGE.match(/href="\/course\/apply"/g)||[]).length,4,'위쪽 메뉴, 첫 화면, 신청 방법, 마지막 안내에서 신청 화면으로 간다');
  const flow=[...between('<ol class="c-flow">','</ol>').matchAll(/<li><b>([^<]*)<\/b><em>([^<]*)<\/em>/g)];
  assert.deepEqual(flow.map(m=>m[1]),['로그인','신청서와 결제','과정을 여는지 안내','본인 정밀 검사']);
  const day=t=>[...t.matchAll(/(\d+)월 (\d+)일/g)].map(x=>Number(x[1])*100+Number(x[2]));
  assert.deepEqual(flow.slice(1).map(m=>day(m[2])),[[216],[217],[218]],'결제 마감, 여는지 안내, 본인 검사 순서');
  assert.ok(TEXT.includes('1기 신청은 2월 16일(화)까지 받고, 먼저 결제하신 여덟 분으로 마감합니다'));
  assert.match(PAGE,/<h3>전문가<small>준비 중<\/small><\/h3>/); assert.ok(TEXT.includes('일정과 수강료는 정해지지 않았습니다'));
  for(const w of ['290,000원','부가세 포함','8명','4명보다 적게 모이면','시험과 점수는 없습니다','고객에게 쓸 검사 이용권은 10매에 100,000원입니다','계약과 구매는 하지 않으셔도 됩니다']) assert.ok(TEXT.includes(w),w);
});

test('환불 기준: 소개 화면과 신청 화면의 표와 설명이 같고, 약관과 홈의 환불 창도 같은 내용이다',()=>{
  // 소개 화면은 낸 금액의 비율로, 신청 화면은 지금 수강료로 계산한 금액으로 적는다. 때와 덧붙인 조건은 같다
  const rows=(h,c)=>[...between('<table class="'+c+'">','</table>',h).matchAll(/<tr><th scope="row">([\s\S]*?)<\/th><td>([\s\S]*?)<\/td>/g)].map(m=>[visible(m[1]).trim(),visible(m[2]).trim()]), dots=(h,c)=>[...between('<table class="'+c+'">','</ul>',h).matchAll(/<li>([^\n]*)<\/li>/g)].map(m=>visible(m[1]).trim());
  const p=rows(PAGE,'c-back'), a=rows(APPLY,'a-back'); assert.deepEqual(p.map(r=>r[0]),a.map(r=>r[0])); assert.deepEqual(p.map(r=>r[1]),['내신 금액 전액','내신 금액의 절반','없음']); assert.deepEqual(a.map(r=>r[1]),['290,000원 전액','145,000원 절반','없음']);
  assert.deepEqual(dots(PAGE,'c-back').filter(x=>!/^절반은/.test(x)),dots(APPLY,'a-back'));
  const terms=read('terms.html'); const art=h=>visible(h.slice(h.indexOf('제4조의2 (교육'),h.indexOf('제5조 (업체 서비스)'))).replace(/\s+/g,' ').trim();
  assert.match(terms,/<h3 id="course">제4조의2/); assert.match(APPLY,/href="\/terms#course"/); assert.equal(art(terms).replace(/^.*?제4조의2/,'제4조의2'),art(HOME).replace(/^.*?제4조의2/,'제4조의2'),'약관 두 곳이 같다');
  for(const w of ['첫 수업(베이직)이 시작되기 전에는 결제한 금액 전액','둘째 수업(심화)이 시작되기 전에는 결제한 금액의 절반','둘째 수업이 시작된 뒤에는 환불하지 않습니다','1매에 10,000원','받은 수강료를 모두 환불','그 수업의 수강료를 환불']) assert.ok(art(terms).includes(w),w);
  const refund=visible(HOME.slice(HOME.indexOf('id="modal-refund"'))); for(const w of ['교육 과정 (SDTI 디브리퍼 과정)','베이직이 시작되기 전: 결제한 금액 전액 환불','심화가 시작되기 전: 결제한 금액의 절반 환불','심화가 시작된 뒤: 환불 없음','1매에 10,000원으로 계산해 뺌']) assert.ok(refund.includes(w),w);
  // 약관을 동의 기록의 판(terms_version)과 맞춘다: 약관을 고치면 DB 의 값도 바꾼다
  const ver=SQL.match(/'2027-06-01T00:00:00\+09:00', '(\d{4})-(\d\d)-(\d\d)'\)/); assert.ok(terms.includes('개정: '+ver[1]+'년 '+Number(ver[2])+'월 '+Number(ver[3])+'일'));
});

test('신청 화면: 필요한 칸만 받고, 확인란은 미리 표시하지 않으며, 금액과 마감이 DB 의 값과 같다',()=>{
  const form=between('<form id="vForm"','</form>',APPLY);
  assert.deepEqual([...form.matchAll(/<(?:input|textarea) id="(f\w+)" name="(\w+)"/g)].map(m=>m[2]),['name','phone','email','job','clients','plan']);
  const ck=[...form.matchAll(/<input type="checkbox" id="(c\w+)"([^>]*)>/g)]; assert.deepEqual(ck.map(m=>m[1]),['cAttend','cNotice','cTerms','cPrivacy']); for(const m of ck) assert.ok(!/checked/.test(m[2]));
  for(const m of form.matchAll(/<(?:input|textarea) id="(\w+)"/g)) assert.ok(form.includes('for="'+m[1]+'"')||/type="checkbox"/.test(m.input.slice(m.index,m.index+60)),'이름표 '+m[1]);
  const seed=SQL.match(/values \('debriefer-1', '([^']*)', '([^']*)', (\d+), (\d+), (\d+),\s*'([^']*)'/); const won=Number(seed[3]).toLocaleString('ko-KR')+'원';
  assert.equal(seed[3],'290000'); assert.match(APPLY,new RegExp('const PRICE = '+seed[3]+';')); assert.ok(between('class="a-sum"','</div>',APPLY).includes(won)); assert.ok(APPLY.includes("won(offer.price) + ' 결제하고 신청하기'")&&APPLY.includes('>'+won+' 결제하고 신청하기</button>'));
  assert.equal(seed[4],'8'); assert.equal(seed[5],'4'); assert.ok(ATEXT.includes('여덟 자리')&&ATEXT.includes('네 분보다 적게 모이면'));
  const last=new Date(Date.parse(seed[6])-1000+9*3600e3); assert.equal((last.getUTCMonth()+1)+'/'+last.getUTCDate(),'2/16','마감은 2월 16일이 끝날 때'); assert.ok(ATEXT.includes('2월 16일(화). 여덟 분이 차면 먼저 마감합니다'));
  assert.match(APPLY,/<meta name="robots" content="noindex">/); assert.ok(!read('sitemap.xml').includes('/course/apply'));
  // 결제 금액과 주문 번호는 서버가 준 값을 쓴다
  assert.match(APPLY,/merchant_uid: o\.merchant_uid, name: o\.name, amount: o\.amount/); assert.ok(!/SKOPOS-CRS-/.test(APPLY));
  for(const m of APPLY.matchAll(/(?:href|src)="(\/[^"]*)"/g)) assert.ok(resolves(m[1]),'사이트 안 링크 '+m[1]);
  // 사업자 정보는 홈에 적은 값과 같다
  const biz=visible(between('class="g-foot-biz"','</p>',APPLY)); for(const m of between('<div class="footer-biz-grid">','</div>',HOME).matchAll(/<span><b>(상호|대표자|사업자등록번호|통신판매업 신고번호|주소|대표전화)<\/b>([^<]+)<\/span>/g)) assert.ok(biz.includes(m[2]),m[1]);
  assert.ok(visible(between('class="c-foot-biz"','</p>')).length>60);
});

test('얼리버드: 소개 화면, 신청 화면, 약관의 금액과 날짜가 DB 의 차수 표와 같다',()=>{
  const price=Number(SQL.match(/values \('debriefer-1', '[^']*', '[^']*', (\d+),/)[1]), won=n=>n.toLocaleString('ko-KR')+'원';
  const tiers=[...EARLY.matchAll(/^  \('debriefer-1', (\d), '([^']+)', (\d+), (\d+), '([^']+)'\)/gm)].map(m=>({no:Number(m[1]),name:m[2],rate:Number(m[3]),seats:Number(m[4]),end:m[5]}));
  assert.deepEqual(tiers.map(t=>[t.no,t.name,t.rate,t.seats]),[[1,'1차 얼리버드',30,2],[2,'2차 얼리버드',20,2]]);
  const box=between('<table class="c-early"','</table>'), rows=[...box.matchAll(/<tr data-tier="(\d)"><th scope="row">([^<]+)<span>([^<]+)<\/span><\/th><td><b>([^<]+)<\/b><small><\/small><\/td><\/tr>/g)];
  assert.deepEqual(rows.map(m=>[Number(m[1]),m[2],m[4]]),tiers.map(t=>[t.no,t.name,won(price*(100-t.rate)/100)])); rows.forEach((m,i)=>assert.ok(m[3].includes(tiers[i].rate+'%&nbsp;할인')&&/두 분/.test(m[3]),m[3]));
  const end=new Set(tiers.map(t=>t.end)); assert.equal(end.size,1); const last=new Date(Date.parse([...end][0])-1000+9*3600e3), day=(last.getUTCMonth()+1)+'월 '+last.getUTCDate()+'일('+DAY[last.getUTCDay()]+')'; assert.equal(day,'1월 31일(일)');
  assert.ok(PAGE.includes("Date.parse('"+[...end][0]+"')"),'화면에서 글을 감추는 때'); assert.ok(visible(box).includes(day+'까지는')); assert.ok(visible(between('class="c-eb"','</p>')).includes(day+'까지')); assert.ok(between('<details data-early>','</details>').includes(day+'까지'));
  assert.ok(TEXT.includes('할인율은 얼리버드가 끝난 뒤에 받는 '+won(price)+'을 기준으로 계산했습니다')); assert.ok(APPLY.includes("'(얼리버드가 끝난 뒤에 받는 금액)에서 '"));
  const half=between('<table class="c-back">','</ul>').match(/<li>(절반은[^<]*)<\/li>/)[1]; for(const p of [price,...tiers.map(t=>price*(100-t.rate)/100)]) assert.ok(half.includes(won(p/2)),won(p/2));
  for(const [f,h] of [['terms.html',read('terms.html')],['index.html',HOME]]) assert.ok(h.includes('수강료 '+won(price)+' (2027년 1월 31일까지 얼리버드 '+tiers.map(t=>t.no+'차 '+won(price*(100-t.rate)/100)).join(', ')+', 차수마다 2명)'),f);
  assert.ok(read('en/terms.html').includes('first round ₩203,000, second round ₩232,000, two places each'));
  // 신청 화면: 본 금액을 함께 보내고, 그사이 바뀌었으면 결제창을 열지 않는다
  assert.match(APPLY,/call\(\{ action: 'apply', form: f, expect: offer\.price \}\)/); assert.match(APPLY,/if \(j\.reason === 'price' && j\.offer\) \{ setOffer\(j\.offer\); msg\(j\.message, true\); return; \}/);
  assert.ok(APPLY.indexOf("j.reason === 'price'")<APPLY.indexOf('IMP.request_pay')); assert.equal((APPLY.match(/data-price>290,000원</g)||[]).length,3); assert.ok(read('admin.html').includes('data.tiers'));
});

test('신청서의 개인정보: 신청 화면과 개인정보처리방침(두 곳)이 같은 내용을 적고, 영어 방침에도 있다',()=>{
  const line=h=>{const m=h.match(/<li><b>교육 과정 신청 시:<\/b>([^\n]*)<\/li>/);assert.ok(m);return m[1];}, rev=h=>h.slice(h.indexOf('교육 과정 신청 시:')).match(/개정: (\d{4}년 \d{1,2}월 \d{1,2}일)/)[1];   // 홈에는 약관의 개정일도 있어 방침 쪽에서 찾는다
  const priv=read('privacy.html'); assert.equal(line(priv),line(HOME)); assert.equal(rev(priv),rev(HOME));
  const box=visible(between('<details id="priv">','</details>',APPLY));
  for(const w of ['이름','휴대폰 번호','이메일 주소','하는 일','지금 만나는 고객','해 보고 싶은 활동','결제 확인','수업 준비와 안내','수료증 발급','신청 마감 뒤 30일 안에','과정이 끝난 뒤 30일 안에']) assert.ok(box.includes(w)&&line(priv).includes(w),w);
  assert.ok(box.includes('동의하지 않으셔도 됩니다')&&box.includes('5년 보관')); assert.match(between('<details id="priv">','</details>',APPLY),/href="\/privacy"/);
  for(const h of [priv,HOME]){ assert.ok(h.includes('인테리어 공간욕구검사 결과, 교육 과정 신청서</li>')); assert.ok(h.includes('결제 기록, 교육 과정 신청서.')); assert.ok(!h.includes('신청 메일')); }
  for(const f of ['en/privacy.html','en/index.html']) assert.ok(read(f).includes('When you apply for a course:'),f);
});

test('정밀 검사 화면과 앱은 교육 과정 결제를 본인 검사 이용권으로 본다',()=>{
  // 이용권 조회가 "인테리어가 아닌 결제"를 기준으로 하기 때문이다. 이 조건을 바꾸면 수강생의 본인 검사가 열리지 않는다
  for(const f of ['skopos_premium_quiz.html','app/skopos-app.js']){ const s=read(f); assert.match(s,/\.neq\('product', 'interior'\)/,f); assert.ok(!/neq\('product', 'course'\)/.test(s),f); }
  assert.ok(ATEXT.includes('지금 로그인하신 계정으로 바로 하실 수 있습니다')); assert.ok(SQL.includes("'paid', v_paid, c.order_name"));
});

test('마이페이지와 관리자 화면에서 신청을 볼 수 있다',()=>{
  const my=read('mypage.html'), ad=read('admin.html');
  assert.match(my,/id="courseCard" hidden/); assert.match(my,/renderAdminLink\(\), renderCourse\(\)\]\)/); assert.match(my,/rpc\('my_courses'\)/); assert.match(my,/교육 과정 신청서<\/li>/);
  for(const f of ['admin_course_applications','admin_course_cancel','admin_course_open']) assert.ok(ad.includes("rpc('"+f+"'")&&SQL.includes('function public.'+f+'('),f);
  assert.match(ad,/data-view="course"/);
});

test('문구 기준: 자격·수입·검증을 부풀리지 않고, 과정의 한계를 적는다',()=>{
  assert.ok(!/[\u2014\u2013\u2015]/.test(TEXT+ATEXT),'줄표');
  for(const w of ['공인','인증','합격','등급','특허','검증된','국내 최초','유일','100%','무료 검사','3분 검사','12가지','셀인하자','굿파트너','견적','선착순','마감 임박','월 수입','보장']) assert.ok(!TEXT.includes(w)&&!ATEXT.includes(w),w);
  const rest=visible(PAGE.replace(/<table class="c-early"[\s\S]*?<\/table>\s*<span class="c-early-n"[\s\S]*?<\/span>/,'')); assert.ok(!rest.includes('할인')&&!ATEXT.includes('할인'),'할인은 얼리버드 표에만 적는다');
  assert.equal((TEXT.match(/자격증/g)||[]).length,1,'자격증은 "자격증이 아니라 수료증입니다" 한 번만'); assert.equal((ATEXT.match(/자격증/g)||[]).length,1); assert.ok(ATEXT.includes('자격증이 아닌 수료증 과정이고, 강의나 고객 연결과 수입을 약속하지 않는다는 점'));
  for(const w of ['자격증이 아니라 수료증입니다','수입을 약속하지 않습니다','환경심리학 연구를 참고해 설계한 자기 보고식 검사','신뢰도 연구는 준비 단계','SDTI는 진단이나 치료가 아닙니다']) assert.ok(TEXT.includes(w),w);
});

test('검사 문항과 채점 값은 싣지 않는다',()=>{
  const quiz=read('skopos_premium_quiz.html'); const a=quiz.indexOf('const QS=['); assert.ok(a>=0);
  const ctx=vm.createContext({}); vm.runInContext(quiz.slice(a,quiz.indexOf('\n];',a)+3)+'globalThis.QS=QS;',ctx);
  const items=JSON.parse(JSON.stringify(ctx.QS)); assert.equal(items.length,144);
  const flat=s=>s.replace(/\s|[.,?!'"“”]/g,''); const mine=flat(TEXT+ATEXT);
  const texts=[]; (function walk(v){ if(typeof v==='string'){ if(/[가-힣]/.test(v)&&flat(v).length>=9) texts.push(flat(v)); } else if(v&&typeof v==='object') Object.values(v).forEach(walk); })(items);
  assert.ok(texts.length>=144); for(const t of texts) assert.ok(!mine.includes(t),'검사 문항이 실려 있음');
  for(const w of ['보정','기준값','판정 재료','예시 문항','비중']) assert.ok(!TEXT.includes(w),w);
});

test('홈에서 들어가는 길이 있고, 영어 화면에는 한국어 과정 안내가 없다',()=>{
  assert.equal((HOME.match(/href="\/course\/"/g)||[]).length,2,'홈 안내 구역과 아래쪽 링크');
  assert.ok(HOME.indexOf('class="course-note"')>HOME.indexOf('회원 혜택 배너'),'검사 안내보다 아래에 둔다');
  assert.ok(!/href="\/course\//.test(read('en/index.html')));
});
