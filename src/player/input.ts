import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { Walker,groundIndex,Momentum } from './controller'
import { followCamera } from './camera'
import { settings } from './config'
import { avatar } from './model'

export function pedestrian(scene:Scene,canvas:HTMLCanvasElement,bounds:number[],signal:AbortSignal){
  const floor=groundIndex(scene,bounds)
  const walker=new Walker(floor)
  const camera=new FreeCamera('peatón',walker.position.clone(),scene)
  camera.inputs.clear()
  camera.minZ=.05
  camera.maxZ=75000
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
    if(!signal.aborted){third=false;picker.value='first';picker.disabled=true;console.error(error)}
  })
  canvas.addEventListener('wheel',e=>{
    if(enabled && third){e.preventDefault();rig.zoom(e.deltaY)}
  },{signal,passive:false})
  const el=(id:string)=>document.getElementById(id)!
  const picker=el('perspective') as HTMLSelectElement
  const quality=el('quality') as HTMLSelectElement
  const url=new URL(location.href)
  const current=url.searchParams.get('calidad')||'medio'
  quality.value=current
  const momentum=new Momentum()
  function preferences(open:boolean){
    el('actions').hidden=open
    el('preferences').hidden=!open
    if(open)picker.focus()
    else resume.focus()
  }
  el('options').onclick=()=>preferences(true)
  el('back').onclick=()=>preferences(false)
  picker.onchange=()=>{third=picker.value==='third';sync()}
  el('sensitivity').oninput=e=>settings.sensitivity=Number((e.target as HTMLInputElement).value)/1000
  quality.onchange=()=>{el('applyQuality').hidden=quality.value===current}
  el('applyQuality').onclick=()=>{
    url.searchParams.set('calidad',quality.value)
    url.searchParams.delete('vista')
    location.assign(url.href)
  }
  const full=el('full')
  full.hidden=!document.fullscreenEnabled
  full.onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{full.textContent='Pantalla completa no disponible'}
  }
  document.addEventListener('fullscreenchange',()=>{
    full.textContent=document.fullscreenElement?'Salir de pantalla completa':'Pantalla completa'
  },{signal})
  function screen(state:string){
    document.body.dataset.screen=state
    resume.textContent=state==='home'?'Explorar':'Continuar'
  }
  function pause(){
    pending=moving=false
    momentum.stop()
    keys.clear()
    if(document.body.dataset.screen==='play')screen('pause')
    if(document.pointerLockElement===canvas)document.exitPointerLock()
  }
  function denied(){
    if(!pending||!enabled||document.hidden)return
    pending=false
    moving=true
    el('look').textContent='Arrastra para mirar'
    screen('play')
  }
  function lock(){
    if(!enabled || moving || pending) return
    canvas.focus({preventScroll:true})
    el('look').textContent='Ratón para mirar'
    pending=true
    try { canvas.requestPointerLock()?.catch(denied) } catch { denied() }
  }
  resume.disabled=false
  document.addEventListener('pointerlockerror',denied,{signal})
  document.addEventListener('pointerlockchange',()=>{
    if(document.pointerLockElement!==canvas || !enabled || !pending || document.hidden || !document.hasFocus()){
      pause()
      return
    }
    pending=false
    moving=true
    screen('play')
  },{signal})
  document.addEventListener('mousemove',e=>{
    if(moving && (document.pointerLockElement===canvas || e.buttons===1))walker.look(e.movementX,e.movementY)
  },{signal})
  window.addEventListener('keydown',e=>{
    if(e.code==='Escape' && !el('preferences').hidden){preferences(false);return}
    if(!moving || e.ctrlKey || e.altKey || e.metaKey)return
    if(e.code==='Escape'){pause();return}
    if(e.code==='KeyC'&&!e.repeat&&!picker.disabled){
      third=!third
      picker.value=third?'third':'first'
      sync()
    }
    if(e.code==='KeyR' && !e.repeat){
      keys.clear()
      momentum.stop()
      walker.reset()
      sync(0,0,0,true)
    }
    if(e.code==='KeyH'&&!e.repeat)el('keys').classList.toggle('compact')
    keys.add(e.code)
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
    momentum.step(walker,dt,axis('KeyW','KeyS'),axis('KeyD','KeyA'),
      keys.has('ShiftLeft')||keys.has('ShiftRight'))
    sync(dt,walker.position.x-x,walker.position.z-z)
  })
  return (mode:string)=>{
    pause()
    enabled=mode==='explorar'
    preferences(false)
    if(enabled){
      screen('pause')
      scene.activeCamera?.detachControl()
      scene.activeCamera=camera
      sync()
      lock()
    }else{
      model?.show(false)
      if(mode==='inicio'){
        walker.reset()
        sync(0,0,0,true)
      }
      screen(mode==='inicio'?'home':'diagnostic')
    }
  }
}
