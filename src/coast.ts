import {graphics} from './quality'
import {beachHeight} from './beach'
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
  azul:[89,112,162], calzada:[130,131,129], estacionamiento:[146,147,142], pintura:[239,236,219], acera:[168,165,154],
  hormigon:[161,158,151], sendero:[98,99,101], franja:[226,145,139], alerta:[247,218,124], solera:[151,147,132], madera:[153,127,99],
  rojizo:[154,81,66], playa:[91,90,94], suelo:[143,130,98], parque:[88,120,54], roca:[125,123,121]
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
  const n=key==='suelo'||key==='playa'||key==='parque'?512:256, random=generator(802+key.length)
  const h=new Float32Array(n*n)
  const orm=new Uint8Array(n*n*4)
  const porous=['calzada','acera','estacionamiento','hormigon','solera','sendero','rojizo'].includes(key)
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
    const a=layers[0]!(x,y),b=layers[1]!(x,y),c=layers[2]!(x,y),d=layers[3]!(x,y)
    const grain=random()-.5
    let relief=c*.28+d*.34+grain*.18
    let tint=a*.13+b*.1
    let finish=0
    if(porous){
      const pit=Math.max(0,.42*c+.58*grain-.32)*3
      const wear=Math.max(0,b*.65+d*.35-.16)
      relief-=pit*.48
      tint+=.085*d-pit*.29+.12*wear
      finish=pit*72-wear*67
    }
    if(key==='parque'){
      const dry=Math.max(0,.6*a+.46*b+.13*c)
      tint=a*.23+b*.31+c*.28+d*.19+grain*.31
      relief=grain*.4+d*.35+c*.26
      rgb[4*i]=Math.max(0,88*(1+tint)+dry*64)
      rgb[4*i+1]=Math.max(0,121*(1+tint)+dry*11)
      rgb[4*i+2]=Math.max(0,54*(1+tint)+dry*28)
      rgb[4*i+3]=255
      h[i]=relief
      continue
    }
    if(key==='madera'){
      const seam=y%16===0
      // 16 tablas por tesela de 3 m. Las fibras siguen el eje largo.
      const ring=Math.sin(y*Math.PI*.5625+b*7+a*4+c*.6)
      const fibre=Math.max(0,ring-.54)
      const wet=Math.max(0,-a*.75-b*.35-.08)
      const scuff=Math.max(0,d*.75+c*.25-.19)
      relief=seam?-.85:relief*.43-fibre*.24+scuff*.16
      tint+=seam?-.3:.06*Math.sin(Math.floor(y/16)*27)-fibre*.24-wet*.35+scuff*.48
      finish=scuff*83-wet*195-fibre*35
    }else if(key==='sendero'){
      relief+=grain*.42+d*.12
      tint+=grain*.56+(random()>.93?.44:0)
    }else if(key==='alerta'){
      const r=Math.hypot(x%32-16,y%32-16)
      relief=r<9?.36:.01
      tint+=relief*.28
    }else if(key==='franja'){
      relief*=.32
      if(x%22<2 || (y+32*(Math.floor(x/22)%2))%64<2){relief=-.5;tint-=.22}
    }else if(key==='calzada'||key==='acera'||key==='estacionamiento'){
      const joint=Math.min(x,y,n-x,n-y)
      tint+=grain*.28+b*.14+c*.18
      relief*=.45
      if(joint<2){relief=-.68;tint-=.35+random()*.12}
      else if(joint<5)tint-=random()*.13
    }else if(key==='hormigon'||key==='rojizo'){
      relief*=.45
      if(!x||!y){relief=-.45;tint-=.24}
    }else if(key==='playa'){
      const pebble=Math.max(0,c+d*.4-.21)
      relief+=pebble*1.6
      finish=-pebble*91+grain*35
      tint=a*.05+grain*.84+c*.36+Math.max(0,d-.23)*.93
    }else{
      if(key==='roca'||key==='suelo'){
        const fissure=Math.max(0,1-13*Math.abs(b+.26*c+.1*a))
        const stone=key==='roca'
        relief+=a*.21+c*.28-fissure*(stone?.38:.12)
        tint+=b*.14-fissure*(stone?.16:.05)
        finish=grain*44+fissure*40-a*28
      }
      relief+=b*.38
      tint+=grain*.21-a*.04
    }
    if(!Number.isFinite(relief+tint))throw Error('Textura no finita: '+key)
    orm[4*i+1]=Math.max(78,Math.min(255,219-relief*55+finish))
    h[i]=relief
    const value=Math.max(0,1+tint+relief*.55)
    for(let k=0;k<3;k++)rgb[4*i+k]=Math.min(255,palette[key][k]!*value)
    rgb[4*i+3]=255
  }
  for(let i=0;i<h.length;i++){
    const dx=h[i]!-h[i% n===n-1?i+1-n:i+1]!,dy=h[i]!-h[(i+n)%h.length]!
    const f=127/Math.hypot(dx,dy,1)
    normal[4*i]=128+dx*f;normal[4*i+1]=128+dy*f;normal[4*i+2]=128+f;normal[4*i+3]=255
  }
  function map(bytes:Uint8Array){
    const t=RawTexture.CreateRGBATexture(bytes,n,n,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE)
    t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE
    t.anisotropicFilteringLevel=4
    return t
  }
  // Canales lineales de oclusión y rugosidad a partir del mismo relieve.
  for(let i=0;i<h.length;i++){
    const cavity=Math.max(0,-h[i]!)
    orm[4*i]=255-Math.min(90,cavity*112)
    if(key==='parque')orm[4*i+1]=Math.max(140,Math.min(255,219-h[i]!*55))
    orm[4*i+3]=255
  }
  mat.metallicTexture=map(orm)
  mat.metallicTexture.gammaSpace=false
  mat.useAmbientOcclusionFromMetallicTextureRed=true
  mat.useRoughnessFromMetallicTextureGreen=true
  mat.useRoughnessFromMetallicTextureAlpha=false
  mat.albedoTexture=map(rgb)
  mat.bumpTexture=map(normal)
  mat.bumpTexture.gammaSpace=false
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
      const t=(j+.5)/52,a=x+t*(u-x),b=z+t*(v-z),top=beachHeight(s,a,b)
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
    // Talud visible desde el sauce hasta el extremo del enrocado P08A.
    for(let j=k;j<88;j+=4){
      const a=650.5+(j%11)*.75+random()*.23,b=422.8+Math.floor(j/11)*1.17+random()*.48
      const size=.39+random()*.34
      const center=new Vector3(a,beachHeight(s,a,b)-.09,b)
      matrices.push(...Matrix.Compose(new Vector3(size*1.32,size*.77,size*1.37),
        Quaternion.RotationYawPitchRoll(random()*6,random(),random()),center).asArray())
      const tint=.57+random()*.58
      tones.push(tint,tint,tint,1)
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
    const period=key==='parque'?6.7:key==='playa'?2.35:key==='sendero'?1.32:key==='alerta'?.428:key==='franja'?1.12:key==='calzada'?3.5:key==='acera'?1.45:key==='suelo'?9:3
    for(let i=0;i<positions.length;i+=3){
      const a=positions[i]!,b=positions[i+2]!
      if(key==='franja'||key==='alerta'){
        const angle=Math.atan2(354.6745-304.3189,584.094-502.8175)
        uv.push((a*Math.cos(angle)+b*Math.sin(angle))/period,(b*Math.cos(angle)-a*Math.sin(angle))/period)
      }else uv.push((a*.974-b*.227)/period,(a*.227+b*.974)/period)
      if(key==='parque'||key==='suelo'){
        uv[uv.length-2]!+=.27*Math.sin(a*.33+b*.17)
        uv[uv.length-1]!+=.21*Math.cos(b*.47-a*.18)
      }
      if(key==='playa'){
        uv[uv.length-2]!+=.14*Math.sin(a*1.78+b)
        uv[uv.length-1]!+=.15*Math.cos(b*.83-a)
      }
      let shade=.92+.055*Math.sin(a*.27+b*.17)+.04*Math.cos(b*.72-a*.09)
      if(key==='playa'||key==='suelo'||key==='parque'){
        const distance=Math.min(...s.coast.slice(1).map(([e,n],j)=>{
          const [l,r]=s.coast[j]!,dx=e-l,dz=n-r
          const t=Math.max(0,Math.min(1,((a-l)*dx+(b-r)*dz)/(dx*dx+dz*dz)))
          return Math.hypot(a-l-t*dx,b-r-t*dz)
        }))
        shade*=1-.49*Math.exp(-distance/3)
      }
      if(key==='parque'){
        const dry=.5+.25*Math.sin(a*.43+b*.13)+.25*Math.cos(b*.68-a*.32)
        colors.push(shade*(.77+.63*dry),shade*(.86+.25*dry),shade*(.78+.31*dry),1)
        continue
      }
      // El suelo junto al l?mite oeste de la playa comparte el tono de la grava.
      const beach=key==='suelo'?Math.max(0,1-Math.hypot(a-u,b-v)/18):0
      if(key==='suelo' && a>628 && b>412 && a<710){
        // Fundir la grava junto al enrocado sin mover el contorno de playa.
        const blend=Math.min(1,Math.max(0,(b-412)/11),Math.max(0,(a-628)/10),Math.max(0,(710-a)/15))
        colors.push(shade*(1-.74*blend),shade*(1-.69*blend),shade*(1-.47*blend),1)
        continue
      }
      shade*=1-beach*.58
      if(key==='playa'){
        const dry=Math.min(1,Math.max(0,(positions[i+1]!-.1)/3.2))
        const moss=mesh.name==='P05:borde'?dry*(.26+.22*Math.cos(a*2.5+b*.74))*Math.max(0,1-Math.abs(b-415)/7):0
        shade*=(.76+.34*dry)*(.94+.09*Math.sin(a*.56+b*.75))
        colors.push(shade*(1-.06*moss),shade*(1+.58*moss),shade*(1-.38*moss),1)
        continue
      }
      colors.push(shade*(1+.2*beach),shade*(1+.15*beach),shade*(1+.28*beach),1)
    }
    mesh.setVerticesData('uv',uv)
    mesh.setVerticesData('color',colors)
    apply(mesh,key)
  }
}

// PBRDetailMap de Babylon: luminancia, normal Y, rugosidad y normal X.
// Frecuencias no enteras respecto de la tesela base para desfasar repeticiones.
type Finish='wood'|'mineral'|'metal'
function detailTexture(scene:Scene,kind:Finish){
  const n=kind==='metal'?128:256,bytes=new Uint8Array(n*n*4)
  const height=new Float32Array(n*n),random=generator(903+n+kind.length)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,u=x*2*Math.PI/n,v=y*2*Math.PI/n
    const grain=random()-.5
    const warp=Math.sin(u*2+Math.sin(v*3))+.38*Math.sin(u*5+v*2)
    const line=Math.sin(v*39+warp*2.6)
    const pit=Math.max(0,random()-.935)*12
    const wet=kind==='wood'?Math.max(0,warp*.62+.36*Math.sin(v*4)-.44):0
    const h=kind==='wood'?grain*.24+.18*line-.31*Math.pow(Math.max(0,line),6)-wet*.27:
      kind==='metal'?grain*.12+.04*line-pit*.35:grain*.54-pit*.56+.09*warp
    height[i]=h
    bytes[i*4]=128+Math.max(-120,Math.min(120,h*128))
    bytes[i*4+2]=128+pit*65-grain*33-h*62-wet*130
  }
  for(let i=0;i<height.length;i++){
    const x=i%n
    const dx=height[i-x+(x+n-1)%n]!-height[i-x+(x+1)%n]!
    const dy=height[(i+height.length-n)%height.length]!-height[(i+n)%height.length]!
    const scale=127/Math.hypot(1,dx,dy)
    bytes[i*4+3]=128+dx*scale
    bytes[i*4+1]=128+dy*scale
  }
  const t=RawTexture.CreateRGBATexture(bytes,n,n,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE)
  t.name='Microdetalle '+kind
  t.gammaSpace=false
  t.uScale=kind==='wood'?2.37:4.73
  t.vScale=kind==='metal'?2.31:5.83
  return t
}

// Esmalte de las barandas y tubos. Pátina localizada sobre el color de cada pieza.
function enamel(scene:Scene){
  const n=128,paint=new Uint8Array(n*n*4),orm=new Uint8Array(paint.length)
  const random=generator(1207)
  for(let i=0;i<n*n;i++){
    const u=2*Math.PI*(i%n)/n,v=2*Math.PI*Math.floor(i/n)/n
    const noise=random()-.5
    const stain=Math.sin(7*u+Math.sin(v*3))*Math.sin(13*v+Math.sin(4*u))
    const rust=Math.min(1,Math.max(0,(stain+.7*noise-.86)*3))
    const value=246+noise*14-4*stain
    paint[i*4]=value-rust*21
    paint[i*4+1]=value-rust*86
    paint[i*4+2]=value-rust*121
    paint[i*4+3]=255
    orm[i*4]=255-rust*52
    orm[i*4+1]=194+noise*21+rust*49
    orm[i*4+2]=255-rust*210
    orm[i*4+3]=255
  }
  const albedo=RawTexture.CreateRGBATexture(paint,n,n,scene)
  const packed=RawTexture.CreateRGBATexture(orm,n,n,scene)
  packed.gammaSpace=false
  return {albedo,packed}
}

export function surfaceDetail(scene:Scene){
  const maps=new Map<Finish,RawTexture>()
  let paint:ReturnType<typeof enamel>|undefined
  const targets:{m:PBRMaterial,kind:Finish}[]=[]
  // Reutilizar las vistas P12E.4 sin editar sus UV, intensidad ni propiedad.
  const steel=scene.materials.find((m):m is PBRMaterial=>m.name==='Acero'&&m instanceof PBRMaterial&&!!m.metallicTexture)
  const timber=scene.materials.find((m):m is PBRMaterial=>m.name==='Tablas'&&m instanceof PBRMaterial)
  for(const m of scene.materials){
    if(!(m instanceof PBRMaterial)||m.alpha<1||m.emissiveTexture||/Follaje|Fuste|Opal|Cristal|Mural|Lona|Sombra|Letras|Hierba|Hoja|Brote|^Costa parque$/.test(m.name))continue
    const metal=/Acero|Metal|Oxido|Zinc|Hierro|Pernos/.test(m.name)||(m.metallic??0)>.1
    const wood=/Corteza|Madera|madera|Liston|Tablas|Roble|Nogal|Miel|Mojado/.test(m.name)
    const kind=metal?'metal':wood?'wood':'mineral'
    const source=metal?steel:wood?timber:null
    if(source&&!m.metallicTexture){
      if(metal&&!m.albedoTexture){
        paint??=enamel(scene)
        m.albedoTexture=paint.albedo
        m.metallicTexture=paint.packed
      }
      m.bumpTexture??=source.bumpTexture
      m.metallicTexture??=source.metallicTexture
      m.useMetallnessFromMetallicTextureBlue=true
      m.useAmbientOcclusionFromMetallicTextureRed=true
      m.useRoughnessFromMetallicTextureGreen=true
      m.useRoughnessFromMetallicTextureAlpha=false
    }
    if(!m.albedoTexture)continue
    if(metal){
      m.roughness=Math.max(.4,(m.roughness??.7)*.91)
      m.metallic=Math.min(.78,(m.metallic??0)+.055)
    }
    targets.push({m,kind})
  }
  let previous=-1
  function update(){
    const level=graphics.detail
    if(level===previous)return
    previous=level
    const strength=Math.min(1,Math.max(0,level-1)*.8)
    for(const {m,kind} of targets){
      const d=m.detailMap
      if(strength){
        if(!maps.has(kind))maps.set(kind,detailTexture(scene,kind))
        const texture=maps.get(kind)!
        texture.anisotropicFilteringLevel=graphics.level===3?8:2
        if(d.texture!==texture)d.texture=texture
        d.diffuseBlendLevel=(kind==='metal'?.18:kind==='wood'?.36:.28)*strength
        d.bumpLevel=(kind==='metal'?.21:.39)*strength
        d.roughnessBlendLevel=(kind==='metal'?.39:.24)*strength
      }
      d.isEnabled=strength>0
    }
  }
  update()
  scene.onBeforeRenderObservable.add(update)
}
