import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {Texture} from '@babylonjs/core/Materials/Textures/texture'
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight'
import {Vector3,Matrix,Quaternion} from '@babylonjs/core/Maths/math.vector'
import {CreateIcoSphere} from '@babylonjs/core/Meshes/Builders/icoSphereBuilder'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import type {Scene} from '@babylonjs/core/scene'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import type {Surface} from './surface'

const palette={
  hormigon:[161,158,151], sendero:[92,93,94], franja:[185,98,85], alerta:[211,174,94], solera:[151,147,132], madera:[153,127,99],
  playa:[185,166,141], suelo:[153,143,109], parque:[92,132,60], roca:[125,123,121]
}
type Kind=keyof typeof palette
function generator(seed:number){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

// Campos periódicos de varias frecuencias. La variación de gran escala
// se aplica por vértice en coordenadas del sector, fuera de la tesela.
function material(scene:Scene,key:Kind){
  const mat=new PBRMaterial('Costa '+key,scene)
  mat.metallic=0
  mat.roughness=key==='sendero'?.74:.88
  mat.backFaceCulling=false
  mat.twoSidedLighting=true
  const n=key==='suelo'||key==='playa'?512:256, random=generator(802+key.length)
  const h=new Float32Array(n*n)
  const rgb=new Uint8Array(n*n*4),normal=new Uint8Array(rgb.length)
  const layers=[5,19,64,n/2].map(size=>{
    const w=key==='madera'?Math.max(2,Math.round(size/8)):size
    const a=Float32Array.from({length:size*w},()=>random()-.5)
    return (x:number,y:number)=>{
      const u=x*w/n,v=y*size/n,i=Math.floor(u),j=Math.floor(v)
      function row(r:number){
        const k=r%size*w
        return a[k+i]!*(1-u+i)+a[k+(i+1)%w]!*(u-i)
      }
      return row(j)*(1-v+j)+row(j+1)*(v-j)
    }
  })
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x
    const [a,b,c,d]=layers.map(f=>f(x,y)) as [number,number,number,number]
    const grain=random()-.5
    let relief=c*.28+d*.34+grain*.18
    let tint=a*.13+b*.1
    if(key==='madera'){
      const seam=y%16===0
      relief=seam?-.85:relief+.2*Math.sin(y*1.8+b*5)
      tint+=seam?-.3:.06*Math.sin(Math.floor(y/16)*27)
    }else if(key==='sendero'){
      relief=grain*.62+c*.17+d*.31
      tint+=grain*.56+(random()>.93?.44:0)
    }else if(key==='alerta'){
      const r=Math.hypot(x%32-16,y%32-16)
      relief=r<9?.36:.01
      tint+=relief*.28
    }else if(key==='franja'){
      relief*=.32
      if(x%64<2 || y<4){relief=-.5;tint-=.22}
    }else if(key==='hormigon'){
      relief*=.45
      if(!x||!y){relief=-.45;tint-=.24}
    }else if(key==='playa'){
      relief+=Math.max(0,c+d*.4-.21)*1.6
      tint+=grain*.25+b*.18
    }else{
      relief+=b*.38
      tint+=grain*.21-a*.04
    }
    if(!Number.isFinite(relief+tint))throw Error('Textura no finita: '+key)
    h[i]=relief
    palette[key].forEach((base,k)=>rgb[4*i+k]=Math.min(255,Math.max(0,base*(1+tint+relief*.55))))
    rgb[4*i+3]=255
  }
  for(let i=0;i<h.length;i++){
    const dx=h[i]!-h[i% n===n-1?i+1-n:i+1]!,dy=h[i]!-h[(i+n)%h.length]!
    const f=127/Math.hypot(dx,dy,1)
    normal.set([128+dx*f,128+dy*f,128+f,255],4*i)
  }
  function map(bytes:Uint8Array){
    const t=RawTexture.CreateRGBATexture(bytes,n,n,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE)
    t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE
    t.anisotropicFilteringLevel=4
    return t
  }
  mat.albedoTexture=map(rgb)
  mat.bumpTexture=map(normal)
  return mat
}

export function coastFinish(scene:Scene,s:Surface){
  const sun=new DirectionalLight('Sol costanera',new Vector3(-.14,-.76,-.94),scene)
  sun.intensity=1.55
  const cache=new Map<Kind,PBRMaterial>()
  function apply(m:Mesh,key:Kind){
    if(!cache.has(key))cache.set(key,material(scene,key))
    m.material=cache.get(key)!
    sun.includedOnlyMeshes.push(m)
  }
  // 201401. Segmento OSM inmediatamente anterior al inicio de playa 335614617.
  const [x,z]=s.coast[8]!,[u,v]=s.coast[9]!
  const random=generator(201401)
  for(let k=0;k<4;k++){
    const rock=CreateIcoSphere('Enrocado '+k,{subdivisions:2,flat:true},scene)
    const p=rock.getVerticesData('position')!
    for(let i=0;i<p.length;i+=3){
      const r=.87+.14*Math.sin(8*p[i]!+4*p[i+1]!+k*23+5*p[i+2]!)
      for(let j=i;j<i+3;j++)p[j]=p[j]!*r
    }
    rock.updateVerticesData('position',p)
    rock.createNormals(false)
    rock.isPickable=false
    apply(rock,'roca')
    const matrices:number[]=[],tones:number[]=[]
    for(let j=k;j<52;j+=4){
      const t=(j+.5)/52,a=x+t*(u-x),b=z+t*(v-z),top=s.height(a,b)
      // Apilar desde la l?nea de agua hasta la coronaci?n del corte P04.
      for(let y=.05;y<top+.2;y+=.36){
        const size=.34+random()*.28
        const scale=new Vector3(size,size*(.68+random()*.28),size*1.25)
        const rot=Quaternion.RotationYawPitchRoll(random()*6,random(),random())
        const run=Math.min(1.65,(top-y)*.58)
        const center=new Vector3(a+random()*.24-.12,Math.min(y,top-.12)+random()*.12,b+.14+run+random()*.18)
        const rows=1+Math.ceil(run/.56)
        for(let row=0;row<rows;row++){
          const shade=.55+random()*.56
          tones.push(shade,shade,shade,1)
          matrices.push(...Matrix.Compose(scale,rot,center).asArray())
          center.z-=run/Math.max(1,rows-1)
        }
      }
    }
    if(matrices.length){
      rock.thinInstanceSetBuffer('matrix',new Float32Array(matrices),16)
      rock.thinInstanceSetBuffer('color',new Float32Array(tones),4)
    }
    else rock.dispose()
  }
  return (mesh:Mesh,id:string,positions:number[])=>{
    const key=id as Kind
    const uv:number[]=[],colors:number[]=[]
    const period=key==='playa'?4:key==='sendero'?1.32:key==='alerta'?.428:key==='franja'?1.12:key==='suelo'?9:3
    for(let i=0;i<positions.length;i+=3){
      const a=positions[i]!,b=positions[i+2]!
      if(key==='franja'||key==='alerta'){
        const angle=Math.atan2(354.6745-304.3189,584.094-502.8175)
        uv.push((a*Math.cos(angle)+b*Math.sin(angle))/period,(b*Math.cos(angle)-a*Math.sin(angle))/period)
      }else uv.push((a*.974-b*.227)/period,(a*.227+b*.974)/period)
      let shade=.92+.055*Math.sin(a*.27+b*.17)+.04*Math.cos(b*.72-a*.09)
      if(key==='playa'||key==='suelo'||key==='parque'){
        const distance=Math.min(...s.coast.slice(1).map(([e,n],j)=>{
          const [l,r]=s.coast[j]!,dx=e-l,dz=n-r
          const t=Math.max(0,Math.min(1,((a-l)*dx+(b-r)*dz)/(dx*dx+dz*dz)))
          return Math.hypot(a-l-t*dx,b-r-t*dz)
        }))
        shade*=1-.49*Math.exp(-distance/3)
      }
      // El suelo junto al l?mite oeste de la playa comparte el tono de la grava.
      const beach=key==='suelo'?Math.max(0,1-Math.hypot(a-u,b-v)/18):0
      colors.push(shade*(1+.2*beach),shade*(1+.15*beach),shade*(1+.28*beach),1)
    }
    mesh.setVerticesData('uv',uv)
    mesh.setVerticesData('color',colors)
    apply(mesh,key)
  }
}
