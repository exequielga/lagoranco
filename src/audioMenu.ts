import {score} from './score'
import {soundscape} from './soundscape'
import type {Scene} from '@babylonjs/core/scene'
import {AudioManager,channels} from './audio'

const managers=new WeakMap<Scene,AudioManager>()
export function audioFor(scene:Scene){return managers.get(scene)}

export function watchFocus(audio:AudioManager,signal:AbortSignal,recover:(action:Promise<void>)=>void){
  const focus=()=>recover(audio.focus(!document.hidden&&document.hasFocus()))
  window.addEventListener('blur',()=>recover(audio.focus(false)),{signal})
  window.addEventListener('focus',focus,{signal})
  document.addEventListener('visibilitychange',focus,{signal})
  navigator.mediaDevices?.addEventListener?.('devicechange',focus,{signal})
}

export function installAudio(scene:Scene,signal:AbortSignal){
  const audio=new AudioManager(scene)
  managers.set(scene,audio)
  const panel=document.getElementById('mixer')!
  const button=document.getElementById('soundOptions')!
  const notice=document.getElementById('audioNotice')!
  panel.replaceChildren()
  const refresh:Array<()=>void>=[]
  button.addEventListener('click',()=>{
    panel.hidden=!panel.hidden
    button.setAttribute('aria-expanded',String(!panel.hidden))
    if(!panel.hidden)panel.scrollIntoView({block:'nearest'})
  },{signal})
  for(const name of Object.keys(channels) as (keyof typeof channels)[]){
    const row=document.createElement('div')
    const label=document.createElement('label')
    const slider=document.createElement('input')
    const percent=document.createElement('span')
    const mute=document.createElement('button')
    label.append(channels[name],slider,percent)
    slider.type='range'
    slider.min='0';slider.max='100'
    slider.setAttribute('aria-label',channels[name])
    mute.setAttribute('aria-label','Silenciar '+channels[name])
    function paint(){
      const {volume,muted}=audio.level(name)
      slider.value=String(Math.round(volume*100))
      percent.textContent=slider.value+'%'
      mute.setAttribute('aria-pressed',String(muted))
      mute.setAttribute('aria-label',(muted?'Activar ':'Silenciar ')+channels[name])
      mute.title=(muted?'Activar ':'Silenciar ')+channels[name]
      mute.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-5v16l-5-5H3z"/><path d="'+
        (muted?'M16 9l6 6m-6 0 6-6':'M16 9q3 3 0 6m3-9q6 6 0 12')+'"/></svg>'
    }
    slider.oninput=()=>{audio.set(name,+slider.value/100,audio.level(name).muted);paint()}
    mute.onclick=()=>{const v=audio.level(name);audio.set(name,v.volume,!v.muted);paint()}
    refresh.push(paint)
    paint()
    row.append(label,mute)
    panel.append(row)
  }
  const reset=document.createElement('button')
  reset.type='button'
  reset.id='resetMix'
  reset.textContent='Restaurar mezcla'
  reset.onclick=()=>{audio.reset();refresh.forEach(paint=>paint())}
  panel.append(reset)
  function recover(action:Promise<void>){
    void action.then(()=>notice.hidden=true).catch(()=>{
      notice.textContent='Audio no disponible. Toca o pulsa una tecla para reintentar.'
      notice.hidden=false
    })
  }
  const unlock=(e:Event)=>{if(e.isTrusted&&!document.hidden)recover(audio.activate())}
  for(const event of ['pointerdown','pointerup','keydown','click'])
    document.addEventListener(event,unlock,{signal,capture:true})
  watchFocus(audio,signal,recover)
  const music=score(audio,signal)
  const update=()=>{
    const screen=document.body.dataset.screen
    music(screen)
    audio.pause(screen!=='play')
  }
  const observer=new MutationObserver(update)
  observer.observe(document.body,{attributes:true,attributeFilter:['data-screen']})
  update()
  const ambience=soundscape(scene,audio,signal)
  const listener=scene.onAfterRenderObservable.add(()=>{
    ambience()
    audio.listen()
  })
  signal.addEventListener('abort',()=>{
    observer.disconnect()
    listener.remove()
    managers.delete(scene)
    audio.dispose()
  },{once:true})
  return audio
}
