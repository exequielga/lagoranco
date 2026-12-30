import type {Scene} from '@babylonjs/core/scene'
import type {AudioManager} from '../audio'
import {audioFor} from '../audioMenu'
import type {Vehicle} from '../vehicleManager'
import {ease,smooth,type Motion} from './motion'

type Sound=Awaited<ReturnType<AudioManager['play']>>
const files=import.meta.glob<string>('../../runtime/audio/vehicles/*.mp3',{eager:true,query:'?url&no-inline',import:'default'})
const urls=new Map(Object.entries(files).map(([path,url])=>[path.split('/').pop()!.slice(0,-4),url]))

export function vehicleAudio(scene:Scene,signal:AbortSignal){
  const audio=audioFor(scene)
  const voices=new Map<string,Sound>(),pending=new Set<string>(),used=new Set<string>()
  const silent=new Map<string,number>()
  let drift=1,variation=1,change=0,spinning=false
  let generation=0,last=0,leaving=false,horn=false,braking=false,gear=0,rpm=0,inside=false
  let spray=0,shift=0,tick=0,started=false
  function clear(){
    generation++
    for(const voice of voices.values())voice.stop(.09)
    voices.clear()
    pending.clear()
    silent.clear()
    spinning=false
    drift=variation=1
    change=0
    for(const url of used)audio?.release(url)
    used.clear()
    last=rpm=gear=shift=tick=spray=0
    started=leaving=horn=braking=false
  }
  signal.addEventListener('abort',clear)
  return {clear,update(v:Vehicle,m:Motion,dt:number,t:number,exit:boolean,third:boolean,gas:number,brake:boolean,beep:boolean,ground:string){
    if(!audio?.active)return
    if(!audio.audible('SFX')){
      if(used.size)clear()
      last=t
      started=true
      leaving=exit
      return
    }
    const now=audio.time
    const {id,mode}=v.spec,p=v.root.position
    const air=mode==='air',boat=mode==='water',bike=id==='bike',moto=id==='moto',car=!bike&&!moto&&mode==='land'
    const motor=moto?'moto':'car'
    const cabin=!third&&(car||air)
    if(cabin!==inside){
      inside=cabin
      for(const voice of voices.values())voice.cabin(inside)
    }
    function play(name:string,level:number,rate=1,loop=false){
      if(pending.has(name)||voices.get(name)?.ended===false)return
      const url=urls.get(name)!
      const token=generation
      pending.add(name)
      used.add(url)
      void audio!.play('SFX',url,{position:p,referenceDistance:air?8:boat?6:4,rolloff:.7,cabin,
        level:loop?0:level,loop,rate:loop?rate:rate*(.975+.05*Math.random()),offset:loop?Math.random()*2:0
      }).then(sound=>{
        if(token!==generation||!audio!.active){sound.stop();return}
        voices.set(name,sound)
      }).catch(()=>{}).finally(()=>{if(token===generation)pending.delete(name)})
    }
    function layer(name:string,level:number,rate:number){
      const voice=voices.get(name)
      if(!voice||voice.ended){
        if(level>.002)play(name,level,rate,true)
        return
      }
      if(level<.001){
        const since=silent.get(name)??now
        silent.set(name,since)
        if(now-since>1.3){
          voice.stop(.05)
          voices.delete(name)
          silent.delete(name)
          return
        }
      }else silent.delete(name)
      voice.level(level,.085)
      voice.rate(rate*drift)
    }
    const doors=car||air
    if(exit!==leaving||!started){
      started=true
      leaving=exit
      if(doors)play('open',.32)
      if(exit){
        for(const [name,sound] of voices)if(sound.ended)voices.delete(name)
        for(const name of ['ignition','carStart','motoStart'])voices.get(name)?.stop(.1)
      }
      if(exit&&(car||moto))play(motor+'Off',.41)
      if(!exit)play('step',.18)
    }
    if(!exit&&last<.72&&t>=.72&&(car||moto))play(motor+'Start',.46)
    if(doors&&(!exit&&last<.86&&t>=.86||exit&&last>.23&&t<=.23))play('close',.41)
    if(exit&&last>.5&&t<=.5)play('step',.19)
    last=t
    const speed=Math.abs(m.speed)
    if((car||moto)&&!exit&&t===1){
      if(beep&&!horn)play('horn',.44,moto?1.16:1)
      horn=beep
      const next=m.speed<-.2?-1:Math.floor(speed/(moto?5:6))
      if(next!==gear&&audio.time>=shift){
        play(gear===0?'gear':'shift',.205)
        gear=next
        shift=audio.time+.56
      }
    }
    if(mode==='land'&&brake&&!braking&&speed>.4)play(bike?'cycleBrake':'brake',bike?.25:.16)
    braking=brake
    if(boat&&speed>1&&audio.time>=spray){
      play('spray',.12+.09*smooth(speed/8))
      spray=audio.time+2+Math.random()*4
    }
    if(air&&m.rotor>.02&&!spinning){
      spinning=true
      play('ignition',.24)
    }
    if(m.rotor<.01)spinning=false
    if(audio.time>=change){
      variation=.989+.022*Math.random()
      change=audio.time+1.5+Math.random()*2
    }
    drift=ease(drift,variation,1.4,dt)
    const load=brake?0:Math.min(1,Math.abs(gas))
    const speedRatio=smooth(speed/(boat?10:bike?6:18))
    const target=air?m.rotor:boat?.7*speedRatio+.3*load:
      Math.min(1,.17+speed/(6.6*(1+Math.max(0,gear)*.67))*.65+load*.24)
    rpm=ease(rpm,target,air?14:load?6:3,dt)
    tick-=dt
    if(tick>0)return
    tick=.04
    for(const [name,sound] of voices){
      if(sound.ended)voices.delete(name)
      else sound.move(p)
    }
    const run=exit?0:smooth((t-.76)/.24)
    if(air){
      const gain=smooth(rpm/.72)
      layer('rotor',.38*gain,.32+rpm*.7)
      layer('turbine',.23*gain,.45+rpm*.59)
      layer('flight',.21*smooth(m.lift/4),.88+.16*speedRatio)
    }else if(boat){
      layer('lowBoat',run*(.32-.19*rpm),.87+rpm*.46)
      layer('outboard',run*.41*rpm,.65+rpm*.57)
      layer('wake',.29*smooth(speed/5),.85+.25*speedRatio)
    }else{
      const rough=/playa|cala|grava|ripio|verde|arena|parque|cesped|suelo|resto|borde/.test(ground)
      const rolling=smooth(speed/4)*(bike?.09:.19)
      layer('gravel',rough?rolling:0,.72+.48*speedRatio)
      layer('road',rough?0:rolling,.74+.48*speedRatio)
      if(bike){
        const moving=smooth(speed/1.6)
        layer('pedal',moving*load*.29,.63+.65*speedRatio)
        layer('free',moving*(1-load)*.21,.68+.55*speedRatio)
      }else{
        const tuning=id==='pickup'?.83:id==='suv'?.92:id==='hatch'?1.09:1
        const power=smooth((rpm-.16)/.78)
        const dip=shift-audio.time>.32?.68:1
        layer(motor+'Idle',run*(.33-.235*power),tuning*(.83+rpm*.47))
        layer(motor+'Load',run*power*.44*dip,tuning*(.69+rpm*.65))
      }
    }
  }}
}
