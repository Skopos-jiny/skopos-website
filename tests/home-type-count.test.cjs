// 화면에 적힌 숫자가 실제 제공 내용과 맞는지 확인한다: 유형 수(10유형 개편, 2026-12-22)와 컬러 팔레트 색 수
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

test('검사 시작 화면에 적힌 팔레트 색 수는 실제 팔레트(그룹마다 5색)와 같다', () => {
  const quiz = fs.readFileSync(path.join(__dirname, '..', 'skopos_premium_quiz.html'), 'utf8');
  const pals = [...quiz.matchAll(/^\s*palette:\s*\[([^\]]+)\]/gm)].map(m => m[1].split(',').length);
  assert.ok(pals.length >= 6, '그룹별 팔레트 ' + pals.length + '개');
  assert.deepEqual([...new Set(pals)], [5], '모든 팔레트는 5색');
  const said = (quiz.match(/<div class="feat-title">컬러 팔레트 (\d+)색<\/div>/) || [])[1];
  assert.equal(said, '5');
});
