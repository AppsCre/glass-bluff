// The network carries only a catalogue key. Unknown versions resolve locally.
export const catalogue=['plum.v1','iris.v1','wine.v1'] as const
export type Look=typeof catalogue[number]
export function look(value:unknown):Look {
 return catalogue.find(key=>key===value)??catalogue[0]
}
export function houseLook(id:number){return catalogue[(id-1)%catalogue.length]}
export function recipe(value:unknown){
 return Object.freeze({head:'pear.v1',face:'briar.v1',coat:'brocade.v1',collar:'ruff.v1',palette:look(value),accessory:'none.v1'})
}
