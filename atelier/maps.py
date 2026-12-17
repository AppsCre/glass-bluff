"""Original UV painting, with dimensions in the work drawing's units."""
from PIL import Image,ImageDraw,ImageFilter
import numpy as np, math, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'maps'))
rng=np.random.default_rng(72)
def start(w,h,k,bg):
 global im,d,K
 K=k;im=Image.new('RGB',(round(w*k),round(h*k)),bg);d=ImageDraw.Draw(im)
def line(pts,c,w=1):
 d.line([(round(x*K),round(y*K)) for x,y in pts],c,round(w*K),joint='curve')
def oval(x,y,w,h,c):
 d.ellipse(((x-w)*K,(y-h)*K,(x+w)*K,(y+h)*K),c)
def stroke(a,b,e,f,w,c,tip=.05):
 prev=a
 for t in np.arange(.018,1.017,.018):
  t=min(t,1);s=1-t
  pt=tuple(i*s**3+3*j*t*s*s+3*k*s*t*t+l*t**3 for i,j,k,l in zip(a,b,e,f))
  r=w*(tip+math.sin(math.pi*t)**.65*(.4+t))*.5
  line([prev,pt],c,max(.25,r*2));oval(*pt,r,r,c);prev=pt
def vine(x,y,scale,flip,col,accent):
 def st(a,b,e,f,w,c=col):
  stroke(*[(x+flip*u*scale,y+v*scale) for u,v in (a,b,e,f)],w*scale,c)
 st((0,0),(-54,-38),(-7,-89),(5,-135),2.6)
 for X,Y,U,V in [(0,0,-37,-8),(-12,-16,10,-31),(-18,-32,-43,-57),(-18,-45,14,-65),(-15,-63,-28,-93),(-7,-85,24,-98),(3,-118,22,-135)]:
  s=1 if U>X else -1
  st((X,Y),(X+s*6,Y-19),(U,V-12),(U,V),3.2)
  st((U,V-4),(U+s*5,V+5),(U-s*7,V+8),(U-s*7,V+2),6)
  st((X,Y),(X-s*3,Y-9),(X+s*6,Y-15),(X+s*3,Y-21),5)
  st((X,Y-3),(X+s*7,Y-19),(U,V-10),(U,V),.72,accent)
  oval(x+flip*(U+4*s)*scale,y+(V-6)*scale,1.25*scale,1.25*scale,col)
def finish(name,w,h,height,rough,grain=1,metal=0):
 a=np.array(im.resize((w,h),Image.Resampling.LANCZOS),dtype=float)
 n=rng.normal(0,1,(h,w))
 a+=n[:,:,None]*grain
 Image.fromarray(np.clip(a,0,255).astype('uint8')).save(name+'.png')
 def arr(v):
  if np.isscalar(v):return v+np.zeros((h,w))
  return np.asarray(Image.fromarray(v.astype('float32')).resize((w,h)),float)
 z=arr(height);dy,dx=np.gradient(z)
 m=np.stack([-dx,dy,np.ones_like(dx)],axis=2);m/=np.linalg.norm(m,axis=2)[:,:,None]
 Image.fromarray(((m+1)*127.5).astype('uint8')).save(name+'-N.png')
 Image.fromarray(np.stack([np.full_like(n,255),np.clip(arr(rough)+n*grain,0,255),arr(metal)],2).astype('uint8')).save(name+'-ORM.png')
start(600,212,4,'#f5dfbe')
Y,X=np.mgrid[:848,:2400]/4;X-=300
# tinted glaze and a wash of rouge
a=np.array(im,float)
for s in [-1,1]:
 f=np.exp(-(((X-s*81)/21)**2+((Y-144)/18)**2)**1.55)
 a+=f[:,:,None]*[-17,-94,-78]
 f=np.exp(-((X-s*42)/27)**2-((Y-110)/15)**2)
 a+=f[:,:,None]*[-28,-40,-38]
im=Image.fromarray(a.astype('uint8'));d=ImageDraw.Draw(im)
vine(179,164,1.16,1,'#601c39','#be695c')
vine(195,171,.80,1,'#601838','#b15c5b')
# brow, lid, iris, lashes in local arc length
ink='#27151b'
for s in [-1,1]:
 def eye(x,y):return 300+s*x,y+(s<0)*6-.065*(x-40)
 def st(a,b,e,f,w,c=ink):stroke(*[eye(*p) for p in (a,b,e,f)],w,c)
 st((11,89),(24,101),(39,50),(74,85),4.8)
 oval(*eye(13,89),2.7,2.7,ink)
 st((14,111),(28,90),(69,88),(66,108),1.3,'#ae775b')
 def bez(a,b,e,f):
  return [eye(*[i*(1-t)**3+3*j*t*(1-t)**2+3*k*t*t*(1-t)+l*t**3 for i,j,k,l in zip(a,b,e,f)]) for t in np.linspace(0,1,45)]
 pts=bez((17,111),(27,106),(57,106),(66,106))+bez((66,106),(60,133),(27,132),(17,111))
 mask=Image.new('L',im.size);ImageDraw.Draw(mask).polygon([(x*K,y*K) for x,y in pts],255)
 layer=im.copy();d=ImageDraw.Draw(layer)
 oval(*eye(41,110),40,23,'#fff4df')
 xx=41+s*10
 oval(*eye(xx,111),10.2,11,ink);oval(*eye(xx,111),8,9,'#4e3025')
 oval(*eye(xx,109),6,9,'#1c1016')
 oval(*eye(xx-s*3,110),1.6,1.6,'#fff6de')
 im.paste(layer,mask=mask);d=ImageDraw.Draw(im)
 st((15,112),(31,103),(67,110),(71,103),3.9)
 st((67,105),(66,116),(60,120),(56,123),1.4)
 for i in range(3):
  st((70,107+i*3),(74,106+i*4),(77,104+i*6),(76,102+i*7),2.35)
stroke((281,143),(295,149),(313,140),(327,136),3.8,'#39121a')
stroke((285,145),(300,153),(319,148),(326,136),5.1,'#5c1424')
oval(326,137,2.4,2.1,'#40141b')
stroke((301,148),(306,148),(312,145),(316,144),1.5,'#d1716e')
# warped cellular hairlines
def cells(x,y):
 i=x.astype(int);j=y.astype(int);seeds=rng.random((100,170,2))*.84+.08
 m,n=np.full_like(x,20),np.full_like(x,20)
 for u in range(-1,2):
  for v in range(-1,2):
   a,b=seeds[j+v,i+u].transpose(2,0,1)
   r=(i+u+a-x)**2+(j+v+b-y)**2
   n=np.minimum(n,np.maximum(m,r));m=np.minimum(m,r)
 return np.exp(-(n-m)*28)
cr=cells((X+300+np.sin(Y*.32)*.58)/11,(Y+np.cos(X*.23)*.69+1)/11)
im=Image.fromarray(np.uint8(np.maximum(0,np.array(im)-cr[:,:,None]*[24,35,32])))
finish('Meissen',1200,424,-cr*.34,67+cr*32,1.5)
for coat in [True,False]:
 start(240,280,3,'#48112d' if coat else '#eac79a')
 for s in (-1,1):
  col,hi=('#edb975','#ffe5af') if coat else ('#76203c','#b85f49')
  x=120+s*112
  for dx,w in [(0,3),(-5,1)]:
   line([(x+s*dx,0),(x+s*dx,275)],col,w)
  vine(x-11*s,268,.94,s,col,hi)
  vine(x-70*s,270,.54,s,col,hi)
  vine(x-13*s,116,.56,s,col,hi)
  for i in range(9):
   oval(x-2*s,15+i*28,2,2,hi)
 line([(3,274),(237,274)],col,3);line([(3,269),(237,269)],hi,1)
 yy,xx=np.mgrid[:840,:720]
 relief=(np.asarray(im)[:,:,0].astype(float)-82)/148 if coat else (234-np.asarray(im)[:,:,0].astype(float))/110
 relief*=.85+.14*np.sin((xx+yy)*.9)
 finish('Brocade' if coat else 'Damask',480,560,relief*1.2+rng.normal(0,.09,relief.shape),195-relief*74,6,relief.clip(0,1)*105)
start(128,128,2,'#531631')
for i in range(8):line([(i*16+8,0),(i*16+8,128)],'#ad7042',1.2)
finish('Stripe',256,256,0,166,5)
start(256,64,3,'#ffe8c6')
for i in range(32):
 oval(i*8,57,4,6,'#d6b384');oval(i*8,57,3,5,'#fff6e3')
for i in [49,52,63]:line([(0,i),(256,i)],'#e1bd8b',1)
finish('Lace',512,128,(np.array(im)[:,:,1].astype(float)-200)/55,191,4)
start(128,128,2,'#bd8044')
y,x=np.mgrid[:256,:256];r=np.cos(.14*x+np.sin(y*.12))*np.sin(y*.12)+np.sin(.07*y+.09*x)
finish('Ormolu',128,128,r*.08,86+r*17,5,214)
