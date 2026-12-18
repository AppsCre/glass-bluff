from PIL import Image
from pathlib import Path
d=Path(__file__).resolve().parents[1]/'evidence/collection'
groups=[
 ['plum-cobalt-start','amber-plum-fade-five-reverse','plum-cobalt-caught','amber-plum-fade-returned-reverse'],
 ['cobalt-plum-start','cobalt-plum-fade-five','cobalt-plum-caught','cobalt-plum-fade-returned'],
 ['amber-cobalt-start','amber-plum-fade-five','amber-cobalt-caught','amber-plum-fade-returned']]
im=Image.new('RGB',(4*128,3*158),'#152326')
for i,samples in enumerate(groups):
 for j,id in enumerate(samples):
  a=Image.open(d/(id+'.jpg'));assert a.size==(1280,760)
  im.paste(a.crop((1088,0,1212,154)),(128*j+2,158*i+2))
im.save(d/'portraits.png')
