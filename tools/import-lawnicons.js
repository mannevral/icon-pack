const fs=require('fs'),path=require('path');
const {Resvg}=require('@resvg/resvg-js');
const ROOT=path.resolve(__dirname,'..'), UP=path.join(__dirname,'lawnicons'), SVG=path.join(UP,'svgs');
const af=path.join(UP,'app/assets/appfilter.xml');
if(!fs.existsSync(af)||!fs.existsSync(SVG)) throw Error('Pinned Lawnicons checkout missing');
const read=p=>fs.readFileSync(p,'utf8');
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const attr=(tag,key)=>{const m=tag.match(new RegExp('\\b'+key+'="([^"]*)"'));return m?m[1].replace(/&amp;/g,'&').replace(/&quot;/g,'"'):null};
let own=read(path.join(ROOT,'app/src/main/res/xml/appfilter.xml'));
own=own.replace(/^\s*<iconback[^>]*\/>\s*$/gm,'').replace(/^\s*<iconmask[^>]*\/>\s*$/gm,'').replace(/^\s*<iconupon[^>]*\/>\s*$/gm,'').replace(/^\s*<scale[^>]*\/>\s*$/gm,'');
const ownSet=new Set([...own.matchAll(/component="ComponentInfo[{]([^}]+)[}]"/g)].map(m=>m[1]));
const mappings=new Map();
for(const match of read(af).matchAll(/<item[^>]*\/>/g)){
  const tag=match[0];
  if(attr(tag,'drawableIgnore')==='true') continue;
  const component=attr(tag,'component'), drawable=attr(tag,'drawable'), name=attr(tag,'name')||drawable;
  if(!component||!drawable||ownSet.has(component)||!fs.existsSync(path.join(SVG,drawable+'.svg'))) continue;
  if(!mappings.has(component)) mappings.set(component,{component,drawable,name});
}
const byResource=new Map();
for(const item of mappings.values()){
  item.resource='lawn_'+item.drawable.replace(/[^a-zA-Z0-9_]/g,'_').toLowerCase();
  if(!byResource.has(item.resource)) byResource.set(item.resource,item.drawable);
}
const successful=new Set();
let failed=0;
for(const [resource,filename] of byResource){
  let svg=read(path.join(SVG,filename+'.svg'));
  svg=svg.replace(/(fill|stroke)="(?!none|url\()[^"]*"/gi,'$1="#FFFFFF"');
  svg=svg.replace(/(fill|stroke):\s*(?!none|url\()[^;}"']+/gi,'$1:#FFFFFF');
  svg=svg.replace(/currentColor/gi,'#FFFFFF');
  try{
    const png=new Resvg(svg,{fitTo:{mode:'width',value:128}}).render().asPng();
    for(const flavor of ['lavender','rose']){
      const dir=path.join(ROOT,'app/src',flavor,'res/drawable-nodpi');
      fs.mkdirSync(dir,{recursive:true});
      fs.writeFileSync(path.join(dir,resource+'.png'),png);
    }
    successful.add(resource);
  }catch(error){failed++;console.warn('Skipped SVG',filename,error.message);}
}
const extraFile=path.join(__dirname,'generated-apps.json');
const extras=fs.existsSync(extraFile)?JSON.parse(read(extraFile)):[];
for(const item of extras){
  const resource='czr_custom_'+item.name;
  const source=path.join(__dirname,'generated-icons',resource+'.png');
  if(!fs.existsSync(source)) continue;
  for(const flavor of ['lavender','rose']){
    const dir=path.join(ROOT,'app/src',flavor,'res/drawable-nodpi');
    fs.mkdirSync(dir,{recursive:true});
    fs.copyFileSync(source,path.join(dir,resource+'.png'));
  }
  successful.add(resource);
  for(const component of item.components||[]){
    if(!ownSet.has(component)) mappings.set(component,{component,resource,name:item.label||item.name});
  }
}
let appfilter=own.replace(/<\/resources>\s*$/,'');
for(const item of mappings.values()){
  item.resource=item.resource||('lawn_'+item.drawable.replace(/[^a-zA-Z0-9_]/g,'_').toLowerCase());
  if(successful.has(item.resource)) appfilter+='    <item component="ComponentInfo{'+esc(item.component)+'}" drawable="'+item.resource+'" />\n';
}
appfilter+='</resources>\n';
fs.writeFileSync(path.join(ROOT,'app/src/main/res/xml/appfilter.xml'),appfilter);
let iconMap='<?xml version="1.0" encoding="utf-8"?>\n<icons>\n';
for(const item of mappings.values()){
  item.resource=item.resource||('lawn_'+item.drawable.replace(/[^a-zA-Z0-9_]/g,'_').toLowerCase());
  if(successful.has(item.resource)) iconMap+='    <icon drawable="@drawable/'+item.resource+'" package="'+esc(item.component.split('/')[0])+'" name="'+esc(item.name)+'" />\n';
}
iconMap+='</icons>\n';
fs.writeFileSync(path.join(ROOT,'app/src/main/res/xml/grayscale_icon_map.xml'),iconMap);
let drawableXml=read(path.join(ROOT,'app/src/main/res/xml/drawable.xml')).replace(/<\/resources>\s*$/,'');
for(const resource of successful) drawableXml+='    <item drawable="'+resource+'" />\n';
drawableXml+='</resources>\n';
fs.writeFileSync(path.join(ROOT,'app/src/main/res/xml/drawable.xml'),drawableXml);
fs.mkdirSync(path.join(ROOT,'app/src/main/assets'),{recursive:true});
fs.copyFileSync(path.join(UP,'LICENSE'),path.join(ROOT,'app/src/main/assets/lawnicons-LICENSE.txt'));
const vectorInput=path.join(ROOT,'app/build/generated/lawnicons-svg-input');
fs.mkdirSync(vectorInput,{recursive:true});
const vectorEntries=[];
for(const [resource,filename] of byResource){
  if(!successful.has(resource)) continue;
  fs.copyFileSync(path.join(SVG,filename+'.svg'),path.join(vectorInput,resource+'.svg'));
  vectorEntries.push({resource});
}
fs.writeFileSync(path.join(__dirname,'lawnicons-vector-map.json'),JSON.stringify(vectorEntries));
console.log('Lawnicons SVGs converted='+byResource.size+' successful='+successful.size+' skipped='+failed+' mapped components='+mappings.size);
