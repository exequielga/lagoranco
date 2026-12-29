import {Vector4} from '@babylonjs/core/Maths/math.vector'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {Texture} from '@babylonjs/core/Materials/Textures/texture'
import type {Scene} from '@babylonjs/core/scene'

// Una textura por escena. Ruido periodico filtrado para nubes y tintes del DEM.
const maps=new WeakMap<Scene,RawTexture>()
export function atmosphereMap(scene:Scene){
  const cached=maps.get(scene)
  if(cached)return cached
  const n=256,pixels=new Uint8Array(n*n*4)
  let seed=1211
  const random=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  const noise=Float32Array.from({length:n*n},random)
  function value(x:number,y:number,k:number){
    const u=x*k/n,v=y*k/n,i=Math.floor(u),j=Math.floor(v)
    const a=u-i,b=v-j,h=a*a*(3-2*a),t=b*b*(3-2*b)
    const row=j*n,next=(j+1)%k*n,right=(i+1)%k
    return (1-t)*((1-h)*noise[row+i]!+h*noise[row+right]!)+t*((1-h)*noise[next+i]!+h*noise[next+right]!)
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4
    const base=value(x,y,8)*.52+value(x,y,16)*.25+value(x,y,32)*.13
    pixels[i]=255*(base+value(x,y,64)*.065+value(x,y,128)*.035)
    pixels[i+1]=255*base/.9
    pixels[i+2]=255*noise[i/4]!
    pixels[i+3]=255
  }
  const map=RawTexture.CreateRGBATexture(pixels,n,n,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE)
  map.name='Atmosfera y laderas'
  map.wrapU=map.wrapV=Texture.WRAP_ADDRESSMODE
  map.gammaSpace=false
  maps.set(scene,map)
  return map
}

// Viento horizontal, cobertura y densidad de bruma. Sol ENU compartido con el IBL.
export const weather=new Vector4(.91,.41,.5,1)
export const airGLSL=`
uniform sampler2D climateMap;
uniform vec4 weather,climate;
vec3 daylightTint(){
  return mix(vec3(.105,.163,.273),vec3(1.),climate.x)*(1.-.27*climate.y);
}
uniform float detail;
vec3 skyline(vec3 dir){
  float forward=max(dot(dir,sun),0.);
  float low=1.-smoothstep(.04,.49,sun.y);
  return daylightTint()*(mix(vec3(.735,.836,.91),vec3(.96,.677,.46),low*(.32+.68*forward))
    +vec3(.14,.107,.064)*pow(forward,8.));
}
`
