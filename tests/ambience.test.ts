import {expect,it,vi} from 'vitest'
import type {Scene} from '@babylonjs/core/scene'
import type {AudioManager} from '../src/audio'
import {nearest,soundscape} from '../src/soundscape'

it('proyecta el agua sobre el tramo y el follaje sobre ejemplares individuales',()=>{
  const path=[{x:0,y:0,z:0},{x:8,y:0,z:0}]
  const ear={x:3,y:2,z:4}
  expect(nearest(ear,path)).toEqual({distance:4,point:{x:3,y:0,z:0}})
  expect(nearest(ear,path,true).distance).toBe(5)
  expect(nearest({...ear,x:10},path).point.x).toBe(8)
})

it('solo activa el ambiente cercano y libera voces al alejarse',async()=>{
  const ear={x:724,y:2,z:444}
  const voice={stop:vi.fn(),level:vi.fn(),move:vi.fn()}
  const audio={active:false,time:0,play:vi.fn(async()=>voice)}
  const step=soundscape({activeCamera:{globalPosition:ear}} as Scene,
    audio as unknown as AudioManager,new AbortController().signal)
  step()
  expect(audio.play).not.toHaveBeenCalled()
  audio.active=true
  step()
  await Promise.resolve()
  expect(audio.play).toHaveBeenCalledWith('Ambience',expect.stringContaining('oleaje'),
    expect.objectContaining({loop:true,level:0}))
  const count=audio.play.mock.calls.length
  audio.time=.5
  step()
  expect(voice.level).toHaveBeenCalled()
  expect(audio.play).toHaveBeenCalledTimes(count)
  ear.z=240
  audio.time=1
  step()
  expect(voice.stop).toHaveBeenCalledTimes(count)
})
