import {airGLSL,atmosphereMap,weather} from './atmosphere'
import {graphics} from './quality'
import {Frustum} from '@babylonjs/core/Maths/math.frustum'
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector'
import {BoundingBox} from '@babylonjs/core/Culling/boundingBox'
import park from '../runtime/parque.json'
import url from '../runtime/entorno.bin?url&no-inline'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import type {Scene} from '@babylonjs/core/scene'
import type {Surface} from './surface'
import {solar,climate} from './cycle'
import {atmosphereSettings} from './environment'

export function regionalMeshes(scene:Scene,s:Surface,buffer:ArrayBuffer,query:string){
  let cursor=0
  const sun=scene.getMeshByName('Lago OSM')?solar:atmosphereSettings(query).sun
  for(const water of [true,false]){
    const header=new Uint32Array(buffer,cursor,2)
    const count=header[0]!,size=header[1]!
    cursor+=8
    const data=new VertexData()
    let p=new Float32Array(buffer,cursor,3*count)
    cursor+=p.byteLength
    let faces=new Uint32Array(buffer,cursor,size)
    cursor+=faces.byteLength
    if(size%3 || faces.some(index=>index>=count))throw Error('Indices del relieve fuera de rango')
    if(!water){
      const omit=new Set(park.patch.remove)
      const joined=new Float32Array(p.length+park.patch.points.length)
      joined.set(p);joined.set(park.patch.points,p.length);p=joined
      const keep=faces.filter((_,i)=>!omit.has(Math.floor(i/3)))
      faces=new Uint32Array(keep.length+park.patch.faces.length)
      faces.set(keep);faces.set(park.patch.faces.map(i=>i+count),keep.length)
      for(let i=0;i<p.length;i+=3){
        const x=p[i]!,z=p[i+2]!
        const gap=Math.max(s.west-x,x-s.east,s.south-z,z-s.north)
        p[i+1]=gap<.001?s.height(x,z):p[i+1]!-s.level
      }
    }
    if(!water){
      const normals=new Float32Array(p.length)
      VertexData.ComputeNormals(p,faces,normals)
      for(let i=0;i<normals.length;i+=3){
        if(normals[i+1]!<0)for(let k=i;k<i+3;k++)normals[k]=-normals[k]!
      }
      data.normals=normals
    }
    data.positions=p
    data.indices=faces
    const mesh=new Mesh(water?'Lago exterior OSM':'Relieve GLO-30',scene)
    data.applyToMesh(mesh,!water)
    if(!water)sectorCull(mesh,p,faces)
    mesh.isPickable=false
    mesh.freezeWorldMatrix()
    const lake=water&&scene.getMeshByName('Lago OSM')?.material
    if(lake){mesh.material=lake;continue}
    const mat=new ShaderMaterial(mesh.name,scene,{
      vertexSource:`precision highp float;
        attribute vec3 position,normal;
        uniform mat4 worldViewProjection;
        varying vec3 point,terrainNormal;
        void main(){terrainNormal=normal;point=position;gl_Position=worldViewProjection*vec4(position,1.);}`,
      fragmentSource:`precision highp float;
        varying vec3 point,terrainNormal;
        uniform vec3 eye,sun;
        ${airGLSL}
        void main(){
          float d=length(eye-point);
          vec3 haze=skyline(normalize(point-eye));
          #ifdef WATER
          vec3 color=mix(vec3(.12,.32,.47),haze,1.-exp(-d*.00011));
          #else
          vec3 n=normalize(terrainNormal);
          float slope=1.-clamp(n.y,0.,1.);
          float light=max(dot(n,sun),0.);
          vec2 uv=point.xz+point.y*vec2(.32,-.49);
          float grove=texture2D(climateMap,uv*.00043).r;
          float leaf=texture2D(climateMap,mat2(.0031,.0019,-.0019,.0031)*uv+grove*.13).r;
          float lod=1.-smoothstep(600.,3800.+detail*2200.,d);
          float tint=mix(grove,.47*grove+.53*leaf,lod);
          if(detail>0.&&lod>0.)tint+=lod*min(1.,detail)*.27*(texture2D(climateMap,uv*.023).r-.5);
          // Tintes por altura relativa y pendiente, sin clasificar especies.
          float upland=smoothstep(180.,1450.,point.y);
          vec3 forest=mix(vec3(.082,.166,.111),vec3(.338,.425,.219),smoothstep(.23,.79,tint));
          forest=mix(forest,vec3(.151,.236,.209),upland*.52);
          vec3 stone=mix(vec3(.298,.321,.322),vec3(.53,.497,.443),tint);
          vec3 color=mix(forest,stone,smoothstep(.13,.48,slope+.17*upland+.18*(grove-.5)));
          color*=(.59+.69*light)*(.82+.36*tint);
          float mist=exp(-max(0.,point.y)*.0045);
          float depth=d*(.000041+.000023*mist)*weather.w;
          vec3 air=mix(vec3(.33,.506,.682),haze,smoothstep(2400.,39800.,d));
          color=mix(color*daylightTint(),air*mix(daylightTint(),vec3(1.),smoothstep(2400.,39800.,d)),1.-exp(-depth));
          color=mix(color,haze,1.-exp(-d*.005*climate.z));
          #endif
          gl_FragColor=vec4(color,1.);
        }`
    },{attributes:water?['position']:['position','normal'],samplers:['climateMap'],uniforms:['worldViewProjection','sun','eye','weather','detail','climate'],defines:water?['#define WATER']:[]})
    mat.backFaceCulling=false
    mat.setVector3('sun',sun)
    mat.setTexture('climateMap',atmosphereMap(scene))
    mat.setVector4('weather',weather)
    mat.setVector4('climate',climate)
    scene.onBeforeRenderObservable.add(()=>{
      mat.setFloat('detail',graphics.detail)
      mat.setVector3('eye',scene.activeCamera!.globalPosition)
    })
    mesh.material=mat
  }
}

export async function region(scene:Scene,s:Surface,signal:AbortSignal){
  const response=await fetch(url,{signal})
  if(!response.ok)throw Error('No se pudo cargar el relieve regional')
  const bytes=await response.arrayBuffer()
  if(!signal.aborted)regionalMeshes(scene,s,bytes,location.search)
}

// Un solo dibujo para el relieve. La caja incluye las caras que cruzan el límite.
function sectorCull(mesh:Mesh,p:Float32Array,faces:Uint32Array){
  const tiles=new Map<number,number[]>()
  for(let i=0;i<faces.length;i+=3){
    const a=faces[i]!,b=faces[i+1]!,c=faces[i+2]!
    if(a===b||b===c||a===c)continue
    const x=p[3*a]!,z=p[3*a+2]!
    const size=Math.hypot(x,z)<6000?512:3072
    const key=Math.floor(x/size)*4096+Math.floor(z/size)+(size===512?1e7:0)
    let tile=tiles.get(key)
    if(!tile)tiles.set(key,tile=[])
    tile.push(a,b,c)
  }
  const groups=Array.from(tiles.values(),indices=>{
    const min=new Vector3(Infinity,Infinity,Infinity),max=min.negate()
    for(const i of indices){
      min.minimizeInPlaceFromFloats(p[i*3]!,p[i*3+1]!,p[i*3+2]!)
      max.maximizeInPlaceFromFloats(p[i*3]!,p[i*3+1]!,p[i*3+2]!)
    }
    return {box:new BoundingBox(min,max),indices:new Uint32Array(indices),visible:false}
  })
  const active=new Uint32Array(faces.length),last=Matrix.Zero(),planes=Frustum.GetPlanes(Matrix.Identity())
  let first=true
  const scene=mesh.getScene()
  const observer=scene.onBeforeRenderObservable.add(()=>{
    const camera=scene.activeCamera
    if(!camera)return
    camera.getViewMatrix()
    camera.getProjectionMatrix()
    const transform=camera.getTransformationMatrix()
    if(last.equals(transform))return
    last.copyFrom(transform)
    Frustum.GetPlanesToRef(transform,planes)
    let changed=first
    first=false
    for(const g of groups){
      const visible=g.box.isInFrustum(planes)
      if(g.visible!==visible)changed=true
      g.visible=visible
    }
    if(!changed)return
    let count=0
    for(const g of groups)if(g.visible){
      active.set(g.indices,count)
      count+=g.indices.length
    }
    mesh.isVisible=count>0
    if(count)mesh.updateIndices(active.subarray(0,count))
  })
  mesh.onDisposeObservable.addOnce(()=>observer.remove())
}
