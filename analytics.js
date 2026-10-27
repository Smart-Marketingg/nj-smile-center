/* NJ Smile Center - cookieless first-party analytics. No cookies, no fingerprinting, no IP stored. */
(function(){
  var W=window, N=navigator;
  if(W.NJSC_ANALYTICS===false) return;
  if(/^\/admin/.test(location.pathname)) return;
  if(N.doNotTrack==='1'||W.doNotTrack==='1'||N.globalPrivacyControl===true) return;
  if(!/^https?:$/.test(location.protocol)||/\.dc\.html$/.test(location.pathname)) return;
  var SS=W.sessionStorage, sid, first=false, Q=[], last=0, timer=null;
  try{ sid=SS.getItem('njsc_sid'); if(!sid){ sid=Math.random().toString(36).slice(2)+Date.now().toString(36); SS.setItem('njsc_sid',sid); first=true; } }catch(e){ sid='x'; first=true; }
  var q=new URLSearchParams(location.search), rh='';
  try{ rh=document.referrer?new URL(document.referrer).host:''; }catch(e){}
  if(rh===location.host) rh='';
  var attr={}; try{ attr=JSON.parse(SS.getItem('njsc_attr')||'{}'); }catch(e){}
  var src=q.get('utm_source')||attr.utm_source||(rh?rh.replace(/^www\./,''):(attr.referrer||'').replace(/^www\./,''))||'direct';
  var w=Math.min(screen.width||W.innerWidth,W.innerWidth||9999), device=w<768?'mobile':w<1024?'tablet':'desktop';
  var base={s:sid,p:location.pathname.replace(/\/index(\.html)?$/,'/').replace(/\.html$/,'')||'/',src:src.slice(0,80),med:(q.get('utm_medium')||attr.utm_medium||'').slice(0,60),cmp:(q.get('utm_campaign')||attr.utm_campaign||'').slice(0,80),d:device,l:(N.language||'').slice(0,10)};
  function push(t,extra){ Q.push(Object.assign({t:t,at:Date.now()},base,extra||{})); schedule(); }
  function flush(){ timer=null; if(!Q.length) return; var body=JSON.stringify({events:Q.splice(0,50)}); last=Date.now();
    try{ if(!(N.sendBeacon&&N.sendBeacon('/api/collect',new Blob([body],{type:'application/json'})))) fetch('/api/collect',{method:'POST',body:body,headers:{'Content-Type':'application/json'},keepalive:true,credentials:'omit'}); }catch(e){} }
  function schedule(){ if(timer) return; var wait=Math.max(0,15000-(Date.now()-last)); timer=setTimeout(flush,first&&Q.length===1?1500:wait); }
  push('pv',{f:first?1:0});
  document.addEventListener('click',function(e){ var a=e.target.closest&&e.target.closest('a[href]'); if(!a) return; var h=a.getAttribute('href')||'';
    if(/^tel:/.test(h)) push('call'); else if(/^mailto:/.test(h)) push('email'); else { try{ var u=new URL(a.href,location.href); if(u.host&&u.host!==location.host) push('out',{x:u.host.slice(0,80)}); }catch(x){} } },true);
  var started={}; document.addEventListener('focusin',function(e){ var f=e.target&&e.target.closest&&e.target.closest('form'); if(!f||f.closest('[role="dialog"][aria-label="Site menu"]')) return; var k=/financ/.test(location.pathname)?'financing':'contact'; if(!started[k]){ started[k]=1; push('fs',{k:k}); } });
  W.addEventListener('njsc:submit',function(e){ push('sub',{k:(e.detail&&e.detail.form)||'contact'}); flush(); });
  document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='hidden') flush(); });
  W.addEventListener('pagehide',flush);
})();
