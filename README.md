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

## Forms + CRM
The setup guide for connecting forms, the CRM at `/admin`, analytics and AI blog drafts is in the separate `crm-setup` folder (SETUP-GUIDE.md), together with the Google Apps Script backend. Keep that folder out of this public repo.
