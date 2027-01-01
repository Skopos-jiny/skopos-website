// 같은 사실을 화면마다 다르게 말하지 않게 하는 약속 (2027-01-01). 기준은 README.txt 의 "문구 기준".
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
// 화면에 나오지 않는 것(주석, 방문 통계용 이름)은 뺀다
const shown = f => read(f).replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/page_title:\s*'[^']*'/g, '');
const SALES = ['index.html', 'payment.html', 'skopos_premium_quiz.html', 'skopos_sample_result.html'];
const CUSTOMER = [...SALES, 'login.html', 'mypage.html', 'couple.html', 'business.html', 'interior-beta.html', 'interior-pay.html', 'event/index.html', 'course/index.html', 'course/apply.html', 'terms.html', 'privacy.html'];

test('상품 이름은 "정밀 검사" 하나로 쓴다', () => {
  for (const f of CUSTOMER) assert.ok(!/정밀 ?진단/.test(shown(f)), f + ' 에 "정밀 진단"이 남아 있음');
  for (const f of CUSTOMER) assert.ok(!/취향 욕구|공간 취향 유형/.test(shown(f)), f + ' 에 옛 유형 이름이 남아 있음');
});
test('신규 진행을 끝낸 기초 검사의 저장 결과 화면도 정밀 검사를 같은 말로 소개한다', () => {
  const s = shown('skopos_quiz.html'); assert.ok(!/정밀 진단|영구 열람|Sorokowska|공간 취향 유형/.test(s));
  assert.ok(!/거실·침실·주방(?!·서재)별 처방/.test(s));
});
test('열람 기간은 "기간 제한 없이"로 쓴다(약관 제3조와 같은 말)', () => { for (const f of CUSTOMER) assert.ok(!shown(f).includes('영구 열람'), f); });
test('이어하기 안내에는 "같은 기기" 조건이 함께 있다', () => {
  for (const f of ['index.html', 'skopos_sample_result.html']) {
    const s = shown(f).replace(/<[^>]+>/g, ''); let n = 0;
    for (const m of s.matchAll(/24시간 안에/g)) { n++; assert.ok(s.slice(Math.max(0, m.index - 40), m.index + 40).includes('같은 기기'), f + ': ' + s.slice(m.index - 40, m.index + 40)); }
    assert.ok(n >= 2, f);
  }
  assert.match(read('skopos_premium_quiz.html'), /이 기기·브라우저에서만 복원/);
  assert.match(read('skopos_premium_quiz.html'), /const PROGRESS_TTL=24\*60\*60\*1000/);
});
test('신뢰도 연구는 결과지, 샘플, 과정 화면이 모두 "준비 단계"라고 말한다', () => {
  for (const f of ['skopos_premium_quiz.html', 'skopos_sample_result.html', 'course/index.html']) assert.ok(read(f).includes('준비 단계'), f);
  for (const f of CUSTOMER) assert.ok(!/신뢰도[^<]{0,24}(진행 중|진행하고 있)/.test(shown(f)), f);
});
test('근거 표현: 연구를 "참고"했다고 쓰고, 주제가 다른 논문을 대지 않는다', () => {
  const s = shown('skopos_sample_result.html'); assert.ok(!/Sorokowska/.test(s), '대인 거리 연구는 빛·소리·촉감 민감도의 근거가 아니다'); assert.ok(!/연구로 확인된|연구를 바탕으로 설계/.test(s));
  assert.ok(!shown('skopos_premium_quiz.html').includes('각 18문항으로 깊이 측정'), '영역 점수는 18문항 가운데 그 영역을 직접 묻는 문항으로 계산한다');
});
test('공간별 처방은 결과지에 있는 네 곳(거실·침실·주방·서재)으로 쓴다', () => {
  for (const f of SALES) assert.ok(!/거실·침실·주방(?!·서재)/.test(shown(f)), f);
  assert.ok(!shown('index.html').includes('추천 이미지'), '결과지에는 공간 사진이 없다');
});
test('실천 플랜은 결과지와 같이 30·60·90일로 쓴다', () => { assert.ok(read('payment.html').includes('30·60·90일 실천 플랜')); assert.ok(read('skopos_premium_quiz.html').includes('30 / 60 / 90일 액션 플랜')); });
test('검사 화면의 영역 이름은 SECS 에 적힌 이름과 같다', () => {
  const s = read('skopos_premium_quiz.html'), block = s.slice(s.indexOf('const SECS=['), s.indexOf('];', s.indexOf('const SECS=[')));
  const secs = [...block.matchAll(/label:'([^']+)'.*?icon:'([^']+)'/g)].map(m => m[2] + ' ' + m[1]);
  assert.equal(secs.length, 8);
  secs.forEach((t, i) => assert.ok(s.includes('<div class="ld-stage" id="ldst' + i + '">' + t + '</div>'), t));
  assert.ok(!s.includes('q-insight'), '문항 위의 옛 이름표는 쓰지 않는다(위쪽 진행 막대에 영역 이름이 있다)');
});
test('이용권은 업체가 결과를 구매할 때 쓰인다고 안내한다(약관 제5조와 같은 말)', () => {
  const p = read('interior-pay.html'); assert.ok(p.includes('고객의 상담 가이드를 구매할 때 1회씩')); assert.ok(!p.includes('검사 링크를 보낼 때 1회씩'));
  assert.ok(read('terms.html').includes('고객이 동의한 결과를 이용권으로 구매해')); assert.ok(!read('business.html').includes('검사는 업체의 이용권으로 진행'));
});
test('실제로 쓰였던 이용권 코드나 개발용 안내를 손님 화면에 적지 않는다', () => {
  for (const f of CUSTOMER) assert.ok(!/INTERIORBETA/.test(read(f)), f);
  assert.ok(!/Netlify Function|Supabase 세션/.test(read('naver-callback.html')));
});
test('공유 그림: 1200x630 이고 한국어, 영어 화면이 각자의 그림을 쓴다', () => {
  for (const f of ['og-image-v4.jpg', 'og-image-en-v2.jpg', 'og-couple-v2.jpg', 'og-couple-en.jpg']) {
    const b = fs.readFileSync(path.join(root, f)); let i = 2;
    while (i < b.length && !(b[i] === 0xFF && b[i + 1] >= 0xC0 && b[i + 1] <= 0xC2)) i += 2 + b.readUInt16BE(i + 2);
    assert.deepEqual([b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)], [1200, 630], f);
  }
  for (const f of ['index.html', 'payment.html', 'skopos_premium_quiz.html', 'skopos_sample_result.html', 'event/index.html']) assert.ok(read(f).includes('og-image-v4.jpg') && !read(f).includes('og-image-v3.jpg'), f);
  for (const f of ['en/index.html', 'en/payment.html', 'en/skopos_premium_quiz.html', 'en/skopos_sample_result.html']) assert.ok(read(f).includes('og-image-en-v2.jpg'), f);
  assert.ok(read('couple.html').includes('og-couple-v2.jpg')); assert.ok(read('en/couple.html').includes('og-couple-en.jpg'));
});
test('바닥글의 저작권 연도는 모든 화면이 같다', () => {
  const files = ['index.html', 'skopos_premium_quiz.html', 'event/index.html', 'course/index.html', 'course/apply.html', 'guide/index.html', 'en/index.html', 'en/guide/index.html'];
  const years = new Set(files.flatMap(f => [...read(f).matchAll(/© ([\d-]+)/g)].map(m => m[1]))); assert.equal(years.size, 1, [...years].join());
});
