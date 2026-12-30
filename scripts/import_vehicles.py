import bpy,json,struct,math
from pathlib import Path
import numpy as np
from mathutils import Vector,Matrix
cache=Path('.cache').resolve()
def read(f,lod):
    b=f.read_bytes()
    s=struct.unpack_from('<I',b,12)[0]
    d=json.loads(b[20:20+s])
    if 'MSFT_lod' in d.get('extensionsUsed',[]):
        for n in d['nodes']:
            ids=n.get('extensions',{}).pop('MSFT_lod',{}).get('ids')
            if ids:
                level=lod
                if lod==1 and ('.interior' in n['name'] or '.wheel.' in n['name']):level=0
                if level:n['mesh']=d['nodes'][ids[min(level,len(ids))-1]]['mesh']
        d['extensionsUsed'].remove('MSFT_lod')
        f=cache/'extract.glb'
        h=json.dumps(d).encode()
        h+=b' '*(-len(h)%4)
        f.write_bytes(b[:8]+struct.pack('<II',len(b)+len(h)-s,len(h))+b'JSON'+h+b[20+s:])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(f),import_pack_images=True)
    return d
def bounds(objs):
    v=np.array([list(o.matrix_world@Vector(p)) for o in objs for p in o.bound_box])
    return v.min(0),v.max(0)
def chain(o):return (chain(o.parent)+'/' if o.parent else '')+o.name
cars={'sedan':'evsedan24','suv':'suv90','hatch':'hatch79','bike':'b56b81','moto':'290e77','pickup':'6c48c9'}
def source(k):
    v=cars[k]
    return next((cache/'p13').glob('*/out/'+v+'/*.glb')) if k in ['suv','sedan','hatch'] else cache/(v+'.glb')

import bmesh,re
import sys
for k in (sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else cars):
 for lod in [1,2]:
    d=read(source(k),lod)
    if k=='bike':
        # La fuente está aparcada con todo el conjunto inclinado. Quitar solo
        # ese giro antes de medir las ruedas, sin tocar los nodos descendientes.
        stand=next(o for o in bpy.context.scene.objects if o.name.startswith('BikeRoot_Group'))
        stand.rotation_mode='QUATERNION'
        stand.rotation_quaternion.identity()
        bpy.context.view_layer.update()
    groups={}
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH' and not re.search(r'\.L[123](?:\.|$)',o.name)]
    rot=Matrix.Rotation({'bike':math.pi/2,'pickup':math.pi,'moto':math.pi}.get(k,-math.pi/2),4,'Z')
    lo,hi=bounds(meshes)
    scale={'pickup':4.94,'moto':2.11}.get(k,hi[0]-lo[0])/(hi[0]-lo[0])
    print('CHECK',k,lod,(hi-lo)*scale, [m.name for m in bpy.data.materials if any(n in m.name.lower() for n in ['paint','glass','windshield'])])
    offset=Vector(((lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2]))
    transform=rot@Matrix.Scale(scale,4)@Matrix.Translation(-offset)
    names={o:chain(o) for o in meshes}
    for o in meshes:
        name=names[o]
        mat=o.data.copy() if o.data.users>1 else o.data
        matrix=o.matrix_world.copy()
        o.parent=None
        o.matrix_world=Matrix.Identity(4)
        o.data=mat
        mat.transform(transform@matrix)
        mat.update()
        label='body'
        if '.door.left' in name or (k=='pickup' and '/Door' in name and '_left' in name):label='doorFL'
        if k=='bike' and re.search('/Crank(Left|Right|Gear)',name):label='crank'
        if '.wheel.' in name:label='wheel'+('F' if 'front' in name else 'R')+('L' if 'left' in name else 'R')
        if 'Wheel_' in name and k=='pickup':label='wheel'+name.split('Wheel_')[1][:2]
        if 'WheelFront' in name:label='wheelF'
        if 'WheelRear' in name:label='wheelR'
        if k=='bike':
            if '/FrontSuspension_Group' in name and label!='wheelF':label='fork'
            if '/pedal_left' in name:label='pedalL'
            if '/pedal_right' in name:label='pedalR'
        if '.steering' in name or 'Steering_wheel' in name:label='steering'
        if k=='moto' and 'Wheels_0' not in name:
            # Separar islas completas de horquilla y manillar sin cortar caras ni UV.
            bm=bmesh.new()
            bm.from_mesh(mat)
            seams={}
            for v in bm.verts:
                seams.setdefault(v.co.to_tuple(5),[]).append(v)
            pending=set(bm.verts)
            front=set()
            while pending:
                stack=[pending.pop()]
                island=set(stack)
                while stack:
                    v=stack.pop()
                    for u in seams[v.co.to_tuple(5)]+[edge.other_vert(v) for edge in v.link_edges]:
                        if u in pending:
                            pending.remove(u)
                            island.add(u)
                            stack.append(u)
                low=min(v.co.x for v in island)
                high=max(v.co.z for v in island)
                if low>.19 or (low>.13 and high>1.1):
                    front.update(island)
            bm.verts.index_update()
            take={v.index for v in front}
            other=o.copy()
            other.data=mat.copy()
            bpy.context.collection.objects.link(other)
            otherbm=bm.copy()
            bmesh.ops.delete(otherbm,geom=[v for v in otherbm.verts if v.index not in take],context='VERTS')
            otherbm.to_mesh(other.data)
            otherbm.free()
            bmesh.ops.delete(bm,geom=list(front),context='VERTS')
            bm.to_mesh(mat)
            bm.free()
            groups.setdefault('fork',[]).append(other)
        if 'Wheels_0' in name:
            other=o.copy()
            other.data=mat.copy()
            bpy.context.collection.objects.link(other)
            for wheel,sign in [(other,-1),(o,1)]:
                bm=bmesh.new()
                bm.from_mesh(wheel.data)
                bmesh.ops.delete(bm,geom=[v for v in bm.verts if sign*v.co.x<0],context='VERTS')
                bm.to_mesh(wheel.data)
                bm.free()
            groups['wheelR']=[other]
            label='wheelF'
        groups.setdefault(label,[]).append(o)
    for m in bpy.data.materials:
        if k=='bike':
            p=m.node_tree.nodes.get('Principled BSDF').inputs
            name=m.name.split('_')[0]
            metal=name in ['Frame','Cassette','Chain','Metal','Crankset','Brakes','Cage','DerailleurRear','DerailleurFront']
            color={'Frame':(.025,.23,.29),'Bottle':(.83,.24,.04),'Wheels':(.017,.021,.024),'Saddle':(.036,.023,.017)}.get(name,(.24,.26,.27) if metal else (.012,.014,.017))
            p['Base Color'].default_value=(*color,1)
            p['Metallic'].default_value=.68 if metal else 0
            p['Roughness'].default_value=.28 if metal else .72
        if 'glass' in m.name.lower():
            m.use_nodes=True
            nodes=m.node_tree.nodes
            nodes.clear()
            p=nodes.new('ShaderNodeBsdfPrincipled')
            m.node_tree.links.new(p.outputs[0],nodes.new('ShaderNodeOutputMaterial').inputs[0])
            p.inputs['Base Color'].default_value=(.17,.27,.31,1)
            p.inputs['Alpha'].default_value=.23
            p.inputs['Roughness'].default_value=.12
            m.surface_render_method='BLENDED'
            m.name='Cristal'
    for im in bpy.data.images:
        limit=1024 if lod==1 else 256
        if max(im.size)>limit:
            im.scale(*(max(1,round(s*limit/max(im.size))) for s in im.size))
            im.pack()
    palette={}
    keep=[]
    for label,objs in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:o.select_set(True)
        o=objs[0]
        bpy.context.view_layer.objects.active=o
        if len(objs)>1:bpy.ops.object.join()
        o.name=label
        if label!='body':
            bpy.context.view_layer.update()
            a,b=bounds([o])
            center=Vector((a+b)/2)
            if label=='doorFL':
                center.x=float(b[0])-.055
                center.y=float(b[1])-.08
            o.data.transform(Matrix.Translation(-center))
            o.location=center
        if k=='bike' or (lod==2 and k in ['moto','pickup']):
            mod=o.modifiers.new('LOD','DECIMATE')
            mod.ratio=(.24 if lod==1 else .055) if k=='bike' else .5
        if k in ['sedan','suv','hatch','bike']:
            mesh=o.data
            colors=mesh.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='CORNER')
            rgba=np.ones((len(mesh.loops),4),dtype=np.float32)
            slots={}
            for i,m in enumerate(list(mesh.materials)):
                if not m or not m.node_tree or m.name.startswith('Cristal') or '.paint' in m.name:continue
                shader=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
                if not shader or any(s.is_linked for s in shader.inputs):continue
                inputs=shader.inputs
                if inputs['Alpha'].default_value<1:continue
                metal=inputs['Metallic'].default_value>.45
                rough=inputs['Roughness'].default_value
                key=(metal,round(rough*(1 if lod==2 else 3)))
                if key not in palette:
                    batch=bpy.data.materials.new('Finish'+str(key))
                    batch.use_nodes=True
                    bs=batch.node_tree.nodes.get('Principled BSDF')
                    bs.inputs['Base Color'].default_value=(1,1,1,1)
                    bs.inputs['Metallic'].default_value=.8 if metal else 0
                    bs.inputs['Roughness'].default_value=max(.2,min(.85,rough))
                    palette[key]=batch
                batch=palette[key]
                index=mesh.materials.find(batch.name)
                if index<0:
                    index=len(mesh.materials)
                    mesh.materials.append(batch)
                slots[i]=(index,tuple(inputs['Base Color'].default_value))
            for face in mesh.polygons:
                if face.material_index in slots:
                    idx,tint=slots[face.material_index]
                    rgba[face.loop_start:face.loop_start+face.loop_total]=tint
                    face.material_index=idx
            colors.data.foreach_set('color',rgba.ravel())
            mesh.color_attributes.active_color=colors
        keep.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in keep:o.select_set(True)
    path=Path('runtime/vehicles')/(k+('-lite' if lod==2 else '')+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(path.resolve()),export_format='GLB',use_selection=True,export_vertex_color='ACTIVE',export_animations=False,export_apply=True,export_copyright=json.dumps(d['asset'].get('extras','mcfletch CC0')),export_image_format='AUTO',export_jpeg_quality=83)

