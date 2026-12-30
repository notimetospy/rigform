import fs from 'node:fs'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
import {setTimeout as wait} from 'node:timers/promises'
const folder='.model-work/photos/'
fs.mkdirSync(folder,{recursive:true})
export const photoFile=url=>folder+createHash('sha256').update(url).digest('hex')+'.png'
export async function photo(url){
 if(url.startsWith('https://cdna.pcpartpicker.com/')&&url.endsWith('.256p.jpg')){
 const full=url.replace('.256p.jpg','.jpg')
 if(fs.existsSync(photoFile(full)))return photoFile(full)
 if(!fs.existsSync(photoFile(url)))try{return await photo(full)}catch{}
 }
 const filename=photoFile(url)
 if(fs.existsSync(filename))return filename
 if(url.startsWith('/'))return 'public'+url
 if(!url.startsWith('https://'))throw Error('HTTPS required')
 for(let tries=0;;tries++){
 try{
 const response=await fetch(url,{signal:AbortSignal.timeout(30000)})
 if(!response.ok)throw Error('Photo HTTP '+response.status)
 const data=await response.arrayBuffer()
 if(data.byteLength>15000000)throw Error('Oversize')
 const img=sharp(Buffer.from(data),{limitInputPixels:32000000})
 const {width,height}=await img.metadata()
 if(Math.min(width,height)<64)throw Error('Too small')
 const bytes=await img.resize({width:1024,height:1024,fit:'inside',withoutEnlargement:true}).png().toBuffer()
 fs.writeFileSync(filename,bytes);return filename
 }catch(e){if(tries>=2||/HTTP 40|Too small/.test(e.message))throw e;await wait(1500*2**tries)}
 }
}
if(process.argv[1]?.endsWith('photos.mjs')){
 const list=JSON.parse(fs.readFileSync('.model-work/inventory.json')).sort((a,b)=>Number(b.dimsMm.every(Boolean))-Number(a.dimsMm.every(Boolean)))
 const queue=[...new Set(list.flatMap(p=>p.imageUrls).map(u=>u.startsWith('https://cdna.pcpartpicker.com/')?u.replace('.256p.jpg','.jpg'):u))].filter(u=>!u.startsWith('/')&&!fs.existsSync(photoFile(u))).slice(0,Number(process.argv[2]||150))
 let ok=0,bad=0
 await Promise.all([1,2].map(async()=>{while(queue.length){
 const u=queue.shift()
 try{await photo(u);ok++}catch(e){bad++;fs.appendFileSync('.model-work/photos-errors.log',u+' '+e.message+'\n')}
 if((ok+bad)%20===0)console.log({ok,bad,left:queue.length})
 await wait(550)
 }}))
 console.log({ok,bad})
}

