#!/usr/bin/env python3
"""Process exported app-icon ZIPs in tools/incoming into transparent ČEZAR glyphs."""
import json,re,zipfile
from pathlib import Path
from PIL import Image,ImageOps,ImageChops
ROOT=Path(__file__).resolve().parent; IN=ROOT/'incoming'; OUT=ROOT/'generated-icons'; OUT.mkdir(exist_ok=True)
def safe(s): return re.sub(r'[^a-z0-9_]+','_',s.lower()).strip('_')[:48] or 'app'
items=[]
for archive in sorted(IN.glob('*.zip')):
    with zipfile.ZipFile(archive) as z:
        names=set(z.namelist())
        if 'manifest.json' not in names: print('SKIP',archive.name,'manifest missing'); continue
        for e in json.loads(z.read('manifest.json')):
            p,a,icon=e.get('package'),e.get('activity'),e.get('icon')
            if not p or not a or icon not in names: print('SKIP malformed entry',e); continue
            try:
                from io import BytesIO
                im=Image.open(BytesIO(z.read(icon))).convert('RGBA'); im.thumbnail((88,88),Image.Resampling.LANCZOS)
                alpha=im.getchannel('A'); gray=ImageOps.grayscale(im.convert('RGB'))
                # Preserve silhouette and make the glyph a single tintable white layer.
                alpha=ImageChops.multiply(alpha,gray.point(lambda v: 255 if v<248 else 0))
                glyph=Image.new('RGBA',im.size,(255,255,255,0)); glyph.putalpha(alpha)
                canvas=Image.new('RGBA',(128,128),(0,0,0,0)); canvas.alpha_composite(glyph,((128-im.width)//2,(128-im.height)//2))
                key=safe(p); canvas.save(OUT/('czr_custom_'+key+'.png'),optimize=True)
                items.append({'name':key,'label':e.get('label') or p,'components':[p+'/'+a]})
            except Exception as ex: print('SKIP',p,str(ex))
if items:
    f=ROOT/'generated-apps.json'; old=json.loads(f.read_text()) if f.exists() else []
    known={c for x in old for c in x.get('components',[])}
    for x in items:
        x['components']=[c for c in x['components'] if c not in known]
        if x['components']: old.append(x); known.update(x['components'])
    f.write_text(json.dumps(old,ensure_ascii=False,indent=2)+'\\n')
print('Stylized app icons:',len(items))
