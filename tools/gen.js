// Generates scalable VectorDrawable icons, appfilter.xml and drawable.xml.
const fs=require('fs'),path=require('path'),si=require('simple-icons'),mdi=require('@mdi/js');
const ROOT=path.resolve(__dirname,'..'),apps=JSON.parse(fs.readFileSync(path.join(__dirname,'apps.json'),'utf8'));
const SIZE=256,RADIUS=72,GLYPH_BOX=.54;
const PALETTES={lavender:{top:'#F3F1FB',glyph:'#5C5B9C'},rose:{top:'#FCEEEC',glyph:'#B85A6C'}};
function glyphPath(src){const [kind,key]=src.split(':');const lib=kind==='si'?si:mdi;const v=lib[key];if(!v)throw Error('Unknown glyph '+src);return kind==='si'?v.path:v;}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
function roundedRect(w,h,r){return 'M '+r+',0 H '+(w-r)+' A '+r+','+r+' 0 0 1 '+w+','+r+' V '+(h-r)+' A '+r+','+r+' 0 0 1 '+(w-r)+','+h+' H '+r+' A '+r+','+r+' 0 0 1 0,'+(h-r)+' V '+r+' A '+r+','+r+' 0 0 1 '+r+',0 Z';}
function vectorXml(d,withTile){const scale=SIZE*GLYPH_BOX/24,offset=(SIZE-24*scale)/2;return '<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="256dp" android:height="256dp" android:viewportWidth="256" android:viewportHeight="256">\n'+(withTile?'<path android:fillColor="@color/czr_tile" android:pathData="'+roundedRect(SIZE,SIZE,RADIUS)+'"/>\n':'')+'<group android:scaleX="'+scale+'" android:scaleY="'+scale+'" android:translateX="'+offset+'" android:translateY="'+offset+'"><path android:fillColor="@color/czr_glyph" android:pathData="'+esc(d)+'"/></group>\n</vector>\n';}
const xmlDir=path.join(ROOT,'app/src/main/res/xml'),drawableDir=path.join(ROOT,'app/src/main/res/drawable');fs.mkdirSync(xmlDir,{recursive:true});fs.mkdirSync(drawableDir,{recursive:true});
for(const a of apps){const d=glyphPath(a.src);fs.writeFileSync(path.join(drawableDir,'czr_'+a.name+'.xml'),vectorXml(d,true));fs.writeFileSync(path.join(drawableDir,'czr_'+a.name+'_mono.xml'),vectorXml(d,false));}
for(const [flavor,p] of Object.entries(PALETTES)){
 const dir=path.join(ROOT,'app/src',flavor,'res/values');fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'colors.xml'),'<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="czr_tile">'+p.top+'</color><color name="czr_glyph">'+p.glyph+'</color></resources>\n');
}
const escComp=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
let af='<?xml version="1.0" encoding="utf-8"?>\n<resources>\n';
for(const a of apps)for(const c of a.components)af+='    <item component="ComponentInfo{'+escComp(c)+'}" drawable="czr_'+a.name+'" />\n';
af+='</resources>\n';fs.writeFileSync(path.join(xmlDir,'appfilter.xml'),af);
let dr='<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <version>2</version>\n    <category title="All" />\n';
for(const a of apps)dr+='    <item drawable="czr_'+a.name+'" />\n';
dr+='</resources>\n';fs.writeFileSync(path.join(xmlDir,'drawable.xml'),dr);
let gm='<?xml version="1.0" encoding="utf-8"?>\n<icons>\n';
for(const a of apps)for(const c of a.components)gm+='    <icon drawable="@drawable/czr_'+a.name+'_mono" package="'+escComp(c.split('/')[0])+'" name="'+escComp(a.name)+'" />\n';
gm+='</icons>\n';fs.writeFileSync(path.join(xmlDir,'grayscale_icon_map.xml'),gm);
console.log('ČEZAR vector icons: '+apps.length+', components: '+apps.reduce((n,a)=>n+a.components.length,0));
