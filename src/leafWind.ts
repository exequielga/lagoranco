import {MaterialPluginBase} from '@babylonjs/core/Materials/materialPluginBase'
import type {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial'
import type {Scene} from '@babylonjs/core/scene'
import type {UniformBuffer} from '@babylonjs/core/Materials/uniformBuffer'
import type {DirectionalLight} from '@babylonjs/core/Lights/directionalLight'
import {wind} from './cycle'
import {graphics} from './quality'

// Frecuencia, recorrido lateral en metros y transmisión de luz.
const species={
  parque:[1.26,.068,.29],colgante:[1.64,.14,.34],palma:[1.04,.095,.24],
  pasto:[2.7,.027,.16],brote:[2.05,.029,.22]
} as const

// Una fase por cuadro, compartida por los LOD y las pasadas de reflexión.
const clocks=new WeakMap<Scene,{frame:number,time:number,last:number}>()
export function windTime(scene:Scene){
  let clock=clocks.get(scene)
  if(!clock){
    clock={frame:-1,time:0,last:performance.now()}
    clocks.set(scene,clock)
  }
  if(clock.frame!==scene.getFrameId()){
    clock.frame=scene.getFrameId()
    const now=performance.now()
    clock.time+=Math.min(1,(now-clock.last)*.001)*wind.speed
    clock.last=now
  }
  return clock.time
}

export class LeafWind extends MaterialPluginBase{
  constructor(material:PBRMaterial,private speciesId:keyof typeof species,private sun:DirectionalLight){
    super(material,'Viento lacustre',210,{['LR_WIND_'+speciesId]:true},true,true)
  }

  getUniforms(){
    return {
      ubo:[{name:'windParams',size:4,type:'vec4'},{name:'leafLight',size:4,type:'vec4'}],
      vertex:'uniform vec4 windParams; uniform vec4 leafLight;'
    }
  }

  bindForSubMesh(buffer:UniformBuffer){
    const [frequency,amplitude,transmission]=species[this.speciesId]
    const d=this.sun.direction
    buffer.updateFloat4('windParams',windTime(this.sun.getScene()),frequency,amplitude*wind.speed,48+graphics.detail*24)
    buffer.updateFloat4('leafLight',-d.x,-d.y,-d.z,transmission*this.sun.intensity)
  }

  getCustomCode(stage:string):Record<string,string>|null{
    if(stage==='fragment')return {
      CUSTOM_FRAGMENT_DEFINITIONS:'varying float leafTransmission;',
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION:
        'finalEmissive+=surfaceAlbedo*vec3(.83,1.,.54)*leafTransmission;'
    }
    if(stage!=='vertex')return null
    const bend={
      pasto:'pow(clamp(position.y*8.0,0.,1.),2.)*min(1.,length(finalWorld[1].xyz))',
      palma:'smoothstep(.09,1.86,length(position.xz))',
      colgante:'smoothstep(.7,3.6,length(position.xz))*(1.2-.065*position.y)',
      parque:'smoothstep(1.8,7.4,position.y)',
      brote:'smoothstep(.7,1.9,position.y)'
    }[this.speciesId]
    return {
      CUSTOM_VERTEX_MAIN_END:this.speciesId==='pasto'?`
        #ifdef VERTEXCOLOR
          float dryPatch=.5+.5*sin(dot(finalWorld[3].xz,vec2(.73,1.21))+sin(finalWorld[3].x*2.8));
          vColor.rgb*=mix(vec3(.63,.78,.77),vec3(1.14,1.,.69),dryPatch);
        #endif
      `:'',
      CUSTOM_VERTEX_DEFINITIONS:'varying float leafTransmission;',
      CUSTOM_VERTEX_UPDATE_WORLDPOS:`
        vec3 toViewer=vEyePosition.xyz-worldPos.xyz;
        float rangeWind=length(toViewer);
        float windTime=windParams.x;
        float gustPhase=dot(worldPos.xz,vec2(.24,.17));
        float bendAmount=${bend};
        float fadeWind=1.-smoothstep(.68*windParams.w,windParams.w,rangeWind);
        if(fadeWind>0.){
          float gust=.64+.36*sin(.71*windTime-gustPhase);
          float phaseWind=windParams.y*windTime-2.4*gustPhase+worldPos.y*.66;
          float sway=gust*(sin(phaseWind)+.24*sin(phaseWind*2.7+worldPos.z));
          worldPos.xyz+=vec3(.91,-.12,.41)*(sway*windParams.z*bendAmount*fadeWind);
          vPositionW=worldPos.xyz;
        }
        float through=max(0.,-dot(toViewer/max(.01,rangeWind),leafLight.xyz));
        leafTransmission=leafLight.w*(.13+.79*through*through)*(.67+.33*bendAmount);
      `
    }
  }
}
