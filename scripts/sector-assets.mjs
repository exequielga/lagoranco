// Derivados para Vite. Los generadores de arquitectura siguen leyendo los GLB completos.
import {createHash} from 'node:crypto'
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'

const folder=resolve('.cache/sector')
mkdirSync(folder,{recursive:true})
const images=new Map()
for(const name of ['muelle','vegetacion','mobiliario','patio','muelle2','feria','yunta']){
  const file=readFileSync(resolve('runtime',name+'.glb'))
  const end=20+file.readUInt32LE(12)
  const gltf=JSON.parse(file.toString('utf8',20,end))
  const bin=file.subarray(end+8)
  if(file.toString('ascii',0,4)!=='glTF'||file.readUInt32LE(4)!==2||
      gltf.buffers.length!==1||gltf.extensionsUsed||gltf.accessors.some(a=>a.sparse))
    throw Error('Estructura GLB no prevista en '+name)

  const external=new Set()
  for(const image of gltf.images){
    const view=gltf.bufferViews[image.bufferView]
    if(image.mimeType!=='image/png'||!view)throw Error('Imagen no prevista en '+name)
    const start=view.byteOffset??0
    const bytes=bin.subarray(start,start+view.byteLength)
    const id=createHash('sha256').update(bytes).digest('hex')
    if(!images.has(id)){
      const uri='lr-'+images.size+'.png'
      images.set(id,uri)
      writeFileSync(resolve(folder,uri),bytes)
    }
    image.uri=images.get(id)
    external.add(image.bufferView)
    delete image.bufferView
  }
  // Reindexar las vistas sin recodificar posiciones, normales, UV ni índices.
  const offsets=new Map(),views=[],chunks=[]
  let size=0
  gltf.bufferViews.forEach((view,index)=>{
    if(external.has(index))return
    const offset=view.byteOffset??0
    const bytes=bin.subarray(offset,offset+view.byteLength)
    if(bytes.length!==view.byteLength)throw Error('Vista truncada en '+name)
    offsets.set(index,views.length)
    views.push({...view,byteOffset:size})
    const padding=(-bytes.length)&3
    chunks.push(bytes,Buffer.alloc(padding))
    size+=bytes.length+padding
  })
  for(const a of gltf.accessors){
    if(!offsets.has(a.bufferView))throw Error('Accesor sin geometría en '+name)
    a.bufferView=offsets.get(a.bufferView)
  }
  gltf.bufferViews=views
  gltf.buffers[0].byteLength=size
  const json=Buffer.from(JSON.stringify(gltf))
  const padded=Buffer.concat([json,Buffer.alloc((-json.length)&3,32)])
  const header=Buffer.from(file.subarray(0,20)),chunk=Buffer.from(file.subarray(end,end+8))
  header.writeUInt32LE(28+padded.length+size,8)
  header.writeUInt32LE(padded.length,12)
  chunk.writeUInt32LE(size,0)
  writeFileSync(resolve(folder,name+'.glb'),Buffer.concat([header,padded,chunk,...chunks]))
}
