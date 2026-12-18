"""Tailor the hand-side cuff only, in the approved elbow's rest coordinates."""
from math import *
def fit(o):
 if o.parent_bone!='ElbowL':return
 for v in o.data.vertices:
  x,y,z=v.co/.0025;x-=84
  angle=atan2(y,x)
  def sector(deg,span):
   c=cos(radians(span))
   u=min(1,max(0,(cos(angle-radians(deg))-c)/(1-c)*1.9))
   return u*u*(3-2*u)
  inner=sector(-103,92)
  outside=sector(15,56)
  bottom=206+36*inner+58*outside+16*sector(-34,34)
  if 'Brocade' in o.name or 'Lace' in o.name or 'Galloon' in o.name and not o.name.startswith(('Cobalt','Amber')):
   floor=206
  else:floor=211
  w=max(0,min(1,(288-z)/(288-floor)))
  r=1-.20*outside-.09*inner
  v.co=((84+x*r)*.0025,y*r*.0025,(z+(bottom-floor)*w)*.0025)
 o.data.update()
