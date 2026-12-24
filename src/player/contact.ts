import type { Scene } from '@babylonjs/core/scene'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

// Sombra de contacto independiente del terreno. No proyectar sobre el agua ni fuera del sector.
export function contactShadow(scene:Scene,ground:(x:number,z:number)=>number|undefined){
  const mesh=new Mesh('Sombra del jugador',scene)
  mesh.isPickable=false
  mesh.setEnabled(false)
  const material=new ShaderMaterial('Contacto',scene,{
    vertexSource:`precision highp float;
      attribute vec3 position;
      attribute vec2 uv;
      uniform mat4 worldViewProjection;
      varying vec2 coord;
      void main(){coord=uv;gl_Position=worldViewProjection*vec4(position,1.);}`,
    fragmentSource:`precision highp float;
      varying vec2 coord;
      void main(){float d=dot(coord,coord);
        gl_FragColor=vec4(.08,.06,.04,.36*exp(-4.*d)*(1.-smoothstep(.65,1.,d)));}`
  },{attributes:['position','uv'],uniforms:['worldViewProjection'],needAlphaBlending:true})
  material.backFaceCulling=false
  material.disableDepthWrite=true
  material.zOffset=-1
  mesh.material=material
  const vertices=new VertexData()
  const coords:number[]=[],indices:number[]=[]
  for(let i=0;i<121;i++){
    coords.push((i%11-5)/5,(Math.floor(i/11)-5)/5)
    if(i%11<10&&i<110)indices.push(i,i+11,i+1,i+1,i+11,i+12)
  }
  vertices.positions=new Float32Array(363)
  vertices.indices=indices
  vertices.uvs=coords
  vertices.applyToMesh(mesh,true)
  const points=new Float32Array(363)
  let lastX=NaN,lastZ=NaN
  return (p:Vector3,visible:boolean)=>{
    mesh.setEnabled(visible)
    if(!visible||p.x===lastX&&p.z===lastZ)return
    lastX=p.x;lastZ=p.z
    for(let i=0;i<121;i++){
      const x=p.x+coords[2*i]!*.69,z=p.z+coords[2*i+1]!*.69
      const y=ground(x,z)
      points.set(y===undefined?[p.x,ground(p.x,p.z)!+.004,p.z]:[x,y+.004,z],i*3)
    }
    mesh.updateVerticesData('position',points,true)
  }
}
