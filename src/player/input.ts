import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { Walker,groundIndex } from './controller'
import { followCamera } from './camera'
import { avatar } from './model'

export function pedestrian(scene:Scene,canvas:HTMLCanvasElement,bounds:number[],signal:AbortSignal){
  const floor=groundIndex(scene,bounds)
  const walker=new Walker(floor)
  const camera=new FreeCamera('peatón',walker.position.clone(),scene)
  camera.inputs.clear()
  camera.minZ=.05
  camera.maxZ=3000
  const keys=new Set<string>()
  const resume=document.querySelector<HTMLButtonElement>('#resume')!
  const readout=document.querySelector<HTMLElement>('#location')!
  let enabled=false, moving=false, pending=false
  let third=true
  let model:Awaited<ReturnType<typeof avatar>>
  const rig=followCamera(camera)
  const sync=(dt=0,dx=0,dz=0,reset=false)=>{
    const visible=third && !!model
    rig.update(walker,visible,dt,dt===0)
    model?.update(walker,dx,dz,dt,reset)
    model?.show(enabled && visible && Math.hypot(camera.position.x-walker.position.x,camera.position.z-walker.position.z)>.42)
    readout.textContent='X '+walker.position.x.toFixed(1)+'　 Z '+walker.position.z.toFixed(1)+' m'
  }
  void avatar(scene,floor,signal).then(result=>{
    model=result
    if(model)sync(0,0,0,true)
  }).catch(error=>{
    if(!signal.aborted){resume.textContent='Modelo no disponible · Explorar en primera persona';console.error(error)}
  })
  canvas.addEventListener('wheel',e=>{
    if(enabled && third){e.preventDefault();rig.zoom(e.deltaY)}
  },{signal,passive:false})
  function pause(){
    pending=moving=false
    keys.clear()
    resume.hidden=false
    if(document.pointerLockElement===canvas) document.exitPointerLock()
  }
  function denied(){
    pause()
    resume.textContent='Ratón sin capturar · Reintentar'
  }
  function lock(){
    if(!enabled || moving || pending) return
    canvas.focus({preventScroll:true})
    pending=true
    try { canvas.requestPointerLock()?.catch(denied) } catch { denied() }
  }
  resume.addEventListener('click',lock,{signal})
  canvas.addEventListener('click',lock,{signal})
  document.addEventListener('pointerlockerror',denied,{signal})
  document.addEventListener('pointerlockchange',()=>{
    if(document.pointerLockElement!==canvas || !enabled || !pending || document.hidden || !document.hasFocus()){
      pause()
      return
    }
    pending=false
    moving=true
    resume.hidden=true
    resume.textContent='Reanudar recorrido'
  },{signal})
  document.addEventListener('mousemove',e=>{
    if(moving)walker.look(e.movementX,e.movementY)
  },{signal})
  window.addEventListener('keydown',e=>{
    if(!enabled || e.ctrlKey || e.altKey || e.metaKey)return
    if(e.code==='Escape'){pause();return}
    if(e.code==='KeyC'&&!e.repeat){
      third=!third
      sync()
    }
    if(e.code==='KeyR' && !e.repeat){
      keys.clear()
      walker.reset()
      sync(0,0,0,true)
    }
    if(moving) keys.add(e.code)
  },{signal})
  window.addEventListener('keyup',e=>keys.delete(e.code),{signal})
  window.addEventListener('blur',pause,{signal})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()},{signal})
  signal.addEventListener('abort',pause)
  const axis=(a:string,b:string)=>Number(keys.has(a))-Number(keys.has(b))
  scene.onBeforeRenderObservable.add(()=>{
    if(!moving)return
    const {x,z}=walker.position
    const dt=Math.min(.25,scene.getEngine().getDeltaTime()/1000)
    walker.advance(dt,axis('KeyW','KeyS'),axis('KeyD','KeyA'),
      keys.has('ShiftLeft')||keys.has('ShiftRight'))
    sync(dt,walker.position.x-x,walker.position.z-z)
  })
  return (active:boolean)=>{
    enabled=active
    if(!enabled)model?.show(false)
    pause()
    document.body.classList.toggle('walking',active)
    if(active){
      scene.activeCamera?.detachControl()
      scene.activeCamera=camera
      sync()
    }
  }
}
