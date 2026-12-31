import {groupedRange,surfaceFilter} from './stability'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import {Vector3 as V} from '@babylonjs/core/Maths/math.vector'
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import type {Scene} from '@babylonjs/core/scene'
import type {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import type {Sector} from './data'
import type {Surface} from './surface'

export function railFrame(buildings:Sector['buildings'],id:string){
  const ring=buildings.find(b=>b.osmIds?.includes(id))!.geom.coordinates[0]!
  const [a,b,c]=ring as [number[],number[],number[],...number[][]]
  const x=(a[0]!+c[0]!)/2,z=(a[1]!+c[1]!)/2
  const yaw=Math.atan2(a[1]!-b[1]!,a[0]!-b[0]!)
  const u=Math.cos(yaw),v=Math.sin(yaw)
  const half=(p:number[],q:number[])=>Math.hypot(p[0]!-q[0]!,p[1]!-q[1]!)/2
  return {yaw,L:half(a,b),D:half(b,c),
    at:(i:number,j:number,y=0)=>new V(x+i*u-j*v,y,z+i*v+j*u),
    local:(a:number,b:number)=>[(a-x)*u+(b-z)*v,(b-z)*u-(a-x)*v] as const}
}

export function railway(scene:Scene,s:Surface,buildings:Sector['buildings'],tier:number){
  const sun=scene.getLightByName('Sol costanera')!
  const shadow=sun.getShadowGenerator() as ShadowGenerator|null
  const finish=new PBRMaterial('FFCC Madera y estuco',scene)
  finish.backFaceCulling=false
  finish.twoSidedLighting=true
  finish.metallic=0
  finish.roughness=.86
  const pixels=new Uint8Array(256*256*4)
  let seed=183
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let i=0;i<pixels.length;i+=4){
    const x=i/4%256,y=Math.floor(i/1024)
    const g=207+random()*41+10*Math.sin(x*.098+Math.sin(y*.049))+9*Math.sin(y*.982+x*.049)
    pixels.fill(Math.min(255,g),i,i+3)
    pixels[i+3]=255
  }
  finish.albedoTexture=surfaceFilter(RawTexture.CreateRGBATexture(pixels,256,256,scene,true))
  const metal=finish.clone('FFCC Oxido')!
  metal.metallic=.32
  metal.roughness=.69
  // Ocho nervios por 1,92 m, antes láminas de 19 mm superpuestas al faldón.
  const ribbed=metal.clone('FFCC Zinc acanalado')!
  const zinc=pixels.slice()
  for(let i=0;i<zinc.length;i+=4){
    const x=(i/4)%32
    const value=Math.round(zinc[i]!*(x<2?.68:x===2?.83:1))
    zinc.fill(value,i,i+3)
  }
  ribbed.albedoTexture=surfaceFilter(RawTexture.CreateRGBATexture(zinc,256,256,scene,true))
  const plot=railFrame(buildings,'184516333')
  const depot=railFrame(buildings,'184516331')
  const height=(p:V)=>s.height(p.x,p.z)
  for(const f of [plot,depot]){
    const shed=f===depot
    const {at,L,D}=f
    const base=height(at(0,shed?D-1:0))+(shed?.88:.42)
    const point=(x:number,y:number,z:number)=>at(x,z,base+y)
    const bottom=Math.min(...[-L,L].flatMap(x=>[-D,D].map(z=>height(at(x,z)))))-base-.35
    const name=shed?'Bodega':'Estación'
    function block(x:number,z:number,w:number,d:number,h:number,y=base+bottom){
      const box=CreateBox('P08C:FFCC '+name,{width:w,depth:d,height:h},scene)
      box.position.copyFrom(at(x,z,y+h/2))
      box.rotation.y=-f.yaw
      box.isVisible=false
      box.checkCollisions=true
      box.metadata={blocks:(a:number,b:number)=>{
        const [i,j]=f.local(a,b)
        return Math.abs(i-x)<w/2+.18&&Math.abs(j-z)<d/2+.18
      }}
      box.freezeWorldMatrix()
    }
    let positions:number[]=[],colors:number[]=[],indices:number[]=[],uvs:number[]=[]
    function face(color:number,a:V,b:V,c:V,d?:V,shade=1){
      const i=positions.length/3
      const u=V.Distance(a,b)/2,v=V.Distance(a,d??c)/2
      indices.push(i,i+1,i+2)
      uvs.push(0,0,u,0,u,v)
      if(d){indices.push(i,i+2,i+3);uvs.push(0,v)}
      for(const p of d?[a,b,c,d]:[a,b,c]){
        positions.push(p.x,p.y,p.z)
        for(const k of [16,8,0])colors.push((((color>>k)&255)/255)**2.2*shade)
        colors.push(1)
      }
    }
    function batch(label:string,mat:PBRMaterial,detail=false){
      const m=new Mesh('FFCC '+name+' '+label,scene),data=new VertexData()
      const normals:number[]=[]
      VertexData.ComputeNormals(positions,indices,normals)
      data.positions=positions;data.indices=indices;data.normals=normals;data.colors=colors;data.uvs=uvs
      data.applyToMesh(m)
      m.material=mat;m.isPickable=false;m.receiveShadows=true
      sun.includedOnlyMeshes.push(m)
      if(detail)groupedRange(scene,[m],m.getBoundingInfo().boundingSphere.centerWorld,[46,78,115][tier]!)
      else if(label!=='Pradera')shadow?.addShadowCaster(m,false)
      m.freezeWorldMatrix()
      positions=[];indices=[];colors=[];uvs=[]
    }
    function box(color:number,x:number,y:number,z:number,w:number,h:number,d:number,openSides=false){
      const [a,b,c,e]=[point(x-w/2,y,z-d/2),point(x+w/2,y,z-d/2),point(x+w/2,y,z+d/2),point(x-w/2,y,z+d/2)] as const
      const top=(p:V)=>p.add(new V(0,h,0))
      face(color,top(a),top(b),top(c),top(e))
      for(const [i,j] of [[a,b],[b,c],[c,e],[e,a]] as const){
        if(!openSides||i===b||i===e)face(color,i,j,top(j),top(i))
      }
    }
    const w=L-(shed?1:.85),d=D-(shed?1.85:1.05),h=shed?4:3.4
    const ridge=L-D,peak=h+(shed?2.1:2.55)
    const dark=0x433831,frame=0x302d2a
    block(0,0,2*w,2*d,peak-bottom)
    box(0x746c60,0,bottom,0,2*w+.12,-bottom,2*d+.12)
    box(shed?0x766b5e:0xf8f6ee,0,0,0,w*2,h,d*2,shed)
    if(shed){
      box(0x655549,0,bottom,d+.68,w*2,-bottom,1.24)
      block(0,d+.65,w*2,1.3,-bottom)
    }else{
      // Testero de aproximación y fachada hacia la antigua vía.
      box(frame,-w-.045,1.25,0,.1,1.21,7.5)
      box(frame,0,1.26,-d-.04,13,1.16,.09)
      batch('Volumen',finish)
      box(0x768a95,-w-.105,1.34,0,.03,1.02,7.3)

      box(0x536573,0,1.34,-d-.1,12.8,1,.04)
    }
    batch(shed?'Volumen':'Ventanas',shed?finish:finish.clone('Cristal FFCC')!)
    const roof=shed?0x805248:0xb05b42
    for(const sign of [-1,1]){
      const a=point(-L,h,sign*D),b=point(L,h,sign*D)
      const r=point(ridge,peak,0),l=point(-ridge,peak,0)
      const start=uvs.length
      face(roof,a,b,r,l)
      const slope=Math.hypot(D,peak-h)/1.92
      uvs.splice(start,8,-.2/1.92,0,(2*L-.2)/1.92,0,(L+ridge-.2)/1.92,slope,(L-ridge-.2)/1.92,slope)
    }
    batch('Faldones',ribbed)
    for(const sign of [-1,1]){
      face(roof,point(sign*L,h,-D),point(sign*L,h,D),point(sign*ridge,peak,0))
      box(dark,0,h-.17,sign*D,L*2,.18,.12)
      box(dark,sign*L,h-.17,0,.12,.18,D*2-.12)
    }
    batch('Cubierta',metal)
    if(shed){
      for(const sign of [-1,1]){
        for(let i=0;i<3;i++){
          const x=(i-1)*2*w/3
          const paint=[0x72685a,0x625649,0xb3b2a2][i]!
          for(let j=0;j<24;j++){
            const z=sign*(d+.012),y=j*h/24
            const seam=point(x-w/3,y+.156,z),end=point(x+w/3,y+.156,z)
            face(0x766b5e,seam,end,point(x+w/3,(j+1)*h/24,z),point(x-w/3,(j+1)*h/24,z))
            face(paint,point(x-w/3,y,z),point(x+w/3,y,z),point(x+w/3,y+.156,z),point(x-w/3,y+.156,z),.58+random()*.27+.32*j/24)
          }
          if(sign<0)continue
          box(dark,x,0,d+.06,3.05,3.09,.14)
          for(let j=0;j<18;j++)box(i===2?0x929690:0x504439,x+(j-8.5)*.156,0,d+.15,.146,2.94,.05+random()*.025)
          box(frame,x,2.36,d+.21,2.9,.055,.05)
        }
      }
      batch('Tablas y portones',finish)
      for(const sign of [-1,1]){
        for(let i=0;i<=18;i++){
          const x=(i/9-1)*w
          box(dark,x,h-.25,sign*(d+D)/2,.14,.23,D-d)
          for(const k of [-.075,.075]){
            const p=(y:number,z:number)=>point(x+k,h+y,sign*z)
            face(dark,p(-1,d),p(-.81,d),p(-.12,D-.25),p(-.27,D-.25))
          }
        }
      }
    }else{
      for(let i=-4;i<=4;i++)box(frame,-w-.15,1.29,i*.91,.07,1.13,.07)
      for(let i=-7;i<=7;i++)box(frame,i*.91,1.29,-d-.15,.07,1.13,.07)
      for(let i=-4;i<4;i++)box(frame,-w-.15,2,(i+.5)*.91,.07,.045,.84)
      for(const sign of [-1,1])box(frame,-w-.15,2,sign*3.6875,.07,.045,.025)
      box(0xd8d2c3,-w-.12,1.17,0,.29,.08,7.75)
    }
    // Conservar la secuencia de variación del pasto y la bodega tras hornear los nervios.
    for(let x=-L+.2;x<L;x+=.24){random();random()}
    batch('Carpintería',finish,true)
    if(shed)continue
    // Explanada en el marco de la estación. La cota sigue las caras del DSM.
    const yard=scene.getMaterialByName('Costa suelo') as PBRMaterial
    const ground=(i:number,j:number)=>{const p=at(i,j);p.y=height(p)+.038;return p}
    // Aproximación de los dos ramales visibles. Fundido irregular al suelo existente.
    const path=(i:number)=>-9+9*Math.exp(-((i+47)**2)/360)
    const stride=45
    for(let i=-60;i<=36;i++){
      for(let j=-33;j<=11;j++){
        const p=ground(i,j)
        const edge=Math.min(1,(i+60)/7,(36-i)/7,(j+33)/4,(11-j)/4)
        const branch=Math.hypot(Math.max(0,-38-i),j+28-24*Math.exp(-Math.max(0,i+38)/9))
        const dist=Math.min(Math.abs(j-path(i)),branch)
        const grass=Math.min(1,Math.max(0,dist-1.35+random()*.4))
        const shade=.91+.09*Math.sin(i*.3+j*.4)+.14*random()
        const k=positions.length/3
        positions.push(p.x,p.y,p.z)
        uvs.push((p.x*.974-p.z*.227)/9,(p.x*.227+p.z*.974)/9)
        colors.push(shade*(1-.52*grass*edge),shade*(1+.44*grass*edge),shade*(1-.65*grass*edge),1)
        if(i<36&&j<11)indices.push(k,k+stride,k+stride+1,k,k+stride+1,k+1)
      }
    }
    batch('Pradera',yard)
    if(tier>0){
      // Pasto bajo de la explanada, evitando los accesos y las huellas.
      for(let i=0;i<1800*tier;i++){
        const a=random()*78-52,b=random()*12-25
        if(Math.abs(b+28-24*Math.exp(-Math.max(0,a+38)/9))<3)continue
        const p=ground(a,b)
        const tip=p.add(new V(.05,.08+.15*random(),.03))
        face(0x88904a,p,p.add(new V(.08,0,.04)),tip,undefined,.65+random()*.45)
      }
      batch('Pastos',finish,true)
    }
    for(const x of [-13.6,-1]){
      const z=-6.9,y=height(at(x,z))
      box(0x524b40,x,y-base,z,.17,7,.17)
      block(x,z,.17,.17,7,y)
    }
    for(let i=0;i<=8;i++){
      const x=-34+i*3,z=-31,y=height(at(x,z))-base
      box(0x948572,x,y,z,.15,1.22,.15)
      if(i<8){
        const b=height(at(x+3,z))-base
        for(const k of [.4,.96])face(0x948572,point(x,y+k,z),point(x+3,b+k,z),point(x+3,b+k+.11,z),point(x,y+k+.11,z))
      }
    }
    block(-22,-31,24,.16,1.5,height(at(-22,-31))-.15)
    batch('Cerco y postes',finish)
  }
}
