"""Plum surface helpers, in original drawing units."""
import bpy as b, os
from math import *
from mathutils import Vector as V,Matrix,Quaternion as Q
D=os.path.dirname(os.path.abspath(__file__))
S=1.74/696
cols=b.data.collections
arm=b.data.objects['Portraitist']
B={i.name:i.head_local/S for i in arm.data.bones}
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
cam=b.context.scene.camera
def sight(angle=0,elev=.04,height=.875,scale=1.95,x=0):
 aim=V((x,0,height));cam.location=aim+V((sin(angle)*cos(elev),-cos(angle)*cos(elev),sin(elev)))*5
 cam.rotation_euler=(aim-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=scale
