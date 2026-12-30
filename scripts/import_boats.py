"""Blender 5.3. Originales BoatUS CC BY 4.0 en .cache/<uid[:6]>.glb. Ver credits.txt."""
import bpy,json,struct,math
from pathlib import Path
import numpy as np
from mathutils import Vector,Matrix
cache=Path('.cache').resolve()
def read(f):
    b=f.read_bytes()
    d=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(f),import_pack_images=True)
    return d
import bmesh
def islands(o):
 bm=bmesh.new()
 bm.from_mesh(o.data)
 for v in bm.verts:v.tag=False
 for v in bm.verts:
  if v.tag:continue
  stack=[v];v.tag=True
  for u in stack:
   for e in u.link_edges:
    w=e.other_vert(u)
    if not w.tag:w.tag=True;stack.append(w)
  a=np.array([list(o.matrix_world@u.co) for u in stack])
  yield a.min(0),a.max(0),[u.index for u in stack]
 bm.free()
boats={'sport':'b5fefb','fish':'a349e1','tour':'dccff5'}
for k,uid in boats.items():
 for lite in [True,False]:
  d=read(cache/(uid+'.glb'))
  groups={}
  height={'sport':0,'tour':.43,'fish':-.24}[k]
  matrix=Matrix.Rotation(math.pi/2,4,'Z')@Matrix.Translation((0,0,-height))
  for o in list(bpy.context.scene.objects):
   if o.type!='MESH' or 'Light_032Ray' in o.active_material.name:continue
   m=o.active_material
   if m.name=='Glass':
    nodes=m.node_tree.nodes
    nodes.clear()
    p=nodes.new('ShaderNodeBsdfPrincipled')
    m.node_tree.links.new(p.outputs[0],nodes.new('ShaderNodeOutputMaterial').inputs[0])
    p.inputs['Base Color'].default_value=(.16,.29,.34,1)
    p.inputs['Alpha'].default_value=.19
    p.inputs['Roughness'].default_value=.12
    m.surface_render_method='BLENDED'
    m.name='Cristal'
   labels={}
   for a,b,ix in islands(o):
    label='body'
    if k=='sport' and o.name=='Object_5':
     label='propeller' if a[1]>3.61 and b[2]<-.74 else 'outboard'
    if k=='fish' and a[1]>1.5 and max(abs(a[0]),abs(b[0]))<.43:
     label='propeller' if a[1]>2.23 and b[2]<-.9 else 'outboard'
    if k=='tour' and a[1]>3.55 and max(abs(a[0]),abs(b[0]))<.45:
     label='propeller' if a[1]>4.35 and b[2]<.25 else 'outboard'
    labels.setdefault(label,set()).update(ix)
   for label,ids in labels.items():
    obj=o.copy()
    obj.data=o.data.copy()
    bpy.context.collection.objects.link(obj)
    mat=o.matrix_world.copy()
    obj.parent=None
    obj.matrix_world=Matrix.Identity(4)
    bm=bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.index not in ids],context='VERTS')
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.transform(matrix@mat)
    obj.data.update()
    groups.setdefault(label,[]).append(obj)
  keep=[]
  for label,objs in groups.items():
   bpy.ops.object.select_all(action='DESELECT')
   for o in objs:o.select_set(True)
   o=objs[0]
   bpy.context.view_layer.objects.active=o
   if len(objs)>1:bpy.ops.object.join()
   o.name=label
   if label!='body':
    pivot=Vector(({'sport':-3.76,'tour':-4.45,'fish':-2.33}[k],0,{'sport':-.96,'tour':.11,'fish':-1.04}[k]-height)) if label=='propeller' else Vector(({'sport':-3.22,'tour':-3.96,'fish':-1.74}[k],0,.23))
    o.data.transform(Matrix.Translation(-pivot))
    o.location=pivot
   mod=o.modifiers.new('LOD','DECIMATE')
   mod.ratio=min(1,(16000 if lite else 89000)/{'sport':171270,'fish':112212,'tour':321613}[k])
   keep.append(o)
  for im in bpy.data.images:
   limit=256 if lite else 1024
   if max(im.size)>limit:
    im.scale(*(max(1,round(s*limit/max(im.size))) for s in im.size))
    im.pack()
  bpy.ops.object.select_all(action='DESELECT')
  for o in keep:o.select_set(True)
  path=Path('runtime/vehicles')/(k+('-lite' if lite else '')+'.glb')
  bpy.ops.export_scene.gltf(filepath=str(path.resolve()),export_format='GLB',use_selection=True,export_animations=False,export_apply=True,export_copyright=json.dumps(d['asset']['extras']),export_image_format='AUTO',export_jpeg_quality=86)
  print('CHECK',path,path.stat().st_size,list(groups))

