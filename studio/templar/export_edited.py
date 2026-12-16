"""Re-export the current .blend in a temporary background process without saving over it.
Usage from the repo root: Blender --background --factory-startup studio/templar/Templar.blend
    --python-exit-code 1 --python studio/templar/export_edited.py
"""
import bpy
from pathlib import Path
import json
import struct
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parents[2]
scene = bpy.context.scene
view = bpy.context.view_layer
parts = {
    'Armet', 'Cowl', 'Baldric', 'Dawn', 'Harness', 'Mantle', 'Pilgrim',
    'Reliquary', 'Vestments', 'Wayfarer'
}
clips = {
    'Idle', 'Run', 'Walk', 'Cut', 'Judgement', 'Return', 'Evade', 'Invoke', 'Fist'
}
if not bpy.app.background:
    raise RuntimeError('Use background mode to leave the open project unchanged.')
if parts.difference(scene.objects.keys()):
    raise ValueError(f'Missing costume slots: {parts.difference(scene.objects.keys())}')
rig = scene.objects['Keeper']
for obj in scene.objects:
    obj.select_set(False)
for name in parts.union({'Keeper'}):
    obj = scene.objects[name]
    obj.hide_viewport = False
    obj.hide_set(False)
    obj.hide_render = False
    obj.select_set(True)
view.objects.active = rig

def emit(folder, dest, slots):
    preview = Path(folder)/dest.name
    bpy.ops.export_scene.gltf(
        filepath=str(preview), export_format='GLB', use_selection=True,
        export_animation_mode='ACTIONS', export_animations=True,
        export_force_sampling=True, export_anim_single_armature=True,
        export_tangents=True, export_yup=True, export_extras=False,
        export_optimize_animation_size=True,
    )
    data = preview.read_bytes()
    size = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20+size])
    missing = slots.difference(n['name'] for n in doc['nodes'])
    missing |= clips.difference(a['name'] for a in doc['animations'])
    if missing or not doc.get('skins'):
        raise ValueError(f'Check skeleton or missing tracks and meshes: {missing}')
    if any('uri' in image for image in doc.get('images', [])):
        raise ValueError('Embed all textures in GLB.')
    return dest, data

# Validate both files before replacing the previous game exports.
with TemporaryDirectory() as tmp:
    full = emit(tmp, root/'assets/models/templar.glb', parts)
    hidden = {'Cowl', 'Baldric'}
    for name in hidden:
        scene.objects[name].select_set(False)
    armoured = emit(tmp, root/'studio/templar/Templar.glb', parts-hidden)
    for path, content in (full,armoured):
        if path.exists() and content == path.read_bytes():
            print('Unchanged',path.name)
        else:
            path.write_bytes(content)
            print('Exported',path.name)
