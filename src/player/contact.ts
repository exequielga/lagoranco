import {graphics} from '../quality'
import type { Scene } from '@babylonjs/core/scene'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Vector2,Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'

// Proyección de las articulaciones sobre una única malla receptora local.
export function contactShadow(scene:Scene,ground:(x:number,z:number)=>number|undefined,
  nodes:TransformNode[],light:Vector3,lite:boolean){
  const mesh=new Mesh('Sombra del jugador',scene)
  mesh.isPickable=false
  mesh.setEnabled(false)
  const joints=['Hips','Spine2','Head','LeftLeg','LeftFoot','RightLeg','RightFoot',
    'LeftForeArm','LeftHand','RightForeArm','RightHand'].map(n=>nodes.find(t=>t.name==='mixamorig:'+n))
  const full=joints.every(Boolean)
  const material=new ShaderMaterial('Contacto',scene,{
    vertexSource:`precision highp float;
      attribute vec3 position;
      uniform mat4 worldViewProjection;
      varying vec2 coord;
      void main(){coord=position.xz;gl_Position=worldViewProjection*vec4(position,1.);}`,
    fragmentSource:`precision highp float;
      varying vec2 coord;
      uniform vec2 center;
      uniform vec3 j[11];
      uniform float precisionBlend;
      float segment(vec3 a,vec3 b,float width){
        vec2 d=b.xy-a.xy,p=coord-a.xy;
        float t=clamp(dot(p,d)/max(dot(d,d),.0001),0.,1.);
        float blur=mix(.055,.027,precisionBlend)+.068*mix(a.z,b.z,t);
        return 1.-smoothstep(width-blur,width+blur,length(p-d*t));
      }
      void main(){
        vec2 p=coord-center;
        float shade=.28*exp(-6.*dot(p,p));
        ${full?`
        float body=max(segment(j[0],j[1],.19),segment(j[1],j[2],.125));
        body=max(body,max(segment(j[0],j[3],.09),segment(j[0],j[5],.09)));
        body=max(body,max(segment(j[3],j[4],.068),segment(j[5],j[6],.068)));
        ${lite?'':`body=max(body,max(segment(j[1],j[7],.07),segment(j[1],j[9],.07)));
        body=max(body,max(segment(j[7],j[8],.06),segment(j[9],j[10],.06)));`}
        shade=max(shade,.32*body);
        vec2 left=coord-j[4].xy,right=coord-j[6].xy;
        float support=max(exp(-62.*dot(left,left)-7.*j[4].z),exp(-62.*dot(right,right)-7.*j[6].z));
        shade+=precisionBlend*.24*support;`:''}
        gl_FragColor=vec4(.055,.08,.12,shade);}`
  },{attributes:['position'],uniforms:['worldViewProjection','center','j','precisionBlend'],needAlphaBlending:true})
  material.backFaceCulling=false
  material.disableDepthWrite=true
  material.zOffset=-2
  mesh.material=material
  const vertices=new VertexData()
  const nx=lite?6:8,nz=lite?10:14
  const points=new Float32Array((nx+1)*(nz+1)*3)
  const direction=new Vector3(light.x,0,light.z).normalize()
  const factor=Math.min(2.2,Math.hypot(light.x,light.z)/Math.max(.05,-light.y))
  const valid=new Uint8Array(points.length/3),indices:number[]=[]
  vertices.positions=points
  vertices.applyToMesh(mesh,true)
  const projected=new Array<number>(33).fill(0)
  const center=new Vector2()
  let lastX=NaN,lastZ=NaN
  const update=(p:Vector3,visible:boolean)=>{
    if(mesh.isEnabled()!==visible)mesh.setEnabled(visible)
    if(!visible)return
    const base=ground(p.x,p.z)??p.y
    material.setFloat('precisionBlend',Math.min(1,graphics.detail*.5))
    material.setVector2('center',center.set(p.x,p.z))
    if(full){
      for(let i=0;i<(lite?7:11);i++){
        const m=joints[i]!.computeWorldMatrix().m
        const h=Math.max(0,m[13]!-base)
        projected[3*i]=m[12]!+direction.x*h*factor
        projected[3*i+1]=m[14]!+direction.z*h*factor
        projected[3*i+2]=h
      }
      material.setArray3('j',projected)
    }
    if(Math.hypot(p.x-lastX,p.z-lastZ)<.09)return
    lastX=p.x;lastZ=p.z
    let changed=!mesh.getTotalIndices()
    indices.length=0
    for(let i=0;i<valid.length;i++){
      const a=(i%(nx+1)/nx-.5)*2.3,b=Math.floor(i/(nx+1))/nz*(2.1+factor*2)-1
      const x=p.x+direction.x*b-direction.z*a,z=p.z+direction.z*b+direction.x*a
      const y=ground(x,z)
      const v=Number(y!==undefined&&Math.abs(y-base)<.65)
      if(valid[i]!==v)changed=true
      valid[i]=v
      points[3*i]=x;points[3*i+1]=(y??base)+.012;points[3*i+2]=z
      const k=i-nx-1
      if(k>0&&i%(nx+1)&&valid[i]&&valid[i-1]&&valid[k]&&valid[k-1])
        indices.push(k-1,k,i,i,i-1,k-1)
    }
    mesh.updateVerticesData('position',points,true)
    if(changed)mesh.setIndices(indices.slice())
  }
  return Object.assign(update,{dispose:()=>mesh.dispose(false,true)})
}
