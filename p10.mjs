import {createServer} from 'vite'
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
const server=await createServer({server:{host:'127.0.0.1',port:4289,strictPort:true}})
await server.listen()
const dir=fs.mkdtempSync(process.env.TEMP+'/p08h-')
const edge=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+dir,'--no-first-run','--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader','about:blank'],{windowsHide:true,stdio:'ignore'})
try{
for(let i=0;i<80&&!fs.existsSync(dir+'/DevToolsActivePort');i++)await wait(150)
const port=parseInt(fs.readFileSync(dir+'/DevToolsActivePort','utf8'))
const pages=await (await fetch('http://127.0.0.1:'+port+'/json')).json()
const ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl)
await new Promise(r=>ws.onopen=r)
let id=0
const send=(method,params={})=>new Promise(r=>{ws.onmessage=e=>{let m=JSON.parse(e.data);if(m.id===id)r(m.result);if(m.params?.type==='error')console.log(JSON.stringify(m).slice(0,170))};ws.send(JSON.stringify({id:++id,method,params}))})
await send('Runtime.enable')
await send('Emulation.setDeviceMetricsOverride',{width:1223,height:695,deviceScaleFactor:1,mobile:false})

await send('Page.navigate',{url:'http://127.0.0.1:4289/'})
const run=async expression=>(await send('Runtime.evaluate',{expression,userGesture:true,returnByValue:true})).result?.value
const click=async sel=>{await run("document.querySelector('"+sel+"').click()");await wait(650)}
const report=async()=>console.log(await run("[document.body.dataset.screen,document.getElementById('location').innerText,document.getElementById('perspective').value,!!document.pointerLockElement]"))
const key=(code,down=true)=>send('Input.dispatchKeyEvent',{type:down?'keyDown':'keyUp',code,key:code.slice(-1)})
const shot=async name=>fs.writeFileSync('docs/p10-'+name+'.png',Buffer.from((await send('Page.captureScreenshot')).data,'base64'))
await wait(9000)
await report()
await shot('inicio')
await click('#options')
console.log(await run("document.querySelector('#preferences').offsetWidth"))
await click('#back')
await click('#resume')
await report()
await key('KeyW');await wait(1700);await report()
await key('ShiftLeft');await wait(1300);await report()
await shot('recorrido');await key('KeyW',false);await key('ShiftLeft',false)
await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:620,y:280})
await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:430,y:299,buttons:1})
await key('KeyD');await wait(1100);await key('KeyD',false)
await report()
await key('KeyC');await wait(500);await report();await key('KeyC',false)
await key('Escape');await wait(900);await report()
await click('#resume');await report()
await key('Escape');await wait(800)
await click('#home');await report()
await click('#options');await click('#preferences button[data-view]');await report()
ws.send(JSON.stringify({id:++id,method:'Browser.close'}))
await wait(400)
}finally{edge.kill();await server.close()}
