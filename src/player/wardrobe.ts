import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import { character } from './characters'
import { mobile } from './touch'

type Person='hombre'|'mujer'|'original'
export type Look={person:Person,outfit:number,hair:number}
const key='ranco.character.v1'
type Tone=[string,string,number,number,number]
const palettes:Record<'hair'|'outfit',Tone[]>={
  outfit:[['Original','#416ca2',1,1,1],['Bosque','#397468',.58,1,.32],['Vino','#984961',3,.42,.22],['Grafito','#424853',.48,.35,.22],['Laguna','#448eaa',.54,1.48,.92]],
  hair:[['Original','#79543d',1,1,1],['Negro','#231f20',.19,.2,.24],['Cobre','#ab5431',1.85,.68,.42],['Miel','#c79359',2.1,1.77,1.14],['Ceniza','#817772',.82,1.03,1.36]]
}
export function savedLook():Look{
  let stored:Partial<Look>={}
  try{stored=JSON.parse(localStorage.getItem(key)??'{}')??{}}catch{}
  const id=new URLSearchParams(location.search).get('personaje')??stored.person
  const valid=(v:unknown)=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<5?v:0
  return {person:id==='mujer'||id==='original'?id:'hombre',outfit:valid(stored.outfit),hair:valid(stored.hair)}
}
export function profileFor(look:Look){
  const params=new URLSearchParams(location.search)
  params.set('personaje',look.person)
  return character(params.toString(),mobile())
}
export function tint(assets:AssetContainer,look:Look){
  for(const m of assets.materials){
    if(!(m instanceof PBRMaterial))continue
    const part=m.name.endsWith('_casualsuit01')?'outfit':
      ['short02','ponytail01'].includes(m.name)?'hair':null
    if(!part)continue
    const [,,r,g,b]=palettes[part][look[part]]!
    m.albedoColor.set(r,g,b)
  }
}

export function wardrobe(signal:AbortSignal,initial:Look,apply:(look:Look)=>Promise<void>){
  const el=(id:string)=>document.getElementById(id)!
  const dialog=el('wardrobe') as HTMLDialogElement
  const canvas=el('portrait') as HTMLCanvasElement
  const save=el('savePlayer') as HTMLButtonElement
  const status=el('previewStatus')
  const buttons=dialog.querySelectorAll<HTMLButtonElement>('[data-person]')
  let selected=initial,draft={...initial},version=0,busy=false
  let engine:Engine|undefined,scene:Scene|undefined,root:TransformNode|undefined
  let preview:AssetContainer|undefined,observer:ResizeObserver|undefined
  function refresh(){
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(draft.person===b.dataset.person)))
    for(const part of ['outfit','hair'] as const){
      const group=el(part)
      group.querySelector('em')!.textContent=palettes[part][draft[part]]![0]
      group.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===draft[part])))
    }
    if(preview)tint(preview,draft)
  }
  for(const part of ['outfit','hair'] as const){
    const group=el(part)
    group.innerHTML='<span>'+group.getAttribute('aria-label')+'<em></em></span>'
    palettes[part].forEach(([name,color],i)=>{
      const b=document.createElement('button')
      b.className='swatch'
      b.style.setProperty('--tone',color)
      b.setAttribute('aria-label',name)
      b.title=name
      b.onclick=()=>{draft[part]=i;refresh()}
      group.append(b)
    })
  }
  async function load(){
    const token=++version
    save.disabled=true
    status.textContent='Cargando…'
    preview?.dispose()
    preview=undefined
    refresh()
    try{
      const assets=await LoadAssetContainerAsync(profileFor(draft).url,scene!,{pluginExtension:'.glb'})
      if(token!==version){assets.dispose();return}
      preview=assets
      assets.addAllToScene()
      assets.meshes[0]!.parent=root!
      assets.animationGroups.forEach(g=>g.stop())
      assets.animationGroups.find(g=>g.name==='Idle')!.start(true)
      refresh()
      status.textContent=''
      save.disabled=false
    }catch{
      if(token===version)status.textContent='Error de carga. Vuelve a elegir.'
    }
  }
  function close(){
    version++
    observer?.disconnect()
    engine?.dispose()
    engine=scene=root=preview=undefined
  }
  function open(){
    draft={...selected}
    if(draft.person==='original')draft.person='hombre'
    dialog.showModal()
    dialog.scrollTop=0
    try{
      engine=new Engine(canvas,true,{alpha:true,useHighPrecisionMatrix:true})
      const stage=scene=new Scene(engine)
      stage.clearColor=new Color4(0,0,0,0)
      root=new TransformNode('Retrato',stage)
      root.rotation.y=.22
      const cam=new FreeCamera('Vista previa',new Vector3(0,.92,5),stage)
      cam.setTarget(new Vector3(0,.92,0))
      cam.mode=1
      const resize=()=>{
        if(!engine)return
        engine.resize()
        const ratio=canvas.clientWidth/Math.max(1,canvas.clientHeight)
        const extent=Math.max(1.12,.55/ratio)
        cam.orthoTop=extent;cam.orthoBottom=-extent
        cam.orthoRight=extent*ratio;cam.orthoLeft=-extent*ratio
      }
      observer=new ResizeObserver(resize)
      observer.observe(canvas)
      resize()
      new HemisphericLight('Cielo',new Vector3(.1,.8,1),stage).intensity=1.2
      new DirectionalLight('Sol',new Vector3(-.6,-.7,-.7),stage).intensity=1.5
      engine.runRenderLoop(()=>stage.render())
      void load()
    }catch{save.disabled=true;status.textContent='Vista previa no disponible'}
  }
  let pointer=-1,last=0
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return
    canvas.setPointerCapture(e.pointerId)
    pointer=e.pointerId;last=e.clientX
  }
  canvas.onpointermove=e=>{
    if(pointer!==e.pointerId||!root)return
    root.rotation.y+=(e.clientX-last)*5/canvas.clientWidth
    last=e.clientX
  }
  canvas.onlostpointercapture=e=>{if(e.pointerId===pointer)pointer=-1}
  canvas.onkeydown=e=>{
    if(root&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault()
      root.rotation.y+=e.key==='ArrowLeft'?-.3:.3
    }
  }
  buttons.forEach(b=>b.onclick=()=>{
    draft.person=b.dataset.person as Person
    void load()
  })
  save.onclick=async()=>{
    if(busy)return
    busy=true
    dialog.inert=true
    status.textContent='Aplicando…'
    try{
      await apply(draft)
      selected={...draft}
      try{localStorage.setItem(key,JSON.stringify(selected))}catch{}
      const url=new URL(location.href)
      if(url.searchParams.has('personaje')){
        url.searchParams.delete('personaje')
        history.replaceState(history.state,'',url)
      }
      dialog.close()
    }catch{status.textContent='No se pudo aplicar. Reintenta.'}
    finally{busy=false;dialog.inert=false}
  }
  el('discardPlayer').onclick=()=>dialog.close()
  dialog.oncancel=e=>{if(busy)e.preventDefault()}
  dialog.onclose=close
  signal.addEventListener('abort',close,{once:true})
  for(const id of ['customize','editPlayer']){
    const b=el(id) as HTMLButtonElement
    b.disabled=false
    b.onclick=open
  }
}
