from PIL import Image
import sys
from pathlib import Path
d=Path(__file__).resolve().parents[1]/'evidence/collection'
mode,*names=sys.argv[1:]
w,h=400,580
sheet=Image.new('RGB',(w*3,h*len(names)),'#344448' if mode=='form' else '#1b3032')
for row,n in enumerate(names):
 for i in range(3):
  im=Image.open(d/(n+'-'+mode+str(i)+'.png')).convert('RGBA')
  sheet.paste(im,(w*i,h*row),im)
sheet.save(d/(names[-1]+'-'+mode+'.jpg'),quality=95)
