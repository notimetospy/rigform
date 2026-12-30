import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
const root=fs.realpathSync('.'), vault=fs.realpathSync('../Model Vault');
if(!fs.existsSync('scripts/models/harvest.mjs') || /[\\/]OneDrive(?:[\\/]|$)/i.test(root+'\\'+vault))throw Error('Use the local Rigform project and vault');
const inVault=f=>path.join(vault,f);
const read=(f,other)=>fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):other;
const text=s=>String(s??'').replace(/[|\[\]<>\n\r]/g,' ').trim();
const hash=f=>{const h=createHash('sha256'),b=Buffer.alloc(1024*1024);const fd=fs.openSync(f,'r');try{let n;while((n=fs.readSync(fd,b))>0)h.update(b.subarray(0,n))}finally{fs.closeSync(fd)}return h.digest('hex')};
function put(f,data){
 const target=inVault(f);
 fs.mkdirSync(path.dirname(target),{recursive:true});
 if(fs.existsSync(target)&&fs.readFileSync(target,'utf8')===data)return;
 const t=target+'.'+process.pid+'.tmp';
 fs.writeFileSync(t,data);fs.renameSync(t,target)
}
function archive(file,to,digest){
 const dest=inVault(to);
 if(fs.existsSync(dest)){if(fs.statSync(dest).size!==fs.statSync(file).size)throw Error('Size mismatch '+to);return}
 const disk=fs.statfsSync(vault);if(disk.bsize*disk.bavail<5*1024**3)throw Error('Disk reserve');
 fs.mkdirSync(path.dirname(dest),{recursive:true});
 const tmp=dest+'.tmp';fs.copyFileSync(file,tmp);
 if(hash(tmp)!==digest)throw Error('Copy mismatch '+file);
 fs.renameSync(tmp,dest)
}
const work='.model-work/exact/',cacheFile=work+'vault-cache.json',cache=read(cacheFile,{}),files=new Map();
const cats={gpu:'Graphics cards',case:'Cases',mobo:'Motherboards',cpu:'Processors',ram:'Memory',storage:'Storage',cooler:'Coolers',psu:'Power supplies',fan:'Case fans'};
let catalog=read('.model-work/inventory.json'), old=read('src/data/parts.json'), sourceList=read('.qa/library/all.json',[]);
const label=f=>f.startsWith(work)?'Downloaded':f.startsWith('public/models/exact/')?'Viewer':f.startsWith('public/')?'Earlier library':f.startsWith('.qa/')?'Research archive':'Processing file';
let first=true;
function visit(dir){
 for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  const file=dir+'/'+e.name;
  if(e.isSymbolicLink()||['node_modules','.git','.next'].includes(e.name)||file==='.model-work/local')continue;
  if(e.isDirectory()){visit(file);continue}
  if(!/\.(glb|step|stp|license\.json)$/i.test(file)&&!/^\.model-work\/exact\/[0-9a-f]{32}\.json$/.test(file))continue;
  const stat=fs.statSync(file),cached=cache[file],id=cached&&stat.size===cached.size&&stat.mtimeMs===cached.time?cached.hash:hash(file);
  const ext=file.endsWith('.json')?'json':file.split('.').at(-1).toLowerCase();
  const dirName=ext==='glb'?'GLB':ext==='json'?'Provenance':'CAD';
  const dest='Files/'+dirName+'/'+id.slice(0,2)+'/'+id+'.'+ext;
  archive(file,dest,id);
  cache[file]={size:stat.size,time:stat.mtimeMs,hash:id,dest};
  files.set(file,cache[file])
 }
}
function sync(){
 if(first){for(const dir of ['public','.model-work','.qa','assets','src'])visit(dir);first=false}
 else {visit(work.slice(0,-1));visit('public/models/exact');visit('.model-work/gallery');visit('.model-work/official');catalog=read('.model-work/inventory.json');old=read('src/data/parts.json')}
 fs.writeFileSync(cacheFile+'.tmp',JSON.stringify(cache));fs.renameSync(cacheFile+'.tmp',cacheFile);
 const models=[...files].filter(([f])=>/\.glb$/i.test(f));
 const ids=new Map();
 for(const [f,v] of models){if(!ids.has(v.hash))ids.set(v.hash,[]);ids.get(v.hash).push(f)}
 const live=[...read(work+'cad.json',[]),...read(work+'manufacturer.json',[]),...(read(work+'checked.json',{}).approved??[])].filter(p=>fs.existsSync('public'+p.glbUrl));
 const held=read(work+'checked.json',{}).held??[];
 const status=read(work+'status.json',{}),downloads=[];
 for(const [f,v] of models.filter(([f])=>f.startsWith(work))){
 const info=read(f.replace(/glb$/,'json'),null);if(!info)continue;
 const why=held.find(h=>h.id===info.uid)?.reason??(live.some(l=>l.source===info.source)?'Published':'Awaiting validation');
 downloads.push({...info,why,dest:v.dest});
 }
 const bySlug=new Map(downloads.flatMap(m=>m.slugs.map(s=>[s,m])));
 const ready=new Map(live.map(x=>[x.slug,x]));
 const historic=new Map(old.map(x=>[x.slug,x]));
 const stats=[],verified=read(work+'verified-dimensions.json',{});
 for(const [cat,title] of Object.entries(cats)){
 const rows=catalog.filter(x=>x.category===cat), links=[];
 for(let i=0;i<rows.length;i+=100){
 const page=title+' '+String(i+1).padStart(4,'0')+'–'+String(Math.min(i+100,rows.length)).padStart(4,'0');
 links.push('- [['+page+']]');
 const items=rows.slice(i,i+100).map(p=>{
 const model=ready.get(p.slug),m=bySlug.get(p.slug),prior=historic.get(p.slug);
 const state=model?'Ready':m?'Held':prior?'Legacy':'No checked file';
 const dims=model?.dimsMm||verified[p.slug]?.dimsMm||p.dimsMm;
 return '| '+[text(p.name),text(p.spec),dims.map(n=>n??'—').join(' × '),state,p.slug].join(' | ')+' |'
 });
 put('Catalog/'+title+'/'+page+'.md','# '+page+'\n\n[['+title+']] · [[00 Start here]]\n\nDimensions are recorded values in mm. A dash means unknown. Catalog values may be nominal. Only ready rows have viewer files.\n\n| Part | Specification | Dimensions | Status | ID |\n|---|---|---|---|---|\n'+items.join('\n')+'\n')
 }
 const a=rows.filter(p=>ready.has(p.slug)).length,b=rows.filter(p=>bySlug.has(p.slug)&&!ready.has(p.slug)).length;
 stats.push('| [['+title+']] | '+rows.length+' | '+a+' | '+b+' | '+rows.filter(p=>historic.has(p.slug)).length+' |')
 put('Catalog/'+title+'.md','# '+title+'\n\n[[00 Start here]] · [[Downloads]] · [[Ready models]]\n\n'+rows.length+' catalog entries, '+a+' ready. Use Obsidian search for a product name or ID.\n\n'+links.join('\n')+'\n')
 }

 const link=(f,title='GLB')=>files.has(f)?'['+title+']('+files.get(f).dest+')':'Missing';
 for(const f of ['.model-work/inventory.json','src/data/catalog.json','src/data/enriched.json','src/data/parts.json','scripts/models/sync-state.json','.qa/library/all.json','assets/parts.csv','assets/PC-PART-DATA-LICENSE.txt','.model-work/gallery/index.json','.model-work/official/sources.json',...['cad','manufacturer','checked','status','search','verified-dimensions'].map(n=>work+n+'.json')]){
 if(fs.existsSync(f))put('Records/'+path.basename(f),fs.readFileSync(f,'utf8'))
 }
 const manifest='Records/manifest.json';
 const previous=read(inVault(manifest),{});
 for(const [f,v] of files){
 const prior=previous[f];
 if(prior&&prior.hash!==v.hash)previous[f+'@'+prior.hash]=prior;
 previous[f]=v
 }
 put(manifest,JSON.stringify(previous,null,2));
 const views=read('.model-work/gallery/index.json',[]).filter(p=>files.has(p.file));
 const known=new Map(views.map(p=>[p.uid,p.slug]));
 const viewLinks=views.map(p=>'- ['+text(p.name)+'](http://127.0.0.1:3120/models?model='+p.slug+') · '+text(p.author)+' · '+text(p.license)+' · '+link(p.file)+' · [Source]('+p.source+')');
 put('View only.md','# View only\n\n[[00 Start here]] · [[Downloads]] · [[Ready models]]\n\nThese local files can be inspected in 3D. Scale and mounting are unverified. Additional downloads are tracked separately.\n\n'+viewLinks.join('\n')+'\n');
 const cards=live.map(p=>{
 const pic='public/previews/'+p.slug+'.png';
 const dest='Previews/'+p.slug+'.png';
 if(fs.existsSync(pic))archive(pic,dest,hash(pic));
 return '## '+text(p.name)+'\n\n'+(fs.existsSync(inVault(dest))?'![['+dest+'|320]]\n\n':'')+p.slug+' · '+p.dimsMm.join(' × ')+' mm · '+link('public'+p.glbUrl)+' · [Source]('+p.source+')\n\n'+text(p.note)
 });
 put('Ready models.md','# Ready models\n\n[[00 Start here]] · [Open the local viewer](http://127.0.0.1:3120/models)\n\nThese entries are published. Finish variants can share geometry. Fit and mounting require separate checks.\n\n'+cards.join('\n\n')+'\n');
 put('Downloads.md','# Downloads\n\n[[00 Start here]] · [[Ready models]]\n\nFiles from the search worker. Dimensions are measured in the original file in mm, before any fitting. Large numbers can indicate incorrect units.\n\n'+downloads.map(m=>'## '+text(m.title)+'\n\n'+text(m.why)+' · '+(m.bounds?.map(n=>n.toFixed(1)).join(' × ')??'Unknown size')+'\n\n'+m.slugs.join(', ')+'\n\n[Inspect](http://127.0.0.1:3120/models?model='+(known.get(m.uid)??live.find(p=>p.source===m.source)?.slug??('download-'+m.uid))+') · [GLB]('+m.dest+') · [Source]('+m.source+') · '+text(m.author)+' · '+m.license+' · '+link(work+m.uid+'.json','Metadata')).join('\n\n')+'\n');
 const groups=[...new Set(models.map(([f])=>label(f)))];
 const research=models.filter(([f])=>f.startsWith('.qa/library/')).map(([f,v])=>{
 const id=path.basename(f,'.glb'),item=sourceList.find(s=>s.uid.startsWith(id));
 return '- '+text(item?.name??id)+' · '+text(item?.author)+' · '+text(item?.license)+' · '+link(f)+(item?' · [Source](https://sketchfab.com/models/'+item.uid+')':'')
 });
 put('Archive.md','# Archive\n\n[[00 Start here]] · [[Downloads]] · [File map](Records/manifest.json)\n\n'+models.length+' GLB file paths, '+ids.size+' different file contents. Different exports of the same model can have different hashes. Some files are generated or unfinished. License and quality checks still apply.\n\n'+groups.map(g=>'- '+g+' — '+models.filter(([f])=>label(f)===g).length).join('\n')+'\n\n## Recovery\n\nThe file map records the original path relative to the project, the SHA-256 hash and the vault copy under Files. To recover a file, copy its dest back to the original path. Older versions carry an @hash suffix in the map. Records holds copies of catalog and worker data. Keep personal notes in Ideas or separate notes. The indexes refresh automatically.\n\n## CAD sources\n\n'+[...files.keys()].filter(f=>/\.st[e]?p$/i.test(f)).map(f=>'- '+text(f)+' · '+link(f,'CAD')).join('\n')+'\n\n## Research library\n\n'+research.join('\n')+'\n');
 if(!fs.existsSync(inVault('Ideas.md')))put('Ideas.md','# Ideas\n\n[[00 Start here]]\n\nPersonal notes stay here between updates.\n\n## Model requests\n\n## Mounting checks\n\n## References\n');
 if(!fs.existsSync(inVault('.obsidian/app.json')))put('.obsidian/app.json',JSON.stringify({showUnsupportedFiles:true,alwaysUpdateLinks:true}));
 put('00 Start here.md','# Rigform model vault\n\n[Open viewer](http://127.0.0.1:3120/models) · [[Ready models]] · [[View only]] · [[Downloads]] · [[Archive]] · [[Ideas]]\n\n[[File index]] · [[Legacy library]] · [[Reference list]] · [All 47,298 rows](Records/parts.csv)\n\n**'+live.length+' scale-checked files** and '+views.length+' archived imports for inspection. The [[Downloads]] page also tracks new candidates. Some downloads duplicate archived sources.\n\n'+catalog.length.toLocaleString('en-US')+' catalog rows. Each row represents a selectable product or variant. A catalog listing alone has no geometry.\n\n## Search progress\n\n'+status.checked+' of '+status.queries+' searches completed successfully. A search can cover multiple products. '+downloads.length+' downloaded, '+held.length+' held for validation. '+(status.retryAfter>Date.now()?'Search paused by '+status.reason+' until '+new Date(status.retryAfter).toLocaleString('en-GB')+'. ':'')+'Last report '+new Date(status.updated).toLocaleString('en-GB')+'.\n\n## Browse parts\n\n| Category | Catalog | Ready | Held rows | Legacy records |\n|---|---:|---:|---:|---:|\n'+stats.join('\n')+'\n\nReady means the viewer lists the model. Held means the download needs checks. Legacy includes earlier generated files and can overlap other columns. No checked file means there is no published model or matched download for this row.\n\n## Local storage\n\n'+ids.size+' distinct GLB files preserved, including intermediate exports and generated versions. [[Archive]] lists the file map and recovery instructions. This vault and the project share one physical drive. Keep a second copy on another drive for disk failure protection.\n');
 console.log(new Date().toISOString(),{catalog:catalog.length,models:models.length,distinct:ids.size,ready:live.length,held:held.length,files:files.size});
}
const watch=process.argv.includes('--watch'),pid=work+'vault.pid';
if(watch){
 if(fs.existsSync(pid)){
 try{process.kill(Number(fs.readFileSync(pid)),0);process.exit(0)}catch(e){if(e.code!=='ESRCH')throw e}
 fs.unlinkSync(pid)
 }
 fs.writeFileSync(pid,String(process.pid),{flag:'wx'});
 process.on('exit',()=>fs.unlinkSync(pid))
}
let last='';
do{
 try{
 const fingerprint=['status','cad','manufacturer','../gallery/index','checked','verified-dimensions','../inventory','../../src/data/parts'].map(x=>fs.statSync(work+x+'.json',{throwIfNoEntry:false})?.mtimeMs).join();
 if(last!==fingerprint){sync();last=fingerprint}
 }catch(e){if(!watch)throw e;console.error(e.message)}
 if(watch)await wait(60000)
}while(watch);

