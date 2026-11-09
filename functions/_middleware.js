// Cloudflare Pages middleware: serves /blog and /blog/{slug} from posts managed in the CRM (Google Sheet),
// falling back to the static files. Every other request passes straight through.
// Serves posts managed in the CRM (Google Sheet) at the edge, falling back to the static files.
const TTL = 300;
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const safe = s => s.replace(/</g, '\\u003c');
async function getJSON(ctx, qs) {
  const key = new Request('https://njsc-cache.local/blog?' + qs);
  const cache = caches.default;
  let r = await cache.match(key);
  if (!r) {
    const up = await fetch(ctx.env.APPS_SCRIPT_URL + '?' + qs, { redirect: 'follow' });
    if (!up.ok) throw new Error('upstream ' + up.status);
    r = new Response(await up.text(), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=' + TTL } });
    ctx.waitUntil(cache.put(key, r.clone()));
  }
  return r.json();
}
function headers(res) { const h = new Headers(res.headers); h.set('Content-Type', 'text/html; charset=utf-8'); h.set('Cache-Control', 'public, max-age=60'); h.delete('Content-Length'); return h; }

// Crawlers that read raw HTML and don't run JavaScript. They get the pre-rendered copy from
// tools/prerender.py (#njsc-ssr) without the client-side <x-dc> template and its {{ }} placeholders.
// Googlebot renders JavaScript, so it gets the same page as visitors.
// The last group is SEO audit crawlers: Semrush Site Audit (SiteAuditBot), Ahrefs Site Audit, Screaming Frog,
// Moz, SE Ranking, Sitebulb, Seobility, DataForSEO. Keep them: without them audits report {{ }} placeholders as broken links.
const NO_JS_BOTS = /bingbot|msnbot|bingpreview|adidxbot|duckduckbot|yandex|baiduspider|applebot|gptbot|chatgpt-user|oai-searchbot|claudebot|claude-user|claude-searchbot|anthropic-ai|perplexitybot|perplexity-user|ccbot|amazonbot|bytespider|meta-externalagent|facebookexternalhit|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|telegrambot|semrushbot|ahrefsbot|mj12bot|dotbot|petalbot|cohere-ai|youbot|diffbot|google-extended|siteauditbot|ahrefssiteaudit|screaming frog|rogerbot|seranking|sitebulb|seobility|dataforseobot/i;

async function forBots(request, res) {
  const ua = request.headers.get('User-Agent') || '';
  const type = res.headers.get('Content-Type') || '';
  if (!NO_JS_BOTS.test(ua) || !res.ok || type.indexOf('text/html') < 0) return res;
  let html = await res.text();
  if (html.indexOf('id="njsc-ssr"') >= 0) {
    const a = html.indexOf('<x-dc>'), b = html.lastIndexOf('</x-dc>');
    if (a >= 0 && b > a) html = html.slice(0, a) + html.slice(b + 7);
    html = html.replace(/<script type="text\/x-dc" data-dc-script>[\s\S]*?<\/script>/, '')
      .replace('<style>.njsc-js #njsc-ssr{display:none}</style>', '');
  }
  const h = new Headers(res.headers); h.delete('Content-Length'); h.append('Vary', 'User-Agent');
  return new Response(html, { status: res.status, headers: h });
}

export async function onRequest(ctx) {
  const res = await route(ctx);
  return forBots(ctx.request, res);
}

async function route(ctx) {
  const { request, env, next } = ctx;
  const u = new URL(request.url);
  // One canonical host: https://www.njsmilecenter.com
  if (u.hostname === 'njsmilecenter.com') {
    u.hostname = 'www.njsmilecenter.com'; u.protocol = 'https:';
    return Response.redirect(u.toString(), 301);
  }
  const path = u.pathname.replace(/\/+$/, '');
  if (request.method !== 'GET' || !/^\/blog(\/[a-z0-9-]+)?$/.test(path)) return next();
  const slug = path.split('/')[2] || '';
  if (!env.APPS_SCRIPT_URL || slug === '_post') return next();
  let list = [];
  try { list = (await getJSON(ctx, 'action=publicPosts')).posts || []; } catch (e) { return next(); }
  const listTag = '<script>window.NJSC_DYNAMIC_POSTS=' + safe(JSON.stringify(list)) + ';</script>';

  if (!slug) {
    const res = await next(); if (!res.ok) return res;
    return new Response((await res.text()).replace('</head>', listTag + '</head>'), { status: 200, headers: headers(res) });
  }

  let data = null;
  try { data = await getJSON(ctx, 'action=publicPost&slug=' + encodeURIComponent(slug)); } catch (e) {}
  if (!data || !data.ok) {
    const res = await next();
    if (res.status === 404) return Response.redirect(new URL('/blog', request.url).toString(), 302);
    return res;
  }
  const p = data.post, url = new URL('/blog/' + p.slug, request.url).origin.replace(/^https?:\/\/[^/]+/, 'https://www.njsmilecenter.com') + '/blog/' + p.slug;
  // No-JS crawlers need a pre-rendered copy (#njsc-ssr). The _post shell has none, so use the post's own
  // pre-rendered file when there is one; otherwise build a plain copy from the CRM post below.
  const bot = NO_JS_BOTS.test(request.headers.get('User-Agent') || '');
  let shell = null, hasSsr = false;
  if (bot) {
    const own = await env.ASSETS.fetch(new URL('/blog/' + p.slug.replace(/[^a-z0-9-]/g, ''), request.url));
    if (own.ok) { const t = await own.text(); if (t.indexOf('id="njsc-ssr"') >= 0) { shell = new Response(t, own); hasSsr = true; } }
  }
  if (!shell) shell = await env.ASSETS.fetch(new URL('/blog/_post', request.url));
  if (!shell.ok) return next();
  const title = p.seoTitle || (p.title + ' | NJ Smile Center');
  const desc = p.seoDesc || p.excerpt || '';
  const img = p.cover ? new URL('/' + String(p.cover).replace(/^\//, ''), 'https://www.njsmilecenter.com').toString() : 'https://www.njsmilecenter.com/assets/icons/icon-512.png';
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'BlogPosting', '@id': url + '#article', headline: p.title, description: desc, image: img, datePublished: String(p.publishAt).slice(0, 10), dateModified: String(p.updatedAt || p.publishAt).slice(0, 10), articleSection: p.category,
      author: { '@type': 'Person', name: 'Dr. Anthony J. Vocaturo', url: 'https://www.njsmilecenter.com/dr-anthony-vocaturo' }, publisher: { '@id': 'https://www.njsmilecenter.com/#dentist' }, mainEntityOfPage: url },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.njsmilecenter.com/' }, { '@type': 'ListItem', position: 2, name: 'Blog', item: 'https://www.njsmilecenter.com/blog' }, { '@type': 'ListItem', position: 3, name: p.title, item: url }] }] };
  let html = await shell.text();
  html = html
    .replace(/<title>[\s\S]*?<\/title>/, '<title>' + esc(title) + '</title>')
    .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(desc) + '">')
    .replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="' + url + '">')
    .replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="index, follow, max-image-preview:large">')
    .replace(/<meta property="og:type" content="[^"]*">/, '<meta property="og:type" content="article">')
    .replace(/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="' + url + '">')
    .replace(/<meta (property="og:title"|name="twitter:title") content="[^"]*">/g, (m, a) => '<meta ' + a + ' content="' + esc(title) + '">')
    .replace(/<meta (property="og:description"|name="twitter:description") content="[^"]*">/g, (m, a) => '<meta ' + a + ' content="' + esc(desc) + '">')
    .replace(/<meta (property="og:image"|name="twitter:image") content="[^"]*">/g, (m, a) => '<meta ' + a + ' content="' + img + '">')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, '<script type="application/ld+json">' + safe(JSON.stringify(ld)) + '</script>')
    .replace(/window\.NJSC_PAGE="blog\/_post";/, 'window.NJSC_PAGE="blog/' + p.slug.replace(/[^a-z0-9-]/g, '') + '";')
    .replace('</head>', listTag + '<script>window.NJSC_DYNAMIC_POST=' + safe(JSON.stringify(p)) + ';</script></head>');
  if (bot && !hasSsr) html = html.replace(/<body[^>]*>/, m => m + postSsr(p));
  return new Response(html, { status: 200, headers: headers(shell) });
}

// Plain crawler copy of a CRM post: header links, title, intro, body (simple markdown), footer contact.
function inline(s) {
  return esc(s).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => '<a href="' + u.replace(/"/g, '&quot;') + '">' + t + '</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}
function mdHtml(body) {
  const out = []; let list = false, para = null;
  const close = () => { if (para) { out.push('<p>' + inline(para) + '</p>'); para = null; } if (list) { out.push('</ul>'); list = false; } };
  String(body || '').replace(/\r/g, '').split('\n').forEach(raw => {
    const l = raw.trim();
    if (!l || /^(-{3,}|\*{3,})$/.test(l)) return close();
    let m;
    if ((m = l.match(/^(#{1,3})\s+(.*)/))) { close(); const h = m[1].length === 3 ? 'h3' : 'h2'; out.push('<' + h + '>' + inline(m[2]) + '</' + h + '>'); }
    else if ((m = l.match(/^(?:[-*]|\d+[.)])\s+(.*)/))) { if (para) { out.push('<p>' + inline(para) + '</p>'); para = null; } if (!list) { out.push('<ul>'); list = true; } out.push('<li>' + inline(m[1]) + '</li>'); }
    else { if (list) { out.push('</ul>'); list = false; } para = para ? para + ' ' + l.replace(/^>\s?/, '') : l.replace(/^>\s?/, ''); }
  });
  close();
  return out.join('\n');
}
function postSsr(p) {
  const img = p.cover ? '<img src="/' + esc(String(p.cover).replace(/^\//, '')) + '" alt="' + esc(p.coverAlt || p.title) + '">' : '';
  return '<div id="njsc-ssr"><header><a href="/"><img src="/assets/img/logo-white.png" alt="NJ Smile Center — Dr. Anthony J. Vocaturo"></a>'
    + '<nav><a href="/about">About</a><a href="/blog">Blog</a><a href="/faq">FAQ</a><a href="/contact">Contact</a></nav></header>'
    + '<main><article><nav><ol><li><a href="/">Home</a></li><li><a href="/blog">Blog</a></li><li>' + esc(p.title) + '</li></ol></nav>'
    + '<h1>' + esc(p.title) + '</h1>' + (p.excerpt ? '<p>' + esc(p.excerpt) + '</p>' : '') + img
    + '<p>By <a href="/dr-anthony-vocaturo">' + esc(p.author || 'Dr. Anthony Vocaturo') + '</a></p>'
    + mdHtml(p.body) + '<p><a href="/contact">Book an appointment</a></p></article></main>'
    + '<footer><address>NJ Smile Center · 317 Route 34, Suite 203, Colts Neck, NJ 07722 · <a href="tel:+17326772777">732-677-2777</a></address></footer></div>';
}
