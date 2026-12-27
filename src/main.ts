import recordings from '../runtime/audio/creditos.txt?url&no-inline'
import credits from '../runtime/atribucion-relieve.txt?url&no-inline'
import './style.css'
import { start } from './engine'

document.querySelector<HTMLAnchorElement>('#landCredits')!.href=credits
document.querySelector<HTMLAnchorElement>('#audioCredits')!.href=recordings
const stop = start(document.querySelector('canvas')!)
window.addEventListener('pagehide', event => { if (!event.persisted) stop() }, { once: false })
if (import.meta.hot) import.meta.hot.dispose(stop)
