import {expect,test} from 'vitest'
import {character} from '../src/player/characters'

test('selección del rig y del detalle sin alterar el controlador',()=>{
  for(const id of ['hombre','mujer']){
    const query='?personaje='+id
    const full=character(query,false)
    const mobile=character(query,true)
    expect(full.url).not.toBe(mobile.url)
    expect(full.feet).toEqual(mobile.feet)
    expect(character(query+'&calidad=bajo',false).url).toBe(mobile.url)
  }
  expect(character('',false).url).not.toBe(character('?personaje=mujer',false).url)
  expect(character('?personaje=original',true).feet).toEqual(['Foot_L','Foot_R'])
})
