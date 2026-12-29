import type {Scene} from '@babylonjs/core/scene'
import type {AudioManager} from './audio'
import {wind,climate} from './cycle'
import waves from '../runtime/audio/oleaje.mp3?url&no-inline'
import stones from '../runtime/audio/guijarros.mp3?url&no-inline'
import leaves from '../runtime/audio/follaje.mp3?url&no-inline'
import sparrow from '../runtime/audio/chincol.mp3?url&no-inline'
import lapwing from '../runtime/audio/queltehue.mp3?url&no-inline'
import call from '../runtime/audio/queltehue2.mp3?url&no-inline'
import trees from '../runtime/vegetacion.json'
import street from '../runtime/vialidad.json'
import bay from '../runtime/ensenada.json'
import pier from '../runtime/muelle2.json'

type Point={x:number,y:number,z:number}
type Voice=Awaited<ReturnType<AudioManager['play']>>
type Zone={url:string,points:Point[],reach:number,gain:number,voice?:Voice,loading?:boolean,retry?:number}
const water=(x:number,z:number)=>({x,y:.1,z})
// Polilíneas acústicas en XZ local. Orilla P03, tablero P07 y enrocado P08E.1.
const shore=[water(512.48,310.31),water(584.09,354.67)]
const beach=[water(663.57,433.31),water(696.51,439.49),water(843.57,462.74)]
const main=[water(654.74,412.28),water(635.55,415.08),water(598.08,432.79),water(582.06,422.36)]
const second=[water(pier.anchor[0]!,pier.anchor[1]!),
  water((pier.deck[5]![0]!+pier.deck[6]![0]!)/2,(pier.deck[5]![1]!+pier.deck[6]![1]!)/2)]
const rocks=bay.edge.slice(5,47).map(p=>water(p[0]!,p[1]!))

export function nearest(p:Point,path:Point[],isolated=false){
  let best=Infinity,point=path[0]!
  for(let i=0;i<path.length;i++){
    const a=path[i]!,b=isolated?a:path[i+1]??a
    const dx=b.x-a.x,dz=b.z-a.z
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)))
    const x=a.x+dx*t,z=a.z+dz*t,d=(x-p.x)**2+(z-p.z)**2
    if(d<best){best=d;point={x,y:a.y,z}}
  }
  return {point,distance:Math.sqrt(best)}
}

export function soundscape(scene:Scene,audio:AudioManager,signal:AbortSignal){
  const crowns=[...trees.arboles.map(t=>t.xz),...street.copas].map(p=>({x:p[0]!,y:6,z:p[1]!}))
  const zones:Zone[]=[
    {url:waves,points:shore,reach:46,gain:.59},
    {url:waves,points:beach,reach:54,gain:.75},
    {url:waves,points:main,reach:35,gain:.57},
    {url:waves,points:second,reach:28,gain:.57},
    {url:stones,points:rocks,reach:40,gain:.87},
    {url:leaves,points:crowns,reach:62,gain:.65}
  ]
  let next=0,birdAt=0,lastBird='',lastTime=-1
  const warn=()=>{if(!signal.aborted)console.warn('Grabación ambiental no disponible')}
  return ()=>{
    const camera=scene.activeCamera,now=audio.time
    if(!audio.active||!camera)return
    if(now<lastTime){
      next=birdAt=0
      for(const z of zones){z.voice=undefined;z.retry=0}
    }
    if(now<next)return
    if(!birdAt||now-lastTime>3)birdAt=now+6+Math.random()*9
    lastTime=now
    next=now+.125
    if(audio.audible?.('Ambience')===false){
      for(const z of zones){
        if(!z.voice)continue
        z.voice.stop(.08)
        audio.release(z.url)
        z.voice=undefined
      }
      return
    }
    const ear=camera.globalPosition
    // Una voz de oleaje compartida entre los tramos próximos.
    let location=nearest(ear,shore),strength=0
    for(const z of zones){
      if(z.url!==waves)continue
      const hit=nearest(ear,z.points)
      const weight=z.gain*Math.min(1,Math.max(0,(z.reach-hit.distance)/12))/Math.max(9,hit.distance)
      if(weight>strength){strength=weight;location=hit}
    }
    for(const z of zones){
      if(z.url===waves&&z!==zones[0])continue
      const {point,distance}=z.url===waves?location:nearest(ear,z.points,z.url===leaves)
      const baseGain=z.url===waves?strength*Math.max(9,distance):z.gain*Math.min(1,Math.max(0,(z.reach-distance)/12))
      const gain=baseGain*(z.url===leaves?wind.speed:.72+.28*wind.speed)
      if(distance>(z.url===waves?62:z.reach+8)){
        if(z.voice){
          z.voice.stop(.35)
          audio.release?.(z.url)
        }
        z.voice=undefined
        continue
      }
      if(z.voice){
        z.voice.move(point)
        z.voice.level(gain)
      }else if(gain>0&&!z.loading&&now>=(z.retry??0)){
        z.loading=true
        void audio.play('Ambience',z.url,{loop:true,position:point,referenceDistance:9,
          level:0,offset:Math.random()*25,rate:.985+Math.random()*.03}).then(v=>{
          if(signal.aborted)v.stop()
          else z.voice=v
        }).catch(()=>{z.retry=now+30;warn()}).finally(()=>z.loading=false)
      }
    }
    if(now<birdAt||climate.x<.32||climate.y>.65)return
    birdAt=now+17+Math.random()*34
    const nearby=crowns.filter(p=>Math.hypot(ear.x-p.x,ear.z-p.z)<60)
    const perched=nearby.length>0&&(lastBird!==sparrow)
    const points=perched?nearby:[...shore,...beach,...rocks]
      .filter(p=>Math.hypot(ear.x-p.x,ear.z-p.z)<75)
    if(!points.length)return
    const point=points[Math.floor(Math.random()*points.length)]!
    const url=perched?sparrow:lastBird===lapwing?call:lastBird===call?lapwing:Math.random()<.5?lapwing:call
    if(url===lastBird)return
    lastBird=url
    void audio.play('Ambience',url,{position:point,referenceDistance:13,level:.29+Math.random()*.13}).then(()=>audio.release?.(url)).catch(warn)
  }
}
