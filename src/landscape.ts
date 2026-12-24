import {promenadeRail} from './promenade'
import {coastFinish} from './coast'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'
import type { Sector } from './data'
import type { Surface } from './surface'
import { addPaving } from './paving'

export function landscape(scene:Scene, data:Sector, s:Surface) {
  // Máscara horizontal OSM. Se comparte entre tierra y agua para no superponer caras.
  const edge = s.coast.slice(1).map(([x,z],i)=>{
    const [a,b]=s.coast[i]!
    return 'if(z<='+z.toFixed(5)+') return mix('+a.toFixed(5)+','+x.toFixed(5)+
      ',(z-'+b.toFixed(5)+')/'+(z-b).toFixed(5)+');'
  }).join('\n')
  const shore = 'float shore(float z){if(z<'+s.coast[0]![1].toFixed(5)+')return '+
    s.west+';'+edge+'return '+s.east+';}'
  function mesh(name:string,positions:number[],indices:number[],body?:string) {
    const m = new Mesh(name,scene)
    const vd = new VertexData()
    vd.positions=positions
    vd.indices=indices
    vd.normals=[]
    VertexData.ComputeNormals(positions,indices,vd.normals)
    vd.applyToMesh(m)
    if(!body)return m
    const vertexSource = `precision highp float;
      attribute vec3 position, normal;
      uniform mat4 worldViewProjection;
      varying vec3 p,n;
      void main(){p=position;n=normal;gl_Position=worldViewProjection*vec4(position,1.);}`
    const fragmentSource = `precision highp float;
      varying vec3 p,n;
      ${shore}
      void main(){
        float d=shore(p.z)-p.x;
        vec3 color;
        ${body}
        gl_FragColor=vec4(color,1.);
      }`
    const material=new ShaderMaterial(name,scene,{vertexSource,fragmentSource},
      {attributes:['position','normal'],uniforms:['worldViewProjection']})
    material.backFaceCulling=false
    m.material=material
    return m
  }
  const {west:w,east:e,north:n,south:b}=s
  const distances=s.coast.slice(1).map(([x,z],i)=>{
    const [a,b]=s.coast[i]!
    return `{vec2 q=p.xz-vec2(${a},${b});vec2 ab=vec2(${x-a},${z-b});
      dist=min(dist,length(q-ab*clamp(dot(q,ab)/dot(ab,ab),0.,1.)));}`
  }).join('\n')
  const land=mesh('DSM',s.positions,data.dem.indices,`
    if(d>0. || p.x<${w} || p.x>${e} || p.z<${b}) discard;
    float sun=max(0.,dot(normalize(n),normalize(vec3(-.65,.78,.4))));
    color=mix(vec3(.78,.73,.54),vec3(.48,.63,.39),smoothstep(0.,10.,p.y));
    color=mix(color,vec3(.23,.43,.31),smoothstep(10.,49.,p.y))*(.62+.55*sun);`)
  mesh('Lago OSM',[w,0,n,w,0,b,e,0,n,e,0,b],[0,1,2,2,1,3],`
    if(d<=0.) discard;
    float dist=1000.;
    ${distances}
    color=mix(vec3(.22,.68,.71),vec3(.065,.36,.53),smoothstep(0.,155.,dist));
    color=mix(color,vec3(.73,.86,.9),.45*smoothstep(150.,320.,dist));`)
  // Cierre visual entre la superficie plana y las caras del DSM en el corte OSM.
  const wall:number[]=[], faces:number[]=[]
  for (const [x,z] of s.split(s.coast)) {
    const i=wall.length/3
    wall.push(x,0,z,x,s.height(x,z),z)
    if(i) faces.push(i-2,i-1,i,i,i-1,i+1)
  }
  mesh('Cierre de recorte',wall,faces,'color=vec3(.42,.43,.42);')
  land.isVisible=false
  addPaving(data.paving,s,mesh,coastFinish(scene,s))
  const variant=typeof location!=='undefined' && new URLSearchParams(location.search).get('referencia')==='214048'
  promenadeRail(scene,s,data.paving.baranda as [number,number][],variant)
  return land
}
