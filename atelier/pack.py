# Standard glTF images. Reduce noise costs without extensions or decoder requests.
from PIL import Image
import struct as s,json,io,pathlib
import sys
path=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'apps/client/src/cast/Pear.glb')
b=path.read_bytes();n=s.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);raw=b[28+n:]
images={i['bufferView']:i for i in j['images']}
out=bytearray()
for i,v in enumerate(j['bufferViews']):
 start=v.get('byteOffset',0);a=raw[start:start+v['byteLength']]
 if i in images:
  m=images[i];im=Image.open(io.BytesIO(a)).convert('RGB');buf=io.BytesIO()
  if '-' in m['name']:
   im.thumbnail((768,384));im.quantize(48,dither=0).save(buf,'PNG',optimize=True)
  else:
   im.save(buf,'JPEG',quality=96,subsampling=0,optimize=True);m['mimeType']='image/jpeg'
  a=buf.getvalue()
 v.update(byteOffset=len(out),byteLength=len(a));out+=a;out+=bytes((-len(out))%4)
j['buffers'][0]['byteLength']=len(out)
if j.get('animations'):j['animations'][0]['name']='Pickup_Carry_Plant_Aim_Lower'
h=json.dumps(j,separators=(',',':')).encode();h+=b' '*((-len(h))%4)
path.write_bytes(b'glTF'+s.pack('<III',2,28+len(h)+len(out),len(h))+b'JSON'+h+s.pack('<I',len(out))+b'BIN\0'+out)
