"""Bundle verified CC0 geometry and referenced textures without running third-party code."""
import json,struct,hashlib
from pathlib import Path
cache=Path('/private/tmp')
out=Path(__file__).resolve().parents[2]/'assets'/'valley'
out.mkdir(exist_ok=True)
manifest={}
def checked(m,path,record):
    buf=path.read_bytes()
    if hashlib.md5(buf).hexdigest()!=record['md5']:raise ValueError(path)
    manifest.setdefault(m,[]).append({'url':record['url'],'md5':record['md5']})
    return buf
for m in ['mossy_cobblestone','leaves_forest_ground','old_stone_wall_02','cobblestone_floor_001','mud_forest']:
    records=json.loads((cache/('vesper-'+('moss' if m=='mossy_cobblestone' else m)+'.json')).read_text())
    for k in ['Diffuse','nor_gl']:
        r=records[k]['1k']['jpg']
        name=r['url'].split('/')[-1]
        (out/name).write_bytes(checked(m,cache/name,r))
for m in ['dead_tree_trunk','grass_medium_01','rock_moss_set_01','wooden_crate_01','wine_barrel_01','fern_02','wooden_lantern_01']:
    d=json.loads((cache/('ph-'+m+'.json')).read_text())
    rec=d['gltf']['1k']['gltf']
    g=json.loads(checked(m,cache/('pv-'+m+'.gltf'),rec))
    def read(key):
        return checked(m,cache/('pv-'+key.split('/')[-1]),rec['include'][key])
    data=bytearray(read(g['buffers'][0]['uri']))
    if m=='wooden_lantern_01':
        # The candle is behind glowing amber glass rather than a refractive surface.
        g['materials'][1]={'name':'Amber','emissiveFactor':[1,.356,.068],'doubleSided':True,
            'pbrMetallicRoughness':{'baseColorFactor':[.91,.4,.052,1],'metallicFactor':0}}
        g['images']=g['images'][:3]
        g['textures']=g['textures'][:3]
    for im in g['images']:
        b=read(im.pop('uri'))
        data+=b'\0'*(-len(data)%4)
        im['bufferView']=len(g['bufferViews'])
        im['mimeType']='image/jpeg'
        g['bufferViews'].append({'buffer':0,'byteOffset':len(data),'byteLength':len(b)})
        data+=b
    g['buffers']=[{'byteLength':len(data)}]
    g['asset']['copyright']='CC0 • https://polyhaven.com/a/'+m
    if 'Alpha' in d:
        f=m+'-alpha.jpg'
        (out/f).write_bytes(checked(m,cache/('pv-'+f),d['Alpha']['1k']['jpg']))
    meta=json.dumps(g,separators=(',',':')).encode()
    meta+=b' '*(-len(meta)%4)
    data+=b'\0'*(-len(data)%4)
    content=struct.pack('<4sIII4s',b'glTF',2,len(meta)+len(data)+28,len(meta),b'JSON')+meta+struct.pack('<I4s',len(data),b'BIN\0')+data
    (out/(m+'.glb')).write_bytes(content)
(out/'sources.json').write_text(json.dumps(manifest,indent=2))

