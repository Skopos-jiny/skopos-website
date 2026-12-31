// 디브리퍼 과정 소개 화면(/course/, 2026-12-31): 날짜와 시간, 문구 기준, 연결, 실으면 안 되는 내용을 확인한다.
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
const decode = s => s.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#x27;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
const meta = (h,re) => { const m=h.match(re); return m?decode(m[1]):null; };
const visible = h => decode(h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' '));
const TEXT = visible(PAGE);
const DAY = ['일','월','화','수','목','금','토'];
const kday = (y,m,d) => DAY[new Date(Date.UTC(y,m-1,d)).getUTCDay()];
const between = (a,b) => { const i=PAGE.indexOf(a); assert.ok(i>=0,a); const j=PAGE.indexOf(b,i); assert.ok(j>i,b); return PAGE.slice(i,j); };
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
  for(const m of TEXT.matchAll(/(?:(\d{4})년 )?(\d{1,2})월 (\d{1,2})일\(([일월화수목금토])\)/g)){
    const y=Number(m[1]||2027); assert.equal(y,2027,m[0]);
    assert.equal(m[4],kday(y,Number(m[2]),Number(m[3])),'요일 '+m[0]); seen.push(m[2]+'/'+m[3]);
  }
  for(const d of ['2/18','2/20','2/21','3/3','3/5','3/6','3/25','4/22','5/20']) assert.ok(seen.includes(d),'일정에 있는 날짜 '+d);
  const line=[...between('<ol class="c-date">','</ol>').matchAll(/<li[^>]*><b>([\s\S]*?)<\/b>/g)].map(x=>x[1].match(/(\d+)월 (\d+)일/)).map(x=>Number(x[1])*100+Number(x[2]));
  assert.equal(line.length,5); assert.deepEqual(line,[...line].sort((a,b)=>a-b),'일정이 날짜 순서다');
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

test('신청을 받지 않는 상태로 보이고, 전문가 과정은 준비 중이다',()=>{
  assert.ok(TEXT.includes('1기 신청은 아직 받지 않습니다'));
  assert.ok(!/<form|<input|<iframe/i.test(PAGE),'신청 폼이 없다'); assert.ok(!/payment|interior-pay|docs\.google\.com\/forms|forms\.gle/.test(PAGE),'결제나 신청 주소가 없다');
  assert.match(PAGE,/<h3>전문가<small>준비 중<\/small><\/h3>/); assert.ok(TEXT.includes('일정과 수강료는 정해지지 않았습니다'));
  for(const w of ['290,000원','부가세 포함','8명','4명보다 적게 모이면','시험과 점수는 없습니다']) assert.ok(TEXT.includes(w),w);
});

test('문구 기준: 자격·수입·검증을 부풀리지 않고, 과정의 한계를 적는다',()=>{
  assert.ok(!/[\u2014\u2013\u2015]/.test(TEXT),'줄표');
  for(const w of ['공인','인증','합격','등급','특허','검증된','국내 최초','유일','100%','무료 검사','3분 검사','12가지','셀인하자','굿파트너','견적','선착순','할인','마감 임박','월 수입','보장']) assert.ok(!TEXT.includes(w),w);
  assert.equal((TEXT.match(/자격증/g)||[]).length,1,'자격증은 "자격증이 아니라 수료증입니다" 한 번만');
  for(const w of ['자격증이 아니라 수료증입니다','수입을 약속하지 않습니다','환경심리학 연구를 참고해 설계한 자기 보고식 검사','신뢰도 연구는 준비 단계','SDTI는 진단이나 치료가 아닙니다']) assert.ok(TEXT.includes(w),w);
});

test('검사 문항과 채점 값은 싣지 않는다',()=>{
  const quiz=read('skopos_premium_quiz.html'); const a=quiz.indexOf('const QS=['); assert.ok(a>=0);
  const ctx=vm.createContext({}); vm.runInContext(quiz.slice(a,quiz.indexOf('\n];',a)+3)+'globalThis.QS=QS;',ctx);
  const items=JSON.parse(JSON.stringify(ctx.QS)); assert.equal(items.length,144);
  const flat=s=>s.replace(/\s|[.,?!'"“”]/g,''); const mine=flat(TEXT);
  const texts=[]; (function walk(v){ if(typeof v==='string'){ if(/[가-힣]/.test(v)&&flat(v).length>=9) texts.push(flat(v)); } else if(v&&typeof v==='object') Object.values(v).forEach(walk); })(items);
  assert.ok(texts.length>=144); for(const t of texts) assert.ok(!mine.includes(t),'검사 문항이 실려 있음');
  for(const w of ['보정','기준값','판정 재료','예시 문항','비중']) assert.ok(!TEXT.includes(w),w);
});

test('홈에서 들어가는 길이 있고, 영어 화면에는 한국어 과정 안내가 없다',()=>{
  assert.equal((HOME.match(/href="\/course\/"/g)||[]).length,2,'홈 안내 구역과 아래쪽 링크');
  assert.ok(HOME.indexOf('class="course-note"')>HOME.indexOf('회원 혜택 배너'),'검사 안내보다 아래에 둔다');
  assert.ok(!read('en/index.html').includes('/course/'));
});
