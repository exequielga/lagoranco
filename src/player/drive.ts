import {Vector3,Quaternion} from '@babylonjs/core/Maths/math.vector'
import type {FreeCamera} from '@babylonjs/core/Cameras/freeCamera'
import type {Vehicle,VehicleManager} from '../vehicleManager'
import type {groundIndex,Walker} from './controller'
import type {avatar} from './model'
import {vehicleAudio} from './vehicleAudio'
import {settings} from './config'
import {Motion,ease,clamp} from './motion'
import pier from '../../runtime/muelle2.json'
import {vehicleLights} from '../vehicleLights'
import './drive.css'

type Floor=ReturnType<typeof groundIndex>
type Pad={forward:number,right:number,active:boolean}
type Rider=Awaited<ReturnType<typeof avatar>>
const heading=(v:Vehicle)=>Math.atan2(v.spec.dx,v.spec.dz)
const knot=(v:Vehicle)=>v.spec.id==='heli'?1:-1
function point(p:Vector3,yaw:number,a:number,b:number){
  const s=Math.sin(yaw),c=Math.cos(yaw)
  return new Vector3(p.x+a*s+b*c,p.y,p.z+a*c-b*s)
}
function berth(v:Vehicle){
  const end=v.lines[0]!.end.add(v.lines[1]!.end).scale(.5)
  const dir=end.subtract(v.home)
  dir.y=0
  return end.add(dir.normalize().scale(.8))
}
function anchor(v:Vehicle){
  if(v.spec.mode==='water')return berth(v)
  return v.access[knot(v)>0?1:0]!.computeWorldMatrix(true).getTranslation()
}
export function driving(manager:VehicleManager,floor:Floor,walker:Walker,camera:FreeCamera,keys:Set<string>,signal:AbortSignal){
  const sound=vehicleAudio(camera.getScene(),signal)
  const hud=document.createElement('div')
  hud.id='drive'
  hud.innerHTML='<div class="cluster"><strong></strong><small></small></div><button id="board"></button><div class="pedals"><button data-key="Space">Freno</button><button data-key="KeyQ">↓</button><button data-key="KeyF">↑</button><button data-key="KeyB">Bocina</button><button id="recover">Recuperar</button></div>'
  const lamps=vehicleLights(camera.getScene(),manager.vehicles,hud,signal)
  hud.hidden=true
  document.querySelector('main')!.append(hud)
  signal.addEventListener('abort',()=>hud.remove())
  const label=hud.querySelector('strong')!,help=hud.querySelector('small')!,board=hud.querySelector<HTMLButtonElement>('#board')!
  let active:Vehicle|undefined,near:Vehicle|undefined
  let motion:Motion,t=0,exiting=false,origin=Vector3.Zero(),clock=0,notice='',until=0
  let base=0,grade=0,cross=0,orbit=0,tilt=0
  const note=(s:string)=>{notice=s;until=clock+2}
  const safe=(p:Vector3)=>{
    const y=walker.support(p.x,p.z)
    if(y===undefined||!Number.isFinite(y))return
    return new Vector3(p.x,y,p.z)
  }
  function exitPoint(v:Vehicle){
    const {width,mode}=v.spec,p=v.root.position
    if(mode==='water'){
      if(Vector3.Distance(p,v.home)<1.3)return safe(berth(v))
      for(const side of [-1,1])for(const d of [.65,1.1,1.65]){
        const next=safe(point(p,motion.yaw,0,side*(width/2+d)))
        if(next&&next.y<3.4)return next
      }
      return
    }
    for(const side of [knot(v)])for(const a of [mode==='air'?.75:0,-.55,.55]){
      const next=safe(point(p,motion.yaw,a,side*(width/2+.69)))
      if(next&&Math.abs(next.y-p.y)<.46)return next
    }
  }
  function action(){
    if(document.body.dataset.screen!=='play')return
    if(!active){
      if(!near||near.lod!=='full')return
      active=near
      manager.setOccupied(active,true)
      const d=active.root.getDirection(Vector3.Left())
      motion=new Motion(active.spec.id,Math.atan2(d.x,d.z))
      motion.spin=active.spin
      motion.travel=active.travel
      origin=walker.position.clone()
      origin.y-=settings.eye
      base=motion.spring=active.root.position.y
      t=grade=cross=orbit=tilt=0
      exiting=false
      keys.clear()
      active.moored=false
      active.lines.forEach(l=>l.rope.isVisible=false)
    }else if(t===1&&!exiting){
      if(Math.abs(motion.speed)>.28||motion.lift>.01||motion.rotor>.02){note('Detente y espera antes de salir');return}
      const next=exitPoint(active)
      if(!next){note(active.spec.mode==='water'?'Acércate a la orilla o vuelve al amarre':'Busca espacio libre');return}
      origin=next
      exiting=true
      motion.speed=0
      keys.clear()
    }
  }
  function recover(){
    if(!active||exiting||t<1)return
    const v=active
    if(manager.vehicles.some(o=>o!==v&&Vector3.Distance(o.root.position,v.home)<(o.spec.length+v.spec.length)*.5)){
      note('La posición inicial está ocupada');return
    }
    v.root.position.copyFrom(v.home)
    v.rest.copyFrom(v.homeRotation)
    v.root.rotationQuaternion!.copyFrom(v.rest)
    motion=new Motion(v.spec.id,heading(v))
    base=motion.spring=v.home.y
    grade=cross=orbit=tilt=0
    keys.clear()
    note('Vehículo recuperado')
  }
  board.onclick=action
  hud.querySelector<HTMLButtonElement>('#recover')!.onclick=recover
  for(const button of hud.querySelectorAll<HTMLButtonElement>('[data-key]')){
    const key=button.dataset.key!
    button.onpointerdown=e=>{button.setPointerCapture(e.pointerId);keys.add(key)}
    button.onlostpointercapture=button.onpointercancel=button.onpointerup=()=>{keys.delete(key)}
  }
  function release(){
    if(!active)return
    lamps.clear()
    sound.clear()
    const v=active
    manager.setOccupied(v,false)
    board.disabled=false
    if(motion.lift>0){
      v.root.position.copyFrom(v.home)
      v.root.rotationQuaternion!.copyFrom(v.homeRotation)
      if(v.shade)v.shade.isVisible=true
    }
    v.rest.copyFrom(v.spec.mode==='water'?Quaternion.RotationYawPitchRoll(motion.yaw+Math.PI/2,0,0):v.root.rotationQuaternion!)
    v.moored=v.spec.mode==='water'&&Vector3.Distance(v.home,v.root.position)<1.3
    v.lines.forEach(l=>l.rope.isVisible=v.moored)
    v.travel=motion.travel
    v.spin=motion.spin
    v.actuate?.(motion,0,floor)
    active=near=undefined
    hud.hidden=true
    document.body.removeAttribute('data-driving')
  }
  function simulate(v:Vehicle,dt:number,pad:Pad){
    const m=motion,p=v.root.position,{mode,id,width,length}=v.spec
    const air=mode==='air',boat=mode==='water'
    const axis=(a:string,b:string)=>Number(keys.has(a))-Number(keys.has(b))
    const s=manager.surface
    m.step(dt,pad.forward+axis('KeyW','KeyS')+axis('ArrowUp','ArrowDown'),
      pad.right+axis('KeyD','KeyA')+axis('ArrowRight','ArrowLeft'),keys.has('Space'),axis('KeyF','KeyQ'),
      (distance,yaw,lift)=>{
        if(!distance&&yaw===m.yaw&&lift===m.lift)return true
        const next=point(p,yaw,distance,0)
        // La extensión del parque tiene su propio pavimento fuera del DSM inicial.
        // En tierra, el índice de superficies valida tanto el centro como el perímetro.
        if((air||boat)&&(next.x<s.west||next.x>s.east||next.z<s.south||next.z>s.north))return false
        if(boat){
          for(const a of [-.48,-.24,0,.24,.48])for(const b of [-.44,0,.44]){
            const {x,z}=point(next,yaw,a*length,b*width)
            if(!s.inside(x,z)||floor.occupied(x,z,id)||floor.materialAt(x,z)==='P05:'+pier.id||floor.materialAt(x,z)==='P07:piso')return false
          }
        }else if(air&&lift>12){
          base=Math.max(0,s.height(next.x,next.z))
        }else{
          const ground=floor(next.x,next.z,id)
          if(ground===undefined||!air&&Math.abs(ground-base)>.48){
            if(air)note('Busca terreno despejado')
            return false
          }
          let front=0,back=0,left=0,right=0
          // Comparar la pendiente por metro de apoyo, no el desnivel de una moto
          // aplicado a la batalla de una camioneta. El salto del centro sigue acotado.
          const cornerLimit=Math.max(.65,.4*Math.hypot(length*.46,width*.45))
          for(const a of [-1,0,1])for(const b of [-1,1]){
            const {x,z}=point(next,yaw,a*length*.46,b*width*.45)
            const h=floor(x,z,id)
            const limit=air ? .32 : a===0 ? .65 : cornerLimit
            if(h===undefined||Math.abs(h-ground)>limit)return false
            if(a===1)front+=h
            if(a===-1)back+=h
            if(b<0)left+=h
            else right+=h
          }
          if(air){
            for(const a of [-3,-4.5,-6.25]){
              const q=point(next,yaw,a,0)
              if(floor(q.x,q.z,id)===undefined)return false
            }
          }
          grade=(front-back)/(1.84*length)
          cross=(right-left)/(2.7*width)
          base=ground+(air?.018:0)
        }
        p.x=next.x;p.z=next.z
        return true
      })
    if(mode==='land'){
      // Estimar el plano de apoyo en los neumáticos, no en los parachoques.
      const front=v.parts.get('hubFL')??v.parts.get('hubF')
      const rear=v.parts.get('hubRL')??v.parts.get('hubR')
      if(front&&rear){
        const a=front.position
        const b=rear.position
        const sample=(advance:number,side:number)=>{
          const at=point(p,m.yaw,advance,side)
          return floor(at.x,at.z,id)??base
        }
        const paired=Math.abs(a.z+b.z)>.1
        const fl=sample(a.x,a.z),fr=paired?sample(a.x,-a.z):fl
        const rl=sample(b.x,b.z),rr=paired?sample(b.x,-b.z):rl
        grade=Math.atan2(fl+fr-rl-rr,2*(a.x-b.x))
        cross=paired?Math.atan2(fr+rr-fl-rl,2*Math.abs(a.z+b.z)):0
        base=(fl+fr+rl+rr)/4-(a.x+b.x)*.5*Math.tan(grade)
      }
    }
    const phase=clock*1.2+p.x*.13+p.z*.08
    p.y=boat?(id==='fish'?.32:id==='sport'?.14:0)+.035*Math.sin(phase):m.suspend(base,dt)+m.lift
    if(v.shade)v.shade.isVisible=m.lift<.15
    const pitch=boat?.018*Math.sin(phase*.81):grade
    const bank=boat?.025*Math.cos(phase):cross
    const q=Quaternion.RotationYawPitchRoll(m.yaw+Math.PI/2,m.roll-bank,-pitch-m.pitch)
    Quaternion.SlerpToRef(v.root.rotationQuaternion!,q,1-Math.exp(-dt*12),v.root.rotationQuaternion!)
    v.root.computeWorldMatrix(true)
  }
  function view(v:Vehicle,third:boolean,dt:number){
    const {mode,length}=v.spec,air=mode==='air'
    const yaw=motion.yaw+(third?orbit:clamp(orbit,-1.42,1.42)),p=v.root.position
    const follow=third||t<.8
    const distance=(air?11:length+3)+Math.abs(motion.speed)*.12
    const eye=follow?point(p,yaw,-distance*Math.cos(tilt),0):v.cameras[0]!.computeWorldMatrix(true).getTranslation()
    if(follow)eye.y+=Math.max(1.5,(air?4.8:mode==='water'?4:2.85)+distance*Math.sin(tilt))
    const target=follow?point(p,motion.yaw,1,0):point(eye,yaw,2,0)
    target.y+=follow?(air?1.4:1):-Math.tan(tilt)*2
    const blend=1-Math.exp(-dt*(follow?6:16))
    Vector3.LerpToRef(camera.position,eye,blend,camera.position)
    const aim=target.subtract(camera.position)
    const delta=Math.atan2(aim.x,aim.z)-camera.rotation.y
    camera.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*blend
    camera.rotation.x=ease(camera.rotation.x,-Math.atan2(aim.y,Math.hypot(aim.x,aim.z)),12,dt)
    camera.fov=ease(camera.fov,follow?.86+Math.abs(motion.speed)*.005:1.17,7,dt)
  }
  return {
    action,recover,release,light:lamps.key,
    get active(){return active},
    look(dx:number,dy:number){
      orbit+=dx*settings.sensitivity
      tilt=clamp(tilt+dy*settings.sensitivity,-.29,1.1)
    },
    update(dt:number,pad:Pad,model:Rider,third:boolean){
      clock+=dt
      if(!active){
        near=manager.vehicles.find(v=>{
          if(v.lod!=='full')return false
          const p=walker.position
          if(v.spec.mode==='water'&&!v.moored){
            const d=p.subtract(v.root.position),f=v.root.getDirection(Vector3.Left())
            return Math.abs(d.x*f.x+d.z*f.z)<v.spec.length/2&&Math.abs(d.x*f.z-d.z*f.x)<v.spec.width/2+1.95
          }
          const a=anchor(v)
          return Math.hypot(p.x-a.x,p.z-a.z)<1.95&&Math.abs(p.y-settings.eye-a.y)<1.2
        })
        hud.hidden=!near
        hud.dataset.mode='walk'
        board.textContent=pad.active?'Conducir':'E — Conducir'
        return false
      }
      const v=active,m=motion,air=v.spec.mode==='air'
      document.body.dataset.driving=v.spec.mode
      hud.hidden=false
      hud.dataset.mode=v.spec.mode
      const hasHorn=v.spec.mode==='land'&&v.spec.id!=='bike'
      hud.toggleAttribute('data-horn',hasHorn)
      t=clamp(t+(exiting?-1:1)*dt/1.38,0,1)
      if(exiting&&air)m.step(dt,0,0,true,0,()=>true)
      if(t===1&&!exiting){
        const before=v.root.position.clone()
        simulate(v,dt,pad)
        if(!third)camera.position.addInPlace(v.root.position.subtract(before))
      }
      const throttle=pad.forward+Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))
      const surface=v.spec.mode==='land'?floor.materialAt(v.root.position.x,v.root.position.z,true):undefined
      const braking=keys.has('Space')||throttle*m.speed<0
      lamps.update(v,braking,m.speed<-.05)
      sound.update(v,m,dt,t,exiting,third,throttle,braking,keys.has('KeyB'),surface??'')
      v.actuate?.(m,t,floor)
      model?.ride(v,origin,t,knot(v),m.steer)
      view(v,third,dt)
      label.textContent=Math.round(Math.abs(m.speed)*3.6)+' km/h'+(m.speed<-.08?' · R':'')+(air?' · '+Math.round(m.lift)+' m':'')
      help.textContent=clock<until?notice:pad.active?(air?'↑ Elevar · ↓ Aterrizar':'Desliza para dirigir'):'WASD · Espacio frena · C Cámara · R Recuperar'+(air?' · F Subir · Q Bajar':hasHorn?' · B Bocina':'')
      board.textContent=pad.active?'Salir':'E — Salir'
      board.disabled=t<1
      if(exiting&&t===0){
        walker.position.copyFrom(origin).y+=settings.eye
        walker.yaw=m.yaw
        walker.pitch=.12
        board.disabled=false
        release()
      }
      return true
    }
  }
}
