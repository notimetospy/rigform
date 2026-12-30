import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
const vault='../Model Vault/', manifest=JSON.parse(fs.readFileSync(vault+'Records/manifest.json'));
const entries=Object.values(manifest);
const known=new Set();
for(const {dest,hash,size} of entries){
 if(known.has(dest))continue;
 const b=fs.readFileSync(vault+dest);
 if(b.length!==size||createHash('sha256').update(b).digest('hex')!==hash)throw Error(dest);
 known.add(dest)
}
let pages=0,products=0,refs=0,links=0;const problems=[];
const names=fs.readdirSync(vault,{recursive:true}).filter(f=>f.endsWith('.md'));
const targets=new Set(names.map(n=>path.basename(n,'.md')));
for(const f of names){
 const doc=fs.readFileSync(vault+f,'utf8');
 pages++;
 if(f.startsWith('Catalog'))products+=(doc.match(/^\| [^\n]* \| (?:No checked file|Ready|Held|Legacy) \| /gm)??[]).length;
 if(f.startsWith('Reference\\'))refs+=(doc.match(/^\| /gm)??[]).length-1;
 for(const [,url] of doc.matchAll(/\]\(([^)]+)\)/g)){
 if(/^(https?:|#)/.test(url))continue;
 if(!fs.existsSync(path.resolve(path.dirname(vault+f),url)))problems.push([f,url]);links++;
 }
 for(const [,name] of doc.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)){
 if(!targets.has(name)&&!fs.existsSync(vault+name))problems.push([f,name]);links++;
 }
}
console.log({verified:known.size,models:[...known].filter(s=>s.endsWith('.glb')).length,pages,products,refs,links,broken:problems.length,examples:problems.slice(0,3)});
if(problems.length||products!==19270||refs!==28028)process.exitCode=1;
