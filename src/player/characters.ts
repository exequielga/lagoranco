import original from '../../runtime/player/casual-man.glb?url&no-inline'
import male from '../../runtime/player/male.glb?url&no-inline'
import maleLite from '../../runtime/player/male-lite.glb?url&no-inline'
import female from '../../runtime/player/female.glb?url&no-inline'
import femaleLite from '../../runtime/player/female-lite.glb?url&no-inline'

const humanoid={
  feet:['mixamorig:LeftFoot','mixamorig:RightFoot'],
  heel:-.065, toe:.17
}
const characters={
  hombre:{...humanoid,full:male,lite:maleLite,sole:.089},
  mujer:{...humanoid,full:female,lite:femaleLite,sole:.08},
  original:{full:original,lite:original,feet:['Foot_L','Foot_R'],sole:.064,heel:-.065,toe:.17}
}

export function character(query:string,touch:boolean){
  const params=new URLSearchParams(query)
  const id=params.get('personaje')
  const profile=characters[id==='original'||id==='mujer'?id:'hombre']
  const lite=touch||params.get('calidad')==='bajo'
  return {...profile,url:lite?profile.lite:profile.full}
}
