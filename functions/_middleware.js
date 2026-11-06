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

export async function onRequest(ctx) {
  const { request, env, next } = ctx;
  const path = new URL(request.url).pathname.replace(/\/+$/, '');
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
  const shell = await env.ASSETS.fetch(new URL('/blog/_post', request.url));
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
  return new Response(html, { status: 200, headers: headers(shell) });
}
