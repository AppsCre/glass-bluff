import sys,json,numpy as np
from pathlib import Path
from mathutils.bvhtree import BVHTree
out={}
for test in json.load(open(sys.argv[-1])):
 parts=test['parts']
 for p in parts:
  p['pos']=np.array(p['pos']).reshape(-1,3)
  p['indices']=np.array(p['indices']).reshape(-1,3).tolist()
 hits={}
 for index,frame in enumerate(test['frames']):
  trees={}
  for p,m in zip(parts,frame):
   mat=np.array(m).reshape(4,4)
   points=p['pos']@mat[:3,:3]+mat[3,:3]
   p['world']=points
   p['low']=points.min(axis=0);p['high']=points.max(axis=0)
  def bvh(p):
   if p['name'] not in trees:trees[p['name']]=BVHTree.FromPolygons(p['world'].tolist(),p['indices'],all_triangles=True)
   return trees[p['name']]
  for a in parts:
   if a['kind'] not in ['leg','prop']:continue
   for c in parts:
    if c['kind']!='sleeve' and not(c['kind']=='coat' and a['kind']=='prop'):continue
    if (a['high']<c['low']).any() or (a['low']>c['high']).any():continue
    if bvh(a).overlap(bvh(c)):hits.setdefault(a['name']+' / '+c['name'],[]).append(index)
 out[test['id']]={'frames':len(test['frames']),'intersections':hits}
 print(test['id'],{k:len(v) for k,v in hits.items()})
Path('evidence/collection/fitting.json').write_text(json.dumps(out,indent=2))
