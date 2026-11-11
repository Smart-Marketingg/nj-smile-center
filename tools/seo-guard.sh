#!/bin/bash
# Runs as the Cloudflare Pages build command before every deploy.
# If an edit brings back an old copy of the SEO files, this fails the build and
# the live site stays on the last good deploy. Fix: pull the latest main, keep
# the files listed below as they are on main, and push again.
cd "$(dirname "$0")/.." || exit 1
fail=0
need() { # need <file> <text> <what it protects>
  if ! grep -qF -- "$2" "$1" 2>/dev/null; then
    echo "SEO GUARD: $1 is missing \"$2\" ($3)"
    fail=1
  fi
}

MW=functions/_middleware.js
need "$MW" "siteauditbot" "Semrush Site Audit gets the pre-rendered page"
need "$MW" "screaming frog" "SEO audit crawlers get the pre-rendered page"
need "$MW" "bingbot" "Bing gets the pre-rendered page"
need "$MW" "function postSsr" "crawler copy of CRM blog posts"
need "$MW" "u.hostname === 'njsmilecenter.com'" "njsmilecenter.com -> www redirect"
need index.html 'id="njsc-ssr"' "pre-rendered homepage from tools/prerender.py"
need robots.txt "Sitemap:" "sitemap link in robots.txt"
# Pages hide template image URLs as dc-src so browsers don't request "{{ ... }}".
# support.js must turn them back into src, or every image disappears.
if grep -lq 'dc-src="{{' *.html 2>/dev/null; then
  need support.js 'dc-(src|srcset|poster)=' "support.js must restore dc-src image attributes"
fi
for f in 404.html llms.txt sitemap.xml tools/prerender.py; do
  [ -f "$f" ] || { echo "SEO GUARD: $f is missing"; fail=1; }
done

if [ "$fail" = 1 ]; then
  echo "SEO GUARD: deploy stopped. These files look like an older copy."
  echo "Pull the latest main, restore the files above from main, then push again."
  exit 1
fi
echo "SEO GUARD: OK"
