import {CreateIcoSphere} from '@babylonjs/core/Meshes/Builders/icoSphereBuilder'
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture'
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData'
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector'
import type {Scene} from '@babylonjs/core/scene'
import type {Surface,Point} from './surface'
import type {coastFinish} from './coast'
import {promenadeRail} from './promenade'
import bay from '../runtime/ensenada.json'

// Interpretación vectorial de los fragmentos visibles de 110548.
function paint(scene:Scene){
  const texture=new DynamicTexture('Mural del paseo',{width:4096,height:256},scene,true)
  const c=texture.getContext() as CanvasRenderingContext2D
  c.scale(1.64,2)
  function poly(fill:string,...coords:number[]){
    c.fillStyle=fill;c.beginPath()
    for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i]!,coords[i+1]!)
    c.closePath();c.fill()
  }
  function rect(fill:string,x:number,y:number,w:number,h:number){
    c.fillStyle=fill;c.fillRect(x,y,w,h)
  }
  rect('#b3aa94',0,0,2500,128)
  rect('#db7659',64,0,411,128)
  poly('#ffb48a',64,0,240,10,350,128,210,128)
  poly('#ffddae',201,42,425,15,340,120)
  poly('#975446',110,0,223,36,175,65)
  rect('#234861',475,0,675,128)
  poly('#23859a',485,127,612,63,811,38,982,118)
  poly('#e8c590',702,43,863,64,868,98,704,74)
  for(let x=730;x<850;x+=33)rect('#364353',x,59+(x-730)*.13,15,14)
  poly('#abbfd5',533,91,569,23,629,11,693,44,694,108,580,115)
  poly('#183556',560,88,587,39,616,34,680,51,683,99,587,104)
  for(let x=590;x<677;x+=23)rect('#a3c6de',x,53,13,30)
  for(const x of [492,900,976,1014]){
    poly('#65524b',x,128,x+11,35,x-21,0,x-8,0,x+16,23,x+36,0,x+48,0,x+26,46,x+34,128)
    poly('#c2afa0',x+5,128,x+12,41,x+19,128)
  }
  rect('#965968',1190,0,733,128)
  c.save();c.beginPath();c.ellipse(1400,70,477,180,.05,0,Math.PI*2);c.clip()
  rect('#6ebce4',1190,0,740,128)
  c.fillStyle='#ffe785';c.beginPath();c.arc(1490,23,15,0,Math.PI*2);c.fill()
  poly('#194f83',1180,81,1220,17,1378,45,1440,9,1502,52,1594,21,1651,48,1698,12,1782,47,1900,67,1900,128,1180,128)
  poly('#8bb55b',1180,8,1300,32,1367,20,1471,52,1200,65)
  poly('#146775',1190,54,1500,47,1730,56,1890,88,1890,128,1190,128)
  for(const [j,col] of ['#80bfac','#bce6dc','#408dd1','#70bbda'].entries()){
    c.fillStyle=col;c.beginPath();c.moveTo(1180,128)
    for(let x=1180;x<=1900;x+=4)c.lineTo(x,71+13*j+12*Math.sin(x*.022+j)+5*Math.cos(x*.045))
    c.lineTo(1900,128);c.fill()
  }
  c.strokeStyle='#def2eb';c.lineWidth=2;c.beginPath();c.moveTo(1180,68);c.quadraticCurveTo(1550,8,1890,101);c.stroke()
  c.restore()
  for(const x of [1060,1130]){
    poly('#162d4c',x-28,128,x-11,23,x+23,2,x+72,24,x+45,128)
    poly('#b97868',x,25,x+53,29,x+60,57,x+73,79,x+60,80,x+54,119,x+8,103)
    poly('#ebbc98',x+5,30,x+39,36,x+49,74,x+32,81,x+33,106,x+8,98)
    poly('#533946',x+18,54,x+36,43,x+53,56,x+34,52)
    poly('#603946',x+39,93,x+61,89,x+52,97)
    poly('#5c9cc0',x-6,18,x+31,0,x+60,29)
  }
  let seed=110548
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let i=0;i<47000;i++)rect(random()<.5?'#251c1819':'#ffffff19',random()*2500,random()*128,1,1)
  for(let i=0;i<2500;i+=99)rect('#372d2744',i,0,.8,128)
  rect('#312d282e',0,37,2500,1)
  rect('#312d282e',2048,84,452,1)
  for(let x=2050;x<2500;x+=37){
    for(const y of [14,60,102])rect('#413c33',x,y,1.5,1.5)
    const l=12+random()*51
    for(let j=0;j<12;j++)rect('#5348350c',x+random()*6,0,1+random()*3,l*random())
  }
  for(let x=2050;x<2500;x+=64){
    rect('#352f2866',x,0,1.3,128)
    rect('#faf0df66',x+1.3,0,1,128)
    for(let i=0;i<6;i++){
      const u=x+random()*55
      const streak=c.createLinearGradient(0,0,0,105)
      streak.addColorStop(0,'#4a392a45')
      streak.addColorStop(1,'#4a392a00')
      c.fillStyle=streak
      c.fillRect(u,0,random()*6,105)
    }
  }
  for(let x=0;x<2500;x++)rect('#44512339',x,106+4*Math.sin(x*.12)+7*random(),1,24)
  const wet=c.createLinearGradient(0,79,0,128)
  wet.addColorStop(0,'#29271600');wet.addColorStop(1,'#292716be')
  c.fillStyle=wet;c.fillRect(0,79,2500,49)
  texture.update()
  return texture
}

export function waterfront(scene:Scene,s:Surface,finish:ReturnType<typeof coastFinish>){
  const edge=bay.edge as [number,number,number][]
  promenadeRail(scene,s,edge.map(([x,z]):Point=>[x,z]),false,edge.map(p=>p[2]))

  const positions:number[]=[],indices:number[]=[],uvs:number[]=[]
  for(const [j,[x,z,h]] of edge.entries()){
    const i=j*2,u=j<5?1-.18*(j===0?0:j===1?.5:j===2?.58:j===3?.76:.91):.82*(1-(j-5)/60)
    positions.push(x,-.13,z,x,h,z)
    uvs.push(u,0,u,1)
    if(j)indices.push(i-2,i,i-1,i-1,i,i+1)
  }
  const wall=new Mesh('Muro del balneario',scene),data=new VertexData()
  data.positions=positions;data.indices=indices;data.normals=[]
  VertexData.ComputeNormals(positions,indices,data.normals)
  data.applyToMesh(wall)
  finish(wall,'hormigon',positions)
  wall.setVerticesData('uv',uvs)
  if(typeof document!=='undefined'){
    const m=(wall.material as PBRMaterial).clone('Mural 110548')!
    m.albedoTexture=paint(scene)
    m.albedoTexture.wrapU=0
    m.bumpTexture=null
    wall.material=m
  }
  wall.checkCollisions=true
  wall.receiveShadows=true
  const rock=CreateIcoSphere('Piedras de la ensenada',{subdivisions:1,flat:true},scene)
  finish(rock,'roca',Array.from(rock.getVerticesData('position')!))
  const matrices:number[]=[],colors:number[]=[]
  let seed=110646
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let i=1;i<edge.length;i++){
    const [x,z]=edge[i-1]!,[a,b]=edge[i]!,len=Math.hypot(a-x,b-z)
    const rows=i<=5?1:Math.round(7*Math.min(1,(i-5)/8,Math.max(0,(47-i)/14)))
    for(let j=0;j<rows;j++)for(let k=0;k<len*4;k++){
      const t=(k+random())/Math.ceil(len*4),d=.14+.29*j+.15*random()
      const size=.11+random()*.17
      const pos=new Vector3(x+(a-x)*t-(b-z)*d/len,.025+size*.21+(rows-j)*.056,z+(b-z)*t+(a-x)*d/len)
      matrices.push(...Matrix.Compose(new Vector3(size*1.3,size*.84,size),Quaternion.RotationYawPitchRoll(random()*6,random(),random()),pos).asArray())
      const tone=.33+random()*.66
      colors.push(tone,tone*.95,tone*.88,1)
    }
  }
  rock.thinInstanceSetBuffer('matrix',new Float32Array(matrices),16)
  rock.thinInstanceSetBuffer('color',new Float32Array(colors),4)
  rock.receiveShadows=true
}

