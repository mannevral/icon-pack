#!/usr/bin/env python3
"""Trace exported app icon silhouettes into scalable SVGs for the ČEZAR vector pipeline."""
import json,re,zipfile
from io import BytesIO
from pathlib import Path
from PIL import Image,ImageChops
import vtracer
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
  for entry in json.loads(z.read('manifest.json')):
   package,activity,icon=entry.get('package'),entry.get('activity'),entry.get('icon')
   if not package or not activity or icon not in names:
    print('SKIP malformed entry:',entry)
    continue
   try:
    im=Image.open(BytesIO(z.read(icon))).convert('RGBA')
    im.thumbnail((160,160),Image.Resampling.LANCZOS)
    alpha=im.getchannel('A')
    corner=im.getpixel((0,0))
    if corner[3]>0:
     bg=Image.new('RGB',im.size,corner[:3])
     delta=ImageChops.difference(im.convert('RGB'),bg).convert('L')
     alpha=ImageChops.multiply(alpha,delta.point(lambda value:0 if value<28 else 255))
    mask=Image.new('RGBA',im.size,(0,0,0,0))
    mask.putalpha(alpha)
    key=safe(package)
    png=OUT/('custom_'+key+'.png')
    svg=OUT/('custom_'+key+'.svg')
    mask.save(png)
    vtracer.convert_image_to_svg_py(str(png),str(svg),colormode='binary',hierarchical='stacked',mode='spline',filter_speckle=4)
    if key not in by_package:
     by_package[key]={'name':key,'label':entry.get('label') or package,'components':[]}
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
  item['components']=[component for component in item['components'] if component not in known]
  if item['components']:
   existing.append(item)
   known.update(item['components'])
 target.write_text(json.dumps(existing,ensure_ascii=False,indent=2)+'\n')
print('Vectorized app packages:',len(by_package))
