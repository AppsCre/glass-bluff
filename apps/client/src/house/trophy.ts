import * as T from 'three'

// A private, last-catch miniature on the entrance doors. The pixels and label
// are copied once so reusing a departed guest's seat cannot change this work.
export class Trophy {
 private canvas=document.createElement('canvas')
 private texture=new T.CanvasTexture(this.canvas)
 private plaque=new T.Mesh(new T.PlaneGeometry(1.22,1.5),new T.MeshBasicMaterial({map:this.texture,transparent:true,depthWrite:false}))
 private serial=0
 constructor(scene:T.Scene){
  this.canvas.width=384;this.canvas.height=472;this.texture.colorSpace=T.SRGBColorSpace
  this.plaque.position.set(-1.24,2.21,20.22);this.plaque.rotation.y=Math.PI
  this.plaque.layers.mask=13;this.plaque.visible=false;scene.add(this.plaque)
 }
 clear(){this.serial++;this.plaque.visible=false}
 async hang(image:HTMLImageElement,label:string){
  const ticket=++this.serial
  await image.decode().catch(()=>{})
  if(ticket!==this.serial||!image.naturalWidth)return
  const c=this.canvas.getContext('2d')!
  c.clearRect(0,0,384,472)
  c.save();c.beginPath();c.ellipse(192,202,154,183,0,0,Math.PI*2)
  for(const [width,color] of [[35,'#301b19'],[30,'#d99b4a'],[21,'#895023'],[11,'#ffdb92']] as const){
   c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  c.clip();c.drawImage(image,38,19,308,366);c.restore()
  c.fillStyle='#301917';c.fillRect(6,406,372,60)
  c.strokeStyle='#e3ac64';c.lineWidth=4;c.strokeRect(6,406,372,60)
  c.textAlign='center';c.fillStyle='#ffe8bd';c.font='bold 32px serif';c.fillText(label,192,446,350)
  this.texture.needsUpdate=true;this.plaque.visible=true
 }
}
