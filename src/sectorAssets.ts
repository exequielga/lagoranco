import {registerGLTFExtension} from '@babylonjs/loaders/glTF/2.0/glTFLoaderExtensionRegistry'
import type {Scene} from '@babylonjs/core/scene'

const urls=import.meta.glob<string>('../.cache/sector/*.png',{eager:true,query:'?url&no-inline',import:'default'})
function createCache(scene:Scene){
  const pending=new Map<string,Promise<Uint8Array>>()
  const controller=new AbortController()
  scene.onDisposeObservable.addOnce(()=>{
    controller.abort()
    pending.clear()
    scenes.delete(scene)
  })
  return {pending,signal:controller.signal}
}
const scenes=new WeakMap<Scene,ReturnType<typeof createCache>>()

// Una petición por imagen y escena. El cargador conserva la URI glTF común
// como clave de InternalTexture y crea vistas independientes para escala y alfa.
function image(scene:Scene,url:string){
  let cache=scenes.get(scene)
  if(!cache){
    cache=createCache(scene)
    scenes.set(scene,cache)
  }
  const {pending,signal}=cache
  let bytes=pending.get(url)
  if(!bytes){
    bytes=fetch(url,{signal}).then(async response=>{
      if(!response.ok)throw Error('Textura del sector no disponible: '+response.status)
      return new Uint8Array(await response.arrayBuffer())
    }).catch(error=>{pending.delete(url);throw error})
    pending.set(url,bytes)
  }
  return bytes
}

registerGLTFExtension('LagoRancoImages',false,loader=>({
  name:'LagoRancoImages',
  enabled:true,
  _loadUriAsync(_context,_property,uri){
    const url=urls['../.cache/sector/'+uri]
    return url?image(loader.babylonScene,url):null
  },
  dispose(){}
}))
