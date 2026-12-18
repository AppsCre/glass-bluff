// Only stable local keys are sent. Legacy plum finishes stay valid in old saves.
export const catalogue=['plum.v1','cobalt.v1','amber.v1'] as const
// Append only. The v5 wire format transmits this index.
export const supported=[...catalogue,'iris.v1','wine.v1'] as const
export type Look=typeof supported[number]
export const labels:Record<Look,string>={'plum.v1':'Plum','cobalt.v1':'Cobalt','amber.v1':'Amber','iris.v1':'Plum · Iris','wine.v1':'Plum · Claret'}
export function look(value:unknown):Look {
 return supported.find(key=>key===value)??catalogue[0]
}
export function houseLook(id:number){return catalogue[(id-1)%catalogue.length]}
export function recipe(value:unknown){
 const palette=look(value)
 const [head,face,collar,coat]=palette==='cobalt.v1'
  ?['jar.v1','cornflower.v1','scallop.v1','willow.v1']
  :palette==='amber.v1'?['cushion.v1','sienna.v1','stand.v1','laurel.v1']
  :['pear.v1','briar.v1','ruff.v1','brocade.v1']
 return Object.freeze({head,face,collar,coat,palette,accessory:'none.v1'})
}
