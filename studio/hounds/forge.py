"""The hounds of Vesper. Rebuild from the project root with Blender in background mode."""
import sys
from pathlib import Path
from math import sin, cos, tau, pi, exp, radians
import random
random.seed(335)
import numpy as np
import bpy
from mathutils import Vector
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
sys.path.insert(0,str(HERE))
sys.path.insert(0,str(HERE.parent))
from craft import *
from gait import record, chains, sides, tail
from kennel import publish, names

bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.name="The three hounds of Vesper"
sc.render.fps=30
sc.unit_settings.system='METRIC'
ad=bpy.data.armatures.new("Hound bones")
rig=bpy.data.objects.new('Hound',ad)
sc.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
mats={}
bind(sc,rig,mats)
bpy.ops.object.mode_set(mode='EDIT')
joint('Pelvis',(0,-.46,.82),(0,-.09,.86))
joint('Chest',(0,-.09,.86),(0,.405,.924),'Pelvis')
joint('Neck',(0,.405,.924),(0,.796,1.117),'Chest')
joint('Skull',(0,.796,1.117),(0,1.198,1.035),'Neck')
joint('Jaw',(0,.931,1.02),(0,1.222,.964),'Skull')
for i in range(3):
    joint('Tail'+str(i),(0,*tail[i]),(0,*tail[i+1]),'Pelvis' if i==0 else 'Tail'+str(i-1))
for k,side in sides:
    joint('Ear'+side,(k*.115,.827,1.226),(k*.171,.755,1.46),'Skull')
    for parent,labels,points in chains:
        for label,start,end in zip(labels,points,points[1:]):
            joint(label+side,(k*.169,*start),(k*.169,*end),parent)
            parent=label+side
bpy.ops.object.mode_set(mode='OBJECT')

def nap():
    # Periodic flow field over packed, directionally filtered noise.
    size=384
    y,x=np.indices((size,size))
    freq=np.fft.fftfreq(size)
    rng=np.random.default_rng(30)
    def noise(l,w):
        a=rng.normal(size=x.shape)
        f=np.exp(-((freq[None,:]*w)**2+(freq[:,None]*l)**2))
        a=np.fft.ifft2(np.fft.fft2(a)*f).real
        return a/a.std()
    field=noise(25,2)*.54+noise(51,6)*.3+noise(14,1)*.23
    xx=(x+np.rint(1.5*noise(110,90)).astype(int))%size
    field=field[y,xx]
    normal=np.stack([.25*(np.roll(field,1,1)-field),.15*(np.roll(field,1,0)-field),np.ones_like(x)],2)
    normal=.5+.5*normal/np.linalg.norm(normal,axis=2,keepdims=True)
    buf=np.concatenate([normal,np.ones((*x.shape,1))],2)
    img=bpy.data.images.new('Brush of winter',size,size,alpha=False)
    img.colorspace_settings.name='Non-Color'
    img.pixels.foreach_set(buf.astype('f').reshape(-1))
    img.pack()
    return img
fur_tex=nap()
def paint(c,rgb,rough=.58,metal=0,glow=0,fur=False):
    mat=mats[c]=bpy.data.materials.new(c)
    mat.diffuse_color=(*rgb,1)
    mat.use_nodes=True
    t=mat.node_tree
    shader=t.nodes.get('Principled BSDF')
    for key,value in [('Base Color',(*rgb,1)),('Metallic',metal),('Roughness',rough)]:
        shader.inputs[key].default_value=value
    if glow:
        shader.inputs['Emission Color'].default_value=(*rgb,1)
        shader.inputs['Emission Strength'].default_value=glow
    if fur:
        tex=t.nodes.new('ShaderNodeTexImage')
        tex.image=fur_tex;tex.location=(-750,5)
        bump=t.nodes.new('ShaderNodeNormalMap');bump.location=(-400,0)
        t.links.new(tex.outputs[0],bump.inputs[1])
        t.links.new(bump.outputs[0],shader.inputs['Normal'])
    return c
ink=paint('Jet',(.009,.006,.011),.37)
tongue=paint('Mouth',(.16,.019,.024),.56)
ivory=paint('Bone',(.61,.457,.297),.41)
gilt=paint('Abbey bronze',(.52,.287,.078),.292,.78)
iron=paint('Black iron',(.072,.076,.081),.36,.69)
ice=paint('Glacier',(.324,.632,.737),.27,.46)
palette=[
    ((.092,.065,.058),(.026,.018,.022),(.245,.173,.105),(1,.176,.016)),
    ((.148,.016,.021),(.03,.007,.013),(.285,.057,.026),(.98,.005,.02)),
    ((.253,.34,.412),(.039,.064,.107),(.605,.73,.75),(.022,.668,1))
]
C='Chest';H='Skull';N='Neck';J='Jaw';P='Pelvis'
def spine(p):
    return weighted(P,C,(p[1]+.41)/.616)
def neck(p):
    return weighted(C,N,(p[1]-.338)/.32)
def body(rows,c,b,n=20):
    # Profiles from hind to fore, given as distance, width, centre height and vertical radius.
    def profile(u,t):
        d,w,h,r=rows[round(t*(len(rows)-1))]
        a=u*tau
        return w*sin(a),d,h+r*cos(a)
    part.patch(n,len(rows)-1,profile,c,b,(1.8,1.72),True)
def lock(start,end,width,c,b,thick=.51,lift=.025,n=7):
    # Tapered curved tufts with a flattened cross-section.
    p,q=Vector(start),Vector(end)
    axis=(q-p).normalized()
    root=Vector((p.x,.03,p.z-.993))
    if root.length<.02:root=Vector((0,0,1))
    side=axis.cross(root).normalized()
    if side.length<.01:side=axis.cross(Vector((1,0,0))).normalized()
    normal=side.cross(axis).normalized()
    def shape(u,t):
        w=width*(.46+.67*sin(t*pi))*(1-t**1.25)+.0006
        return p.lerp(q,t)+normal*(lift*sin(t*pi)+thick*w*cos(tau*u))+side*(w*sin(tau*u))
    part.patch(n,5,shape,c,b,(.44,.59),True)
    if width>.06:
        v=width*random.uniform(.2,.42)
        for sign in (-1,1):
            skew=random.uniform(-.035,.057)
            def fray(u,t):
                radius=(.05+.62*(1-t)+.316*sin(pi*t))*v
                return (p.lerp(q,t)+side*(sign*width*(.36+.28*sin(t*4))+.025*t+radius*sin(tau*u))
                        +normal*(lift*sin(t*pi)+width*.24+.021*t+radius*.45*cos(tau*u))+axis*skew*t)
            part.patch(5,3,fray,c,b,(.137,.574),True)
def anatomy():
    body([(-.727,.025,.802,.04),(-.68,.152,.819,.157),(-.556,.215,.843,.221),
          (-.396,.22,.837,.222),(-.24,.182,.828,.204),(-.12,.171,.813,.21),
          (.043,.195,.793,.263),(.191,.249,.784,.325),(.361,.256,.781,.358),
          (.501,.225,.805,.327),(.606,.157,.843,.235),(.66,.019,.83,.03)],coat,spine,28)
    body([(.189,.097,.99,.112),(.362,.224,.949,.236),(.513,.242,.945,.301),
          (.652,.207,1,.267),(.75,.168,1.061,.206),(.865,.121,1.1,.142),(.932,.048,1.08,.06)],coat,neck)
    # Long saddle, rough breast, layered ruff. Separate silhouette for each animal.
    for i in range(7):
        d=.545-.14*i
        height=1.199-max(.01,.54-d)*.203+.044*max(0,i-4)
        lock((0,d,height-.111),(0,d-.308,height-.067),.105,shadow,spine,.55,.018)
    for k,side in sides:
        for i in range(8):
            u=i/7
            d=.78-.12*u
            w=(.139+.07*sin(pi*u))*(1+.09*rank)
            h=1.248-.47*u
            length=[.254,.347,.412][rank]
            for j in range(2):
                f=d-.135*j+.024*cos(i*4)
                lock((k*w*.765,f,h),(k*(w+.067+.029*sin(i)),f-length*(1-.43*u),h+.08-.29*u+.026*sin(i*4+j)),.088,
                    [tips,coat,shadow,coat][(i+j*2)%4],neck,.62,.014)
        for i in range(4):
            lock((k*(.05+i*.027),.676-i*.027,.86+.023*i),
                 (k*(.017+.04*i),.579-i*.028,.424+.033*i),.083,tips if i%2==0 else coat,C)
        for i in range(5):
            d=.32-i*.177
            lock((k*(.137-.026*sin(i)),d,.981), (k*(.207-.027*sin(i)),d-.288,.925+.032*sin(2*i)),.07,
                  shadow if i%2==0 else coat,spine)
    def weights(p):
        t=-p[1]
        return weighted('Tail0','Tail1',(t-.772)/.225) if t<1.03 else weighted('Tail1','Tail2',(t-1.045)/.202)
    body([(-1.437,.003,.298,.011),(-1.298,.062,.391,.08),(-1.183,.116,.459,.119),
          (-1.061,.123,.602,.168),(-.909,.099,.766,.137),(-.788,.079,.863,.1),(-.61,.075,.889,.071)],coat,weights,14)
    for i in range(8):
        d=-.839-.067*i
        h=.604+.218*cos(.347*i)
        lock((0,d,h),(0,d-.269,h-.216+.029*sin(i)),.097,tips if i>4 else coat,weights,.71,-.014)
    for i in range(10):
        for k in [-1,1]:
            d=-.718-.054*i
            h=.619+.245*cos(.287*i)
            lock((.04*k,d,h),(.11*k,d-.218,h-.101-.083*sin(.48*i)),.082,tips if i>7 else shadow if i%3==0 else coat,weights)
def face():
    body([(.674,.026,1.115,.048),(.765,.154,1.113,.163),(.834,.182,1.121,.185),(.915,.171,1.118,.184),
          (.991,.146,1.113,.139),(1.065,.103,1.08,.1),(1.175,.086,1.049,.076),
          (1.251,.072,1.037,.067),(1.284,.026,1.025,.029),(1.289,.0001,1.025,.0001)],coat,H,26)
    body([(.872,.043,1.016,.039),(.936,.118,.985,.066),(1.015,.092,.979,.049),
          (1.119,.077,.961,.037),(1.214,.071,.951,.036),(1.256,.017,.954,.017),(1.261,.0001,.954,.0001)],shadow,J,14)
    oval((0,1.106,.985),(.078,.153,.029),ink,J)
    oval((0,1.104,.994),(.064,.144,.023),tongue,J)
    oval((0,1.249,1.088),(.077,.055,.051),ink,H,16,9)
    lock((0,1.027,1.185),(0,.722,1.295),.097,shadow,H,.75,.054)
    for k,side in sides:
        e='Ear'+side
        loft([(1.194,.056,.032,.865,k*.089),(1.266,.085,.056,.828,k*.131),
              (1.354,.067,.036,.79,k*.161),(1.468,.024,.015,.73,k*.196),(1.514,.002,.002,.707,k*.21)],shadow,e,14)
        loft([(1.26,.016,.016,.872,k*.138),(1.31,.055,.016,.858,k*.144),
              (1.365,.042,.017,.813,k*.16),(1.474,.001,.001,.741,k*.196)],coat,e,10)
        for i in range(4):
            lock((k*.115,.962-i*.023,1.161-i*.044),(k*(.228+.044*sin(2*i)),.665-.045*cos(i),1.154-.084*i),
                .079,tips if i%2 else coat,H,.7,.028)
        oval((k*.116,1.04,1.149),(.047,.044,.046),ink,H,12,7)
        oval((k*.128,1.068,1.15),(.032,.028,.022),eye,H,14,8)
        line([(k*.081,1.087,1.152),(k*.142,1.049,1.2),(k*.174,.963,1.237),(k*.187,.852,1.232)],.035,shadow,H,.014,9)
        line([(k*.085,1.111,1.126),(k*.151,1.058,1.125),(k*.189,.919,1.09)],.014,tips,H,.028)
        oval((k*.048,1.17,1.036),(.056,.122,.059),tips,H,14,8)
        line([(k*.081,1.209,.996),(k*.082,1.202,.952),(k*.072,1.181,.926-.014*rank)],.018,ivory,H,.001,8)
        for i in range(4):
            d=1.159-i*.031
            line([(k*.077,d,1.004),(k*.079,d-.007,.971)],.011,ivory,H,.001)
        line([(k*.054,1.227,.965),(k*.057,1.232,.997)],.012,ivory,J,.001)

def limbs():
    for k,side in sides:
        x=.169*k
        for front,(parent,labels,points) in enumerate(chains):
            bones=[s+side for s in labels]
            def b(p):
                z=p[2]
                if z>.764:return weighted(bones[0],parent,(z-.764)/.285)
                for i,(_,h) in enumerate(points[1:-1]):
                    w=.055 if h<.24 else .099
                    if z>=h-w:return weighted(bones[i],bones[i+1],(h+w-z)/(2*w))
                return bones[-1]
            rows=([
                (.078,.061,.069,-.516),(.13,.061,.066,-.53),(.226,.048,.052,-.583),
                (.307,.06,.078,-.61),(.36,.065,.086,-.565),(.436,.071,.092,-.462),
                (.518,.091,.115,-.374),(.596,.118,.159,-.38),(.697,.129,.201,-.442),
                (.806,.126,.197,-.474),(.926,.083,.142,-.48),(1.007,.018,.063,-.459)
            ] if not front else [
                (.077,.066,.069,.469),(.149,.065,.078,.445),(.201,.056,.062,.436),(.262,.047,.059,.419),
                (.394,.062,.084,.391),(.536,.072,.098,.337),(.606,.091,.124,.325),
                (.733,.119,.143,.374),(.887,.126,.155,.437),(.997,.092,.125,.399),
                (1.084,.017,.083,.308)])
            loft([(h,w,r,d,x) for h,w,r,d in rows],coat,b,16)
            for i in range(4):
                d,h=((.341,.793) if front else (-.506,.824))
                lock((x+k*.078,d+.028*i,h), (x+k*.122,d-.137+.056*i,h-.211-.071*i),.066,shadow if i%2 else coat,b,.48)
            d,h=points[-2]
            foot=bones[-1]
            oval((x,d+.016,.086),(.093,.125,.075),shadow,foot,14,9)
            for j in range(-1,2):
                toex=x+.058*j
                tip=d+.117-.024*abs(j)
                oval((toex,tip,.057),(.042,.085,.057),coat,foot,10,7)
                line([(toex,tip+.038,.059),(toex,tip+.091,.04),(toex,tip+.113,.011)],.022,ink,foot,.001)
            if rank==0 and front:
                for h in [.245,.311]:ring((x,.412,h),(.055,.076),.009,gilt,b,12)
def garniture():
    if rank==0:
        # The pennant and stamped brass collar of a former caravan guard.
        for j in range(6):
            ring((0,.656,.996+.017*j),(.251,.219),.015,gilt if j%5==0 else iron,N,32,-.139)
        for i in range(14):
            a=tau*i/14
            oval((.262*sin(a),.656+.231*cos(a),1.036-.139*cos(a)),(.018,.019,.018),gilt,N)
        red=paint('Standard',(.326,.026,.009),.88)
        loft([(.531,.002,.003,.738),(.642,.083,.017,.794),(.805,.108,.024,.835),(.897,.068,.031,.848)],red,N,14)
        circle((0,.878,.823),.061,.013,gilt,N)
        line([(0,.846,.645),(0,.894,.905)],.012,gilt,N)
        oval((0,.899,.822),(.022,.015,.035),eye,N)
    if rank==1:
        for i in range(9):
            d=.656-.144*i
            h=1.22-.223*min(1,max(0,.662-d))
            tall=.431-.031*i
            b=neck if i<3 else spine
            for k in [-1,1]:
                p=(.085*k,d,h-.068)
                q=(.14*k,d-.062,h+.079)
                line([p,q,(.181*k,d-.172,h+tall*.61),(.214*k,d-.274,h+tall)],.065,ivory,b,.0015,9)
                line([p,q,(.141*k,d-.082,h+.112)],.078,shadow,b,.049,9)
                if i<4:line([(.181*k,d-.172,h+tall*.61),(.253*k,d-.184,h+tall*.87)],.025,ivory,b,.0004)
        for k,_ in sides:
            line([(k*.089,.974,1.191),(k*.135,.89,1.296),(k*.179,.803,1.36)],.034,ivory,H,.001)
            for i in range(3):
                oval((k*.248,.603-.057*i,1.176-.064*i),(.014,.03,.015),eye,N)
    if rank==2:
        # Frost crescents and the seven lights of the choir.
        for k,_ in sides:
            def horn(t):
                return (k*(.118+.295*sin(t*2.15)),.97-.623*sin(2.19*t),1.236+.531*t-.111*sin(t*tau))
            line(samples(28,horn),.084,ice,H,.002,12)
            for i in range(15):
                t=.1+i*.049
                a=Vector(horn(t));tangent=(Vector(horn(t+.012))-a).normalized()
                side=tangent.cross(Vector((0,0,1))).normalized()
                normal=side.cross(tangent)
                line(samples(13,lambda u:a+(side*sin(u*tau)+normal*cos(u*tau))*(.084*(1-t))),.0065,gilt if i<3 else tips,H,n=4)
            for i in range(3):
                t=.44+i*.137
                x,d,h=horn(t)
                line([(x,d,h),(x+k*.069,d-.107,h+.047),(x+k*.096,d-.15,h+.172)],.042,ice,H,.0005,8)
            line([(k*.091,1.082,1.18),(k*.169,.997,1.239),(k*.269,.823,1.375)],.021,ice,H,.001)
            for i in range(6):
                d=.682-.157*i
                h=1.212-.04*i
                lock((.077*k,d,h-.036),(.158*k,d-.399,h+.156),.079,tips,neck if i<2 else spine)
                line([(.151*k,d,h-.022),(.207*k,d-.157,h+.056),(.258*k,d-.273,h+.153)],.026,ice,neck if i<2 else spine,.001)
            line([(k*.164,.805,1.273),(k*.07,1.047,1.201),(0,1.128,1.137)],.013,gilt,H,.003)
        for i in range(7):
            oval((0,1.099-i*.042,1.164+.141*sin(.24*i)),(.021-.001*i,.014,.031-.002*i),eye,H)
for rank,name in enumerate(names):
    coat,shadow,tips=[paint(name+s,v,.79,fur=True) for s,v in zip((' Pelt',' Guard',' Ruff'),palette[rank][:3])]
    eye=paint(name+' eyes',palette[rank][3],.23,0,4)
    begin()
    anatomy();limbs();face();garniture()
    bake(name)
    print(name,len(part.faces),'quads')
record(rig,sc)
publish(sc,rig)

