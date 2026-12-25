// 앱(구글 플레이) 결제 확인 함수 verify-iap 의 동작을 확인한다.
// 구글 서버와 DB 는 모두 대역이고, 실제 결제나 실제 요청은 일어나지 않는다.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const nodeCrypto = require('node:crypto');

const SRC = fs.readFileSync(path.join(__dirname,'..','supabase/functions/verify-iap/index.ts'),'utf8').replace(/^import .*;\r?\n/gm,'');
const {publicKey, privateKey} = nodeCrypto.generateKeyPairSync('rsa',{modulusLength:2048});
const SERVICE_ACCOUNT = JSON.stringify({client_email:'play-verify@example-project.iam.gserviceaccount.com', private_key: privateKey.export({type:'pkcs8',format:'pem'})});

const USER_A = '00000000-0000-4000-8000-00000000000a';
const USER_B = '00000000-0000-4000-8000-00000000000b';
const TOKEN_1 = 'abcdefghijklmnopqrstuvwx.AO-J1OyTestTokenNumberOne_0123456789';
const TOKEN_2 = 'abcdefghijklmnopqrstuvwx.AO-J1OyTestTokenNumberTwo_0123456789';

function makeWorld(opt = {}) {
  const db = {payments: [], couples: []};
  const calls = {token: 0, get: 0, consume: 0, assertion: null, consumeFail: !!opt.consumeFail};
  const purchases = opt.purchases || {};
  let seq = 0;
  const table = (name) => {
    const q = {filters: [], op: 'select', rows: null};
    const api = {
      select() { return api; },
      eq(k, v) { q.filters.push([k, v]); return api; },
      insert(rows) { q.op = 'insert'; q.rows = rows; return api; },
      run() {
        if (q.op === 'insert') {
          for (const r of q.rows) {
            if (name === 'payments' && db.payments.some(x => x.imp_uid === r.imp_uid)) return {data: null, error: {code: '23505', message: 'duplicate'}};
            if (name === 'couples' && r.imp_uid && db.couples.some(x => x.imp_uid === r.imp_uid)) return {data: null, error: {code: '23505', message: 'duplicate'}};
            if (opt.failInsert && name === 'payments') return {data: null, error: {code: 'XX000', message: 'boom'}};
            db[name].push({id: 'row-' + (++seq), ...r});
          }
          return {data: {id: db[name][db[name].length - 1].id}, error: null};
        }
        const found = db[name].filter(r => q.filters.every(([k, v]) => r[k] === v));
        return {data: found[0] || null, error: null};
      },
      maybeSingle() { return Promise.resolve(api.run()); },
      single() { return Promise.resolve(api.run()); },
      then(res) { return Promise.resolve(api.run()).then(res); },
    };
    return api;
  };
  const sbClient = {
    from: table,
    auth: {getUser: async (jwt) => {
      if (jwt === 'tok-a') return {data: {user: {id: USER_A, email: 'a@example.invalid', user_metadata: {full_name: '시험 가'}}}, error: null};
      if (jwt === 'tok-b') return {data: {user: {id: USER_B, email: 'b@example.invalid', user_metadata: {}}}, error: null};
      return {data: {user: null}, error: {message: 'bad jwt'}};
    }},
  };
  const fetchStub = async (url, init = {}) => {
    url = String(url);
    const res = (status, body) => ({ok: status >= 200 && status < 300, status, json: async () => body});
    if (url === 'https://oauth2.googleapis.com/token') {
      calls.token++;
      calls.assertion = decodeURIComponent(String(init.body).split('assertion=')[1]);
      return res(200, {access_token: 'google-access', expires_in: 3600});
    }
    const m = url.match(/applications\/([^/]+)\/purchases\/productsv2\/tokens\/([^/:]+)$/);
    if (m) {
      calls.get++;
      assert.equal(init.headers.Authorization, 'Bearer google-access');
      if (opt.googleStatus) return res(opt.googleStatus, {error: {message: 'x'}});
      const p = purchases[decodeURIComponent(m[2])];
      if (!p) return res(404, {error: {message: 'not found'}});
      return res(200, p);
    }
    const c = url.match(/applications\/([^/]+)\/purchases\/products\/([^/]+)\/tokens\/([^/:]+):consume$/);
    if (c) {
      calls.consume++;
      assert.equal(init.method, 'POST');
      if (calls.consumeFail) return res(500, {});
      const p = purchases[decodeURIComponent(c[3])];
      if (p) p.productLineItem[0].productOfferDetails.consumptionState = 'CONSUMPTION_STATE_CONSUMED';
      return res(200, {});
    }
    throw new Error('unexpected fetch ' + url);
  };
  let handler = null;
  const env = {SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_KEY: 'svc'};
  if (!opt.noServiceAccount) env.GOOGLE_PLAY_SERVICE_ACCOUNT = SERVICE_ACCOUNT;
  const ctx = vm.createContext({
    console: {error() {}, log() {}, warn() {}}, fetch: fetchStub, crypto: globalThis.crypto, TextEncoder, atob, btoa, encodeURIComponent, JSON, Date, Math, Object, Array, String, Number, Promise, Uint8Array, Error,
    createClient: () => sbClient, process: {env}, serveNetlifyHandler: (h) => { handler = h; },
  });
  vm.runInContext(SRC, ctx);
  const call = async (jwt, body) => {
    const r = await handler({httpMethod: 'POST', headers: jwt ? {authorization: 'Bearer ' + jwt} : {}, body: JSON.stringify(body)});
    return {status: r.statusCode, body: JSON.parse(r.body)};
  };
  return {db, calls, call, purchases};
}
const purchase = (o = {}) => ({
  productLineItem: [{productId: o.productId || 'sdti_premium', productOfferDetails: {quantity: 1, consumptionState: o.consumed ? 'CONSUMPTION_STATE_CONSUMED' : 'CONSUMPTION_STATE_YET_TO_BE_CONSUMED'}}],
  purchaseStateContext: {purchaseState: o.state || 'PURCHASED'},
  ...(o.test ? {testPurchaseContext: {fopType: 'TEST'}} : {}),
  ...(o.noOrder ? {} : {orderId: o.orderId || 'GPA.1111-2222-3333-44444'}),
  ...(o.account === null ? {} : {obfuscatedExternalAccountId: o.account || USER_A}),
  purchaseCompletionTime: '2026-12-25T05:00:00Z',
  acknowledgementState: 'ACKNOWLEDGEMENT_STATE_PENDING',
});
const req = (token, productId = 'sdti_premium') => ({platform: 'android', package_name: 'kr.skopos.app', product_id: productId, purchase_token: token, plan: productId === 'sdti_couple' ? 'couple' : 'single'});

test('로그인 없이 보내면 받지 않는다', async () => {
  const w = makeWorld({purchases: {[TOKEN_1]: purchase()}});
  const r = await w.call(null, req(TOKEN_1));
  assert.equal(r.status, 401);
  assert.equal(w.db.payments.length, 0);
  assert.equal(w.calls.get, 0, '로그인 확인 전에는 구글에 묻지 않는다');
  const bad = await w.call('nope', req(TOKEN_1));
  assert.equal(bad.status, 401);
});

test('요청 형식이 틀리면 구글에 묻기 전에 끝낸다', async () => {
  const w = makeWorld({purchases: {[TOKEN_1]: purchase()}});
  for (const body of [
    {...req(TOKEN_1), product_id: 'something_else'},
    {...req(TOKEN_1), platform: 'ios'},
    {...req(TOKEN_1), package_name: 'com.other.app'},
    {...req('short')},
    {...req(TOKEN_1 + ' or 1=1')},
    {...req(TOKEN_1), product_id: '__proto__'},
  ]) {
    const r = await w.call('tok-a', body);
    assert.equal(r.status, 400);
    assert.equal(r.body.settled, true);
  }
  assert.equal(w.calls.get, 0);
  assert.equal(w.db.payments.length, 0);
});

test('정상 구매: 한 번 기록하고 구매를 마무리한다', async () => {
  const w = makeWorld({purchases: {[TOKEN_1]: purchase()}});
  const r = await w.call('tok-a', req(TOKEN_1));
  assert.equal(r.status, 200);
  assert.deepEqual({success: r.body.success, already: r.body.already, plan: r.body.plan, amount: r.body.amount, consumed: r.body.consumed, test: r.body.test},
    {success: true, already: false, plan: 'single', amount: 29900, consumed: true, test: false});
  assert.equal(w.db.payments.length, 1);
  const row = w.db.payments[0];
  assert.equal(row.imp_uid, 'GPA.1111-2222-3333-44444');
  assert.match(row.merchant_uid, /^gp_[0-9a-f]{40}$/);
  assert.equal(row.pg, 'Google Play');
  assert.equal(row.user_id, USER_A);
  assert.equal(row.status, 'paid');
  assert.equal(row.order_name, 'SKOPOS SDTI 정밀 검사');
  assert.deepEqual([row.amount, row.original_amount, row.discount_amount, row.final_amount], [29900, 29900, 0, 29900]);
  assert.equal(row.paid_at, '2026-12-25T05:00:00Z');
  assert.equal(row.buyer_email, 'a@example.invalid');
  assert.equal(w.calls.consume, 1);
  assert.ok(!JSON.stringify(w.db).includes(TOKEN_1), '구매 토큰 자체는 저장하지 않는다');
});

test('같은 구매를 다시 보내도 한 번만 기록된다', async () => {
  const w = makeWorld({purchases: {[TOKEN_1]: purchase()}});
  await w.call('tok-a', req(TOKEN_1));
  const again = await w.call('tok-a', req(TOKEN_1));
  assert.equal(again.status, 200);
  assert.equal(again.body.already, true);
  assert.equal(w.db.payments.length, 1);
  assert.equal(w.calls.consume, 1, '이미 마무리한 구매는 다시 마무리하지 않는다');
  assert.equal(w.calls.token, 1, '구글 인증은 유효한 동안 다시 받지 않는다');
});

test('다른 계정이 같은 구매를 가져가지 못한다', async () => {
  const w = makeWorld({purchases: {[TOKEN_1]: purchase({account: USER_A})}});
  const stolen = await w.call('tok-b', req(TOKEN_1));
  assert.equal(stolen.status, 409);
  assert.equal(stolen.body.other_account, true);
  assert.equal(w.db.payments.length, 0);
  assert.equal(w.calls.consume, 0);
  // 계정 번호 없이 이루어진 구매는 먼저 확인한 계정에 기록되고, 그 뒤 다른 계정은 받지 못한다
  const w2 = makeWorld({purchases: {[TOKEN_2]: purchase({account: null})}});
  assert.equal((await w2.call('tok-a', req(TOKEN_2))).status, 200);
  const second = await w2.call('tok-b', req(TOKEN_2));
  assert.equal(second.status, 409);
  assert.equal(w2.db.payments.length, 1);
});

test('승인 대기·취소·상품 불일치는 기록하지 않는다', async () => {
  const pending = makeWorld({purchases: {[TOKEN_1]: purchase({state: 'PENDING'})}});
  const p = await pending.call('tok-a', req(TOKEN_1));
  assert.equal(p.status, 409); assert.equal(p.body.pending, true); assert.equal(pending.db.payments.length, 0);
  const cancelled = makeWorld({purchases: {[TOKEN_1]: purchase({state: 'CANCELLED'})}});
  const c = await cancelled.call('tok-a', req(TOKEN_1));
  assert.equal(c.status, 400); assert.equal(c.body.settled, true); assert.equal(cancelled.db.payments.length, 0);
  const mismatch = makeWorld({purchases: {[TOKEN_1]: purchase({productId: 'sdti_premium'})}});
  const m = await mismatch.call('tok-a', req(TOKEN_1, 'sdti_couple'));
  assert.equal(m.status, 400); assert.equal(m.body.settled, true); assert.equal(mismatch.db.payments.length, 0);
  assert.equal(pending.calls.consume + cancelled.calls.consume + mismatch.calls.consume, 0);
});

test('구글이 모르는 구매는 끝난 것으로, 구글 장애는 다시 확인할 것으로 답한다', async () => {
  const unknown = makeWorld({purchases: {}});
  const u = await unknown.call('tok-a', req(TOKEN_1));
  assert.equal(u.status, 400); assert.equal(u.body.settled, true);
  const down = makeWorld({purchases: {[TOKEN_1]: purchase()}, googleStatus: 503});
  const d = await down.call('tok-a', req(TOKEN_1));
  assert.equal(d.status, 502); assert.notEqual(d.body.settled, true);
  assert.equal(down.db.payments.length, 0);
});

test('커플 진단: 초대 코드를 한 번만 발급한다', async () => {
  const w = makeWorld({purchases: {[TOKEN_1]: purchase({productId: 'sdti_couple', orderId: 'GPA.9999-0000-1111-22222'})}});
  const r = await w.call('tok-a', req(TOKEN_1, 'sdti_couple'));
  assert.equal(r.status, 200);
  assert.equal(r.body.plan, 'couple');
  assert.equal(r.body.amount, 49900);
  assert.match(r.body.couple_code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(w.db.payments[0].order_name, 'SKOPOS SDTI 커플 진단 (2인)');
  assert.equal(w.db.couples.length, 1);
  assert.equal(w.db.couples[0].owner_id, USER_A);
  const again = await w.call('tok-a', req(TOKEN_1, 'sdti_couple'));
  assert.equal(again.body.couple_code, r.body.couple_code);
  assert.equal(w.db.couples.length, 1);
});

test('테스트 결제는 0원으로 따로 표시해 기록한다', async () => {
  const w = makeWorld({purchases: {[TOKEN_1]: purchase({test: true})}});
  const r = await w.call('tok-a', req(TOKEN_1));
  assert.equal(r.status, 200);
  assert.equal(r.body.test, true);
  assert.equal(r.body.amount, 0);
  assert.equal(w.db.payments[0].pg, 'Google Play (테스트)');
  assert.deepEqual([w.db.payments[0].amount, w.db.payments[0].final_amount], [0, 0]);
});

test('주문 번호가 없는 구매도 한 번만 기록된다', async () => {
  const w = makeWorld({purchases: {[TOKEN_1]: purchase({noOrder: true})}});
  await w.call('tok-a', req(TOKEN_1));
  await w.call('tok-a', req(TOKEN_1));
  assert.equal(w.db.payments.length, 1);
  assert.match(w.db.payments[0].imp_uid, /^GPT\.[0-9a-f]{40}$/);
});

test('구매 마무리에 실패해도 결제는 인정하고, 다음 확인 때 다시 마무리한다', async () => {
  const w = makeWorld({purchases: {[TOKEN_1]: purchase()}, consumeFail: true});
  const r = await w.call('tok-a', req(TOKEN_1));
  assert.equal(r.status, 200); assert.equal(r.body.consumed, false);
  assert.equal(w.db.payments.length, 1);
  w.calls.consumeFail = false;
  const again = await w.call('tok-a', req(TOKEN_1));
  assert.equal(again.body.already, true); assert.equal(again.body.consumed, true);
  assert.equal(w.calls.consume, 2);
  assert.equal(w.db.payments.length, 1);
});

test('설정이 없거나 기록에 실패하면 결제를 끝난 것으로 보지 않는다', async () => {
  const noKey = makeWorld({purchases: {[TOKEN_1]: purchase()}, noServiceAccount: true});
  const a = await noKey.call('tok-a', req(TOKEN_1));
  assert.equal(a.status, 500); assert.notEqual(a.body.settled, true); assert.equal(noKey.calls.get, 0);
  const dbDown = makeWorld({purchases: {[TOKEN_1]: purchase()}, failInsert: true});
  const b = await dbDown.call('tok-a', req(TOKEN_1));
  assert.equal(b.status, 500); assert.notEqual(b.body.settled, true);
  assert.equal(dbDown.calls.consume, 0, '기록하지 못한 구매는 마무리하지 않는다(자동 환불 대상으로 남는다)');
});

test('구글 인증 요청: 서비스 계정 키로 서명한 올바른 토큰을 보낸다', async () => {
  const w = makeWorld({purchases: {[TOKEN_1]: purchase()}});
  await w.call('tok-a', req(TOKEN_1));
  const [h, c, s] = w.calls.assertion.split('.');
  const dec = (x) => JSON.parse(Buffer.from(x.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
  assert.deepEqual(dec(h), {alg: 'RS256', typ: 'JWT'});
  const claim = dec(c);
  assert.equal(claim.iss, 'play-verify@example-project.iam.gserviceaccount.com');
  assert.equal(claim.scope, 'https://www.googleapis.com/auth/androidpublisher');
  assert.equal(claim.aud, 'https://oauth2.googleapis.com/token');
  assert.ok(claim.exp - claim.iat === 3600);
  const ok = nodeCrypto.createVerify('RSA-SHA256').update(h + '.' + c).verify(publicKey, Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64'));
  assert.equal(ok, true);
});

test('상품과 금액이 결제 화면, 앱 스크립트와 같다', () => {
  const pay = fs.readFileSync(path.join(__dirname,'..','payment.html'),'utf8');
  const app = fs.readFileSync(path.join(__dirname,'..','app/skopos-app.js'),'utf8');
  assert.match(pay, /PLAN_PRICES = \{ single: 29900, couple: 49900 \}/);
  assert.match(app, /PRODUCTS = \{ single: 'sdti_premium', couple: 'sdti_couple' \}/);
  assert.match(app, /LIST_PRICE = \{ single: 29900, couple: 49900 \}/);
  assert.match(SRC, /sdti_premium: \{ plan: 'single', amount: 29900, order_name: 'SKOPOS SDTI 정밀 검사' \}/);
  assert.match(SRC, /sdti_couple: \{ plan: 'couple', amount: 49900, order_name: 'SKOPOS SDTI 커플 진단 \(2인\)' \}/);
  const vp = fs.readFileSync(path.join(__dirname,'..','supabase/functions/verify-payment/index.ts'),'utf8');
  assert.ok(vp.includes("const ORDER_NAME = 'SKOPOS SDTI 정밀 검사';") && vp.includes("const COUPLE_ORDER_NAME = 'SKOPOS SDTI 커플 진단 (2인)';"), '주문 이름이 카드 결제와 같아야 마이페이지·커플 화면이 같은 방식으로 읽는다');
});
