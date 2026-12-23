// 2026-12-23 QA 수정: PDF 저장 시트, 앱 안 브라우저 안내, 결제 확인 실패 때 이중 결제 방지
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
// 함수 선언 하나를 원문에서 잘라 낸다 (중괄호 짝 맞춤)
function fnSource(src, head){
  const i = src.indexOf(head); assert.ok(i >= 0, head + ' 없음');
  let d = 0, j = src.indexOf('{', i);
  for (; j < src.length; j++) { const c = src[j]; if (c === '{') d++; else if (c === '}') { d--; if (d === 0) break; } }
  return src.slice(i, j + 1);
}

test('PDF: 다 만든 뒤에는 자동 공유·새 창 열기를 하지 않고, 저장 시트에서 누를 때 저장한다', () => {
  const s = read('skopos_premium_quiz.html');
  const dl = fnSource(s, 'async function downloadPDF(){');
  assert.ok(!/navigator\.share\(/.test(dl), 'downloadPDF 안에서 navigator.share 를 직접 부르면 아이폰에서 막힌다');
  assert.ok(!/window\.open\(/.test(dl), 'downloadPDF 안에서 window.open 을 직접 부르면 아이폰에서 막힌다');
  assert.match(dl, /const savedBySheet = isIOS\(\) \|\| isInApp\(\);/);
  assert.match(dl, /setPdfReady\(pdf\.output\('blob'\), filename, t\);\s*openPdfSheet\('ready'\);/);
  assert.match(dl, /if\(isInApp\(\) && !force && openPdfSheet\('pre'\)\) return;/, '앱 안에서는 만들기 전에 안내 시트를 먼저 보여 준다');
  const save = fnSource(s, 'async function savePdfFromSheet(){');
  assert.match(save, /navigator\.share\(\{files:\[file\]/);
  assert.match(save, /window\.open\(r\.url, '_blank'\)/);
  for (const id of ['pdfSheet', 'pdfSheetSave', 'pdfSheetOpen', 'pdfSheetExt', 'pdfSheetCopy', 'pdfSheetTry', 'pdfSheetHelp'])
    assert.ok(s.includes('id="' + id + '"'), id + ' 요소 없음');
  assert.match(s, /id="pdfSheetSave" onclick="savePdfFromSheet\(\)"/);
});

test('앱 안 브라우저: 정밀 검사 첫 화면과 연령 선택 화면에 안내가 있고, 기본 브라우저로 여는 주소를 만든다', () => {
  const s = read('skopos_premium_quiz.html');
  assert.equal((s.match(/data-inapp-notice hidden/g) || []).length, 2);
  const ctx = {};
  const mk = ua => new Function('navigator', 'location', 'resultType', 'resultInfo', 'btoa',
    fnSource(s, 'function isInApp(){') + fnSource(s, 'function externalUrl(u){') + fnSource(s, 'function quizHomeUrl(){') + fnSource(s, 'function resultUrl(){') +
    'return {inapp:isInApp(), ext:externalUrl("https://skopos.kr/x?a=1"), result:resultUrl()};')(
    {userAgent: ua}, {origin: 'https://skopos.kr', pathname: '/skopos_premium_quiz.html'}, {id: 'sanctuary_zen'}, {id: '777'}, x => Buffer.from(x, 'binary').toString('base64'));
  const kakao = mk('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126 Mobile Safari/537.36 KAKAOTALK 10.8.5');
  assert.equal(kakao.inapp, true);
  assert.equal(kakao.ext, 'kakaotalk://web/openExternal?url=' + encodeURIComponent('https://skopos.kr/x?a=1'));
  assert.equal(kakao.result, 'https://skopos.kr/skopos_premium_quiz?r=' + encodeURIComponent(Buffer.from('sanctuary_zen').toString('base64')) + '&result_id=777');
  const insta = mk('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 330.0');
  assert.equal(insta.inapp, true);
  assert.equal(insta.ext, 'x-safari-https://skopos.kr/x?a=1');
  for (const ua of ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36'])
    assert.equal(mk(ua).inapp, false, ua);
  void ctx;
});

// 서버가 실제로 돌려주는 실패 문구(verify-payment, interior-order)를 화면이 어떻게 나누는지 확인한다.
// 다시 결제해도 되는 것은 "취소됐거나 승인되지 않은 것이 분명한" 응답뿐이다.
const SETTLED = [
  [400, '취소된 결제입니다.'],
  [400, '결제가 완료되지 않았습니다. (ready)'],
  [400, '결제 번호 형식이 올바르지 않습니다.'],
  [400, '결제 금액이 일치하지 않아 자동 취소했습니다.'],
  [400, '커플 진단은 로그인 후 쿠폰 없이 결제할 수 있어요. 결제를 자동 취소했습니다.'],
  [401, '쿠폰 사용에는 로그인이 필요합니다. 결제를 자동 취소했으니 로그인 후 다시 시도해 주세요.'],
  [400, '쿠폰 검증에 실패하여 결제를 자동 취소했습니다. (사용 기한이 지난 쿠폰입니다.)'],
  [400, '쿠폰을 사용할 수 없어 결제를 자동 취소했습니다.'],
  [403, '10회 이용권은 등록 업체 전용 상품이라 결제를 자동 취소했습니다.'],
];
const HOLD = [
  [500, '결제 기록 저장에 실패했습니다. 다시 확인해 주세요. 문제가 계속되면 관리자에게 문의해 주세요.'],
  [500, '결제 확인에 실패했고 자동 취소도 완료되지 않았습니다. 결제 번호(imp_1)를 skopos@skopos.kr 로 보내 주시면 바로 환불해 드리겠습니다.'],
  [500, '쿠폰 처리와 결제 취소에 실패했습니다. 관리자에게 결제 내역 확인을 요청해 주세요.'],
  [400, '결제 정보를 조회하지 못했습니다.'],
  [400, '포트원 인증에 실패했습니다.'],
  [400, '결제 정보가 일치하지 않습니다. 관리자에게 문의해 주세요.'],
  [409, '이미 다른 계정으로 처리된 결제입니다. 관리자에게 문의해 주세요.'],
  [409, '결제 기록을 확인할 수 없습니다. 관리자에게 문의해 주세요.'],
  [500, '이용권 적립에 실패했어요. 결제 번호(imp_1)로 문의해 주시면 바로 처리해 드릴게요.'],
  [500, '서버 오류가 발생했습니다.'],
  [502, ''],
];
test('결제 확인 실패: 취소·미승인이 분명한 응답만 다시 결제할 수 있고, 그 밖에는 결제 버튼을 잠근다', () => {
  const pay = read('payment.html'), intr = read('interior-pay.html');
  const f1 = new Function(fnSource(pay, 'function paymentSettled(status,message){') + 'return paymentSettled;')();
  const f2 = new Function(fnSource(intr, 'function settled(status, message){') + 'return settled;')();
  for (const f of [f1, f2]) {
    for (const [st, m] of SETTLED) assert.equal(f(st, m), true, '다시 결제 가능이어야 함: ' + m);
    for (const [st, m] of HOLD) assert.equal(f(st, m), false, '결제 잠금이어야 함: ' + st + ' ' + m);
  }
  // 서버 문구가 바뀌면 이 표도 함께 고쳐야 한다: 표의 "자동 취소" 문구가 서버 코드에 실제로 있는지 본다
  const server = read('supabase/functions/verify-payment/index.ts') + read('supabase/functions/interior-order/index.ts');
  for (const frag of ['결제 금액이 일치하지 않아 자동 취소했습니다.', '취소된 결제입니다.', '결제 기록 저장에 실패했습니다.', '자동 취소도 완료되지 않았습니다', '결제 정보를 조회하지 못했습니다.'])
    assert.ok(server.includes(frag), '서버 코드에 없는 문구: ' + frag);
});

test('결제 화면: 실패 분기에서 결제 번호를 남기고 잠금 안내를 띄우며, 결제 모듈이 없어도 화면이 죽지 않는다', () => {
  const pay = read('payment.html');
  const v = fnSource(pay, 'async function verifyAndStart(impUid,merchantUid,name,email,attempt){');
  assert.match(v, /else\{savePendingVerify\(impUid,merchantUid\);showPayHold\(result\.message\|\|'결제 확인을 마치지 못했어요\.',impUid\);\}/);
  assert.match(v, /\}catch\(err\)\{savePendingVerify\(impUid,merchantUid\);showPayHold\('결제 검증 서버에 연결하지 못했습니다\.',impUid\);\}/);
  assert.match(v, /showPanel\('panelLogin'\);showAlert\('loginAlert','로그인이 만료되어/, '로그인 만료 안내는 로그인 화면에 보여야 한다');
  assert.ok(!/showAlert\('payAlert','로그인이 만료되어/.test(v));
  const hold = fnSource(pay, 'function showPayHold(msg,impUid){');
  assert.match(hold, /b\.disabled=true/);
  assert.match(hold, /다시 결제하지 말고/);
  const rq = fnSource(pay, 'function requestPay(){');
  assert.match(rq, /if\(pendingVerify\(\)\)\{showPayHold\(\);return;\}/);
  assert.match(rq, /if\(!window\.IMP\)\{showAlert\('payAlert','결제 모듈을 불러오지 못했어요/);
  assert.ok(!/\nIMP\.init\(IMP_CODE\);/.test(pay), 'IMP.init 은 결제 모듈이 있을 때만 부른다');
  assert.match(pay, /try\{ if\(window\.IMP\) IMP\.init\(IMP_CODE\); \}catch\(e\)\{\}/);
  assert.ok(!pay.includes('인스타그램 앱 내부 화면에서는'), '앱 안 안내는 앱 이름을 하나로 못 박지 않는다');
  for (const id of ['payHold', 'payHoldText', 'payHoldId', 'recheckBtn']) assert.ok(pay.includes('id="' + id + '"'), id + ' 요소 없음');
});

test('인테리어 이용권 결제 화면: 실패하면 결제 버튼이 결제 다시 확인으로 바뀌고 새 결제창을 열지 않는다', () => {
  const s = read('interior-pay.html');
  const rb = fnSource(s, 'function refreshButton(){');
  assert.match(rb, /if \(hold\) \{ b\.disabled = busy; b\.textContent = busy \? '확인하는 중\.\.\.' : '결제 다시 확인'; return; \}/);
  const pay = fnSource(s, 'function pay(){');
  assert.ok(pay.indexOf('if (hold)') < pay.indexOf('IMP.request_pay('), '잠금 확인이 결제창 호출보다 먼저 와야 한다');
  assert.match(pay, /if \(!window\.IMP\) \{ setMsg\(\$\('payMsg'\), '결제 모듈을 불러오지 못했어요/);
  const v = fnSource(s, 'async function verify(impUid, merchantUid, p){');
  assert.match(v, /hold = true; keepPending\(impUid, merchantUid, p\);\s*setMsg\(\$\('payMsg'\), \(j\.message \|\| '결제를 확인하지 못했어요\.'\) \+ HOLD_NOTE \+ impUid\);/);
  assert.ok(s.indexOf('let hold = false;') < s.indexOf('function refreshButton(){'), 'hold 는 처음 쓰이기 전에 선언되어야 한다');
});
