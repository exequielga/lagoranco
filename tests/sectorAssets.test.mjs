import {readFileSync} from 'node:fs'
import {test,expect} from 'vitest'

function parse(path){
  const file=readFileSync(path)
  const end=20+file.readUInt32LE(12)
  const json=JSON.parse(file.toString('utf8',20,end))
  const bytes=index=>{
    const {byteOffset=0,byteLength}=json.bufferViews[index]
    return file.subarray(end+8+byteOffset,end+8+byteOffset+byteLength)
  }
  return {json,bytes}
}

test('los GLB distribuidos conservan la geometría, los píxeles y los ajustes PBR',()=>{
  const unique=new Set()
  for(const name of ['muelle','vegetacion','mobiliario','patio','muelle2','feria','yunta']){
    const source=parse('runtime/'+name+'.glb')
    const output=parse('.cache/sector/'+name+'.glb')
    for(const key of ['materials','textures','samplers','meshes','nodes','scenes']){
      expect(output.json[key]).toEqual(source.json[key])
    }
    expect(output.json.images).toHaveLength(source.json.images.length)
    output.json.images.forEach(({uri},i)=>{
      unique.add(uri)
      expect(readFileSync('.cache/sector/'+uri).equals(source.bytes(source.json.images[i].bufferView))).toBe(true)
    })
    expect(output.json.accessors).toHaveLength(source.json.accessors.length)
    output.json.accessors.forEach(({bufferView,...settings},i)=>{
      const {bufferView:original,...expected}=source.json.accessors[i]
      // JSON normaliza los límites -0 a 0. Los datos binarios se comparan sin normalizar.
      expect(JSON.stringify(settings)).toBe(JSON.stringify(expected))
      expect(output.bytes(bufferView).equals(source.bytes(original))).toBe(true)
    })
  }
  expect(unique.size).toBe(19)
})
