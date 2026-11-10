# NJ Smile Center — Homepage

Static site. There's no build step, so you can deploy this folder as-is.

## Upload to GitHub
1. Create a new repository, for example `njsmilecenter-site`.
2. Upload the **contents** of this folder to the repository root, so that `index.html` sits at the top level. Use GitHub's "Add file → Upload files", or:
   ```
   git init && git add . && git commit -m "Homepage"
   git branch -M main
   git remote add origin https://github.com/<you>/njsmilecenter-site.git
   git push -u origin main
   ```

## Launch on Cloudflare Pages
1. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → pick the repo.
2. Build settings: **Framework preset: None**, **Build command: (leave empty)**, **Build output directory: `/`**.
3. Deploy. To add your domain, go to Custom domains → add `njsmilecenter.com` and follow the DNS prompt.

Every push to `main` redeploys the site automatically.

## Notes
- Every file is under Cloudflare Pages' 25 MB limit. The largest is `assets/media/modjaw.mp4` at about 16 MB.
- `support.js` is the page runtime. It loads React from unpkg, so the site needs internet access to render.
- **Contact form:** the form only simulates sending until it's connected. Set `FORM_CONFIG.endpoint` in `index.html` to your Google Apps Script web-app URL. The script itself is in "Form Integration.md".
- **Bitebot:** the widget loads automatically on the live domain, using location ID `CaW3LaWC4bEWueyZY8Sw`.
- `_headers` sets long-term caching for the assets folder. If you replace an image, give it a new file name so visitors don't get the cached old version.

## Pages
The homepage is `index.html`. Each subpage is its own file, for example `cosmetic-dentistry.html`, which Cloudflare serves at `/cosmetic-dentistry`. All pages share `site-data.js` (page copy and media) and the same header and footer.

The patient testimonial videos are hosted locally in `assets/testi/` (about 14 MB each, under the 25 MB limit).

## SEO: pre-rendered copy for crawlers (re-run after copy changes)
Pages render in the browser from the `<x-dc>` template and `site-data.js`. Google renders that fine, but Bing and AI crawlers (GPTBot, ClaudeBot, PerplexityBot and others) mostly read the raw HTML, which only has the template with `{{ }}` placeholders. So each page also carries a plain-HTML copy of its rendered content, between `<!--njsc-ssr:start-->` and `<!--njsc-ssr:end-->`:
- Visitors never see it: it's hidden as soon as JavaScript runs.
- `functions/_middleware.js` removes the `<x-dc>` template for known non-JS crawlers, so they only get the clean copy. Googlebot and visitors get the normal page.

**After you change page copy in `site-data.js` or a page template, refresh the copy:**
```
python3 tools/prerender.py            # all pages
python3 tools/prerender.py faq team   # only some pages
```
This needs Python 3 and Google Chrome. Each page should print its real H1.

Other SEO pieces:
- `404.html`: real 404 page. Without it, Cloudflare Pages served the homepage with a 200 for unknown URLs (a soft 404).
- `llms.txt`: practice summary for AI assistants.
- `functions/_middleware.js`: 301s `njsmilecenter.com` to `https://www.njsmilecenter.com`.

## Forms + CRM
The setup guide for connecting forms, the CRM at `/admin`, analytics and AI blog drafts is in the separate `crm-setup` folder (SETUP-GUIDE.md), together with the Google Apps Script backend. Keep that folder out of this public repo.

## Deploy guard (SEO files)

Cloudflare Pages runs `bash tools/seo-guard.sh` as the build command before every deploy.
If a push brings back an older copy of `functions/_middleware.js`, `index.html`'s pre-rendered
crawler copy, `404.html`, `llms.txt` or `tools/prerender.py`, the build fails and the live site
stays on the last good deploy. The build log lists what is missing. Fix: pull the latest `main`,
restore those files from `main` (in GitHub Desktop, right-click the file and choose "Discard changes"),
then push again.
