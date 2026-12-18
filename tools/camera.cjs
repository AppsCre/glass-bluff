// Run the actual Three.js builders in isolation without the network server.
const {buildSync}=require('esbuild')
const {chromium}=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {text}=buildSync({entryPoints:['tools/camera.ts'],bundle:true,write:false,platform:'browser',loader:{'.glb':'dataurl','.webp':'dataurl'}}).outputFiles[0]
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await b.newPage()
  const report=await p.evaluate(code=>(0,eval)(code+';window.survey'),text)
  fs.writeFileSync('evidence/camera.json',JSON.stringify(report,null,2))
  console.log(report.tested, report.comparisons, report.issues.length,report.issues.slice(0,8))
  assert.equal(report.tested,3840)
  assert(report.comparisons>100)
  assert.deepEqual(report.issues,[])
 }finally{await b.close()}
})()
