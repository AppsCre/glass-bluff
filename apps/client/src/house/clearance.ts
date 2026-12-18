import * as T from 'three'

// Camera-only narrow phase. Furniture proxies enforce gameplay on the server.
// Test the lens against actual trim, arches, soffits and suspended objects too.
// Keep consecutive indexed faces together in short runs to reuse vertex data.
type Run={mesh:T.Mesh,from:number,end:number,bounds:T.Box3,seen:number}
const cell=(v:number)=>Math.floor(v/2)
const hash=(x:number,y:number,z:number)=>x+64*z+4096*y
const point=new T.Vector3(),projected=new T.Vector3(),normal=new T.Vector3()
const tri=new T.Triangle(),ray=new T.Ray(),endPoint=new T.Vector3(),probe=new T.Box3()
function read(dst:T.Vector3,mesh:T.Mesh,i:number){
 const g=mesh.geometry
 return dst.fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i):i).applyMatrix4(mesh.matrixWorld)
}
// Advance the camera sphere to the supporting plane of the closest feature.
// At corners the supporting plane rotates, so repeat until separated or touching.
function stop(limit:number,r:number){
 let s=0
 for(let j=0;j<9;j++){
  ray.at(s,point)
  tri.closestPointToPoint(point,projected)
  normal.subVectors(point,projected)
  const d=normal.length()
  if(d<r+.0005)return s
  const speed=-normal.dot(ray.direction)/d
  if(!(speed>1e-6))return limit
  s+=(d-r)/speed
  if(s>=limit)return limit
 }
 return s
}
export class CameraClearance {
 private grid=new Map<number,Run[]>()
 private pass=0
 constructor(scene:T.Scene){
  scene.updateMatrixWorld(true)
  scene.traverse(obj=>{
   if(!(obj instanceof T.Mesh)||obj instanceof T.InstancedMesh||obj.userData.mobile)return
   const g=obj.geometry,count=g.index?.count??g.attributes.position.count
   for(let from=0;from<count;from+=72){
    const end=Math.min(from+72,count),bounds=new T.Box3()
    for(let j=from;j<end;j++)bounds.expandByPoint(read(point,obj,j))
    const run={mesh:obj,from,end,bounds,seen:0}
    const {min,max}=bounds
    for(let x=cell(min.x);x<=cell(max.x);x++)
     for(let z=cell(min.z);z<=cell(max.z);z++)
      for(let y=cell(min.y);y<=cell(max.y);y++){
       const key=hash(x,y,z)
       let list=this.grid.get(key)
       if(!list){list=[];this.grid.set(key,list)}
       list.push(run)
      }
   }
  })
 }
 limit(start:T.Vector3,dest:T.Vector3,limit:number,r:number){
  if(limit<.001)return limit
  const stamp=++this.pass
  ray.origin.copy(start)
  ray.direction.subVectors(dest,start).normalize()
  ray.at(limit,endPoint)
  const {x,y,z}=endPoint
  for(let i=cell(Math.min(start.x,x)-r);i<=cell(Math.max(start.x,x)+r);i++)
   for(let j=cell(Math.min(start.y,y)-r);j<=cell(Math.max(start.y,y)+r);j++)
    for(let k=cell(Math.min(start.z,z)-r);k<=cell(Math.max(start.z,z)+r);k++){
     const list=this.grid.get(hash(i,j,k))
     if(!list)continue
     for(const run of list){
      if(run.seen===stamp)continue
      run.seen=stamp
      probe.copy(run.bounds).expandByScalar(r)
      if(!probe.containsPoint(start)&&(!ray.intersectBox(probe,point)||point.distanceToSquared(start)>=limit*limit))continue
      for(let a=run.from;a<run.end;a+=3){
       read(tri.a,run.mesh,a);read(tri.b,run.mesh,a+1);read(tri.c,run.mesh,a+2)
       probe.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c).expandByScalar(r)
       if(!probe.containsPoint(start)&&(!ray.intersectBox(probe,point)||point.distanceToSquared(start)>=limit*limit))continue
       limit=stop(limit,r)
       if(!limit)return 0
      }
     }
    }
  return limit
 }
}
