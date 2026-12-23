(function(){
 'use strict';
 const start=document.getElementById('start'),message=document.getElementById('message'),frame=document.getElementById('betaFrame'),signout=document.getElementById('signout');
 let active=false,official=false,client=null,loading=false,wantsStart=false,expiryTimer=null,generation=0;
 
 const LANG=document.documentElement.lang==='en'?'en':'ko';
 const langOf=st=>st&&st.lang==='en'?'en':'ko';
 function goLang(l){location.replace((l==='en'?'/en':'')+location.pathname.replace(/^\/en(?=\/)/,'')+location.search);}
 const ORDER_FN='https://rgbukqphcqptnfeqipfn.supabase.co/functions/v1/interior-order';
 
 let buyLink=null;function showBuy(on){if(!buyLink){buyLink=document.createElement('a');buyLink.href='/en/interior-pay';buyLink.className='buy-link';buyLink.textContent='Buy a pass';buyLink.style.cssText='display:block;max-width:320px;margin:10px auto 0;padding:12px 16px;border-radius:50px;background:#E91E8C;color:#fff;font-weight:800;text-align:center;text-decoration:none';message.insertAdjacentElement('afterend',buyLink);}buyLink.hidden=!on;buyLink.style.display=on?'block':'none';}
 
 const viewId=(()=>{const v=new URLSearchParams(location.search).get('r')||'';return /^[0-9a-f-]{36}$/i.test(v)?v:'';})();if(viewId)wantsStart=true;
 
 const QS=new URLSearchParams(location.search);
 const guideId=(()=>{const v=QS.get('g')||'';return !viewId&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)?v:'';})();if(guideId)wantsStart=true;
 const inviteCode=(()=>{const v=(QS.get('i')||'').toLowerCase();return !viewId&&!guideId&&/^[0-9a-f]{16}$/.test(v)?v:'';})();
 let inviteOk=false,inviteBiz='',inviteDone=false,inviteRun=false;const invCard=document.getElementById('inviteCard'),invAgree=document.getElementById('invAgree');
 const canStart=()=>inviteCode?(inviteOk&&!!invAgree&&invAgree.checked):!!(active||official||viewId||guideId);
 const GATE_INVITE=()=>({title:'SDTI Interior Space Desire Test',subtitle:'This test was sent by '+(inviteBiz||'the business')+'.<br>Sign in to start right away. The result is saved to the account you sign in with.',cta:'Sign in and start'});
 const GATE_GUIDE={title:'Business view',subtitle:'Sign in with your business account to see the consultation guide your customer shared.',cta:'Sign in'};
 
 function frameCss(css){try{const d=frame.contentDocument;if(!d)return;const s=d.createElement('style');s.textContent=css;(d.head||d.documentElement).appendChild(s);}catch(_){}}
 async function loadInvite(){try{const {data,error}=await client.rpc('invite_info',{p_code:inviteCode});if(error)throw error;
   if(!data||data.ok!==true){inviteOk=false;message.textContent='This invitation link can\'t be used. Please ask the business that sent it for a new one.';start.disabled=true;return;}
   if(data.test_type==='premium'){location.replace('/en/skopos_premium_quiz?i='+inviteCode);return;}
  inviteBiz=String(data.business_name||'');document.querySelectorAll('.inv-biz').forEach(el=>{el.textContent=inviteBiz;});
   if(data.taken_by_other&&data.status!=='invited'){const {data:s}=await client.auth.getSession();if(s&&s.session){inviteOk=false;message.textContent='This invitation link has already been used by another account. Sign in with the account that first started it, or ask the business for a new link.';start.disabled=true;return;}}
   if(data.status==='completed'&&!data.taken_by_other){inviteOk=false;inviteDone=true;message.textContent='You have already finished this invited test. You can open the result again on My Page.';start.disabled=true;return;}
   inviteOk=true;if(invCard)invCard.hidden=false;start.textContent=data.status==='testing'&&!data.taken_by_other?'Continue the test':'Agree and start the test';message.textContent='Read the notice below and agree to start the test.';start.disabled=!canStart();
  }catch(_){inviteOk=false;message.textContent='We couldn\'t check the invitation. Please refresh in a moment.';start.disabled=true;}}
 if(invAgree)invAgree.addEventListener('change',()=>{start.disabled=!canStart();});
 
 const UA=navigator.userAgent||'',INAPP=/KAKAOTALK|Instagram|FBAN|FBAV|FB_IAB|NAVER\(inapp|DaumApps|Line\/|BAND\/|Barcelona/i.test(UA);
 const byId=id=>document.getElementById(id);let savedId='',sheetPrint=null;const sheet=byId('inappSheet');
 const HELP_OPEN="If it does not open, choose 'Open in another browser' from the menu on screen (⋯ or the share button), or copy the link and paste it into your browser's address bar.";
 function externalUrl(u){if(/KAKAOTALK/i.test(UA))return 'kakaotalk://web/openExternal?url='+encodeURIComponent(u);if(/Android/i.test(UA))return 'intent://'+u.replace(/^https?:\/\//,'')+'#Intent;scheme=https;package=com.android.chrome;end';if(/iPhone|iPad|iPod/i.test(UA))return 'x-safari-'+u;return '';}
 function openExternal(u,help){const x=externalUrl(u);if(x){try{window.location.href=x;}catch(_){}}setTimeout(()=>{help.textContent=HELP_OPEN;help.hidden=false;},x?1500:0);}
 async function copyText(t){try{await navigator.clipboard.writeText(t);return true;}catch(_){try{const a=document.createElement('textarea');a.value=t;a.setAttribute('readonly','');a.style.cssText='position:fixed;top:0;left:0;opacity:0';document.body.appendChild(a);a.select();a.setSelectionRange(0,t.length);const ok=document.execCommand('copy');a.remove();return ok;}catch(e){return false;}}}
 async function copyLink(u,help){const ok=await copyText(u);help.textContent=ok?'Link copied. Paste it into the address bar of Chrome or Safari.':'Could not copy. Press and hold the address in the address bar to copy it.';help.hidden=false;}
 const pageUrl=()=>location.origin+location.pathname+location.search,resultUrl=id=>location.origin+'/en/interior-beta?r='+id;
 function hideSheet(){if(sheet)sheet.hidden=true;sheetPrint=null;}
 
 function showSheet(orig){if(!sheet){if(orig)orig();return;}sheetPrint=orig;const id=savedId||viewId;byId('sheetText').textContent=id?'This screen is open inside an app, so saving the PDF may not work. Your result is saved to your account, so if you sign in with the same account in your default browser, you can open this report again and save it there.':'This screen is open inside an app, so saving the PDF may not work. Try saving here first, and if it doesn\'t work, open it again in your default browser.';byId('sheetOpen').hidden=byId('sheetCopy').hidden=!id;byId('sheetTry').hidden=!orig;byId('sheetHelp').hidden=true;sheet.hidden=false;(id?byId('sheetOpen'):orig?byId('sheetTry'):byId('sheetClose')).focus();}
 function guardPrint(){if(!INAPP)return;try{const w=frame.contentWindow;if(!w||w.__sdtiPrintGuard)return;const orig=typeof w.print==='function'?w.print.bind(w):null;w.__sdtiPrintGuard=true;w.print=function(){showSheet(orig);};}catch(_){}}
 frame.addEventListener('load',guardPrint);
 if(sheet){byId('sheetOpen').addEventListener('click',()=>openExternal(resultUrl(savedId||viewId),byId('sheetHelp')));byId('sheetCopy').addEventListener('click',()=>copyLink(resultUrl(savedId||viewId),byId('sheetHelp')));byId('sheetTry').addEventListener('click',()=>{const p=sheetPrint;hideSheet();if(p)setTimeout(p,60);});byId('sheetClose').addEventListener('click',hideSheet);sheet.addEventListener('click',e=>{if(e.target===sheet)hideSheet();});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!sheet.hidden)hideSheet();});}
 if(INAPP&&byId('inappNotice')){byId('inappNotice').hidden=false;byId('inappOpen').addEventListener('click',()=>openExternal(pageUrl(),byId('inappHelp')));byId('inappCopy').addEventListener('click',()=>copyLink(pageUrl(),byId('inappHelp')));}
 function hideLoad(){document.documentElement.classList.remove('guide-loading');}
 
 function slowLoad(){const box=byId('guideLoading');if(!box||!document.documentElement.classList.contains('guide-loading')||byId('glSlow'))return;const b=box.querySelector('b'),lp=box.querySelector('p');if(b)b.textContent='Loading your saved result';if(lp)lp.textContent='The connection is slow, so this is taking a little longer. Keep waiting or try again.';const w=document.createElement('div');w.id='glSlow';w.style.cssText='display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:6px';const r=document.createElement('button');r.type='button';r.textContent='Try again';r.style.cssText='min-height:44px;padding:0 22px;border:0;border-radius:50px;background:#E91E8C;color:#fff;font:inherit;font-weight:800;cursor:pointer';r.addEventListener('click',()=>location.reload());const m=document.createElement('a');m.href='/en/mypage';m.textContent='Go to My Page';m.style.cssText='display:inline-flex;align-items:center;min-height:44px;padding:0 22px;border:1px solid #D5D9E4;border-radius:50px;background:#fff;color:#0F0F1A;font-weight:700;text-decoration:none';w.append(r,m);box.append(w);}
 
 setTimeout(viewId?slowLoad:hideLoad,15000);
 
 if(viewId){const lp=document.querySelector('#guideLoading p');if(lp)lp.textContent='Preparing your saved report. Please wait a moment.';}
 function waitReport(epoch){let n=0;(function go(){if(epoch!==generation)return;try{const r=frame.contentDocument.getElementById('report');if(r&&!r.hidden){setTimeout(hideLoad,300);return;}}catch(_){}if(n===60)slowLoad();if(n++<480)setTimeout(go,250);})();}
 function clear(text){hideLoad();generation++;hideSheet();savedId='';frame.hidden=true;frame.removeAttribute('srcdoc');document.body.classList.remove('frame-open');start.hidden=false;start.disabled=!canStart();message.textContent=text;clearTimeout(expiryTimer);showBuy(false);}
 async function status(){try{const res=await fetch('/en/api/interior-beta',{cache:'no-store'});if(!res.ok)throw Error();const data=await res.json();active=data.active===true;official=data.official===true;if(inviteCode){start.disabled=true;start.textContent='Agree and start the test';message.textContent='Checking the invitation.';return;}start.disabled=!canStart();message.textContent=guideId?'Sign in with your business account to load the consultation guide.':viewId?'Sign in to load your saved result.':active?'Sign up or sign in to take part for free.':official?'You can start the test with a pass. The result is saved to your account.':'The November free beta is not running now.';if(guideId)start.textContent='View the consultation guide';else if(viewId)start.textContent='View saved result';else if(official)start.textContent='Start the test with a pass';}catch{active=false;if(inviteCode||guideId)return;message.textContent='We couldn\'t check the service status. Please refresh in a moment.';}}
 async function open(){if(!canStart()||loading||!client)return;loading=true;start.disabled=true;const epoch=generation;
  try{const {data,error}=await client.auth.getSession();if(error)throw Error();if(!data.session){hideLoad();wantsStart=true;SkoposAuth.showGate(inviteCode?GATE_INVITE():guideId?GATE_GUIDE:official?{title:'SDTI Interior Space Desire Test',subtitle:'Sign in to start the test with a pass.<br>The result is saved to the account you sign in with.',cta:'Sign in and start'}:{title:'Interior Space Desire Test free beta',subtitle:'Sign up or sign in to take part.<br>The result is saved to the account you sign in with (beta).',cta:'Sign in and start the free beta'});return;}
   
   if(inviteCode){const {data:ia,error:ie}=await client.rpc('invite_accept',{p_code:inviteCode});if(epoch!==generation)return;if(ie)throw ie;
    if(!ia||ia.ok!==true){const why=ia&&ia.reason;inviteOk=false;if(invCard)invCard.hidden=true;clear(why==='taken'?'This invitation link has already been used by another account. Sign in with the account that first started it, or ask the business for a new link.':why==='completed'?'You have already finished this invited test. You can open the result again on My Page.':'This invitation link can\'t be used. Please ask the business that sent it for a new one.');return;}}
   if(official&&!viewId&&!guideId&&!inviteCode){
    const st=await fetch(ORDER_FN,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action:'status'})}).then(r=>r.json()).catch(()=>null);if(epoch!==generation)return;
    const c=st&&st.credits;
    if(c&&!c.open_session&&c.remaining<=0){clear('You have no passes left. Buy a pass and you can start the test right away.');showBuy(true);return;}
    if(c&&!c.open_session&&!confirm('Use 1 pass to start the test? (Passes left: '+c.remaining+')\nFor 24 hours after you start, coming back does not use another pass.')){clear('The test was not started. Press the button again when you are ready.');return;}
   }
   const res=await fetch('/en/api/interior-beta',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token,apikey:SkoposAuth.CONFIG.anon,'Content-Type':'application/json'},body:JSON.stringify(inviteCode?{mode:'invite',code:inviteCode}:guideId?{mode:'guide',c:guideId}:viewId?{mode:'view',r:viewId}:{mode:'test'}),cache:'no-store'});const result=await res.json().catch(()=>({}));if(epoch!==generation)return;
   if(inviteCode&&res.status===402){clear('The test can\'t start right now because '+(inviteBiz||'the business')+' has no passes left. Please let them know. You do not need to pay anything.');return;}
   if(inviteCode&&res.status===403){inviteOk=false;if(invCard)invCard.hidden=true;clear(result.error==='invite_completed'?'You have already finished this invited test. You can open the result again on My Page.':'The test can\'t be started with this invitation link. Please ask the business that sent it for a new one.');return;}
   if(guideId&&(res.status===403||res.status===404)){const g=result.error||'';clear(g==='guide_not_completed'?'The customer has not finished the test yet.':g==='guide_not_purchased'?'The consultation guide is available after purchase. Please purchase it from the customer list on the business screen.':g==='guide_not_shared'?'The customer stopped sharing the result, so the period for viewing the consultation guide has ended.':g==='guide_result_deleted'?'The customer deleted the result, so the consultation guide can\'t be viewed.':'This account can\'t view this consultation guide. Check that you are signed in with your business account.');start.disabled=true;return;}
   if(res.status===410){active=false;clear(viewId?'The pre-release beta has ended, so this result can\'t be opened. Please choose your saved result again on My Page.':'The pre-release beta has ended. See our KakaoTalk channel for information about the official release.');return;}
   if(res.status===402){clear('You have no passes left. Buy a pass and you can start the test right away.');showBuy(true);return;}
   if(res.status===404){clear('We couldn\'t find a saved result in this account. Please choose it again on My Page.');return;}
   if(res.status===401){clear('You need to sign up or sign in. Please sign in again.');SkoposAuth.showGate(inviteCode?GATE_INVITE():guideId?GATE_GUIDE:official?{title:'SDTI Interior Space Desire Test',subtitle:'Sign in to start the test with a pass.<br>The result is saved to the account you sign in with.',cta:'Sign in and start'}:{title:'Interior Space Desire Test free beta',subtitle:'Sign up or sign in to take part.<br>The result is saved to the account you sign in with (beta).',cta:'Sign in and start the free beta'});return;}
   if(!res.ok||typeof result.html!=='string')throw Error();
   
   if(guideId&&result.state&&langOf(result.state)!==LANG){goLang(langOf(result.state));return;}
   if(guideId)frame.addEventListener('load',()=>{if(epoch!==generation)return;frameCss('.report-tabs,#printCustomer,#customerView,#back{display:none!important}');try{frame.contentWindow.postMessage({type:'sdti-interior-restore',ok:true,id:result.id,date:result.date,state:result.state,readonly:true},'*');}catch(_){}let n=0;(function go(){if(epoch!==generation)return;try{const b=frame.contentDocument.getElementById('viewConsultant'),v=frame.contentDocument.getElementById('consultantView');if(b&&v&&!frame.contentDocument.getElementById('report').hidden){b.click();if(!v.classList.contains('view-hidden')){setTimeout(hideLoad,400);return;}}}catch(_){}if(n++<60)setTimeout(go,250);else hideLoad();})();},{once:true});else if(viewId)frame.addEventListener('load',()=>{restoreSaved(epoch);waitReport(epoch);},{once:true});else{if(inviteCode){inviteRun=true;if(invCard)invCard.hidden=true;frame.addEventListener('load',()=>{if(epoch===generation)frameCss('.report-tabs,#print,#consultantView{display:none!important}');},{once:true});}draftUser=data.session.user.id;frame.addEventListener('load',()=>offerDraft(epoch),{once:true});}frame.srcdoc=result.html;frame.hidden=false;document.body.classList.add('frame-open');start.hidden=true;signout.hidden=false;message.textContent=guideId?'Viewing the consultation guide your customer shared.':inviteCode?'Test in progress · the result is saved to your account and shared with '+(inviteBiz||'the business')+'.':viewId?'Viewing your saved result.':result.official?'Test in progress · the result is saved to your account. (Passes left: '+(result.remaining??0)+')':'Taking part in the November free beta · the result is saved to your account.';wantsStart=false;
   const remaining=result.endsAt-result.serverNow;if(!viewId&&!guideId&&!inviteCode&&!result.official)expiryTimer=setTimeout(()=>{active=false;if(frame.hidden)clear('The November free beta has ended.');else message.textContent='The beta period has ended, but you can finish the test in progress and save the result.';},Math.max(0,Math.min(remaining,2147483647)));
  }catch{clear('We couldn\'t load the test. Please try again in a moment.');}finally{loading=false;start.disabled=!canStart();}
 }
 start.addEventListener('click',()=>{wantsStart=true;open();});signout.addEventListener('click',async()=>{clearDraft();clear('Signing out.');await client.auth.signOut();signout.hidden=true;clear('You have signed out. Sign in again to take part.');});
 (async()=>{await status();if(!active&&!official&&!viewId&&!guideId&&!inviteCode)return;try{client=await SkoposAuth.getClient();if(inviteCode)await loadInvite();client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||!session){wantsStart=false;signout.hidden=true;clear(inviteCode?'Sign in to start the test you were invited to.':guideId?'Sign in with your business account to load the consultation guide.':viewId?'Sign in to load your saved result.':official?'Sign in to start the test with a pass.':'Sign up or sign in to take part for free.');if(inviteCode&&inviteOk&&invCard)invCard.hidden=false;}else{signout.hidden=false;if(wantsStart)setTimeout(open,0);}});await SkoposAuth.guard({passive:true,onReady(){signout.hidden=false;if(inviteCode){if(wantsStart)setTimeout(open,0);return;}start.textContent=guideId?'View the consultation guide':viewId?'View saved result':official?'Start the test with a pass':'Start the free beta';if(wantsStart)setTimeout(open,0);}});
  setInterval(async()=>{if(frame.hidden)return;try{const {data,error}=await client.auth.getUser();const expired=error?[400,401,403].includes(error.status):!data.user;if(expired){clear('Your sign-in has expired. Sign in again to continue the test where you left off.');}else if(error){message.textContent='The connection is unstable for a moment. You can keep going with the test.';}}catch{message.textContent='The connection is unstable for a moment. You can keep going with the test.';}},60000);}catch{active=false;start.disabled=true;message.textContent='We couldn\'t load the sign-in service. Please refresh.';}})();
 
 window.addEventListener('message',async function(e){
  if(e.source!==frame.contentWindow||!e.data||e.data.type!=='sdti-interior-timing'||!Array.isArray(e.data.items))return;
  try{
   if(!client)return;
   const lim=Number(e.data.limit)||0;
   const rows=e.data.items.slice(0,64).filter(x=>/^q\d{2}$/.test(x.q)&&['answered','partial','timeout'].includes(x.st)).map(x=>({event:'interior_q_'+x.st,result_type:x.q,value:Math.max(0,Math.min(600000,Math.round(Number(x.ms)||0))),page:'/en/interior-beta',utm_content:'limit_'+(Number(x.lim)||lim)}));
   if(rows.length)await client.from('funnel_events').insert(rows);
  }catch(_){}
 });
 
 const TYPE_NAMES={sanctuary_deep:'Quiet Restorer',sanctuary_zen:'Quiet Restorer',nature_forest:'Green Recharger',nature_earth:'Handmade Heart',luxe_royal:'Refined Eye',luxe_gallery:'Gallery Curator',artistic_wild:'Bold Self-Expresser',artistic_indie:'Vintage Storyteller',minimal_pure:'Tidy Organizer',minimal_grid:'Tidy Organizer',cozy_hearth:'Cozy Restorer',cozy_family:'Gathering Host'};
 
 window.addEventListener('message',async function(e){
  if(e.source!==frame.contentWindow||!e.data||e.data.type!=='sdti-premium-request')return;
  const reply=m=>{try{frame.contentWindow.postMessage(Object.assign({type:'sdti-premium-result'},m),window.location.origin);}catch(_){}};
  try{
   if(!client)throw Error();
   const {data:s}=await client.auth.getSession();
   if(!s||!s.session){reply({ok:false,message:'You need to sign in. Please sign in again.'});return;}
   const {data,error}=await client.from('premium_results').select('result_type,scores,created_at').eq('user_id',s.session.user.id).order('created_at',{ascending:false}).limit(1);
   if(error)throw error;
   if(!data||!data.length){reply({ok:false,message:'There is no Full Test result saved in this account. Look at your report and choose your top desires yourself.'});return;}
   const r=data[0],sc=r.scores||{};
   const top=Object.keys(sc).filter(k=>typeof sc[k]==='number').sort((a,b)=>sc[b]-sc[a]).slice(0,3);
   const d=new Date(r.created_at),date=d.getFullYear()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0');
   reply({ok:true,data:{type:r.result_type,typeName:TYPE_NAMES[r.result_type]||'Full Test type',date,top}});
  }catch(_){reply({ok:false,message:'We couldn\'t load the result. Try again in a moment or choose them yourself.'});}
 });
 
 let draftUser='';const DKEY='skopos_interior_draft_v1',DTTL=7*24*3600*1000;
 function readDraft(){try{const d=JSON.parse(localStorage.getItem(DKEY)||'null');if(!d||d.uid!==draftUser||Date.now()-d.ts>DTTL||!d.state||(d.lang||'ko')!==LANG)return null;return d;}catch(_){return null;}}
 function clearDraft(){try{localStorage.removeItem(DKEY);}catch(_){}}
 function offerDraft(epoch){if(epoch!==generation)return;const d=readDraft();if(!d)return;setTimeout(()=>{try{frame.contentWindow.postMessage({type:'sdti-interior-draft-offer',state:d.state,ts:d.ts},'*');}catch(_){}},600);}
 window.addEventListener('message',function(e){
  if(e.source!==frame.contentWindow||!e.data)return;
  if(e.data.type==='sdti-interior-draft'&&draftUser&&e.data.state&&typeof e.data.state==='object'){try{const raw=JSON.stringify({uid:draftUser,ts:Date.now(),state:e.data.state,lang:LANG});if(raw.length<300000)localStorage.setItem(DKEY,raw);}catch(_){}}
  if(e.data.type==='sdti-interior-draft-clear'||e.data.type==='sdti-interior-exit')clearDraft();
 });
 
 window.addEventListener('message',async function(e){
  if(e.source!==frame.contentWindow||!e.data||e.data.type!=='sdti-interior-save')return;
  const reply=m=>{try{frame.contentWindow.postMessage(Object.assign({type:'sdti-interior-saved'},m),'*');}catch(_){}};
  try{
   if(!client)throw Error();if(guideId){reply({ok:false,message:'A result shared by a customer is view only.'});return;}if(!active&&!official&&!inviteRun){reply({ok:false,message:'The pre-release beta has ended, so new results can\'t be saved. Please save it as a PDF.'});return;}const {data:s}=await client.auth.getSession();if(!s||!s.session){reply({ok:false,message:'Your sign-in expired, so the result wasn\'t saved. Please save it as a PDF.'});return;}
   const d=e.data,row={scores:d.scores&&typeof d.scores==='object'?d.scores:{},top:Array.isArray(d.top)?d.top.slice(0,3).map(String):[],form_state:d.state&&typeof d.state==='object'?d.state:{},version:'beta',updated_at:new Date().toISOString()};
   let res;
   if(d.id&&/^[0-9a-f-]{36}$/i.test(d.id))res=await client.from('interior_results').update(row).eq('id',d.id).eq('user_id',s.session.user.id).select('id,created_at').single();
   else res=await client.from('interior_results').insert(Object.assign({user_id:s.session.user.id},row,inviteRun&&inviteCode?{invite_code:inviteCode}:{})).select('id,created_at').single();
   if(res.error){const m=String(res.error.message||'');
    if(/invite_not_active/.test(m)){reply({ok:false,message:'We couldn\'t check the invitation, so the result wasn\'t saved. Save this result as a PDF, then open the invitation link from the business again.'});return;}
    if(/interior_no_session/.test(m)){reply({ok:false,message:'Saving a new test needs one more pass. Save this result as a PDF, then open the page again to start.'});return;}
    if(/interior_edit_window_closed/.test(m)){reply({ok:false,message:'More than 24 hours have passed since saving, so it can\'t be edited. Please save it as a PDF.'});return;}
    if(/interior_beta_readonly/.test(m)){reply({ok:false,message:'Pre-release beta results can\'t be edited. Please save it as a PDF.'});return;}
    throw res.error;}
   clearDraft();savedId=res.data.id;reply({ok:true,id:res.data.id,date:res.data.created_at});if(inviteRun)message.textContent='The result is saved to your account, and '+(inviteBiz||'the business')+' can now see the consultation guide.';
  }catch(_){reply({ok:false,message:'We couldn\'t save the result. Please save it as a PDF.'});}
 });
 async function restoreSaved(epoch){
  const send=m=>{try{frame.contentWindow.postMessage(Object.assign({type:'sdti-interior-restore'},m),'*');}catch(_){}};
  try{
   const {data:s}=await client.auth.getSession();if(epoch!==generation)return;
   const {data,error}=await client.from('interior_results').select('id,created_at,form_state,version').eq('id',viewId).eq('user_id',s.session.user.id).maybeSingle();
   if(error||!data){if(!active&&!official){clear('We couldn\'t find the saved result. Please choose it again on My Page.');return;}send({ok:false,message:'We couldn\'t find the saved result. Please choose it again on My Page.'});return;}
   if(langOf(data.form_state)!==LANG){goLang(langOf(data.form_state));return;}   
   try{const {data:sh}=await client.rpc('my_shares');if(epoch===generation&&sh&&sh.ok&&(sh.shares||[]).some(x=>x.result_id===data.id))frameCss('.report-tabs,#print,#consultantView{display:none!important}');}catch(_){}
   const editable=active||(official&&data.version==='official'&&Date.now()-Date.parse(data.created_at)<24*3600*1000);send({ok:true,id:data.id,date:data.created_at,state:data.form_state,readonly:!editable});
  }catch(_){if(!active&&!official){clear('We couldn\'t load the saved result. Please try again in a moment.');return;}send({ok:false,message:'We couldn\'t load the saved result.'});}
 }
 window.addEventListener('message',function(e){if(e.source!==frame.contentWindow)return;if(e.data&&e.data.type==='sdti-interior-exit'){clear(guideId?'The consultation guide has been closed.':'You have left the test. You can start again.');signout.hidden=false;if(inviteCode&&inviteOk&&invCard)invCard.hidden=false;}});
})();


