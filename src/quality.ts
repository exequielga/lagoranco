import type {Scene} from '@babylonjs/core/scene'
import {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import {mobile} from './player/touch'

const modes=['bajo','medio','alto','ultra']
const key='ranco.quality'
export function preference(query:string){
  let value=new URLSearchParams(query).get('calidad')
  try{value??=localStorage.getItem(key)}catch{}
  return modes.includes(value??'')?value!:'auto'
}
export function initialLevel(query:string){
  const n=modes.indexOf(preference(query))
  return n<0?(mobile()?0:1):n
}
export const mirrorLimits=[0,384,768,1024]
export const shadowSizes=[1024,2048,2048,3072]
export const graphics={level:1,detail:1}

// Ventanas independientes. Un ascenso fallido alarga la espera del siguiente.
export class Governor{
  private elapsed=0
  private frames=0
  private streak=0
  private delay=3000
  private retry=0
  constructor(private handheld:boolean){}
  sample(ms:number,level:number){
    if(ms<=0||ms>1000)return level
    this.retry=Math.max(0,this.retry-ms)
    if(this.delay>0){this.delay-=ms;return level}
    this.elapsed+=ms
    this.frames++
    if(this.elapsed<2000)return level
    const fps=1000*this.frames/this.elapsed
    this.elapsed=this.frames=0
    if(fps<(this.handheld?29:52))this.streak=Math.min(0,this.streak)-1
    else if(fps>=(this.handheld?45:58)&&!this.retry)this.streak=Math.max(0,this.streak)+1
    else this.streak=0
    const next=this.streak<=-2?Math.max(0,level-1):this.streak>=5?Math.min(3,level+1):level
    if(next!==level){
      if(next<level)this.retry=60000
      this.delay=4000
      this.streak=0
    }
    return next
  }
}

export function qualityControls(scene:Scene,canvas:HTMLCanvasElement,signal:AbortSignal){
  const engine=scene.getEngine(),handheld=mobile()
  const select=document.querySelector<HTMLSelectElement>('#quality')!
  select.value=preference(location.search)
  let governor=new Governor(handheld)
  const fit=()=>{
    const pixels=canvas.clientWidth*canvas.clientHeight
    if(!pixels)return
    const budget=(handheld?[650000,1050000,1600000,2300000]:[1100000,2100000,3700000,8300000])[graphics.level]!
    const scale=Math.max(1/devicePixelRatio,Math.sqrt(pixels/budget))
    if(Math.abs(engine.getHardwareScalingLevel()-scale)>.001)engine.setHardwareScalingLevel(scale)
    else engine.resize()
  }
  const shadows=(level:number)=>{
    for(const name of ['Sol costanera','Luz muelle']){
      const shadow=scene.getLightByName(name)?.getShadowGenerator() as ShadowGenerator|null
      if(!shadow)continue
      const size=shadowSizes[level]!
      if(shadow.mapSize!==size){
        shadow.mapSize=size
        const map=shadow.getShadowMap()
        if(map)map.refreshRate=0
      }
      shadow.filteringQuality=level>=2?ShadowGenerator.QUALITY_HIGH:
        level===1?ShadowGenerator.QUALITY_MEDIUM:ShadowGenerator.QUALITY_LOW
      shadow.setDarkness(.065)
    }
  }
  scene.onBeforeRenderObservable.addOnce(()=>shadows(graphics.level))
  const apply=(level:number)=>{
    graphics.level=level
    fit()
    shadows(level)
  }
  select.onchange=()=>{
    try{localStorage.setItem(key,select.value)}catch{}
    const url=new URL(location.href)
    if(url.searchParams.has('calidad')){
      url.searchParams.delete('calidad')
      history.replaceState(history.state,'',url)
    }
    governor=new Governor(handheld)
    if(select.value!=='auto')apply(modes.indexOf(select.value))
  }
  const resize=new ResizeObserver(fit)
  resize.observe(canvas)
  signal.addEventListener('abort',()=>resize.disconnect(),{once:true})
  fit()
  let last=0
  scene.onBeforeRenderObservable.add(()=>{
    const now=performance.now(),ms=now-last
    last=now
    if(document.hidden)return
    if(select.value==='auto'&&ms<=1000){
      const next=governor.sample(ms,graphics.level)
      if(next!==graphics.level)apply(next)
    }
    graphics.detail+=Math.sign(graphics.level-graphics.detail)*Math.min(Math.abs(graphics.level-graphics.detail),ms/480,.32)
  })
}
