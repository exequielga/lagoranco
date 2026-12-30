import type {Scene} from '@babylonjs/core/scene'
import {Vector3} from '@babylonjs/core/Maths/math.vector'

export const channels={Master:'General',Music:'Música',Ambience:'Ambiente',SFX:'Efectos',UI:'Interfaz',Player:'Personaje'}
type Channel=keyof typeof channels
type Bus=Exclude<Channel,'Master'>
type Point=Pick<Vector3,'x'|'y'|'z'>
type Options={cabin?:boolean,menu?:boolean,loop?:boolean,level?:number,duration?:number,offset?:number,rate?:number,position?:Point,referenceDistance?:number,rolloff?:number}
type Voice={filter?:BiquadFilterNode,resumeLevel?:number,menu?:boolean,channel:Bus,volume:GainNode,spatial?:PannerNode,source?:AudioBufferSourceNode,
  buffer:AudioBuffer,loop:boolean,rate:number,duration?:number,offset:number,start:number,fadeEnd:number,ending:boolean}
const names=Object.keys(channels) as Channel[]
const defaults:Record<Channel,number>={Master:.84,Music:.8,Ambience:1,Player:.72,SFX:.8,UI:.65}
const key='ranco.audio.v1'
const clamp=(v:number)=>Math.max(0,Math.min(1,v))

export class AudioManager {
  private context?:AudioContext
  private gains=new Map<Channel,GainNode>()
  private levels=new Map<Channel,{volume:number,muted:boolean}>()
  private buffers=new Map<string,Promise<AudioBuffer>>()
  private voices=new Set<Voice>()
  private generations=new Map<Bus,number>()
  private paused=true
  private disposed=false
  private request=new AbortController()
  private axis=new Vector3()
  private forward=new Vector3()
  private up=new Vector3()

  constructor(private readonly scene:Scene){
    let saved:Record<string,{volume:number,muted:boolean}>={}
    try{saved=JSON.parse(localStorage.getItem(key)??'{}')??{}}catch{}
    for(const name of names){
      const value=saved[name]
      this.levels.set(name,{volume:Number.isFinite(value?.volume)?clamp(value!.volume):defaults[name],muted:value?.muted===true})
    }
  }
  private ducked=false
  reset(){
    for(const name of names)this.set(name,defaults[name],false)
  }
  audible(name:Channel){
    const bus=this.levels.get(name)!,master=this.levels.get('Master')!
    return !bus.muted&&!master.muted&&bus.volume>0&&master.volume>0
  }
  private duck(){
    const next=!this.paused&&this.audible('Ambience')&&
      [...this.voices].some(v=>v.channel==='Ambience'&&v.source&&!v.loop)
    if(next===this.ducked)return
    this.ducked=next
    this.apply('Music',next?.22:1.15)
  }
  private apply(name:Channel,seconds:number){
    const gain=this.gains.get(name)
    const {muted,volume}=this.levels.get(name)!
    if(gain)gain.gain.setTargetAtTime(muted?0:volume*(name==='Music'&&this.ducked?.52:1),this.time,seconds)
  }
  level(name:Channel){return {...this.levels.get(name)!}}
  set(name:Channel,volume:number,muted:boolean){
    if(!Number.isFinite(volume))return
    this.levels.set(name,{volume:clamp(volume),muted})
    this.apply(name,.018)
    if(name==='Ambience'||name==='Master')this.duck()
    try{localStorage.setItem(key,JSON.stringify(Object.fromEntries(this.levels)))}catch{}
  }
  async activate(){
    if(this.disposed)return
    if(this.context?.state==='closed'){
      for(const v of this.voices)this.remove(v)
      this.gains.clear()
      this.context=undefined
    }
    if(!this.context){
      const ctx=this.context=new AudioContext()
      const limiter=ctx.createDynamicsCompressor()
      limiter.threshold.value=-4
      limiter.knee.value=3
      limiter.ratio.value=18
      limiter.attack.value=.002
      limiter.release.value=.21
      limiter.connect(ctx.destination)
      for(const name of names){
        const gain=ctx.createGain(),level=this.level(name)
        gain.gain.value=level.muted?0:level.volume
        gain.connect(name==='Master'?limiter:this.gains.get('Master')!)
        this.gains.set(name,gain)
      }
    }
    if(this.context.state!=='running')await this.context.resume()
  }
  async focus(active:boolean){
    const ctx=this.context
    if(!ctx||this.disposed)return
    if(active)await this.activate()
    else await ctx.suspend()
  }
  private load(url:string){
    const ctx=this.context
    if(!ctx||this.disposed)throw Error('Activa el audio antes de cargar recursos')
    let pending=this.buffers.get(url)
    if(!pending){
      pending=fetch(url,{signal:this.request.signal}).then(async r=>{
        if(!r.ok)throw Error('Audio no disponible ('+r.status+')')
        return ctx.decodeAudioData(await r.arrayBuffer())
      }).catch(error=>{
        if(this.buffers.get(url)===pending)this.buffers.delete(url)
        throw error
      })
      this.buffers.set(url,pending)
    }
    return pending
  }
  async preload(urls:string[]){await Promise.all(urls.map(url=>this.load(url)))}
  release(url:string){this.buffers.delete(url)}
  private start(v:Voice){
    const ctx=this.context!
    if(this.paused&&!v.menu&&v.channel!=='UI')return
    if(v.resumeLevel!==undefined){
      const g=v.volume.gain,t=ctx.currentTime
      g.cancelScheduledValues(t)
      g.setValueAtTime(0,t)
      g.linearRampToValueAtTime(v.resumeLevel,t+.08)
      v.resumeLevel=undefined
    }
    const src=v.source=ctx.createBufferSource()
    src.buffer=v.buffer
    src.loop=v.loop
    if(src.playbackRate)src.playbackRate.value=v.rate
    src.connect(v.filter??v.spatial??v.volume)
    src.onended=()=>{if(v.source===src)this.remove(v)}
    v.start=ctx.currentTime
    if(v.duration===undefined)src.start(v.start,v.offset)
    else src.start(v.start,v.offset,v.duration)
  }
  private detach(v:Voice){
    const src=v.source
    if(src){src.onended=null;src.stop();src.disconnect();v.source=undefined}
  }
  private remove(v:Voice){
    this.detach(v)
    v.filter?.disconnect()
    v.spatial?.disconnect()
    v.volume.disconnect()
    this.voices.delete(v)
    if(v.channel==='Ambience'&&!v.loop)this.duck()
  }
  pause(paused:boolean){
    if(this.paused===paused)return
    this.paused=paused
    for(const v of this.voices){
      if(v.menu||v.channel==='UI')continue
      if(!paused){if(!v.ending)this.start(v);continue}
      if(v.ending){this.remove(v);continue}
      if(v.duration!==undefined){
        if(!v.source){this.remove(v);continue}
        v.ending=true
        v.volume.gain.setTargetAtTime(0,this.time,.006)
        v.source.stop(this.time+.03)
        continue
      }
      if(v.source){
        v.offset+=(this.context!.currentTime-v.start)*v.rate
        if(!v.loop&&v.offset>=v.buffer.duration){this.remove(v);continue}
        v.offset%=v.buffer.duration
        const src=v.source
        v.source=undefined
        const g=v.volume.gain,t=this.time
        v.resumeLevel=g.value
        g.cancelScheduledValues(t)
        g.setValueAtTime(g.value,t)
        g.linearRampToValueAtTime(0,t+.025)
        src.onended=()=>src.disconnect()
        src.stop(t+.025)
      }
    }
    this.duck()
  }
  get running(){return !this.disposed&&this.context?.state==='running'}
  get active(){return !this.disposed&&!this.paused&&this.context?.state==='running'}
  get time(){return this.context?.currentTime??0}
  private xyz(p:Point){return [p.x,p.y,this.scene.useRightHandedSystem?p.z:-p.z] as const}
  private create(channel:Bus,buffer:AudioBuffer,options:Options,fade=0){
    const ctx=this.context!
    if(this.disposed)throw Error('Audio cerrado')
    const volume=ctx.createGain()
    volume.connect(this.gains.get(channel)!)
    const level=clamp(options.level??1)
    volume.gain.value=level
    const v:Voice={menu:channel==='Music'&&options.menu,channel,volume,buffer,loop:!!options.loop,rate:options.rate??1,start:0,duration:options.duration,offset:(options.offset??0)%buffer.duration,ending:false,fadeEnd:ctx.currentTime+fade}
    if(options.position){
      const pan=v.spatial=ctx.createPanner()
      pan.distanceModel='inverse'
      pan.refDistance=Math.max(.01,options.referenceDistance??1)
      pan.rolloffFactor=Math.max(0,options.rolloff??1)
      pan.setPosition(...this.xyz(options.position))
      pan.connect(volume)
    }
    if(options.cabin!==undefined){
      const filter=v.filter=ctx.createBiquadFilter()
      filter.type='lowpass'
      filter.Q.value=-2
      filter.frequency.value=options.cabin?2200:16000
      filter.connect(v.spatial??volume)
    }
    if(fade){
      volume.gain.setValueAtTime(0,ctx.currentTime)
      volume.gain.linearRampToValueAtTime(level,v.fadeEnd)
    }
    this.voices.add(v)
    this.start(v)
    if(channel==='Ambience'&&!v.loop)this.duck()
    const manager=this
    let target=level
    return {
      get ended(){return !manager.voices.has(v)},
      stop:(fade=0)=>{
        if(!fade||!v.source){this.remove(v);return}
        v.ending=true
        volume.gain.setTargetAtTime(0,this.time,fade/5)
        v.source.stop(this.time+fade)
      },
      rate:(value:number)=>{
        const rate=Math.min(2,Math.max(.25,value))
        if(!v.source||Math.abs(v.rate-rate)<.003)return
        const now=ctx.currentTime
        v.offset=(v.offset+(now-v.start)*v.rate)%v.buffer.duration
        v.start=now
        v.rate=rate
        v.source.playbackRate.setTargetAtTime(rate,now,.055)
      },
      cabin:(inside:boolean)=>v.filter?.frequency.setTargetAtTime(inside?2200:16000,ctx.currentTime,.12),
      level:(value:number,seconds=.36)=>{
        if(target===value)return
        target=clamp(value)
        volume.gain.setTargetAtTime(target,ctx.currentTime,seconds)
      },
      move:(p:Point)=>{
        const pan=v.spatial
        if(!pan)return
        const [x,y,z]=this.xyz(p)
        if(!pan.positionX){pan.setPosition(x,y,z);return}
        pan.positionX.setTargetAtTime(x,ctx.currentTime,.075)
        pan.positionY.setTargetAtTime(y,ctx.currentTime,.075)
        pan.positionZ.setTargetAtTime(z,ctx.currentTime,.075)
      }
    }
  }
  async play(channel:Bus,url:string,options:Options={}){
    const buffer=await this.load(url)
    if(channel==='Player'&&this.paused)throw Error('Personaje en pausa')
    return this.create(channel,buffer,options)
  }
  async crossfade(channel:'Music'|'Ambience',url:string,seconds=1,options:Options={}){
    const token=(this.generations.get(channel)??0)+1
    this.generations.set(channel,token)
    const buffer=await this.load(url)
    if(this.disposed||token!==this.generations.get(channel))return
    const t=this.context!.currentTime
    const fade=this.paused||!Number.isFinite(seconds)?0:Math.max(0,seconds)
    const prior=[...this.voices].filter(v=>v.channel===channel&&!v.ending)
    const handle=this.create(channel,buffer,{loop:true,...options},fade)
    for(const v of prior){
      if(!fade||!v.source){this.remove(v);continue}
      v.ending=true
      const gain=v.volume.gain
      const level=gain.value
      gain.cancelScheduledValues(t)
      gain.setValueAtTime(level,t)
      gain.linearRampToValueAtTime(0,t+fade)
      v.source.stop(t+fade)
    }
    return handle
  }
  listen(){
    const camera=this.scene.activeCamera,listener=this.context?.listener
    if(!camera||!listener||this.paused||!this.voices.size)return
    camera.getDirectionToRef(this.axis.set(0,0,this.scene.useRightHandedSystem?-1:1),this.forward)
    camera.getDirectionToRef(Vector3.UpReadOnly,this.up)
    listener.setPosition(...this.xyz(camera.globalPosition))
    listener.setOrientation(...this.xyz(this.forward),...this.xyz(this.up))
  }
  dispose(){
    this.disposed=true
    this.request.abort()
    for(const v of this.voices)this.remove(v)
    this.buffers.clear()
    for(const gain of this.gains.values())gain.disconnect()
    this.gains.clear()
    void this.context?.close().catch(()=>{})
  }
}
