#!/usr/bin/env python3
"""Convert app-icon export ZIPs in tools/incoming into ČEZAR monochrome glyphs."""
import json,re,zipfile
from io import BytesIO
from pathlib import Path
from PIL import Image,ImageChops
ROOT=Path(__file__).resolve().parent
IN=ROOT/'incoming'
OUT=ROOT/'generated-icons'
OUT.mkdir(exist_ok=True)
def safe(s):
    return re.sub(r'[^a-z0-9_]+','_',s.lower()).strip('_')[:48] or 'app'
by_package={}
for archive in sorted(IN.glob('*.zip')):
    with zipfile.ZipFile(archive) as z:
        names=set(z.namelist())
        if 'manifest.json' not in names:
            print('SKIP',archive.name,'manifest missing')
            continue
        for e in json.loads(z.read('manifest.json')):
            package,activity,icon=e.get('package'),e.get('activity'),e.get('icon')
            if not package or not activity or icon not in names:
                print('SKIP malformed entry:',e)
                continue
            try:
                im=Image.open(BytesIO(z.read(icon))).convert('RGBA')
                im.thumbnail((88,88),Image.Resampling.LANCZOS)
                alpha=im.getchannel('A')
                corner=im.getpixel((0,0))
                # Transparent source backgrounds already have a correct alpha mask;
                # only remove a sampled background when the corner is opaque.
                if corner[3] > 0:
                    bg=Image.new('RGB',im.size,corner[:3])
                    delta=ImageChops.difference(im.convert('RGB'),bg).convert('L')
                    foreground=delta.point(lambda value: 0 if value<28 else 255)
                    alpha=ImageChops.multiply(alpha,foreground)
                glyph=Image.new('RGBA',im.size,(255,255,255,0))
                glyph.putalpha(alpha)
                canvas=Image.new('RGBA',(128,128),(0,0,0,0))
                canvas.alpha_composite(glyph,((128-im.width)//2,(128-im.height)//2))
                key=safe(package)
                canvas.save(OUT/('czr_custom_'+key+'.png'),optimize=True)
                if key not in by_package:
                    by_package[key]={'name':key,'label':e.get('label') or package,'components':[]}
                component=package+'/'+activity
                if component not in by_package[key]['components']:
                    by_package[key]['components'].append(component)
            except Exception as exc:
                print('SKIP',package,str(exc))
if by_package:
    target=ROOT/'generated-apps.json'
    existing=json.loads(target.read_text()) if target.exists() else []
    known={component for item in existing for component in item.get('components',[])}
    for item in by_package.values():
        item['components']=[c for c in item['components'] if c not in known]
        if item['components']:
            existing.append(item)
            known.update(item['components'])
    target.write_text(json.dumps(existing,ensure_ascii=False,indent=2)+'\n')
print('Stylized app packages:',len(by_package))
