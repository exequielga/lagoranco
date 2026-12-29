import {Constants} from '@babylonjs/core/Engines/constants'
import {ShaderStore} from '@babylonjs/core/Engines/shaderStore'
import {PostProcess} from '@babylonjs/core/PostProcesses/postProcess'
import '@babylonjs/core/Shaders/ShadersInclude/helperFunctions'
import '@babylonjs/core/Shaders/ShadersInclude/imageProcessingFunctions'
import type {Scene} from '@babylonjs/core/scene'
import {climate,wind} from './cycle'
import {graphics} from './quality'
import {mobile} from './player/touch'

// El cielo, el agua y los materiales de la escena entregan color de pantalla.
// Linealizar una vez antes de combinar el brillo y aplicar el ajuste ACES de Babylon.
ShaderStore.ShadersStore['rancoFinishPixelShader']=`
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec2 pixel;
uniform float detail;
uniform vec3 rainfall;
float streaks(vec2 p,float speed){
  p.x+=p.y*rainfall.z*.105;
  p*=vec2(.077,.022);
  float column=floor(p.x);
  float seed=fract(sin(mod(column,8192.)*17.39)*2371.1);
  p.y+=rainfall.x*speed*(.72+seed*.3)+seed*93.;
  float chance=fract(sin(mod(floor(p.y),391.)+column*7.3)*839.);
  float dx=abs(fract(p.x)-.14-.72*chance);
  return step(.74,chance)*(1.-smoothstep(.005,.073,dx))*(1.-smoothstep(.03,.28,abs(fract(p.y)-.5)));
}
#define TONEMAPPING 2
#include<helperFunctions>
#include<imageProcessingFunctions>
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 readColor(vec2 offset){return texture2D(textureSampler,vUV+pixel*offset).rgb;}
vec3 bright(vec3 c){
  return min(c,vec3(1.45))*smoothstep(.87,1.04,luma(c));
}
void main(){
  vec4 base=texture2D(textureSampler,vUV);
  vec3 a=readColor(vec2(-1.,-1.)),b=readColor(vec2(1.,-1.));
  vec3 c=readColor(vec2(-1.,1.)),d=readColor(vec2(1.,1.));
  vec4 y=vec4(luma(a),luma(b),luma(c),luma(d));
  float center=luma(base.rgb);
  float lo=min(center,min(min(y.x,y.y),min(y.z,y.w)));
  float hi=max(center,max(max(y.x,y.y),max(y.z,y.w)));
  float contrast=hi-lo;
  vec3 color=base.rgb;
  // Muestreo a lo largo del borde. Evita difuminar texturas de bajo contraste.
  if(contrast>max(.055,.135*hi)){
    vec2 axis=vec2(y.z+y.w-y.x-y.y,y.x+y.z-y.y-y.w);
    float strength=max(abs(axis.x),abs(axis.y));
    axis/=strength+.035;
    vec3 inner=.5*(readColor(.62*axis)+readColor(-.62*axis));
    if(detail>0.){
      vec3 outer=.5*(readColor(1.64*axis)+readColor(-1.64*axis));
      if(luma(outer)>=lo&&luma(outer)<=hi)inner=mix(inner,outer,.35*min(1.,detail));
    }
    color=mix(color,inner,.64*smoothstep(.026,.24,strength));
    // Recuperar lineas subpixel aisladas que no tienen una tangente estable.
    float isolated=smoothstep(.14,.58,abs(center-dot(y,vec4(.25))));
    vec3 crossMean=.25*(readColor(vec2(1.,0.))+readColor(vec2(-1.,0.))
                       +readColor(vec2(0.,1.))+readColor(vec2(0.,-1.)));
    color=mix(color,crossMean,isolated*mix(.44,.14,smoothstep(1.,2.,detail)));
  }else{
    color+=clamp(color-.25*(a+b+c+d),vec3(-.035),vec3(.035))*(.09+.045*detail);
  }
  vec3 halo=.25*(bright(a)+bright(b)+bright(c)+bright(d));
  if(detail>1.){
    vec3 farGlow=bright(readColor(vec2(2.6,0.)))+bright(readColor(vec2(-2.6,0.)))
                +bright(readColor(vec2(0.,2.6)))+bright(readColor(vec2(0.,-2.6)));
    halo=mix(halo,.25*farGlow,.42*min(1.,detail-1.));
  }
  vec3 linearColor=toLinearSpace(max(color,vec3(0.)));
  linearColor+=halo*(.028+.012*detail)*(1.-smoothstep(.74,1.,center));
  vec3 mapped=ACESFitted(linearColor*1.55);
  // Conservar el detalle de sombra y los blancos del entorno ya expuesto.
  vec3 graded=mix(linearColor,mapped,.43);
  graded=mix(vec3(luma(graded)),graded,.965);
  if(rainfall.y>.005){
    vec2 coord=vUV/pixel;
    float rain=streaks(coord,11.);
    if(detail>0.)rain+=.55*min(1.,detail)*streaks(coord*1.72,14.);
    graded+=rainfall.y*rain*vec3(.066,.081,.091);
  }
  gl_FragColor=vec4(toGammaSpace(clamp(graded,0.,1.)),base.a);
}`

export function installFinish(scene:Scene){
  const engine=scene.getEngine(),caps=engine.getCaps()
  const half=!mobile()&&caps.textureHalfFloatRender&&caps.textureHalfFloatLinearFiltering
  const pass=new PostProcess('Acabado lacustre','rancoFinish',['pixel','detail','rainfall'],null,
    1,null,Constants.TEXTURE_BILINEAR_SAMPLINGMODE,engine,false,null,
    half?Constants.TEXTURETYPE_HALF_FLOAT:Constants.TEXTURETYPE_UNSIGNED_BYTE)
  scene.onBeforeRenderObservable.add(()=>{
    const pixels=engine.getRenderWidth()*engine.getRenderHeight()
    const samples=graphics.level<2||pixels>4200000?1:mobile()||pixels>2100000?2:4
    pass.samples=Math.min(samples,caps.maxMSAASamples||1)
  })
  pass.onApply=effect=>{
    effect.setFloat3('rainfall',performance.now()*.001,climate.y,wind.speed)
    effect.setFloat2('pixel',1/pass.width,1/pass.height)
    effect.setFloat('detail',graphics.detail)
  }
  // Compartir un unico destino entre las camaras de juego y diagnostico.
  for(const camera of scene.cameras)camera.attachPostProcess(pass)
}
