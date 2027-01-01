

(function(){
  'use strict';
  var P = new URLSearchParams(location.search);
  var code = (P.get('i') || '').toLowerCase(), bg = P.get('bg') || '';
  var isCode = /^[0-9a-f]{16}$/.test(code);
  var isBg = !isCode && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(bg);
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  
  try {
    if (P.get('r') && typeof checkEntitlement === 'function') {
      var origEntitlement = checkEntitlement;
      checkEntitlement = async function(user){
        if (await origEntitlement(user)) return true;
        try { var sb = await SkoposAuth.getClient(); var r = await sb.rpc('premium_invite_entitled'); return !!(r.data && r.data.entitled); } catch (e) { return false; }
      };
    }
  } catch (e) {}

  
  function langLink(){
    var en = document.documentElement.lang === 'en', q = esc(location.search || '');
    var st = 'font-size:.78rem;color:#8890A4;text-decoration:underline;padding:8px 6px';
    return en ? '<a href="/skopos_premium_quiz' + q + '" hreflang="ko" lang="ko" style="' + st + '">한국어</a>'
              : '<a href="/en/skopos_premium_quiz' + q + '" hreflang="en" lang="en" style="' + st + '">English</a>';
  }
  var box = null;
  function panel(html){
    if (!box) {
      box = document.createElement('div');
      box.id = 'bizPanel';
      box.style.cssText = 'position:fixed;inset:0;z-index:9000;background:#F7F8FC;overflow:auto;padding:24px 16px;font-family:inherit;color:#0F0F1A';
      document.body.appendChild(box);
    }
    box.style.display = 'block';
    box.innerHTML = '<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:18px;padding:24px 22px;box-shadow:0 6px 22px rgba(15,15,26,.08);line-height:1.7;word-break:keep-all">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><div style="font-size:1.05rem;font-weight:900;letter-spacing:.02em">SKO<span style="color:#E91E8C">POS</span></div>' + langLink() + '</div>' + html + '</div>';
  }
  function hidePanel(){ if (box) box.style.display = 'none'; }
  function note(text, err){ var m = document.getElementById('bizMsg'); if (m) { m.textContent = text || ''; m.style.color = err ? '#C0264B' : '#5A5A6E'; } }
  function watchAuth(){
    if (!window.SkoposAuth) return;
    SkoposAuth.guard({ passive: true, onReady: function(user){ try { _authed = true; applyLoggedInUser(user); } catch (e) {} } });
  }

  
  var bizName = 'Business';
  function consentHtml(){
    var b = esc(bizName);
    return '<h1 style="font-size:1.1rem;font-weight:800;margin:0 0 8px;line-height:1.5">' + b + ' has asked you to take the SDTI Full Test</h1>'
      + '<p style="font-size:.9rem;color:#5A5A6E;margin:6px 0">144 questions across 8 areas, about 35 minutes. There is nothing for you to pay.</p>'
      + '<p style="font-size:.9rem;color:#5A5A6E;margin:6px 0">When you finish, your result is saved to the account you signed in with. If ' + b + ' buys the report, the items below are shared with it to prepare for your consultation.</p>'
      + '<dl style="margin:12px 0 0;font-size:.85rem;color:#5A5A6E">'
      + '<dt style="font-weight:800;color:#0F0F1A;margin-top:10px">Shared with</dt><dd style="margin:2px 0 0">' + b + '</dd>'
      + '<dt style="font-weight:800;color:#0F0F1A;margin-top:10px">Purpose</dt><dd style="margin:2px 0 0">Preparing for and holding your consultation</dd>'
      + '<dt style="font-weight:800;color:#0F0F1A;margin-top:10px">What is shared</dt><dd style="margin:2px 0 0">Name (nickname), space desire type, scores for the 8 areas and the report based on them</dd>'
      + '<dt style="font-weight:800;color:#0F0F1A;margin-top:10px">What is not shared</dt><dd style="margin:2px 0 0">Contact details, sign-in information, other test results</dd>'
      + '<dt style="font-weight:800;color:#0F0F1A;margin-top:10px">How long</dt><dd style="margin:2px 0 0">Until you stop sharing or delete your account. You can ask to stop sharing on My Page, and once ' + b + ' has bought the report, sharing stops 7 days after your request.</dd></dl>'
      + '<p style="font-size:.85rem;color:#5A5A6E;margin:12px 0 0">If you do not agree, this invited test cannot go ahead.</p>'
      + '<label style="display:flex;gap:10px;align-items:flex-start;margin-top:14px;padding:14px;border-radius:14px;background:#FDF0F6;color:#941050;font-size:.88rem;font-weight:700;cursor:pointer"><input type="checkbox" id="bizAgree" style="width:20px;height:20px;margin-top:2px;accent-color:#E91E8C;flex:none"><span>I have read the above and agree to share my test result with ' + b + '.</span></label>'
      + '<button type="button" id="bizStart" disabled style="display:block;width:100%;margin-top:14px;padding:14px;border:0;border-radius:50px;background:#E91E8C;color:#fff;font:inherit;font-weight:800;font-size:.95rem;cursor:pointer;opacity:.45">Agree and start the test</button>'
      + '<p id="bizMsg" style="font-size:.84rem;margin:10px 0 0;min-height:1em"></p>';
  }
  function fail(text){
    panel('<h1 style="font-size:1.05rem;font-weight:800;margin:0 0 8px">SDTI Full Test</h1><p style="font-size:.9rem;color:#5A5A6E;margin:0">' + esc(text) + '</p><p style="margin:16px 0 0"><a href="/en/mypage" style="color:#DC1478;font-weight:800;font-size:.88rem">Go to My Page</a></p>');
  }
  var REASON = { taken: 'This invitation link has already been used by another account. Sign in with the account that first started it, or ask the business for a new link.', completed: 'You have already finished this invited test. You can open the result again on My Page.', invalid: 'This invitation link can\'t be used. Please ask the business that sent it for a new one.' };
  async function startInvite(){
    watchAuth();
    panel('<p style="font-size:.9rem;color:#5A5A6E;margin:0">Checking the invite...</p>');
    var sb;
    try {
      sb = await SkoposAuth.getClient();
      var info = await sb.rpc('invite_info', { p_code: code });
      if (info.error) throw info.error;
      var d = info.data;
      if (!d || d.ok !== true) { fail(REASON.invalid); return; }
      if (d.test_type !== 'premium') { location.replace('/en/interior-beta?i=' + code); return; }
      bizName = String(d.business_name || 'Business');
      if (d.status === 'completed' && !d.taken_by_other) { fail(REASON.completed); return; }
    } catch (e) { fail('We couldn\'t check the invitation. Please refresh in a moment.'); return; }
    panel(consentHtml());
    var agree = document.getElementById('bizAgree'), btn = document.getElementById('bizStart');
    agree.addEventListener('change', function(){ btn.disabled = !agree.checked; btn.style.opacity = agree.checked ? '1' : '.45'; });
    btn.addEventListener('click', async function(){
      if (!agree.checked) return;
      btn.disabled = true; note('Checking...');
      try {
        var s = await sb.auth.getSession();
        if (!s.data || !s.data.session) {
          btn.disabled = false; note('Sign in, then press the button again.');
          SkoposAuth.showGate({ title: 'SDTI Full Test', subtitle: esc(bizName) + ' sent you this test.<br>Sign in to start right away. The result is saved to the account you sign in with.', cta: 'Sign in and start' });
          return;
        }
        var a = await sb.rpc('invite_accept', { p_code: code });
        if (a.error) throw a.error;
        if (!a.data || a.data.ok !== true) { fail(REASON[a.data && a.data.reason] || REASON.invalid); return; }
        var b = await sb.rpc('invite_begin', { p_code: code, p_type: 'premium' });
        if (b.error) throw b.error;
        if (!b.data || b.data.ok !== true) { fail(REASON[b.data && b.data.reason] || REASON.invalid); return; }
        try { sessionStorage.setItem('skopos_paid', '1'); } catch (e) {}
        var pay = document.querySelector('#sp .btn-pay');
        if (pay) { pay.textContent = '✦ Start the test'; pay.onclick = function(){ startQuiz(true); }; }
        var g = document.querySelector('#sp .guarantee'); if (g) g.textContent = bizName + ' requested this test · there is nothing for you to pay';
        _authed = true;
        window.SkoposBiz.code = code; 
        hidePanel();
        var saved = null; try { saved = loadProgress(); } catch (e) {}
        if (saved) showResumeModal(saved); else startQuiz(true);
      } catch (e) { btn.disabled = false; note('We couldn\'t start the test. Please try again in a moment.', true); }
    });
  }

  
  var GUIDE = { not_completed: 'The customer has not finished the test yet.', not_purchased: 'You can view the report after buying it. Please buy it from the customer list on the business page.', not_shared: 'The customer stopped sharing the result, so the period for viewing the report has ended.', result_deleted: 'The customer\'s result was deleted, so the report can\'t be viewed.' };
  function failBg(text){
    panel('<h1 style="font-size:1.05rem;font-weight:800;margin:0 0 8px">Customer Full Test report</h1><p style="font-size:.9rem;color:#5A5A6E;margin:0">' + esc(text) + '</p><p style="margin:16px 0 0"><a href="/business" style="color:#DC1478;font-weight:800;font-size:.88rem">Back to the business page</a></p>');
  }
  function startView(){
    if (!window.SkoposAuth) return;
    
    panel('<div style="text-align:center;padding:28px 0"><div style="width:44px;height:44px;margin:0 auto 16px;border-radius:50%;border:4px solid #F3C6DE;border-top-color:#E91E8C;animation:bizspin .9s linear infinite"></div><b style="font-size:1.05rem">Analyzing the test data</b><p style="font-size:.86rem;color:#6B7286;margin:8px 0 0">Preparing the customer\'s Full Test report. Please wait a moment.</p></div><style>@keyframes bizspin{to{transform:rotate(360deg)}}</style>');
    SkoposAuth.guard({
      title: 'Business view',
      subtitle: 'Sign in with your business account to view the customer\'s Full Test report.',
      onReady: async function(user){
        try { _authed = true; applyLoggedInUser(user); } catch (e) {}
        try {
          var sb = await SkoposAuth.getClient();
          var r = await sb.rpc('business_client_report', { p_id: bg });
          if (r.error) throw r.error;
          var d = r.data;
          if (!d || d.ok !== true) { failBg(GUIDE[d && d.reason] || 'This account can\'t view this report. Check that you are signed in with your business account.'); return; }
          var type = TYPE_MAP[d.result_type];
          if (!type) { failBg('We couldn\'t display the report. Please contact us on our KakaoTalk channel.'); return; }
          
          try { currentUserName = String(d.name || 'Customer').replace(/[<>"'`&\\]/g, '').trim().slice(0, 30); } catch (e) {}
          resultType = type;
          renderResult(type, d.scores || {});
          show('sr');
          var bar = document.createElement('div');
          bar.style.cssText = 'position:sticky;top:0;z-index:500;background:#0F0F1A;color:#fff;font-size:.82rem;font-weight:700;padding:10px 16px;display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap';
          bar.innerHTML = '<span>' + esc(d.name || 'Customer') + '\'s SDTI Full Test report · business view</span><a href="/business" style="color:#FFB3D9;font-weight:800;text-decoration:none">Business page</a>';
          var sr = document.getElementById('sr'); if (sr) sr.insertBefore(bar, sr.firstChild);
          setTimeout(hidePanel, 700);
          setTimeout(function(){
            document.querySelectorAll('.r-bar-fill').forEach(function(b){ b.style.width = b.dataset.val + '%'; });
            document.querySelectorAll('.budget-fill').forEach(function(b){ b.style.width = b.dataset.val + '%'; });
            try { renderSpaceRefs(type); } catch (e) {}
          }, 400);
        } catch (e) { failBg('We couldn\'t load the report. Please refresh in a moment.'); }
      }
    });
  }

  window.SkoposBiz = { active: isCode || isBg, code: '', start: function(){ if (isCode) startInvite(); else if (isBg) startView(); } };
})();
