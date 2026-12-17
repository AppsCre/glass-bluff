import bpy as b, os,sys,json
from math import *
from mathutils import Vector as V,Matrix,Quaternion as Q
D=os.path.dirname(os.path.abspath(__file__))
os.chdir(D)
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene;sc.unit_settings.system='METRIC'; S=1.74/696
cols={}
for name in 'Body Heads Faces Coats Collars Hands Props Rig Cameras Tests'.split():
 c=cols[name]=b.data.collections.new(name);sc.collection.children.link(c)
def obj(n,m,c):
 o=b.data.objects.new(n,m);cols[c].objects.link(o);return o
def paint(n,h,rough=.45,metal=0,glaze=0,velvet=0,maps=False):
 m=b.data.materials.new(n);m.use_nodes=True
 ns=m.node_tree.nodes;link=m.node_tree.links.new;p=ns.get('Principled BSDF')
 def val(k,v):p.inputs[k].default_value=v
 val('Base Color',tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,))
 val('Metallic',metal);val('Roughness',rough);val('Coat Weight',glaze);val('Coat Roughness',.16)
 val('Sheen Weight',velvet);val('Anisotropic',velvet*.65)
 if maps:
  def tex(tag,y):
   t=ns.new('ShaderNodeTexImage');t.location=(-990,y);t.image=b.data.images.load(os.path.join(D,'maps',n+tag+'.png'))
   if tag:t.image.colorspace_settings.name='Non-Color'
   return t.outputs[0]
  link(tex('',400),p.inputs[0])
  split=ns.new('ShaderNodeSeparateColor');split.location=(-600,10)
  link(tex('-ORM',20),split.inputs[0])
  link(split.outputs[1],p.inputs['Roughness']);link(split.outputs[2],p.inputs['Metallic'])
  normal=ns.new('ShaderNodeNormalMap');normal.location=(-590,-340)
  link(tex('-N',-340),normal.inputs[1]);link(normal.outputs[0],p.inputs['Normal'])
 return m
iv=paint('Slip','f7dfbd',.28,0,.32);face=paint('Meissen','f4dfc1',glaze=.34,maps=True)
hat=paint('Oxblood','57132b',.26,.16,.45);br=paint('Ormolu','be8349',maps=True)
coat=paint('Brocade','631932',velvet=.26,maps=True);vest=paint('Damask','edcca3',maps=True)
vel=paint('Velvet','53122f',.74,0,0,.27);silk=paint('Stripe','48112b',velvet=.28,maps=True)
lace=paint('Lace','ffefd5',maps=True);fold=paint('Batiste','ffefd5',.61)
boot=paint('Cordovan','331e1e',.33,.06,.31);sole=paint('Welt','1e1116',.57)
gold=paint('Galloon','e3ad6c',.43,.55);glass=paint('PlayableSilver','c6e4ed',.19,.34,.38)
patina=paint('ChasedBack','925531',.44,.63)
arm=obj('Portraitist',b.data.armatures.new('Porcelaine'),'Rig')
b.context.view_layer.objects.active=arm;arm.select_set(True);b.ops.object.mode_set(mode='EDIT')
B={}
def bone(n,p,parent=None):
 B[n]=V(p);t=arm.data.edit_bones.new(n);t.head=V(p)*S;t.tail=t.head+V((0,0,.06))
 if parent:t.parent=arm.data.edit_bones[parent]
bone('Root',(0,0,0));bone('Chest',(0,0,238),'Root');bone('Pear',(0,0,426),'Chest')
for s,k in [(-1,'R'),(1,'L')]:
 bone('Arm'+k,(s*84,0,370),'Chest');bone('Elbow'+k,(s*84,0,282),'Arm'+k)
 bone('Hand'+k,(s*84,0,194),'Elbow'+k)
 bone('Thigh'+k,(s*53,0,221),'Root');bone('Knee'+k,(s*53,0,125),'Thigh'+k);bone('Foot'+k,(s*53,0,38),'Knee'+k)
bone('Thumb',(71,-14,209),'HandL')
bone('Grip',(84,-20,194),'HandL');bone('GlassOrigin',(84,-26,310),'Grip')
b.ops.object.mode_set(mode='OBJECT');arm.show_in_front=True;arm.data.display_type='STICK'
# Parametric patches with separate seam UV loops, batched by rigid part.
chunks={}
def use(c,n):global col,bn;col,bn=c,n
def patch(mat,N,M,fn,rev=False,close=True,uv=None):
 verts,faces,loops=chunks.setdefault((col,bn,mat),([],[],[]));base=len(verts);w=N+int(not close)
 for j in range(M+1):
  for i in range(w):verts.append(tuple(V(fn(i/N,j/M))*S))
 for j in range(M):
  for i in range(N):
   ids=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)]
   if rev:ids.reverse()
   faces.append([base+x%w+y*w for x,y in ids]);loops.extend([uv(x/N,y/M) if uv else (x/N,y/M) for x,y in ids])
def orb(mat,p,r,N=12,M=8,rot=None):
 def f(u,v):
  a=tau*u;t=pi*(v-.5)*.999
  q=V((r[0]*cos(t)*sin(a),-r[1]*cos(t)*cos(a),r[2]*sin(t)))
  return V(p)+(rot@q if rot else q)
 patch(mat,N,M,f)
def tube(mat,points,r,N=8):
 pts=list(map(V,points));axes=[];prev=None
 for i,p in enumerate(pts):
  t=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
  x=(t.orthogonal() if prev is None else prev-t*prev.dot(t)).normalized()
  axes.append((x,t.cross(x)));prev=x
 def f(u,v):
  i=round(v*(len(pts)-1));x,y=axes[i]
  return pts[i]+(cos(tau*u)*x+sin(tau*u)*y)*(r[i] if type(r)==list else r)
 patch(mat,N,len(pts)-1,f)
def ring(mat,p,rx,ry,r,n=28,axis=False):
 x,y,z=p
 tube(mat,[(x+rx*cos(a),y if axis else y+ry*sin(a),z+ry*sin(a) if axis else z) for a in [tau*i/n for i in range(n+1)]],r,7)
def lathe(mat,prof,N=24,fn=None):
 def f(u,v):
  i=round(v*(len(prof)-1));z,w,h,x,y=(list(prof[i])+[0,0,0,0])[:5]
  a=tau*(u-.5);pt=V((x+w*sin(a),y-(h or w)*cos(a),z))
  return fn(pt,a,v) if fn else pt
 patch(mat,N,len(prof)-1,f,uv=lambda u,v:(u,(prof[round(v*(len(prof)-1))][0]-prof[0][0])/(prof[-1][0]-prof[0][0])))
def sweep(mat,fn,r,N=48):tube(mat,[fn(i/N) for i in range(N+1)],r,6)
use('Faces','Pear')
def masque(p,a,t):
 z=p.z
 eye=exp(-((abs(a)-.445)/.205)**4-((z-524)/12)**2)
 p.y+=3.3*eye-2*exp(-((z-508)/19)**2-(a/.29)**2)
 p.x-=max(0,(z-568)/70)**2*5
 return p
lathe(face,[(426,2),(430,28),(438,53),(451,74),(467,87),(484,94),(503,98),(518,97),(524,96),(530,95),(536,93),(544,90),(552,85),(564,76),(579,61),(594,47),(610,37),(625,32),(638,29)],96,masque)
use('Heads','Pear')
ring(br,(-5,0,633),33,33,4);ring(gold,(-5,0,636),33,33,1.3)
tube(hat,[(-5,0,632),(-6,0,640),(-8,0,649),(-10,0,662),(-16,0,675),(-25,0,684),(-36,0,688),(-46,0,687),(-54,0,682),(-57,0,675)],[33,31,27,22,18,13,10,8,7,6],32)
orb(hat,(-57,0,676),(8,11,13),16);ring(br,(-57,-5,676),6,9,1,16,True)
use('Collars','Chest')
def ruff(u,v):
 a=tau*u;t=a*21;rad=44+75*v+4*v*cos(t)
 return (rad*sin(a),-rad*cos(a),407+20*v-24*cos(a)*v+(6+11*v)*tanh(1.5*sin(t)))
patch(lace,384,7,ruff,True,uv=lambda u,v:(u*6,1-v))
sweep(fold,lambda u:ruff(u,1),1.9,384)
sweep(fold,lambda u:ruff(u,.93+.024*cos(u*252*tau)),.96,1008)
orb(fold,(0,0,412),(66,64,21),32)
use('Coats','Chest')
lathe(vel,[(219,47,44),(247,78,60),(300,76,58),(349,96,67),(380,95,60),(406,53,43),(417,16)])
for s in (-1,1):
 # Flared skirt, turned front edge, tailored double vent behind
 def panel(u,v):
  a=.41+.12*(1-v)**2+.028*sin(pi*v)
  a=a+u*(pi-a-.055*(1-v)**3)
  w=91+64*(1-v)**2+26*v**5-11*sin(pi*v)
  h=88+26*(1-v)**2+3*v**5
  f=1+(.04+.055*(1-v))*sin(12*a+2*v)*sin(pi*u)**.65
  return (s*w*sin(a)*f,-h*cos(a)*f,138+250*v+(10*cos(a)+6*cos(2*a))*(1-v)**2)
 patch(coat,48,16,panel,s<0,False,lambda u,v:(.96-u*1.92,v))
 for fn in [lambda t:panel(0,t),lambda t:panel(t,0),lambda t:panel(1,t)]:sweep(gold,fn,2,36)
 for z in [271,304,337]:
  p=V(panel(.047,(z-141)/247));p.y-=5
  orb(br,p,(8,5,8));ring(gold,p+V((0,-2,0)),7,7,1.1,12,True)
  orb(br,(s*49,54,z+12),(7,5,7))
 def tab(u,v):
  a=.72*u+.32*(1-v)**5
  return (s*(84+14*(1-v))*sin(a),-(68+19*(1-v)**2)*cos(a)-5,219+172*v+30*u*(1-v)**2)
 patch(vest,12,12,tab,s<0,False,lambda u,v:(.98-.44*u,v))
 sweep(br,lambda t:tab(t,0),1.7,14);sweep(br,lambda t:tab(0,t),1.5,15)
 # shoulder yoke
 def yoke(u,v):
  a=tau*u
  return ((56+79*v)*sin(a),-(53+47*v)*cos(a),405-34*v**2-15*v*cos(5*a)-15*v*cos(a))
 if s==1:
  patch(coat,96,9,yoke,True,uv=lambda u,v:(u*6,1-v));sweep(gold,lambda t:yoke(t,1),2.6,96)
 for z in [296,340]:
  orb(boot,(s*15,-78,z),(17,4,8))
  orb(br,(s*27,-81,z),(2,2,2),8,5)
  tube(br,[(s*13,-84,z-8),(s*13,-84,z+8)],2)
  tube(br,[(0,-84,z+8*s),(14,-84,z+8*s)],2)
  tube(br,[(0,-84,z+8*s),(-14,-84,z+8*s)],2)
  orb(br,(s*4,-85,z),(5,2,1.4))
for s,k in [(-1,'R'),(1,'L')]:
 x=s*53;use('Body','Thigh'+k)
 def puff(p,a,t):
  p.x=x+(p.x-x)*(1+.055*cos(8*a));p.y*=1+.055*cos(8*a);return p
 lathe(silk,[(z,w,h,x,0) for z,w,h in [(111,24,25),(119,32,37),(129,31,36),(137,41,49),(156,49,60),(181,52,65),(212,50,60),(236,44,43),(247,24,22)]],40,puff)
 ring(vel,(x,0,125),31,35,4)
 use('Body','Knee'+k)
 lathe(iv,[(z,w,w,x,0) for z,w in [(31,13),(43,16),(57,15),(83,20),(104,24),(130,22)]],20)
 use('Body','Foot'+k)
 for mat,z in [(sole,0),(boot,6)]:
  profile=[(0,28,53),(2,32,56),(7,31,55)] if not z else [(0,31,54),(5,32,54),(13,31,52),(19,26,46),(24,22,38),(34,20,23),(39,16,18)]
  lathe(mat,[(z+i,w,h,x,-15+max(0,i-13)*.55) for i,w,h in profile],24)
 orb(boot,(x,-26,32),(23,26,14))
 rot=Matrix.Rotation(.78,3,'X')
 tube(br,[V((x,-41,39))+rot@V((u,v,0)) for u,v in [(-16,-10),(16,-10),(16,10),(-16,10),(-16,-10)]],3)
 x=84*s;use('Coats','Arm'+k)
 lathe(vel,[(z,w,w,x,0) for z,w in [(265,30),(282,38),(301,35),(317,42),(339,39),(363,38),(381,30),(389,7)]],24)
 use('Coats','Elbow'+k)
 lathe(coat,[(z,w,w,x,0) for z,w in [(235,29),(236,46),(244,47),(269,40),(281,42),(291,34),(300,24)]],32)
 sweep(gold,lambda u:(x+44*sin(tau*u),-44*cos(tau*u),249+4*cos(6*tau*u)),1.5,72)
 for z,w in [(238,46),(276,42)]:ring(gold,(x,0,z),w,w,2)
 lathe(lace,[(z,w,w,x,0) for z,w in [(207,24),(211,30),(232,24),(246,30)]],64,lambda p,a,t:V((p.x+2*sin(a*16),p.y+2*cos(a*16),p.z+2*sin(a*16))))
 use('Hands','Hand'+k)
 if s<0:
  orb(iv,(x,0,196),(18,18,30))
  for j in range(4):
   y=-13+j*8
   tube(iv,[(x-5,y,194),(x-13,y,177),(x-16,y,164),(x-13,y,154+j*2),(x-8,y,152+j*2)],[7,7,6,5,.3])
  orb(iv,(x+14,-10,181),(8,9,18))
 else:
  orb(iv,(x,0,194),(22,16,26))
  for j in range(4):
   z=174+j*12
   tube(iv,[(x+8,-4,z),(x+16,-13,z),(x+15,-24,z),(x+8,-30,z),(x-4,-31,z),(x-10,-28,z)],[8,8,7,7,6,1],10)
  use('Hands','Thumb')
  tube(iv,[(69,-6,199),(65,-15,204),(66,-24,211),(73,-33,213),(80,-33,210),(82,-33,207)],[10,10,9,8,7,1],12)
use('Props','Grip')
lathe(br,[(z,w,w,84,-20) for z,w in [(149,1),(151,6),(156,8),(162,6),(165,10),(169,8),(190,8),(216,9),(219,13),(224,13),(228,7),(243,5)]],20)
for z,w in [(165,9),(219,12),(225,10)]:ring(gold,(84,-20,z),w,w,2,18)
orb(patina,(84,-19,310),(53,7,71),48,12)
ring(br,(84,-20,310),52,70,5,56,True)
ring(gold,(84,-25,310),49,67,1.6,56,True)
orb(br,(84,-20,387),(7,6,7))
for w,h in [(44,62),(40,58),(22,29)]:ring(br,(84,-14,310),w,h,1.3,40,True)
for j in range(8):
 a=j*pi/4
 sweep(gold,lambda t:(84+19*sin(pi*t)*sin(a+.45*sin(tau*t)),-12,310+26*sin(pi*t)*cos(a+.45*sin(tau*t))),1,12)
use('Props','GlassOrigin')
patch(glass,56,1,lambda u,v:(84+49.5*sin(tau*u)*v,-26.3,310+67.5*cos(tau*u)*v),uv=lambda u,v:(.5-.5*sin(tau*u)*v,.5+.5*cos(tau*u)*v))
for (c,n,m),(verts,faces,loops) in chunks.items():
 mesh=b.data.meshes.new(n+'_'+m.name);mesh.from_pydata(verts,[],faces);mesh.update()
 mesh.uv_layers.new().data.foreach_set('uv',[t for pair in loops for t in pair])
 mesh.materials.append(m);m.use_backface_culling=False
 mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
 o=obj(mesh.name,mesh,c);o.parent=arm;o.parent_type='BONE';o.parent_bone=n
 o.matrix_parent_inverse=(arm.data.bones[n].matrix_local@Matrix.Translation((0,.06,0))).inverted()
def rot(x=0,y=0,z=0):
 from mathutils import Euler
 return Euler((x,y,z)).to_quaternion()
P=arm.pose.bones
def pose(lift=0,show=True,turn=0,reach=0,thumb=0,step=0):
 for o in cols['Props'].objects:o.hide_render=o.hide_viewport=not show
 def setq(n,q):
  base=arm.data.bones[n].matrix_local.to_quaternion()
  P[n].rotation_quaternion=base.inverted()@q@base
 setq('Pear',rot(.16 if show else 0,-.13*lift,.36*lift))
 setq('Chest',rot(-.06*reach,0,turn))
 for s,k in [(-1,'R'),(1,'L')]:
  setq('Thigh'+k,rot(s*step,-s*(.085+lift*.093)))
  setq('Knee'+k,rot(-abs(step)*.4))
  setq('Foot'+k,(rot(s*step,-s*(.085+lift*.093))@rot(-abs(step)*.4)).inverted()@rot(0,0,s*.32))
  pos=V((s*173,-41,227));w=rot(.06,-s*.32)
  if s==1 and show:
   pos=V((172,-74,245)).lerp(V((178,-127,359)),lift).lerp(V((236,-60,322)),reach)
   w=rot(.42*(1-lift),2.12*(1-lift),0)
   if reach:
    pos.z+=59*sin(pi*reach)
    pos.x-=34*sin(pi*reach)
    pos.y-=75*sin(pi*reach)**2
    w=w.slerp(rot(0,.1,0),min(1,reach*2)) if reach<.5 else rot(0,.1,0).slerp(rot(-pi/2,0,-pi/2),2*reach-1)
  vec=pos-B['Arm'+k];pole=V((s*.62,1,-.85))
  axis=vec.normalized();bend=(pole-axis*pole.dot(axis)).normalized()
  upper=vec*.5+bend*sqrt(max(0,88**2-vec.length_squared/4));down=V((0,0,-1))
  q=down.rotation_difference(upper);f=down.rotation_difference(vec-upper)
  setq('Arm'+k,q);setq('Elbow'+k,q.inverted()@f);setq('Hand'+k,f.inverted()@w)
 setq('Thumb',rot(0,0,-thumb))
 b.context.view_layer.update()
cam=obj('Atelier',b.data.cameras.new('Plate'),'Cameras');sc.camera=cam;cam.data.type='ORTHO'
def sight(angle=0,elev=.04,height=.875,scale=1.95,x=0):
 aim=V((x,0,height));cam.location=aim+V((sin(angle)*cos(elev),-cos(angle)*cos(elev),sin(elev)))*5
 cam.rotation_euler=(aim-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=scale
def area(n,p,size,w,c):
 l=b.data.lights.new(n,'AREA');l.energy=w;l.shape='DISK';l.size=size;l.color=c
 o=obj(n,l,'Cameras');o.location=p;o.rotation_euler=(V((0,0,1))-o.location).to_track_quat('-Z','Y').to_euler()
area('Softbox',(-2.1,-3,3.6),2.4,280,(1,.82,.66));area('Bounce',(2.2,-2,2),2.0,145,(.75,.86,1));area('Kicker',(1,1.3,3.1),1.45,350,(1,.84,.65))
sc.world=b.data.worlds.new('Studio');sc.world.color=(.24,.24,.24)
# Cloth edges are visible from both sides. Preserve a source thickness modifier.
for o in cols['Coats'].objects:
 if o.name in ['Chest_Brocade','Chest_Damask']:
  mod=o.modifiers.new('Turned edge','SOLIDIFY');mod.thickness=.003;mod.offset=-1
sc.render.engine='CYCLES';sc.cycles.samples=6;sc.cycles.max_bounces=3;sc.cycles.use_denoising=True;sc.render.film_transparent=True
sc.render.resolution_percentage=100;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
sc.render.image_settings.file_format='PNG'
def render(n,w=420,h=560):
 sc.render.resolution_x=w;sc.render.resolution_y=h;sc.render.filepath=D+'/../evidence/'+n+'.png';b.ops.render.render(write_still=True)
mode=sys.argv[-1]
if mode=='clay':
 sc.view_layers[0].material_override=paint('Clay','bbbbbb',.7)
 for i,a in enumerate([0,-pi/2,pi,-.62]):
  pose(1 if i==3 else 0,i==3);sight(a,.38 if i==3 else 0,x=.092 if i==3 else 0);render('clay%d'%i,360,500)
if mode=='test':
 pose(1);sight(-.28,-.07,x=.055);render('test',660,820)
 pose(0,False);sight();render('front',560,740)
def shoot(f):
 def ease(x):
  x=min(1,max(0,x));return x*x*(3-2*x)
 a=ease(f/23);r=a*(1-ease((f-32)/22));lift=ease((f-66)/14)*(1-ease((f-128)/16))
 turn=.39*ease((f-88)/16)-.71*ease((f-104)/14)+.32*ease((f-118)/10)
 pose(lift,True,turn,r,.8*ease(f/14)*(1-ease((f-22)/9)))
 if f<32:
  P['Grip'].matrix=table.copy()
  b.context.view_layer.update()
def key(f):
 for p in P:
  for prop in ('location','rotation_quaternion'):p.keyframe_insert(prop,frame=f)
pose(0,True,0,1);table=P['Grip'].matrix.copy()
if mode in ('art','details'):
 sc.cycles.samples=18
 for i,a in enumerate([0,-pi/2,pi,-.65] if mode=='art' else []):
  pose(0,False);sight(a,0);render('view%d'%i,590,820)
 pose(1);sight(-.32,-.09,x=.065)
 if mode=='art':render('hero',1152,1440)
 sight(-.42,0,1.4,.79);render('cameo',560,680)
 sight(-.27,-.22,.857,.67);render('cloth',520,520)
 sight(-.44,.10,.96,.40,.655);render('grip',520,520)
 for j in [0,1]:
  pose(1);sight(j*pi,.0,1.17,.78,.445)
  for c in cols:
   if c not in ['Cameras','Rig','Props']:cols[c].hide_render=True
  render('prop%d'%j,340,650)
 for c in cols:cols[c].hide_render=False
if mode in ('export','poses'):
 sc.render.fps=24;sc.frame_start=0;sc.frame_end=156
 # table top under flat glass, handle overhangs the near corner
 def box(n,pt,sz):
  b.ops.mesh.primitive_cube_add(size=1,location=V(pt)*S)
  o=b.context.object;o.name=n;o.dimensions=V(sz)*S
  for c in list(o.users_collection):c.objects.unlink(o)
  cols['Tests'].objects.link(o);o.data.materials.append(boot)
  return o
 g=P['GlassOrigin'].matrix.translation/S
 top=min((o.matrix_world@v.co).z/S for o in cols['Props'].objects for v in o.data.vertices if (o.matrix_world@v.co).x>.86)
 print('PICKUP GLASS',list(g),'TABLE',top*S)
 box('Side table',(g.x+84,g.y,top-8),(185,166,16));box('Pedestal',(g.x+84,g.y,(top-16)/2),(32,32,top-16))
 if mode=='poses':
  for j,f in enumerate([21,59,85,105]):
   shoot(f);sight(-.34,.26,.88,2.32,.255);render('pose%d'%j,560,690)
 else:
  for f in range(157):
   shoot(f);key(f)
  arm.animation_data.action.name='Pickup_Carry_Plant_Aim_Lower'
  for f,n in [(0,'Reach'),(23,'Contact'),(32,'Pickup'),(54,'LowCarry'),(66,'Raise'),(80,'Plant'),(88,'Aim'),(128,'Lower'),(144,'Neutral')]:sc.timeline_markers.new(n,frame=f)
  cols["Tests"].hide_render=True;cols["Tests"].hide_viewport=True;sc.frame_set(85);sight(-.32,-.07,x=.065);sc.cycles.samples=32
  sc.render.resolution_x=960;sc.render.resolution_y=1200
  b.ops.file.pack_all()
  b.context.preferences.filepaths.save_version=0
  b.ops.wm.save_as_mainfile(filepath=D+'/Pear.blend')
  b.ops.object.select_all(action='DESELECT')
  for o in [arm]+list(arm.children):o.select_set(True)
  sc.frame_set(54)
  b.ops.export_scene.gltf(filepath=D+'/../apps/client/src/cast/Pear.glb',export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_animation_mode='ACTIVE_ACTIONS',export_frame_range=True,export_force_sampling=True,export_optimize_animation_size=True,export_image_format='AUTO')
  import subprocess
  subprocess.run(['python3',D+'/pack.py'],cwd=D+'/..',check=True)
  b.ops.wm.read_factory_settings(use_empty=True)
  b.ops.import_scene.gltf(filepath=D+'/../apps/client/src/cast/Pear.glb')
  print('REIMPORT',len(b.data.meshes),len(b.data.armatures),len(b.data.images),len(b.data.actions))
  assert len(b.data.actions) and len(b.data.images)>=10
