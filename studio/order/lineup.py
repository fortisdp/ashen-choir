"""Build an independent display scene with one editable armature per actor."""
import sys, bpy
from pathlib import Path
from mathutils import Vector
from math import radians
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root))
from export import looks,choose
if not bpy.app.background:raise RuntimeError('Use Blender in background mode')
sc=bpy.context.scene
src=sc.objects['Keeper']
sc.name='Vesper | Four travellers'
choose(sc,-1)
def fabric(name,dye):
    mat=bpy.data.materials['Charcoal'].copy()
    mat.name=name
    t=mat.node_tree
    sh=t.nodes.get('Principled BSDF')
    col=sh.inputs['Base Color']
    tex=col.links[0].from_socket
    mult=t.nodes.new('ShaderNodeMixRGB')
    mult.blend_type='MULTIPLY'
    mult.inputs[0].default_value=1.
    mult.inputs[2].default_value=(*dye,1)
    mult.location=(-295,332)
    t.links.new(tex,mult.inputs[1])
    t.links.new(mult.outputs['Color'],col)
    mat.diffuse_color=(*(c*.066 for c in dye),1)
    return mat
travellers=[
 ('Keeper',(-1.96,.125,0),14,(1,1,1),None),
 ('Sparrow',(-.628,-.156,0),-14,(.865,.891,1),(.43,2.85,1.63)),
 ('Augur',(.655,.08,0),-19,(.985,.974,1.064),(1.81,.82,3.48)),
 ('Lyra',(1.99,-.027,0),-17,(.857,.874,1.015),(.58,2.06,3.18))]
for i,(name,location,yaw,scale,dye) in enumerate(travellers):
    collection=bpy.data.collections.new(name)
    sc.collection.children.link(collection)
    rig=src.copy()
    rig.data=src.data.copy()
    rig.name=name+' • Rig'
    collection.objects.link(rig)
    rig.location=location
    rig.scale=scale
    rig.rotation_euler.z=radians(yaw)
    rig.animation_data.action=bpy.data.actions['Idle']
    garment=fabric(name+' • Mantle',dye) if dye else None
    for part in sorted(looks[i]):
        obj=sc.objects[part].copy()
        obj.data=obj.data.copy()
        obj.name=name+' • '+part
        collection.objects.link(obj)
        obj.parent=rig
        for mod in obj.modifiers:
            if mod.type=='ARMATURE':mod.object=rig
        obj.hide_render=False
        if garment:
            for slot in obj.material_slots:
                if slot.material.name=='Oxblood':slot.material=garment
                if slot.material.name=='Ember':slot.material=bpy.data.materials['Seaglass' if i!=2 else 'Violet']
    if i==1:
        bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=.0018,depth=1.406)
        cord=bpy.context.object
        cord.name='Sparrow • string at rest'
        for c in list(cord.users_collection):c.objects.unlink(cord)
        collection.objects.link(cord)
        for v in cord.data.vertices:v.co+=Vector((.331,.11,.876))
        cord.parent=rig
        cord.data.materials.append(bpy.data.materials['Sunmetal'])
        cord.vertex_groups.new(name='Hand.L').add(list(range(len(cord.data.vertices))),1,'REPLACE')
        cord.modifiers.new('Skin','ARMATURE').object=rig
# Remove base objects from the derived scene only.
for obj in [src,*list(src.children)]:
    sc.collection.objects.unlink(obj)
bpy.ops.mesh.primitive_plane_add(size=85,location=(0,0,-.006))
floor=bpy.context.object
floor.data.materials.append(bpy.data.materials['Nightsteel'])
for uv in floor.data.uv_layers.active.data:uv.uv*=43
def aim(obj,xyz):
    obj.location=xyz
    obj.rotation_euler=(Vector((0,0,1.022))-obj.location).to_track_quat('-Z','Y').to_euler()
for light in [o for o in sc.objects if o.type=='LIGHT']:
    light.data.energy*=1.92
    light.data.size*=1.37
    light.location*=1.36
    light.visible_glossy=False
cam=sc.camera
cam.data.lens=62
aim(cam,(.24,-10.07,2.35))
sc.render.resolution_x=1920
sc.render.resolution_y=966
sc.render.resolution_percentage=100
sc.cycles.samples=9
sc.world.color=(.023,.026,.037)
sc.render.image_settings.file_format='JPEG'
sc.render.image_settings.quality=96
sc.render.filepath='//Travellers.jpg'
sc.frame_set(17)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.overlay.show_overlays=False
            v.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
            v.region_3d.view_location=(0,0,1)
            v.region_3d.view_distance=5.52
            v.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Travellers.blend'),compress=True)
bpy.ops.render.render(write_still=True)
