// 홈 화면의 유형 수 숫자가 10유형 개편(2026-12-22)과 맞는지 확인한다
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
test('홈의 "공간 욕구 유형" 숫자는 10이다', () => {
  const nums = [...html.matchAll(/>(\d+)<\/div><div class="(?:hstat-l|num-label)">공간 욕구 유형</g)].map(m => m[1]);
  assert.equal(nums.length, 2, '숫자 칸 2곳(첫 화면, 숫자 띠)');
  assert.deepEqual(nums, ['10', '10']);
});
