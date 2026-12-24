import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Viewport } from '@babylonjs/core/Maths/math.viewport'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { Sector } from './data'
import type { Point,Surface } from './surface'
import { pierViews } from './input'

export function status(message:string) {
  document.querySelector('output')!.textContent=message
}

export function diagnostics(scene:Scene,data:Sector,s:Surface,activate:(mode:string)=>void,signal:AbortSignal) {
  const svg=document.querySelector('svg#map')!
  const [w,b,e,n]=data.manifest.jugable.xz as [number,number,number,number]
  const paths = [...data.roads.vias,...data.roads.lineas]
  const lines:Record<string,Point[][]>={
    limite:[[[w,b],[e,b],[e,n],[w,n],[w,b]]],
    vias:data.roads.vias.filter(f=>f.tipo!=='pier').map(f=>f.geom.coordinates as Point[]),
    huellas:data.buildings.flatMap(f=>f.geom.type==='Polygon'?
      f.geom.coordinates as Point[][]:(f.geom.coordinates as Point[][][]).flat()),
    muelles:paths.filter(f=>f.tipo==='pier').map(f=>f.geom.coordinates as Point[]),
    osm:[s.coast],dga:[data.water.riberas.dga.coordinates as Point[]]
  }
  const layers=Object.entries(lines).map(([id,segments])=>{
    const path=document.createElementNS('http://www.w3.org/2000/svg','path')
    const input=document.querySelector<HTMLInputElement>('#'+id)!
    path.setAttribute('stroke',getComputedStyle(input).accentColor)
    path.setAttribute('class',id)
    svg.append(path)
    const points=segments.map(line=>s.split(line).map(([x,z])=>
      new Vector3(x,id==='osm'||id==='dga'||s.inside(x,z)?0:s.height(x,z),z)))
    return {input,path,points}
  })
  const grid=document.querySelector<HTMLInputElement>('#malla')!
  function showGrid() {
    const dsm=scene.getMeshByName('DSM')!
    dsm.material!.wireframe=true
    dsm.isVisible=grid.checked
    for(const m of scene.meshes) if(m.name.startsWith('P05:')) m.isVisible=!grid.checked
  }
  grid.onchange=showGrid
  const buttons=document.querySelectorAll<HTMLButtonElement>('[data-view]')
  const viewpoint=document.querySelector<HTMLSelectElement>('#pierView')!
  viewpoint.addEventListener('change',()=>select(viewpoint.value),{signal})
  function select(mode:string) {
    viewpoint.value=pierViews[mode]?mode:''
    grid.checked=false
    showGrid()
    buttons.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.view===mode)))
    for(const layer of layers) layer.input.checked=mode==='comparar'?
      ['osm','dga'].includes(layer.input.id):mode==='aerea'&&layer.input.id==='limite'
    document.querySelector('#hint')!.textContent=pierViews[mode]||['libre','costanera','acceso'].includes(mode)?
      'WASD · Mover    /    Q E · Altura    /    Arrastra para mirar':'Arrastra para orbitar    /    Rueda para acercar'
    document.querySelector<HTMLElement>('#delta')!.hidden=mode!=='comparar'
    if(mode==='explorar') document.querySelector('#hint')!.textContent=
      'WASD · Shift correr · C cámara · Rueda zoom · R volver · Esc pausa'
    activate(mode)
  }
  buttons.forEach(btn=>btn.addEventListener('click',()=>select(btn.dataset.view!),{signal}))
  document.getElementById('resume')!.addEventListener('click',()=>select('explorar'),{signal})
  document.getElementById('home')!.addEventListener('click',()=>select('inicio'),{signal})
  const view=new URLSearchParams(location.search).get('vista')
  if (matchMedia('(max-width:620px)').matches) document.querySelector('details')!.open=false
  const preset=view && Object.hasOwn(pierViews,view)
  if(preset)document.querySelector('details')!.open=false
  select(view && (preset||Array.from(buttons).some(b=>b.dataset.view===view))&&view!=='explorar'?view:'inicio')
  const identity=Matrix.Identity()
  const viewport=new Viewport(0,0,1,1)
  let last=''
  scene.onAfterRenderObservable.add(()=>{
    const matrix=scene.getTransformMatrix()
    viewport.width=svg.clientWidth
    viewport.height=svg.clientHeight
    const key=[...matrix.m,viewport.width,viewport.height,...layers.map(l=>l.input.checked)].join()
    if(key===last)return
    last=key
    for(const {input,path,points} of layers){
      if(!input.checked){path.removeAttribute('d');continue}
      let d=''
      for(const segment of points){
        let cmd='M'
        for(const point of segment){
          const p=Vector3.Project(point,identity,matrix,viewport)
          if(p.z<0||p.z>1||!Number.isFinite(p.x+p.y)){cmd='M';continue}
          d+=cmd+p.x.toFixed(1)+' '+p.y.toFixed(1)
          cmd='L'
        }
      }
      path.setAttribute('d',d)
    }
  })
  status('Agua ≈ '+s.level.toFixed(1).replace('.',',')+' m · Provisional')
  signal.addEventListener('abort',()=>{svg.replaceChildren();grid.onchange=null})
}
