"""P13A.4 - accessory only. Pilot Seat by Pabooklas (CC BY 4.0)."""
import bpy
from mathutils import Matrix,Vector
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path('.cache/310dca.glb').resolve()))
src=next(o for o in bpy.context.scene.objects if o.name.startswith('Belts_'))
bpy.ops.object.select_all(action='DESELECT')
for a,h in [(.755,.977),(-.056,1.023)]:
    for b in [-.25,.25]:
        o=src.copy()
        o.data=src.data.copy()
        o.parent=None
        o.matrix_world=Matrix.Identity(4)
        bpy.context.collection.objects.link(o)
        o.data.transform(src.matrix_world)
        for v in o.data.vertices:
            x,y,z=v.co
            v.co=(a-.64*y-.14*(z-.52)+.052,.61*x+b,h-.17+.70*(z-.52))
        o.select_set(True)
        bpy.context.view_layer.objects.active=o
bpy.ops.object.join()
o.name='harness'
m=o.modifiers.new('mobile','DECIMATE')
m.ratio=.34
for im in bpy.data.images:
    if max(im.size)>512:
        im.scale(512,512)
        im.pack()
bpy.ops.export_scene.gltf(filepath=str(Path('runtime/vehicles/harness.glb').resolve()),export_format='GLB',use_selection=True,export_apply=True,export_animations=False,export_copyright='Pilot Seat - Pabooklas CC BY 4.0, belts adapted to R44')

