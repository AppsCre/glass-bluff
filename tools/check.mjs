import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {look,recipe} from '../packages/manor/recipe.ts'
for(const invalid of [null,'../iris.v1','iris.v0',{},'https://invalid.example/foo','__proto__'])assert.equal(look(invalid),'plum.v1')
assert(Object.isFrozen(recipe('iris.v1')))
const poses=JSON.parse(readFileSync('evidence/kinematics.json')),range=values=>Math.max(...values)-Math.min(...values)
const maxDelta=(samples,key)=>Math.max(...[0,1,2].map(i=>range(samples.map(a=>a[key][i]))))
const measures={
 samples:poses.length,
 gripFixedThroughContact:maxDelta(poses.slice(0,33),'grip'),
 localGripAfterLift:maxDelta(poses.slice(32),'attachment'),
 glassDistanceVariation:range(poses.map(a=>a.distance)),
 tableIntersections:poses.reduce((n,a)=>n+a.penetration,0)
}
console.log(measures)
assert.equal(poses.length,156)
assert.equal(measures.tableIntersections,0)
for(const v of [measures.gripFixedThroughContact,measures.localGripAfterLift,measures.glassDistanceVariation])assert(v<1e-5)
