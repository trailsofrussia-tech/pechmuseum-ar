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
for pattern in ('kamenka-audioguide-v*.m4a', 'archive-fire-audioguide-v*.m4a', 'glinobitnaya-audioguide-v*.m4a', 'belaya-audioguide-v*.m4a', 'gollandka-audioguide-v*.m4a', 'burzhuyka-audioguide-v*.m4a'):
    for recording in Path('.').glob(pattern):
        shutil.copyfile(recording, audio / recording.name)
video = site / 'assets' / 'video'
video.mkdir(parents=True, exist_ok=True)
for pattern in ('archive-instruction-v*.mp4', 'archive-instruction-v*.jpg', 'kamenka-fire-v1.mp4', 'kamenka-fire-v1.jpg'):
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
for module in ('zones', 'scene-data', 'archive-instruction', 'belaya-scan', 'exhibit-audio', 'glinobitnaya-collection', 'model-collection', 'food-collection'):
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
