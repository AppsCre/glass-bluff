# Invoke with the existing, packed Pear.blend open.
import bpy as b, sys, os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from parts import *
from math import *
guest,mode=sys.argv[-2:]
assert guest in ['Plum','Cobalt','Amber'] and mode in ['form','finish']
sc=b.context.scene;os.chdir(D)
out=Path(D).parent/'evidence/collection'
name=guest.lower()
assert len(b.data.armatures)==1 and arm.animation_data.action
saved=arm.animation_data.action
base={m.name:m for m in b.data.materials}
br=base['Galloon']
white=base['Batiste']
def surface(n,col,cloth=False):
 return paint(n,col,.72 if cloth else .24,0,0 if cloth else .37,.21 if cloth else 0,
              maps=mode=='finish' and os.path.exists('maps/'+n+'.png'))
def cobalt():
 skin=surface('Cornflower','f8eddd')
 ink=surface('Smalt','183977')
 rim=surface('Indigo','203875',True)
 body=surface('Serge','2c4c85',True)
 cloth=surface('Willow','294d82',True)
 trim=surface('Picot','f2dfbe',True)
 use('Faces','Pear')
 lathe(skin,[(426,1),(430,52),(435,68),(444,81),(463,98),(484,107),(506,110),(529,107),(551,99),(569,86),(586,65),(594,50),(598,44)],80)
 use('Heads','Pear')
 lathe(ink,[(594,44),(598,51),(602,50),(605,41)],48)
 lathe(surface('Cloud','f8eddd'),[(601,52),(605,51),(612,42),(618,27),(621,12),(627,10),(631,18),(637,22),(646,22),(654,16),(658,6),(659,.2)],48)
 ring(br,(0,0,601),51,51,1.1,44)
 ring(ink,(0,0,626),12,12,2.2)
 ring(ink,(0,0,643),22,22,2.5)
 use('Collars','Chest')
 def fan(u,v):
  a=tau*u;c=cos(12*a)
  lobes=sqrt(.51+.49*c)
  r=51+v*(52+20*lobes)
  return (r*sin(a),-r*.94*cos(a),439-47*v-8*v*lobes+5*v*cos(2*a)-8*v*cos(a))
 patch(trim,168,9,fan,True,uv=lambda u,v:(u*3,1-v))
 sweep(rim,lambda u:fan(u,1),3,192)
 sweep(white,lambda u:fan(u,.92),1.55,192)
 orb(white,(0,0,424),(61,60,16),28)
 return body,cloth,rim,trim
def amber():
 skin=surface('Sienna','bc5c34')
 body=surface('Fern','33442e',True)
 cloth=surface('Laurel','404831',True)
 trim=surface('Filigree','514f2d',True)
 rim=surface('Cypress','34402c',True)
 hand=surface('Burnished','c76b3f')
 for o in cols['Hands'].objects:o.data.materials[0]=hand
 use('Faces','Pear')
 def box(p,a,t):
  f=(abs(cos(a))**7+abs(sin(a))**7)**(-1/7)
  p.x*=f;p.y*=f
  return p
 lathe(skin,[(426,1),(428,72,66),(433,85,76),(440,90,80),(450,92,82),(465,93,83),(499,94,84),(534,95,85),(564,96,86),(580,95,85),(587,93,83),(593,88,78),(596,75,67),(597,1)],96,box)
 use('Collars','Chest')
 def stand(u,v):
  a=(.04+.27*v)+u*(tau-.08-.54*v)
  return ((51+23*v)*sin(a),-(60+28*v)*cos(a),366+60*v+8*v*cos(4*a))
 patch(white,40,6,stand,False,False)
 sweep(br,lambda u:stand(u,1),1.35,44)
 for s in [-1,1]:
  def point(u,v):
   return (s*(3+u*64+v*14),-85+u*33-v*11,368+u*25+v*(59-30*u))
  patch(white,5,5,point,s<0,False)
  sweep(white,lambda u:point(u,1),3.3,8);sweep(white,lambda v:point(0,v),2.4,6)
  use('Coats','Chest')
  def shoulder(u,v):
   a=.5+u*(pi-.5);r=61+v*(59+12*cos(4*a))
   return (s*r*sin(a),-r*.79*cos(a),395-24*v+10*sin(a)-10*v*cos(4*a))
  patch(trim,40,8,shoulder,s>0,False)
  sweep(br,lambda t:shoulder(t,1),2.4,38)
  use('Collars','Chest')
 return body,cloth,rim,trim
def tailor(body,cloth,rim,trim):
 angular=guest=='Amber'
 for s,k in [(-1,'R'),(1,'L')]:
  use('Coats','Chest')
  def cut(u,v):
   angle=(.34+.43*(1-v)**2) if angular else .32+.15*(1-v)**4
   a=angle+u*(pi-angle-.019)
   w=86+69*(1-v)**1.38+21*v**6
   h=83+36*(1-v)**1.5
   z=159+238*v+(9*cos(2*a)+5*cos(a))*(1-v)**2
   if angular:
    z+=22*(1-v)**2*(cos(a)-.85*cos(4*a))-10
    w-=9*v
   pleat=1+.045*sin(8*a)*sin(pi*u)*(1-v)
   return (s*w*sin(a)*pleat,-h*cos(a)*pleat,z)
  patch(cloth,42,17,cut,s<0,False)
  for fn in [lambda t:cut(0,t),lambda t:cut(t,0),lambda t:cut(1,t)]:sweep(br,fn,1.85,36)
  def waist(u,v):
   a=.58*u+.31*(1-v)**4
   return (s*87*sin(a),-(73+16*(1-v)**2)*cos(a)-6,214+179*v+31*u*(1-v)**2)
  patch(rim,10,12,waist,s<0,False)
  sweep(br,lambda t:waist(t,0),1.7,14);sweep(br,lambda t:waist(0,t),1.5,15)
  for v in (.48,.64,.8):
   p=V(cut(.037,v));p.y-=4
   orb(rim,p,(9,5,9));ring(br,p+V((0,-2,0)),8,8,1.2,16,True)
  for z in (291,332):
   tube(br,[(0,-85,z+7*s),(s*13,-85,z+7*s),(s*13,-85,z-7*s),(0,-85,z-7*s)],2.3)
   orb(br,(s*5,-86,z),(5,2,1.5))
  use('Coats','Arm'+k);x=84*s
  lathe(body,[(z,w,w,x,0) for z,w in [(261,26),(283,35),(317,38),(345,41),(369,38),(383,28),(390,4)]],28)
  use('Coats','Elbow'+k)
  lathe(trim,[(z,w,w,x,0) for z,w in [(220,22),(222,40),(230,42),(260,39),(268,36)]],32)
  lathe(body,[(z,w,w,x,0) for z,w in [(264,36),(288,36),(299,30)]],24)
  for z,w in [(224,41),(263,39)]:ring(br,(x,0,z),w,w,2)
  lathe(white,[(z,w,w,x,0) for z,w in [(212,21),(216,26),(228,23)]],28)
def slotMeshes():
 made=[]
 for (col,n,m),(verts,faces,loops) in chunks.items():
  mesh=b.data.meshes.new(guest+'_'+n+'_'+m.name);mesh.from_pydata(verts,[],faces);mesh.update()
  mesh.uv_layers.new().data.foreach_set('uv',[t for pair in loops for t in pair])
  mesh.materials.append(m);mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
  o=obj(mesh.name,mesh,col);o.parent=arm;o.parent_type='BONE';o.parent_bone=n
  o.matrix_parent_inverse=(arm.data.bones[n].matrix_local@Matrix.Translation((0,.06,0))).inverted()
  o['joint']=n;o['slot']={'Heads':'head','Faces':'head','Collars':'collar','Coats':'coat'}[col]
  if m.name in ['Picot','Willow','Laurel','Filigree']:
   mod=o.modifiers.new('Turned seam','SOLIDIFY');mod.thickness=.0025;mod.offset=-1
  made.append(o)
 return made
if guest!='Plum':
 for col in ('Faces','Heads','Collars','Coats'):
  for o in list(cols[col].objects):
   if o.name!='Chest_Velvet':b.data.objects.remove(o,do_unlink=True)
 materials=cobalt() if guest=='Cobalt' else amber()
 b.data.objects['Chest_Velvet'].data.materials[0]=materials[0]
 tailor(*materials)
 made=slotMeshes()
if mode=='finish':
 from relief import fit
 for o in arm.children:fit(o)
def export():
 cam=sc.camera;aim=V((.06,0,.88));cam.location=(-1.35,-4.8,.7);cam.rotation_euler=(aim-cam.location).to_track_quat('-Z','Y').to_euler()
 cam.data.ortho_scale=1.96;sc.render.resolution_x=960;sc.render.resolution_y=1200;sc.cycles.samples=24
 sc.render.filepath='//'+guest+'-render.png'
 sc.frame_set(85);b.context.view_layer.update()
 b.context.preferences.filepaths.save_version=0
 b.ops.file.pack_all()
 b.ops.wm.save_as_mainfile(filepath=D+'/'+guest+'.blend')
 b.ops.object.select_all(action='DESELECT')
 dest=Path(D).parent/'apps/client/src/cast'/('Pear.glb' if guest=='Plum' else guest+'.glb')
 if guest=='Plum':
  for o in [arm]+list(arm.children):o.select_set(True)
  sc.frame_set(54)
  b.ops.export_scene.gltf(filepath=str(dest),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_animation_mode='ACTIVE_ACTIONS',export_frame_range=True,export_force_sampling=True,export_optimize_animation_size=True,export_image_format='AUTO')
 else:
  for o in made:
   n=o.parent_bone
   o.parent=None;o.matrix_world=Matrix.Translation(-B[n]*S)
   o.select_set(True)
  b.ops.export_scene.gltf(filepath=str(dest),export_format='GLB',use_selection=True,export_extras=True,export_apply=True,export_animations=False,export_yup=True)
 import subprocess
 subprocess.run(['python3',D+'/pack.py',str(dest)],cwd=Path(D).parent,check=True)
 b.ops.wm.read_factory_settings(use_empty=True)
 b.ops.import_scene.gltf(filepath=str(dest))
 if guest=="Plum":
  assert len(b.data.armatures)==1 and len(b.data.actions) and len(b.data.images)>=10
  return
 assert len(b.data.armatures)==0 and len(b.data.meshes)==len(made)
 print('VERIFY SLOTS',len(made),len(b.data.images))
def plates():
 if mode=='form':sc.view_layers[0].material_override=paint('Porcelain study','c2c2c2',.72)
 arm.animation_data.action=None
 for p in P:p.matrix_basis=Matrix.Identity(4)
 pose(0,False)
 sc.render.resolution_x=400;sc.render.resolution_y=580;sc.cycles.samples=5
 for i,a in enumerate([0,-.73,pi]):
  sight(a,.04,.872,1.93)
  sc.render.filepath=str(out/(name+'-'+mode+str(i)+'.png'))
  b.ops.render.render(write_still=True)

 arm.animation_data.action=saved
 for o in cols['Props'].objects:o.hide_render=o.hide_viewport=False
plates()
if mode=='finish':export()
