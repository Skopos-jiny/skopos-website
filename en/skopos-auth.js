

(function (global) {
  'use strict';

  
  var CONFIG = {
    url:  'https://rgbukqphcqptnfeqipfn.supabase.co',
    anon: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJnYnVrcXBoY3FwdG5mZXFpcGZuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg2OTkzMDMsImV4cCI6MjA5NDI3NTMwM30.fWUHe2AoWr9fMLUNSQkbhosUO7FH9dvZOIZbz_XyzFM',
    naverClientId: 'MUwb6Wq_YGvDSIbbkRB1',
    kakaoAppKey:   'd0c68901a08c4272cce34084fca1372d',
  };

  var _client = null;      
  var _gateEl = null;      
  var _gateCta = 'Sign in and start the test';

  
  function libReady() {
    return typeof global.supabase !== 'undefined' &&
           typeof global.supabase.createClient === 'function';
  }
  function waitForLib(timeout) {
    timeout = timeout || 8000;
    return new Promise(function (resolve, reject) {
      if (libReady()) return resolve();
      var t0 = Date.now();
      var iv = setInterval(function () {
        if (libReady()) { clearInterval(iv); resolve(); }
        else if (Date.now() - t0 > timeout) {
          clearInterval(iv);
          reject(new Error('SUPABASE_LIB_TIMEOUT'));
        }
      }, 50);
    });
  }

  
  async function getClient() {
    if (_client) return _client;
    await waitForLib();
    _client = global.supabase.createClient(CONFIG.url, CONFIG.anon);
    
    try {
      if (global.SkoposTrack && global.SkoposTrack.watch) global.SkoposTrack.watch(_client);
      else (global.__skoposWatch = global.__skoposWatch || []).push(_client);
    } catch (e) {}
    return _client;
  }
  async function getSession() {
    var sb = await getClient();
    var res = await sb.auth.getSession();
    return res.data ? res.data.session : null;
  }
  async function getUser() {
    var s = await getSession();
    return s ? s.user : null;
  }
  function displayName(user) {
    if (!user) return '';
    var m = user.user_metadata || {};
    return m.full_name || m.name || (user.email ? user.email.split('@')[0] : '') || '';
  }
  async function signOut() {
    var sb = await getClient();
    await sb.auth.signOut();
  }

  
  function currentUrl() {
    return window.location.pathname + window.location.search + window.location.hash;
  }

  

  async function guard(opts) {
    opts = opts || {};
    var readyFired = false;
    function fire(user) {
      if (readyFired) return;
      readyFired = true;
      unmountGate();
      try { if (opts.onReady) opts.onReady(user); }
      catch (e) { console.error('[SkoposAuth] onReady error:', e); }
    }

    var sb;
    try {
      sb = await getClient();
    } catch (e) {
      console.error('[SkoposAuth] Supabase failed to load:', e);
      if (!opts.passive) {
        mountGate({ error: 'The sign-in service did not load.\nCheck your connection and refresh the page.' });
      }
      return;
    }

    
    sb.auth.onAuthStateChange(function (event, session) {
      if (session && session.user) fire(session.user);
    });

    var session = await getSession();
    if (session && session.user) {
      fire(session.user);
    } else if (!opts.passive) {
      if (opts.onGate) { try { opts.onGate(); } catch (e) {} }
      mountGate({ title: opts.title, subtitle: opts.subtitle, cta: opts.cta });
    }
  }

  

  function injectStyles() {
    if (document.getElementById('sk-gate-style')) return;
    var css = ''
      + '.sk-gate{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px;'
      + 'background:rgba(15,15,26,.72);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);'
      + 'font-family:"Pretendard Variable",Pretendard,-apple-system,BlinkMacSystemFont,system-ui,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;overflow-y:auto}'
      + '.sk-gate *{box-sizing:border-box}'
      + '.sk-card{width:100%;max-width:400px;background:#fff;border-radius:20px;padding:30px 28px;box-shadow:0 12px 48px rgba(0,0,0,.35);animation:skIn .3s ease}'
      + '@keyframes skIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}'
      + '.sk-logo{text-align:center;font-size:1.35rem;font-weight:900;color:#0F0F1A;letter-spacing:-.02em;margin-bottom:4px}'
      + '.sk-logo b{color:#E91E8C}'
      + '.sk-lead{text-align:center;font-size:.8rem;color:#6B7286;margin-bottom:22px;line-height:1.5}'
      + '.sk-lead strong{color:#E91E8C}'
      + '.sk-tabs{display:flex;background:#F7F8FC;border-radius:10px;padding:4px;margin-bottom:18px}'
      + '.sk-tab{flex:1;padding:9px;text-align:center;font-size:.82rem;font-weight:700;color:#6B7286;border-radius:8px;cursor:pointer;border:none;background:none;font-family:inherit;transition:all .2s}'
      + '.sk-tab.on{background:#fff;color:#0F0F1A;box-shadow:0 2px 8px rgba(0,0,0,.08)}'
      + '.sk-social{display:flex;flex-direction:column;gap:9px;margin-bottom:16px}'
      + '.sk-sbtn{display:flex;align-items:center;justify-content:center;gap:9px;padding:13px;border-radius:12px;border:none;font-size:.88rem;font-weight:700;cursor:pointer;font-family:inherit;width:100%;transition:transform .15s,box-shadow .15s}'
      + '.sk-sbtn:hover{transform:translateY(-1px);box-shadow:0 4px 12px rgba(0,0,0,.12)}'
      + '.sk-kakao{background:#FEE500;color:#191919}.sk-naver{background:#03C75A;color:#fff}'
      + '.sk-google{background:#fff;color:#1F1F1F;border:1px solid #DADCE0}'
      + '.sk-inapp{font-size:.74rem;line-height:1.6;color:#5A5A6E;background:#F7F8FC;border-radius:10px;padding:9px 11px;text-align:center}'
      + '.sk-or{display:flex;align-items:center;gap:12px;margin-bottom:16px}'
      + '.sk-or::before,.sk-or::after{content:"";flex:1;height:1px;background:rgba(0,0,0,.08)}'
      + '.sk-or span{font-size:.7rem;color:#6B7286;white-space:nowrap}'
      + '.sk-field{margin-bottom:12px}'
      + '.sk-field label{display:block;font-size:.74rem;font-weight:700;color:#3D3D5C;margin-bottom:6px}'
      + '.sk-field input{width:100%;padding:12px 14px;border:1.5px solid rgba(0,0,0,.1);border-radius:10px;font-size:.88rem;font-family:inherit;outline:none;transition:border-color .2s}'
      + '.sk-field input:focus{border-color:#E91E8C}'
      + '.sk-submit{width:100%;padding:14px;background:linear-gradient(135deg,#E91E8C,#FF6B9D);color:#fff;border:none;border-radius:50px;font-size:.92rem;font-weight:800;cursor:pointer;font-family:inherit;margin-top:4px;transition:transform .15s,box-shadow .15s}'
      + '.sk-submit:hover{transform:translateY(-1px);box-shadow:0 6px 20px rgba(233,30,140,.35)}'
      + '.sk-submit:disabled{opacity:.6;cursor:not-allowed;transform:none}'
      + '.sk-terms{display:flex;align-items:flex-start;gap:8px;margin-bottom:12px;cursor:pointer}'
      + '.sk-terms input{margin-top:2px;accent-color:#E91E8C;flex-shrink:0}'
      + '.sk-terms span{font-size:.72rem;color:#6B7286;line-height:1.5}'
      + '.sk-msg{padding:11px 13px;border-radius:10px;font-size:.78rem;margin-bottom:12px;display:none;line-height:1.5;white-space:pre-line}'
      + '.sk-msg.err{display:block;background:rgba(229,57,53,.07);border:1px solid rgba(229,57,53,.2);color:#c62828}'
      + '.sk-msg.ok{display:block;background:rgba(3,199,90,.07);border:1px solid rgba(3,199,90,.25);color:#027a35}'
      + '.sk-panel{display:none}.sk-panel.on{display:block}'
      + '.sk-icon{width:19px;height:19px;flex-shrink:0}';
    var st = document.createElement('style');
    st.id = 'sk-gate-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  function mountGate(o) {
    o = o || {};
    if (_gateEl) return;           
    injectStyles();

    var title = o.title || '';
    var subtitle = o.subtitle || 'You can take the SKOPOS test <strong>after signing in</strong>.<br>Your result is saved safely to your account.';
    var cta = o.cta || 'Sign in and start the test';
    _gateCta = cta;

    var wrap = document.createElement('div');
    wrap.className = 'sk-gate';
    wrap.innerHTML =
      '<div class="sk-card" role="dialog" aria-modal="true" aria-label="Sign in">'
      + '<div class="sk-logo">SKO<b>POS</b></div>'
      + (title ? '<div style="text-align:center;font-size:.95rem;font-weight:800;color:#0F0F1A;margin:4px 0 6px">' + escapeHtml(title) + '</div>' : '')
      + '<div class="sk-lead">' + subtitle + '</div>'
      + (o.error
          ? '<div class="sk-msg err" style="display:block">' + escapeHtml(o.error) + '</div>'
          : '')
      + '<div class="sk-tabs">'
      +   '<button type="button" class="sk-tab on" data-tab="login">Sign in</button>'
      +   '<button type="button" class="sk-tab" data-tab="signup">Sign up</button>'
      + '</div>'
      + '<div class="sk-msg" id="skMsg"></div>'
      + '<div class="sk-social">'
      +   '<button type="button" class="sk-sbtn sk-kakao" id="skKakao">'
      +     '<svg class="sk-icon" viewBox="0 0 24 24" fill="#191919"><path d="M12 3C6.477 3 2 6.477 2 10.805c0 2.756 1.633 5.187 4.116 6.64-.18.676-.655 2.454-.75 2.835-.117.468.171.463.36.337.148-.098 2.35-1.575 3.3-2.214.319.044.645.067.974.067 5.523 0 10-3.477 10-7.805S17.523 3 12 3z"/></svg>'
      +     'Continue with KakaoTalk</button>'
      +   '<button type="button" class="sk-sbtn sk-naver" id="skNaver">'
      +     '<svg class="sk-icon" viewBox="0 0 24 24" fill="white"><path d="M16.273 12.845L7.376 0H0v24h7.727V11.155L16.624 24H24V0h-7.727z"/></svg>'
      +     'Continue with Naver</button>'
      +   '<button type="button" class="sk-sbtn sk-google" id="skGoogle"><img class="sk-icon" src="/google-g.png" alt="" width="19" height="19">Continue with Google</button>'
      +   '<div class="sk-inapp" id="skGoogleInapp" hidden>Google sign-in does not open inside the KakaoTalk or Instagram apps. Tap <b>Open in another browser</b> in the top right menu, then sign in.</div>'
      + '</div>'
      + '<div class="sk-or"><span>or continue with email</span></div>'
      
      + '<div class="sk-panel on" data-panel="login">'
      +   '<div class="sk-field"><label>Email</label><input type="email" id="skLoginEmail" placeholder="Enter your email" autocomplete="email"></div>'
      +   '<div class="sk-field"><label>Password</label><input type="password" id="skLoginPw" placeholder="Enter your password" autocomplete="current-password"></div>'
      +   '<button type="button" class="sk-submit" id="skLoginBtn">' + escapeHtml(cta) + '</button>'
      + '</div>'
      
      + '<div class="sk-panel" data-panel="signup">'
      +   '<div class="sk-field"><label>Name</label><input type="text" id="skSignName" placeholder="Enter your name"></div>'
      +   '<div class="sk-field"><label>Email</label><input type="email" id="skSignEmail" placeholder="Enter your email" autocomplete="email"></div>'
      +   '<div class="sk-field"><label>Password</label><input type="password" id="skSignPw" placeholder="At least 8 characters" autocomplete="new-password"></div>'
      +   '<label class="sk-terms"><input type="checkbox" id="skTerms"><span>I agree to the Terms of Use and Privacy Policy</span></label>'
      +   '<button type="button" class="sk-submit" id="skSignBtn">Sign up</button>'
      + '</div>'
      + '</div>';

    document.body.appendChild(wrap);
    document.body.style.overflow = 'hidden';
    _gateEl = wrap;
    wireGate(wrap);
  }

  function unmountGate() {
    if (!_gateEl) return;
    _gateEl.remove();
    _gateEl = null;
    document.body.style.overflow = '';
  }

  
  function wireGate(root) {
    var msg = root.querySelector('#skMsg');
    function show(type, text) {
      msg.className = 'sk-msg ' + type;
      msg.textContent = text;
    }
    function clear() { msg.className = 'sk-msg'; msg.textContent = ''; }

    
    
    
    
    
    function ensureGateResolves() {
      setTimeout(function () {
        if (_gateEl) {
          unmountGate();
          window.location.reload();
        }
      }, 600);
    }

    
    root.querySelectorAll('.sk-tab').forEach(function (t) {
      t.addEventListener('click', function () {
        var tab = t.getAttribute('data-tab');
        root.querySelectorAll('.sk-tab').forEach(function (x) { x.classList.toggle('on', x === t); });
        root.querySelectorAll('.sk-panel').forEach(function (p) {
          p.classList.toggle('on', p.getAttribute('data-panel') === tab);
        });
        clear();
      });
    });

    
    var loginBtn = root.querySelector('#skLoginBtn');
    loginBtn.addEventListener('click', async function () {
      clear();
      var email = root.querySelector('#skLoginEmail').value.trim();
      var pw = root.querySelector('#skLoginPw').value;
      if (!email || email.indexOf('@') < 0) { show('err', 'Please enter a valid email address'); return; }
      if (!pw) { show('err', 'Enter your password'); return; }
      loginBtn.disabled = true; loginBtn.textContent = 'Signing in...';
      try {
        var sb = await getClient();
        var r = await sb.auth.signInWithPassword({ email: email, password: pw });
        if (r.error) {
          var m = r.error.message || '';
          show('err', m.indexOf('Invalid') >= 0 ? 'The email or password is not correct'
             : m.indexOf('Email not confirmed') >= 0 ? 'Please verify your email first. Check your inbox.'
             : 'Sign-in error: ' + m);
          loginBtn.disabled = false; loginBtn.textContent = _gateCta;
        } else {
          
          
          ensureGateResolves();
        }
      } catch (e) {
        show('err', 'Something went wrong while signing in. Please try again in a moment.');
        loginBtn.disabled = false; loginBtn.textContent = _gateCta;
      }
    });

    
    var signBtn = root.querySelector('#skSignBtn');
    signBtn.addEventListener('click', async function () {
      clear();
      var name = root.querySelector('#skSignName').value.trim();
      var email = root.querySelector('#skSignEmail').value.trim();
      var pw = root.querySelector('#skSignPw').value;
      var agree = root.querySelector('#skTerms').checked;
      if (!name) { show('err', 'Enter your name'); return; }
      if (!email || email.indexOf('@') < 0) { show('err', 'Please enter a valid email address'); return; }
      if (pw.length < 8) { show('err', 'The password must be at least 8 characters'); return; }
      if (!agree) { show('err', 'Please agree to the Terms of Use'); return; }
      signBtn.disabled = true; signBtn.textContent = 'Signing up...';
      try {
        var sb = await getClient();
        var r = await sb.auth.signUp({ email: email, password: pw, options: { data: { full_name: name } } });
        if (r.error) {
          show('err', 'Sign-up error: ' + r.error.message);
          signBtn.disabled = false; signBtn.textContent = 'Sign up';
        } else if (r.data && r.data.session) {
          
          show('ok', 'You are signed up! Starting the test.');
          ensureGateResolves();
        } else {
          show('ok', 'You are signed up! Verify your email, then sign in.');
          signBtn.disabled = false; signBtn.textContent = 'Sign-up complete';
        }
      } catch (e) {
        show('err', 'Something went wrong while signing up. Please try again in a moment.');
        signBtn.disabled = false; signBtn.textContent = 'Sign up';
      }
    });

    
    root.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var loginOn = root.querySelector('.sk-panel[data-panel="login"]').classList.contains('on');
      if (loginOn) loginBtn.click(); else signBtn.click();
    });

    
    root.querySelector('#skKakao').addEventListener('click', async function () {
      clear();
      try {
        var sb = await getClient();
        var r = await sb.auth.signInWithOAuth({
          provider: 'kakao',
          options: { redirectTo: window.location.origin + currentUrl() }
        });
        if (r.error) show('err', 'Kakao sign-in failed. Please try again in a moment.');
      } catch (e) { show('err', 'Kakao sign-in failed.'); }
    });

    
    root.querySelector('#skGoogle').addEventListener('click', async function () {
      clear();
      if (/KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(inapp|Line\/|DaumApps|everytimeApp|; wv\)/i.test(navigator.userAgent || '')) { root.querySelector('#skGoogleInapp').hidden = false; return; }
      try {
        var sb = await getClient();
        var r = await sb.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: window.location.origin + currentUrl(), queryParams: { prompt: 'select_account' } }
        });
        if (r.error) show('err', 'Google sign-in failed. Please try again in a moment.');
      } catch (e) { show('err', 'Google sign-in failed.'); }
    });

    
    root.querySelector('#skNaver').addEventListener('click', function () {
      clear();
      try {
        var state = Math.random().toString(36).slice(2);
        sessionStorage.setItem('naver_state', state);
        sessionStorage.setItem('naver_redirect', currentUrl());
        var params = new URLSearchParams({
          response_type: 'code',
          client_id: CONFIG.naverClientId,
          redirect_uri: window.location.origin + '/naver-callback.html',
          state: state
        });
        window.location.href = 'https://nid.naver.com/oauth2.0/authorize?' + params;
      } catch (e) { show('err', 'Naver sign-in failed.'); }
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  
  global.SkoposAuth = {
    CONFIG: CONFIG,
    getClient: getClient,
    getSession: getSession,
    getUser: getUser,
    displayName: displayName,
    signOut: signOut,
    guard: guard,
    showGate: mountGate,
    hideGate: unmountGate,
  };

})(window);
