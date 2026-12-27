import {it,expect,vi} from 'vitest'
import type {AudioManager} from './audio'
import {score} from './score'

it('funde el menú, respeta los silencios y alterna las piezas al explorar',async()=>{
  vi.useFakeTimers()
  const signal=new AbortController()
  try{
    const track={level:vi.fn(),stop:vi.fn(),ended:false}
    const play=vi.fn(async(_bus:string,_url:string)=>track)
    const audio={running:true,get time(){return Date.now()/1000},level:()=>({volume:1}),play,release:vi.fn()}
    const mode=score(audio as unknown as AudioManager,signal.signal)
    mode('home')
    await vi.advanceTimersByTimeAsync(600)
    expect(play).toHaveBeenCalledTimes(1)
    mode('play')
    expect(track.stop).toHaveBeenCalledWith(1.9)
    await vi.advanceTimersByTimeAsync(5000)
    expect(play).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(13000)
    expect(play).toHaveBeenCalledTimes(2)
    track.ended=true
    mode('pause')
    await vi.advanceTimersByTimeAsync(120000)
    mode('play')
    await vi.advanceTimersByTimeAsync(35000)
    expect(play).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(72000)
    expect(play.mock.calls[2]?.[1]).not.toBe(play.mock.calls[1]?.[1])
    expect(play).toHaveBeenCalledTimes(3)
  }finally{signal.abort();vi.useRealTimers()}
})
