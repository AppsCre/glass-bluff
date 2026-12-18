from PIL import Image, ImageOps
from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parents[1]/'evidence')
def plate(name,files,w,h,c):
 out=Image.new('RGB',(w*len(files),h),c)
 for i,f in enumerate(files):
  im=Image.open(f).convert('RGBA');im.thumbnail((w,h))
  out.paste(im,(i*w+(w-im.width)//2,(h-im.height)//2),im)
 out.save(name+'.jpg',quality=95)
a=Image.open('../../Porcelain figurines etc/inspo.png');a.crop((90,0,690,1000)).save('/tmp/pearA.png')
plate('01-form',['/tmp/pearA.png']+['clay%d.png'%i for i in range(4)],320,450,'#515658')
plate('02-wardrobe',['view%d.png'%i for i in range(4)],530,740,'#d1c7b4')
plate('03-commit',['pose%d.png'%i for i in range(4)],530,660,'#162d30')
plate('04-craft',['cameo.png','cloth.png','grip.png','prop0.png','prop1.png'],480,560,'#bcae9b')
plate('05-portrait',['hero.png'],1152,1440,'#13292b')
