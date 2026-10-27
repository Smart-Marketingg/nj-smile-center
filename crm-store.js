/* NJ Smile Center - shared form + CRM client store (no build step) */
(function(){
  var W=window, SS=W.sessionStorage, LS=W.localStorage;
  function ep(){ return (W.NJSC_FORM_ENDPOINT||'').trim(); }
  function jget(s,k){ try{ return JSON.parse(s.getItem(k)||'null'); }catch(e){ return null; } }
  function jset(s,k,v){ try{ s.setItem(k,JSON.stringify(v)); }catch(e){} }
  /* attribution, captured once per visit */
  var A=jget(SS,'njsc_attr');
  if(!A){ var q=new URLSearchParams(location.search), rh='';
    try{ rh=document.referrer?new URL(document.referrer).host:''; }catch(e){}
    if(rh===location.host) rh='';
    A={landing:location.pathname,referrer:rh,utm_source:q.get('utm_source')||'',utm_medium:q.get('utm_medium')||'',utm_campaign:q.get('utm_campaign')||''};
    jset(SS,'njsc_attr',A); }
  function enc(o){ return Object.keys(o).map(function(k){ var v=o[k]; if(v!=null&&typeof v==='object') v=JSON.stringify(v); return encodeURIComponent(k)+'='+encodeURIComponent(v==null?'':String(v)); }).join('&'); }
  function rid(p){ return (p||'r')+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,8); }
  function now(){ return new Date().toISOString(); }

  /* public form submit */
  function submit(form,fields){
    var body=Object.assign({},fields,A,{form:form,id:rid('r'),page:location.pathname});
    try{ W.dispatchEvent(new CustomEvent('njsc:submit',{detail:{form:form}})); }catch(e){}
    if(!ep()){ var l=jget(LS,'njsc_local_submissions')||[]; l.unshift(Object.assign({createdAt:now()},body)); jset(LS,'njsc_local_submissions',l.slice(0,50)); console.info('[NJSC] No form endpoint set; stored locally for testing.',body); return Promise.resolve({ok:true,local:true}); }
    return fetch(ep(),{method:'POST',mode:'no-cors',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:enc(body),credentials:'omit',referrerPolicy:'no-referrer',keepalive:true}).then(function(){ return {ok:true}; });
  }

  /* ---------- admin ---------- */
  var TK='njsc_crm_token', demo=false, D=null;
  function token(){ return SS.getItem(TK)||LS.getItem(TK)||''; }
  function setToken(t,remember){ SS.removeItem(TK); LS.removeItem(TK); if(t)(remember?LS:SS).setItem(TK,t); }
  function call(action,data){
    if(demo){ if(!D.posts) D.posts=seedPosts(); var nd={}; Object.keys(data||{}).forEach(function(k){ var v=data[k]; nd[k]=(v!=null&&typeof v==='object')?JSON.stringify(v):v; }); return Promise.resolve().then(function(){ return demoCall(action,nd); }); }
    if(!ep()) return Promise.reject(new Error('The CRM is not connected yet. Add the Apps Script URL to config.js.'));
    var body=Object.assign({action:action,token:token(),origin:location.origin},data||{});
    return fetch(ep(),{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:enc(body),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'})
      .then(function(r){ return r.json(); })
      .then(function(j){ if(!j||j.ok===false){ var e=new Error((j&&j.error)||'Request failed'); e.code=j&&j.code; throw e; } return j; });
  }

  /* ---------- demo engine ---------- */
  var STAT=['New','Contacted','Scheduled','Won','Closed'];
  function seed(){
    var t=Date.now(), d=function(h){ return new Date(t-h*3600e3).toISOString(); };
    var me='joey@smartmarketingg.com';
    var R=[
      {id:'r_demo1',createdAt:d(3),form:'contact',status:'New',assignee:'',tags:['veneers'],name:'Olivia Martinez',email:'olivia.martinez@example.com',phone:'732-555-0142',interest:'Porcelain Veneers',contact:'Phone',message:'Interested in veneers for my front teeth before my wedding in the spring. What does a consultation involve?',page:'/cosmetic-dentistry',landing:'/cosmetic-dentistry',referrer:'www.google.com',utm_source:'',utm_medium:'',utm_campaign:''},
      {id:'r_demo2',createdAt:d(30),form:'contact',status:'New',assignee:'',tags:[],name:'James Patel',email:'jpatel@example.com',phone:'848-555-0199',interest:'Invisalign',contact:'Email',message:'Do you offer free Invisalign consultations?',page:'/invisalign',landing:'/invisalign',referrer:'',utm_source:'facebook',utm_medium:'paid_social',utm_campaign:'invisalign_fall'},
      {id:'r_demo3',createdAt:d(52),form:'financing',status:'Contacted',assignee:me,tags:['cherry'],name:'Rachel Kim',email:'rachel.kim@example.com',phone:'732-555-0177',interest:'Cherry Financing',contact:'Phone',message:'Planning a smile makeover and want to understand monthly payment options.',page:'/financing',landing:'/',referrer:'www.google.com',utm_source:'google',utm_medium:'cpc',utm_campaign:'brand',firstContactedAt:d(40)},
      {id:'r_demo4',createdAt:d(96),form:'contact',status:'Scheduled',assignee:me,tags:['new patient'],name:'Michael Russo',email:'mrusso@example.com',phone:'732-555-0110',interest:'General Dentistry',contact:'No Preference',message:'New to Colts Neck, looking for a family dentist. Do you accept Delta Dental?',page:'/contact',landing:'/contact',referrer:'www.yelp.com',utm_source:'',utm_medium:'',utm_campaign:'',firstContactedAt:d(90)},
      {id:'r_demo5',createdAt:d(220),form:'contact',status:'Won',assignee:'info@smartmarketingg.com',tags:['whitening'],name:'Sophia Nguyen',email:'sophia.n@example.com',phone:'908-555-0123',interest:'Teeth Whitening',contact:'Email',message:'Would like ZOOM! whitening before an event next month.',page:'/whitening',landing:'/whitening',referrer:'www.instagram.com',utm_source:'instagram',utm_medium:'social',utm_campaign:'',firstContactedAt:d(210)},
      {id:'r_demo6',createdAt:d(400),form:'financing',status:'Closed',assignee:me,tags:[],name:'Daniel Brooks',email:'dbrooks@example.com',phone:'732-555-0164',interest:'CareCredit',contact:'Phone',message:'Question about CareCredit for implants.',page:'/financing',landing:'/financing',referrer:'',utm_source:'',utm_medium:'',utm_campaign:'',firstContactedAt:d(380)},
      {id:'r_demo7',createdAt:d(8),form:'contact',status:'New',assignee:'',tags:[],name:'Olivia Martinez',email:'olivia.martinez@example.com',phone:'732-555-0142',interest:'Smile Makeover',contact:'Phone',message:'Following up on my earlier message.',page:'/',landing:'/',referrer:'',utm_source:'',utm_medium:'',utm_campaign:'',duplicateOf:'r_demo1'}
    ];
    R.forEach(function(r){ r.notes=r.notes||[]; r.statusAt=r.statusAt||r.createdAt; });
    R[3].notes=[{at:d(89),by:me,text:'Booked new patient exam for Thursday 10:00.'}];
    var Act=[]; R.forEach(function(r){ Act.push({id:rid('a'),recordId:r.id,at:r.createdAt,by:'website',type:'created',text:'Submitted the '+(r.form==='financing'?'financing inquiry':'contact form')}); if(r.status!=='New') Act.push({id:rid('a'),recordId:r.id,at:r.firstContactedAt||r.createdAt,by:me,type:'stage',text:'Stage changed to '+r.status}); });
    return {records:R,activity:Act,
      tasks:[{id:'t_demo1',title:'Call Olivia about veneer consultation',due:new Date(t-86400e3).toISOString().slice(0,10),assignee:me,recordId:'r_demo1',done:false,createdAt:d(2)},{id:'t_demo2',title:'Send Rachel the Cherry application link',due:new Date(t).toISOString().slice(0,10),assignee:me,recordId:'r_demo3',done:false,createdAt:d(40)},{id:'t_demo3',title:'Confirm insurance for Michael',due:new Date(t+2*86400e3).toISOString().slice(0,10),assignee:'info@smartmarketingg.com',recordId:'r_demo4',done:false,createdAt:d(80)}],
      templates:[{id:'tp1',name:'First reply',subject:'Thank you for contacting {business}',body:'Hi {first_name},\n\nThank you for reaching out to {business}. We would love to help. What day and time work best for a quick call?\n\nWarm regards,\nThe {business} team\n732-677-2777'},{id:'tp2',name:'Financing options',subject:'Your financing options at {business}',body:'Hi {first_name},\n\nThank you for your interest in financing. We work with Cherry and CareCredit, and we are happy to walk you through both.\n\nWarm regards,\nThe {business} team'}],
      settings:defaults(),
      team:[{email:me,name:'Joey',role:'Owner',active:true},{email:'info@smartmarketingg.com',name:'Smart Marketing',role:'Owner',active:true}],
      quarantine:[{id:'q_demo1',createdAt:d(12),form:'contact',reason:'3+ links in message',payload:{name:'SEO Services',email:'promo@example.net',message:'Rank #1 on Google http://a.example http://b.example http://c.example'}}],
      posts:seedPosts(), revs:[],
      me:{email:me,name:'Joey',role:'Owner'}};
  }
  function defaults(){ return {stages:{contact:['New inquiry','Contacted','Appointment booked','Patient','Closed'],financing:['New inquiry','Contacted','Options reviewed','Financing approved','Closed']},recipients:{contact:'joey@smartmarketingg.com',financing:'joey@smartmarketingg.com'},digest:{on:true,hour:8},banned:'casino, crypto, seo services, backlinks, viagra'}; }
  function clone(o){ return JSON.parse(JSON.stringify(o)); }
  function act(rid_,type,text){ var a={id:rid('a'),recordId:rid_,at:now(),by:D.me.email,type:type,text:text}; D.activity.push(a); return a; }
  function applyPatch(r,p){ var out=[];
    if(p.status&&p.status!==r.status){ if(r.status==='New'&&!r.firstContactedAt) r.firstContactedAt=now(); r.status=p.status; r.statusAt=now(); out.push(act(r.id,'stage','Stage changed to '+p.status)); }
    if(p.assignee!=null&&p.assignee!==r.assignee){ r.assignee=p.assignee; out.push(act(r.id,'assign',p.assignee?'Assigned to '+p.assignee:'Unassigned')); }
    if(p.tags) r.tags=p.tags;
    if(p.addTag&&r.tags.indexOf(p.addTag)<0) r.tags.push(p.addTag);
    if(p.note){ r.notes.push({at:now(),by:D.me.email,text:p.note}); out.push(act(r.id,'note','Added a note')); }
    if(p.emailed){ out.push(act(r.id,'email','Email sent: '+p.emailed)); if(r.status==='New'){ r.status='Contacted'; r.statusAt=now(); r.firstContactedAt=r.firstContactedAt||now(); out.push(act(r.id,'stage','Stage changed to Contacted')); } }
    return out; }
  function demoCall(a,p){
    function rec(id){ var r=D.records.filter(function(x){return x.id===id;})[0]; if(!r) throw new Error('Record not found'); return r; }
    switch(a){
      case 'me': return {ok:true,me:D.me};
      case 'list': return {ok:true,records:clone(D.records),activity:clone(D.activity),tasks:clone(D.tasks),me:D.me,serverTime:now()};
      case 'update': { var r=rec(p.id); var ac=applyPatch(r,JSON.parse(p.patch||'{}')); return {ok:true,record:clone(r),activity:ac}; }
      case 'bulk': { var ids=JSON.parse(p.ids||'[]'), pt=JSON.parse(p.patch||'{}'), recs=[], acs=[]; ids.forEach(function(id){ var r=rec(id); acs=acs.concat(applyPatch(r,pt)); recs.push(clone(r)); }); return {ok:true,records:recs,activity:acs}; }
      case 'remove': { var ids2=JSON.parse(p.ids||JSON.stringify([p.id])); D.records=D.records.filter(function(x){return ids2.indexOf(x.id)<0;}); D.activity=D.activity.filter(function(x){return ids2.indexOf(x.recordId)<0;}); return {ok:true,ids:ids2}; }
      case 'merge': { var k=rec(p.keepId), dr=rec(p.dropId); k.notes=k.notes.concat(dr.notes); dr.tags.forEach(function(t){ if(k.tags.indexOf(t)<0) k.tags.push(t); }); if(dr.message&&k.message.indexOf(dr.message)<0) k.message=k.message+'\n\n['+dr.createdAt.slice(0,10)+'] '+dr.message; D.activity.forEach(function(x){ if(x.recordId===dr.id) x.recordId=k.id; }); D.tasks.forEach(function(x){ if(x.recordId===dr.id) x.recordId=k.id; }); D.records=D.records.filter(function(x){return x.id!==dr.id;}); D.records.forEach(function(x){ if(x.duplicateOf===dr.id||x.duplicateOf===k.id&&x.id===k.id) x.duplicateOf=''; }); k.duplicateOf=''; act(k.id,'merge','Merged with a duplicate submission from '+dr.createdAt.slice(0,10)); return {ok:true,record:clone(k),removed:dr.id,activity:clone(D.activity.filter(function(x){return x.recordId===k.id;})),tasks:clone(D.tasks)}; }
      case 'taskSave': { var t=JSON.parse(p.task); if(!t.id){ t.id=rid('t'); t.createdAt=now(); D.tasks.push(t); if(t.recordId) act(t.recordId,'task','Task added: '+t.title); } else { var i=D.tasks.findIndex(function(x){return x.id===t.id;}); D.tasks[i]=Object.assign(D.tasks[i],t); t=D.tasks[i]; } return {ok:true,task:clone(t)}; }
      case 'taskRemove': D.tasks=D.tasks.filter(function(x){return x.id!==p.id;}); return {ok:true};
      case 'templatesList': return {ok:true,templates:clone(D.templates)};
      case 'templateSave': { var tp=JSON.parse(p.template); if(!tp.id){ tp.id=rid('tp'); D.templates.push(tp); } else { var j=D.templates.findIndex(function(x){return x.id===tp.id;}); D.templates[j]=tp; } return {ok:true,template:tp}; }
      case 'templateRemove': D.templates=D.templates.filter(function(x){return x.id!==p.id;}); return {ok:true};
      case 'settingsGet': return {ok:true,settings:clone(D.settings)};
      case 'settingsSave': D.settings=JSON.parse(p.settings); return {ok:true,settings:clone(D.settings)};
      case 'teamList': return {ok:true,team:clone(D.team)};
      case 'teamSave': { var tm=JSON.parse(p.team); if(!tm.some(function(m){return m.active&&m.role==='Owner';})) throw new Error('Keep at least one active Owner.'); D.team=tm; return {ok:true,team:clone(tm)}; }
      case 'quarantineList': return {ok:true,quarantine:clone(D.quarantine)};
      case 'quarantineApprove': { var q=D.quarantine.filter(function(x){return x.id===p.id;})[0]; D.quarantine=D.quarantine.filter(function(x){return x.id!==p.id;}); var nr=Object.assign({id:rid('r'),createdAt:q.createdAt,form:q.form,status:'New',assignee:'',tags:[],notes:[],phone:'',interest:'',contact:'',page:'',landing:'',referrer:'',utm_source:'',utm_medium:'',utm_campaign:''},q.payload); nr.statusAt=nr.createdAt; D.records.unshift(nr); act(nr.id,'created','Approved from spam quarantine'); return {ok:true,record:clone(nr)}; }
      case 'quarantineRemove': D.quarantine=D.quarantine.filter(function(x){return x.id!==p.id;}); return {ok:true};
      case 'privacyExport': { var em=(p.email||'').toLowerCase(), rs=D.records.filter(function(x){return x.email.toLowerCase()===em;}); return {ok:true,data:{email:em,records:clone(rs),activity:clone(D.activity.filter(function(a){return rs.some(function(r){return r.id===a.recordId;});}))}}; }
      case 'privacyErase': { var em2=(p.email||'').toLowerCase(), ids3=D.records.filter(function(x){return x.email.toLowerCase()===em2;}).map(function(x){return x.id;}); D.records=D.records.filter(function(x){return ids3.indexOf(x.id)<0;}); D.activity=D.activity.filter(function(x){return ids3.indexOf(x.recordId)<0;}); D.tasks=D.tasks.filter(function(x){return ids3.indexOf(x.recordId)<0;}); return {ok:true,erased:ids3.length,ids:ids3}; }
      case 'analyticsSummary': return demoAnalytics(p.from,p.to);
      case 'postsList': return {ok:true,posts:D.posts.map(function(x){ var o=clone(x); delete o.body; o.live=live(x); return o; }),categories:CATS,services:SVCS};
      case 'postGet': { var pg=D.posts.filter(function(x){return x.id===p.id;})[0]; if(!pg) throw new Error('Post not found'); var o2=clone(pg); o2.live=live(pg); return {ok:true,post:o2}; }
      case 'postSave': { var inp=JSON.parse(p.post||'{}'), cur=inp.id?D.posts.filter(function(x){return x.id===inp.id;})[0]:null, t0=now();
        if(!cur){ cur={id:rid('p'),createdAt:t0,status:'draft',author:'Dr. Anthony Vocaturo',source:inp.source||'manual',views:0}; D.posts.unshift(cur); }
        ['title','excerpt','body','category','cover','coverAlt','coverPos','author','seoTitle','seoDesc','svc','topic'].forEach(function(k){ if(inp[k]!=null) cur[k]=inp[k]; });
        if(inp.tags!=null) cur.tags=Array.isArray(inp.tags)?inp.tags:String(inp.tags).split(',').map(function(x){return x.trim();}).filter(String);
        var want=slugify(inp.slug||cur.slug||cur.title), b=want, n=2; while(D.posts.some(function(x){return x.slug===want&&x.id!==cur.id;})) want=b+'-'+(n++); cur.slug=want; cur.updatedAt=t0;
        if(p.revision==='1'){ D.revs.unshift({id:rid('rv'),postId:cur.id,at:t0,by:D.me.email,title:cur.title,excerpt:cur.excerpt,body:cur.body}); }
        var o3=clone(cur); o3.live=live(cur); return {ok:true,post:o3}; }
      case 'postRemove': D.posts=D.posts.filter(function(x){return x.id!==p.id;}); return {ok:true};
      case 'postPublish': { var pp=D.posts.filter(function(x){return x.id===p.id;})[0]; if(pp.cover&&!pp.coverAlt) throw new Error('Add alt text for the cover image before publishing.'); if(!pp.title||!pp.body) throw new Error('A post needs a title and body before publishing.');
        var at=p.at?new Date(p.at):new Date(); pp.publishAt=at.toISOString(); pp.status=at.getTime()>Date.now()+6e4?'scheduled':'published'; pp.updatedAt=now(); if(pp.source==='ai') pp.aiReviewed=D.me.email; var o4=clone(pp); o4.live=live(pp); return {ok:true,post:o4}; }
      case 'postUnpublish': { var pu=D.posts.filter(function(x){return x.id===p.id;})[0]; pu.status='draft'; pu.updatedAt=now(); var o5=clone(pu); o5.live=false; return {ok:true,post:o5}; }
      case 'postRevisions': return {ok:true,revisions:clone(D.revs.filter(function(x){return x.postId===p.id;}).slice(0,20))};
      case 'topicsSuggest': return {ok:true,topics:demoTopics(),gscStatus:'Preview: connected to sc-domain:njsmilecenter.com with sample search data.',gscOk:true};
      case 'postGenerate': return new Promise(function(res){ setTimeout(function(){ res(demoCall('postSave',{post:JSON.stringify(demoDraft(p.topic||demoTopics()[0].topic)),revision:'1'})); },1800); });
      case 'signOutEveryone': case 'logout': return {ok:true};
    }
    throw new Error('Unknown action '+a);
  }

  var CATS=['Cosmetic Dentistry','Smile Makeovers','Porcelain Veneers','Invisalign','Teeth Whitening','Dental Implants','General Dentistry','Hygiene & Wellness','Dental Technology','Financing'];
  var SVCS={'cosmetic-dentistry':'Cosmetic Dentistry','general-dentistry':'General Dentistry','invisalign':'Invisalign','whitening':'ZOOM! Whitening','hygiene-wellness':'Hygiene & Wellness','technology':'Advanced Technology','membership-plan':'Signature Membership Plan','financing':'Payment & Financing','before-after':'Before & After Gallery','dr-anthony-vocaturo':'Dr. Anthony J. Vocaturo'};
  function slugify(t){ return String(t||'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80)||'post'; }
  function live(x){ return (x.status==='published'||x.status==='scheduled')&&x.publishAt&&new Date(x.publishAt).getTime()<=Date.now(); }
  function seedPosts(){ var P=(W.NJSC&&W.NJSC.pages)||{}, keys=(P.blog&&P.blog.posts)||[];
    return keys.filter(function(k){ return P[k]&&k!=='blog/_post'; }).map(function(k,i){ var q=P[k], md=(q.blocks||[]).map(function(b){ return b.t==='h2'?'## '+b.text:b.t==='h3'?'### '+b.text:b.t==='ul'?b.items.map(function(x){return '- '+x;}).join('\n'):b.text; }).join('\n\n'), dt=new Date((q.date||'Jan 9, 2020')+' 12:00').toISOString();
      return {id:'p_demo'+i,slug:k.slice(5),title:q.title,excerpt:q.intro,body:md,category:q.category,tags:[q.category],cover:q.hero,coverAlt:q.heroAlt,coverPos:q.heroPos,author:q.author,status:'published',publishAt:dt,createdAt:dt,updatedAt:dt,seoTitle:'',seoDesc:'',svc:q.svc,source:'imported',topic:'',views:[412,268,190,355][i%4]}; }); }
  function demoTopics(){ var m=new Date().getMonth()+1;
    var SEAS={1:'New year, new smile: planning a smile makeover',2:"Teeth whitening before Valentine's Day",3:'Spring cleaning for your smile',4:'Porcelain veneers vs. bonding: which is right for you?',5:'Wedding season smiles: when to start cosmetic treatment',6:'Dental implants vs. bridges: comparing your options',7:'Teeth whitening and summer drinks: avoiding stains',8:'Back-to-school dental checkups for the whole family',9:'Healthy gums for life: early signs of gum disease',10:"Halloween candy and your teeth: a dentist's guide",11:'Use your dental benefits before they reset at year end',12:'Holiday smile care through the season'};
    return [{topic:'how long do porcelain veneers last',reason:'38 clicks and 1,240 Google impressions in the last 90 days',source:'Search Console'},{topic:'invisalign vs braces for adults',reason:'22 clicks and 910 Google impressions in the last 90 days',source:'Search Console'},{topic:SEAS[m],reason:'Seasonal topic for this month',source:'Seasonal'},{topic:'dental implant recovery timeline',reason:'15 clicks and 640 Google impressions in the last 90 days',source:'Search Console'},{topic:SEAS[m%12+1],reason:'Seasonal topic for next month',source:'Seasonal'},{topic:'does teeth whitening cause sensitivity',reason:'9 clicks and 420 Google impressions in the last 90 days',source:'Search Console'}]; }
  function demoDraft(topic){ var T=String(topic).replace(/^\w/,function(c){return c.toUpperCase();}).replace(/\?*$/,'');
    return {source:'ai',topic:topic,title:T+(/\?$/.test(topic)||/^(how|does|what|why|when|is|can)\b/i.test(topic)?'?':''),excerpt:'A clear, practical guide from our Colts Neck team on '+String(topic).toLowerCase()+', including what to expect and how to decide what is right for you.',category:/veneer/i.test(topic)?'Porcelain Veneers':/invisalign|braces/i.test(topic)?'Invisalign':/implant/i.test(topic)?'Dental Implants':/whiten/i.test(topic)?'Teeth Whitening':'Cosmetic Dentistry',tags:['patient guide','Colts Neck'],svc:/invisalign|braces/i.test(topic)?'invisalign':/implant/i.test(topic)?'general-dentistry':/whiten/i.test(topic)?'whitening':'cosmetic-dentistry',
      seoTitle:(T.length>40?T.slice(0,40).replace(/\s+\S*$/,''):T)+' | NJ Smile Center',seoDesc:'Sample recommended post: a plain-language guide to '+String(topic).toLowerCase()+' from Dr. Vocaturo and the NJ Smile Center team in Colts Neck, NJ.'.slice(0,160),
      body:'This is a sample recommended post shown in preview mode. Once connected, the CRM writes a complete 700 to 1,000 word post here in the practice\'s voice, using the website\'s services and facts as its source.\n\n## Why this question comes up\n\nMany of our patients in Colts Neck and across Monmouth County ask us about '+String(topic).toLowerCase()+'. It is a smart question to ask before any treatment, and the honest answer depends on your goals, your bite and your overall oral health.\n\n## What to expect\n\nEvery plan at NJ Smile Center starts with a conversation and a thorough exam. We use digital scans and imaging so you can see what we see, and we explain your options in plain language.\n\n- A comprehensive exam and digital scan\n- A clear explanation of your options\n- A plan built around your goals and timeline\n\n## How to keep your results looking their best\n\nGood daily care and regular visits make the biggest difference. Brush twice a day, floss daily and keep your twice-yearly cleanings.\n\n## Talk with our team\n\nEvery smile is different, so the best next step is a consultation. Call us at 732-677-2777 or request an appointment online.'}; }
  function demoAnalytics(from,to){
    var d0=new Date(from+'T12:00:00'), d1=new Date(to+'T12:00:00'), len=Math.round((d1-d0)/864e5)+1, day=864e5;
    var rnd=function(seed){ var x=Math.sin(seed)*10000; return x-Math.floor(x); };
    var gen=function(off){ var cur={views:0,sessions:0,calls:0,emails:0,outbound:0,formStarts:0,formSubmits:0}, daily=[];
      for(var i=0;i<len;i++){ var t=d0.getTime()+(i-off)*day, dt=new Date(t), wd=dt.getDay(), base=(wd===0||wd===6)?22:38, v=Math.round(base+rnd(t/day)*26), pv=Math.round(v*(1.9+rnd(t/day+7)*0.9));
        cur.sessions+=v; cur.views+=pv; cur.calls+=Math.round(v*0.05); cur.emails+=Math.round(v*0.01); cur.outbound+=Math.round(v*0.04); cur.formStarts+=Math.round(v*0.07); cur.formSubmits+=Math.round(v*0.025);
        daily.push({date:dt.toISOString().slice(0,10),visitors:v,views:pv}); }
      return {cur:cur,daily:daily}; };
    var a=gen(0), b=gen(len), V=a.cur.sessions, P=a.cur.views;
    var split=function(list){ var tot=list.reduce(function(s,x){return s+x[1];},0); return list.map(function(x){ return {label:x[0],value:Math.round(x[1]/tot*V)}; }); };
    return {ok:true,from:from,to:to,cur:a.cur,prev:b.cur,daily:a.daily,
      pages:[['/',34],['/cosmetic-dentistry',14],['/invisalign',9],['/before-after',8],['/dr-anthony-vocaturo',7],['/contact',6],['/whitening',5],['/financing',4],['/team',3],['/membership-plan',3]].map(function(x){ return {label:x[0],value:Math.round(x[1]/100*P)}; }),
      sources:split([['google',52],['direct',24],['instagram',8],['facebook',6],['yelp.com',5],['bing',3],['njsmilecenter.com',2]]),
      devices:split([['mobile',63],['desktop',30],['tablet',7]]), countries:split([['US',96],['CA',2],['GB',1],['--',1]])};
  }
  W.NJSC_CRM={
    submit:submit, attribution:function(){ return Object.assign({},A); },
    connected:function(){ return !!ep(); }, isDemo:function(){ return demo; },
    startDemo:function(){ demo=true; D=seed(); return Promise.resolve({ok:true,me:D.me}); },
    hasToken:function(){ return !!token(); },
    requestLink:function(email,remember){ return call('requestLink',{email:email,remember:remember?1:0}); },
    redeem:function(t){ return call('redeem',{linkToken:t}).then(function(j){ setToken(j.token,j.remember); return j; }); },
    me:function(){ return call('me'); }, pull:function(){ return call('list'); },
    update:function(id,patch){ return call('update',{id:id,patch:patch}); },
    bulk:function(ids,patch){ return call('bulk',{ids:ids,patch:patch}); },
    remove:function(ids){ return call('remove',{ids:[].concat(ids)}); },
    merge:function(keepId,dropId){ return call('merge',{keepId:keepId,dropId:dropId}); },
    logout:function(){ var p=demo?Promise.resolve():call('logout').catch(function(){}); demo=false; D=null; setToken(''); return p; },
    tasks:{ save:function(t){ return call('taskSave',{task:t}); }, remove:function(id){ return call('taskRemove',{id:id}); } },
    templates:{ list:function(){ return call('templatesList'); }, save:function(t){ return call('templateSave',{template:t}); }, remove:function(id){ return call('templateRemove',{id:id}); } },
    settings:{ get:function(){ return call('settingsGet'); }, save:function(s){ return call('settingsSave',{settings:s}); }, defaults:defaults },
    team:{ list:function(){ return call('teamList'); }, save:function(t){ return call('teamSave',{team:t}); } },
    quarantine:{ list:function(){ return call('quarantineList'); }, approve:function(id){ return call('quarantineApprove',{id:id}); }, remove:function(id){ return call('quarantineRemove',{id:id}); } },
    privacy:{ exportEmail:function(e){ return call('privacyExport',{email:e}); }, erase:function(e){ return call('privacyErase',{email:e,confirm:'ERASE'}); } },
    signOutEveryone:function(){ return call('signOutEveryone'); },
    posts:{ list:function(){ return call('postsList'); }, get:function(id){ return call('postGet',{id:id}); }, save:function(post,revision){ return call('postSave',{post:post,revision:revision?'1':'0'}); }, remove:function(id){ return call('postRemove',{id:id}); }, publish:function(id,at){ return call('postPublish',{id:id,at:at||''}); }, unpublish:function(id){ return call('postUnpublish',{id:id}); }, revisions:function(id){ return call('postRevisions',{id:id}); }, topics:function(){ return call('topicsSuggest'); }, generate:function(topic,reason){ return call('postGenerate',{topic:topic||'',reason:reason||''}); } },
    analytics:{ summary:function(from,to){ return call('analyticsSummary',{from:from,to:to}); } },
    statuses:STAT
  };
})();
