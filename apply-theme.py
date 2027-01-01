"""Apply a small presentation layer without uploading the unchanged model archive."""
from pathlib import Path
import shutil
import sys
import re

site = Path(sys.argv[1])
revision = sys.argv[2]
shutil.copyfile('graphite.css', site / 'graphite.css')
shutil.copyfile('archive-seal.png', site / 'archive-seal.png')
shutil.copyfile('embed-bridge.js', site / 'embed-bridge.js')
from zipfile import ZipFile
posters = site / 'assets' / 'posters'
posters.mkdir(parents=True, exist_ok=True)
with ZipFile('posters.zip') as archive:
    for name in archive.namelist():
        if re.fullmatch(r'[a-z0-9-]+[.]jpg', name):
            (posters / name).write_bytes(archive.read(name))
for name in ('viewer-support.js', 'app.js', 'archive-instruction.js', 'belaya-scan.js', 'burzhuyka-collection.js', 'exhibit-hotspots.js', 'exhibit-audio.js', 'glinobitnaya-collection.js', 'model-collection.js', 'food-collection.js', 'zones.js', 'scene-data.js'):
    if Path(name).exists():
        shutil.copyfile(name, site / name)
audio = site / 'assets' / 'audio'
audio.mkdir(parents=True, exist_ok=True)
for pattern in ('kamenka-audioguide-v*.m4a', 'archive-fire-audioguide-v*.m4a', 'glinobitnaya-audioguide-v*.m4a', 'kurnaya-audioguide-v*.m4a', 'belaya-audioguide-v*.m4a', 'gollandka-audioguide-v*.m4a', 'burzhuyka-audioguide-v*.m4a', 'ugol-pechnika-audioguide-v*.m4a'):
    for recording in Path('.').glob(pattern):
        shutil.copyfile(recording, audio / recording.name)
video = site / 'assets' / 'video'
video.mkdir(parents=True, exist_ok=True)
for pattern in ('burzhuyka-city-v1.jpg','burzhuyka-city-v1.mp4','kurnaya-bath-v2.jpg','kurnaya-bath-v2.mp4','ugol-pechnika-brick-v2.jpg','ugol-pechnika-brick-v2.mp4', 'archive-instruction-v*.mp4', 'archive-instruction-v*.jpg', 'kamenka-fire-v1.mp4', 'kamenka-fire-v1.jpg', 'glinobitnaya-clay-v1.mp4', 'glinobitnaya-clay-v1.jpg', 'gollandka-flues-v1.mp4', 'gollandka-flues-v1.jpg', 'belaya-chimney-v4.mp4', 'belaya-chimney-v4.jpg'):
    for media in Path('.').glob(pattern):
        shutil.copyfile(media, video / media.name)
scan = site / 'assets' / 'belaya-scan'
scan.mkdir(parents=True, exist_ok=True)
for pattern in ('belaya-scan-*-v*.webp', 'belaya-scan-*-v*.glb'):
    for media in Path('.').glob(pattern):
        shutil.copyfile(media, scan / media.name)
for zone in ('burzhuyka', 'ugol-pechnika', 'belaya', 'glinobitnaya', 'food', 'bruniquel', 'stages'):
    collection = site / 'assets' / f'{zone}-collection'
    collection.mkdir(parents=True, exist_ok=True)
    for model in Path('.').glob(f'{zone}-*-v*.glb'):
        shutil.copyfile(model, collection / model.name)
app = site / 'app.js'
code = app.read_text()
code = re.sub(r"(from './burzhuyka-collection\.js)(?:\?[^']*)?(')", rf'\1?v={revision}\2', code)
code = re.sub(r"(from './exhibit-hotspots\.js)(?:\?[^']*)?(')", rf'\1?v={revision}\2', code)
for module in ('journey', 'zones', 'scene-data', 'archive-instruction', 'belaya-scan', 'exhibit-audio', 'glinobitnaya-collection', 'model-collection', 'food-collection'):
    code = re.sub(r"(from './" + module + r"\.js)(?:\?[^']*)?(')", rf'\1?v={revision}\2', code)
code = code.replace("$('viewer-badge').textContent=s.badge;", "$('viewer-badge').textContent=id==='kamenka'?'Жилище пещерного человека':zone.title;")
app.write_text(code)
glina = site / 'glinobitnaya-collection.js'
if glina.exists():
    code = glina.read_text()
    code = re.sub(r"(from './model-collection\.js)(?:\?[^']*)?(')", rf'\1?v={revision}\2', code)
    glina.write_text(code)
for name in ('app.js', 'model-collection.js', 'belaya-scan.js'):
    module = site / name
    module.write_text(module.read_text().replace("from './viewer-support.js'", f"from './viewer-support.js?v={revision}'"))
archive = site / 'archive-fire'
archive.mkdir(parents=True, exist_ok=True)
archive.joinpath('index.html').write_text(site.joinpath('kamenka/index.html').read_text().replace('<title>Каменка · Живая печь</title>', '<title>Архив огня · Живая печь</title>'))
for html in site.rglob('index.html'):
    prefix = './' if html.parent == site else '../'
    text = html.read_text()
    text = re.sub(r'<div class="learning-card">.*?<a class="source-peek".*?</a>', '', text, flags=re.S)
    text = re.sub(r'<section class="evidence".*?</section>', '', text, flags=re.S)
    text = re.sub(r'<a href="#evidence".*?</a>|<dialog id="photo-dialog".*?</dialog>', '', text, flags=re.S)
    text = text.replace(' с историческими источниками.', '.').replace('Полный 3D-просмотр и источники доступны на странице.', 'Модель можно рассмотреть на странице.')
    text = text.replace(' Поясняющие анимации и источники смотрите на странице.', '').replace('Можно продолжить знакомство по фотографиям и источникам ниже.', 'Попробуйте ещё раз.')
    text = text.replace('aria-label="Семь разделов выставки"', 'aria-label="Разделы выставки"')
    text = text.replace('class="story" aria-labelledby="scene-title"', 'class="story"')
    text = re.sub(r'(<section class="story"[^>]*>.*?</section>)(\s*)(<section class="viewer-panel"[^>]*>.*?</section>)', r'\3\2\1', text, flags=re.S)
    text = re.sub(r'(<script type="module" src="[^"]*app\.js)(?:\?[^"]*)?("></script>)', rf'\1?v={revision}\2', text)
    text = re.sub(r'<link rel="stylesheet" href="[^"]*graphite\.css[^\"]*">\s*', '', text)
    text = re.sub(r'<script defer src="[^"]*embed-bridge\.js[^\"]*"></script>\s*', '', text)
    text = text.replace('<meta name="theme-color" content="#f4f0e8">', '<meta name="theme-color" content="#1b1d21">')
    text = text.replace('</head>', f'<link rel="stylesheet" href="{prefix}graphite.css?v={revision}">\n<script defer src="{prefix}embed-bridge.js?v={revision}"></script>\n</head>')
    text = re.sub(r"<!-- archive-start -->.*?<!-- /archive-start -->\s*", "", text, flags=re.S)
    if html.parent in (site, archive):
        text = text.replace("<body>", "<body>\n" + '<!-- archive-start -->\n<div id="archive-start" hidden>\n <div class="start-back" aria-hidden="true"></div>\n <div class="start-stage">\n  <div class="start-brand" aria-hidden="true"><span>МУЗЕЙ ПЕЧИ</span></div>\n  <div class="start-device" aria-hidden="true">\n   <svg class="start-track" viewBox="-160 -160 320 320" fill="none" stroke="currentColor">\n    <g stroke-width=".7">\n     <circle r="144" opacity=".25"/><circle r="123" opacity=".32"/>\n     <path d="M-154 0H-105M105 0H154M0-154V-106M0 106V154" opacity=".75"/>\n     <path d="M-114-114l37 37M77 77l37 37M-114 114l37-37M77-77l37-37" opacity=".25"/>\n    </g>\n    <circle r="133" opacity=".54" stroke-width="4" stroke-dasharray=".8 6.164"/>\n    <circle r="133" opacity=".82" stroke-width="9" stroke-dasharray="1 33.82"/>\n    <g stroke-width="1.3">\n     <path d="M-4-144l4-7 4 7-4 7zM-4 144l4-7 4 7-4 7zM144-4l7 4-7 4-7-4zM-144-4l7 4-7 4-7-4z" fill="#17181d"/>\n     <circle r="144" stroke-dasharray="81 145.195" stroke-dashoffset="-72"/>\n    </g>\n   </svg>\n   <div class="archive-dial"><i></i><i></i><i></i></div>\n  </div>\n  <div class="start-caption" role="status">\n   <strong>Архив огня</strong>\n   <span class="start-signal" aria-hidden="true"></span>\n   <span class="start-status">Загрузка</span>\n  </div>\n </div>\n</div>\n<script>\n(()=>{\n const splash=document.getElementById(\'archive-start\');\n const scene=new URLSearchParams(location.search).get(\'scene\');\n let still=matchMedia(\'(prefers-reduced-motion: reduce)\').matches;\n try{still=still||localStorage.getItem(\'pech:still-sky\')===\'true\'}catch{}\n if((scene&&scene!==\'archive-fire\')||still){splash.remove();return}\n splash.startedAt=performance.now();\n const img=new Image();\n img.fetchPriority=\'high\';\n img.src=new URL(\'archive-seal.png?v=46\',document.querySelector(\'link[href*="graphite.css"]\').href);\n splash.art=img;\n // The height of an embedded document and the visible part of it can differ.\n // Establish one launch position. Subsequent host layout messages must not move it.\n splash.anchor=new Promise(resolve=>{\n  let fallback;\n  function show(y,height){\n   removeEventListener(\'message\',viewport);\n   clearTimeout(fallback);\n   if(splash.isConnected){\n    splash.style.setProperty(\'--opening-height\',height+\'px\');\n    splash.querySelector(\'.start-stage\').style.top=y+\'px\';\n    splash.hidden=false;\n    splash.startedAt=performance.now();\n   }\n   resolve();\n  }\n  function viewport(e){\n   if(e.source!==parent||e.data?.type!==\'pech-ar:viewport\')return;\n   if(document.referrer&&e.origin!==new URL(document.referrer).origin)return;\n   const {start,end}=e.data;\n   if(Number.isFinite(start)&&Number.isFinite(end)&&start>=0&&end-start>180)\n    show((start+end)/2,end-start);\n  }\n  if(parent===window){show(Math.min(innerHeight/2,420),innerHeight);return}\n  splash.hidden=false;\n  splash.classList.add(\'await-host\');\n  addEventListener(\'message\',viewport);\n  fallback=setTimeout(()=>show(Math.min(innerHeight/2,395),Math.min(innerHeight,790)),220);\n });\n splash.anchor.then(()=>splash.classList.remove(\'await-host\'));\n splash.guard=setTimeout(()=>splash.remove(),8000);\n})();\n</script>\n<!-- /archive-start -->\n', 1)
    html.write_text(text)
print('Graphite theme and natural iframe height applied to all exhibition pages')

for font_asset in ('science-gothic-500.ttf','literata-400.ttf','science-gothic-OFL.txt','literata-OFL.txt'):
    shutil.copyfile(font_asset, site / font_asset)
for name in ('missions.js','journey.js','guide-sw.js'):
    shutil.copyfile(name,site/name)
fast=site/'assets'/'fast'
fast.mkdir(parents=True,exist_ok=True)
for path in sorted(Path('.').glob('fast42-*.zip')):
    with ZipFile(path) as archive:
        for name in archive.namelist():
            if re.fullmatch(r'[a-z0-9-]+[.]glb',name):
                (fast/name).write_bytes(archive.read(name))
if len(list(fast.glob('*.glb'))) != 43:
    raise ValueError('Missing mobile models')
