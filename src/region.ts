import park from '../runtime/parque.json'
import url from '../runtime/entorno.bin?url&no-inline'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import type {Scene} from '@babylonjs/core/scene'
import type {Surface} from './surface'
import {atmosphereSettings} from './environment'

export function regionalMeshes(scene:Scene,s:Surface,buffer:ArrayBuffer,query:string){
  let cursor=0
  const sun=atmosphereSettings(query).sun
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
    data.positions=p
    data.indices=faces
    const mesh=new Mesh(water?'Lago exterior OSM':'Relieve GLO-30',scene)
    data.applyToMesh(mesh)
    mesh.isPickable=false
    mesh.freezeWorldMatrix()
    const mat=new ShaderMaterial(mesh.name,scene,{
      vertexSource:`precision highp float;
        attribute vec3 position;
        uniform mat4 worldViewProjection;
        varying vec3 point;
        void main(){point=position;gl_Position=worldViewProjection*vec4(position,1.);}`,
      fragmentSource:`precision highp float;
        varying vec3 point;
        uniform vec3 eye,sun;
        void main(){
          float d=length(eye-point);
          vec3 haze=vec3(.65,.78,.89);
          #ifdef WATER
          vec3 color=mix(vec3(.12,.32,.47),haze,1.-exp(-d*.00011));
          #else
          vec3 n=normalize(cross(dFdx(point),dFdy(point)));
          if(n.y<0.)n=-n;
          // Tintes visuales por pendiente y exposicion. Sin clasificacion de cobertura.
          float slope=1.-clamp(n.y,0.,1.);
          float light=max(dot(n,sun),0.);
          vec3 forest=mix(vec3(.115,.218,.161),vec3(.285,.363,.218),.65*light+.3*n.y);
          vec3 stone=vec3(.42,.414,.388);
          vec3 color=mix(forest,stone,smoothstep(.17,.48,slope));
          float mottling=sin(point.x*.022+sin(point.z*.014))*sin(point.z*.033+point.x*.018);
          color*=(.55+.63*light)*(1.+.064*mottling*(1.-smoothstep(2500.,11000.,d)));
          vec3 air=mix(vec3(.26,.438,.643),haze,smoothstep(1800.,46500.,d));
          color=mix(color,air,1.-exp(-d*.000053));
          #endif
          gl_FragColor=vec4(color,1.);
        }`
    },{attributes:['position'],uniforms:['worldViewProjection','sun','eye'],defines:water?['#define WATER']:[]})
    mat.backFaceCulling=false
    mat.setVector3('sun',sun)
    mat.onBindObservable.add(()=>mat.setVector3('eye',scene.activeCamera!.globalPosition))
    mesh.material=mat
  }
}

export async function region(scene:Scene,s:Surface,signal:AbortSignal){
  const response=await fetch(url,{signal})
  if(!response.ok)throw Error('No se pudo cargar el relieve regional')
  const bytes=await response.arrayBuffer()
  if(!signal.aborted)regionalMeshes(scene,s,bytes,location.search)
}
