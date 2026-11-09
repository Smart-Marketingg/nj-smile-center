#!/usr/bin/env python3
"""Pre-render a static copy of each page for crawlers that don't run JavaScript.

The site renders in the browser: support.js compiles the <x-dc> template with the
copy from site-data.js. Google renders it, but Bing and AI crawlers (GPTBot, ClaudeBot,
PerplexityBot, ...) mostly read the raw HTML, where every inner page shows the same
template with placeholders such as {{ pg.title }}.

This script opens each page in headless Chrome, waits until it has rendered, and turns
the rendered page into plain semantic HTML: headings, text, lists, links and images,
with no styles or scripts. It writes the result into the page file between
<!--njsc-ssr:start--> and <!--njsc-ssr:end-->, right before <x-dc>.
When JavaScript runs, the copy is removed on DOMContentLoaded so the rendered page has a single H1.

- Visitors with JavaScript never see the copy: a tiny inline script adds the class
  `njsc-js` to <html>, and CSS hides #njsc-ssr.
- functions/_middleware.js strips the <x-dc> template for known non-rendering crawlers,
  so they only see this copy.

Re-run this after changing page copy in site-data.js or a page template:

    python3 tools/prerender.py            # all pages
    python3 tools/prerender.py faq team   # only some pages

Needs Python 3 and Google Chrome. It does not change anything except the marked block.
"""
import base64, functools, html, http.server, os, re, socket, subprocess, sys, threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
SKIP = {'admin', 'thank-you', '404', 'blog/_post'}
START, END = '<!--njsc-ssr:start-->', '<!--njsc-ssr:end-->'

# Runs inside the rendered page: walks #dc-root and keeps only content tags.
SANITIZER = r"""<script>(function(){
var KEEP=/^(HEADER|NAV|MAIN|SECTION|ARTICLE|ASIDE|FOOTER|H[1-6]|P|UL|OL|LI|A|FIGURE|FIGCAPTION|BLOCKQUOTE|STRONG|EM|B|I|DL|DT|DD|ADDRESS|TABLE|THEAD|TBODY|TR|TH|TD|DETAILS|SUMMARY|TIME|CITE)$/;
var DROP=/^(SCRIPT|STYLE|SVG|VIDEO|AUDIO|IFRAME|NOSCRIPT|BUTTON|FORM|INPUT|SELECT|TEXTAREA|CANVAS|TEMPLATE|DIALOG|SC-HELMET|LABEL)$/;
function esc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function attr(s){return esc(String(s)).replace(/"/g,'&quot;');}
function walk(n,out){for(var c=n.firstChild;c;c=c.nextSibling){
 if(c.nodeType===3){var t=c.nodeValue.replace(/\s+/g,' ');if(t.trim()&&t.indexOf('{{')<0)out.push(esc(t));continue;}
 if(c.nodeType!==1)continue;var tag=c.tagName.toUpperCase();
 if(DROP.test(tag)||c.getAttribute('aria-hidden')==='true')continue;
 var cs=getComputedStyle(c);if(cs.display==='none'||cs.visibility==='hidden')continue;
 if(tag==='BR'){out.push('<br>');continue;}
 if(tag==='IMG'){var s=c.getAttribute('src')||'';if(!s||s.indexOf('{{')>=0||s.indexOf('data:')===0)continue;
  var a=' src="'+attr(s)+'" alt="'+attr(c.getAttribute('alt')||'')+'" loading="lazy" decoding="async"';
  if(c.getAttribute('width'))a+=' width="'+attr(c.getAttribute('width'))+'"';if(c.getAttribute('height'))a+=' height="'+attr(c.getAttribute('height'))+'"';
  out.push('<img'+a+'>');continue;}
 if(KEEP.test(tag)){var at='';
  if(tag==='A'){var h=c.getAttribute('href')||'';if(!h||h.indexOf('{{')>=0||/^javascript:/i.test(h)){walk(c,out);continue;}at=' href="'+attr(h)+'"';}
  var t2=tag.toLowerCase();out.push('<'+t2+at+'>');
  if(tag==='A'&&!c.textContent.trim()&&!c.querySelector('img')&&c.getAttribute('aria-label'))out.push(esc(c.getAttribute('aria-label')));else walk(c,out);out.push('</'+t2+'>');if(/^(H[1-6]|P|LI|SECTION|HEADER|FOOTER|NAV|MAIN|ARTICLE|ASIDE|FIGURE|BLOCKQUOTE|DT|DD|TR)$/.test(tag))out.push('\n');continue;}
 var blk=/^(block|flex|grid|list-item|table|flow-root)/.test(cs.display);if(blk)out.push('\n');walk(c,out);if(blk)out.push('\n');
}}
var t0=Date.now();
(function poll(){var r=document.getElementById('dc-root');
 if(!(r&&r.querySelector('h1'))&&Date.now()-t0<15000)return setTimeout(poll,200);
 setTimeout(function(){var out=[];if(r)walk(r,out);
  document.body.setAttribute('data-njsc-out',btoa(unescape(encodeURIComponent(out.join('')))));},1500);
})();})();</script>"""


class Handler(http.server.SimpleHTTPRequestHandler):
    """Serves the repo like Cloudflare Pages (clean URLs) and injects the sanitizer."""
    def translate_path(self, path):
        p = super().translate_path(path.split('?')[0]).rstrip('/')
        if os.path.isfile(p + '.html') and not os.path.isfile(p):
            return p + '.html'
        if os.path.isdir(p) and os.path.exists(os.path.join(p, 'index.html')):
            return os.path.join(p, 'index.html')
        return p

    def send_head(self):
        if '__prerender' not in self.path:
            return super().send_head()
        p = self.translate_path(self.path)
        body = open(p, 'rb').read().decode('utf-8')
        body = body.replace('</body>', SANITIZER + '</body>', 1).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        import io
        return io.BytesIO(body)

    def log_message(self, *a):
        pass


class Server(http.server.ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        pass  # Chrome closes connections early once a page has rendered; that's expected.


def pages(only):
    out = []
    for d in ('', 'blog/'):
        for f in sorted(os.listdir(os.path.join(ROOT, d or '.'))):
            if f.endswith('.html'):
                name = d + f[:-5]
                if name not in SKIP and (not only or name in only or f[:-5] in only):
                    out.append(name)
    return out


def tidy(s):
    s = re.sub(r'[ \t]*\n\s*', '\n', s)
    s = re.sub(r' {2,}', ' ', s)
    empty = re.compile(r'<(p|li|ul|ol|section|h[1-6]|figure|aside|nav|header|footer|article|main|strong|em|b|i|dl|dt|dd|blockquote|figcaption|summary|details)>\s*</\1>')
    while True:
        n = empty.sub('', s)
        if n == s:
            break
        s = n
    return s.strip()


def render(port, name, prof):
    url = 'http://127.0.0.1:%d/%s?__prerender=1' % (port, '' if name == 'index' else name)
    dom = subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + prof,
                          '--virtual-time-budget=25000', '--window-size=1366,900', '--dump-dom', url],
                         capture_output=True, text=True, timeout=120).stdout
    m = re.search(r'data-njsc-out="([^"]*)"', dom)
    if not m:
        return None
    return tidy(base64.b64decode(html.unescape(m.group(1))).decode('utf-8'))


def write(name, body):
    path = os.path.join(ROOT, name + '.html')
    src = open(path, encoding='utf-8').read()
    block = (START + '<style>.njsc-js #njsc-ssr{display:none}</style>'
             '<script>document.documentElement.classList.add("njsc-js");document.addEventListener("DOMContentLoaded",function(){var s=document.getElementById("njsc-ssr");if(s)s.parentNode.removeChild(s)})</script>\n'
             '<div id="njsc-ssr">\n' + body + '\n</div>\n' + END + '\n')
    if START in src:
        src = re.sub(re.escape(START) + r'[\s\S]*?' + re.escape(END) + r'\n?', lambda _: block, src, count=1)
    else:
        i = src.find('<x-dc>')
        if i < 0:
            raise SystemExit(name + ': no <x-dc> block found')
        src = src[:i] + block + src[i:]
    open(path, 'w', encoding='utf-8').write(src)


def main():
    os.chdir(ROOT)
    s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
    srv = Server(('127.0.0.1', port), functools.partial(Handler, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    prof = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'njsc-prerender-chrome')
    failed = []
    for name in pages(set(sys.argv[1:])):
        body = render(port, name, prof)
        if not body or '<h1>' not in body:  # each page must render exactly one H1
            failed.append(name); print('FAILED', name); continue
        write(name, body)
        h1 = re.sub('<[^>]+>', '', re.search(r'<h1>(.*?)</h1>', body, re.S).group(1)).strip()
        print('%-45s %6d bytes  H1: %s' % (name, len(body), h1[:60]))
    srv.shutdown()
    if failed:
        raise SystemExit('Failed: ' + ', '.join(failed))


if __name__ == '__main__':
    main()
