import park from '../runtime/parque.json'
import bay from '../runtime/ensenada.json'
import {waterfront} from './waterfront'
import {beachDetails,beachHeight} from './beach'
import {solar,climate} from './cycle'
import {environment} from './environment'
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
  s={...s,height:s.promenade}
  // Máscara horizontal OSM. Se comparte entre tierra y agua para no superponer caras.
  const coast=[...s.coast.slice(0,4),...bay.shore as [number,number][],...s.coast.slice(6)]
  const edge = coast.slice(1).map(([x,z],i)=>{
    const [a,b]=coast[i]!
    return 'if(z<='+z.toFixed(5)+') return mix('+a.toFixed(5)+','+x.toFixed(5)+
      ',(z-'+b.toFixed(5)+')/'+(z-b).toFixed(5)+');'
  }).join('\n')
  const shore = 'float shore(float z){if(z<'+s.coast[0]![1].toFixed(5)+')return '+
    s.west+';'+edge+'return '+s.east+';}'
  const query=typeof location==='undefined'?'':location.search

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
      uniform vec3 solarDirection; uniform vec4 climate;
      ${shore}
      void main(){
        float d=shore(p.z)-p.x;
        vec3 color;
        ${body}
        gl_FragColor=vec4(color*mix(vec3(.14,.22,.35),vec3(1.),climate.x),1.);
      }`
    const material=new ShaderMaterial(name,scene,{vertexSource,fragmentSource},
      {attributes:['position','normal'],uniforms:['worldViewProjection','solarDirection','climate']})
    material.setVector3('solarDirection',solar)
    material.setVector4('climate',climate)
    material.backFaceCulling=false
    m.material=material
    return m
  }
  const {west:w,east:e,north:n,south:b}=s
  const distances=coast.slice(1).map(([x,z],i)=>{
    const [a,b]=coast[i]!
    return `{vec2 q=p.xz-vec2(${a},${b});vec2 ab=vec2(${x-a},${z-b});
      dist=min(dist,length(q-ab*clamp(dot(q,ab)/dot(ab,ab),0.,1.)));}`
  }).join('\n')
  const land=mesh('DSM',s.positions,data.dem.indices,`
    if(d>0. || p.x<${w} || p.x>${e} || p.z<${b}) discard;
    float sun=max(0.,dot(normalize(n),solarDirection));
    color=mix(vec3(.78,.73,.54),vec3(.48,.63,.39),smoothstep(0.,10.,p.y));
    color=mix(color,vec3(.23,.43,.31),smoothstep(10.,49.,p.y))*(.62+.55*sun);`)
  const lake=mesh('Lago OSM',[w,0,n,w,0,b,e,0,n,e,0,b],[0,1,2,2,1,3])
  environment(scene,lake,shore,distances,w,n,e,b,query)
  // Cierre visual entre la superficie plana y las caras del DSM en el corte OSM.
  const wall:number[]=[], faces:number[]=[]
  for (const [x,z] of s.split(coast)) {
    const i=wall.length/3
    const t=(x-589.03635)*.85266+(z-359.85639)*.52246
    const h=beachHeight(s,x,z)
    const mix=z>=368.90&&z<430?Math.max(0,Math.min(1,(67-t)/5)):0
    wall.push(x,0,z,x,h*(1-mix)+.045*mix,z)
    if(i && (z<=bay.shore[0]![1]! || z>bay.shore[2]![1]!)) faces.push(i-2,i-1,i,i,i-1,i+1)
  }
  mesh('Cierre de recorte',wall,faces,'color=vec3(.42,.43,.42);')
  land.isVisible=false
  const finish=coastFinish(scene,s)
  beachDetails(scene,s,finish)
  addPaving(data.paving,s,mesh,finish)
  for(const [key,part] of Object.entries(park.layers)){
    // En el corte del DSM local y el regional hay pares de vértices con el
    // mismo XZ y hasta 22 cm de diferencia. Compartir la cota de la cara P03.
    const positions=part.vertices.flatMap(([x,y,z])=>{
      const h=key==='sendero'?beachHeight(s,x!,z!)+.032:
        x===s.east?s.height(x,z!)+.046:y!
      return [x!,h,z!]
    })
    const indices=part.indices.slice()
    if(key==='calzada'){
      // Junta entre el borde de P08H y el arranque de OSM 1175111763.
      // Las normales de ambos ejes dejan una cuña de 39 cm junto a la acera.
      const corner=part.vertices.findIndex(([x,,z])=>x===765.058&&z===412.1579)
      const outer=part.vertices.findIndex(([x,,z])=>x===764.1288&&z===415.4483)
      const inner=part.vertices.findIndex(([x,,z])=>x===766.3908&&z===408.9574)
      const x=763.74201,z=415.31792
      if(corner>=0&&outer>=0&&inner>=0){
        for(const i of [inner,corner])positions[3*i+1]=beachHeight(s,positions[3*i]!,positions[3*i+2]!)+.018
        indices.push(corner,outer,positions.length/3)
        positions.push(x,beachHeight(s,x,z)+.018,z)
      }
    }
    if(key==='amarillo'){
      const edges=new Set<number>(),n=positions.length/3
      for(let i=0;i<indices.length;i++){
        const a=indices[i]!,b=indices[i-i%3+(i+1)%3]!
        if(!edges.delete(b*n+a))edges.add(a*n+b)
      }
      positions.push(...positions.map((v,i)=>i%3===1?v-.14:v))
      for(const edge of edges){
        const a=Math.floor(edge/n),b=edge%n
        indices.push(a,b,a+n,a+n,b,b+n)
      }
    }
    const m=mesh('Parque:'+key,positions,indices)
    finish(m,key==='ripio'?'playa':key==='amarillo'?'pintura':key,positions)
    if(key==='amarillo'){
      const yellow=m.material!.clone('Solera parque') as import('@babylonjs/core/Materials/PBR/pbrMaterial').PBRMaterial
      yellow.albedoColor.set(1,.62,.035)
      m.material=yellow
    }
    m.metadata={parkFloor:key!=='roca'}
    m.receiveShadows=true
    m.freezeWorldMatrix()
  }
  waterfront(scene,s,finish)
  const variant=typeof location!=='undefined' && new URLSearchParams(location.search).get('referencia')==='214048'
  promenadeRail(scene,s,[...data.paving.baranda.slice(0,-1),bay.link] as [number,number][],variant)
  return land
}
