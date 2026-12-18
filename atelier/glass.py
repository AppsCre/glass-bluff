"""Mirror joint origin. Blender front -Y, up Z. Measurements in metres."""
import bpy as b, json, sys, numpy as np
from math import *
from pathlib import Path
from mathutils import Vector
D=Path(__file__).resolve().parent
dst=D.parent/'apps/client/src/house/glass'
study=sys.argv[-1]=='form'
b.ops.wm.read_factory_settings(use_empty=True)
scene=b.context.scene
scene.unit_settings.system='METRIC'
def mat(name,rgb,metal=0,rough=.35):
 m=b.data.materials.new(name)
 m.use_nodes=True
 m.diffuse_color=(*rgb,1)
 p=m.node_tree.nodes.get('Principled BSDF')
 for key,v in [('Base Color',(*rgb,1)),('Metallic',metal),('Roughness',rough)]:p.inputs[key].default_value=v
 return m
silver=mat('Silvered glass',(.78,.85,.89),.22,.2)
bronze=mat('Aged brass',(.24,.125,.05),.6)
back=mat('Oxidised backing',(.036,.062,.071),.68,.39)
cut=mat('Cut edge',(.42,.72,.79),.45,.17)
lip=mat('Polished arris',(.93,.99,1),.36,.14)
gold=mat('Burnished brass',(.68,.335,.085),.84,.28)
dark=mat('Verdigris',(.025,.069,.062),.54,.53)
def geom(name,verts,faces,m):
 mesh=b.data.meshes.new(name)
 mesh.from_pydata(verts,[],faces)
 mesh.materials.append(m)
 mesh.update()
 o=b.data.objects.new(name,mesh)
 group.objects.link(o)
 return o
def lathe(name,profile,m,n=40,flutes=0):
 pts=[];faces=[]
 for j,(r,z) in enumerate(profile):
  for i in range(n):
   t=tau*i/n
   radius=r*(1+.025*cos(t*flutes)) if flutes else r
   pts.append((radius*cos(t),radius*sin(t)*.7,z))
   k=j*n+i;l=j*n+(i+1)%n
   if j:faces.append((k-n,l-n,l,k))
 faces.extend([list(reversed(range(n))),list(range(len(pts)-n,len(pts)))])
 geom(name,pts,faces,m)
def new(name):
 global group
 group=b.data.collections.new(name)
 scene.collection.children.link(group)
def export(name):
 b.ops.object.select_all(action='DESELECT')
 for o in group.objects:o.select_set(True)
 b.ops.export_scene.gltf(filepath=str(dst/(name+'.glb')),use_selection=True,export_animations=False,export_yup=True,export_format='GLB',export_image_format='AUTO')
def bake():
 # A reflected sash window, dark dado and warm brass candle catches.
 y,x=np.mgrid[0:384,0:384]/383
 u=x-.46*y+.12
 w=y+.12*x
 def band(t,a,b,feather):
  return np.clip(.5+(t-a)/feather,0,1)*np.clip(.5+(b-t)/feather,0,1)
 def glow(t,c,r):return np.exp(-((t-c)/r)**2)
 def rgb(a):return np.array(a)/255.
 col=np.zeros((*x.shape,3))+rgb((119,149,173))
 def wash(t,c):
  f=np.clip(t,0,1)[:,:,None]
  col[:]=col*(1-f)+rgb(c)*f
 wash(.94*glow(w,.87,.24),(214,227,231))
 wash(.9*glow(w,.24,.21),(230,193,148))
 wash(.64*band(w,.26,.33,.06),(61,75,96))
 wash(.79*band(u,.49,.76,.12),(60,78,94))
 wash(.83*band(u,.08,.20,.05),(63,87,104))
 for a,k in [(.21,.048),(.276,.166),(.46,.031),(.76,.086),(.864,.15)]:
  wash(band(u,a,a+k,.015)*(.4+.58*band(w,.34,1.15,.035))*(1-.74*band(w,.66,.69,.011)),(238,250,255))
 wash(.4*glow(u,.36,.11),(255,253,231))
 for a,z in [(.536,.52),(.587,.56),(.152,.38),(.731,.36),(.17,.81)]:
  wash(.9*glow(u,a,.04)*glow(w,z,.14),(255,192,91))
  wash(glow(u,a,.011)*glow(w,z,.07)*1.8,(255,253,221))
 wash(band(u,.675,.722,.018)*.54,(255,242,208))
 wash(.23*glow(u,.85,.15),(255,246,235))
 img=b.data.images.new('Manor silver',width=384,height=384,alpha=False)
 img.pixels.foreach_set(np.dstack([col,np.ones_like(x)]).astype('f').ravel())
 img.pack()
 tree=silver.node_tree
 tex=tree.nodes.new('ShaderNodeTexImage');tex.image=img;tex.location=(-550,300)
 p=tree.nodes.get('Principled BSDF')
 tree.links.new(tex.outputs['Color'],p.inputs['Base Color'])
 p.inputs['Base Color'].default_value=(1,1,1,1)
def inset(pts,d):
 out=[]
 for i,v in enumerate(pts):
  a=(v-pts[i-1]).normalized();b=(pts[(i+1)%len(pts)]-v).normalized()
  n=a+b
  out.append(v+Vector((-n.y,n.x))*(d/(1+a.dot(b))))
 return out
def strip(name,pts,profile,m):
 verts=[];faces=[];n=len(pts)
 for j,(d,y) in enumerate(profile):
  verts.extend((v.x,y,v.y) for v in inset(pts,d))
  if j:
   for i in range(n):
    a=(j-1)*n+i;c=(j-1)*n+(i+1)%n
    faces.append((a,a+n,c+n,c))
 return geom(name,verts,faces,m)
if not study:bake()
for piece in json.loads((D/'outlines.json').read_text()):
 name=piece['id']
 new(name)
 pts=[Vector((u*.12375,v*.16875)) for u,v in piece['points']]
 face=geom(name+'_Face',[(x,0,z) for x,z in inset(pts,0 if study else .003)],piece['triangles'],silver)
 uv=face.data.uv_layers.new()
 for loop in face.data.loops:
  x,_,z=face.data.vertices[loop.vertex_index].co
  uv.data[loop.index].uv=(.5+x/.28,.5+z/.36)
 if not study:
  strip(name+'_Bevel',pts,[(.003,0),(.00045,.00145),(0,.0021)],lip)
  strip(name+'_Edge',pts,[(0,.0021),(0,.0058),(.001,.0068)],cut)
  geom(name+'_Back',[(x,.0068,z) for x,z in inset(pts,.001)],[t[::-1] for t in piece['triangles']],back)
 export(name)
new('Cradle')
if study:lathe('Foot',[(.081,0),(.084,.009),(.069,.014),(.085,.026),(.084,.031)],bronze)
else:
 lathe('Ogee',[(.077,0),(.081,.002),(.079,.006),(.07,.009),(.066,.012),(.071,.016),(.082,.024),(.083,.027),(.076,.029)],bronze)
 lathe('Foot',[(.081,.0022),(.082,.0035),(.081,.005)],gold)
 lathe('Fluted bowl',[(.068,.013),(.074,.016),(.08,.022)],bronze,96,24)
 lathe('Recess',[(.07,.0085),(.069,.01),(.069,.013)],dark)
 lathe('Gilt lip',[(.083,.0235),(.085,.025),(.085,.027),(.082,.028)],gold)
 lathe('Lining',[(.074,.028),(.073,.0305)],dark)
 def sweep(name,path,r,m):
  pts=[];faces=[];n=7
  for k,v in enumerate(path):
   tangent=(path[min(k+1,len(path)-1)]-path[max(k-1,0)]).normalized()
   side=tangent.cross(Vector((0,1,0))).normalized()
   up=side.cross(tangent)
   for j in range(n):
    t=tau*j/n
    pts.append(v+r[k]*(side*cos(t)+up*sin(t)))
    if k:
     a=k*n+j;c=k*n+(j+1)%n
     faces.append((a-n,a,c,c-n))
  faces.extend([list(range(n)),list(reversed(range(len(pts)-n,len(pts))))])
  geom(name,pts,faces,m)
 for sign in [-1,1]:
  for backSide in [-1,1]:
   path=[Vector((sign*x,backSide*y,z)) for x,y,z in [(.007,.036,.026),(.034,.032,.032),(.055,.021,.045),(.059,.018,.055),(.057,.018,.061),(.05,.019,.062),(.049,.019,.057)]]
   sweep('Scroll',path,[.004,.004,.0052,.003,.0022,.002,.0028],gold)
 for j in range(7):
  angle=(j-3)*.39
  path=[Vector((sin(angle)*r,-.053-cos(angle)*r*.24,.015+cos(angle)*r)) for r in [0,.007,.014,.020]]
  sweep('Palmette',path,[.001,.0025,.002,.0004],gold)
 # Join like metals into a single batch apiece.
 for m in (bronze,gold,dark):
  b.ops.object.select_all(action='DESELECT')
  for o in group.objects:
   if o.active_material==m:o.select_set(True);b.context.view_layer.objects.active=o
  b.ops.object.join()
  b.context.view_layer.objects.active.name='Cradle_'+m.name.replace(' ','_')
export('Cradle')
# Display the reconstructed oval and cradle separately in the editor.
for o in group.objects:o.location.z=-.199
b.ops.object.select_all(action='DESELECT')
for screen in b.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   view=area.spaces.active
   view.region_3d.view_distance=.64
   view.region_3d.view_rotation=Vector((-.32,1,-.2)).to_track_quat('-Z','Y')
   view.region_3d.view_perspective='ORTHO'
   view.overlay.show_floor=False
   view.shading.color_type='TEXTURE'
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(D/('MirrorGlass-study.blend' if study else 'MirrorGlass.blend')))
