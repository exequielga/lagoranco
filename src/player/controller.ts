import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { settings } from './config'

type Ground = (x:number,z:number) => number | undefined

// El tablero P07 tiene prioridad sobre el DSM bajo su acceso.
// Indexar sus caras una vez permite consultar el contacto vertical sin recorrer toda la escena.
export function groundIndex(scene:Scene, bounds:number[]) {
  const surfaces=new Map<Ground,string>()
  const [west,south,east,north] = bounds as [number,number,number,number]
  const cells = new Map<number,Ground[]>()
  const cell = (v:number) => Math.floor(v/10)
  const key = (i:number,j:number) => i*10000+j
  // Envolvente de pisada sobre las soleras, con huecos en los pasos.
  const curbCells=new Map<number,Array<(x:number,z:number)=>number>>()
  const lines=scene.getMeshByName('P08H:solera')?.metadata?.curbs??[]
  for(const line of lines)for(let i=1;i<line.length;i++){
    const [x,z]=line[i-1], [u,v]=line[i]
    const dx=u-x,dz=v-z,len=dx*dx+dz*dz
    if(!len)continue
    const lift=(a:number,b:number)=>{
      const t=Math.min(1,Math.max(0,((a-x)*dx+(b-z)*dz)/len))
      return .188*Math.min(1,Math.max(0,(.32-Math.hypot(a-x-t*dx,b-z-t*dz))/.21))
    }
    for(let a=cell(Math.min(x,u)-.32);a<=cell(Math.max(x,u)+.32);a++)
      for(let b=cell(Math.min(z,v)-.32);b<=cell(Math.max(z,v)+.32);b++){
        const id=key(a,b)
        if(!curbCells.has(id))curbCells.set(id,[])
        curbCells.get(id)!.push(lift)
      }
  }
  const rails=['P07:barandas','P08E:barandas','Costa:pasamanos','Costa:tubos','Costa:ensenada'].flatMap(name=>
    scene.getMeshByName(name)?.metadata?.segments ?? [])
  const vehicles=new Map<string,(x:number,z:number)=>boolean>()
  const barriers=rails.map(([[x,z],[u,v]]:[[number,number],[number,number]])=>{
    const dx=u-x,dz=v-z
    return (a:number,b:number)=>{
      const t=Math.min(1,Math.max(0,((a-x)*dx+(b-z)*dz)/(dx*dx+dz*dz)))
      return (a-x-t*dx)**2+(b-z-t*dz)**2<.15**2
    }
  })
  for(const m of scene.meshes){
    if(m.metadata?.vehicleId)vehicles.set(m.metadata.vehicleId,m.metadata.blocks)
    else if(m.checkCollisions && m.name.startsWith('P08C:'))barriers.push(m.metadata.blocks)
    if(m.checkCollisions && m.name.startsWith('P08B:')){
      const {x,z}=m.position,r=m.metadata.radius
      barriers.push((a:number,b:number)=>(a-x)**2+(b-z)**2<r*r)
    }
  }
  // P08H recorta las marcas del pavimento. Su geometría también sostiene las ruedas.
  const asphalt=new Set(['P08H:estacionamiento','P08H:calzada','P08H:pintura','P08H:azul'])
  const road=(name:string)=>asphalt.has(name)
  const overlay=(name:string)=>road(name)||name==='FFCC Estación Pradera'||name==='P08H:acera'
  const drivable=new Set(['Parque:calzada','Parque:estacionamiento','Parque:pintura','Parque:ripio',
    'FFCC Estación Pradera','P05:suelo'])
  const meshes=scene.meshes.filter(m=>overlay(m.name)||m.metadata?.parkFloor || m.checkCollisions && (m.name.startsWith('P05:')||m.name==='P07:piso'))
  const rank=(name:string)=>road(name)?6:name.startsWith('Parque:')?(drivable.has(name)?5:4):name==='P08H:acera'?3:
    name==='P07:piso'?2:name==='FFCC Estación Pradera'?1:0
  meshes.sort((a,b)=>rank(b.name)-rank(a.name))
  for(const mesh of meshes){
    const positions=mesh.getVerticesData('position')!
    const indices=mesh.getIndices()!
    const vertex=(i:number)=>Vector3.FromArray(positions,indices[i]!*3)
    for(let i=0;i<indices.length;i+=3){
      const a=vertex(i), b=vertex(i+1), c=vertex(i+2)
      const u=b.subtract(a), v=c.subtract(a)
      const det=u.x*v.z-u.z*v.x
      if(Math.abs(det)<1e-10) continue
      const sample:Ground=(x,z)=>{
        const m=((x-a.x)*v.z-(z-a.z)*v.x)/det
        const n=((z-a.z)*u.x-(x-a.x)*u.z)/det
        if(m>=-1e-6 && n>=-1e-6 && m+n<=1.000001) return a.y+m*u.y+n*v.y
      }
      surfaces.set(sample,mesh.name)
      for(let x=cell(Math.min(a.x,b.x,c.x));x<=cell(Math.max(a.x,b.x,c.x));x++){
        for(let z=cell(Math.min(a.z,b.z,c.z));z<=cell(Math.max(a.z,b.z,c.z));z++){
          const k=key(x,z)
          if(!cells.has(k)) cells.set(k,[])
          cells.get(k)!.push(sample)
        }
      }
    }
  }
  const fair=scene.metadata?.fairFloor as ((x:number,z:number,y:number)=>number|undefined)|undefined
  const patio=scene.metadata?.patioFloor as ((x:number,z:number,y:number)=>number|undefined)|undefined
  const occupied=(x:number,z:number,ignore?:string)=>{
    for(const [id,blocks] of vehicles)if(id!==ignore&&blocks(x,z))return true
    return false
  }
  const floor=(x:number,z:number,ignore?:string)=>{
    if(occupied(x,z,ignore))return
    const driving=ignore!==undefined&&ignore!=='heli'
    const extension=x>east||z>north
    const outside=x<west||z<south
    if(outside&&!driving)return
    if(barriers.some((blocked:(a:number,b:number)=>boolean)=>blocked(x,z)))return
    for(const sample of cells.get(key(cell(x),cell(z))) ?? []){
      const name=surfaces.get(sample)!
      if((outside&&!road(name))||(extension&&!name.startsWith('Parque:')))continue
      if(!driving&&overlay(name)&&!(ignore&&road(name)))continue
      const y=sample(x,z)
      if(y!==undefined){
        if(road(name))return y
        // No atravesar una vereda para tomar el suelo DSM situado debajo.
        if(driving&&!drivable.has(name))return
        let lift=0
        for(const fn of curbCells.get(key(cell(x),cell(z)))??[])lift=Math.max(lift,fn(x,z))
        const h=patio?patio(x,z,y+lift):y+lift
        const support=h===undefined||!fair?h:fair(x,z,h)
        if(driving&&support!==y+lift)return
        return support
      }
    }
  }
  return Object.assign(floor,{occupied,materialAt(x:number,z:number,includeRoad=false){
    for(const sample of cells.get(key(cell(x),cell(z)))??[]){
      if((includeRoad||!overlay(surfaces.get(sample)!))&&sample(x,z)!==undefined)return surfaces.get(sample)
    }
  }})
}


// Integrar la velocidad media de cada intervalo evita depender de los FPS.
export class Momentum {
  private x=0
  private z=0
  stop(){this.x=this.z=0}
  step(walker:Walker,dt:number,forward:number,right:number,run:boolean){
    if(dt<=0)return
    const speed=(run?settings.run:settings.walk)/Math.max(1,Math.hypot(forward,right))
    const s=Math.sin(walker.yaw),c=Math.cos(walker.yaw)
    const x=(forward*s+right*c)*speed,z=(forward*c-right*s)*speed
    const rate=forward||right?settings.acceleration:settings.braking
    const k=1-Math.exp(-rate*dt)
    const vx=x+(this.x-x)*k/(dt*rate),vz=z+(this.z-z)*k/(dt*rate)
    this.x+=(x-this.x)*k
    this.z+=(z-this.z)*k
    if(Math.hypot(this.x,this.z)<.01)this.stop()
    walker.advance(dt,(vx*s+vz*c)/settings.run,(vx*c-vz*s)/settings.run,true)
  }
}

export class Walker {
  readonly position=Vector3.Zero()
  yaw=0
  pitch=0
  private vertical=0
  private readonly ring=Array.from({length:8},(_,i)=>[
    Math.cos(i*Math.PI/4)*settings.radius, Math.sin(i*Math.PI/4)*settings.radius
  ] as const)

  constructor(private readonly floor:Ground){this.reset()}

  support(x:number,z:number){
    const y=this.floor(x,z)
    if(y===undefined || this.ring.some(([dx,dz])=>this.floor(x+dx,z+dz)===undefined)) return
    return y
  }

  reset(){
    const {x,z,yaw}=settings.spawn
    const y=this.support(x,z)
    if(y===undefined) throw Error('Punto de aparición sin superficie P05')
    this.position.set(x,y+settings.eye,z)
    this.yaw=yaw
    this.pitch=.14
    this.vertical=0
  }

  look(dx:number,dy:number){
    this.yaw+=dx*settings.sensitivity
    this.pitch=Math.max(-1.5,Math.min(1.5,this.pitch+dy*settings.sensitivity))
  }

  advance(seconds:number,forward:number,right:number,running:boolean){
    const scale=(running?settings.run:settings.walk)/Math.max(1,Math.hypot(forward,right))
    const sx=Math.sin(this.yaw), cz=Math.cos(this.yaw)
    // Subpasos de hasta 3,9 cm. No recuperar tiempo perdido en pestañas suspendidas.
    const time=Math.min(.25,seconds)
    const count=Math.ceil(time*settings.run/.039)
    if(count<=0)return
    const dt=time/count
    const dx=(forward*sx+right*cz)*scale*dt
    const dz=(forward*cz-right*sx)*scale*dt
    const p=this.position
    for(let i=0;i<count;i++){
      const base=this.floor(p.x,p.z)!
      const move=(x:number,z:number)=>{
        const h=this.support(x,z)
        if(h===undefined || Math.abs(h-base)>settings.step) return false
        p.x=x
        p.z=z
        return true
      }
      if((dx||dz) && !move(p.x+dx,p.z+dz)){
        if(dx) move(p.x+dx,p.z)
        if(dz) move(p.x,p.z+dz)
      }
      const eye=this.floor(p.x,p.z)!+settings.eye
      this.vertical-=settings.gravity*dt
      p.y+=this.vertical*dt
      if(p.y<=eye+settings.step){
        p.y=eye
        this.vertical=0
      }
    }
  }
}
