import {beachHeight} from './beach'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import {groupedRange,surfaceFilter} from './stability'
import {CreatePlane} from '@babylonjs/core/Meshes/Builders/planeBuilder'
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture'
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import type {Scene} from '@babylonjs/core/scene'
import type {Surface} from './surface'
import type {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import park from '../runtime/parque.json'

type Brush=CanvasRenderingContext2D
function panel(c:Brush,raised=false){
  c.scale(1.024,1.024)
  const outline=new Path2D('M65 233 L166 180 216 118 311 93 389 127 416 172 487 191 553 235 617 230 659 296 774 333 949 352 897 429 844 421 789 402 750 558 652 534 590 546 520 600 445 511 356 465 337 412 242 396 164 357 116 310Z')
  if(raised)c.clip(outline)
  c.fillStyle='#884634';c.fillRect(0,0,1000,650)
  for(let i=0;i<650;i++){
    c.fillStyle=i%71<2?'#3d2119':i%71===2?'#d39d74':'rgba(56,24,5,'+(.06+.05*Math.sin(i*33))+')'
    c.fillRect(0,i,1000,1)
  }
  c.fillStyle='#fff3dd';c.font='bold 48px Georgia'
  c.fillText('BIENVENIDOS A LAGO RANCO',204,60,770)
  c.font='bold 19px Georgia'
  c.fillText('I. MUNICIPALIDAD',17,33,174);c.fillText('DE LAGO RANCO',23,56)
  // Contorno en coordenadas del panel observado, sin valor cartográfico.

  c.save();c.shadowBlur=13;c.shadowOffsetY=13;c.shadowColor='#291304'
  c.fillStyle='#b89d7c';c.fill(outline);c.restore()
  c.save();c.clip(outline)
  for(let i=0;i<600;i++){
    c.fillStyle=['#665e56','#93887b','#c4b69f','#d9c8ad'][i%4]!
    c.globalAlpha=.46
    c.fillRect(492+458*Math.sin(i*2.72),320+233*Math.cos(i*1.11),37,9)
  }
  c.globalAlpha=1
  c.fillStyle='#634e42';c.fill(new Path2D('M171 207L276 137L350 166L424 216L348 268L284 302L170 274Z'))
  c.lineWidth=6;c.strokeStyle='#f6cc91'
  c.stroke(new Path2D('M58 244L202 306L258 293L369 310L485 287L592 323L762 358L907 376 M191 305L262 347L420 388L482 292L387 212L482 188 M508 596L533 430L620 323'))
  c.restore()
  c.fillStyle='#fff7ec';c.font='italic 21px Georgia';c.fillText('Lago Ranco',236,226)
  const legends=['SALTOS DE AGUA','MONUMENTOS NATURALES','PARQUES NATURALES','LAGUNAS','VOLCANES','PLAYAS']
  function icon(x:number,y:number,i:number){
    c.fillStyle=['#385788','#aa5332','#29796d','#63baba','#8e9caa','#f5ce50'][i]!
    c.strokeStyle='#311a14';c.lineWidth=3;c.beginPath()
    if(i===4){c.moveTo(x,y-11);c.lineTo(x+11,y+9);c.lineTo(x-11,y+9);c.closePath()}
    else if(!i)c.rect(x-9,y-9,18,18)
    else c.arc(x,y,9,0,Math.PI*2)
    c.fill();c.stroke()
  }
  c.font='bold 16px Georgia'
  legends.forEach((word,i)=>{
    const x=i<3?653:856,y=112+i%3*52
    icon(x,y,i);c.fillStyle='#fff6da';c.fillText(word,x+16,y+5,i<3?166:125)
  })
  for(const [x,y,i] of [[160,270,3],[221,269,5],[245,270,1],[257,327,0],[427,240,5],[458,238,3],[508,253,0],[561,320,1],[586,282,4],[628,284,4],[698,332,0],[589,379,4],[477,509,4],[453,532,1]] as const)icon(x,y,i)
  c.fillStyle='#ffeed9';c.fillText('FUTRONO',233,104);c.fillText('LLIFÉN',421,176)
  c.fillText('ARGENTINA',808,513);c.fillText('N',906,542)
  c.font='45px Georgia';c.fillText('✧',891,585)
  c.font='16px Georgia';c.fillText('ALTITUDES',150,529)
  ;['100 A 500 METROS','500 A 1.200 METROS','1.200 A 2.500 METROS'].forEach((t,i)=>c.fillText(t,149,554+20*i))
}
export function parkDetails(scene:Scene,s:Surface){
  const sun=scene.getLightByName('Sol costanera')!
  const shadows=sun.getShadowGenerator() as ShadowGenerator|null
  const wood=scene.getMaterialByName('Costa madera') as PBRMaterial
  const red=wood.clone('Roble rojizo')!
  red.albedoColor.set(.66,.29,.17)
  const dark=wood.clone('Marco oscuro')!
  dark.albedoColor.set(.12,.12,.125)
  const glass=new PBRMaterial('Cristal caseta',scene)
  glass.metallic=.28;glass.roughness=.16;glass.albedoColor.set(.06,.15,.2)
  function light(m:Mesh){
    sun.includedOnlyMeshes.push(m)
    m.isPickable=false;m.receiveShadows=true
    shadows?.addShadowCaster(m,false)
  }
  function group(site:number[]){
    const [x,y,z,yaw]=site as [number,number,number,number]
    const sn=Math.sin(yaw),cs=Math.cos(yaw)
    const pos=(i:number,h:number,j:number)=>new Vector3(x+i*cs+j*sn,y+h,z-i*sn+j*cs)
    const pieces:Mesh[]=[]
    const parts=new Map<PBRMaterial,Mesh[]>()
    function box(mat:PBRMaterial,i:number,h:number,j:number,w:number,b:number,d:number,tilt=0){
      const m=CreateBox('pieza',{width:w,height:b,depth:d},scene)
      m.position.copyFrom(pos(i,h,j));m.rotation.set(0,yaw,tilt)
      if(!parts.has(mat))parts.set(mat,[])
      parts.get(mat)!.push(m)
      return m
    }
    // Solo las juntas quedan a la vista entre las tablas. Evitar un segundo
    // cerramiento continuo detrás de cada paño, también en la caseta.
    function boards(i:number,h:number,j:number,w:number,d:number,n:number){
      for(let k=0;k<n;k++){
        box(wood,i,h+k*.18,j,w,.17,d)
        if(k===n-1)break
        const joint=box(dark,i,h+k*.18+.09,j,w-.06,.01,d-.05)
        const normals=joint.getVerticesData('normal')!
        joint.setIndices(Array.from(joint.getIndices()!).filter(idx=>!normals[idx*3+1]))
      }
    }
    function block(i:number,j:number,w:number,d:number,b=2){
      const p=pos(i,b/2,j)
      const m=CreateBox('P08C:parque',{width:w,height:b,depth:d},scene)
      m.position.copyFrom(p);m.rotation.y=yaw;m.isVisible=false;m.checkCollisions=true
      m.metadata={blocks:(a:number,t:number)=>Math.abs((a-p.x)*cs-(t-p.z)*sn)<w/2+.13&&Math.abs((a-p.x)*sn+(t-p.z)*cs)<d/2+.13}
      m.freezeWorldMatrix()
    }
    function sign(i:number,h:number,j:number,w:number,b:number,draw:(c:Brush)=>void,raised=false){
      const m=CreatePlane('Cartelería',{width:w,height:b},scene)
      m.position.copyFrom(pos(i,h,j));m.rotation.y=yaw
      const tex=new DynamicTexture('Letrero',{width:1024,height:Math.round(1024*b/w)},scene,true)
      draw(tex.getContext() as Brush);tex.hasAlpha=raised;tex.update()
      surfaceFilter(tex)
      tex.wrapU=tex.wrapV=DynamicTexture.CLAMP_ADDRESSMODE
      const mat=new PBRMaterial('Pintura de cartel',scene)
      if(raised)mat.transparencyMode=PBRMaterial.PBRMATERIAL_ALPHATEST
      mat.metallic=0;mat.roughness=.84;mat.albedoTexture=tex;mat.emissiveTexture=tex;mat.emissiveColor.set(.28,.28,.28)
      // La pintura recibe sombra del soporte, sin proyectar una lámina sobre él.
      mat.zOffsetUnits=-1
      m.material=mat;m.isPickable=false;m.receiveShadows=true
      sun.includedOnlyMeshes.push(m)
      pieces.push(m)
      m.freezeWorldMatrix()
    }
    function finish(label:string,range=150){
      for(const [mat,list] of parts){
        const mesh=Mesh.MergeMeshes(list,true)!
        mesh.material=mat;mesh.name=label;light(mesh);pieces.push(mesh);mesh.freezeWorldMatrix()
      }
      groupedRange(scene,pieces,pos(0,0,0),range)
    }
    return {box,block,sign,finish,boards}
  }
  const map=group([610.1,3.02,372.75,Math.PI-.46])
  for(const i of [-1.65,1.65])map.box(red,i,1.76,0,.21,3.7,.24)
  map.box(red,0,2.04,-.15,3.52,2.29,.14)
  map.sign(0,2.04,-.227,3.52,2.29,panel)
  map.sign(0,2.04,-.264,3.52,2.29,c=>panel(c,true),true)
  map.block(0,-.1,3.62,.36,3.5);map.finish('Mapa de la cuenca')
  const [gx,gy,gz,angle]=park.gate as [number,number,number,number]
  const gate=group([gx,gy,gz,Math.PI/2+angle])
  gate.boards(-4.23,-.6,0,1.32,1.12,34)
  gate.boards(.622,4.04,0,8.376,.92,6)
  gate.block(-4.23,0,1.32,1.12,5.5)
  gate.boards(3.6,-.8,1.3,3.41,4.76,24)
  gate.box(dark,3.6,3.48,1.3,3.72,.19,5)
  for(const i of [2.45,4.65])gate.box(dark,i,3.8,0,.13,.65,.13)
  gate.box(dark,2.65,1.29,-1.11,1.06,2.65,.1)
  gate.box(glass,2.65,1.64,-1.17,.83,1.36,.04)
  gate.box(dark,4.25,1.89,-1.11,1.68,1.28,.1)
  gate.box(glass,4.25,1.89,-1.17,1.54,1.14,.04)
  gate.box(dark,1.86,1.94,1.3,.13,1.27,2.6)
  gate.box(glass,1.78,1.94,1.3,.05,1.12,2.46)
  gate.block(3.6,1.3,3.42,4.76,3.5)

  function crest(c:Brush,x:number,y:number,r:number){
    c.save();c.translate(x,y);c.scale(r,r)
    c.fillStyle='#eab957';c.fill(new Path2D('M-1 -1.4L-.5 -1L0 -1.5L.5 -1L1 -1.4L.85 -.83H-.85Z'))
    c.fillStyle='white';c.fill(new Path2D('M-.9 -.75H.9V.25Q.9 .9 0 1.2Q-.9 .9 -.9 .25Z'))
    c.clip(new Path2D('M-.84 -.7H.84V.25Q.84 .88 0 1.13Q-.84 .88 -.84 .25Z'))
    c.strokeStyle='#234778';c.lineWidth=.14
    for(let j=.25;j<1.2;j+=.29){c.stroke(new Path2D('M-1 '+j+'q.25 -.2 .5 0t.5 0t.5 0t.5 0'))}
    c.fillStyle='#284234';c.fill(new Path2D('M-.78 .04L-.52 -.6L-.3 .04L0 -.47L.32 .04L.58 -.6L.81 .04Z'))
    c.restore()
  }
  gate.sign(.55,4.48,-.48,6.86,.76,c=>{
    c.fillStyle='#ab3023';c.fillRect(0,0,1024,114);crest(c,47,58,34)
    c.fillStyle='white';c.font='bold 66px Arial';c.fillText('PARQUE PISADA DEL DIABLO',90,68,920)
    c.font='bold 34px Arial';c.fillText('I.   M U N I C I P A L I D A D   L A G O   R A N C O',112,105,870)
  })
  gate.sign(-4.23,3.48,-.575,1.06,1.55,c=>{
    c.fillStyle='#963728';c.fillRect(0,0,1024,1500);crest(c,512,580,352)
    c.fillStyle='white';c.textAlign='center';c.font='108px Arial'
    c.fillText('MUNICIPALIDAD',512,1190,955);c.fillText('LAGO RANCO',512,1320)
  })
  gate.box(red,-4.23,1.52,-.578,1.06,2.28,.04)
  gate.sign(-4.23,2.37,-.61,1,.34,c=>{
    c.fillStyle='#8b3626';c.fillRect(0,0,1024,350);c.fillStyle='white';c.font='98px Arial'
    c.fillText('LEYENDA DE LA',100,135);c.fillText('PISADA DEL DIABLO',40,265,954)
  })
  gate.sign(4.25,1.89,-1.207,1.38,.95,c=>{
    c.fillStyle='#302f29';c.fillRect(0,0,1024,710);crest(c,250,330,140)
    c.fillStyle='white';c.fillRect(510,0,8,710);c.font='bold 380px Georgia';c.fillText('i',695,470)
  })
  gate.finish('Acceso Pisada del Diablo',285)
  for(const site of [...park.bins,[621,3.02,379,Math.PI-.46],[675,beachHeight(s,675,413),413,Math.PI]]){
    const bin=group(site)
    for(const side of [-1,1]){
      bin.box(red,.366*side,1,0,.095,2.18,.105)
      bin.box(dark,.252*side,2.1,0,.637,.072,.7,-side*.64)
    }
    bin.box(dark,0,.65,0,.62,.65,.418)
    for(let j=0;j<4;j++)bin.box(red,0,.41+.16*j,0,.65,.151,.45)
    bin.box(red,0,1.84,0,.68,.12,.1)
    bin.block(0,0,.82,.45);bin.finish('Basurero',88)
  }
  for(const line of [park.rails,park.fence])line.forEach(([x=0,y=0,z=0],k)=>{
    const next=line[k+1]??line[k-1]!
    const yaw=-Math.atan2(z-next[2]!,x-next[0]!)
    const rail=group([x,y,z,yaw])
    rail.box(wood,0,.49,0,.125,1.26,.125)
    if(k<line.length-1){
      const dx=Math.hypot(next[0]!-x,next[2]!-z),dy=next[1]!-y
      for(const h of line===park.rails?[.23,.5,.77,1.04]:[.42,.88])rail.box(wood,-dx/2,h+dy/2,0,Math.hypot(dx,dy),.14,.073,-Math.atan2(dy,dx))
      rail.block(-dx/2,0,dx,.15,1.14)
    }
    rail.finish(line===park.rails?'Baranda del mirador':'Cerco del acceso',90)
  })
}
