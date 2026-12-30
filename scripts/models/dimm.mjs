import sharp from "sharp"
import {Document,NodeIO} from "@gltf-transform/core"
import {BufferGeometry,Float32BufferAttribute} from "three"

// Each continuous horizontal band is a potential DIMM. Reject tilted,
// overlapping and boxed products instead of squashing the whole kit.
export async function dimm(file,[length,thickness,height]){
 const {data,info:{width:w,height:h}}=await sharp(file).flatten({background:'white'}).toColourspace('srgb').resize({width:512,height:512,fit:'inside',withoutEnlargement:true}).raw().toBuffer({resolveWithObject:true})
 function ink(x,y){
 const i=3*(y*w+x)
 return Math.min(data[i],data[i+1],data[i+2])<214
 }
 const bands=[]
 for(let y=0;y<h;y++){
 let count=0
 for(let x=0;x<w;x++)if(ink(x,y))count++
 if(count<w*.05)continue
 if(!bands.length||y>bands.at(-1)[1]+1)bands.push([y,y])
 else bands.at(-1)[1]=y
 }
 for(const [a,b] of bands){
 if(b-a<12)continue
 const columns=[]
 for(let x=0;x<w;x++){
 let top=a,base=b
 while(top<=b&&!ink(x,top))top++
 while(base>top&&!ink(x,base))base--
 if(base-top>(b-a)*.15)columns.push({top,base,x})
 }
 const n=columns.length
 if(n<w*.52||Math.abs(n/(b-a+1)*height/length-1)>.23)continue
 const bottom=columns.map(c=>c.base).sort((a,b)=>a-b)[Math.floor(n*.5)]
 if(columns.filter(c=>Math.abs(c.base-bottom)<=2).length<n*.75)continue
 const pos=[],uv=[],indices=[]
 // Sweep a closed, chamfered section across the photo silhouette. The PCB
 // and edge fingers are thinner than the extruded heat spreader.
 const rings=[[0,.68],[.045,.95],[.10,1],[.78,1],[.84,.85],[.86,.19],[1,.19],[1,-.19],[.86,-.19],[.84,-.85],[.78,-1],[.10,-1],[.045,-.95],[0,-.68]]
 const r=rings.length
 for(let j=0;j<n;j++){
 const {x,top,base}=columns[j]
 for(const [f,d] of rings){
 const y=top+(base-top)*f
 pos.push(d*thickness*.5,length*(j/(n-1)-.5),height*(.5-(y-a)/(b-a)))
 uv.push((x+.5)/w,(y+.5)/h)
 }
 if(j>0)for(let k=0;k<r;k++){
 const u=(j-1)*r+k,v=(j-1)*r+(k+1)%r
 indices.push(u,u+r,v,v,u+r,v+r)
 }
 }
 for(let k=1;k<r-1;k++){
 const end=(n-1)*r
 indices.push(0,k,k+1,end,end+k+1,end+k)
 }
 const geo=new BufferGeometry()
 geo.setAttribute('position',new Float32BufferAttribute(pos,3))
 geo.setIndex(indices);geo.computeVertexNormals()
 const doc=new Document(),buffer=doc.createBuffer()
 const attr=(type,array)=>doc.createAccessor().setBuffer(buffer).setType(type).setArray(array)
 const texture=doc.createTexture().setImage(await sharp(data,{raw:{width:w,height:h,channels:3}}).png().toBuffer()).setMimeType('image/png')
 const mat=doc.createMaterial().setBaseColorTexture(texture).setMetallicFactor(.26).setRoughnessFactor(.46).setDoubleSided(true)
 const primitive=doc.createPrimitive().setAttribute('POSITION',attr('VEC3',new Float32Array(pos))).setAttribute('NORMAL',attr('VEC3',geo.getAttribute('normal').array)).setAttribute('TEXCOORD_0',attr('VEC2',new Float32Array(uv))).setIndices(attr('SCALAR',new Uint32Array(indices.reverse()))).setMaterial(mat)
 doc.createScene().addChild(doc.createNode('DIMM').setMesh(doc.createMesh().addPrimitive(primitive)))
 return new NodeIO().writeBinary(doc)
 }
 throw Error('A clear front view of a single module is required')
}
