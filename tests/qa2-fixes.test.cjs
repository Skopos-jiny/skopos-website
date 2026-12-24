// 2026-12-23 전체 QA 2차에서 찾은 것의 수정이 유지되는지 본다
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const HAN = /[\u3131-\u318E\uAC00-\uD7A3]/;

test('계절 가이드 신청 뒤 표시가 아직 없는 발송을 약속하지 않는다', () => {
  for (const f of ['skopos_premium_quiz.html', 'en/skopos_premium_quiz.html']) {
    const s = read(f);
    assert.ok(!s.includes('매 계절 첫날 시즌 가이드를 보내드려요'), f);
    assert.ok(!/on the first day of (each|every) season/i.test(s), f);
  }
  assert.match(read('skopos_premium_quiz.html'), /첫 가이드가 준비되면 \$\{email\} 으로 알려 드릴게요/);
  assert.match(read('en/skopos_premium_quiz.html'), /We will let you know at \$\{email\} when the first guide is ready/);
});

test('커플 안내 띠는 서버 연결이 실패해도 화면 오류를 내지 않는다', () => {
  for (const f of ['skopos_premium_quiz.html', 'en/skopos_premium_quiz.html']) {
    const s = read(f);
    const i = s.indexOf('async function showCoupleBanner(){');
    const body = s.slice(i, s.indexOf('async function saveResult(', i));
    assert.ok(i > 0 && /\n\s*try\{/.test(body) && /\}catch\(e\)\{\}\n\}/.test(body), f);
  }
});

test('언어 전환 링크는 휴대폰에서 누를 수 있는 크기다', () => {
  for (const f of ['terms.html', 'privacy.html', 'login.html', 'interior-beta.html', 'couple.html', '404.html', 'interior-pay.html',
    'en/terms.html', 'en/privacy.html', 'en/login.html', 'en/interior-beta.html', 'en/couple.html', 'en/404.html', 'en/interior-pay.html']) {
    assert.match(read(f), /\.lang-alt a\{display:inline-block;padding:10px 14px;/, f);
  }
  for (const f of ['payment.html', 'skopos_premium_quiz.html', 'skopos_sample_result.html', 'en/payment.html', 'en/skopos_premium_quiz.html', 'en/skopos_sample_result.html']) {
    assert.match(read(f), /\.lang-foot a\{display:inline-block;padding:10px 14px;/, f);
  }
});

test('약관과 개인정보처리방침은 대표 주소와 언어 짝을 알린다', () => {
  for (const slug of ['terms', 'privacy']) {
    const ko = read(slug + '.html'), en = read('en/' + slug + '.html');
    assert.ok(ko.includes('<link rel="canonical" href="https://skopos.kr/' + slug + '">'), slug);
    assert.ok(en.includes('<link rel="canonical" href="https://skopos.kr/en/' + slug + '">'), 'en/' + slug);
    for (const s of [ko, en]) {
      assert.ok(s.includes('<link rel="alternate" hreflang="ko" href="https://skopos.kr/' + slug + '">'));
      assert.ok(s.includes('<link rel="alternate" hreflang="en" href="https://skopos.kr/en/' + slug + '">'));
      assert.ok(s.includes('<link rel="alternate" hreflang="x-default" href="https://skopos.kr/' + slug + '">'));
    }
  }
});

test('종료한 기초 검사 화면의 머리 정보에 무료 검사 안내가 남아 있지 않다', () => {
  const head = read('skopos_quiz.html').split('</head>')[0];
  const meta = (head.match(/<title>[^<]*<\/title>|<meta (?:name|property)="(?:description|keywords|og:title|og:description|twitter:title|twitter:description)" content="[^"]*">/g) || []).join('\n');
  assert.ok(meta.length > 100);
  assert.doesNotMatch(meta, /무료|22문항|3분/);
  assert.ok(!/"price":"0"/.test(head), '0원 상품 표시가 남아 있음');
  assert.match(head, /<meta name="robots" content="noindex, follow">/);
});

test('업체 초대 정밀검사 안내는 영어 화면에서 영어로 나온다', () => {
  const page = read('en/skopos_premium_quiz.html');
  assert.match(page, /<script src="\/en\/skopos-premium-biz\.js\?v=\d+"/);
  assert.ok(!/src="\/skopos-premium-biz\.js/.test(page), '영어 화면이 한국어 스크립트를 부름');
  const en = read('en/skopos-premium-biz.js');
  const code = en.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n').replace(/\/\/[^\n]*/g, '');
  const left = (code.match(/[\u3131-\u318E\uAC00-\uD7A3]+/g) || []).filter(w => w !== '한국어');
  assert.deepEqual(left, [], '영어 스크립트에 남은 한글');
  assert.match(en, /has asked you to take the SDTI Full Test/);
  assert.match(en, /location\.replace\('\/en\/interior-beta\?i=' \+ code\)/);
  assert.match(en, /href="\/en\/mypage"/);
  // 두 언어 모두 안내 창 안에 언어 전환 링크가 있고, 초대 코드를 그대로 넘긴다
  for (const s of [en, read('skopos-premium-biz.js')]) {
    assert.match(s, /'<a href="\/skopos_premium_quiz' \+ q \+ '" hreflang="ko" lang="ko"/);
    assert.match(s, /'<a href="\/en\/skopos_premium_quiz' \+ q \+ '" hreflang="en" lang="en"/);
    assert.match(s, /\+ langLink\(\) \+/);
  }
  // 두 파일의 구조(함수·서버 호출)는 같다
  const calls = s => (s.match(/rpc\('[a-z_]+'/g) || []).join(',');
  assert.equal(calls(en), calls(read('skopos-premium-biz.js')));
  assert.ok(HAN.test(read('skopos-premium-biz.js')));
});
