"""Select a single skin with its rig for each independent GLB file."""
import bpy
from pathlib import Path
from mathutils import Vector

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
names=['Ash','Briar','Moon']
def select(sc,rig,name):
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    bpy.context.view_layer.objects.active=rig
    for key in names:
        obj=sc.objects[key]
        obj.hide_set(key!=name)
        obj.hide_render=key!=name
        obj.select_set(key==name)
def export(sc,rig):
    for name in names:
        select(sc,rig,name)
        bpy.ops.export_scene.gltf(filepath=str(ROOT/'assets'/'models'/(name+'.glb')),export_format='GLB',
            use_selection=True,export_animation_mode='ACTIONS',export_animations=True,export_force_sampling=True,
            export_anim_single_armature=True,export_tangents=True,export_yup=True,export_optimize_animation_size=True)
def publish(sc,rig):
    export(sc,rig)
    select(sc,rig,'Moon')
    def aim(obj,loc,z=.866):
        obj.location=loc
        obj.rotation_euler=(Vector((0,0,z))-obj.location).to_track_quat('-Z','Y').to_euler()
    def lamp(name,loc,power,color,width):
        bulb=bpy.data.lights.new(name,'AREA')
        bulb.energy=power;bulb.size=width;bulb.color=color
        obj=bpy.data.objects.new(name,bulb);sc.collection.objects.link(obj)
        aim(obj,loc)
    lamp('Vault',(-3,-2.7,4.2),284,(.634,.784,1),2.51)
    lamp('Torches',(2.6,.85,2.9),318,(1,.433,.203),1.44)
    lamp('Bounce',(1.38,-3,1.49),82,(1,.875,.698),2.2)
    lamp('Starlight',(-1.55,2.2,2.84),245,(.643,.877,1),1.9)
    sc.world=bpy.data.worlds.new('West wall')
    sc.world.color=(.017,.022,.033)
    cam=bpy.data.objects.new('Study',bpy.data.cameras.new('Study'))
    sc.collection.objects.link(cam);sc.camera=cam;cam.data.lens=59
    aim(cam,(-4.32,-3.072,2.033))
    sc.render.resolution_x=1360;sc.render.resolution_y=944
    sc.render.resolution_percentage=100
    sc.render.engine='CYCLES';sc.cycles.samples=10
    sc.render.filepath='//preview.png'
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                v=area.spaces.active
                v.overlay.show_overlays=False
                v.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
                v.region_3d.view_location=(0,0,.866)
                v.region_3d.view_distance=3.55
                v.shading.color_type='MATERIAL'
                v.shading.show_cavity=True
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'Hounds.blend'),compress=True)
if __name__=='__main__':
    if not bpy.app.background:raise RuntimeError('Use a background session for re-export')
    scene=bpy.context.scene
    export(scene,scene.objects['Hound'])

