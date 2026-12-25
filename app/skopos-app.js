/*
 * SKOPOS 앱 전용 스크립트 (skopos-app.js)
 *
 * 이 파일은 스토어 앱(안드로이드) 안에서만 실행된다. 일반 브라우저에서는 어떤 화면도 이 파일을 불러오지 않고,
 * 직접 열어도 맨 아래 조건(__skoposAppDefine 이 없음)에서 바로 끝난다.
 *
 * 앱은 skopos.kr 화면을 그대로 보여 주고, 앱에서만 달라야 하는 동작을 이 파일이 맡는다.
 *   1) 결제: 카드 결제창 대신 구글 플레이 결제를 쓴다. 쿠폰 입력과 카드 결제 표시는 숨긴다.
 *   2) 파일 저장: 결과지 PDF 는 휴대폰의 다운로드 폴더에 넣고, 이미지 카드는 공유 화면으로 보낸다.
 *   3) 로그인: 구글 로그인 버튼을 숨긴다(구글이 앱 안 화면에서의 로그인을 막는다).
 *   4) 뒤로 가기: 열려 있는 창을 먼저 닫고, 검사 도중에는 나갈지 묻는다.
 *
 * 같은 파일이 앱 안에도 들어 있다. 앱은 둘 중 VERSION 이 높은 쪽을 쓴다.
 * 그래서 이 파일을 고쳐 배포할 때는 VERSION 을 1 올린다(앱을 다시 올리지 않아도 다음 화면부터 반영된다).
 *
 * 스토어 정책상 지켜야 할 것: 앱 안에서 웹 결제로 가는 길을 안내하지 않는다(문구, 링크 모두).
 */
(function () {
  'use strict';
  var VERSION = 1;
  if (typeof window.__skoposAppDefine !== 'function') return;

  window.__skoposAppDefine(VERSION, function (info) {
    var W = window, D = document;
    var EN = /^\/en(\/|$)/.test(location.pathname);
    var PATH = location.pathname.replace(/^\/en(?=\/|$)/, '').replace(/\.html$/, '').replace(/\/+$/, '') || '/';
    var FN_BASE = 'https://rgbukqphcqptnfeqipfn.supabase.co/functions/v1/';
    var SESSION_KEY = 'sb-rgbukqphcqptnfeqipfn-auth-token';
    var PACKAGE_NAME = 'kr.skopos.app';
    var PRODUCTS = { single: 'sdti_premium', couple: 'sdti_couple' };
    var LIST_PRICE = { single: 29900, couple: 49900 };

    function t(ko, en) { return EN ? en : ko; }
    function plugin(name) {
      try { return (W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins[name]) || null; } catch (e) { return null; }
    }
    function onReady(fn) {
      if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', fn); else fn();
    }
    function byId(id) { return D.getElementById(id); }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function won(n) { return '₩' + Number(n || 0).toLocaleString('ko-KR'); }

    // ── 0. 광고 성과 측정은 앱 안에서 켜지 않는다 ───────────────────
    // 사이트의 방문 기록 도구(skopos-track.js)는 fbq 가 이미 있으면 메타 픽셀을 불러오지 않는다.
    // 방문 통계(Google Analytics)와 사이트 자체 기록은 그대로 둔다. 스토어의 '데이터 보안' 신고 내용과 맞춰야 하므로 바꿀 때는 신고도 함께 고친다.
    try {
      if (!W.fbq) {
        var noPixel = function () {};
        noPixel.loaded = true; noPixel.version = '2.0'; noPixel.queue = []; noPixel.push = noPixel; noPixel.skoposApp = true;
        W.fbq = noPixel;
        if (!W._fbq) W._fbq = noPixel;
      }
    } catch (e) {}

    // ── 1. 모양: 앱에서 숨길 것 ─────────────────────────────────────
    function installStyle() {
      if (byId('skAppStyle')) return;
      var css = [
        // 구글 로그인(앱 안 화면에서는 구글이 막는다)과 그 안내
        'html.skopos-app #btnGoogle,html.skopos-app #skGoogle,html.skopos-app #googleInapp,html.skopos-app #skGoogleInapp{display:none!important}',
        // 다른 앱 안 브라우저용 안내(카카오톡·인스타그램 안에서 열렸을 때 쓰는 것)
        'html.skopos-app [data-inapp-notice]{display:none!important}',
        // 결제 화면: 쿠폰 입력, 쿠폰 할인 줄, 카드 결제사 표시, 카드 결제용 확인 상자
        'html.skopos-app #couponBox,html.skopos-app #discountRow,html.skopos-app #panelPay .badge-row,html.skopos-app #payHold{display:none!important}',
        // 인테리어 이용권 구매 상자(앱에서는 판매하지 않는다)
        'html.skopos-app.sk-app-interior-pay #buyCard{display:none!important}',
        '.sk-app-note{margin:12px 0 0;padding:12px 14px;border-radius:12px;background:#F4F5F9;color:#3B4050;font-size:.84rem;line-height:1.6}',
        '.sk-app-hold{margin:12px 0;padding:14px;border-radius:14px;background:#FFF6E5;color:#5A4300;font-size:.86rem;line-height:1.6}',
        '.sk-app-hold b{display:block;margin-bottom:4px}',
        '.sk-app-hold button{margin-top:10px;width:100%;border:0;border-radius:12px;padding:12px;background:#1B1B29;color:#fff;font-weight:700;font-size:.9rem}'
      ].join('\n');
      var st = D.createElement('style');
      st.id = 'skAppStyle';
      st.textContent = css;
      (D.head || D.documentElement).appendChild(st);
    }
    function markPage() {
      var r = D.documentElement;
      if (!r) return;
      r.classList.add('skopos-app');
      if (PATH === '/interior-pay') r.classList.add('sk-app-interior-pay');
    }
    (function styleWhenPossible() {
      if (D.documentElement) { markPage(); }
      if (D.head) { installStyle(); return; }
      var mo = new MutationObserver(function () {
        markPage();
        if (D.head) { mo.disconnect(); installStyle(); }
      });
      mo.observe(D, { childList: true, subtree: true });
    })();

    // ── 2. 알림 띠 ──────────────────────────────────────────────────
    function appToast(msg, opt) {
      opt = opt || {};
      onReady(function () {
        var old = byId('skAppToast');
        if (old) old.remove();
        var el = D.createElement('div');
        el.id = 'skAppToast';
        el.setAttribute('role', 'status');
        el.style.cssText = 'position:fixed;left:16px;right:16px;bottom:24px;z-index:2147483000;background:#1B1B29;color:#fff;border-radius:14px;' +
          'padding:13px 16px;font-size:14px;line-height:1.45;font-weight:500;box-shadow:0 8px 28px rgba(0,0,0,.28);display:flex;gap:12px;align-items:center;justify-content:space-between';
        var span = D.createElement('span');
        span.textContent = msg;
        el.appendChild(span);
        if (opt.action) {
          var b = D.createElement('button');
          b.type = 'button';
          b.textContent = opt.action;
          b.style.cssText = 'flex:none;border:0;background:#fff;color:#1B1B29;border-radius:10px;padding:8px 12px;font-weight:700;font-size:13px';
          b.addEventListener('click', function () { el.remove(); try { opt.onAction(); } catch (e) {} });
          el.appendChild(b);
        }
        D.body.appendChild(el);
        setTimeout(function () { if (el.parentNode) el.remove(); }, opt.ms || 5000);
      });
    }

    // ── 3. 파일 저장과 공유 ─────────────────────────────────────────
    function safeName(name, fallback) {
      var n = String(name || '').replace(/[\\\/:*?"<>|\u0000-\u001f]/g, '_').trim();
      return n || fallback;
    }
    function base64FromBytes(u8) {
      var s = '', step = 0x8000;
      for (var i = 0; i < u8.length; i += step) s += String.fromCharCode.apply(null, u8.subarray(i, i + step));
      return btoa(s);
    }
    // 화면에서 만든 파일을 앱의 임시 폴더에 쓴다. 큰 파일도 되도록 3바이트의 배수로 잘라 나눠 보낸다.
    async function writeToCache(blob, name) {
      var FS = plugin('Filesystem');
      if (!FS) throw new Error('no-filesystem');
      var path = 'skopos-out/' + Date.now() + '-' + Math.floor(Math.random() * 1e6) + '/' + safeName(name, 'file');
      var CHUNK = 3 * 256 * 1024, size = blob.size, off = 0, first = true;
      if (!size) await FS.writeFile({ path: path, data: '', directory: 'CACHE', recursive: true });
      while (off < size) {
        var buf = await blob.slice(off, off + CHUNK).arrayBuffer();
        var data = base64FromBytes(new Uint8Array(buf));
        if (first) { await FS.writeFile({ path: path, data: data, directory: 'CACHE', recursive: true }); first = false; }
        else await FS.appendFile({ path: path, data: data, directory: 'CACHE' });
        off += CHUNK;
      }
      var r = await FS.getUri({ path: path, directory: 'CACHE' });
      return r.uri;
    }
    // 다운로드 폴더에 넣는다. 안 되는 기기(안드로이드 9 이하)에서는 공유 화면을 연다.
    async function saveBlob(blob, name) {
      var fileName = safeName(name, 'skopos-file');
      var mime = blob.type || 'application/octet-stream';
      var uri = await writeToCache(blob, fileName);
      var SF = plugin('SkoposFiles');
      if (SF) {
        try {
          var r = await SF.saveToDownloads({ path: uri, name: fileName, mimeType: mime });
          if (r && r.saved) {
            appToast(t('다운로드 폴더에 저장했어요.', 'Saved to your Downloads folder.'), {
              action: t('열기', 'Open'),
              ms: 9000,
              onAction: function () {
                SF.openFile({ uri: r.uri, mimeType: mime }).catch(function () {
                  appToast(t('이 파일을 열 수 있는 앱이 없어요. 파일 앱의 다운로드 폴더에서 확인해 주세요.', 'No app can open this file. Look in the Downloads folder of your Files app.'));
                });
              }
            });
            return 'saved';
          }
        } catch (e) { /* 아래 공유 화면으로 */ }
      }
      var SH = plugin('Share');
      if (!SH) throw new Error('no-share');
      await SH.share({ files: [uri], dialogTitle: fileName });
      return 'shared';
    }

    // 안드로이드 웹뷰에는 공유 기능(navigator.share)이 없어, 사이트가 쓰는 모양 그대로 채워 준다.
    function installShare() {
      if (typeof navigator.share === 'function' && !navigator.share.__skopos) return;
      var canShare = function (data) {
        if (!data || !plugin('Share')) return false;
        if (data.files && data.files.length) return !!plugin('Filesystem');
        return !!(data.url || data.text || data.title);
      };
      var share = async function (data) {
        data = data || {};
        var SH = plugin('Share');
        if (!SH) throw new DOMException('Share is not available', 'NotSupportedError');
        var opts = {};
        if (data.title) opts.title = String(data.title);
        if (data.text) opts.text = String(data.text);
        if (data.url) opts.url = String(data.url);
        if (data.files && data.files.length) {
          opts.files = [];
          for (var i = 0; i < data.files.length; i++) opts.files.push(await writeToCache(data.files[i], data.files[i].name));
        }
        try { await SH.share(opts); }
        catch (e) {
          if (/cancel/i.test((e && e.message) || '')) throw new DOMException('Share canceled', 'AbortError');
          throw e;
        }
      };
      share.__skopos = canShare.__skopos = true;
      try {
        Object.defineProperty(navigator, 'share', { configurable: true, writable: true, value: share });
        Object.defineProperty(navigator, 'canShare', { configurable: true, writable: true, value: canShare });
      } catch (e) {
        try { navigator.share = share; navigator.canShare = canShare; } catch (_) {}
      }
    }

    // 웹뷰는 <a download> 로 내려받기를 하지 못한다. 그 순간을 가로채 직접 저장한다.
    // (결과지 PDF 는 jsPDF 가 화면에 붙지 않은 <a> 를 만들어 누르는 방식이라, 누르는 함수 자체를 감싼다)
    function installDownloadHook() {
      function isDownload(a) {
        return !!a && a.tagName === 'A' && a.hasAttribute('download') && /^(blob:|data:)/i.test(a.href || '');
      }
      function handle(a) {
        var href = a.href, name = a.getAttribute('download') || 'skopos-file';
        fetch(href).then(function (r) { return r.blob(); })
          .then(function (blob) { return saveBlob(blob, name); })
          .catch(function () { appToast(t('파일을 저장하지 못했어요. 다시 시도해 주세요.', 'Could not save the file. Please try again.')); });
      }
      var proto = HTMLAnchorElement.prototype;
      var nativeClick = proto.click, nativeDispatch = EventTarget.prototype.dispatchEvent;
      proto.click = function () {
        if (isDownload(this)) { handle(this); return; }
        return nativeClick.apply(this, arguments);
      };
      proto.dispatchEvent = function (ev) {
        if (ev && ev.type === 'click' && isDownload(this)) { handle(this); return true; }
        return nativeDispatch.apply(this, arguments);
      };
      D.addEventListener('click', function (e) {
        var a = e.target && e.target.closest && e.target.closest('a[download]');
        if (a && e.isTrusted && isDownload(a)) { e.preventDefault(); e.stopPropagation(); handle(a); }
      }, true);
    }

    // ── 4. 뒤로 가기 ────────────────────────────────────────────────
    // 앱이 뒤로 가기를 누를 때마다 먼저 부른다. true 를 돌려주면 "여기서 처리했다"는 뜻이다.
    W.__skoposBack = function () {
      try {
        var toast = byId('skAppToast');
        var sheet = byId('pdfSheet');
        if (sheet && !sheet.hidden) { if (typeof W.hidePdfSheet === 'function') W.hidePdfSheet(); else sheet.hidden = true; return true; }
        var insta = byId('instaPreviewOverlay');
        if (insta && insta.classList.contains('show')) { if (typeof W.closeInstaCard === 'function') W.closeInstaCard(); else insta.classList.remove('show'); return true; }
        if (iap.busy) return true; // 결제 확인 중에는 화면을 떠나지 않는다
        if (PATH === '/skopos_premium_quiz') {
          var sq = byId('sq');
          if (sq && sq.classList.contains('active')) {
            return !W.confirm(t('검사 화면에서 나갈까요?\n지금까지 답한 내용은 저장되고, 24시간 안에 이어서 할 수 있어요.',
              'Leave the test?\nYour answers so far are saved and you can continue within 24 hours.'));
          }
        }
        if (toast) toast.remove();
      } catch (e) {}
      return false;
    };

    // ── 5. 결제 (구글 플레이) ───────────────────────────────────────
    var iap = { busy: false, touched: false, prices: {}, holdPurchase: null, lastRetry: 0 };

    async function getSession() {
      try {
        // 결제·로그인 화면은 자체 클라이언트(sb)를 가지고 있어 만료된 로그인을 새로 고쳐 준다.
        if (typeof sb !== 'undefined' && sb && sb.auth && typeof sb.auth.getSession === 'function') {
          var r = await sb.auth.getSession();
          var s = r && r.data && r.data.session;
          return s && s.access_token ? { token: s.access_token, user: s.user || null } : null;
        }
      } catch (e) {}
      try {
        var raw = localStorage.getItem(SESSION_KEY);
        if (raw) {
          var j = JSON.parse(raw);
          if (j && j.access_token && (!j.expires_at || j.expires_at * 1000 > Date.now() + 30000)) return { token: j.access_token, user: j.user || null };
        }
      } catch (e) {}
      return null;
    }

    // 서버에 구매를 확인받는다. 서버가 구글에 직접 물어 확인한 뒤 결제 기록을 남기고 구매를 마무리한다.
    async function verifyOnServer(purchase, plan) {
      var sess = await getSession();
      if (!sess) return { kind: 'login' };
      var res, body;
      try {
        res = await fetch(FN_BASE + 'verify-iap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + sess.token },
          body: JSON.stringify({
            platform: 'android',
            package_name: PACKAGE_NAME,
            product_id: purchase.productIdentifier,
            purchase_token: purchase.purchaseToken,
            order_id: purchase.orderId || '',
            plan: plan
          })
        });
        body = await res.json();
      } catch (e) { return { kind: 'network' }; }
      if (body && body.success) return { kind: 'ok', body: body, userId: sess.user && sess.user.id };
      if (res.status === 401) return { kind: 'login' };
      if (res.status === 503 && body && body.retryable) return { kind: 'retry', body: body };
      if (body && body.pending) return { kind: 'pending', body: body };
      if (body && body.settled) return { kind: 'settled', body: body };
      return { kind: 'unknown', body: body || {} };
    }

    function planOfProduct(productId) {
      return productId === PRODUCTS.couple ? 'couple' : 'single';
    }

    async function finishOnDevice(purchase) {
      // 서버가 이미 마무리했더라도 휴대폰에 남은 기록을 바로 비우려고 한 번 더 부른다. 실패해도 문제없다.
      var NP = plugin('NativePurchases');
      if (!NP || !purchase || !purchase.purchaseToken) return;
      try { await NP.consumePurchase({ purchaseToken: purchase.purchaseToken }); } catch (e) {}
    }

    function goAfterPurchase(plan) {
      try { sessionStorage.setItem('skopos_paid', '1'); } catch (e) {}
      var base = EN ? '/en/' : '';
      W.location.href = plan === 'couple' ? base + 'couple' + (EN ? '' : '.html') + '?new=1' : base + 'skopos_premium_quiz' + (EN ? '' : '.html') + '?paid=1';
    }

    function track(name, data) {
      try { if (W.SkoposTrack && typeof W.SkoposTrack.event === 'function') W.SkoposTrack.event(name, data || {}); } catch (e) {}
    }

    // 결제 화면 전용 표시 도구
    var pay = {
      btn: function () { return byId('payBtn'); },
      alert: function (msg) { if (typeof W.showAlert === 'function' && byId('payAlert')) W.showAlert('payAlert', msg); else appToast(msg, { ms: 7000 }); },
      clearAlert: function () { try { if (typeof W.hideAlert === 'function' && byId('payAlert')) W.hideAlert('payAlert'); } catch (e) {} },
      step: function (n) { try { if (typeof W.setStep === 'function') W.setStep(n); } catch (e) {} },
      plan: function () { try { return (typeof currentPlan !== 'undefined' && currentPlan === 'couple') ? 'couple' : 'single'; } catch (e) { return 'single'; } },
      user: function () { try { return (typeof currentUser !== 'undefined' && currentUser) || null; } catch (e) { return null; } },
      label: function () {
        var plan = pay.plan();
        var price = iap.prices[PRODUCTS[plan]] || won(LIST_PRICE[plan]);
        return t('Google Play로 결제하기 ', 'Pay with Google Play ') + price;
      },
      refresh: function () {
        var b = pay.btn();
        if (!b || iap.busy) return;
        if (iap.holdPurchase) { b.disabled = true; b.textContent = t('결제 확인을 기다리는 중', 'Waiting for payment confirmation'); return; }
        b.disabled = false;
        b.textContent = pay.label();
      },
      hold: function (msg) {
        var box = byId('skAppHold');
        if (!box) {
          box = D.createElement('div');
          box.id = 'skAppHold';
          box.className = 'sk-app-hold';
          var b = pay.btn();
          if (b && b.parentNode) b.parentNode.insertBefore(box, b);
        }
        box.textContent = '';
        var title = D.createElement('b');
        title.textContent = t('결제 확인이 아직 끝나지 않았어요', 'Your payment is not confirmed yet');
        var p = D.createElement('span');
        p.textContent = msg + ' ' + t('다시 결제하지 마세요. 아래 버튼으로 확인을 이어 갈 수 있어요.', 'Please do not pay again. Use the button below to continue.');
        var again = D.createElement('button');
        again.type = 'button';
        again.textContent = t('결제 다시 확인', 'Check payment again');
        again.addEventListener('click', function () { if (iap.holdPurchase) confirmPurchase(iap.holdPurchase, planOfProduct(iap.holdPurchase.productIdentifier), false); });
        box.appendChild(title); box.appendChild(p); box.appendChild(again);
        box.hidden = false;
      },
      unhold: function () { var box = byId('skAppHold'); if (box) box.hidden = true; iap.holdPurchase = null; }
    };

    // 구매 하나를 서버 확인까지 마친다. auto 는 화면을 열 때 스스로 확인하는 경우(조용히 처리).
    async function confirmPurchase(purchase, plan, auto) {
      if (iap.busy && !auto) return;
      iap.busy = true;
      var b = pay.btn();
      if (b) { b.disabled = true; b.textContent = t('결제 확인 중...', 'Confirming payment...'); }
      pay.clearAlert();
      try {
        var out = null;
        for (var attempt = 0; attempt < 4; attempt++) {
          out = await verifyOnServer(purchase, plan);
          if (out.kind !== 'retry') break;
          await sleep(2500);
        }
        if (out.kind === 'ok') {
          await finishOnDevice(purchase);
          pay.unhold();
          if (out.body.already && auto) return 'already';   // 예전에 이미 처리한 구매(휴대폰에 남은 기록만 비운다)
          if (!out.body.already) track('purchase', { value: out.body.amount != null ? out.body.amount : LIST_PRICE[plan], order_id: purchase.orderId || '', user_id: out.userId || null, result_type: 'app_' + plan });
          pay.step(3);
          appToast(t('결제를 확인했어요.', 'Payment confirmed.'), { ms: 2500 });
          goAfterPurchase(out.body.plan === 'couple' ? 'couple' : plan);
          return 'ok';
        }
        if (out.kind === 'settled') {
          // 취소·환불되었거나 유효하지 않은 구매: 새로 결제할 수 있게 둔다
          pay.unhold();
          if (!auto) pay.alert(out.body.message || t('결제가 완료되지 않았어요. 다시 시도해 주세요.', 'The payment was not completed. Please try again.'));
          return 'settled';
        }
        if (out.kind === 'pending') {
          iap.holdPurchase = purchase;
          pay.step(2);
          pay.hold(t('결제 승인을 기다리고 있어요. 승인이 끝나면 확인할 수 있어요.', 'Your payment is awaiting approval.'));
          return 'pending';
        }
        iap.holdPurchase = purchase;
        pay.step(2);
        if (out.kind === 'login') {
          pay.hold(t('로그인이 만료되어 결제 확인을 마치지 못했어요. 결제한 계정으로 다시 로그인해 주세요.', 'Your sign-in expired before the payment was confirmed. Please sign in again with the same account.'));
          try { if (typeof W.showPanel === 'function' && byId('panelLogin')) { pay.step(1); W.showPanel('panelLogin'); } } catch (e) {}
        } else if (out.kind === 'network') {
          pay.hold(t('결제 확인 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.', 'Could not reach the confirmation server. Please check your connection.'));
        } else if (out.kind === 'retry') {
          pay.hold(out.body.message || t('결제는 완료됐어요. 마무리가 조금 늦어지고 있어요.', 'Your payment went through. Finishing up is taking a little longer.'));
        } else {
          pay.hold((out.body && out.body.message) || t('결제 확인을 마치지 못했어요.', 'We could not finish confirming your payment.'));
        }
        return 'hold';
      } finally {
        iap.busy = false;
        pay.refresh();
      }
    }

    // 확인을 마치지 못한 구매가 휴대폰에 남아 있는지 본다.
    async function findUnfinished() {
      var NP = plugin('NativePurchases');
      if (!NP) return [];
      try {
        var r = await NP.getPurchases({ productType: 'inapp' });
        var list = (r && r.purchases) || [];
        return list.filter(function (p) {
          return p && p.purchaseToken && String(p.purchaseState) === '1' && (p.productIdentifier === PRODUCTS.single || p.productIdentifier === PRODUCTS.couple);
        });
      } catch (e) { return []; }
    }

    async function hasEntitlement(user) {
      // 사이트의 정밀 검사 화면과 같은 기준: 이 계정에 결제(또는 무료 이용권) 기록이 있는가
      try {
        if (typeof sb === 'undefined' || !sb || !user) return false;
        var q = await sb.from('payments').select('id,status').eq('user_id', user.id).in('status', ['paid', 'free']).neq('product', 'interior').limit(1);
        return !!(q && !q.error && q.data && q.data.length);
      } catch (e) { return false; }
    }

    async function startPurchase() {
      if (iap.busy) return;
      iap.touched = true;
      var user = pay.user();
      if (!user) {
        try { if (typeof W.showAlert === 'function' && byId('payAlert')) W.showAlert('payAlert', t('로그인이 필요합니다', 'Please sign in first')); pay.step(1); if (typeof W.showPanel === 'function') W.showPanel('panelLogin'); } catch (e) {}
        return;
      }
      if (iap.holdPurchase) { confirmPurchase(iap.holdPurchase, planOfProduct(iap.holdPurchase.productIdentifier), false); return; }
      var NP = plugin('NativePurchases');
      var plan = pay.plan();
      var productId = PRODUCTS[plan];
      if (!NP) { pay.alert(t('지금은 앱에서 결제를 진행할 수 없어요. 잠시 후 다시 시도해 주세요.', 'Payment is not available in the app right now. Please try again later.')); return; }

      iap.busy = true;
      var b = pay.btn();
      if (b) { b.disabled = true; b.textContent = t('결제창을 여는 중...', 'Opening payment...'); }
      pay.clearAlert();
      var purchase = null, failed = null;
      try {
        // 1인 검사는 한 번 결제하면 계속 쓸 수 있다. 이미 결제한 계정이면 다시 받지 않고 바로 검사로 보낸다.
        if (plan === 'single' && await hasEntitlement(user)) {
          appToast(t('이미 결제한 계정이에요. 바로 검사를 시작할게요.', 'This account has already paid. Starting the test.'), { ms: 2500 });
          goAfterPurchase('single');
          return;
        }
        // 휴대폰에 같은 상품의 구매 기록이 남아 있으면 새로 결제하기 전에 그 구매부터 확인한다.
        //   아직 처리하지 못한 구매였다면: 여기서 확인을 마치고 검사로 간다(다시 결제하지 않는다).
        //   예전에 이미 처리한 구매의 흔적이었다면: 흔적만 비우고 새 결제로 넘어간다.
        var left = (await findUnfinished()).filter(function (p) { return p.productIdentifier === productId; });
        if (left.length) {
          iap.busy = false;
          var before = await confirmPurchase(left[0], plan, true);
          if (before !== 'already' && before !== 'settled') return;
          iap.busy = true;
          if (b) { b.disabled = true; b.textContent = t('결제창을 여는 중...', 'Opening payment...'); }
        }
        try {
          purchase = await NP.purchaseProduct({
            productIdentifier: productId,
            productType: 'inapp',
            quantity: 1,
            isConsumable: true,
            autoAcknowledgePurchases: false,   // 서버 확인을 마친 뒤에만 구매를 마무리한다
            appAccountToken: user.id
          });
        } catch (e) { failed = e || {}; }
      } finally {
        iap.busy = false;
      }

      if (failed) {
        var code = String(failed.code || '');
        if (code === 'ITEM_ALREADY_OWNED') {
          var owned = (await findUnfinished()).filter(function (p) { return p.productIdentifier === productId; });
          if (owned.length) {
            var r = await confirmPurchase(owned[0], plan, true);
            if (r === 'already') { pay.refresh(); pay.alert(t('이전 결제 기록을 정리했어요. 결제하기를 한 번 더 눌러 주세요.', 'We cleared an earlier purchase record. Please tap Pay once more.')); }
            return;
          }
        }
        pay.refresh();
        if (code === 'USER_CANCELED') return;
        if (code === 'ITEM_ALREADY_OWNED') { pay.alert(t('이전 결제를 정리하고 있어요. 잠시 후 다시 시도해 주세요.', 'We are clearing an earlier purchase. Please try again in a moment.')); return; }
        if (code === 'PURCHASE_PENDING') { pay.alert(t('결제 승인을 기다리고 있어요. 승인이 끝난 뒤 이 화면을 다시 열면 자동으로 확인돼요.', 'Your payment is awaiting approval. Reopen this screen after it is approved and it will be confirmed automatically.')); return; }
        if (code === 'PRODUCT_NOT_FOUND' || code === 'ITEM_UNAVAILABLE' || code === 'BILLING_UNAVAILABLE' || code === 'FEATURE_NOT_SUPPORTED' || code === 'DEVELOPER_ERROR') {
          pay.alert(t('지금은 앱에서 결제를 진행할 수 없어요. 잠시 후 다시 시도해 주세요.', 'Payment is not available in the app right now. Please try again later.'));
          return;
        }
        pay.alert(t('결제를 시작하지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.', 'Could not start the payment. Please check your connection and try again.'));
        return;
      }
      if (!purchase) { pay.refresh(); return; }
      if (String(purchase.purchaseState) !== '1') {
        pay.refresh();
        pay.alert(t('결제 승인을 기다리고 있어요. 승인이 끝난 뒤 이 화면을 다시 열면 자동으로 확인돼요.', 'Your payment is awaiting approval. Reopen this screen after it is approved and it will be confirmed automatically.'));
        return;
      }
      pay.step(3);
      await confirmPurchase(purchase, plan, false);
    }

    function setupPaymentPage() {
      // 결제 버튼: 사이트의 카드 결제 함수가 불리기 전에 가로챈다.
      D.addEventListener('click', function (e) {
        var b = e.target && e.target.closest && e.target.closest('#payBtn');
        if (!b) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!b.disabled) startPurchase();
      }, true);

      onReady(function () {
        // 다른 경로로 카드 결제 함수가 불려도 같은 곳으로 온다.
        try { W.requestPay = startPurchase; } catch (e) {}
        // 가격 표시가 바뀔 때마다(상품 고르기 등) 버튼 글자를 앱에 맞게 다시 쓴다.
        try {
          var nativeUpdate = W.updatePriceView;
          if (typeof nativeUpdate === 'function') {
            W.updatePriceView = function () { var r = nativeUpdate.apply(this, arguments); pay.refresh(); return r; };
          }
        } catch (e) {}
        var notice = byId('payNotice');
        if (notice && notice.parentNode && !byId('skAppPayNote')) {
          var note = D.createElement('div');
          note.id = 'skAppPayNote';
          note.className = 'sk-app-note';
          note.textContent = t('앱에서는 Google Play 결제로 진행돼요. 결제 내역은 Google Play의 주문 내역에서도 볼 수 있어요.',
            'In the app, payment goes through Google Play. You can also see it in your Google Play order history.');
          notice.parentNode.insertBefore(note, notice.nextSibling);
        }
        pay.refresh();
        new MutationObserver(function () {
          var b = pay.btn();
          if (b && !iap.busy && !iap.holdPurchase && /신용카드|credit card|card/i.test(b.textContent || '')) pay.refresh();
        }).observe(byId('payBtn') || D.body, { childList: true, characterData: true, subtree: true });

        // 스토어에 등록된 가격을 받아 버튼에 쓴다(스토어 결제창의 가격과 같게).
        var NP = plugin('NativePurchases');
        if (NP) {
          NP.getProducts({ productIdentifiers: [PRODUCTS.single, PRODUCTS.couple], productType: 'inapp' }).then(function (r) {
            ((r && r.products) || []).forEach(function (p) { if (p && p.identifier && p.priceString) iap.prices[p.identifier] = p.priceString; });
            pay.refresh();
          }).catch(function () {});
        }
        // 확인을 마치지 못한 구매가 있으면 스스로 이어서 확인한다(로그인된 경우).
        setTimeout(recoverOnPaymentPage, 1200);
        W.addEventListener('online', retryHoldSoon);
        D.addEventListener('visibilitychange', function () { if (D.visibilityState === 'visible') retryHoldSoon(); });
      });
    }

    // 확인을 마치지 못한 상태(안내 상자가 떠 있는 상태)에서 인터넷이 돌아오거나 앱으로 돌아오면 스스로 다시 확인한다.
    function retryHoldSoon() {
      if (!iap.holdPurchase || iap.busy) return;
      var now = Date.now();
      if (now - iap.lastRetry < 10000) return;
      iap.lastRetry = now;
      confirmPurchase(iap.holdPurchase, planOfProduct(iap.holdPurchase.productIdentifier), false);
    }

    async function recoverOnPaymentPage() {
      if (iap.busy || iap.touched) return;   // 사용자가 이미 결제를 시작했으면 그 흐름에 맡긴다
      var left = await findUnfinished();
      if (!left.length) return;
      if (!(await getSession())) return;   // 로그인 뒤 결제하기를 누르면 그때 이어서 확인한다
      for (var i = 0; i < left.length; i++) {
        var r = await confirmPurchase(left[i], planOfProduct(left[i].productIdentifier), true);
        if (r === 'ok' || r === 'hold' || r === 'pending') return;
      }
    }

    // 결제 화면이 아닌 곳: 앱을 켠 뒤 한 번만, 확인을 마치지 못한 구매가 있으면 알려 준다.
    function remindUnfinishedOnce() {
      try { if (sessionStorage.getItem('skopos_app_iap_checked') === '1') return; sessionStorage.setItem('skopos_app_iap_checked', '1'); } catch (e) { return; }
      setTimeout(async function () {
        var left = await findUnfinished();
        if (!left.length || !(await getSession())) return;
        appToast(t('확인을 마치지 못한 결제가 있어요.', 'A payment is waiting to be confirmed.'), {
          action: t('확인하기', 'Check'), ms: 12000,
          onAction: function () { W.location.href = (EN ? '/en/payment' : '/payment') + (planOfProduct(left[0].productIdentifier) === 'couple' ? '?plan=couple' : ''); }
        });
      }, 2500);
    }

    function setupInteriorPayPage() {
      onReady(function () {
        var card = byId('buyCard');
        if (!card || byId('skAppInteriorNote')) return;
        var note = D.createElement('div');
        note.id = 'skAppInteriorNote';
        note.className = 'sk-app-note';
        note.textContent = t('인테리어 공간욕구검사 이용권은 지금 앱에서 구매할 수 없어요. 이미 가진 이용권과 이용권 코드는 그대로 쓸 수 있어요.',
          'Passes for the interior test cannot be purchased in the app at the moment. Passes you already have and pass codes still work.');
        card.parentNode.insertBefore(note, card);
      });
    }

    // ── 시작 ────────────────────────────────────────────────────────
    try { installShare(); } catch (e) {}
    try { installDownloadHook(); } catch (e) {}
    if (PATH === '/payment') setupPaymentPage();
    else {
      if (PATH === '/interior-pay') setupInteriorPayPage();
      onReady(remindUnfinishedOnce);
    }
    try { W.__SKOPOS_APP__ = info; info.scriptVersion = VERSION; } catch (e) {}
  });
})();
