import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Ray } from '@babylonjs/core/Culling/ray'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { Walker } from './controller'
import { settings } from './config'

export function followCamera(camera:FreeCamera){
  const scene=camera.getScene()
  const pivot=Vector3.Zero()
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
      const blend=snap?1:1-Math.exp(-dt*22)
      heading+=Math.atan2(Math.sin(delta),Math.cos(delta))*blend
      tilt+=(pitch-tilt)*blend
      const target=position.add(new Vector3(0,-.67,0))
      Vector3.LerpToRef(pivot,target,snap?1:1-Math.exp(-dt*14),pivot)
      const elevation=Math.min(1.28,Math.max(-.35,tilt+.12))
      const back=new Vector3(-Math.sin(heading)*Math.cos(elevation),Math.sin(elevation),-Math.cos(heading)*Math.cos(elevation))
      const hit=scene.pickWithRay(new Ray(pivot,back,distance+.2),m=>m.isEnabled()&&m.checkCollisions)
      // El agua no tiene colisionador. Y=0 es su referencia visual provisional.
      const water=back.y<0?(pivot.y-.12)/-back.y:Infinity
      const limit=Math.max(.08,Math.min(distance,water,hit?.hit?hit.distance-.18:Infinity))
      arm=Math.min(limit,snap?limit:arm+(distance-arm)*(1-Math.exp(-dt*10)))
      camera.position.copyFrom(pivot).addInPlace(back.scale(arm))
      camera.setTarget(pivot)
    }
  }
}
