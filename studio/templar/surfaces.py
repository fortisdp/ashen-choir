"""Small repeatable PBR surfaces in linear height space, all made here from scratch."""
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parent / 'surfaces'
root.mkdir(exist_ok=True)
rng = np.random.default_rng(87213)
N = 512
y, x = np.mgrid[0:N, 0:N] / N

def noise(nx, ny=None):
    ny = ny or nx
    px, py = x*nx, y*ny
    ix, iy = px.astype(int), py.astype(int)
    ax, ay = px-ix, py-iy
    ax = ax**2*(3-2*ax)
    ay = ay**2*(3-2*ay)
    g = rng.normal(size=(ny,nx))
    def sample(i,j):
        return g[(iy+j)%ny,(ix+i)%nx]
    return ((1-ax)*sample(0,0)+ax*sample(1,0))*(1-ay)+((1-ax)*sample(0,1)+ax*sample(1,1))*ay

grain = noise(512)
age = noise(8)*.42+noise(21)*.29+noise(80)*.22+noise(210)*.18
tau = np.pi*2

def save(name, layer, value):
    arr=np.uint8(np.clip(value,0,1)*255+.5)
    if arr.ndim==2: arr=np.repeat(arr[:,:,None],3,axis=2)
    Image.fromarray(arr).save(root/(name+'_'+layer+'.png'),compress_level=8)
def make(name, rgb, field, rough, metallic, strength):
    du,dv=[(np.roll(field,1,k)-np.roll(field,-1,k))*strength for k in (1,0)]
    normal=np.stack([du,-dv,np.ones_like(du)],axis=2)
    normal /= np.linalg.norm(normal,axis=2,keepdims=True)
    save(name,'albedo',rgb)
    save(name,'normal',normal*.5+.5)
    save(name,'orm',np.stack([np.ones_like(rough),rough,np.full_like(rough,metallic)],axis=2))
def dye(col, value):
    return np.array(col)[None,None,:]*value[:,:,None]/255

scratches = np.zeros_like(y)
for a,b in [(3,5),(1,-4),(2,1),(-5,1)]:
    s=(a*x+b*y+noise(4)*.003)*4
    scratches+=np.clip(1-np.abs(s-np.round(s))*29,0,1)*np.clip(noise(9)-.36,0,1)
streaks = noise(181,7)
tarnish=np.clip(noise(13)*.55+age*.43-.4,0,1)
metal=.49*age+.24*streaks+.16*grain
for name,col,r in [('Nightsteel',(85,101,119),.33),('Sunmetal',(207,146,76),.34),('Silver',(163,168,168),.26)]:
    rgb=dye(col,1+.105*age+.036*grain+.032*streaks+.35*scratches-.34*tarnish)
    rgb[:,:,0]+=tarnish*.066
    make(name,rgb,metal-scratches*1.7,.075*age+r+.19*tarnish-.15*scratches,.83,.125)
weave = np.sin(tau*96*(x+y))*.29+np.cos(tau*80*(x-y))*.23+grain*.18
for name,col in [('Oxblood',(137,18,28)),('Charcoal',(41,37,39))]:
    make(name,dye(col,.95+age*.14+weave*.12+grain*.045),.55*age+weave,.76+.075*age,0,.25)
leather=noise(111)*.54+noise(210)*.36+.25*grain
make('Hide',dye((81,48,34),1+.22*age+.11*leather+.15*scratches),.5*age+leather,.54+.083*age,.04,.22)
# Staggered iron rings for the flexible gussets between plates.
mail = np.zeros_like(x)
for i in (0,1):
    u=(x*22+i*.5)%1-.5
    v=(y*16+i*.5)%1-.5
    r=np.sqrt((u+.19*v*(1-2*i))**2+v*v*1.5)
    h=np.sqrt(np.maximum(0,.09**2-(r-.36)**2))/.09
    mail=np.maximum(mail,h*(.83+v*.38))
make('Mail',dye((106,107,113),.2+.81*mail+.08*age),mail+.014*grain,.43+.05*age,.78,.95)
print('Wrote',len(list(root.glob('*.png'))),'texture maps')
