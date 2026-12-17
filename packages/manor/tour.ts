import {center} from './plan.ts'
// Explore alone only. Stops are floor positions, never scripted cameras.
const stops=[
 [.66,1.62,.276,.052],[-1.22,2.56,.144,.012],[1,1.67,-.715,.1],
 [-1.64,2.51,.437,.044],[0,6.18,0,.096],[0,3.08,0,.18],
 [-.51,2.46,-1.21,.1],[0,1.73,0,.151],[.03,2.34,-.083,.095],
 [2.32,-.086,.563,.086],[0,2.13,0,.044],[.94,.32,-.88,.09],
 [-1.38,-1.58,-1.94,.12],[0,-5.96,Math.PI,-.142],[2.28,.236,.534,.09],
 [2.194,.118,.628,.098],[-1.35,2.84,.316,-.064],[4.209,.194,3.083,.182]
]
export function visit(id:number){
 const [x,z,yaw,pitch]=stops[id],o=center(id)
 return {x:x+o.x,y:o.y,z:z+o.z,yaw,pitch}
}
