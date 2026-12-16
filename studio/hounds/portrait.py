"""Render the current models together from their shared Blender source. Run in background only."""
import bpy
from pathlib import Path
from mathutils import Vector
from math import sin, cos, tau, radians
import random
if not bpy.app.background:raise RuntimeError('Use the saved file in a separate Blender process')
root=Path(__file__).resolve().parents[2]
scene=bpy.context.scene
random.seed(64)
rig=scene.objects['Hound']
for key,x,y,angle,size,f in [('Ash',-2.03,.14,44,.89,12),('Briar',1.99,.29,-38,1,52),('Moon',.09,-.26,-22,1.16,42)]:
    obj=scene.objects[key]
    obj.hide_set(False);obj.hide_render=False
    scene.frame_set(f)
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.modifier_apply(modifier='Skin')
    obj.parent=None
    obj.location=(x,y,.012)
    obj.rotation_euler[2]=radians(angle)
    obj.scale=(size,)*3
def mat(name,rgb,rough,metal=0,glow=0):
    m=bpy.data.materials.new(name);m.use_nodes=True
    t=m.node_tree
    shader=t.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*rgb,1)
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=rough
    if glow:
        shader.inputs['Emission Color'].default_value=(*rgb,1)
        shader.inputs['Emission Strength'].default_value=glow
    else:
        noise=t.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=56
        coord=t.nodes.new('ShaderNodeTexCoord')
        t.links.new(coord.outputs['Object'],noise.inputs['Vector'])
        bump=t.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.35;bump.inputs['Distance'].default_value=.039
        t.links.new(noise.outputs['Fac'],bump.inputs['Height'])
        t.links.new(bump.outputs[0],shader.inputs['Normal'])
    return m
stone=mat('Slate',(.023,.025,.033),.451,.33)
metal=mat('Aged gold',(.463,.259,.102),.38,.786)
ember=mat('Embers',(1,.287,.07),.4,0,6)
for r,z,m in [(81,-.164,stone),(3.51,-.101,metal),(3.482,-.094,stone)]:
    bpy.ops.mesh.primitive_cylinder_add(vertices=180,radius=r,depth=.18,location=(0,0,z))
    bpy.context.object.data.materials.append(m)
for r in (1.47,1.52,2.87,3.06,3.098,3.257,3.39):
    bpy.ops.mesh.primitive_torus_add(major_segments=144,minor_segments=6,major_radius=r,minor_radius=.009,location=(0,0,-.004))
    bpy.context.object.data.materials.append(metal)
for i in range(72):
    a=tau*i/72
    bpy.ops.mesh.primitive_cube_add(size=1,location=(2.96*cos(a),2.96*sin(a),-.003))
    m=bpy.context.object
    m.scale=(.181 if i%6==0 else .079,.022,.007)
    m.rotation_euler.z=a
    m.data.materials.append(metal)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1)
spark=bpy.context.object
spark.data.materials.append(ember)
for i in range(145):
    obj=spark.copy();scene.collection.objects.link(obj)
    obj.scale=(random.uniform(.002,.009),)*3
    obj.location=(random.uniform(-5,5),random.uniform(2.3,5),random.uniform(0,2.4))
spark.hide_render=True
for name,loc,energy in [('Vault',(-3,-5,5.4),465),('Torches',(3.2,1.89,2.71),573),('Starlight',(-2.9,1.98,2.93),399),('Bounce',(2,-4,2.7),217)]:
    lamp=scene.objects[name]
    lamp.location=loc
    lamp.rotation_euler=(Vector((0,0,.65))-lamp.location).to_track_quat('-Z','Y').to_euler()
    lamp.data.energy=energy
    lamp.visible_glossy=False
cam=scene.camera
cam.location=(0,-9.35,3.31)
cam.rotation_euler=(Vector((0,0,.925))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=52
scene.view_settings.look='AgX - Medium High Contrast'
scene.render.resolution_x=1920
scene.render.resolution_y=900
scene.cycles.samples=18
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.quality=96
scene.render.filepath=str(root/'screenshots'/'hounds.jpg')
bpy.ops.render.render(write_still=True)

