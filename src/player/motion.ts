import type {Model} from '../vehicleManager'

const top:Record<Model,number>={sedan:23,suv:21,hatch:20,pickup:19,bike:8,moto:24,sport:14,tour:9,fish:7,heli:28}
export const clamp=(n:number,a=-1,b=1)=>Math.max(a,Math.min(b,n))
export const ease=(a:number,b:number,rate:number,dt:number)=>a+(b-a)*(1-Math.exp(-rate*dt))
export const smooth=(x:number)=>{const u=clamp(x,0,1);return u*u*(3-2*u)}

export class Motion {
  speed=0
  steer=0
  yaw=0
  roll=0
  pitch=0
  lift=0
  climb=0
  rotor=0
  spin=0
  travel=0
  spring=0
  springVelocity=0
  private remainder=0
  constructor(readonly id:Model,heading:number){this.yaw=heading}
  step(dt:number,gas:number,turn:number,brake:boolean,vertical:number,move:(distance:number,yaw:number,lift:number)=>boolean){
    const air=this.id==='heli',boat=['sport','fish','tour'].includes(this.id)
    const cycle=this.id==='bike'||this.id==='moto'
    const h=1/90
    this.remainder+=Math.min(.25,dt)
    while(this.remainder+1e-10>=h){
      this.remainder-=h
      this.steer=ease(this.steer,clamp(turn),boat?3:air?4:8,h)
      if(air){
        this.rotor=ease(this.rotor,vertical>0||this.lift>0?1:0,1.8,h)
        this.spin=(this.spin+this.rotor*h*29)%(2*Math.PI)
        const ascent=this.rotor>.74?clamp(vertical)*4:0
        this.climb=ease(this.climb,ascent<0?Math.max(ascent,-.6-this.lift):ascent,4,h)
      }
      const old=this.speed
      const input=brake||air&&this.lift<.25?0:clamp(gas)
      const slowing=old*input<0
      const accel=air?6:boat?3.1:this.id==='bike'?2.6:5.4
      const limit=top[this.id]*(input<0?.34:1)
      const drag=boat?.35:air?.42:.16
      const rate=brake?12:slowing?8:input?accel:drag*Math.abs(old)+.5
      this.speed+=clamp(input*limit-old,-rate*h,rate*h)
      const distance=(old+this.speed)*.5*h
      const yawRate=air?(this.lift>.25?1.05:0):clamp(this.speed/(boat?5:cycle?2.2:3.9))*(boat?.78:cycle?1.55:1.12)
      const yaw=this.yaw+this.steer*yawRate*h
      const lift=clamp(this.lift+this.climb*h,0,75)
      if(move(distance,yaw,lift)){
        this.travel+=distance
        this.yaw=yaw
        this.lift=lift
      }else{
        this.speed=0
        this.climb=0
      }
      this.roll=ease(this.roll,this.steer*clamp(Math.abs(this.speed)/6)*(cycle?.46:air?.22:boat?.11:-.045),5,h)
      this.pitch=ease(this.pitch,air?-.18*this.speed/top.heli:clamp((this.speed-old)/h/7)*.047,6,h)
    }
  }
  suspend(target:number,dt:number){
    const error=this.spring-target,v=this.springVelocity+13*error,k=Math.exp(-13*dt)
    this.spring=target+(error+v*dt)*k
    this.springVelocity=(this.springVelocity-13*v*dt)*k
    return this.spring
  }
}
