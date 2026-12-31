import type {Scene} from '@babylonjs/core/scene'
import {SpotLight} from '@babylonjs/core/Lights/spotLight'
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import {CreateSphere} from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import {solar,climate} from './cycle'
import {graphics} from './quality'
import type {Vehicle,Model} from './vehicleManager'

// Metros en el marco del modelo: avance, altura y desplazamiento lateral.
const sockets:Record<Model,[number,number,number]>={
  sedan:[2,.78,.52],suv:[2.26,.85,.58],hatch:[1.76,.59,.5],
  pickup:[2.307,.81,.55],moto:[.48,.93,0],bike:[.45,.953,0],
  heli:[1.6,.94,0],sport:[1.588,.48,1.25],fish:[.911,.256,.84],tour:[2.081,1.53,1.36]
}
const colors={
  headlamp:[4,3.85,3.45],tail:[1,.012,.003],reverse:[3,3,3],
  amber:[5,1.1,.01],green:[.01,3,.32],red:[3,.01,.004]
} as const
type Tint=keyof typeof colors
type Circuit=Tint|'left'|'right'|'flash'|'beacon'

function rig(scene:Scene,v:Vehicle){
  const {id,mode}=v.spec
  const [x,y,z]=sockets[id]
  const water=mode==='water'
  const lamps:{c:Circuit,m:PBRMaterial,alpha?:number,mesh?:ReturnType<typeof CreateSphere>}[]=[]
  function lens(c:Circuit,a:number,h:number,b:number,width=.085,height=.065){
    const name=id+':'+c
    const mesh=CreateSphere(name,{segments:4,diameterX:Math.min(width,.095),diameterY:height,diameterZ:width},scene)
    mesh.parent=v.root
    mesh.position.set(-a,h,b)
    mesh.isPickable=false
    mesh.metadata={navigation:water}
    const m=new PBRMaterial(name,scene)
    m.disableLighting=true
    m.albedoColor.set(0,0,0)
    mesh.material=m
    lamps.push({c,m,mesh})
  }
  if(water){
    lens('red',x,y,-z)
    lens('green',x,y,z)
    if(id==='sport')lens('headlamp',-2.81,.71,.81)
    else if(id==='fish')lens('headlamp',-1.6,.15,.74)
    else lens('headlamp',-3.8,.93,0)
  }else if(id==='heli'){
    lens('beacon',-4.813,2.077,0,.08,.075)
    for(const side of [-1,1])lens('flash',.71,.707,side*.595,.074,.055)
  }else if(id==='bike'||id==='moto'){
    lens('headlamp',x,y,0,id==='bike'?.065:.14,.09)
    if(id==='bike')lens('tail',-.48,1.04,0,.06)
    else{
      lens('tail',-.91,.85,0,.14)
      lens('reverse',-.912,.803,0,.07,.035)
      for(const side of [-1,1]){
        const c=side<0?'left':'right'
        lens(c,.454,.883,side*.083,.055,.05)
        lens(c,-.893,.83,side*.09,.055,.05)
      }
    }
  }else if(id==='pickup'){
    for(const side of [-1,1]){
      const c=side<0?'left':'right'
      lens('headlamp',x,y,side*z,.21,.11)
      lens(c,x,y,side*.697,.075,.095)
      lens('tail',-2.365,.89,side*.70,.112,.125)
      lens('reverse',-2.365,.78,side*.70,.11,.056)
      lens(c,-2.365,.699,side*.70,.11,.075)
    }
  }
  const fixed=lamps.length
  let last=-1
  let asset:Vehicle['current']=null
  const heli:Partial<Record<string,Circuit>>={greenlight:'green',redlight:'red',verrelampe:'beacon',lamps:'headlamp'}
  return (on:boolean,brake:boolean,reverse:boolean,turn:number,time:number)=>{
    if(asset!==v.current){
      last=-1
      asset=v.current
      lamps.length=fixed
      for(const m of asset?.materials??[]){
        if(!(m instanceof PBRMaterial))continue
        const match=/\.light\.(headlamp|tail|reverse|turn\.(?:front|rear))\.(left|right)$/.exec(m.name)
        const c=id==='heli'?heli[m.name]:match&&(match[1]!.startsWith('turn')?match[2]:match[1])
        if(c)lamps.push({c:c as Circuit,m,alpha:m.alpha})
      }
    }
    const beacon=id==='heli'&&v.occupied&&time%1.2<.16
    const flash=id==='heli'&&v.occupied&&time%1.2>.5&&time%1.2<.59
    const mask=+on|+brake<<1|+reverse<<2|+beacon<<3|+flash<<4|(turn+1)<<5
    if(mask===last)return
    last=mask
    for(const {c,m,mesh,alpha} of lamps){
      let power=+on
      let tint:Tint
      switch(c){
        case 'left':case 'right':
          power=+(turn===2||turn===(c==='left'?-1:1))
          tint='amber';break
        case 'beacon':power=+beacon;tint='red';break
        case 'flash':power=+flash;tint='reverse';break
        case 'reverse':power=+reverse;tint=c;break
        case 'tail':if(brake)power=5;tint=c;break
        default:tint=c
      }
      if(mesh&&mesh.isEnabled()!==!!power){
        mesh.setEnabled(!!power)
        if(water)scene.metadata.navigationDirty=true
      }
      // Mantener la transparencia original en reposo y hacer visible el emisor detrás del cristal.
      if(alpha!==undefined&&alpha<1)m.alpha=power?Math.max(alpha,.87):alpha
      const [r,g,b]=colors[tint]
      m.emissiveColor.set(r*power,g*power,b*power)
    }
  }
}

export function vehicleLights(scene:Scene,vehicles:Vehicle[],hud:HTMLElement,signal:AbortSignal){
  let active:Vehicle|undefined,brake=false,reverse=false,turn=0,time=0
  const modes=['Auto','Sí','No']
  const panel=document.createElement('div')
  panel.className='lamps'
  hud.append(panel)
  const states=vehicles.map(v=>({v,mode:0,apply:null as ReturnType<typeof rig>|null}))
  let selected:typeof states[number]|undefined
  function key(code:string){
    if(!selected)return false
    if(code==='KeyL')selected.mode=(selected.mode+1)%3
    else{
      const value=code==='KeyZ'?-1:code==='KeyX'?1:code==='KeyV'?2:0
      if(!value||panel.dataset.turns!=='true')return false
      turn=turn===value?0:value
      time=0
    }
    sync()
    return true
  }
  const buttons=['L · Luces','Z · ←','X · →','V · ⚠'].map((label,i)=>{
    const button=document.createElement('button')
    button.type='button'
    button.textContent=label
    button.title=['Luces automáticas, encendidas o apagadas','Intermitente izquierdo','Intermitente derecho','Emergencia'][i]!
    button.onclick=()=>key('Key'+label[0])
    panel.append(button)
    return button
  })
  function sync(){
    buttons[0]!.textContent='L · '+modes[selected?.mode??0]
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i?turn===[0,-1,1,2][i]:selected?.mode===1)))
  }
  // Un único proyector compartido. Los ópticos distantes solo emiten.
  const spot=new SpotLight('P13:haz',Vector3.Zero(),Vector3.Down(),1,2,scene)
  spot.renderPriority=-1
  spot.setEnabled(false)
  let owner:Vehicle|undefined
  const observer=scene.onBeforeRenderObservable.add(()=>{
    time+=Math.min(.1,scene.getEngine().getDeltaTime()/1000)
    const eye=scene.activeCamera?.globalPosition
    if(!eye)return
    const auto=solar.y<.11||climate.y>.35||climate.z>.35
    const reach=32+graphics.level*18
    let target:Vehicle|undefined
    let best=reach*reach
    for(const state of states){
      const {v,mode}=state
      const d=Vector3.DistanceSquared(eye,v.root.position)
      const driving=v===active
      const visible=!!v.current&&(driving||d<reach*reach*4)
      if(!visible&&!state.apply)continue
      const on=visible&&(mode===1||mode===0&&auto)
      state.apply??=rig(scene,v)
      state.apply(on,driving&&brake,driving&&reverse,driving&&time%.76<.38?turn:0,time)
      if(on&&d<best&&(driving||v.spec.mode==='water'&&!active)){
        target=v
        best=d
      }
    }
    if(target!==owner){
      owner=target
      spot.setEnabled(!!target)
      spot.parent=target?.root??null
      if(!target)return
      const {id,mode}=target.spec
      const [x,y]=sockets[id]
      const cabin=mode==='water',landing=id==='heli'
      spot.position.set(cabin?0:-x-.09,cabin?y+.72:y,0)
      spot.direction.set(cabin?0:-1,cabin?-1:landing?-.85:-.16,0).normalize()
      spot.angle=cabin?2.45:landing?.85:1.28
      spot.diffuse.set(1,cabin?.71:.96,cabin?.43:.88)
      spot.intensity=cabin?4:landing?1400:id==='bike'?85:480
    }
    spot.range=owner?.spec.mode==='water'?4:16+graphics.level*6
  })
  signal.addEventListener('abort',()=>{
    scene.onBeforeRenderObservable.remove(observer)
    spot.dispose()
  })
  return {key,clear(){active=selected=undefined;turn=0;reverse=brake=false},
    update(v:Vehicle,b:boolean,r:boolean){
      if(active!==v){
        active=v
        selected=states.find(s=>s.v===v)
        panel.dataset.turns=String(v.spec.mode==='land'&&v.spec.id!=='bike')
        sync()
      }
      brake=b
      reverse=r
    }}
}
