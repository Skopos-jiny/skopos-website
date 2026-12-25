// @ts-nocheck
import { createClient } from 'npm:@supabase/supabase-js@2';
import { process, serveNetlifyHandler } from './adapter.ts';

// verify-iap
// 스토어 앱(안드로이드)에서 구글 플레이로 결제한 구매를 확인한다.
//
//   1) 로그인한 사용자인지 확인한다(토큰 필수).
//   2) 앱이 보낸 구매 토큰을 구글에 직접 물어 "결제 완료" 상태인지 확인한다.
//      (앱이 보낸 값만으로는 결제를 인정하지 않는다)
//   3) payments 에 기록한다. 같은 구매가 다시 와도 한 번만 기록된다(imp_uid 고유).
//   4) 커플 진단이면 초대 코드를 발급한다.
//   5) 구글에 "구매 처리 끝"(consume)을 알린다. 3일 안에 알리지 않으면 구글이 자동 환불한다.
//
// 필요한 설정값(Supabase Edge Function secrets)
//   GOOGLE_PLAY_SERVICE_ACCOUNT : 구글 클라우드 서비스 계정 키(JSON 전체). Play Console 에서 이 계정에
//                                 "재무 데이터 보기, 주문 및 구독 관리" 권한을 준다.
//   GOOGLE_PLAY_PACKAGE         : (선택) 앱 패키지 이름. 없으면 kr.skopos.app
//
// 결제 기록의 모양은 카드 결제(verify-payment)와 같고, 다음만 다르다.
//   pg           : 'Google Play' (테스트 결제는 'Google Play (테스트)', 금액 0원)
//   imp_uid      : 구글 주문 번호(GPA.xxxx-...). 주문 번호가 없는 구매는 'GPT.' + 토큰 지문
//   merchant_uid : 'gp_' + 토큰 지문(구매 토큰 자체는 저장하지 않는다)
//
// 환불: 구글 플레이에서 환불된 주문은 자동으로 반영되지 않는다. Play Console 의 주문 관리에서 환불한 뒤
//       payments 의 해당 행(imp_uid = 주문 번호) 상태를 직접 바꿔야 한다.

const DEFAULT_PACKAGE = 'kr.skopos.app';
const SITE_ORIGIN = 'https://skopos.kr';
const PRODUCTS = {
  sdti_premium: { plan: 'single', amount: 29900, order_name: 'SKOPOS SDTI 정밀 검사' },
  sdti_couple: { plan: 'couple', amount: 49900, order_name: 'SKOPOS SDTI 커플 진단 (2인)' },
};
const GOOGLE_SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_API = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/';

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Access-Control-Allow-Origin': SITE_ORIGIN,
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  };
}

// ── 커플 초대 코드 (verify-payment 와 같은 방식) ────────────────────
function makeCoupleCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = '';
  for (let i = 0; i < 6; i++) c += chars[Math.floor(Math.random() * chars.length)];
  return c;
}
async function ensureCoupleCode(sb, payUid, merchantUid, ownerId) {
  const { data: existing } = await sb.from('couples').select('code').eq('imp_uid', payUid).maybeSingle();
  if (existing?.code) return existing.code;
  for (let i = 0; i < 5; i++) {
    const code = makeCoupleCode();
    const { error: cErr } = await sb.from('couples').insert([{ code, owner_id: ownerId, imp_uid: payUid, merchant_uid: merchantUid }]);
    if (!cErr) return code;
    if (cErr.code === '23505') {
      const { data: raced } = await sb.from('couples').select('code').eq('imp_uid', payUid).maybeSingle();
      if (raced?.code) return raced.code;
    }
    console.error('verify-iap: couples insert failed:', cErr.message);
  }
  return null;
}
function coupleCodePending(payUid) {
  console.error('verify-iap: couple code issue failed, client should retry', payUid);
  return json(503, {
    success: false,
    retryable: true,
    payment_recorded: true,
    message: '결제는 완료됐어요. 커플 초대 코드 발급이 잠시 지연되고 있어 다시 시도할게요. 다시 결제하지 마세요.',
  });
}

// ── 구글 인증 (서비스 계정) ─────────────────────────────────────────
function b64url(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlText(text) {
  return b64url(new TextEncoder().encode(text));
}
function pemToBytes(pem) {
  const body = String(pem || '').replace(/-----BEGIN [^-]+-----/g, '').replace(/-----END [^-]+-----/g, '').replace(/\s+/g, '');
  const bin = atob(body);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

let googleTokenCache = null; // { token, exp }
async function googleAccessToken() {
  if (googleTokenCache && googleTokenCache.exp > Date.now() + 60000) return googleTokenCache.token;
  const raw = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT;
  if (!raw) throw new Error('CONFIG: GOOGLE_PLAY_SERVICE_ACCOUNT is not set');
  let account;
  try { account = JSON.parse(raw); } catch (_e) { throw new Error('CONFIG: GOOGLE_PLAY_SERVICE_ACCOUNT is not valid JSON'); }
  if (!account.client_email || !account.private_key) throw new Error('CONFIG: service account key is missing fields');

  const now = Math.floor(Date.now() / 1000);
  const head = b64urlText(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64urlText(JSON.stringify({ iss: account.client_email, scope: GOOGLE_SCOPE, aud: GOOGLE_TOKEN_URL, iat: now, exp: now + 3600 }));
  const key = await crypto.subtle.importKey('pkcs8', pemToBytes(account.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(head + '.' + claim));
  const assertion = head + '.' + claim + '.' + b64url(new Uint8Array(signature));

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + encodeURIComponent(assertion),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error('GOOGLE_AUTH: token request failed (' + res.status + ')');
  googleTokenCache = { token: data.access_token, exp: Date.now() + Number(data.expires_in || 3600) * 1000 };
  return googleTokenCache.token;
}

// 구글에 구매 상태를 묻는다. { status, data } 를 돌려준다.
async function fetchPurchase(accessToken, packageName, purchaseToken) {
  const url = GOOGLE_API + encodeURIComponent(packageName) + '/purchases/productsv2/tokens/' + encodeURIComponent(purchaseToken);
  const res = await fetch(url, { headers: { Authorization: 'Bearer ' + accessToken } });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
// 구글에 "구매 처리 끝"을 알린다. 이미 끝난 구매에 다시 불러도 문제없다.
async function consumePurchase(accessToken, packageName, productId, purchaseToken) {
  try {
    const url = GOOGLE_API + encodeURIComponent(packageName) + '/purchases/products/' + encodeURIComponent(productId) +
      '/tokens/' + encodeURIComponent(purchaseToken) + ':consume';
    const res = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + accessToken } });
    if (!res.ok) console.error('verify-iap: consume failed', res.status);
    return res.ok;
  } catch (e) {
    console.error('verify-iap: consume error', e && e.message);
    return false;
  }
}

// 구글이 돌려준 구매 정보에서 필요한 것만 읽는다.
function readPurchase(data) {
  const line = (data && Array.isArray(data.productLineItem) && data.productLineItem[0]) || {};
  const details = line.productOfferDetails || {};
  return {
    productId: line.productId || '',
    state: (data && data.purchaseStateContext && data.purchaseStateContext.purchaseState) || '',
    consumed: details.consumptionState === 'CONSUMPTION_STATE_CONSUMED',
    orderId: (data && data.orderId) || '',
    accountId: (data && data.obfuscatedExternalAccountId) || '',
    isTest: !!(data && data.testPurchaseContext),
    completedAt: (data && data.purchaseCompletionTime) || '',
  };
}

const handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return json(200, {});
  if (event.httpMethod !== 'POST') return json(405, { success: false, message: 'Method Not Allowed' });

  try {
    let body = {};
    try { body = JSON.parse(event.body || '{}'); } catch (_e) { return json(400, { success: false, settled: true, message: '요청 형식이 올바르지 않습니다.' }); }
    const productId = typeof body.product_id === 'string' ? body.product_id : '';
    const purchaseToken = typeof body.purchase_token === 'string' ? body.purchase_token : '';
    const packageName = process.env.GOOGLE_PLAY_PACKAGE || DEFAULT_PACKAGE;
    const product = Object.prototype.hasOwnProperty.call(PRODUCTS, productId) ? PRODUCTS[productId] : null;

    if (body.platform !== 'android') return json(400, { success: false, settled: true, message: '지원하지 않는 결제 방식입니다.' });
    if (body.package_name && body.package_name !== packageName) return json(400, { success: false, settled: true, message: '앱 정보가 올바르지 않습니다.' });
    if (!product) return json(400, { success: false, settled: true, message: '상품 정보가 올바르지 않습니다.' });
    if (!/^[A-Za-z0-9._-]{20,2000}$/.test(purchaseToken)) return json(400, { success: false, settled: true, message: '구매 정보 형식이 올바르지 않습니다.' });

    const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

    // 1) 로그인 확인. 앱 결제는 로그인한 계정에만 기록한다.
    const authHeader = event.headers.authorization || event.headers.Authorization || '';
    const jwt = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    if (!jwt) return json(401, { success: false, message: '로그인이 필요합니다. 결제한 계정으로 로그인해 주세요.' });
    const { data: userData, error: userErr } = await sb.auth.getUser(jwt);
    const user = !userErr && userData && userData.user ? userData.user : null;
    if (!user || !user.id) return json(401, { success: false, message: '로그인 세션이 만료되었습니다. 다시 로그인해 주세요.' });

    // 2) 구글에 구매 상태 확인
    let accessToken;
    try {
      accessToken = await googleAccessToken();
    } catch (e) {
      console.error('verify-iap: google auth failed:', e && e.message);
      return json(500, { success: false, message: '결제 확인 설정에 문제가 있어 확인을 마치지 못했어요. 결제는 취소되지 않았으니 잠시 후 다시 확인해 주세요.' });
    }
    const got = await fetchPurchase(accessToken, packageName, purchaseToken);
    if (got.status === 400 || got.status === 404 || got.status === 410) {
      return json(400, { success: false, settled: true, message: '구매 정보를 찾을 수 없습니다.' });
    }
    if (got.status !== 200) {
      console.error('verify-iap: purchase lookup failed', got.status, JSON.stringify(got.data).slice(0, 300));
      return json(502, { success: false, message: '구글 플레이에서 결제 정보를 확인하지 못했어요. 잠시 후 다시 확인해 주세요.' });
    }
    const purchase = readPurchase(got.data);

    if (purchase.productId !== productId) {
      return json(400, { success: false, settled: true, message: '구매한 상품이 요청과 다릅니다.' });
    }
    if (purchase.state === 'PENDING') {
      return json(409, { success: false, pending: true, message: '결제 승인을 기다리고 있어요. 승인이 끝나면 다시 확인해 주세요.' });
    }
    if (purchase.state !== 'PURCHASED') {
      return json(400, { success: false, settled: true, message: '취소되었거나 완료되지 않은 결제입니다.' });
    }
    // 이 구매를 시작한 스코포스 계정과 지금 로그인한 계정이 같아야 한다(앱이 구매할 때 계정 번호를 함께 보낸다).
    if (purchase.accountId && purchase.accountId !== user.id) {
      return json(409, { success: false, other_account: true, message: '다른 스코포스 계정으로 결제한 구매입니다. 결제할 때 쓴 계정으로 로그인해 주세요.' });
    }

    const fingerprint = (await sha256Hex(purchaseToken)).slice(0, 40);
    const payUid = purchase.orderId || 'GPT.' + fingerprint;
    const merchantUid = 'gp_' + fingerprint;
    const isCouple = product.plan === 'couple';
    const amount = purchase.isTest ? 0 : product.amount;

    const respond = async (paymentId, already) => {
      let coupleCode = null;
      if (isCouple) {
        coupleCode = await ensureCoupleCode(sb, payUid, merchantUid, user.id);
        if (!coupleCode) return coupleCodePending(payUid);
      }
      // 기록(과 초대 코드)을 마친 뒤에만 구매를 마무리한다. 실패해도 다음 확인 때 다시 시도한다.
      const consumed = purchase.consumed ? true : await consumePurchase(accessToken, packageName, productId, purchaseToken);
      return json(200, {
        success: true,
        already: !!already,
        plan: product.plan,
        couple_code: coupleCode,
        amount,
        test: purchase.isTest,
        consumed,
        payment_id: paymentId,
      });
    };

    // 3) 이미 기록한 구매인지 확인(같은 구매로 두 번 기록하지 않는다)
    const { data: existing, error: existingErr } = await sb
      .from('payments')
      .select('id,user_id,status')
      .eq('imp_uid', payUid)
      .maybeSingle();
    if (existingErr) console.error('verify-iap: existing payment lookup failed:', existingErr.message);
    if (existing) {
      if (existing.user_id && existing.user_id !== user.id) {
        return json(409, { success: false, other_account: true, message: '이미 다른 계정으로 처리된 결제입니다. 결제할 때 쓴 계정으로 로그인해 주세요.' });
      }
      if (existing.status !== 'paid') {
        return json(400, { success: false, settled: true, message: '취소된 결제입니다.' });
      }
      return await respond(existing.id, true);
    }

    // 4) 결제 기록
    const meta = user.user_metadata || {};
    const record = {
      imp_uid: payUid,
      merchant_uid: merchantUid,
      pg: purchase.isTest ? 'Google Play (테스트)' : 'Google Play',
      amount,
      original_amount: amount,
      discount_amount: 0,
      final_amount: amount,
      coupon_code: null,
      buyer_name: meta.full_name || meta.name || '',
      buyer_email: user.email || '',
      buyer_phone: '',
      status: 'paid',
      paid_at: purchase.completedAt || new Date().toISOString(),
      order_name: product.order_name,
      user_id: user.id,
    };
    const { data: inserted, error: insertErr } = await sb.from('payments').insert([record]).select('id').single();
    if (insertErr) {
      if (insertErr.code === '23505') {
        // 같은 구매가 동시에 두 번 들어온 경우: 먼저 들어온 기록을 쓴다
        const { data: raced } = await sb.from('payments').select('id,user_id,status').eq('imp_uid', payUid).maybeSingle();
        if (!raced || raced.status !== 'paid' || raced.user_id !== user.id) {
          return json(409, { success: false, message: '결제 기록을 확인할 수 없습니다. 관리자에게 문의해 주세요.' });
        }
        return await respond(raced.id, true);
      }
      console.error('verify-iap: payments insert failed:', insertErr.message);
      return json(500, { success: false, message: '결제 기록 저장에 실패했습니다. 결제는 취소되지 않았으니 잠시 후 다시 확인해 주세요.' });
    }

    // 외부 장부(에어테이블)에도 남긴다. 실패해도 결제 확인은 계속한다. (verify-payment 와 같은 방식)
    try {
      if (process.env.AIRTABLE_BASE && process.env.AIRTABLE_TOKEN) {
        const atRes = await fetch(`https://api.airtable.com/v0/${process.env.AIRTABLE_BASE}/payments`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${process.env.AIRTABLE_TOKEN}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ fields: { ...record, user_id: undefined } }),
        });
        const atData = await atRes.json();
        if (atData.error) console.error('verify-iap: Airtable insert error:', JSON.stringify(atData.error));
      }
    } catch (atEx) {
      console.error('verify-iap: Airtable insert failed:', atEx);
    }

    return await respond(inserted?.id || null, false);
  } catch (err) {
    console.error('verify-iap error:', err);
    return json(500, { success: false, message: '서버 오류가 발생했습니다. 결제는 취소되지 않았으니 잠시 후 다시 확인해 주세요.' });
  }
};

serveNetlifyHandler(handler);
