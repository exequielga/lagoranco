import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Ray } from '@babylonjs/core/Culling/ray'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { Walker } from './controller'
import { settings } from './config'

export function followCamera(camera:FreeCamera){
  const scene=camera.getScene()
  const pivot=Vector3.Zero(),target=Vector3.Zero()
  const back=Vector3.Zero(),right=Vector3.Zero(),up=Vector3.Zero()
  const ray=new Ray(Vector3.Zero(),back)
  const candidates:typeof scene.meshes=[]
  let distance:number=settings.cameraDistance
  let arm=distance,heading=0,tilt=0
  return {
    zoom(delta:number){ distance=Math.min(6,Math.max(2.1,distance+delta*.003)) },
    update(walker:Walker,third:boolean,dt:number,snap:boolean){
      const {position,yaw,pitch}=walker
      if(!third){
        camera.position.copyFrom(position)
        camera.rotation.set(pitch,yaw,0)
        return
      }
      const delta=yaw-heading
      const blend=snap?1:1-Math.exp(-dt*19)
      heading+=Math.atan2(Math.sin(delta),Math.cos(delta))*blend
      tilt+=(pitch-tilt)*blend
      target.copyFrom(position).y-=.67
      const oldY=pivot.y
      Vector3.LerpToRef(pivot,target,snap?1:1-Math.exp(-dt*16),pivot)
      if(!snap)pivot.y=oldY+(target.y-oldY)*(1-Math.exp(-dt*10))
      const elevation=Math.min(1.28,Math.max(-.35,tilt+.12))
      const sin=Math.sin(heading),cos=Math.cos(heading)
      back.set(-sin*Math.cos(elevation),Math.sin(elevation),-cos*Math.cos(elevation))
      // Probar el centro y las esquinas del plano cercano, con un solo filtro espacial.
      const height=Math.tan(camera.fov/2)*camera.minZ+.035
      right.set(cos,0,-sin).scaleInPlace(height*scene.getEngine().getAspectRatio(camera))
      Vector3.CrossToRef(back,right,up)
      up.normalize().scaleInPlace(height)
      const padding=right.length()+height
      candidates.length=0
      ray.origin.copyFrom(pivot)
      ray.length=distance+.2
      for(const m of scene.meshes){
        if(!m.checkCollisions||!m.isEnabled())continue
        const box=m.getBoundingInfo().boundingBox
        if(ray.intersectsBoxMinMax(box.minimumWorld,box.maximumWorld,padding))candidates.push(m)
      }
      let limit=Math.min(distance,back.y<0?(pivot.y-.12-height)/-back.y:Infinity)
      for(let i=0;i<5;i++){
        ray.origin.copyFrom(pivot)
        if(i)ray.origin.addInPlaceFromFloats(i<3?right.x:-right.x,0,i<3?right.z:-right.z)
          .addInPlaceFromFloats(i%2?up.x:-up.x,i%2?up.y:-up.y,i%2?up.z:-up.z)
        for(const m of candidates){
          ray.length=limit+.18
          const hit=ray.intersectsMesh(m)
          if(hit.hit)limit=Math.min(limit,hit.distance-.18)
        }
      }
      limit=Math.max(.08,limit)
      // Retraer sin penetrar; amortiguar la salida de esquinas y el zoom.
      arm=snap?limit:Math.min(limit,arm+(limit-arm)*(1-Math.exp(-dt*7)))
      camera.position.copyFrom(pivot).addInPlace(back.scaleToRef(arm,target))
      camera.setTarget(pivot)
    }
  }
}
