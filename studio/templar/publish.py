"""Export a full costume library, then save a well-lit editable Blender scene."""
import bpy
from mathutils import Vector
from math import radians

def export(rig,sc,src,root):
    out=root/'assets'/'models'
    out.mkdir(parents=True,exist_ok=True)
    for obj in sc.objects:obj.select_set(True)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.export_scene.gltf(filepath=str(out/'templar.glb'),export_format='GLB',
        use_selection=True,export_animation_mode='ACTIONS',export_animations=True,export_force_sampling=True,
        export_anim_single_armature=True,export_tangents=True,export_yup=True,
        export_extras=False,export_optimize_animation_size=True)
    # An import-ready version of the dressed character for other engines.
    for key in ('Cowl','Baldric'):
        sc.objects[key].select_set(False)
    bpy.ops.export_scene.gltf(filepath=str(src/'Templar.glb'),export_format='GLB',
        use_selection=True,export_animation_mode='ACTIONS',export_animations=True,export_force_sampling=True,
        export_anim_single_armature=True,export_tangents=True,export_yup=True,
        export_extras=False,export_optimize_animation_size=True)
    for obj in sc.objects:obj.select_set(False)
    for key in ('Cowl','Baldric'):
        obj=sc.objects[key];obj.hide_set(True);obj.hide_render=True
    def aim(obj,loc,z):
        obj.location=loc
        obj.rotation_euler=(Vector((0,0,z))-obj.location).to_track_quat('-Z','Y').to_euler()
    def lamp(name,loc,power,color,width):
        bulb=bpy.data.lights.new(name,'AREA')
        bulb.energy=power;bulb.size=width;bulb.color=color
        obj=bpy.data.objects.new(name,bulb);sc.collection.objects.link(obj)
        aim(obj,loc,1.2)
    lamp('Window',(-2,-2.4,3.5),240,(.77,.89,1),2.5)
    lamp('Rim',(1.9,.8,2.79),340,(1,.48,.21),1.28)
    lamp('Bounce',(1,-3,1.43),64,(1,.79,.58),2.2)
    world=sc.world=bpy.data.worlds.new('Vesper')
    world.color=(.044,.051,.063)
    cam=bpy.data.objects.new('Portrait',bpy.data.cameras.new('Portrait'))
    sc.collection.objects.link(cam);sc.camera=cam;cam.data.lens=66
    aim(cam,(-2.22,-4.65,2.02),1.03)
    sc.render.resolution_x=1200;sc.render.resolution_y=1360
    sc.render.resolution_percentage=100
    sc.render.engine='CYCLES';sc.cycles.samples=8
    sc.render.filepath='//preview.png'
    rig.select_set(True);bpy.context.view_layer.objects.active=rig
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.overlay.show_overlays=False
                space.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
                space.region_3d.view_location=(0,0,1.06)
                space.region_3d.view_distance=3.18
                space.shading.color_type='MATERIAL'
                space.shading.light='STUDIO'
                space.shading.show_cavity=True
                space.shading.cavity_type='BOTH'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(src/'Templar.blend'),compress=True)
    print('Finished Vesper knight')
