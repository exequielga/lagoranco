import type {Scene} from '@babylonjs/core/scene'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import {Texture} from '@babylonjs/core/Materials/Textures/texture'

// Un umbral para todas las piezas de cada conjunto. El margen solo extiende
// la visibilidad al retirarse. Babylon conserva el frustum por submalla.
export function groupedRange(scene:Scene,meshes:Mesh[],center:Vector3,range:number){
  let visible=true
  scene.onBeforeRenderObservable.add(()=>{
    const camera=scene.activeCamera
    if(!camera)return
    const limit=visible?range*1.09:range
    const next=Vector3.DistanceSquared(center,camera.position)<=limit*limit
    if(next===visible)return
    visible=next
    for(const mesh of meshes)mesh.isVisible=next
  })
}

export function surfaceFilter(texture:Texture){
  texture.updateSamplingMode(Texture.TRILINEAR_SAMPLINGMODE)
  texture.anisotropicFilteringLevel=Math.min(8,texture.getScene()!.getEngine().getCaps().maxAnisotropy||1)
  return texture
}
