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
def cells(x,y):
 i=x.astype(int);j=y.astype(int);seeds=rng.random((100,170,2))*.84+.08
 m,n=np.full_like(x,20),np.full_like(x,20)
 for u in range(-1,2):
  for v in range(-1,2):
   a,b=seeds[j+v,i+u].transpose(2,0,1)
   r=(i+u+a-x)**2+(j+v+b-y)**2
   n=np.minimum(n,np.maximum(m,r));m=np.minimum(m,r)
 return np.exp(-(n-m)*28)
from math import sin,cos,pi,tau
import sys
blue,mid,light,ink,cream,thread='#193977','#355791','#809dca','#152139','#f4dfb7','#d1a463'
def flower(x,y,r,count=7,angle=0,colors=(blue,mid,light)):
 a,b,h=colors
 for i in range(count):
  t=angle+tau*i/count
  def xy(u,v=0):return (x+r*(u*cos(t)-v*sin(t)),y+r*(u*sin(t)+v*cos(t)))
  stroke(xy(.11),xy(.76,-.1),xy(.97,.14),xy(.95,.08),r*.43,b)
  stroke(xy(.13),xy(.52,-.16),xy(.92,-.06),xy(.99,.05),r*.21,a)
  stroke(xy(.14),xy(.32,.05),xy(.55,.11),xy(.85,.11),r*.048,h)
  oval(*xy(.24,.06),.04*r,.04*r,cream)
 oval(x,y,r*.17,r*.17,cream);oval(x,y,r*.10,r*.10,a)
def sprig(x,y,s,t=0,col=blue,hi=mid):
 def p(u,v):return (x+s*(u*cos(t)-v*sin(t)),y+s*(u*sin(t)+v*cos(t)))
 stroke(p(0,0),p(-31,-19),p(-15,-72),p(14,-87),2.4*s,col)
 for a,b,c,e in [(-4,-5,7,-31),(-9,-13,-38,-20),(-15,-30,-37,-60),(-14,-48,9,-60),(-6,-67,-11,-92),(0,-74,27,-78)]:
  stroke(p(a,b),p(a,b-9),p(c,e+7),p(c,e-1),6.7*s,hi)
  stroke(p(a,b),p(a-4,b-11),p(c-3,e+7),p(c,e),3*s,col)
 stroke(p(-13,-25),p(-7,-48),p(24,-45),p(15,-32),2.6*s,col)
 stroke(p(15,-32),p(11,-25),p(2,-35),p(12,-35),4.4*s,hi)
def eyes(c,quiet=True):
 for s in (-1,1):
  def xy(u,v):return 300+s*u,v+(2 if s<0 else 0)
  def st(a,b,e,f,w,clr=c):stroke(*[xy(*p) for p in [a,b,e,f]],w,clr)
  st((15,67),(28,71),(44,46),(61,63),4.35) if quiet else None
  st((16,87),(26,66),(55,68),(60,81),1.45,'#a87961')
  def arc(a,b,e,f):
   return [xy(*[i*(1-t)**3+3*j*t*(1-t)**2+3*k*t*t*(1-t)+l*t**3 for i,j,k,l in zip(a,b,e,f)]) for t in np.linspace(0,1,44)]
  pts=arc((16,87),(23,82),(50,81),(61,80))+arc((61,80),(54,104),(27,103),(16,87))
  mask=Image.new('L',im.size);ImageDraw.Draw(mask).polygon([(u*K,v*K) for u,v in pts],255)
  layer=Image.new('RGB',im.size,'#fff5dc');brush=ImageDraw.Draw(layer)
  for dx,dy,r,color in [(0,0,9,c),(0,1,5,'#0d141e'),(-3,-2,1.5,'#fff4df')]:
   xx,yy=xy(38+s*9,86);xx+=dx;yy+=dy
   brush.ellipse(((xx-r)*K,(yy-r*1.22)*K,(xx+r)*K,(yy+r*1.22)*K),color)
  im.paste(layer,mask=mask)
  st((15,88),(28,80),(59,84),(65,77),3.1)
  st((61,80),(59,88),(56,91),(51,94),1.4)
  if quiet:
   for j in range(2):st((64,84+j*3),(68,84+j*3),(71,82+j*5),(70,79+j*7),2)
 if quiet:
  stroke((283,111),(297,113),(309,111),(318,104),4.4,c)
  stroke((285,111),(293,114),(311,116),(318,104),2.1,c)
 else:stroke((283,111),(297,109),(311,119),(325,107),4.5,c)
def glaze(name):
 global im
 y,x=np.mgrid[:im.height,:im.width]/K
 cr=cells((x+.5*np.sin(y*.33))/10,(y+.7*np.cos(x*.22)+1)/10)
 a=np.array(im,dtype=float)-cr[:,:,None]*[19,26,26]
 wash=np.exp(-((abs(x-300)-72)/21)**2-((y-106)/15)**2)
 a+=wash[:,:,None]*[1,-23,-16]
 im=Image.fromarray(a.clip(0,255).astype('uint8'))
 finish(name,1200,344,-cr*.31,65+cr*32,1)
def enamel():
 start(600,172,4,'#f9edda')
 for x,y,s,t in [(204,148,1.16,-.43),(136,157,1,.61),(74,138,1.1,.18),(460,153,1.14,-.31),(514,157,.94,.6),(563,138,.95,.04),(233,57,.72,.99),(369,48,.7,-.61)]:
  sprig(x,y,s,t)
 for x,y,r in [(187,86,24),(129,67,16),(112,116,20),(62,81,23),(212,38,11),(413,91,18),(449,50,23),(508,92,24),(545,54,15),(564,127,10)]:
  flower(x,y,r)
 for y in [9,12,161]:line([(0,y),(600,y)],blue,1.9)
 eyes(ink)
 glaze('Cornflower')
 start(400,260,3,'#2b4a80')
 d.polygon([(x*K,(171-22*cos(x*pi/195))*K) for x in range(401)]+[(400*K,260*K),(0,260*K)],cream)
 for dx,w in [(1,4),(7,1.5)]:line([(x,171-dx-22*cos(x*pi/195)) for x in range(401)],thread,w)
 for x in range(40,400,78):
  y=202-22*cos(x*pi/195)
  sprig(x-29,y,.55,1.4);flower(x,y,18)
  sprig(x+5,y-53,.45,.32,thread,cream)
 for x in [4,10,391,397]:line([(x,0),(x,260)],thread,2.7)
 for y in [246,251]:line([(0,y),(400,y)],blue,2.6)
 for y in range(25,147,20):flower(21,y,6,5,colors=(thread,cream,thread))
 finish('Willow',600,390,(np.array(im)[:,:,0].astype(float)-60)/200,176,4)
 start(280,66,3,cream)
 for j in range(4):
  x=j*70+35
  sprig(x-26,34,.46,pi/2);flower(x,34,10)
 for y in [2,6,56,61]:line([(0,y),(280,y)],blue,1.8)
 finish('Picot',420,99,0,170,3)
if sys.argv[-1]=='Cobalt':enamel()
def amber():
 global im,d
 start(600,172,4,'#c76b3f')
 y,x=np.mgrid[:im.height,:im.width]/K
 base=np.array(im,dtype=float)-((abs(y-88)/88)**3)[:,:,None]*[24,26,17]
 im=Image.fromarray(base.astype('uint8'));d=ImageDraw.Draw(im)
 warm='#f3c086';brown='#49201c'
 for center in [0,150,300,450,600]:
  for s in (-1,1):
   stroke((center,21),(center+16*s,46),(center+35*s,11),(center+58*s,30),2.4,warm)
   stroke((center+57*s,29),(center+66*s,35),(center+50*s,38),(center+53*s,31),2.2,warm)
   for j in range(3):
    stroke((center,22),(center+s*6,31),(center+s*(4+6*j),43-j*3),(center+s*(3+7*j),45-j*6),2.6,warm)
   stroke((center+66*s,133),(center+68*s,151),(center+43*s,138),(center+36*s,152),2.6,warm)
   stroke((center+58*s,143),(center+49*s,141),(center+47*s,130),(center+46*s,134),4,warm)
   oval(center+61*s,40,1.65,1.65,warm)
 for j in (152,449,6,593):
  sprig(j+18,138,.94,-.21,'#f0b072','#e7a264')
  flower(j-15,68,12,6,.08,('#e6995e','#ecaf72','#fed295'))
 eyes(brown,False)
 for s in [-1,1]:
  stroke((300+13*s,66),(300+26*s,68),(300+43*s,39),(300+63*s,66),4.7,brown)
  oval(300+13*s,66,3.4,2.7,brown)
  for j in range(3):oval(300+s*(61+4*j),99+3*(j%2),1.85,1.55,warm)
 glaze('Sienna')
 start(400,260,3,'#394630')
 yy,xx=np.mgrid[:780,:1200]
 a=np.array(im,dtype=float)+(np.sin(xx*.36)+np.cos((xx+yy)*.49))[:,:,None]*2.3
 im=Image.fromarray(np.uint8(a));d=ImageDraw.Draw(im)
 for x in [3,9,388,396]:line([(x,0),(x,260)],thread,2.8)
 for y in [3,248,254]:line([(0,y),(400,y)],thread,2.6)
 for x in range(24,400,40):
  line([(x-20,246),(x,232),(x+20,246)],thread,2)
  oval(x,241,2,2,cream)
 for x in [59,340]:
  sprig(x,239,.99,-.18,thread,'#b48d51')
  flower(x-6,177,13,6,.1,(thread,'#a48343',cream))
 for x in [28,372]:
  for y in range(24,150,24):flower(x,y,7,5,.2,(thread,'#b48749',cream))
 for x in range(66,353,67):
  sprig(x,44,.43,.49,thread,'#b48d51')
 finish('Laurel',600,390,(np.array(im)[:,:,0].astype(float)-60)/240,179,4)
 start(240,60,3,'#38402c')
 for x in range(20,240,40):
  line([(x-20,24),(x,43),(x+20,24)],thread,2.2)
  flower(x,22,11,5,.4,(thread,'#a98240',cream))
 for y in (4,9,51,56):line([(0,y),(240,y)],thread,2.4)
 finish('Filigree',360,90,0,165,4)
if sys.argv[-1]=='Amber':amber()
