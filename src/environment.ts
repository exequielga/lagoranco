import {mobile} from './player/touch'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import {MirrorTexture} from '@babylonjs/core/Materials/Textures/mirrorTexture'
import {Plane} from '@babylonjs/core/Maths/math.plane'
import {Matrix,Vector2,Vector3} from '@babylonjs/core/Maths/math.vector'
import {Frustum} from '@babylonjs/core/Maths/math.frustum'
import {Color3,Color4} from '@babylonjs/core/Maths/math.color'
import {Scene} from '@babylonjs/core/scene'
import type {DirectionalLight} from '@babylonjs/core/Lights/directionalLight'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'

export function mirrorSize(limit:number,width:number,height:number){
  return Math.min(limit,Math.max(256,64*Math.ceil(Math.max(width,height)/64)))
}

export function atmosphereSettings(query:string){
  const p=new URLSearchParams(query),quality=p.get('calidad')||(mobile()?'bajo':'medio')
  const tier=quality==='bajo'?0:quality==='alto'?2:1
  function angle(key:string,fallback:number,min:number,max:number){
    const n=Number(p.get(key)||fallback)
    return Math.min(max,Math.max(min,Number.isFinite(n)?n:fallback))*Math.PI/180
  }
  const a=angle('azimut',294,0,360),h=angle('altura',31,5,85)
  const sun=new Vector3(Math.sin(a)*Math.cos(h),Math.sin(h),Math.cos(a)*Math.cos(h))
  // Redimensionar después de crear el generador sustituye el mapa y su caché.
  return {tier,sun,resolution:[0,384,768][tier]!,shadowSize:tier===0?1024:2048}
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
vec3 horizon(float depression){
  return mix(vec3(.64,.766,.85),vec3(.124,.316,.482),1.-exp(-18.*depression));
}
const vec3 haze=vec3(.81,.883,.924);
vec3 sky(vec3 r){
  float y=max(r.y,0.),c=max(dot(r,sun),0.);
  vec3 air=mix(haze,vec3(.135,.405,.682),1.-exp(-3.2*y));
  air+=vec3(1.,.77,.46)*(.23*pow(c,9.)+.58*pow(c,260.)+2.*smoothstep(.9998,.99999,c));
  vec2 q=r.xz*1.65/(y+.075)+vec2(.003*time,3.2);
  float f=0.,amp=.54;
  for(int i=0;i<OCTAVES;i++){
    f+=amp*field(q);
    q=mat2(1.66,1.21,-1.21,1.66)*q+7.13;
    amp*=.49;
  }
  float cover=smoothstep(.436,.685,f)*smoothstep(.012,.145,y);
  float rim=1.-smoothstep(.45,.67,f);
  float light=clamp(.82-1.31*(f-.54)+.22*c+.21*rim-.14*(1.-y),0.,1.);
  return mix(air,mix(vec3(.49,.586,.71),vec3(1.,.986,.945),light),cover);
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
uniform vec2 viewport,limits;
#if TIER > 0
uniform sampler2D mirrorMap;
#endif
void main(){
  if(shore(p.z)<=p.x)discard;
  float dist=1000.;
  DISTANCES
  vec3 view=normalize(eye-p);
  float range=distance(eye,p);
  vec2 q=p.xz;
  // Filtrar las frecuencias que dejan de resolverse en perspectiva.
  float fine=1.-smoothstep(10.,48.,range);
  vec2 wind=mat2(.84,.54,-.54,.84)*q;
  vec2 flow=wind+vec2(time*.13,-time*.26);
  float bend=field(flow*.54)+.4*field(q*.173-time*.08);
  vec2 slope=.18*(vec2(field(flow*vec2(.9,3.5)+bend),field(flow*vec2(1.4,4.3)-bend))-.5);
  slope+=.036*vec2(sin(wind.x*1.96+time*1.6+8.*bend),cos(wind.y*3.13-time*1.9+9.*bend));
  #if TIER > 0
  slope+=fine*.135*(vec2(field(q*vec2(4.,13.)+time*.71),field(wind*vec2(5.,17.)-time*.86))-.5);
  #endif
  slope+=.045*vec2(sin(wind.y*1.7+bend*3.+time*1.5),cos(wind.x*.73+time*1.2+bend));
  slope*=1.-.95*smoothstep(13.,105.,range);
  vec3 normal=normalize(vec3(slope.x,1.,slope.y));
  vec3 reflected=reflect(-view,normal);
  float fresnel=.035+.80*pow(1.-clamp(dot(view,normal),0.,1.),4.);
  vec3 env=sky(vec3(reflected.x,abs(reflected.y),reflected.z));
  #if TIER > 0
  vec2 uv=gl_FragCoord.xy/viewport+slope*vec2(.087,.226);
  vec4 objects=texture2D(mirrorMap,clamp(uv,.001,.999));
  env=mix(env,objects.rgb,objects.a*(.92-.21*fine));
  #endif
  float drift=field(q*.052+time*.014);
  vec3 body=mix(vec3(.112,.403,.385),vec3(.018,.156,.268),smoothstep(0.,33.,dist+drift*4.));
  body+=vec3(.018,.074,.089)*(drift+.7*slope.y);
  vec3 color=mix(body,env,.135+.79*fresnel);
  float shine=max(dot(reflected,sun),0.);
  color+=vec3(1.,.87,.62)*(.18*pow(shine,36.)+2.1*pow(shine,620.));
  float fade=max(smoothstep(75.,218.,range),1.-smoothstep(0.,47.,min(p.x-limits.x,limits.y-p.z)));
  color=mix(color,mix(vec3(.12,.32,.47),vec3(.65,.78,.89),1.-exp(-range*.00011)),fade);
  gl_FragColor=vec4(color,mix(.66,1.,smoothstep(0.,5.5,dist)));
}`

export function environment(scene:Scene,lake:Mesh,shore:string,distances:string,west:number,north:number,query:string){
  const {sun,tier,resolution}=atmosphereSettings(query)
  const dome=CreateBox('Atmosfera',{size:80000},scene)
  dome.infiniteDistance=true
  dome.isPickable=false
  function shader(name:string,body:string,blend=false){
    const mat=new ShaderMaterial(name,scene,{vertexSource,fragmentSource:common+body},{
      attributes:['position'],uniforms:['worldViewProjection','eye','sun','time','viewport','limits'],
      defines:['#define TIER '+tier,'#define OCTAVES '+[3,5,7][tier]],
      samplers:blend&&tier?['mirrorMap']:[],needAlphaBlending:blend})
    mat.backFaceCulling=false
    mat.setVector3('sun',sun)
    return mat
  }
  const skyMat=shader('Cielo',`
    void main(){
      vec3 dir=normalize(p);
      vec3 c=sky(dir);
      if(dir.y<0.)c=horizon(-dir.y);
      gl_FragColor=vec4(c,1.);
    }`)
  skyMat.disableDepthWrite=true
  dome.material=skyMat
  const lakeMat=shader('Lago',shore+water.replace('DISTANCES',distances),true)
  lakeMat.setVector2('limits',new Vector2(west,north))
  lake.material=lakeMat
  scene.fogMode=Scene.FOGMODE_EXP2
  scene.fogDensity=.00125
  scene.fogColor=new Color3(.81,.883,.924)
  const viewport=new Vector2()
  scene.onBeforeRenderObservable.add(()=>{
    const e=scene.getEngine(),t=performance.now()*.001
    viewport.set(e.getRenderWidth(),e.getRenderHeight())
    for(const mat of [skyMat,lakeMat]){
      mat.setVector3('eye',scene.activeCamera!.globalPosition)
      mat.setFloat('time',t)
      mat.setVector2('viewport',viewport)
    }
  })
  scene.onBeforeRenderObservable.addOnce(()=>{
    const ambient=scene.getLightByName('ambiente')
    if(ambient){ambient.diffuse.set(.86,.929,1);ambient.intensity=.75}
    for(const [name,x,z,offset] of [['Sol costanera',620,365,248],['Luz muelle',623,427,110]] as const){
      const light=scene.getLightByName(name) as DirectionalLight|null
      if(!light)continue
      light.direction=sun.negate()
      light.position=sun.scale(offset).addInPlaceFromFloats(x,0,z)
      light.diffuse.set(1,.936,.842)
      light.specular.copyFrom(light.diffuse)
    }
    if(!resolution)return
    // El oleaje y el cielo siguen animándose en el shader aun con el espejo en reposo.
    const engine=scene.getEngine()
    const size=()=>mirrorSize(resolution,engine.getRenderWidth(),engine.getRenderHeight())
    const reflection=new MirrorTexture('Reflejo lacustre',size(),scene,false)
    reflection.mirrorPlane=new Plane(0,-1,0,0)
    reflection.clearColor=new Color4(0,0,0,0)
    // En Babylon 9.40 el modo de pasada única fuerza isReady(true) sobre
    // los LOD instanciados. Usar la ruta normal y rearmar solo al invalidar.
    reflection.refreshRate=Number.MAX_SAFE_INTEGER
    reflection.renderList=[]
    const previous=Matrix.Identity(),projection=Matrix.Identity(),eye=Vector3.Zero()
    const planes=Frustum.GetPlanes(previous)
    let lastCamera:typeof scene.activeCamera=null
    let dirty=true,skipped=false,visible=false,warmup=4
    scene.onNewMeshAddedObservable.add(()=>{dirty=true})
    scene.onMeshRemovedObservable.add(()=>{dirty=true})
    scene.onBeforeRenderObservable.add(()=>{
      const camera=scene.activeCamera!
      const view=camera.getViewMatrix(),lens=camera.getProjectionMatrix()
      const width=size()
      if(width!==reflection.getSize().width){
        reflection.resize(width)
        dirty=true
      }
      const position=camera.globalPosition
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
      const waterVisible=lake.isInFrustum(planes)&&eye.y<218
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
          if(distance-r>218||r*pixels<(tier===1?2:1)*distance)continue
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

