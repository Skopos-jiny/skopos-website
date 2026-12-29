// 피클 미니앱 "스코포스 공간 욕구 검사" v0 (2026-12-29): 소개, 결과지 샘플, 구매 연결, skopos.kr 연결 확인.
// 피클 미니앱의 제약(바깥 자원 금지, 고정 링크, 알림 창 금지, prompt: 문장 120자)과 사이트 표기(문항 수, 유형 이름, 가격)가 맞는지 확인한다.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname,'..');
const read = p => fs.readFileSync(path.join(ROOT,p),'utf8');
const MINI = read('pickle-sdti/index.html');
const APP = read('pickle-sdti/app.py');
const QUIZ = read('skopos_premium_quiz.html');
const HOME = read('index.html');
const SAMPLE = read('skopos_sample_result.html');
const decode = s => s.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#x27;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
const visible = h => decode(h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' '));
const noComment = h => h.replace(/<!--[\s\S]*?-->/g,'');
const TEXT = visible(MINI);
const UTM = 'utm_source=pickle&utm_medium=miniapp&utm_campaign=sdti_app';

test('미니앱 화면: 바깥 자원을 부르지 않고 알림 창과 클립보드를 쓰지 않는다',()=>{
  const h = noComment(MINI);
  assert.match(h,/<meta name="robots" content="noindex">/);
  assert.ok(!/<script[^>]*\ssrc=/i.test(h),'바깥 스크립트 없음');
  assert.ok(!/<link\b/i.test(h),'바깥 스타일·글꼴 없음');
  assert.ok(!/@import|url\(\s*['"]?https?:/i.test(h),'스타일 안의 바깥 주소 없음');
  assert.ok(!/<(img|iframe|video|audio|object|embed)\b/i.test(h),'바깥 그림·틀 없음');
  assert.ok(!/\balert\s*\(|\bconfirm\s*\(|\bprompt\s*\(/.test(h),'알림 창 없음');
  assert.ok(!/navigator\.clipboard|execCommand/.test(h),'클립보드 없음');
  assert.ok(!/\.href\s*=|setAttribute\(\s*['"]href|window\.open|location\.(href|assign|replace)\s*[=(]/.test(h),'스크립트로 주소를 만들거나 옮기지 않는다');
  assert.ok(!/eyJ[A-Za-z0-9_-]{10,}\./.test(MINI+APP),'토큰 꼴의 글자가 없다');
});

test('미니앱 화면: 열리는 링크는 skopos.kr 의 고정 주소이고 유입 표시가 붙어 있다',()=>{
  const hrefs = [...noComment(MINI).matchAll(/href="([^"]*)"/g)].map(m=>decode(m[1]));
  assert.ok(hrefs.length>=5 && new Set(hrefs).size<=100);
  const ask = hrefs.filter(h=>h.startsWith('prompt:'));
  for(const a of ask) assert.ok([...a].length<=120,'prompt: 문장은 120자 안(피클이 그보다 길면 막는다)');
  const links = hrefs.filter(h=>!h.startsWith('prompt:'));
  for(const u of links){
    assert.ok(u.startsWith('https://skopos.kr/'),u);
    const p = u.slice('https://skopos.kr'.length).split('?')[0];
    assert.ok(fs.existsSync(path.join(ROOT,p)) || fs.existsSync(path.join(ROOT,p+'.html')),'사이트에 있는 화면: '+p);
  }
  const want = {'/skopos_sample_result':1,'/payment':1,'/skopos_premium_quiz':1,'/mypage':1};
  for(const p of Object.keys(want)) assert.ok(links.includes('https://skopos.kr'+p+'?'+UTM),'유입 표시가 붙은 링크: '+p);
  // 결제 화면은 plan 이 couple 이 아니면 정밀 검사다
  assert.match(read('payment.html'),/get\('plan'\) === 'couple'\) \? 'couple' : 'single'/);
});

test('미니앱 화면: 검사 설명과 가격이 사이트 표기와 같다',()=>{
  for(const s of ['144문항','35분 내외','8개 영역','10가지 유형','22쪽 결과지(PDF)','29,900원','구매하기 전에, 리모델링하기 전에 내 공간 욕구부터','결과지 샘플 먼저 보기']) assert.ok(TEXT.includes(s),s);
  assert.ok(read('payment.html').includes('29,900'),'결제 화면의 가격');
  assert.ok(visible(SAMPLE).includes('144 문항') && visible(SAMPLE).includes('22 쪽 PDF 리포트'),'샘플 화면의 숫자');
  assert.equal((QUIZ.match(/\{s:\d,type:'(?:scale|choice)'/g)||[]).length,144,'정밀 검사 문항 수');
  // 유형 10가지: 이름은 홈 화면에, 한 줄 설명은 정밀 검사 화면에 같은 글자로 있다
  const block = MINI.slice(MINI.indexOf('<div class="types"'), MINI.indexOf('</section>', MINI.indexOf('<div class="types"')));
  const types = [...block.matchAll(/<div><b>([^<]+형)<\/b><span>([^<]+)<\/span><\/div>/g)].map(m=>[m[1],m[2]]);
  assert.equal(types.length,10);
  assert.equal(new Set(types.map(t=>t[0])).size,10);
  for(const [name,line] of types){ assert.ok(HOME.includes(name),'홈 화면에 있는 유형 이름: '+name); assert.ok(QUIZ.includes("label:'"+line+"'"),'정밀 검사 화면의 한 줄 설명: '+name+' / '+line); }
});

test('미니앱 화면: 결과지 샘플은 사이트의 샘플 화면을 줄인 것이다',()=>{
  const sample = visible(SAMPLE);
  const rows = [...MINI.matchAll(/<div><span>([^<]+)<\/span><i class="dots" aria-hidden="true">([●○]{5})<\/i><em[^>]*>([^<]+)<\/em><\/div>/g)].map(m=>[m[1],m[2],m[3]]);
  assert.equal(rows.length,8,'8개 영역');
  for(const [area,dots,level] of rows){
    assert.ok(QUIZ.includes("label:'"+area+"'"),'정밀 검사 화면의 영역 이름: '+area);
    assert.ok(sample.includes(area+' '+[...dots].join(' ')+' '+level),'샘플 화면과 같은 영역, 점, 정도: '+area+' '+dots+' '+level);
  }
  for(const s of ['고요한 회복형','집에 오면 조용히 긴장을 풀고 싶은 유형','어둑한 간접 조명','방음 커튼','린넨·양모 소재','물건을 덜어낸 여백','혼자 머무는 조용한 자리','나를 한눈에 알기','TOP 3 핵심 욕구 정밀 분석','30 / 60 / 90일 플랜','예산대별 쇼핑 가이드']){
    assert.ok(TEXT.includes(s),s); assert.ok(sample.includes(s),'샘플 화면에도 있는 글: '+s);
  }
});

test('미니앱 화면: 글 기준을 지킨다',()=>{
  for(const [name,src] of [['미니앱',TEXT],['미니앱 백엔드',APP]]){
    for(const w of ['무료 검사','3분 검사','할인','쿠폰','특가','선착순','12가지','셀인하자','굿파트너','시공','견적','특허','최고','유일','1순위만 공개','국내 최초','100%']) assert.ok(!src.includes(w),name+': '+w);
    assert.ok(!/[\u2012-\u2015\u2212]/.test(src),name+': 줄표 없음');
  }
  assert.ok(TEXT.includes('저작권 등록'),'저작권 등록 표기');
  assert.ok(TEXT.includes('참고해 설계한'),'연구를 참고해 설계했다는 표기');
  assert.ok(TEXT.includes('진단이 아닙니다'));
  // 무료 맛보기 검사는 넣지 않는다: 문항 문구가 미니앱에 없다
  const firstItems = [...QUIZ.matchAll(/\{s:\d,type:'(?:scale|choice)',\s*t:'([^']+)'/g)].slice(0,144).map(m=>m[1]);
  assert.equal(firstItems.length,144);
  for(const t of firstItems) assert.ok(!MINI.includes(t),'검사 문항을 싣지 않는다: '+t.slice(0,20));
});

test('미니앱 화면: 기기에 남기는 것은 마지막으로 연 때 하나다',()=>{
  const keys = [...MINI.matchAll(/'(sdtiapp\.[A-Za-z0-9]+)'/g)].map(m=>m[1]);
  assert.deepEqual([...new Set(keys)],['sdtiapp.lastOpen']);
  assert.equal((MINI.match(/localStorage\.setItem\(/g)||[]).length,1);
  assert.ok(!/sessionStorage|indexedDB|document\.cookie/.test(MINI));
  assert.match(MINI,/fetch\('api\/health'/);
  assert.equal((MINI.match(/fetch\(/g)||[]).length,1,'부르는 곳은 같은 미니앱의 api/health 하나');
});

test('미니앱 백엔드: skopos.kr 상태 조회 하나만 부르고 아무것도 받거나 남기지 않는다',()=>{
  const urls = [...APP.matchAll(/https?:\/\/[^\s"')]+/g)].map(x=>x[0]);
  assert.deepEqual([...new Set(urls)].sort(),['https://skopos.kr/','https://skopos.kr/api/event-entry'].sort());
  assert.equal((APP.match(/urlopen\(/g)||[]).length,1);
  assert.match(APP,/"User-Agent": "skopos-pickle-miniapp\/[0-9.]+ \(\+https:\/\/skopos\.kr\/\)"/,'자기 이름을 밝힌다(파이썬 기본 User-Agent 는 skopos.kr 앞단에서 403 으로 막힌다)');
  const code = APP.replace(/"""[\s\S]*?"""/g,'');
  assert.ok(!/\bopen\(|\bos\.|subprocess|socket|eval\(|exec\(|pickle\.load|print\(|logging/.test(code),'파일, 명령, 기록을 쓰지 않는다');
  assert.match(APP,/^from flask import Flask, jsonify$/m,'화면에서 받는 값이 없다(flask 의 request 를 쓰지 않는다)');
  assert.match(APP,/method="GET"/);
  const routes = [...APP.matchAll(/@app\.route\("([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(routes,['/api/health']);
  const imports = [...APP.matchAll(/^(?:import|from) ([a-z_.]+)/gm)].map(x=>x[1]).sort();
  assert.deepEqual(imports,['flask','json','urllib.error','urllib.request']);
  assert.ok(JSON.parse(read('_routes.json')).include.includes('/api/event-entry'),'상태 조회 주소가 사이트에 켜져 있다');
  assert.match(read('_headers'),/^\/pickle-sdti\/app\.py\n  Content-Type: text\/plain; charset=utf-8$/m);
});
