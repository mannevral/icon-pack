const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..'),UP=path.join(__dirname,'lawnicons'),SVG=path.join(UP,'svgs');
const af=path.join(UP,'app/assets/appfilter.xml');
if(!fs.existsSync(af)||!fs.existsSync(SVG))throw Error('Pinned Lawnicons checkout missing');
const read=p=>fs.readFileSync(p,'utf8'),esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const attr=(tag,key)=>{const m=tag.match(new RegExp('\\b'+key+'="([^"]*)"'));return m?m[1].replace(/&amp;/g,'&').replace(/&quot;/g,'"'):null};
// Upstream Lawnicons may already wrap component values in ComponentInfo{...}.
// Store only package/class internally; the writer below adds exactly one wrapper.
const normalizeComponent=value=>{const m=value&&value.match(/^ComponentInfo\{(.+)\}$/);return m?m[1]:value};
const own=read(path.join(ROOT,'app/src/main/res/xml/appfilter.xml'));
const ownSet=new Set([...own.matchAll(/component="ComponentInfo[{]([^}]+)[}]"/g)].map(m=>m[1]));
const mappings=new Map(),resources=new Map(),input=path.join(ROOT,'app/build/generated/lawnicons-svg-input');
fs.mkdirSync(input,{recursive:true});let rejected=0;
for(const m of read(af).matchAll(/<item[^>]*\/>/g)){
 const tag=m[0],component=normalizeComponent(attr(tag,'component')),drawable=attr(tag,'drawable'),name=attr(tag,'name')||drawable;
 if(attr(tag,'drawableIgnore')==='true'||!component||!drawable||ownSet.has(component))continue;
 const src=path.join(SVG,drawable+'.svg');if(!fs.existsSync(src))continue;
 const resource='lawn_'+drawable.replace(/[^a-zA-Z0-9_]/g,'_').toLowerCase();
 try{const svg=read(src);if(!/<svg(?:\s|>)/.test(svg))throw Error('Invalid SVG root');if(!resources.has(resource)){fs.copyFileSync(src,path.join(input,resource+'.svg'));resources.set(resource,{resource});}mappings.set(component,{component,resource,name});}
 catch(e){rejected++;console.warn('Invalid Lawnicons SVG skipped:',drawable,e.message);}
}
const extraFile=path.join(__dirname,'generated-apps.json'),extras=fs.existsSync(extraFile)?JSON.parse(read(extraFile)):[];
for(const item of extras){
 const resource='custom_'+item.name,src=path.join(__dirname,'generated-icons',resource+'.svg');if(!fs.existsSync(src))continue;
 try{const svg=read(src);if(!svg.includes('<svg')||!svg.includes('<path'))throw Error('SVG has no path data');fs.copyFileSync(src,path.join(input,resource+'.svg'));resources.set(resource,{resource});
  for(const rawComponent of item.components||[]){const component=normalizeComponent(rawComponent);if(!ownSet.has(component))mappings.set(component,{component,resource,name:item.label||item.name});}
 }catch(e){console.warn('Invalid exported SVG skipped:',item.name,e.message);}
}
fs.writeFileSync(path.join(__dirname,'lawnicons-vector-map.json'),JSON.stringify([...resources.keys()].map(resource=>({resource}))));
for(const component of mappings.keys())if(component.includes('ComponentInfo{')||component.includes('{')||component.includes('}'))throw Error('Component was not normalized: '+component);
let appfilter=own.replace(/<\/resources>\s*$/,'');
for(const item of mappings.values())appfilter+='    <item component="ComponentInfo{'+esc(item.component)+'}" drawable="'+item.resource+'" />\n';
appfilter+='</resources>\n';fs.writeFileSync(path.join(ROOT,'app/src/main/res/xml/appfilter.xml'),appfilter);
let dr=read(path.join(ROOT,'app/src/main/res/xml/drawable.xml')).replace(/<\/resources>\s*$/,'');
for(const resource of resources.keys())dr+='    <item drawable="'+resource+'" />\n';
dr+='</resources>\n';fs.writeFileSync(path.join(ROOT,'app/src/main/res/xml/drawable.xml'),dr);
let iconMap=read(path.join(ROOT,'app/src/main/res/xml/grayscale_icon_map.xml')).replace(/<\/icons>\s*$/,'');
for(const item of mappings.values())iconMap+='    <icon drawable="@drawable/'+item.resource+'_foreground" package="'+esc(item.component.split('/')[0])+'" name="'+esc(item.name)+'" />\n';
iconMap+='</icons>\n';fs.writeFileSync(path.join(ROOT,'app/src/main/res/xml/grayscale_icon_map.xml'),iconMap);
fs.mkdirSync(path.join(ROOT,'app/src/main/assets'),{recursive:true});fs.copyFileSync(path.join(UP,'LICENSE'),path.join(ROOT,'app/src/main/assets/lawnicons-LICENSE.txt'));
console.log('Lawnicons vector sources='+resources.size+', mapped components='+mappings.size+', invalid SVGs='+rejected);
