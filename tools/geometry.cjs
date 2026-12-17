// Run the actual Three.js builders in isolation without the network server.
const {buildSync}=require('esbuild')
const {chromium}=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {text}=buildSync({entryPoints:['tools/survey.ts'],bundle:true,write:false,platform:'browser',loader:{'.webp':'dataurl'}}).outputFiles[0]
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await b.newPage()
  const report=await p.evaluate(code=>(0,eval)(code+';window.survey'),text)
  fs.writeFileSync('evidence/geometry.json',JSON.stringify(report,null,2))
  console.log({...report,planes:report.planes.slice(0,5),outside:report.outside.slice(0,8)})
  assert(report.meshes>100&&report.probes>=130&&report.vertices>100000)
  assert.deepEqual(report.missing,[])
  assert.equal(report.bad,0)
  assert(report.rectangles>50000)
  assert.deepEqual(report.planes,[])
  assert.deepEqual(report.outside,[])
 }finally{await b.close()}
})()
