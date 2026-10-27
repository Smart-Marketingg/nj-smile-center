// Cloudflare Pages Function: /sitemap.xml - static pages plus published CRM blog posts
export async function onRequestGet(ctx) {
  const res = await ctx.next();
  if (!ctx.env.APPS_SCRIPT_URL || !res.ok) return res;
  let xml = await res.text();
  try {
    const key = new Request('https://njsc-cache.local/sitemap-posts');
    let r = await caches.default.match(key);
    if (!r) { const up = await fetch(ctx.env.APPS_SCRIPT_URL + '?action=publicPosts', { redirect: 'follow' }); r = new Response(await up.text(), { headers: { 'Cache-Control': 'public, max-age=300' } }); ctx.waitUntil(caches.default.put(key, r.clone())); }
    const posts = (await r.json()).posts || [];
    const add = posts.map(p => 'https://www.njsmilecenter.com/blog/' + p.slug).filter(u => xml.indexOf('<loc>' + u + '</loc>') < 0)
      .map(u => '  <url><loc>' + u + '</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>').join('\n');
    if (add) xml = xml.replace('</urlset>', add + '\n</urlset>');
  } catch (e) {}
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
}
