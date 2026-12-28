import './sectorAssets'
import {parkDetails} from './park'
import {railway} from './railway'
import {mobile} from './player/touch'
import {installAudio} from './audioMenu'
import {surfaceDetail} from './coast'
import {atmosphereSettings} from './environment'
import {region} from './region'
import {sculpture} from './sculpture'
import {installFair} from './fair'
import {installPatio} from './patio'
import {furniture} from './furniture'
import {vegetation} from './vegetation'
import { Engine } from '@babylonjs/core/Engines/engine'
import { createWorld } from './world'
import { controls } from './input'
import { loadSector } from './data'
import { diagnostics, status } from './ui'
import { landscape } from './landscape'
import { surface } from './surface'
import { pedestrian } from './player/input'
import {installSecondary} from './secondary'
import { installPier } from './pier'

export function start(canvas: HTMLCanvasElement) {
  const request = new AbortController()
  let engine: Engine | undefined
  let resize: ResizeObserver | undefined

  function dispose() {
    if (request.signal.aborted) return
    request.abort()
    resize?.disconnect()
    engine?.stopRenderLoop()
    engine?.dispose()
  }
  function fail(error: unknown) {
    if (request.signal.aborted) return
    dispose()
    document.body.dataset.screen='home'
    const retry=document.querySelector<HTMLButtonElement>('#resume')!
    retry.disabled=false
    retry.onclick=()=>location.reload()
    retry.textContent='Error de carga · Reintentar'
    status(error instanceof Error ? error.message : 'Error de inicialización')
  }

  async function init() {
    const sector = await loadSector('muelle-costanera', request.signal)
    if (request.signal.aborted) return
    const renderer = engine = new Engine(canvas, true, {}, !mobile())
    const fit=()=>{
      if(mobile()){
        const pixels=canvas.clientWidth*canvas.clientHeight
        const budget=[650000,1050000,1600000][atmosphereSettings(location.search).tier]!
        renderer.setHardwareScalingLevel(Math.max(1/devicePixelRatio,Math.sqrt(pixels/budget)))
      }
      renderer.resize()
    }
    fit()
    const world = createWorld(renderer)
    world.select(sector)
    installAudio(world.scene,request.signal)
    world.scene.clearColor.set(0,0,0,0)
    const model = surface(sector)
    landscape(world.scene,sector,model)
    await region(world.scene,model,request.signal)
    if(request.signal.aborted)return
    await installPier(world.scene,request.signal)
    if(request.signal.aborted)return
    await vegetation(world.scene,model,request.signal)
    if(request.signal.aborted)return
    await furniture(world.scene,model,request.signal)
    if(request.signal.aborted)return
    await installPatio(world.scene,request.signal)
    if(request.signal.aborted)return
    await installSecondary(world.scene,request.signal)
    if(request.signal.aborted)return
    await installFair(world.scene,model,request.signal)
    if(request.signal.aborted)return
    await sculpture(world.scene,model,request.signal)
    if(request.signal.aborted)return
    parkDetails(world.scene,model)
    railway(world.scene,model,sector.buildings,atmosphereSettings(location.search).tier)
    surfaceDetail(world.scene,atmosphereSettings(location.search).tier)
    const inspect=controls(world.camera,canvas,sector,model)
    const walk=pedestrian(world.scene,canvas,sector.manifest.jugable.xz,request.signal)
    diagnostics(world.scene,sector,model,mode=>{
      walk(mode)
      if(mode!=='explorar') inspect(mode)
    },request.signal)
    resize = new ResizeObserver(fit)
    resize.observe(canvas)
    const wardrobe=document.querySelector<HTMLDialogElement>('#wardrobe')!
    renderer.runRenderLoop(() => {
      if(wardrobe.open)return
      try {
        world.scene.render()
      } catch (error) { fail(error) }
    })
  }
  void init().catch(fail)
  return dispose
}
