import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const run=promisify(execFile)
const root='.model-work/local/', source=root+'model.ckpt', target=root+'verified.ckpt'
const size=1677246742, block=16*1024*1024
const expected='429e2c6b22a0923967459de24d67f05962b235f79cde6b032aa7ed2ffcd970ee'
const queue=[]
for(let start=0;start<size;start+=block)queue.push(start)
const chunks=queue.slice()
if(fs.existsSync(target))process.exit(0)
async function part(start){
 const end=Math.min(start+block,size),file=root+'part-'+start
 if(fs.existsSync(file)&&fs.statSync(file).size===end-start)return
 if(fs.existsSync(source)&&fs.statSync(source).size>=end){
 const fd=fs.openSync(source,'r'),buf=Buffer.alloc(end-start)
 const count=fs.readSync(fd,buf,0,buf.length,start)
 fs.closeSync(fd)
 if(count===buf.length){fs.writeFileSync(file,buf);return}
 }
 await run('curl.exe',['-fsSL','--retry','4','--retry-all-errors','--max-time','420','--max-filesize',String(end-start),'--range',start+'-'+(end-1),'https://huggingface.co/stabilityai/TripoSR/resolve/main/model.ckpt','-o',file],{windowsHide:true})
 if(fs.statSync(file).size!==end-start)throw Error('Size mismatch')
}
await Promise.all(Array.from({length:6},async()=>{
 while(queue.length){const start=queue.pop();await part(start);console.log(new Date().toISOString(),start,queue.length)}
}))
const hash=createHash('sha256')
const fd=fs.openSync(target+'.tmp','w')
for(const start of chunks){const data=fs.readFileSync(root+'part-'+start);hash.update(data);fs.writeFileSync(fd,data)}
fs.closeSync(fd)
if(hash.digest('hex')!==expected)throw Error('TripoSR integrity check failed')
fs.renameSync(target+'.tmp',target)
for(const start of chunks)fs.unlinkSync(root+'part-'+start)
console.log('Verified TripoSR')
