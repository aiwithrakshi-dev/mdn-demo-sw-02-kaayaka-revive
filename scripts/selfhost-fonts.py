from pathlib import Path
import re
import urllib.request
root=Path('/home/ubuntu/kaayaka/client')
index=root/'index.html'
html=index.read_text()
match=re.search(r'<link\s+href="(https://fonts\.googleapis\.com/[^\"]+)"\s+rel="stylesheet"\s*/>',html)
if not match:
    print('Font stylesheet already local or absent')
    raise SystemExit(0)
url=match.group(1)
req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36'})
css=urllib.request.urlopen(req,timeout=30).read().decode()
folder=root/'public/fonts';folder.mkdir(exist_ok=True)
urls=list(dict.fromkeys(re.findall(r'url\((https://[^)]+)\)',css)))
for i,source in enumerate(urls):
    extension='.woff2' if '.woff2' in source else '.woff' if '.woff' in source else '.ttf'
    filename=f'kaayaka-font-{i}{extension}'
    payload=urllib.request.urlopen(source,timeout=30).read()
    (folder/filename).write_bytes(payload)
    css=css.replace(source,'/fonts/'+filename)
    print(filename,len(payload),flush=True)
(folder/'fonts.css').write_text(css+'\n')
(folder/'SOURCE.md').write_text('# Bundled typography\n\nThe original Manrope, Noto Sans Kannada and Noto Sans Devanagari font files are bundled unchanged from the Google Fonts stylesheet already used by this app. Self-hosting avoids runtime third-party font requests.\n\nSource stylesheet: '+url+'\n\nFont copyright and license metadata remain embedded in the unchanged font files.\n')
html=html[:match.start()]+'<link href="/fonts/fonts.css" rel="stylesheet" />'+html[match.end():]
html=re.sub(r'\s*<link rel="preconnect" href="https://fonts\.(?:googleapis|gstatic)\.com"(?: crossorigin)?\s*/>','',html)
index.write_text(html)
print('Bundled',len(urls),'font subsets',flush=True)
