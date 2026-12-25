/*
 * 스코포스 앱: 화면이 열릴 때마다 맨 먼저 실행되는 짧은 스크립트(로더).
 * MainActivity 가 아래 코드의 네 자리(밑줄 두 개로 감싼 대문자 낱말)를 채워서 넣는다.
 *   ORIGIN   사이트 주소 (https://skopos.kr)
 *   VERSION  앱 버전 이름 (예: 1.0.0)
 *   BUILD    앱 빌드 번호 (예: 1)
 *   BUNDLED  앱 안에 든 앱 전용 스크립트(skopos-app.js) 전체. 큰따옴표까지 통째로 문자열로 바뀐다.
 * 주의: 이 설명 글에는 그 자리 표시를 그대로 적지 않는다(설명까지 함께 바뀌어 버린다).
 *
 * 하는 일
 *   1) 앱 표시(html 에 skopos-app 클래스)를 단다.
 *   2) 앱 전용 스크립트를 실행한다. 앱 안에 든 것과, 사이트에서 받아 저장해 둔 것 중 판 번호가 높은 쪽을 쓴다.
 *   3) 사이트의 최신 스크립트(/app/skopos-app.js)를 받아 저장한다. 다음 화면부터 반영된다.
 */
(function () {
  try {
    if (window.top !== window) return;
    if (window.__skoposAppLoader) return;
    if (location.origin !== '__ORIGIN__') return;
    window.__skoposAppLoader = 1;

    var info = (window.__SKOPOS_APP__ = { platform: 'android', version: '__VERSION__', build: Number('__BUILD__') || 0 });
    var KEY = 'skopos_app_script';
    var best = null, done = false;
    window.__skoposAppDefine = function (v, fn) {
      if (done || typeof fn !== 'function') return;
      v = Number(v) || 0;
      if (!best || v > best.v) best = { v: v, fn: fn };
    };

    function mark() {
      var r = document.documentElement;
      if (r && r.classList) { r.classList.add('skopos-app'); return true; }
      return false;
    }
    if (!mark()) {
      var mo = new MutationObserver(function () { if (mark()) mo.disconnect(); });
      mo.observe(document, { childList: true });
    }

    // 앱 안에 든 스크립트
    try { (new Function("__BUNDLED__"))(); } catch (e) { try { console.error('[skopos-app] bundled', e); } catch (_) {} }
    // 사이트에서 받아 저장해 둔 스크립트
    var cached = null;
    try { cached = localStorage.getItem(KEY); } catch (e) {}
    if (cached) {
      try { (new Function(cached))(); }
      catch (e) { try { localStorage.removeItem(KEY); } catch (_) {} }
    }
    done = true;
    if (best) {
      info.script = best.v;
      try { best.fn(info); } catch (e) { try { console.error('[skopos-app]', e); } catch (_) {} }
    }

    // 사이트의 최신 스크립트를 받아 둔다(5분에 한 번). 받은 것은 다음 화면부터 쓴다.
    function refresh() {
      try {
        var last = Number(localStorage.getItem(KEY + '_at') || 0);
        if (Date.now() - last < 5 * 60 * 1000) return;
        localStorage.setItem(KEY + '_at', String(Date.now()));
        fetch('/app/skopos-app.js?b=__BUILD__', { cache: 'no-cache', credentials: 'omit' })
          .then(function (r) {
            if (r.status === 404) { localStorage.removeItem(KEY); return null; }
            var type = r.headers.get('content-type') || '';
            if (!r.ok || !/javascript/i.test(type)) return null;
            return r.text();
          })
          .then(function (text) {
            if (text && text.length < 400000 && text.indexOf('__skoposAppDefine') >= 0) localStorage.setItem(KEY, text);
          })
          .catch(function () {});
      } catch (e) {}
    }
    if (document.readyState === 'complete') setTimeout(refresh, 1500);
    else window.addEventListener('load', function () { setTimeout(refresh, 1500); });
  } catch (e) {}
})();
