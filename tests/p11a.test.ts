import {test,expect,vi,afterEach} from 'vitest'
import type {Scene} from '@babylonjs/core/scene'
import {AudioManager} from '../src/audio'

afterEach(()=>vi.unstubAllGlobals())

function setup(){
  const storage=new Map<string,string>()
  vi.stubGlobal('localStorage',{getItem:(k:string)=>storage.get(k),setItem:(k:string,v:string)=>storage.set(k,v)})
  const node=()=>({connect:vi.fn(),disconnect:vi.fn()})
  const source=()=>({...node(),start:vi.fn(),stop:vi.fn()})
  const gain=()=>({...node(),gain:{value:1,setTargetAtTime:vi.fn(),cancelScheduledValues:vi.fn(),
    setValueAtTime:vi.fn(),linearRampToValueAtTime:vi.fn()}})
  const pan={...node(),setPosition:vi.fn()}
  const ctx={currentTime:0,state:'suspended',destination:{},createBufferSource:vi.fn(source),
    createDynamicsCompressor:()=>({...node(),threshold:{},knee:{},ratio:{},attack:{},release:{}}),createGain:vi.fn(gain),createPanner:()=>pan,decodeAudioData:vi.fn(async()=>({duration:10})),
    resume:vi.fn(),suspend:vi.fn(),close:vi.fn(async()=>{})}
  vi.stubGlobal('AudioContext',class{constructor(){return ctx}})
  const fetch=vi.fn(async()=>({ok:true,arrayBuffer:vi.fn()}))
  vi.stubGlobal('fetch',fetch)
  const audio=new AudioManager({} as Scene)
  return {audio,ctx,fetch,pan}
}
test('mezclador perezoso y persistente, cinco buses en el maestro',async()=>{
  const {audio,ctx,fetch}=setup()
  audio.set('SFX',.42,true)
  expect(ctx.createGain).not.toHaveBeenCalled()
  await audio.activate()
  expect(fetch).not.toHaveBeenCalled()
  const gains=ctx.createGain.mock.results.map(r=>r.value)
  expect(gains).toHaveLength(6)
  for(const bus of gains.slice(1))expect(bus.connect).toHaveBeenCalledWith(gains[0])
  expect(gains[3].gain.value).toBe(0)
  expect(new AudioManager({} as Scene).level('SFX')).toEqual({volume:.42,muted:true})
})
test('precarga deduplicada, atenuación y pausa sin interrumpir UI',async()=>{
  const {audio,ctx,fetch,pan}=setup()
  await audio.activate()
  await audio.preload(['a','a'])
  audio.pause(false)
  const voice=await audio.play('SFX','a',{position:{x:1,y:2,z:3}})
  expect(pan.setPosition).toHaveBeenCalledWith(1,2,-3)
  expect(pan).toMatchObject({distanceModel:'inverse',refDistance:1})
  await audio.play('UI','a')
  expect(fetch).toHaveBeenCalledTimes(1)
  ctx.currentTime=3
  audio.pause(true)
  const sources=ctx.createBufferSource.mock.results
  expect(sources[0]!.value.stop).toHaveBeenCalled()
  expect(sources[1]!.value.stop).not.toHaveBeenCalled()
  ctx.currentTime=6
  audio.pause(false)
  expect(sources[2]!.value.start).toHaveBeenCalledWith(6,3)
  voice.stop()
  audio.dispose()
  expect(ctx.close).toHaveBeenCalled()
})
test('crossfade con rampas sincronizadas y recuperación de foco',async()=>{
  const {audio,ctx}=setup()
  await audio.activate()
  audio.pause(false)
  await audio.crossfade('Music','a')
  ctx.currentTime=4
  await audio.crossfade('Music','b',2)
  const gains=ctx.createGain.mock.results
  expect(gains[6]!.value.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0,6)
  expect(gains[7]!.value.gain.linearRampToValueAtTime).toHaveBeenCalledWith(1,6)
  expect(ctx.createBufferSource.mock.results[0]!.value.stop).toHaveBeenCalledWith(6)
  await audio.focus(false)
  await audio.focus(true)
  expect(ctx.suspend).toHaveBeenCalled()
  expect(ctx.resume).toHaveBeenCalledTimes(2)
})

test('restaura el balance guardado y atenúa la música durante el canto',async()=>{
  const {audio,ctx}=setup()
  audio.set('Player',0,true)
  audio.reset()
  expect(new AudioManager({} as Scene).level('Player')).toEqual({volume:.72,muted:false})
  await audio.activate()
  audio.pause(false)
  const music=ctx.createGain.mock.results[1]!.value.gain.setTargetAtTime
  const bird=await audio.play('Ambience','ave')
  expect(music).toHaveBeenLastCalledWith(.8*.52,0,.22)
  bird.stop()
  expect(music).toHaveBeenLastCalledWith(.8,0,1.15)
  audio.dispose()
})

test('cambiar de pestaña suspende el contexto y conserva la pausa al volver',async()=>{
  const {watchFocus}=await import('../src/audioMenu')
  const {audio,ctx}=setup()
  const page=Object.assign(new EventTarget(),{hidden:false,hasFocus:()=>true})
  vi.stubGlobal('document',page)
  vi.stubGlobal('window',new EventTarget())
  vi.stubGlobal('navigator',{})
  const controller=new AbortController()
  await audio.activate()
  audio.pause(false)
  await audio.play('Player','paso',{duration:.5})
  watchFocus(audio,controller.signal,()=>{})
  page.hidden=true
  page.dispatchEvent(new Event('visibilitychange'))
  audio.pause(true)
  page.hidden=false
  page.dispatchEvent(new Event('visibilitychange'))
  expect(ctx.suspend).toHaveBeenCalledOnce()
  expect(ctx.resume).toHaveBeenCalledTimes(2)
  audio.pause(false)
  expect(ctx.createBufferSource).toHaveBeenCalledTimes(1)
  controller.abort()
  audio.dispose()
})
