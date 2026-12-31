import {atFair} from './fair'
import {atPatio} from './patio'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import '@babylonjs/core/Collisions/collisionCoordinator'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import type { Sector } from './data'
import type { Surface } from './surface'

export const pierViews:Record<string,[number[],number[],number]>={
  enlacePlaya:[[667,10,417],[678,4,411],.96],
  portal:[[1078.19,9.23,518.59],[1092.4,9.6,527.93],.82],
  mapa:[[607.82,4.94,377.3],[610.1,5.02,372.75],.76],
  mirador:[[1080,9.27,531],[1061,7.86,524],.92],
  parqueEste:[[1058,90,517],[1059,0,518],1.08],
  revisionPie:[[559,4.68,335.5],[588,4,356],1],
  revisionAlta:[[607,118,362],[605,0,365],1.28],
  revisionFinal:[[595,4.7,430.2],[584,3.8,423],1.09],
  revisionFeria:[[523,13.5,254],[494,9.5,247],1.0],
  inicio:[[583,14,384],[635,3.5,408],.77],
  paseoFoto:[[556.82,4.72,335.25],[582.86,3.5,360.22],1.09],
  calle:[[685.04,9.81,367.47],[651,5.6,380],1.04],
  parqueVial:[[621.08,7.71,339.36],[657,4.9,390],1.03],
  playaOeste:[[686.8,5.41,417.6],[658,2.8,420.8],1.08],
  playaEste:[[621,5.15,427.8],[677,2.32,433.6],.52],
  playaAlta:[[689,60,475],[675,1.5,415],1.02],
  sauce:[[658.46,4.45,416.67],[644.92,3.12,420.41],.92],
  losas:[[633.07,4.65,422.92],[648.34,3.57,423.96],.82],
  yunta:[[503.78,7.59,272.43],[508,5.95,283],.33],
  talla:[[504.28,6.99,276.32],[507.7,6.11,282.8],.44],
  feriaFrente:[atFair(-1,-26,4.96),atFair(0,-3,2.82),.67],
  feriaPatio:[atFair(.15,-6.62,2.34),atFair(.04,1.7,1.92),1.13],
  feriaAerea:[atFair(0,-.01,37),atFair(0,0,1.8),.68],
  entreMuelles:[[581.5,4.72,371.93],[625,2.55,407],.61],
  entrante:[[584.33,4.72,367.53],[594,2.04,364.2],.99],
  ensenada:[[581,51,418],[611,1,377],1.04],
  chicoLateral:[[581,2.62,354.4],[587,1.27,363],.58],
  chicoAereo:[[596,12,361],[587,1.4,362],.94],
  chicoPie:[[589.85,4.72,358.54],[585.2,3.53,366.1],1.04],
  borde:[[541,26,317],[581,1.8,351],.86],
  enlace:[[597,12,342],[587,1.7,355],.92],
  longitudinal:[[581,4.72,350.3],[551,3.54,332],.86],
  cruce:[[606,13,353],[589,1.9,349],.94],
  bahia:[[573,4.04,339.8],[568,1.9,343.5],.82],
  desdeMuelle:[[638,4.73,416.6],atPatio(0,0,2.35),.39],
  fachada:[atPatio(-1,-16,1.06),atPatio(0,-2,2.6),.86],
  lateral:[atPatio(13,-11,1.8),atPatio(3,-1,2.37),.82],
  comedor:[atPatio(0,5.04,1.95),atPatio(0,-3,1.95),1.45],
  aereaPatio:[atPatio(1.35,4,25),atPatio(0,0,1.4),.73],
  bancos:[[553,5.35,330],[575,2.65,345],.72],
  flores:[[651,4.85,402.2],[653,3.65,407.7],.86],
  descanso:[[647.6,4.53,423.6],[651,3.45,419.4],.72],
  arbol:[[668,6.2,408],[650,7.7,419],.94],
  parque:[[587,13,320],[547,9,294],.82],
  copas:[[528,17,292],[498,10,269],.87],
  ribera:[[636,4.7,432.4],[652,1,433],.87],
  paseo:[[671,6.7,407],[644,2.5,415],.78],
  playa:[[672,5,437],[649,1.8,430],.78],
  entrada:[[661.4,5.36,411],[630,2.6,416],.85],
  cordillera:[[622.5,4.62,422.1],[699,6.25,486],.38],
  tablero:[[622.5,4.62,422.1],[593,2.5,432],1.03],
  balneario:[[687,3.4,437.2],[610,2.8,427.3],.31],
  pasarela:[[587,4.72,423.2],[608,3.2,430],1.02]
}

export function controls(orbit:ArcRotateCamera,canvas:HTMLCanvasElement,data:Sector,s:Surface) {
  const scene=orbit.getScene()
  const free=new FreeCamera('libre',Vector3.Zero(),scene)
  scene.collisionsEnabled=true
  free.checkCollisions=true
  free.ellipsoid.set(.35,.7,.35)
  free.keysUp.push(87)
  free.keysDown.push(83)
  free.keysLeft.push(65)
  free.keysRight.push(68)
  free.keysUpward.push(69)
  free.keysDownward.push(81)
  free.speed=1.5
  free.angularSensibility=2400
  orbit.lowerRadiusLimit=80
  orbit.upperRadiusLimit=1150
  orbit.upperBetaLimit=1.22
  orbit.lowerBetaLimit=.01
  orbit.wheelDeltaPercentage=.055
  orbit.panningSensibility=0
  for(const cam of [orbit,free]) {cam.minZ=.35;cam.maxZ=75000}
  function activate(mode:string) {
    const previous=scene.activeCamera!
    previous.detachControl()
    const view=pierViews[mode]
    const camera=view||['libre','costanera','acceso'].includes(mode)?free:orbit
    if(camera===free){
      free.fov=.8
      free.cameraDirection.setAll(0)
      free.cameraRotation.setAll(0)
      const [x,z]=s.coast[11]!
      free.position.set(x,s.height(x,z-19)+5,z-19)
      free.setTarget(new Vector3(x-75,0,z-10))
      if(mode==='costanera'){
        free.position.set(530,s.height(530,293)+5,293)
        free.setTarget(new Vector3(578,s.height(578,335)-2,335))
      }
      if(mode==='acceso'){
        free.position.set(680,s.height(680,402)+12,402)
        free.setTarget(new Vector3(638,1,416))
      }
      if(view){
        free.position.copyFrom(Vector3.FromArray(view[0]))
        free.setTarget(Vector3.FromArray(view[1]))
        free.fov=view[2]
      }
    } else {
      orbit.setTarget(new Vector3(data.x,9,data.z))
      orbit.alpha=mode==='comparar'?-Math.PI/2:1.99
      orbit.beta=mode==='comparar'?.012:.73
      orbit.radius=mode==='comparar'?565:745
      if(mode==='superficies'){
        orbit.setTarget(new Vector3(646,4,367))
        orbit.alpha=-1.03
        orbit.beta=.58
        orbit.radius=330
      }
      orbit.inertialAlphaOffset=orbit.inertialBetaOffset=orbit.inertialRadiusOffset=0
    }
    scene.activeCamera=camera
    if(mode==='inicio')return
    camera.attachControl(canvas,false)
    canvas.focus({preventScroll:true})
  }
  return activate
}

