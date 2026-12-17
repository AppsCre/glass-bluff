"""Build the twelve-branch Bellweather chandelier and pack its two repeated meshes.
blender -b -t 2 --factory-startup --python atelier/lustre.py
"""
import bpy, math, json, base64, struct
from mathutils import Vector
from pathlib import Path
D=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
sin,cos,pi=math.sin,math.cos,math.pi
tau=2*pi
materials=[]
for k,col in [('Chased brass','c4883d'),('Gilt edge','ffd689'),('Patinated bronze','563029'),('Milk glass','fffac9'),('Aqua prism','95dfed'),('Fire','fff2bb')]:
 m=bpy.data.materials.new(k)
 m.diffuse_color=tuple((int(col[j:j+2],16)/255)**2.2 for j in [0,2,4])+(1,)
 m.metallic=.67 if len(materials)<3 else .08
 m.roughness=.21
 materials.append(m)
def mount(data,i):
 ob=bpy.data.objects.new(data.name,data)
 bpy.context.collection.objects.link(ob);data.materials.append(materials[i]);data['finish']=i
 objs.append(ob)
def spin(name,xy,profile,i,n=12):
 verts=[];faces=[]
 for k,(r,h) in enumerate(profile):
  for j in range(n):
   verts.append((xy[0]+r*cos(j*tau/n),xy[1]+r*sin(j*tau/n),h))
   if k:
    a=(k-1)*n+j;b=(k-1)*n+(j+1)%n
    faces.append([a,b,b+n,a+n])
 data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update();mount(data,i)
def sweep(name,points,r,i):
 data=bpy.data.curves.new(name,'CURVE');data.dimensions='3D';data.bevel_depth=r;data.bevel_resolution=0;data.resolution_u=3
 s=data.splines.new('BEZIER');s.bezier_points.add(len(points)-1)
 for bp,p in zip(s.bezier_points,points):
  bp.co=p;bp.handle_right_type=bp.handle_left_type='AUTO'
 mount(data,i)
def prism(x,y,z,r,h,i):
 spin('Cut drop',(x,y),[(.001,z-h),(.91*r,z-h*.53),(r,z-h*.36),(.001,z)],i,6)
def pack(objects):
 v=[];f=[];graph=bpy.context.evaluated_depsgraph_get()
 for ob in objects:
  ev=ob.evaluated_get(graph);mesh=ev.to_mesh();off=len(v)
  for vert in mesh.vertices:
   x,y,z=vert.co
   v.append(struct.pack('<hhhB',round(x*12000),round(z*12000),round(-y*12000),ob.data['finish']))
  for tri in mesh.loop_triangles:f.append(struct.pack('<HHH',*[off+j for j in tri.vertices]))
  ev.to_mesh_clear()
 print(len(v),'vertices',len(f),'triangles')
 return [base64.b64encode(b''.join(buf)).decode() for buf in [v,f]]
objs=[]
spin('Pendant stem',(0,0),[(.02,-.44),(.094,-.36),(.052,-.29),(.23,-.24),(.33,-.1),(.29,-.05),(.17,0),(.09,.15),(.16,.29),(.135,.37),(.058,.48),(.052,1.16),(.14,1.23),(.185,1.25),(.15,1.32),(.045,1.38),(.033,2.25)],0,20)
for r,z in [(.25,-.22),(.335,-.1),(.18,.31),(.16,1.22),(.34,.98),(.81,-.13),(.81,-.08)]:
 spin('Fillet',(0,0),[(r-.015,z-.02),(r+.01,z-.015),(r+.015,z+.009),(r-.015,z+.02),(r-.015,z-.02)],1,36)
prism(0,0,-.415,.11,.26,4)
core=pack(objs)
objs=[]
sweep('Swan neck',[(x,0,z) for x,z in [(.2,-.12),(.47,.05),(.65,-.105),(.86,-.23),(1.12,-.12),(1.11,.07),(.965,.1),(.98,-.006)]],.024,0)
sweep('Acanthus',[(x,0,z) for x,z in [(.22,.3),(.38,.43),(.53,.29),(.42,.16),(.37,.21),(.395,.27)]],.015,1)
sweep('Branch',[(x,0,z) for x,z in [(.14,.08),(.27,.29),(.24,.72),(.34,.98),(.13,1.28)]],.013,0)
sweep('Festoon',[(.34,0,.98),(.47,0,.51),(.68,0,.27),(1.1,0,.146)],.009,1)
for s in [-1,1]:
 sweep('Scroll',[(.8,0,-.08),(.89,s*.127,.025),(1.115,s*.119,.091),(1.124,0,.1)],.012,1)
for j in range(10):
 t=j/10
 prism(.34+t*.764,0,.968-.81*(1-(1-t)**3),.029,.07,4 if j%3 else 3)
spin('Bobeche',(1.11,0),[(.014,-.005),(.039,.034),(.029,.089),(.124,.148),(.112,.178),(.049,.185),(.045,.247),(.001,.248)],1)
spin('Ivory candle',(1.11,0),[(.036,.237),(.035,.47),(.003,.47)],3,8)
spin('Flame',(1.11,0),[(.001,.46),(.038,.498),(.024,.55),(.001,.634)],5,7)
for j in range(5):
 a=tau*j/60;x=.81*cos(a);y=.81*sin(a)
 prism(x,y,-.13,.042,.17+.115*cos(a*12)**2,3 if j==1 else 4)
prism(1.064,0,-.143,.066,.29,4)
prism(.31,0,-.157,.065,.32,3)
branch=pack(objs)
for i in range(1,12):
 for src in objs:
  dup=src.copy();dup.rotation_euler.z=tau*i/12;bpy.context.collection.objects.link(dup)
bpy.ops.wm.save_as_mainfile(filepath=str(D/'Bellweather.blend'),compress=True)
(D.parent/'apps/client/src/house/lustre.json').write_text(json.dumps([core,branch]))

