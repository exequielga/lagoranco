import { Scene } from '@babylonjs/core/scene'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import type { parseSector } from './data'

export function createWorld(engine: AbstractEngine) {
  const scene = new Scene(engine)
  scene.clearColor = new Color4(0.035, 0.085, 0.13, 1)
  const camera = new ArcRotateCamera('diagnostico', -1, 1, 500, Vector3.Zero(), scene)
  new HemisphericLight('ambiente', Vector3.Up(), scene)
  function select(sector: ReturnType<typeof parseSector>) {
    // El plano Y=0 solo sirve de referencia para la cámara.
    camera.setTarget(new Vector3(sector.x, 0, sector.z))
    camera.alpha = -1
    camera.beta = 1
    camera.radius = Math.hypot(sector.width, sector.depth)
  }
  return { scene, camera, select }
}
