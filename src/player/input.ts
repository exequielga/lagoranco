import {driving} from './drive'
import { wardrobe, savedLook, profileFor, tint, type Look } from './wardrobe'
import { touchControls } from './touch'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { Walker,groundIndex,Momentum } from './controller'
import { followCamera } from './camera'
import { settings } from './config'
import { playerSounds } from './foley'
import { avatar } from './model'

export function pedestrian(scene:Scene,canvas:HTMLCanvasElement,bounds:number[],signal:AbortSignal){
  const floor=groundIndex(scene,bounds)
  const sounds=playerSounds(scene,floor.materialAt)
  const walker=new Walker(floor)
  const camera=new FreeCamera('peatón',walker.position.clone(),scene)
  camera.inputs.clear()
  camera.minZ=.32
  camera.maxZ=75000
  const keys=new Set<string>()
  const resume=document.querySelector<HTMLButtonElement>('#resume')!
  const readout=document.querySelector<HTMLElement>('#location')!
  let enabled=false, moving=false, pending=false
  let third=true
  let model:Awaited<ReturnType<typeof avatar>>
  const rig=followCamera(camera)
  const drive=driving(scene.metadata.vehicles,floor,walker,camera,keys,signal)
  const look=(x:number,y:number)=>drive.active?drive.look(x,y):walker.look(x,y)
  const normalFov=camera.fov
  let returning=false
  let shown=false
  const sync=(dt=0,dx=0,dz=0,reset=false)=>{
    if(drive.active)return
    const visible=third && !!model
    rig.update(walker,visible,dt,dt===0)
    const render=enabled&&visible&&Math.hypot(camera.position.x-walker.position.x,camera.position.z-walker.position.z)>(shown?.43:.58)
    if(render)model?.update(walker,dx,dz,dt,reset||!shown)
    if(dt>0)sounds.update(dt,Math.hypot(dx,dz),walker.position,render?model?.phase:undefined,model?.legScale)
    if(render||shown)model?.show(render)
    shown=render
    readout.textContent='X '+walker.position.x.toFixed(1)+'　 Z '+walker.position.z.toFixed(1)+' m'
  }
  const initial=savedLook()
  let revision=0
  async function replace(look:Look){
    const token=++revision
    const next=await avatar(scene,floor,signal,profileFor(look))
    if(!next)return
    if(token!==revision){next.dispose();return}
    tint(next.assets,look)
    model?.dispose()
    model=next
    sounds.voice(look.person==='mujer')
    picker.disabled=false
    sync(0,0,0,true)
  }
  wardrobe(signal,initial,replace)
  void replace(initial).catch(error=>{
    if(!signal.aborted&&!model){third=false;picker.value='first';picker.disabled=true;console.error(error)}
  })
  canvas.addEventListener('wheel',e=>{
    if(enabled && third){e.preventDefault();rig.zoom(e.deltaY)}
  },{signal,passive:false})
  const el=(id:string)=>document.getElementById(id)!
  const picker=el('perspective') as HTMLSelectElement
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
  function toggle(){
    if(!moving||picker.disabled)return
    third=!third
    picker.value=third?'third':'first'
    sync()
  }
  const touch=touchControls(canvas,signal,look,pause,toggle,()=>{
    momentum.stop()
    keys.clear()
  })
  const pad=touch.state
  function pause(){
    touch.reset()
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
    if(pad.active){
      moving=true
      screen('play')
      touch.hint()
      return
    }
    el('look').textContent='Ratón para mirar'
    pending=true
    try { canvas.requestPointerLock()?.catch(denied) } catch { denied() }
  }
  resume.disabled=false
  document.addEventListener('pointerlockerror',denied,{signal})
  document.addEventListener('pointerlockchange',()=>{
    if(pad.active&&!document.pointerLockElement)return
    if(document.pointerLockElement!==canvas || !enabled || !pending || document.hidden || !document.hasFocus()){
      pause()
      return
    }
    pending=false
    moving=true
    screen('play')
  },{signal})
  document.addEventListener('mousemove',e=>{
    if(moving && !pad.active && (document.pointerLockElement===canvas || e.buttons===1))look(e.movementX,e.movementY)
  },{signal})
  window.addEventListener('keydown',e=>{
    if(document.querySelector('#wardrobe[open]'))return
    if(e.code==='Escape' && !el('preferences').hidden){preferences(false);return}
    if(!moving || e.ctrlKey || e.altKey || e.metaKey)return
    if(e.code==='Escape'){pause();return}
    if(e.code==='KeyC'&&!e.repeat)toggle()
    if(drive.active&&!e.repeat&&drive.light(e.code))return
    if(e.code==='KeyE'&&!e.repeat){drive.action();return}
    if(e.code==='KeyR' && !e.repeat){
      if(drive.active){drive.recover();return}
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
    // No recortar el tablero en cabina. Conservar el cielo de 80 km.
    camera.minZ=third ? .32 : drive.active ? .05 : .15
    if(drive.update(dt,pad,model,third)){
      momentum.stop()
      sounds.update(dt,0,walker.position)
      shown=!drive.active
      if(!drive.active)returning=true
      return
    }
    if(returning){
      const pos=camera.position.clone(),rot=camera.rotation.clone()
      sync(dt,0,0,true)
      const delta=camera.rotation.y-rot.y
      camera.rotation.y=rot.y+Math.atan2(Math.sin(delta),Math.cos(delta))
      const k=1-Math.exp(-10*dt)
      returning=Vector3.Distance(pos,camera.position)>.025||Vector3.Distance(rot,camera.rotation)>.025
      Vector3.LerpToRef(pos,camera.position,k,camera.position)
      Vector3.LerpToRef(rot,camera.rotation,k,camera.rotation)
      camera.fov+=(normalFov-camera.fov)*k
      if(!returning)camera.fov=normalFov
      return
    }
    momentum.step(walker,dt,pad.forward+axis('KeyW','KeyS'),pad.right+axis('KeyD','KeyA'),
      pad.running||keys.has('ShiftLeft')||keys.has('ShiftRight'))
    sync(dt,walker.position.x-x,walker.position.z-z)
  })
  return (mode:string)=>{
    pause()
    if(mode!=='explorar'&&drive.active){
      drive.release()
      walker.reset()
      model?.show(false)
      camera.fov=normalFov
    }
    enabled=mode==='explorar'
    preferences(false)
    if(enabled){
      screen('pause')
      scene.activeCamera?.detachControl()
      scene.activeCamera=camera
      sync()
      lock()
    }else{
      if(shown)model?.show(false)
      shown=false
      if(mode==='inicio'){
        walker.reset()
        sync(0,0,0,true)
      }
      screen(mode==='inicio'?'home':'diagnostic')
    }
  }
}
