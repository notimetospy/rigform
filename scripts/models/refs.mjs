import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
const vault='../Model Vault/';
const write=(file,data)=>{const f=vault+file;fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,data)};
const rows=fs.readFileSync('assets/parts.csv','utf8').trim().split(/\r?\n/).slice(1).map(l=>l.slice(1,-1).split('","').map(f=>f.replaceAll('""','"')));
if(rows.some(r=>r.length!==7))throw Error('Check CSV format');
const refs=rows.filter(r=>r[3]==='Reference only');
const categories=[...new Set(refs.map(r=>r[0]))],jobs=new Map();
const clean=s=>s.replace(/[|\[\]<>\n\r]/g,' ').trim();
const index=[];
for(const cat of categories){
 const products=refs.filter(r=>r[0]===cat);
 index.push('## '+cat+' · '+products.length+'\n');
 for(let i=0;i<products.length;i+=150){
 const name=cat+' references '+String(i+1).padStart(4,'0');
 index.push('- [['+name+']]');
 const list=products.slice(i,i+150).map(([category,product,spec])=>{
 let id='';
 if(cat==='Case'){
 const key=product.trim().toLowerCase();
 if(!jobs.has(key))jobs.set(key,{name:product.trim(),brand:product.trim().split(' ')[0],category:'case',slug:'ref-case-'+createHash('sha256').update(key).digest('hex').slice(0,16),index:jobs.size,spec:'',reference:true});
 id=jobs.get(key).slug;
 }
 return '| '+clean(product)+' | '+clean(spec)+' | '+id+' |';
 });
 write('Reference/'+name+'.md','# '+name+'\n\n[[Reference list]] · [[00 Start here]]\n\n| Product | Specification | Case search ID |\n|---|---|---|\n'+list.join('\n')+'\n')
 }
 index.push('');
}
const records=JSON.stringify([...jobs.values()]);
fs.writeFileSync('.model-work/exact/reference-cases.json',records);
write('Records/reference-cases.json',records);
write('Reference list.md','# Reference list\n\n[[00 Start here]] · [[Downloads]] · [Full catalog](Records/parts.csv)\n\n'+refs.length+' additional records from the [PC Part Dataset](https://github.com/docyx/pc-part-dataset) · [License](Records/PC-PART-DATA-LICENSE.txt). These are separate from the selectable catalog. Case colors and variants share '+jobs.size+' search names. A search result needs product identification and verified dimensions before publication.\n\n'+index.join('\n')+'\n');
const map=JSON.parse(fs.readFileSync(vault+'Records/manifest.json'));
const notes=[];
for(const file of fs.readdirSync('assets/Model Vault/Models')){
 const stem=path.basename(file,'.md');
 const rel='public/models/'+stem+'.glb',preview='public/previews/'+stem+'.webp';
 if(!map[rel])continue;
 if(fs.existsSync(preview))write('Previews/'+stem+'.webp',fs.readFileSync(preview));
 const note=fs.readFileSync('assets/Model Vault/Models/'+file,'utf8').replace('[[Index]]','[[Legacy library]]').replace('../../../'+preview,'../Previews/'+stem+'.webp').replace('../../../'+rel,'../'+map[rel].dest);
 write('Legacy/'+file,note);
 notes.push('- [['+stem+'|'+note.split('\n')[0].replace(/^# /,'').trim()+']]');
}
write('Legacy library.md','# Legacy library\n\n[[00 Start here]] · [[Archive]]\n\nEarlier display models and attribution notes. These are excluded from the exact viewer.\n\n'+notes.join('\n')+'\n');
const groups=new Map();
for(const [f,v] of Object.entries(map)){
 if(!f.endsWith('.glb'))continue;
 if(!groups.has(v.hash))groups.set(v.hash,[]);
 groups.get(v.hash).push(f);
}
const pages=[];
const list=[...groups.values()];
for(let i=0;i<list.length;i+=60){
 const title='GLB archive '+String(i+1).padStart(4,'0');
 pages.push('- [['+title+']]');
 write('Archive files/'+title+'.md','# '+title+'\n\n[[File index]] · [[Archive]]\n\n'+list.slice(i,i+60).map((paths,j)=>{
 const v=map[paths[0]];
 return '## '+(i+j+1)+' · '+clean(path.basename(paths[0]))+'\n\n[GLB](../'+v.dest+') · '+(v.size/1048576).toFixed(2)+' MiB\n\n'+paths.map(f=>'- '+clean(f)).join('\n')
 }).join('\n\n')+'\n')
}
write('File index.md','# File index\n\n[[00 Start here]] · [[Archive]] · [[Legacy library]] · [[Downloads]]\n\nInitial snapshot of '+list.length+' distinct GLBs with their original file names. New downloads appear in Downloads and the archive manifest.\n\n'+pages.join('\n')+'\n');
console.log({jobs:jobs.size,refs:refs.length,legacy:notes.length,files:list.length});

