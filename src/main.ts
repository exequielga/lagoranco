import r44Source from '../runtime/vehicles/R44-source.tar.gz?url&no-inline'
import vehicleCredits from '../runtime/vehicles/credits.txt?url&no-inline'
import recordings from '../runtime/audio/creditos.txt?url&no-inline'
import credits from '../runtime/atribucion-relieve.txt?url&no-inline'
import './style.css'
import { start } from './engine'

document.querySelector<HTMLAnchorElement>('#landCredits')!.href=credits
document.querySelector<HTMLAnchorElement>('#audioCredits')!.href=recordings
document.querySelector<HTMLAnchorElement>('#vehicleCredits')!.href=vehicleCredits
document.querySelector<HTMLAnchorElement>('#r44Source')!.href=r44Source
const stop = start(document.querySelector('canvas')!)
window.addEventListener('pagehide', event => { if (!event.persisted) stop() }, { once: false })
if (import.meta.hot) import.meta.hot.dispose(stop)
