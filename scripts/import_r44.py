"""P13A.4 - Blender 5.3, GPL-2.0. Convert the FlightGear R44 AC3D subset to glTF."""
from pathlib import Path
import bpy, math, re, zipfile, numpy as np
from mathutils import Vector,Matrix
from collections import defaultdict
from datetime import date
cache=Path('.cache')
out=Path('runtime/vehicles')
archive=zipfile.ZipFile(cache/'R44.zip')
used=set()
def data(path):
    used.add(path)
    return archive.read('R44-master/'+path)
def read(path):return data(path).decode('latin1')
def vec(line):return Vector(tuple(map(float,line.split())))
def xyz(x,y,z):return Vector((-x,z,y))
def offset(x,y,z):return Vector((-x-2.65,-y,z+1.64))
def rot(angle,axis='Z'):return Matrix.Rotation(math.radians(angle),3,axis)
def field(s,key,default=''):
    m=re.search('^'+key+' (.*)',s,re.M)
    return m[1].strip().strip('"') if m else default
def value(s,key):
    m=re.search('<'+key+'>([^<]+)',s)
    return float(m[1]) if m else 0
def component(mesh,position,turn=Matrix.Identity(3),part='body'):
    for block in read(mesh).split('OBJECT poly')[1:]:
        name=field(block,'name')
        if not name or name.startswith(('Remove','propblur','propdisc','intvit','vitre')):continue
        if 'numvert ' not in block:continue
        group=part
        for suffix,door in [('AD','FL'),('AG','FR'),('BD','RL'),('BG','RR')]:
            if name in ['porte'+suffix,'intporte'+suffix,'window'+door]:group='door'+door
        tex=field(block,'texture')
        path=str(Path(mesh).parent/tex).replace('\\','/') if tex else ''
        if path=='Models/texture.png':path='Models/Liveries/Astro.png'
        if name.startswith('window') or name=='windshield':path='glass'
        if name in ['patins','echappe','protection','pate']:path='steel'
        if name in ['greenlight','redlight','verrelampe']:path=name
        if path not in ['glass','steel','greenlight','redlight','verrelampe'] and 'R44-master/'+path not in archive.namelist():path='trim'
        if lite and '/Instruments/' in mesh:continue
        if lite and part=='body' and mesh.endswith('/panel.ac') and name not in ['panel','Yoke','Yokeshaft']:continue
        rows=block.split('numvert ')[1].splitlines()
        loc=vec(field(block,'loc','0 0 0'))
        verts,faces,uvs,materials=groups[group]
        base=len(verts)
        for row in rows[1:int(rows[0])+1]:verts.append(position+turn@xyz(*(vec(row)+loc)))
        for face in block.split('refs ')[1:]:
            lines=face.splitlines()
            if int(lines[0])<3:continue
            corners=[line.split() for line in lines[1:int(lines[0])+1]]
            faces.append([base+int(c[0]) for c in corners])
            uvs.extend([(float(c[1]),float(c[2])) for c in corners])
            materials.append(path)
def material(path):
    if path in palette:return palette[path]
    m=bpy.data.materials.new('Cristal' if path=='glass' else Path(path).stem)
    m.use_nodes=True
    m.use_backface_culling=False
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value=.53
    if path.endswith('.png'):
        f=(cache/'r44-images'/path)
        f.parent.mkdir(parents=True,exist_ok=True)
        f.write_bytes(data(path))
        im=bpy.data.images.load(str(f.resolve()))
        size=512 if lite else (2048 if path.endswith('Astro.png') else 1024)
        if max(im.size)>size:im.scale(size,size)
        if path.endswith('Astro.png'):
            pixels=np.empty(len(im.pixels),dtype=np.float32)
            im.pixels.foreach_get(pixels)
            rgb=pixels.reshape(-1,4)[:,:3]
            mask=rgb[:,0]>.31
            rgb[mask]=np.clip(rgb[mask]*1.45,0,1)
            rgb[~mask]*=[1,1.35,1.85]
            im.pixels.foreach_set(pixels)
            p.inputs['Roughness'].default_value=.24
            p.inputs['Metallic'].default_value=.12
        im.pack()
        node=m.node_tree.nodes.new('ShaderNodeTexImage')
        node.image=im
        m.node_tree.links.new(node.outputs[0],p.inputs[0])
    else:
        p.inputs[0].default_value=(*{'steel':(.09,.11,.14),'greenlight':(.02,.6,.1),'redlight':(.8,.025,.01),'verrelampe':(.96,.94,.78),'glass':(.12,.23,.32)}.get(path,(.055,.06,.07)),1)
        if path=='glass':
            p.inputs['Alpha'].default_value=.23
            p.inputs['Roughness'].default_value=.11
            m.surface_render_method='BLENDED'
        if path=='steel':p.inputs['Metallic'].default_value=.7
    palette[path]=m
    return m
for lite in [False,True]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    groups=defaultdict(lambda:([],[],[],[]))
    palette={}
    zero=offset(0,0,0)
    component('Models/r44.ac',zero)
    component('Models/Interior/interior.ac',zero)
    for x,z in [(-3.405,-.663),(-2.594,-.617)]:
        for y in [-.25,.25]:component('Models/Interior/seat/seat.ac',offset(x,y,z))
    panel=offset(-4.098,0,-.668)
    component('Models/Interior/Panel/panel.ac',panel)
    if not lite:
        xml=re.sub('<!--.*?-->','',read('Models/Interior/Panel/panel.xml'),flags=re.S)
        for sub in re.findall('<model>(.*?)</model>',xml,re.S):
            link=re.search('<path>Aircraft/R44/(Models/Interior/Panel/Instruments/[^<]+)',sub)
            if not link:continue
            target=link[1]
            if 'R44-master/'+target not in archive.namelist():continue
            ac=re.search('<path>([^<]+.ac)</path>',read(target))
            if not ac:continue
            path=str(Path(target).parent/ac[1]).replace('\\','/')
            if 'R44-master/'+path not in archive.namelist():continue
            delta=offset(*(value(sub,a+'-m') for a in 'xyz'))-zero
            component(path,panel+delta,rot(value(sub,'pitch-deg'),'Y'))
    pivots={'body':Vector((0,0,0))}
    for label,folder,org,trans,shift in [('rotorMain','MainRotor',offset(-2.218,0,1.41),rot(0),.195),('rotorTail','TailRotor',offset(3.609,-.247,.395),rot(-90,'X'),.115)]:
        pivots[label]=org
        component('Models/'+folder+'/'+folder.lower()+'.ac',org,trans,label)
        for angle in [0,180]:
            component('Models/'+folder+'/blade.ac',org+trans@Vector((0,0,shift)),trans@rot(angle),label)
    for end in ['L','R']:
        side=-1 if end=='L' else 1
        pivots['doorF'+end]=offset(-3.795,side*.607,-.603)
        pivots['doorR'+end]=offset(-3.181,side*.646,-.726)
    for group,(verts,faces,uvs,materials) in groups.items():
        mesh=bpy.data.meshes.new(group)
        mesh.from_pydata([v-pivots[group] for v in verts],[],faces)
        uv=mesh.uv_layers.new()
        uv.data.foreach_set('uv',np.array(uvs,dtype=np.float32).ravel())
        names=list(dict.fromkeys(materials))
        for path in names:mesh.materials.append(material(path))
        for poly,mat in zip(mesh.polygons,materials):
            poly.material_index=names.index(mat)
            poly.use_smooth=True
        mesh.update()
        mesh.set_sharp_from_angle(angle=math.radians(46))
        obj=bpy.data.objects.new(group,mesh)
        bpy.context.collection.objects.link(obj)
        obj.location=pivots[group]
        if lite and len(faces)>200:
            mod=obj.modifiers.new('LOD','DECIMATE')
            mod.ratio=.32 if group.startswith('rotor') else .66
        print('CHECK',group,len(faces))
    dest=out/('heli-lite.glb' if lite else 'heli.glb')
    bpy.ops.export_scene.gltf(filepath=str(dest.resolve()),export_format='GLB',export_apply=True,export_image_format='JPEG',export_jpeg_quality=91,export_animations=False,export_copyright='FlightGear R44 - Emmanuel Baranger, Paju1986, Guillaume Bacon et al. GPL-2.0. Adapted for Lago Ranco 3D.')
import tarfile,io
with tarfile.open(out/'R44-source.tar.gz','w:gz') as package:
    def put(name,b):
        info=tarfile.TarInfo(name)
        info.size=len(b)
        package.addfile(info,io.BytesIO(b))
    for path in sorted(used|{'COPYING','README.txt','Models/Liveries/Readme.txt','Models/main.xml','Models/Interior/interior.xml','Models/Interior/seat/4seats.xml','Models/MainRotor/mainrotor.xml','Models/TailRotor/tailrotor.xml'}):
        put('R44-master/'+path,data(path))
    package.add(__file__,'import_r44.py')
    put('BUILD.txt',f'{date.today()} Lago Ranco 3D. Modified axes, pivots, livery, PBR, static instruments and LOD. GPL-2.0. Extract, compress R44-master (include the folder) into .cache/R44.zip, create runtime/vehicles and run Blender 5.3 -b -P import_r44.py.'.encode())

