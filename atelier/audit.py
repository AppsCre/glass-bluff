"""Verify the actual deliverables, including the action on the saved scene."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy as b, numpy as np,json,hashlib
from mathutils.bvhtree import BVHTree
D=Path(__file__).parent.resolve()
def digest(o):
 h=hashlib.sha256()
 for data,k,n,t in [(o.data.vertices,'co',3,'float32'),(o.data.loops,'vertex_index',1,'int32')]:
  a=np.empty(n*len(data),dtype=t);data.foreach_get(k,a);h.update(a.tobytes())
 return h.hexdigest()
def bvh(o):
 o=o.evaluated_get(b.context.evaluated_depsgraph_get());m=o.matrix_world;return BVHTree.FromPolygons([m@v.co for v in o.data.vertices],[f.vertices[:] for f in o.data.polygons])
def role(joint):return [o for o in arm.children if o.parent_bone in joint]
records={};poses=[]
for guest in ['Pear','Plum','Cobalt','Amber']:
 b.ops.wm.open_mainfile(filepath=str(D/(guest+'.blend')))
 sc=b.context.scene;arm=b.data.objects['Portraitist'];assert len(b.data.armatures)==1
 mats={o.name:digest(o) for o in arm.children if o.users_collection[0].name in ('Body','Props','Hands') or o.name=='Chest_Velvet'}
 rig=[(p.name,p.parent.name if p.parent else '',tuple(p.head_local),tuple(p.tail_local)) for p in arm.data.bones]
 if guest=='Pear':ref=mats;rest=rig
 assert ref==mats and rest==rig
 if guest=="Pear":
  poses.append(np.array([[list(row) for p in arm.pose.bones for row in p.matrix] for f in range(157) if sc.frame_set(f) is None]))
  continue
 pose=[];hits={}
 for f in range(157):
  sc.frame_set(f)
  pose.append([list(row) for p in arm.pose.bones for row in p.matrix])
  c=role(['ElbowL','ElbowR','ArmL','ArmR'])
  legs=role(['ThighL','ThighR','KneeL','KneeR'])
  glass=role(['GlassOrigin','Grip'])
  outfits=[o for o in arm.children if o.users_collection[0].name in ('Coats','Collars')]
  trees={}
  def tree(o):
   if o.name not in trees:trees[o.name]=bvh(o)
   return trees[o.name]
  for a in glass+legs:
   for o in outfits if a in glass else c:
    if (o.matrix_world.translation-a.matrix_world.translation).length>2:continue
    if tree(o).overlap(tree(a)):hits.setdefault(a.name+' / '+o.name,[]).append(f)
 pose=np.array(pose);poses.append(pose)
 assert np.ptp(pose,axis=0).max()>.25 and np.max(np.abs(poses[0]-pose))<1e-5
 record=dict(bones=len(rig),sharedMeshes=len(mats),action=arm.animation_data.action.name,frames=len(pose),maxPoseDifference=float(np.max(np.abs(poses[0]-pose))),intersections=hits)
 records[guest]=record
 print(guest,record,flush=True)
(D.parent/'evidence/collection/blender.json').write_text(json.dumps(records,indent=2))
