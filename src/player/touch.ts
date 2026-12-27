export function axes(x:number,y:number){
  const r=Math.hypot(x,y)
  const gain=r<=.14?0:Math.pow((Math.min(1,r)-.14)/.86,1.35)/r
  return {right:x*gain,forward:-y*gain}
}

export function mobile(){
  return typeof matchMedia==='function' && matchMedia('(pointer: coarse)').matches
}

export function touchControls(canvas:HTMLCanvasElement,signal:AbortSignal,
  look:(x:number,y:number)=>void,pause:()=>void,toggle:()=>void,clear:()=>void){
  const el=(id:string)=>document.getElementById(id)!
  const pad=el('pad'),stick=el('stick'),knob=stick.firstElementChild as HTMLElement
  const sprint=el('sprint'),tip=el('tip')
  const input=(id:string)=>el(id) as HTMLInputElement
  const state={active:false,right:0,forward:0,running:false}
  let joy:number|undefined,cam:number|undefined,fast:number|undefined
  let cx=0,cy=0,radius=1,lx=0,ly=0,timer=0,seen=false
  const playing=()=>document.body.dataset.screen==='play'
  function reset(){
    joy=cam=fast=undefined
    state.right=state.forward=0
    state.running=false
    sprint.setAttribute('aria-pressed','false')
    knob.style.transform=''
    tip.hidden=true
    clearTimeout(timer)
  }
  function mode(active:boolean){
    if(active===state.active)return
    reset()
    clear()
    state.active=active
    document.body.toggleAttribute('data-touch',active)
    if(active){
      el('touchPrefs').hidden=false
      if(document.pointerLockElement===canvas)document.exitPointerLock()
    }
  }
  el('touchPrefs').hidden=!navigator.maxTouchPoints&&!matchMedia('(any-pointer: coarse)').matches
  mode(mobile())
  for(const id of ['size','side','lift','gain','lefty','autoRun']){
    const field=input(id),key='ranco.touch.'+id
    const check=field.type==='checkbox'
    try{
      const saved=localStorage.getItem(key)
      if(saved!==null){
        if(check)field.checked=saved==='true'
        else field.value=saved
      }
    }catch{}
    const apply=()=>{
      pad.toggleAttribute('data-left',input('lefty').checked)
      pad.style.setProperty('--'+id,id==='size'?String(+field.value/100):field.value+'%')
    }
    apply()
    field.addEventListener('input',()=>{
      apply()
      try{localStorage.setItem(key,check?String(field.checked):field.value)}catch{}
    },{signal})
  }
  function hint(){
    if(!state.active||seen)return
    try{if(localStorage.getItem('ranco.touch.help'))return}catch{}
    seen=true
    tip.textContent='Mueve el círculo para caminar. Arrastra a la '+(input('lefty').checked?'izquierda':'derecha')+' para mirar. Mantén » para correr.'
    tip.hidden=false
    timer=window.setTimeout(()=>{
      tip.hidden=true
      try{localStorage.setItem('ranco.touch.help','1')}catch{}
    },6500)
  }
  function move(e:PointerEvent){
    const {pointerId:id,clientX:x,clientY:y}=e
    if(id===joy){
      const u=(x-cx)/radius,v=(y-cy)/radius,d=Math.hypot(u,v)
      Object.assign(state,axes(u,v))
      const k=radius/Math.max(1,d)
      knob.style.transform='translate('+u*k+'px,'+v*k+'px)'
      state.running=fast!==undefined||(input('autoRun').checked&&d>=.92)
      sprint.setAttribute('aria-pressed',String(state.running))
    }else if(id===cam){
      const k=+input('gain').value*400/Math.min(innerWidth,innerHeight)
      look((x-lx)*k,(y-ly)*k)
      lx=x;ly=y
    }
  }
  document.addEventListener('pointerdown',e=>{
    mode(e.pointerType!=='mouse')
    if(!playing()||!state.active)return
    hint()
    const target=e.target as HTMLElement
    if(target===stick&&joy===undefined){
      joy=e.pointerId
      const box=stick.getBoundingClientRect()
      cx=box.left+box.width/2;cy=box.top+box.height/2;radius=box.width*.29
    }else if(target===sprint&&fast===undefined){
      fast=e.pointerId
      state.running=true
      sprint.setAttribute('aria-pressed','true')
    }else if(target===canvas&&cam===undefined&&((e.clientX>=innerWidth/2)!==input('lefty').checked)){
      cam=e.pointerId;lx=e.clientX;ly=e.clientY
    }else return
    e.preventDefault()
    target.setPointerCapture(e.pointerId)
    move(e)
  },{signal,capture:true})
  document.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse'&&(e.movementX||e.movementY))mode(false)
    else move(e)
  },{signal})
  document.addEventListener('keydown',()=>mode(false),{signal,capture:true})
  function end(e:PointerEvent){
    if(e.pointerId===cam)cam=undefined
    if(e.pointerId===joy){
      joy=undefined
      state.right=state.forward=0
      knob.style.transform=''
    }
    if(e.pointerId===fast)fast=undefined
    state.running=fast!==undefined||(input('autoRun').checked&&Math.hypot(state.right,state.forward)>=.876)
    sprint.setAttribute('aria-pressed',String(state.running))
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'] as const)
    document.addEventListener(name,end,{signal})
  el('stopGame').addEventListener('click',pause,{signal})
  el('switchCam').addEventListener('click',toggle,{signal})
  window.addEventListener('resize',()=>{if(state.active){reset();clear()}},{signal})
  document.addEventListener('contextmenu',e=>{if(playing()&&state.active)e.preventDefault()},{signal})
  return {state,reset,hint}
}
