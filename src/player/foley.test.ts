import {it,expect} from 'vitest'
import {Contacts,surface} from './foley'

it('clasifica las pisadas del sector',()=>{
  expect(['184516326','P07:piso','P05:verde','P05:borde','P05:playa'].map(surface))
    .toEqual(['wood','cement','grass','sand','gravel'])
})
it('detecta ambos apoyos y suprime el reinicio al detenerse',()=>{
  const c=new Contacts()
  expect([.26,.51,.84,.02].map(p=>c.step(.15,.4,p))).toEqual([false,true,false,true])
  expect(c.step(.25,0,0)).toBe(false)
})
it('mantiene la cadencia sin esqueleto visible',()=>{
  function count(fps:number,speed:number){
    const c=new Contacts()
    return Array.from({length:fps*4},()=>c.step(1/fps,speed/fps)).filter(Boolean).length
  }
  expect(Math.abs(count(30,3.5)-count(60,3.5))).toBeLessThanOrEqual(1)
  expect(count(30,7)).toBeGreaterThan(count(30,1.8))
})
