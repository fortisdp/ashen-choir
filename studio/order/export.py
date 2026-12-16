"""Export the shared library of costumes and actions to a GLB."""
from pathlib import Path
import bpy
import struct,json
from tempfile import TemporaryDirectory
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
core={'Wayfarer','Vestments'}
looks=[
  core|{'Harness','Armet','Mantle','Reliquary','Dawn','Pilgrim'},
  core|{'Baldric','Cowl','Sparrow','Quiver','Windbow','Falcon','Samite','Briarcoat'},
  core|{'Baldric','Cowl','Mantle','Censer','Nimbus','Crown','Gown','Vespers'},
  core|{'Baldric','Veil','Gown','Antiphon','Laurel','Mantle'}
]
parts=set.union(*looks)
def choose(sc,index):
    wanted=parts if index<0 else looks[index]
    for obj in sc.objects:
        show=obj.name in wanted or obj.name=='Keeper'
        if obj.type=='MESH':
            obj.hide_set(not show)
            obj.hide_render=not show
        obj.select_set(show)
    bpy.context.view_layer.objects.active=sc.objects['Keeper']
def save(sc):
    if not bpy.app.background:raise RuntimeError('Use a background Blender session')
    if parts-set(sc.objects.keys()):raise ValueError(parts-set(sc.objects.keys()))
    choose(sc,-1)
    with TemporaryDirectory() as folder:
        temp=Path(folder)/'order.glb'
        bpy.ops.export_scene.gltf(filepath=str(temp),export_format='GLB',use_selection=True,
        export_animation_mode='ACTIONS',export_animations=True,export_force_sampling=True,
        export_anim_single_armature=True,export_tangents=True,export_yup=True,export_optimize_animation_size=True)
        data=temp.read_bytes()
        doc=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
        assert parts.issubset(n['name'] for n in doc['nodes'])
        assert set(['Salute','Volley','Draw','Channel','Hex','Idle','Walk','Run','Cut','Return','Judgement','Evade','Invoke','Fist']).issubset(n['name'] for n in doc['animations'])
        (ROOT/'assets'/'models'/'order.glb').write_bytes(data)
if __name__=='__main__':save(bpy.context.scene)
