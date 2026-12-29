import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector'
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial'
import type {Scene} from '@babylonjs/core/scene'
import type {DirectionalLight} from '@babylonjs/core/Lights/directionalLight'
import {weather} from './atmosphere'

// Luz diurna, lluvia, neblina, humedad residual.
export const climate=new Vector4(1,0,0,0)
export const solar=new Vector3(0,1,0)
export const wind={speed:1}
const types=['partial','clear','overcast','rain','fog']
const targets=[
  [.5,0,0,1],[.15,0,0,.65],[.85,0,.12,1.16],[.96,1,.23,1.65],[.66,0,1,.36]
] as const
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
function smooth(x:number){const t=clamp(x);return t*t*(3-2*t)}
export function hourStep(from:number,to:number){
  return (to-from+36)%24-12
}
// Trayectoria estival aproximada, eje Z norte. Mediodia solar a las 13 h.
export function sunAt(hour:number,out:Vector3){
  const t=(hour-13)*Math.PI/12,lat=-40.32*Math.PI/180,decl=-.385
  const meridian=Math.cos(decl)*Math.cos(t)
  return out.set(-Math.cos(decl)*Math.sin(t),
    Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*meridian,
    Math.cos(lat)*Math.sin(decl)-Math.sin(lat)*meridian)
}

export function installCycle(scene:Scene){
  const auto=document.querySelector<HTMLInputElement>('#dayCycle')!
  const hour=document.querySelector<HTMLInputElement>('#dayHour')!
  const label=document.querySelector<HTMLElement>('#clockLabel')!
  const selector=document.querySelector<HTMLSelectElement>('#climate')!
  const key='ranco.cycle'
  try{
    const data=JSON.parse(localStorage.getItem(key)??'{}')
    auto.checked=data.auto!==false
    if(Number.isFinite(data.hour)&&data.hour>=0&&data.hour<24)hour.value=String(data.hour)
    if([...types,'auto'].includes(data.sky))selector.value=data.sky
  }catch{}
  let current=+hour.value,elapsed=0,manual=false
  const save=()=>{
    try{localStorage.setItem(key,JSON.stringify({auto:auto.checked,hour:+hour.value,sky:selector.value}))}catch{}
  }
  hour.oninput=()=>{manual=true;auto.checked=false;save()}
  auto.onchange=()=>{manual=true;save()}
  selector.onchange=save
  const query=new URLSearchParams(location.search)
  const fixed=query.has('altura')||query.has('azimut')
  const initial=solar.clone()
  const emitters: Array<[PBRMaterial,number]>=[]
  const wet:Array<[PBRMaterial,number]>=[]
  for(const m of scene.materials){
    if(!(m instanceof PBRMaterial))continue
    if(m.name==='Farol encendido')emitters.push([m,2.4])
    if(m.name==='Cristal caseta'||m.name==='Cristal FFCC')emitters.push([m,.79])
    if(m.name==='Opal')emitters.push([m,.16])
    if(m.roughness!=null&&/hormig|losas|tablas|piedra|pavim|costa suelo|grava|calzada|liston|asfalto|cemento|adoqu/i.test(m.name))wet.push([m,m.roughness])
  }
  const direction=Vector3.Zero(),last=Vector3.Zero()
  let previous=performance.now(),first=true,age=0
  scene.onBeforeRenderObservable.add(()=>{
    const now=performance.now(),dt=Math.min(1,(now-previous)/1000)
    previous=now
    elapsed+=dt
    if(auto.checked){
      current=(current+dt/60)%24
      hour.value=String(current)
    }else current=(current+hourStep(current,+hour.value)*(1-Math.exp(-dt*2))+24)%24
    const mins=Math.round((auto.checked?current:+hour.value)*60)%1440
    const text=String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0')
    if(label.textContent!==text)label.textContent=text
    if(fixed&&!manual)solar.copyFrom(initial)
    else sunAt(current,solar)
    const index=selector.value==='auto'?Math.floor(elapsed/150)%targets.length:types.indexOf(selector.value)
    const target=targets[index]??targets[0]
    const blend=first?1:1-Math.exp(-dt*(selector.value==='auto' ? .11 : .84))
    weather.z+=(target[0]-weather.z)*blend
    climate.y+=(target[1]-climate.y)*blend
    climate.z+=(target[2]-climate.z)*blend
    wind.speed+=(target[3]-wind.speed)*blend
    weather.w=1+climate.z*88
    climate.w+=(climate.y-climate.w)*(first?1:1-Math.exp(-dt*(climate.y>climate.w ? .34 : .032)))
    climate.x=smooth((solar.y+.13)/.28)
    const night=1-smooth((solar.y+.04)/.15)
    const cloud=smooth((weather.z-.5)*2)
    const day=climate.x
    const power=.23+day*.77
    const sunPower=smooth(Math.abs(solar.y)/.19)
    const ambient=scene.getLightByName('ambiente')!
    ambient.intensity=(scene.environmentTexture ? .4 : .68)*(.48+.52*day)
    ambient.diffuse.set(.48+.34*day,.63+.28*day,1)
    scene.environmentIntensity=(.068+.24*day)*(1-.47*cloud)
    scene.fogDensity=.00142+.006*climate.z
    scene.fogColor.set(.085+.655*day,.136+.699*day,.24+.675*day)
    for(const [m,amount] of emitters)m.emissiveColor.set(amount*night,.68*amount*night,.32*amount*night)
    for(const [m,rough] of wet)m.roughness=rough*(1-.47*climate.w)
    solar.scaleToRef(solar.y<0?-1:1,direction)
    direction.y=Math.max(.12,direction.y)
    direction.normalize()
    // Desplazar el mapa y su luz juntos. No reproyectar la cache con otra matriz.
    age+=dt
    const delta=Vector3.DistanceSquared(direction,last)
    const refresh=first||delta>.012||(age>.35&&delta>.00045)
    if(refresh){last.copyFrom(direction);age=0}
    for(const source of scene.lights){
      if(source.name==='Luz difusa del lago')source.intensity=.22*power
      const pier=source.name==='Luz muelle',player=source.name==='Luz del jugador'
      if(!pier&&!player&&source.name!=='Sol costanera')continue
      const lamp=source as DirectionalLight
      lamp.intensity=(pier?2.1:1.5)*power*(.09+.91*sunPower)*(1-.79*cloud)
      lamp.diffuse.set(.53+.47*day,.67+.28*day-.17*day*(1-sunPower),1-.12*day-.37*day*(1-sunPower))
      if(player||refresh){
        direction.scaleToRef(-1,lamp.direction)
        if(!player){
          direction.scaleToRef(pier?110:248,lamp.position)
          lamp.position.addInPlaceFromFloats(pier?623:620,0,pier?427:365)
          lamp.getShadowGenerator()?.getShadowMap()?.resetRefreshCounter()
        }
      }
    }
    first=false
  },-1,true)
}
