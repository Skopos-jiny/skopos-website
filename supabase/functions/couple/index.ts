// @ts-nocheck
import { createClient } from 'npm:@supabase/supabase-js@2';
import { process, serveNetlifyHandler } from './adapter.ts';

// 커플 진단 API (로그인 필수)
//   action 'status' : 내 커플 연결 상태 + 두 사람의 정밀 검사 완료 여부
//   action 'join'   : 초대 코드로 파트너 연결 + 파트너 정밀 검사 이용권 발급
//   action 'report' : 두 사람 모두 완료 시 비교 리포트용 결과(유형·8영역 점수) 반환

function json(statusCode, body) {
  return { statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

function displayName(u) {
  if (!u) return '';
  const m = u.user_metadata || {};
  const raw = m.full_name || m.name || m.nickname || (u.email ? u.email.split('@')[0] : '') || '';
  // 이름은 사용자가 직접 바꿀 수 있는 값이라 화면에 그대로 넣으면 스크립트가 실행될 수 있다. HTML 특수문자를 빼고 길이를 제한한다
  return String(raw).replace(/[<>"'`&\\]/g, '').trim().slice(0, 30);
}

async function latestResult(sb, userId) {
  if (!userId) return null;
  const { data } = await sb.from('premium_results')
    .select('result_type,scores,created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1);
  return data && data.length ? data[0] : null;
}

async function findCouple(sb, uid) {
  const { data } = await sb.from('couples')
    .select('*')
    .or(`owner_id.eq.${uid},partner_id.eq.${uid}`)
    .order('created_at', { ascending: false })
    .limit(1);
  return data && data.length ? data[0] : null;
}

// 결제 직후 초대 코드 발급이 늦어졌고, 결제 화면의 자동 재확인 기록(이 탭의 sessionStorage)까지 사라진 경우
// (다른 기기·새 탭·24시간 경과) 커플 화면에서 상태를 볼 때 같은 결제로 코드를 한 번만 발급해 복구한다.
// 추가 결제 없음 · couples.imp_uid 고유 인덱스로 중복 발급 방지 (verify-payment ensureCoupleCode 와 같은 규칙)
const COUPLE_ORDER_NAME = 'SKOPOS SDTI 커플 진단 (2인)';
function makeCoupleCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = '';
  for (let i = 0; i < 6; i++) c += chars[Math.floor(Math.random() * chars.length)];
  return c;
}
async function recoverOwnerCouple(sb, uid) {
  const { data: pays, error } = await sb.from('payments')
    .select('imp_uid,merchant_uid,status,order_name')
    .eq('user_id', uid).eq('status', 'paid').eq('order_name', COUPLE_ORDER_NAME)
    .order('paid_at', { ascending: false }).limit(5);
  if (error) { console.error('couple recover lookup failed:', error.message); return null; }
  const pay = (pays || []).find(p => p && p.imp_uid);
  if (!pay) return null;
  const { data: existing } = await sb.from('couples').select('*').eq('imp_uid', pay.imp_uid).maybeSingle();
  if (existing) return existing;
  for (let i = 0; i < 5; i++) {
    const code = makeCoupleCode();
    const { error: cErr } = await sb.from('couples').insert([{ code, owner_id: uid, imp_uid: pay.imp_uid, merchant_uid: pay.merchant_uid }]);
    if (!cErr) {
      console.error('couple: recovered missing invite code on status', pay.imp_uid);
      const { data: made } = await sb.from('couples').select('*').eq('imp_uid', pay.imp_uid).maybeSingle();
      return made || { code, owner_id: uid, partner_id: null, imp_uid: pay.imp_uid };
    }
    if (cErr.code === '23505') {
      const { data: raced } = await sb.from('couples').select('*').eq('imp_uid', pay.imp_uid).maybeSingle();
      if (raced) return raced;
    }
    console.error('couple recover insert failed:', cErr.message);
  }
  return null;
}

async function ensureEntitlement(sb, me, code) {
  // 파트너 정밀 검사 이용권이 없으면 발급. 이미 있으면 그대로 true
  const { data: ent, error: eErr } = await sb.from('payments').select('id')
    .eq('user_id', me.id).in('status', ['paid', 'free']).neq('product', 'interior').limit(1);
  if (eErr) throw eErr;
  if (ent && ent.length) return true;
  const { error: pErr } = await sb.from('payments').insert([{
    user_id: me.id,
    imp_uid: null,
    merchant_uid: 'COUPLE-' + code,
    pg: 'couple',
    product: 'premium',
    amount: 0,
    original_amount: 0,
    discount_amount: 0,
    final_amount: 0,
    coupon_code: null,
    buyer_name: displayName(me),
    buyer_email: me.email || '',
    buyer_phone: '',
    status: 'free',
    paid_at: new Date().toISOString(),
    order_name: 'SKOPOS SDTI 커플 진단 (파트너 이용권)',
  }]);
  if (pErr) { console.error('partner entitlement insert failed:', pErr.message); return false; }
  return true;
}

async function grantWithRetry(sb, me, code) {
  for (let i = 0; i < 2; i++) {
    try { if (await ensureEntitlement(sb, me, code)) return true; }
    catch (e) { console.error('partner entitlement failed:', e?.message || e); }
  }
  return false;
}

const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { success: false, message: 'Method Not Allowed' });
  const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

  const authHeader = event.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!token) return json(401, { success: false, message: '로그인이 필요합니다.' });
  const { data: ud, error: uerr } = await sb.auth.getUser(token);
  if (uerr || !ud?.user) return json(401, { success: false, message: '로그인 세션이 만료되었습니다. 다시 로그인해 주세요.' });
  const me = ud.user;

  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch (_) {}
  const action = String(body.action || 'status');

  try {
    if (action === 'join') {
      const code = String(body.code || '').trim().toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(code)) return json(400, { success: false, message: '초대 코드를 확인해 주세요.' });
      const { data: c } = await sb.from('couples').select('*').eq('code', code).maybeSingle();
      if (!c) return json(404, { success: false, message: '존재하지 않는 초대 코드예요.' });
      if (c.owner_id === me.id) return json(400, { success: false, message: '본인이 결제한 커플 진단의 초대 코드예요. 함께할 분께 링크를 보내 주세요.' });
      if (c.partner_id && c.partner_id !== me.id) return json(409, { success: false, message: '이미 다른 분이 연결된 초대 코드예요.' });
      // 결제가 취소(환불)된 커플 진단의 코드로는 새로 연결·이용권 발급을 하지 않는다
      if (!c.partner_id && c.imp_uid) {
        const { data: ownerPay } = await sb.from('payments').select('status').eq('imp_uid', c.imp_uid).maybeSingle();
        if (ownerPay && ownerPay.status === 'cancelled') {
          return json(410, { success: false, message: '결제가 취소되어 더 이상 사용할 수 없는 초대 코드예요.' });
        }
      }

      if (!c.partner_id) {
        // 동시에 여러 계정이 같은 코드로 연결을 시도해도 실제로 자리를 차지한 1명만 이용권을 받는다
        const { data: claimed, error: upErr } = await sb.from('couples')
          .update({ partner_id: me.id, paired_at: new Date().toISOString() })
          .eq('id', c.id).is('partner_id', null)
          .select('id');
        if (upErr) throw upErr;
        if (!claimed || !claimed.length) {
          return json(409, { success: false, message: '이미 다른 분이 연결된 초대 코드예요.' });
        }
      }

      // 파트너 정밀 검사 이용권 (이미 이용권이 있으면 생략)
      // 연결과 이용권 발급을 함께 끝내야 성공으로 응답한다. 발급이 실패하면 연결은 그대로 두고
      // 같은 코드로 다시 요청하면(이미 연결된 본인) 이 단계만 다시 실행되어 이용권이 복구된다.
      const granted = await grantWithRetry(sb, me, code);
      if (!granted) {
        return json(503, {
          success: false,
          paired: true,
          retry: true,
          message: '파트너 연결은 완료됐지만 검사 이용권 발급이 끝나지 않았어요. 잠시 후 같은 초대 코드로 다시 시도해 주세요.',
        });
      }
      return json(200, { success: true, code });
    }

    const c = (await findCouple(sb, me.id)) || (await recoverOwnerCouple(sb, me.id));
    if (!c) return json(200, { success: true, couple: null });

    const role = c.owner_id === me.id ? 'owner' : 'partner';
    // 연결은 됐는데 이용권 발급이 실패했던 파트너는 상태를 확인할 때 이용권을 다시 발급해 복구한다
    let entitlementPending = false;
    if (role === 'partner') {
      let ownerCancelled = false;
      if (c.imp_uid) {
        const { data: ownerPay } = await sb.from('payments').select('status').eq('imp_uid', c.imp_uid).maybeSingle();
        ownerCancelled = !!(ownerPay && ownerPay.status === 'cancelled');
      }
      if (!ownerCancelled) entitlementPending = !(await grantWithRetry(sb, me, c.code));
    }
    const partnerId = role === 'owner' ? c.partner_id : c.owner_id;
    const [myRes, partnerRes] = await Promise.all([latestResult(sb, me.id), latestResult(sb, partnerId)]);
    let partnerName = '';
    if (partnerId) {
      const { data: pu } = await sb.auth.admin.getUserById(partnerId);
      partnerName = displayName(pu?.user);
    }

    const base = {
      code: c.code,
      role,
      paired: !!c.partner_id,
      my_name: displayName(me),
      partner_name: partnerName,
      my_done: !!myRes,
      partner_done: !!partnerRes,
      entitlement_pending: entitlementPending,
    };

    if (action === 'report') {
      if (!myRes || !partnerRes) return json(200, { success: true, couple: base, ready: false });
      return json(200, {
        success: true,
        couple: base,
        ready: true,
        me: { name: base.my_name, type: myRes.result_type, scores: myRes.scores },
        partner: { name: partnerName, type: partnerRes.result_type, scores: partnerRes.scores },
      });
    }
    return json(200, { success: true, couple: base });
  } catch (err) {
    console.error('couple error:', err);
    return json(500, { success: false, message: '잠시 후 다시 시도해 주세요.' });
  }
};

serveNetlifyHandler(handler);
