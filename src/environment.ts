import {airGLSL,atmosphereMap,weather} from './atmosphere'
import {solar,climate} from './cycle'
import {windTime} from './leafWind'
import {waterSurface} from './waterSurface'
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial'
import {CubeTexture} from '@babylonjs/core/Materials/Textures/cubeTexture'
import environmentUrl from '../runtime/tarde.env?url&no-inline'
import {graphics,initialLevel,mirrorLimits,shadowSizes} from './quality'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import {MirrorTexture} from '@babylonjs/core/Materials/Textures/mirrorTexture'
import {Plane} from '@babylonjs/core/Maths/math.plane'
import {Matrix,Vector2,Vector3,Vector4} from '@babylonjs/core/Maths/math.vector'
import {Frustum} from '@babylonjs/core/Maths/math.frustum'
import {Color3,Color4} from '@babylonjs/core/Maths/math.color'
import {Scene} from '@babylonjs/core/scene'
import type {DirectionalLight} from '@babylonjs/core/Lights/directionalLight'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'

export function mirrorSize(limit:number,width:number,height:number){
  return Math.min(limit,Math.max(256,64*Math.ceil(Math.max(width,height)/64)))
}

export function atmosphereSettings(query:string){
  const p=new URLSearchParams(query),level=initialLevel(query)
  const tier=Math.min(2,level)
  function angle(key:string,fallback:number,min:number,max:number){
    const n=Number(p.get(key)||fallback)
    return Math.min(max,Math.max(min,Number.isFinite(n)?n:fallback))*Math.PI/180
  }
  const a=angle('azimut',294,0,360),h=angle('altura',31,5,85)
  const sun=new Vector3(Math.sin(a)*Math.cos(h),Math.sin(h),Math.cos(a)*Math.cos(h))
  // Redimensionar después de crear el generador sustituye el mapa y su caché.
  return {tier,sun,resolution:mirrorLimits[level]!,shadowSize:shadowSizes[level]!}
}

// La dirección ENU alimenta cielo, agua, sombras y el perfil de luz diurna.
// El disco solar se evalúa con las luces directas, sin duplicarlo en el HDR.
export function daylight(sun:Vector3){
  const high=Math.min(1,Math.max(0,sun.y*1.65))
  return {
    tint:new Color3(1,.77+.19*high,.57+.32*high),
    direct:.72+.91*high,
    indirect:.15+.19*high,
    exposure:1.035-.045*high,
    rotation:-66*Math.PI/180-Math.atan2(sun.x,sun.z)
  }
}

export function illuminate(scene:Scene,sun=solar){
  const light=daylight(sun)
  const ambient=scene.getLightByName('ambiente')
  if(ambient){
    ambient.diffuse.set(.82,.91,1)
    ambient.intensity=scene.environmentTexture ? .4 : .68
  }
  scene.environmentIntensity=light.indirect
  scene.imageProcessingConfiguration.exposure=light.exposure
  scene.imageProcessingConfiguration.contrast=1.035
  const bounce=scene.getLightByName('Luz difusa del lago')
  if(bounce){
    bounce.diffuse.set(.67,.84,1)
    bounce.specular.set(0,0,0)
    bounce.intensity=.22
  }
  for(const [name,x,z,offset,gain] of [['Sol costanera',620,365,248,1],['Luz muelle',623,427,110,1.42]] as const){
    const lamp=scene.getLightByName(name) as DirectionalLight|null
    if(!lamp)continue
    lamp.direction=sun.negate()
    lamp.position=sun.scale(offset).addInPlaceFromFloats(x,0,z)
    lamp.intensity=light.direct*gain
    lamp.diffuse.copyFrom(light.tint)
    lamp.specular.copyFrom(light.tint)
  }
}

// En perfiles económicos el hemisferio aproxima la irradiancia en superficies
// mates. El mismo cubo permanece residente al cambiar el alcance del IBL.
function installRadiance(scene:Scene,sun:Vector3){
  let failed=false,previous=-1
  const cube=new CubeTexture(environmentUrl,scene,{
    prefiltered:true,forcedExtension:'.env',
    onError:()=>{failed=true;previous=-1}
  })
  cube.rotationY=daylight(sun).rotation
  scene.onBeforeRenderObservable.add(()=>{
    const level=graphics.level
    if(previous===level)return
    previous=level
    const full=!failed&&level>=2
    scene.environmentTexture=full?cube:null
    scene.metadata={...scene.metadata,vehicleIBL:failed?null:cube}
    const ambient=scene.getLightByName('ambiente')
    if(ambient)ambient.intensity=full ? .4 : .68
    for(const m of scene.materials){
      if(!(m instanceof PBRMaterial)||m.reflectionTexture&&m.reflectionTexture!==cube)continue
      const glossy=(m.metallic??0)>.1||(m.roughness??1)<(level===0?.42:.65)
      const texture=!failed&&!full&&glossy?cube:null
      if(m.reflectionTexture!==texture)m.reflectionTexture=texture
    }
  })
  return cube
}

const common=`
precision highp float;
uniform vec3 sun,eye;
uniform float time;
varying vec3 p;
float hash(vec2 v){
  vec3 a=fract(v.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float field(vec2 x){
  vec2 i=floor(x),u=fract(x);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
${airGLSL}
vec3 sky(vec3 r){
  float y=max(r.y,0.),c=clamp(dot(r,sun),0.,1.);
  vec3 edge=skyline(r);
  if(r.y<0.)return mix(edge,vec3(.124,.316,.482)*daylightTint(),1.-exp(18.*r.y));
  // Aproximacion de dispersion simple. Rayleigh y lobulo frontal de aerosoles.
  float optical=1./(y+.095);
  vec3 rayleigh=(1.-exp(-vec3(.065,.15,.32)*optical))*(.84+.16*c*c);
  float mie=.009/pow(1.68-1.62*c,1.35);
  vec3 air=mix(edge,sqrt(rayleigh)*vec3(.57,.98,1.29),1.-exp(-4.6*y));
  air+=vec3(1.,.84,.65)*(mie+1.5*smoothstep(.99983,.99999,c))*smoothstep(0.,.09,y);
  vec2 drift=weather.xy*time;
  vec2 q=r.xz/(y+.075);
  vec2 uv=q*.119-drift*.0014;
  vec3 low=texture2D(climateMap,uv).rgb;
  float f=mix(low.g,low.r,min(detail,1.));
  vec2 highUV=mat2(.13,.071,-.041,.24)*q-drift*.00064;
  float veil=texture2D(climateMap,highUV+low.g*.062).r;
  air=mix(air,vec3(.96,.972,.996),.38*smoothstep(.45,.78,veil)*smoothstep(.02,.19,y));
  if(detail>1.)f+=min(detail-1.,1.)*.16*(texture2D(climateMap,uv*3.81+drift*.0007).r-.5);
  float cover=smoothstep(.45,.63,f+weather.z-.5)*smoothstep(.017,.112,y);
  float side=texture2D(climateMap,uv+sun.xz*.023).g;
  float light=clamp(.72-1.38*(f-.56)+.86*(f-side)+.17*c,0.,1.);
  float dusk=1.-smoothstep(.0,.29,abs(sun.y));
  air+=vec3(.45,.125,.022)*dusk*exp(-6.*y)*(.24+.76*c);
  vec3 night=mix(vec3(.073,.115,.198),vec3(.009,.021,.065),smoothstep(0.,.72,y));
  if(climate.x<1.){
    vec2 stars=r.xz/(1.+y)*420.;
    float seed=hash(floor(stars));
    float star=smoothstep(.991,.999,seed)*(1.-smoothstep(.06,.46,length(fract(stars)-.5)));
    night+=star*smoothstep(.02,.26,y)*.79;
    float moon=max(0.,-dot(r,sun));
    night+=vec3(.81,.90,1.)*(smoothstep(.99987,.99997,moon)+.16*pow(moon,190.));
  }
  vec3 clouds=mix(vec3(.46,.546,.653),vec3(1.,.979,.942),light)*daylightTint();
  clouds*=1.-.30*smoothstep(.56,.94,weather.z);
  vec3 skyColor=mix(mix(night,air,climate.x),clouds,cover);
  return mix(skyColor,edge,climate.z*.78+(1.-climate.z*.78)*(1.-smoothstep(0.,.047,y)));

}
`
const vertexSource=`
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 p;
void main(){p=position;gl_Position=worldViewProjection*vec4(position,1.);}
`
const water=`
uniform vec2 viewport;
uniform vec4 limits;
uniform vec3 contactBounds;
uniform sampler2D mirrorMap,bedMap;
uniform samplerCube lakeEnv;
uniform mat4 skyRotation;
uniform float encoding;

vec3 radiance(vec3 dir){
  if(encoding<0.)return sky(dir);
  vec4 sampleHDR=textureCube(lakeEnv,mat3(skyRotation)*dir);
  vec3 light=sampleHDR.rgb;
  if(encoding>.5)light=pow(light,vec3(2.2))/max(sampleHDR.a,.0039);
  vec3 ibl=sqrt(light/(.93+.52*light));
  float weight=.32+.12*min(2.,detail);
  return mix(ibl*daylightTint(),sky(dir),mix(1.,weight,climate.x));
}

void main(){
  if(p.x>=limits.x&&p.x<=limits.z&&p.z>=limits.w&&p.z<=limits.y&&shore(p.z)<=p.x)discard;
  float range=distance(eye,p);
  vec3 distant=mix(vec3(.233,.413,.554)*daylightTint(),skyline(normalize(p-eye)),1.-exp(-range*.000104*weather.w));
  if(range>218.){gl_FragColor=vec4(distant,1.);return;}
  float dist=1000.;
  DISTANCES
  vec3 view=normalize(eye-p);
  vec2 q=p.xz;
  float fine=1.-smoothstep(10.,48.,range);
  float gust=.64+.36*sin(.71*time-dot(q,vec2(.24,.17)));
  vec2 wind=mat2(.91,-.41,.41,.91)*q;
  float bend=field(q*.52-time*.16)+.52*field(q*.19+time*.07);
  vec2 slope=vec2(.032,.014)*sin(3.72*wind.x-2.8*time+4.*bend)
            +vec2(-.014,.026)*sin(dot(q,vec2(-3.7,7.1))-4.3*time-3.*bend)
            +vec2(.017,.019)*sin(dot(q,vec2(10.7,11.9))-5.1*time+7.*bend);
  vec2 ripple=wind*vec2(6.7,2.6)-time*vec2(1.37,.23);
  slope+=.105*(vec2(field(ripple+bend),field(ripple.yx*1.31-bend))-.5);
  if(detail>0.)slope+=min(1.,detail)*fine*.064*(vec2(field(ripple*3.3),field(q*17.+time*.9))-.5);
  slope*=(.55+.65*gust)*(1.+.48*climate.y);
  if(climate.y>.01)slope+=fine*climate.y*.062*(vec2(field(q*12.+time*4.),field(q*18.-time*5.))-.5);

  vec2 uvBed=(q-contactBounds.xy)*contactBounds.z;
  float contact=texture2D(bedMap,uvBed).r*step(max(abs(uvBed.x-.5),abs(uvBed.y-.5)),.5);
  float wash=sin(dist*8.+time*2.9+bend*4.)*(1.-smoothstep(0.,2.8,dist));
  float rings=contact*sin(contact*14.+time*3.8+bend*3.);
  slope+=vec2(.028,-.021)*(wash+rings);
  slope*=1.-.96*smoothstep(13.,105.,range);
  vec3 normal=normalize(vec3(slope.x,1.,slope.y));
  vec3 reflected=reflect(-view,normal);
  float fresnel=.0204+.9796*pow(1.-clamp(dot(view,normal),0.,1.),5.);
  vec3 env=radiance(vec3(reflected.x,abs(reflected.y),reflected.z));
  if(detail>0.){
    vec2 uv=gl_FragCoord.xy/viewport+slope*vec2(.087,.226);
    vec4 objects=texture2D(mirrorMap,clamp(uv,.001,.999));
    env=mix(env,objects.rgb,objects.a*(.92-.21*fine)*min(1.,detail));
  }

  // Espesor óptico aproximado por distancia a la costa. Sin cotas submarinas.
  float drift=field(q*.052+time*.014);
  float depth=max(0.,dist*(.83+.34*drift)+.07*wash);
  vec3 ray=refract(-view,normal,.75);
  float path=depth/max(.5,-ray.y);
  vec3 body=mix(vec3(.135,.425,.412),vec3(.018,.156,.268),1.-exp(-.135*path));
  body+=vec3(.018,.074,.089)*(drift+.7*slope.y);
  float clearWater=(1.-smoothstep(.1,6.,path))*fine;
  if(clearWater>0.){
    vec2 floorUV=q+ray.xz*(.22+.18*path);
    floorUV+=.28*field(floorUV*.8);
    vec3 stone=texture2D(bedMap,floorUV*.264).gba;
    vec3 gravel=mix(vec3(.68,.74,.77),vec3(1.,.87,.68),stone.y)*stone.x;
    float lattice=texture2D(bedMap,floorUV*.082+slope*.13+time*.008).a;
    float rays=(1.-lattice)*(.4+.6*stone.z)*sun.y;
    body=mix(body,gravel*vec3(.82,1.,.98)+.21*rays,.81*clearWater);
  }
  vec3 color=mix(body*daylightTint(),env,.09+.82*fresnel);
  float shine=max(dot(reflected,sun),0.);
  color+=vec3(1.,.87,.62)*climate.x*(1.-smoothstep(.48,.88,weather.z))*(.13*pow(shine,36.)+1.9*pow(shine,760.));
  color+=vec3(.34,.51,.76)*(1.-climate.x)*pow(max(0.,-dot(reflected,sun)),370.)*(1.-weather.z);
  color=mix(color,skyline(-view),1.-exp(-range*.005*climate.z));
  color+=.033*max(0.,wash+rings)*fine;
  gl_FragColor=vec4(mix(color,distant,smoothstep(75.,218.,range)),1.-.31*clearWater*(1.-fresnel));
}
`

export function environment(scene:Scene,lake:Mesh,shore:string,distances:string,west:number,north:number,east:number,south:number,query:string){
  const sun=solar.copyFrom(atmosphereSettings(query).sun)
  const cube=typeof window!=='undefined'?installRadiance(scene,sun):null
  const dome=CreateBox('Atmosfera',{size:80000},scene)
  dome.infiniteDistance=true
  dome.isPickable=false
  function shader(name:string,body:string,blend=false){
    const mat=new ShaderMaterial(name,scene,{vertexSource,fragmentSource:common+body},{
      attributes:['position'],uniforms:['worldViewProjection','eye','sun','time','viewport','limits','detail','weather','climate','contactBounds','skyRotation','encoding'],
      samplers:blend?['mirrorMap','bedMap','lakeEnv','climateMap']:['climateMap'],needAlphaBlending:blend})
    mat.backFaceCulling=false
    mat.setVector3('sun',sun)
    mat.setTexture('climateMap',atmosphereMap(scene))
    mat.setVector4('weather',weather)
    mat.setVector4('climate',climate)
    return mat
  }
  const skyMat=shader('Cielo',`
    void main(){
      vec3 dir=normalize(p);
      vec3 c=sky(dir);

      gl_FragColor=vec4(c,1.);
    }`)
  skyMat.disableDepthWrite=true
  dome.material=skyMat
  const lakeMat=shader('Lago',shore+water.replace('DISTANCES',distances),true)
  lakeMat.setVector4('limits',new Vector4(west,north,east,south))
  lakeMat.setFloat('encoding',-1)
  if(cube){
    const bindIBL=()=>{
      lakeMat.setTexture('lakeEnv',cube)
      lakeMat.setMatrix('skyRotation',cube.getReflectionTextureMatrix())
      lakeMat.setFloat('encoding',cube.isRGBD?1:0)
    }
    if(cube.isReady())bindIBL()
    else cube.onLoadObservable.addOnce(bindIBL)
  }
  lake.material=lakeMat
  scene.fogMode=Scene.FOGMODE_EXP2
  scene.fogDensity=.00142
  scene.fogColor=new Color3(.74,.835,.915)
  const viewport=new Vector2()
  scene.onBeforeRenderObservable.add(()=>{
    const e=scene.getEngine(),t=windTime(scene)
    if(cube?.isReady()){
      cube.rotationY=-66*Math.PI/180-Math.atan2(sun.x,sun.z)
      lakeMat.setMatrix('skyRotation',cube.getReflectionTextureMatrix())
    }
    viewport.set(e.getRenderWidth(),e.getRenderHeight())
    for(const mat of [skyMat,lakeMat]){
      mat.setVector3('eye',scene.activeCamera!.globalPosition)
      mat.setFloat('detail',graphics.detail)
      mat.setFloat('time',t)
      mat.setVector2('viewport',viewport)
    }
  })
  scene.onBeforeRenderObservable.addOnce(()=>{
    const bed=waterSurface(scene)
    lakeMat.setTexture('bedMap',bed.texture)
    lakeMat.setVector3('contactBounds',bed.limits)
    const extension=scene.getMeshByName('Lago exterior OSM')
    let resolution=mirrorLimits[graphics.level]!
    // El oleaje y el cielo siguen animándose en el shader aun con el espejo en reposo.
    const engine=scene.getEngine()
    const size=()=>!resolution?1:mirrorSize(resolution,engine.getRenderWidth(),engine.getRenderHeight())
    const reflection=new MirrorTexture('Reflejo lacustre',size(),scene,false)
    reflection.mirrorPlane=new Plane(0,-1,0,0)
    reflection.clearColor=new Color4(0,0,0,0)
    // En Babylon 9.40 el modo de pasada única fuerza isReady(true) sobre
    // los LOD instanciados. Usar la ruta normal y rearmar solo al invalidar.
    reflection.refreshRate=Number.MAX_SAFE_INTEGER
    reflection.renderList=[]
    const previous=Matrix.Identity(),projection=Matrix.Identity(),eye=Vector3.Zero()
    const planes=Frustum.GetPlanes(previous)
    const reflectedSun=sun.clone()
    let reflectedRain=0,reflectedFog=0,reflectedCloud=0
    let lastCamera:typeof scene.activeCamera=null
    let dirty=true,skipped=false,visible=false,warmup=4
    scene.onNewMeshAddedObservable.add(()=>{dirty=true})
    scene.onMeshRemovedObservable.add(()=>{dirty=true})
    scene.onBeforeRenderObservable.add(()=>{
      const camera=scene.activeCamera!
      const view=camera.getViewMatrix(),lens=camera.getProjectionMatrix()
      const tier=graphics.level
      if(!tier&&graphics.detail===0){
        if(resolution){
          resolution=0
          reflection.renderList=[]
          reflection.resize(1)
          dirty=true
        }
        return
      }
      if(!tier)return
      if(resolution!==mirrorLimits[tier]){
        resolution=mirrorLimits[tier]!
        dirty=true
      }
      const width=size()
      if(width!==reflection.getSize().width){
        reflection.resize(width)
        dirty=true
      }
      const position=camera.globalPosition
      if(Vector3.DistanceSquared(reflectedSun,sun)>.00045||Math.abs(reflectedRain-climate.y)>.1||
         Math.abs(reflectedFog-climate.z)>.08||Math.abs(reflectedCloud-weather.z)>.12){
        reflectedSun.copyFrom(sun)
        reflectedRain=climate.y
        reflectedFog=climate.z
        reflectedCloud=weather.z
        dirty=true
      }
      if(scene.metadata?.navigationDirty){
        dirty=true
        scene.metadata.navigationDirty=false
      }
      const jump=dirty||camera!==lastCamera||!projection.equals(lens)||warmup>0
      if(warmup>0)warmup--
      const travel=Vector3.DistanceSquared(eye,position)
      let rotation=0
      for(let i=0;i<11;i++)rotation=Math.max(rotation,Math.abs(view.m[i]!-previous.m[i]!))
      if(!jump&&travel===0&&rotation===0)return
      // Agrupar movimientos subpíxel como máximo un cuadro. Nunca retrasar un cambio de cámara.
      if(!jump&&!skipped&&travel<(tier===1?.0004:.000016)&&rotation*width<(tier===1?.8:.25)){
        skipped=true
        return
      }
      skipped=false;dirty=false;lastCamera=camera
      previous.copyFrom(view);projection.copyFrom(lens);eye.copyFrom(position)
      Frustum.GetPlanesToRef(camera.getTransformationMatrix(),planes)
      const waterVisible=eye.y<218&&(lake.isInFrustum(planes)||!!(eye.x>east-45&&extension?.isInFrustum(planes)))
      if(!waterVisible&&!visible&&!jump)return
      visible=waterVisible
      const list=reflection.renderList!
      let count=0
      if(visible){
        // Reflejar los planos de recorte sobre y=0, sin modificar la cámara principal.
        for(const plane of planes)plane.normal.y*=-1
        const pixels=width*Math.max(lens.m[0]!,lens.m[5]!)
        for(const m of scene.meshes){
          if(m===lake||m===dome||m.isBlocked||!m.isVisible||m.visibility<=0||!m.isEnabled()||!m.getTotalVertices())continue
          if(m.name==='P08B pasto'||m.name==='Sombra del jugador'||m.name==='Lago exterior OSM'||m.name==='Relieve GLO-30')continue
          if(tier===1&&m.name.startsWith('P05:')&&m.name!=='P05:playa')continue
          const bounds=m.getBoundingInfo(),box=bounds.boundingBox
          if(box.maximumWorld.y<=0||!bounds.isInFrustum(planes))continue
          const {centerWorld:c,radiusWorld:r}=bounds.boundingSphere
          const distance=Math.hypot(c.x-eye.x,c.y+eye.y,c.z-eye.z)
          if(distance-r>218||!m.metadata?.navigation&&r*pixels<(tier===1?2:1)*distance)continue
          list[count++]=m
        }
      }
      if(!count&&!list.length&&!jump)return
      list.length=count
      reflection.resetRefreshCounter()
    })
    scene.customRenderTargets.push(reflection)
    lakeMat.setTexture('mirrorMap',reflection)
  })
}

