import type { Sector } from './data'
export type Point = [number, number]

export function surface({dem, water, manifest}: Pick<Sector, 'dem'|'water'|'manifest'>) {
  const coast = water.riberas.lago.coordinates as Point[]
  const [west,south,east,north] = manifest.visual.xz as [number,number,number,number]
  const [rows,cols] = dem.shape as Point
  const p = dem.positions
  if (dem.missingCells.length || p.length !== rows*cols*3 ||
      coast.some((q,i) => i && q[1] <= coast[i-1]![1])) throw Error('Recorte incompatible')
  // Para esta ribera, cada paralelo corta la orilla una sola vez.
  const shore = (z: number) => {
    for (let i=1;i<coast.length;i++) {
      const [x0,z0] = coast[i-1]!, [x1,z1] = coast[i]!
      if (z <= z1) return z < z0 ? west : x0+(x1-x0)*(z-z0)/(z1-z0)
    }
    return east
  }
  const inside = (x:number,z:number) => x>=west && z<=north && x<shore(z)
  const samples = []
  for (let i=0;i<p.length;i+=3) {
    const x=p[i]!, z=p[i+2]!
    if (!inside(x,z)) continue
    const near = coast.slice(1).some(([u,v],j) => {
      const [a,b]=coast[j]!, dx=u-a, dz=v-b
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
      return Math.hypot(x-a-t*dx,z-b-t*dz)<30
    })
    if (!near) samples.push(p[i+1]!)
  }
  if (!samples.length) throw Error('Sin muestras interiores')
  samples.sort((a,b)=>a-b)
  const level = (samples[Math.floor(samples.length/2)]!+samples[Math.floor((samples.length-1)/2)]!)/2
  const positions=p.map((v,i)=>i%3===1?v-level:v)
  const grid = (x:number,z:number):Point => [(x-p[0]!)/30,(p[2]!-z)/30]
  // Interpolación baricéntrica sobre las dos caras originales de cada celda.
  function height(x:number,z:number) {
    const [u,v]=grid(x,z)
    const col=Math.max(0,Math.min(cols-2,Math.floor(u)))
    const row=Math.max(0,Math.min(rows-2,Math.floor(v)))
    const f=Math.max(0,Math.min(1,u-col)), g=Math.max(0,Math.min(1,v-row))
    const h=(i:number)=>positions[3*(row*cols+col+i)+1]!
    return f+g<=1 ? h(0)*(1-f-g)+h(1)*f+h(cols)*g :
      h(cols+1)*(f+g-1)+h(cols)*(1-f)+h(1)*(1-g)
  }
  function promenade(x:number,z:number){
    const original=height(x,z)
    // Cota común de los tableros en el corredor de la baranda P05.
    const along=(x-502.8175)*.85005+(z-304.3189)*.5267
    const inset=(x-502.8175)*.5267-(z-304.3189)*.85005
    const weight=Math.max(0,Math.min(1,(along+9)/8,(112-along)/6,(17-inset)/9,(inset+15)/7))
    return original+(3.02-original)*weight
  }
  // Cortar líneas en las aristas y diagonales del DSM sin cambiar sus muestras.
  function split(line:Point[]) {
    if(!line.length)return [] as Point[]
    const points:Point[]=[]
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1]!,[a,b]=line[i]!
      const [u,v]=grid(x,z),[s,t]=grid(a,b)
      const cuts=new Set([0])
      for(const [l,r] of [[u,s],[v,t],[u+v,s+t]] as Point[]){
        for(let k=Math.floor(Math.min(l,r))+1;k<Math.max(l,r);k++) cuts.add((k-l)/(r-l))
      }
      for(const f of [...cuts].sort((a,b)=>a-b)) points.push([x+f*(a-x),z+f*(b-z)])
    }
    points.push(line.at(-1)!)
    return points
  }
  return {coast,west,south,east,north,inside,height,promenade,level,positions,split,samples}
}
export type Surface = ReturnType<typeof surface>
