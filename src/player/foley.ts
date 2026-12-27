import type {Scene} from '@babylonjs/core/scene'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import {Ray} from '@babylonjs/core/Culling/ray'
import {audioFor} from '../audioMenu'
import {settings} from './config'
import {mix} from './animations'

const files=import.meta.glob<string>('../../runtime/audio/player/*.mp3',{eager:true,query:'?url&no-inline',import:'default'})
const clips=new Map(Object.entries(files).map(([path,url])=>[path.split('/').pop()!.slice(0,-4),url]))

export function surface(name=''){
  if(/madera|184516326|Tablas/.test(name))return 'wood'
  if(/verde|cesped|parque/.test(name))return 'grass'
  if(/playa|cala|grava|ripio/.test(name))return 'gravel'
  if(/arena|borde|suelo|resto/.test(name))return 'sand'
  return 'cement'
}

export class Contacts {
  private phase=0
  private speed=0
  private elapsed=1
  step(dt:number,distance:number,pose?:number,scale=1){
    const speed=distance/dt
    this.elapsed+=dt
    this.speed+=(speed-this.speed)*(1-Math.exp(-16*dt))
    if(speed<=.15){this.phase=0;return false}
    // En primera persona el esqueleto duerme. Usar la misma zancada del mezclador.
    const before=this.phase
    const next=pose??(before+distance/(Math.max(1.32,mix(this.speed).stride)*scale))%1
    this.phase=next
    if(this.elapsed<.12||!((before<.5&&next>=.5)||next<before))return false
    this.elapsed=0
    return true
  }
}

export function playerSounds(scene:Scene,materialAt:(x:number,z:number)=>string|undefined){
  const audio=audioFor(scene)
  const contacts=new Contacts()
  const last=new Map<string,number>()
  const ready=new Set<string>()
  const loading=new Set<string>()
  function prepare(name:string){
    if(!audio||loading.has(name)||ready.has(name))return
    loading.add(name)
    void audio.preload([clips.get(name)!]).then(()=>ready.add(name)).catch(()=>{}).finally(()=>loading.delete(name))
  }
  let walking=false,started=false,effort=0,breath=1,cloth=0,voice='male'
  function play(name:string,level:number,rate:number,duration=.5){
    if(!audio)return
    if(!ready.has(name)){prepare(name);return}
    const prior=last.get(name)
    const index=prior===undefined?Math.floor(Math.random()*4):(prior+1+Math.floor(Math.random()*3))%4
    last.set(name,index)
    void audio.play('Player',clips.get(name)!,{offset:index*duration,duration,
      level:level*(.88+.24*Math.random()),rate:rate*(.97+.06*Math.random())}).catch(()=>ready.delete(name))
  }
  const overlays=scene.meshes.filter(m=>m.name.startsWith('P08H:')||m.name==='Tablas'||m.material?.name==='Tablas')
  const ray=new Ray(Vector3.Zero(),Vector3.Down(),.65)
  function ground(p:Vector3){
    const name=materialAt(p.x,p.z)
    const pier=name==='P07:piso'
    ray.origin.set(p.x,p.y-settings.eye+.3,p.z)
    for(const mesh of overlays){
      if(pier===mesh.name.startsWith('P08H:'))continue
      if(ray.intersectsMesh(mesh,true).hit)return pier?'wood':surface(mesh.name)
    }
    return surface(name)
  }
  return {
    voice(female:boolean){
      const next=female?'female':'male'
      if(next===voice)return
      audio?.release(clips.get(voice)!)
      ready.delete(voice)
      voice=next
      breath=1.5
    },
    update(dt:number,distance:number,p:Vector3,phase?:number,scale=1){
      if(!audio?.active||!audio.audible('Player'))return
      if(!started){
        started=true
        prepare(ground(p))
        prepare('cloth')
      }
      if(!walking&&distance>0){
        walking=true
        for(const name of ['grass','cement','sand','gravel','wood'])prepare(name)
      }
      if(!ready.has(voice)&&breath>.5)prepare(voice)
      const intensity=Math.min(1,distance/dt/7)
      effort+=(intensity-effort)*(1-Math.exp(-dt/(intensity>effort?3:6)))
      breath-=dt
      cloth-=dt
      if(breath<=0){
        play(voice,.023+.24*effort**1.6,.84+.24*effort,1.35)
        breath=3.5-2.1*effort+Math.random()*.23
      }
      if(contacts.step(dt,distance,phase,scale)){
        play(ground(p),.31+.29*intensity,.96+.15*intensity)
        if(cloth<=0){
          play('cloth',.045+.045*intensity,.96+.11*intensity)
          cloth=.42+Math.random()*.44
        }
      }
    }
  }
}
