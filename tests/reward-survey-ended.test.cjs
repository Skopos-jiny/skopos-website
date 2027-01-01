// 보상 설문 종료 (2027-01-01): 정밀 검사를 마친 뒤 커피쿠폰 설문을 띄우지 않고 곧바로 결과를 보여 주는지 확인
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const PAGES = ['skopos_premium_quiz.html', 'en/skopos_premium_quiz.html'];

test('정밀 검사 화면에 커피쿠폰 안내와 보상 설문이 없다', () => {
  for (const f of PAGES) {
    const s = read(f);
    assert.ok(!/커피\s*쿠폰|coffee coupon/i.test(s), f + ' 에 커피쿠폰 안내가 남아 있음');
    assert.ok(!/id="srv"|id="rvBox"|rvStart|rvEligible|reward_survey/.test(s), f + ' 에 보상 설문 화면이나 코드가 남아 있음');
  }
});

test('정밀 검사 화면은 휴대폰 번호를 받지 않고 설문 응답을 저장하지 않는다', () => {
  for (const f of PAGES) {
    const s = read(f);
    assert.ok(!/intake_responses/.test(s), f + ' 가 설문 응답 표에 쓰고 있음');
    assert.ok(!/type="tel"|type=tel/.test(s), f + ' 에 전화번호 입력 칸이 남아 있음');
  }
});

test('검사를 마치면 결과를 그린 뒤 곧바로 결과 화면을 연다', () => {
  for (const f of PAGES) {
    const s = read(f);
    const i = s.indexOf('const reveal = ()=>{');
    assert.ok(i > 0, f + ' 에 결과 화면을 여는 부분이 없음');
    const j = s.indexOf('};', i);
    assert.match(s.slice(i, j), /show\('sr'\)/, f);
    assert.match(s.slice(j, j + 40), /^\};\s*\n\s*reveal\(\);/, f + ' 가 결과 화면을 바로 열지 않음');
  }
});

test('영어판 덧댐 목록에 없어진 설문을 가리는 항목이 남아 있지 않다', () => {
  const p = read('i18n/en/patches.cjs');
  assert.ok(!/const RV = \{|rvEligibleQuick/.test(p));
});
