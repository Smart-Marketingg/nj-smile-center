// Cloudflare Pages Function: /api/collect
// POST: receives batched, cookieless analytics events and forwards them immediately to Apps Script.
// GET: self-check used by the CRM Analytics tab.
const BOT=/bot|crawl|spider|slurp|preview|monitor|headless|lighthouse|pingdom|uptime|facebookexternalhit|embedly|quora|whatsapp|curl|wget|python|axios|go-http/i;
const clip=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u001f<>]/g,'').slice(0,n);
const TYPES=new Set(['pv','call','email','out','fs','sub']);

export async function onRequestPost(context){
  const {request,env}=context;
  const ua=request.headers.get('user-agent')||'';
  if(BOT.test(ua)||!env.APPS_SCRIPT_URL||!env.COLLECT_SECRET) return new Response(null,{status:204});
  let body; try{ body=await request.json(); }catch(e){ return new Response(null,{status:204}); }
  const country=clip(request.headers.get('cf-ipcountry')||'',2).toUpperCase();
  const events=(Array.isArray(body&&body.events)?body.events:[]).slice(0,50).filter(e=>e&&TYPES.has(e.t)).map(e=>({
    t:e.t,at:+e.at||Date.now(),s:clip(e.s,40),p:clip(e.p,160)||'/',src:clip(e.src,80)||'direct',med:clip(e.med,60),cmp:clip(e.cmp,80),
    d:['mobile','tablet','desktop'].includes(e.d)?e.d:'desktop',l:clip(e.l,10),f:e.f?1:0,k:e.k==='financing'?'financing':(e.k?'contact':''),x:clip(e.x,80),c:country}));
  if(events.length){
    const form=new URLSearchParams({action:'analyticsIngest',secret:env.COLLECT_SECRET,events:JSON.stringify(events)});
    context.waitUntil(fetch(env.APPS_SCRIPT_URL,{method:'POST',body:form,headers:{'Content-Type':'application/x-www-form-urlencoded'},redirect:'follow'}).catch(()=>{}));
  }
  return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
}

export async function onRequestGet({env}){
  const out={configured:!!(env.APPS_SCRIPT_URL&&env.COLLECT_SECRET),hasUrl:!!env.APPS_SCRIPT_URL,hasSecret:!!env.COLLECT_SECRET,upstream:'unknown'};
  if(out.configured){
    try{
      const r=await fetch(env.APPS_SCRIPT_URL,{method:'POST',body:new URLSearchParams({action:'analyticsPing',secret:env.COLLECT_SECRET}),headers:{'Content-Type':'application/x-www-form-urlencoded'},redirect:'follow'});
      const j=await r.json().catch(()=>null);
      out.upstream=j&&j.ok?'ok':(j&&j.code==='secret'?'secret-mismatch':'unreachable');
    }catch(e){ out.upstream='unreachable'; }
  }
  return new Response(JSON.stringify(out),{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
}
