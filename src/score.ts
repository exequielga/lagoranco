import type {AudioManager} from './audio'
import title from '../runtime/audio/music/Ranco.mp3?url&no-inline'
import shore from '../runtime/audio/music/Ribera.mp3?url&no-inline'
import mist from '../runtime/audio/music/Bruma.mp3?url&no-inline'

type Track=Awaited<ReturnType<AudioManager['play']>>

export function score(audio:AudioManager,signal:AbortSignal){
  let mode:string|undefined,revision=0,pending=false
  let current:Track|undefined,previous=''
  let wait=0,last=audio.time
  const quiet=()=>40+Math.random()*65

  function tick(){
    const now=audio.time,dt=now-last
    last=now
    if(!audio.running||pending||(mode!=='home'&&mode!=='play'))return
    const menu=mode==='home'
    if(current){
      if(!current.ended)return
      current=undefined
      wait=menu?18+Math.random()*22:quiet()
    }
    wait-=dt
    if(wait>0||(['Music','Master'] as const).some(k=>{
      const level=audio.level(k)
      return level.muted||!level.volume
    }))return
    const url=menu?title:previous===shore?mist:previous===mist?shore:Math.random()<.5?shore:mist
    const token=revision
    pending=true
    // Una sola pista decodificada. La fuente conserva el búfer hasta terminar.
    void audio.play('Music',url,{menu,level:0}).then(track=>{
      if(signal.aborted||token!==revision){track.stop();return}
      current=track
      if(!menu)previous=url
      track.level(menu?.47:.115)
    }).catch(()=>{wait=30}).finally(()=>{
      audio.release(url)
      pending=false
    })
  }
  const timer=setInterval(tick,300)
  signal.addEventListener('abort',()=>clearInterval(timer),{once:true})
  return (next:string|undefined)=>{
    if(mode===next)return
    if(next==='home'||mode==='home'){
      revision++
      const outgoing=current
      if(outgoing&&mode!=='home')outgoing.stop()
      if(outgoing&&mode==='home'){
        outgoing.stop(1.9)
      }
      current=undefined
      wait=next==='home'?0:7+Math.random()*10
    }
    mode=next
    last=audio.time
  }
}
