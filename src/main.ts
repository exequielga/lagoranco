import './style.css'
import { start } from './engine'

const stop = start(document.querySelector('canvas')!)
window.addEventListener('pagehide', event => { if (!event.persisted) stop() }, { once: false })
if (import.meta.hot) import.meta.hot.dispose(stop)
