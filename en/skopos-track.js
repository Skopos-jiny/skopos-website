

(function (w, d) {
  'use strict';
  
  
  
  
  
  function sensitiveUrl() {
    return /(?:access_token|refresh_token|type=recovery)/.test(w.location.hash) ||
      /[?&](?:code|state|token)=/.test(w.location.search);
  }
  if (/naver-callback/.test(w.location.pathname)) {
    w.SkoposTrack = { event: function () {}, attr: function () { return null; }, anonId: function () { return null; }, linkUser: function () {}, watch: function () {} };
    return;
  }
  if (sensitiveUrl()) {
    var q = [];
    w.SkoposTrack = {
      event: function () { q.push(['event', arguments]); },
      attr: function () { return null; }, anonId: function () { return null; },
      linkUser: function () { q.push(['linkUser', arguments]); },
      watch: function () { q.push(['watch', arguments]); },
      __deferred: true
    };
    var waited = 0;
    (function wait() {
      if (!sensitiveUrl()) { start(); flush(); return; }
      waited += 200;
      
      if (waited < 15000) setTimeout(wait, 200);
    })();
    function flush() {
      var T = w.SkoposTrack;
      q.forEach(function (it) { try { T[it[0]].apply(null, it[1]); } catch (e) {} });
      q = [];
    }
    return;
  }
  start();
  function start() {
  var CFG = {
    pixelId: '2679260049178159',
    gaId: 'G-M6RMFNZ7W3',
    sbUrl: 'https://rgbukqphcqptnfeqipfn.supabase.co',
    sbAnon: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJnYnVrcXBoY3FwdG5mZXFpcGZuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg2OTkzMDMsImV4cCI6MjA5NDI3NTMwM30.fWUHe2AoWr9fMLUNSQkbhosUO7FH9dvZOIZbz_XyzFM',
    attrDays: 30
  };

  function ls(k, v) {
    try {
      if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null');
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) { return null; }
  }
  function cut(s, n) { return s == null ? null : String(s).slice(0, n); }

  
  var anon = ls('skopos_anon_id');
  if (!anon) {
    anon = 'a_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    ls('skopos_anon_id', anon);
  }

  
  
  
  var NOT_A_SOURCE = /^(?:nid\.naver\.com|accounts\.kakao\.com|kauth\.kakao\.com|logins\.daum\.net|accounts\.google\.com|appleid\.apple\.com|localhost|127\.0\.0\.1)$|(?:^|\.)(?:supabase\.co|portone\.io|iamport\.kr|iamport\.co|kcp\.co\.kr|inicis\.com|tosspayments\.com|nicepay\.co\.kr|kakaopay\.com|payco\.com)$/;
  
  function refInfo(ref) {
    try {
      var h = new URL(ref).hostname.toLowerCase();
      if (!h || h.indexOf('skopos') !== -1 || NOT_A_SOURCE.test(h)) return null;
      if (/(?:^|\.)search\.naver\.com$/.test(h)) return ['naver', 'organic'];
      if (/^(?:www\.|m\.)?google\.[a-z.]{2,6}$/.test(h) || h === 'com.google.android.googlequicksearchbox') return ['google', 'organic'];
      if (/(?:^|\.)bing\.com$/.test(h)) return ['bing', 'organic'];
      if (/(?:^|\.)search\.daum\.net$/.test(h)) return ['daum', 'organic'];
      if (/(?:^|\.)duckduckgo\.com$/.test(h)) return ['duckduckgo', 'organic'];
      if (/(?:^|\.)search\.yahoo\.(?:com|co\.jp)$/.test(h)) return ['yahoo', 'organic'];
      if (/(?:^|\.)search\.zum\.com$/.test(h)) return ['zum', 'organic'];
      if (/(?:^|\.)(?:chatgpt\.com|chat\.openai\.com)$/.test(h)) return ['chatgpt', 'ai'];
      if (/(?:^|\.)perplexity\.ai$/.test(h)) return ['perplexity', 'ai'];
      if (h === 'gemini.google.com') return ['gemini', 'ai'];
      if (h === 'copilot.microsoft.com') return ['copilot', 'ai'];
      if (/(?:^|\.)claude\.ai$/.test(h)) return ['claude', 'ai'];
      if (/(?:^|\.)blog\.naver\.com$/.test(h)) return ['naver', 'blog'];
      if (/(?:^|\.)cafe\.naver\.com$/.test(h)) return ['naver', 'cafe'];
      if (/daangn|karrot/.test(h)) return ['daangn', 'referral'];
      if (/instagram/.test(h)) return ['instagram', 'referral'];
      if (/facebook|fb\./.test(h)) return ['facebook', 'referral'];
      if (/naver|com\.nhn\./.test(h)) return ['naver', 'referral'];
      if (/google/.test(h)) return ['google', 'referral'];
      if (/kakao/.test(h)) return ['kakao', 'referral'];
      if (/daum\.net$/.test(h)) return ['daum', 'referral'];
      if (/frip/.test(h)) return ['frip', 'referral'];
      return [h.replace(/^www\./, ''), 'referral'];
    } catch (e) { return null; }
  }
  var landing = null; 
  (function captureAttr() {
    var p = new URLSearchParams(w.location.search);
    var now = Date.now();
    var a = null;
    if (p.get('utm_source')) {
      a = {
        source: cut(p.get('utm_source'), 100), medium: cut(p.get('utm_medium'), 100),
        campaign: cut(p.get('utm_campaign'), 150), content: cut(p.get('utm_content'), 150), ts: now
      };
    } else if (p.get('fbclid')) {
      a = { source: 'meta', medium: 'paid_social', campaign: null, content: null, ts: now };
    } else if (d.referrer && !/[?&](?:imp_uid|merchant_uid|paymentId)=/.test(w.location.search)) {
      
      var ri = refInfo(d.referrer);
      if (ri) a = { source: ri[0], medium: ri[1], campaign: null, content: null, ts: now };
    }
    if (a) {
      ls('skopos_attr_last', a);
      var f0 = ls('skopos_attr_first');
      
      if (!f0 || f0.source === '(direct)') ls('skopos_attr_first', a);
      landing = a;
    } else if (!ls('skopos_attr_first')) {
      
      
      ls('skopos_attr_first', { source: '(direct)', medium: '(none)', campaign: null, content: null, ts: now });
    }
  })();
  function attr() {
    var last = ls('skopos_attr_last');
    if (last && Date.now() - (last.ts || 0) > CFG.attrDays * 864e5) last = null;
    var first = ls('skopos_attr_first');
    return { last: last, first: first };
  }

  
  if (typeof w.gtag !== 'function') {
    w.dataLayer = w.dataLayer || [];
    w.gtag = function () { w.dataLayer.push(arguments); };
    w.gtag('js', new Date());
    w.gtag('config', CFG.gaId);
    var gs = d.createElement('script');
    gs.async = true; gs.src = 'https://www.googletagmanager.com/gtag/js?id=' + CFG.gaId;
    d.head.appendChild(gs);
  }

  
  if (CFG.pixelId && !w.fbq) {
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(w, d, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    w.fbq('init', CFG.pixelId);
    w.fbq('track', 'PageView');
  }

  
  function logDb(row) {
    try {
      fetch(CFG.sbUrl + '/rest/v1/funnel_events', {
        method: 'POST', keepalive: true,
        headers: {
          'apikey': CFG.sbAnon, 'Authorization': 'Bearer ' + CFG.sbAnon,
          'Content-Type': 'application/json', 'Prefer': 'return=minimal'
        },
        body: JSON.stringify(row)
      }).catch(function () {});
    } catch (e) {}
  }

  var FB_MAP = {
    free_quiz_complete: ['track', 'Lead'],
    premium_quiz_complete: ['trackCustom', 'PremiumQuizComplete'],
    checkout_view: ['track', 'InitiateCheckout'],
    purchase: ['track', 'Purchase'],
    free_redeem: ['trackCustom', 'FreeRedeem'],
    signup: ['track', 'CompleteRegistration']
  };

  function event(name, params) {
    params = params || {};
    var a = attr();
    var value = params.value != null ? Number(params.value) : null;
    
    if ((name === 'purchase' || name === 'free_redeem') && params.order_id) {
      var key = 'skopos_ev_' + name + '_' + params.order_id;
      try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch (e) {}
    }
    
    if (name === 'checkout_view') {
      var ck = 'skopos_ev_checkout_' + w.location.pathname + '_' + (params.value != null ? params.value : '') + '_' + (params.result_type || '');
      try { if (sessionStorage.getItem(ck)) return; sessionStorage.setItem(ck, '1'); } catch (e) {}
    }
    try {
      var m = FB_MAP[name];
      if (m && w.fbq) {
        var fp = {};
        if (value != null) { fp.value = value; fp.currency = 'KRW'; }
        if (params.result_type) fp.content_name = params.result_type;
        var opt = params.order_id ? { eventID: name + '_' + params.order_id } : undefined;
        w.fbq(m[0], m[1], fp, opt);
      }
    } catch (e) {}
    try {
      if (typeof w.gtag === 'function') {
        var gp = { result_type: params.result_type || '', traffic_source: (a.last && a.last.source) || '' };
        if (value != null) { gp.value = value; gp.currency = 'KRW'; }
        if (name === 'purchase') { gp.transaction_id = params.order_id || ''; w.gtag('event', 'purchase', gp); }
        else w.gtag('event', 'funnel_' + name, gp);
      }
    } catch (e) {}
    var l = a.last || {}, f = a.first || {};
    logDb({
      event: name,
      anon_id: anon,
      user_id: params.user_id || null,
      result_type: cut(params.result_type, 64),
      value: value,
      coupon_code: cut(params.coupon_code, 40) || null,
      utm_source: l.source || null,
      utm_medium: l.medium || null,
      utm_campaign: l.campaign || null,
      utm_content: l.content || null,
      first_source: f.source || null,
      referrer: cut(d.referrer, 300) || null,
      page: cut(w.location.pathname, 200)
    });
  }

  
  if (landing) {
    try {
      var lk = 'skopos_lv_' + [landing.source, landing.medium, landing.campaign, landing.content].join('|');
      if (!sessionStorage.getItem(lk)) { sessionStorage.setItem(lk, '1'); event('landing_view'); }
    } catch (e) { event('landing_view'); }
  }

  
  
  
  
  var SIGNUP_WINDOW_MS = 24 * 60 * 60 * 1000; 
  var linking = {};
  function linkUser(sb, user) {
    if (!sb || !user || !user.id) return;
    var flag = 'skopos_attr_linked_' + user.id;
    if (ls(flag) || linking[user.id]) return;
    linking[user.id] = 1;
    var a = attr(), f = a.first || {}, l = a.last || {};
    var row = {
      user_id: user.id, anon_id: anon,
      first_source: cut(f.source, 100) || null, first_medium: cut(f.medium, 100) || null,
      first_campaign: cut(f.campaign, 150) || null, first_content: cut(f.content, 150) || null,
      first_seen_at: f.ts ? new Date(f.ts).toISOString() : null,
      last_source: cut(l.source, 100) || null, last_medium: cut(l.medium, 100) || null,
      last_campaign: cut(l.campaign, 150) || null, last_content: cut(l.content, 150) || null,
      landing_page: cut(w.location.pathname, 200)
    };
    try {
      sb.from('user_attribution').insert(row).then(function (r) {
        var err = r && r.error;
        if (err && err.code !== '23505') { linking[user.id] = 0; return; } 
        ls(flag, 1);
        if (err) return; 
        var created = Date.parse(user.created_at || '');
        if (created && Date.now() - created < SIGNUP_WINDOW_MS) event('signup', { user_id: user.id });
      }, function () { linking[user.id] = 0; });
    } catch (e) { linking[user.id] = 0; }
  }

  
  
  function watch(sb) {
    if (!sb || !sb.auth || sb.__skoposWatched) return;
    sb.__skoposWatched = true;
    try {
      sb.auth.onAuthStateChange(function (ev, session) {
        if ((ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION') && session && session.user) {
          setTimeout(function () { linkUser(sb, session.user); }, 0);
        }
      });
    } catch (e) {}
    try {
      sb.auth.getSession().then(function (r) {
        var s = r && r.data && r.data.session;
        if (s && s.user) linkUser(sb, s.user);
      }, function () {});
    } catch (e) {}
  }

  w.SkoposTrack = { event: event, attr: attr, anonId: function () { return anon; }, linkUser: linkUser, watch: watch };
  if (w.__skoposWatch) { try { w.__skoposWatch.forEach(watch); } catch (e) {} w.__skoposWatch = null; }

  
  var KAKAO = { friend:'https://pf.kakao.com/_dtGjX/friend', chat:'https://pf.kakao.com/_dtGjX/chat' };
  function kakaoClick(kind, where){
    try{ if(typeof w.gtag==='function') w.gtag('event','kakao_'+kind,{placement:where, page:w.location.pathname}); }catch(e){}
    try{ if(w.fbq) w.fbq('trackCustom','KakaoChannel',{kind:kind, placement:where}); }catch(e){}
  }
  w.SkoposKakaoClick = kakaoClick;
  function injectKakao(){
    var path = w.location.pathname.replace(/\.html$/,'').replace(/\/$/,'') || '/index';
    if(/naver/.test(path)) return;
    var st = d.createElement('style');
    st.textContent = '.skk-fab{position:fixed;right:max(16px,env(safe-area-inset-right,0px));bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:900;display:flex;align-items:center;gap:7px;background:#FEE500;color:#191919;font:800 .82rem/1 "Pretendard Variable",Pretendard,-apple-system,BlinkMacSystemFont,system-ui,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;padding:12px 16px 12px 13px;border-radius:50px;box-shadow:0 6px 20px rgba(0,0,0,.18);text-decoration:none}'
      + '.skk-fab svg{width:20px;height:20px;flex:none}.skk-fab:hover{transform:translateY(-2px)}'
      + '@media print{.skk-fab,.skk-card{display:none!important}}'
      
      + '@media (max-width:480px){.skk-fab.mini{padding:13px;gap:0}.skk-fab.mini span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}}'
      + '.skk-card{width:100%;max-width:780px;margin:24px auto 0;border-radius:20px;background:#FFFBE0;border:1.5px solid #F5E27A;padding:20px 20px 18px;display:flex;gap:14px;align-items:flex-start;font-family:"Pretendard Variable",Pretendard,-apple-system,BlinkMacSystemFont,system-ui,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;text-align:left;box-sizing:border-box}'
      + '.skk-card .ic{width:44px;height:44px;border-radius:12px;background:#FEE500;display:grid;place-items:center;flex:none}.skk-card .ic svg{width:26px;height:26px}'
      + '.skk-card b{display:block;font-size:1rem;font-weight:900;color:#191919;margin-bottom:4px}.skk-card p{margin:0;font-size:.84rem;color:#5A5440;line-height:1.6}'
      + '.skk-card .bt{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.skk-card .bt a{font-size:.82rem;font-weight:800;border-radius:50px;padding:10px 16px;text-decoration:none}'
      + '.skk-card .bt .y{background:#FEE500;color:#191919}.skk-card .bt .w{background:#fff;color:#191919;border:1px solid #E8DC9A}';
    d.head.appendChild(st);
    var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#191919" d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.86 5.32 4.66 6.74l-.95 3.49c-.08.3.26.54.52.37l4.15-2.75c.53.06 1.07.09 1.62.09 5.52 0 10-3.58 10-8S17.52 3 12 3z"/></svg>';
    
    if(/^\/en(\/(index|mypage|payment|couple|skopos_sample_result))?$/.test(path)){
      var a = d.createElement('a');
      a.className='skk-fab' + (path==='/en/payment' ? ' mini' : ''); a.href=KAKAO.chat; a.target='_blank'; a.rel='noopener';
      a.setAttribute('aria-label','Ask us on KakaoTalk');
      a.innerHTML = ICON + '<span>Chat</span>';
      a.addEventListener('click', function(){ kakaoClick('chat','fab'); });
      d.body.appendChild(a);
    }
    
    var sr = d.getElementById('sr'), rw = d.getElementById('rw');
    if(sr && rw){
      var place = function(){
        if(!sr.classList.contains('active') || !rw.children.length) return;
        var ex = rw.querySelector('.skk-card');
        if(ex){ if(rw.lastElementChild!==ex) rw.appendChild(ex); return; }
        var c = d.createElement('div');
        c.className='skk-card';
        c.innerHTML = '<div class="ic">'+ICON+'</div><div><b>Add our KakaoTalk channel to see your result again</b>'
          + '<p>Add the channel and we can send you how to open your result again, plus space guides and news, through KakaoTalk. You can also ask questions by chat.</p>'
          + '<div class="bt"><a class="y" href="'+KAKAO.friend+'" target="_blank" rel="noopener" data-k="friend">Add channel</a><a class="w" href="'+KAKAO.chat+'" target="_blank" rel="noopener" data-k="chat">Ask on KakaoTalk</a></div></div>';
        c.addEventListener('click', function(e){ var t=e.target.closest('a[data-k]'); if(t) kakaoClick(t.getAttribute('data-k'),'result'); });
        rw.appendChild(c);
      };
      try{
        new MutationObserver(place).observe(sr,{attributes:true,attributeFilter:['class']});
        new MutationObserver(function(){ setTimeout(place,300); }).observe(rw,{childList:true});
      }catch(e){}
      place();
    }
  }
  if(d.readyState==='loading') d.addEventListener('DOMContentLoaded', injectKakao); else injectKakao();

  }
})(window, document);
