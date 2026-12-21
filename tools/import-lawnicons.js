const fs=require('fs'),path=require('path'); const {Resvg}=require('@resvg/resvg-js');
const ROOT=path.resolve(__dirname,'..'), UP=path.join(__dirname,'lawnicons'), SVG=path.join(UP,'svgs');
const af=path.join(UP,'app/assets/appfilter.xml');
if(!fs.existsSync(af)||!fs.existsSync(SVG)) throw Error('Pinned Lawnicons checkout missing');
const read=p=>fs.readFileSync(p,'utf8'), esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const attr=(t,k)=>{const m=t.match(new RegExp('\\b'+k+'="([^"]*)"'));return m?m[1].replace(/&amp;/g,'&').replace(/&quot;/g,'"'):null};
const own=read(path.join(ROOT,'app/src/main/res/xml/appfilter.xml'));
const ownSet=new Set([...own.matchAll(/component="ComponentInfo\\{([^}]+)\\}"/g)].map(m=>m[1]));
const map=new Map();
for(const m of read(af).matchAll(/<item\\b[^>]*\\/>/g)){const t=m[0];if(attr(t,'drawableIgnore')==='true')continue;const c=attr(t,'component'),d=attr(t,'drawable'),n=attr(t,'name')||d;if(!c||!d||ownSet.has(c)||!fs.existsSync(path.join(SVG,d+'.svg')))continue;if(!map.has(c))map.set(c,{component:c,drawable:d,name:n});}
const used=new Map();for(const x of map.values()){x.resource='lawn_'+x.drawable.replace(/[^a-zA-Z0-9_]/g,'_').toLowerCase();if(!used.has(x.resource))used.set(x.resource,x.drawable);}
let converted=0,failed=0;for(const [res,d] of used){let svg=read(path.join(SVG,d+'.svg')).replace(/(fill|stroke)="(?!none|url\\()[^"]*"/gi,'$1="#FFFFFF"').replace(/(fill|stroke):\\s*(?!none|url\\()[^;}"']+/gi,'$1:#FFFFFF').replace(/currentColor/gi,'#FFFFFF');try{const png=new Resvg(svg,{fitTo:{mode:'width',value:128}}).render().asPng();for(const flavor of ['lavender','rose']){const dir=path.join(ROOT,'app/src',flavor,'res/drawable-nodpi');fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,res+'.png'),png);}converted++;}catch(e){failed++;}}
const extraPath=path.join(__dirname,'generated-apps.json'),extra=fs.existsSync(extraPath)?JSON.parse(read(extraPath)):[];
for(const x of extra){const res='czr_custom_'+x.name,src=path.join(__dirname,'generated-icons',res+'.png');if(!fs.existsSync(src))continue;for(const f of ['lavender','rose']){const dir=path.join(ROOT,'app/src',f,'res/drawable-nodpi');fs.mkdirSync(dir,{recursive:true});fs.copyFileSync(src,path.join(dir,res+'.png'));}for(const c of x.components||[])if(!ownSet.has(c))map.set(c,{component:c,resource:res,name:x.label||x.name});}
let app=own.replace(/<\\/resources>\\s*$/,'');for(const x of map.values())app+='    <item component="ComponentInfo{'+esc(x.component)+'}" drawable="'+x.resource+'" />\\n';app+='</resources>\\n';fs.writeFileSync(path.join(ROOT,'app/src/main/res/xml/appfilter.xml'),app);
let icons='<?xml version="1.0" encoding="utf-8"?>\\n<icons>\\n';for(const x of map.values())icons+='    <icon drawable="@drawable/'+x.resource+'" package="'+esc(x.component.split('/')[0])+'" name="'+esc(x.name)+'" />\\n';icons+='</icons>\\n';fs.writeFileSync(path.join(ROOT,'app/src/main/res/xml/grayscale_icon_map.xml'),icons);
let dr=read(path.join(ROOT,'app/src/main/res/xml/drawable.xml')).replace(/<\\/resources>\\s*$/,'');for(const res of used.keys())dr+='    <item drawable="'+res+'" />\\n';for(const x of extra)dr+='    <item drawable="czr_custom_'+x.name+'" />\\n';dr+='</resources>\\n';fs.writeFileSync(path.join(ROOT,'app/src/main/res/xml/drawable.xml'),dr);
fs.mkdirSync(path.join(ROOT,'app/src/main/assets'),{recursive:true});fs.copyFileSync(path.join(UP,'LICENSE'),path.join(ROOT,'app/src/main/assets/lawnicons-LICENSE.txt'));
console.log('Lawnicons converted='+converted+' skipped='+failed+' extra components='+map.size);
