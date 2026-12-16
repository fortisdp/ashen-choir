"""Additional costumes for the shared human rig. Input is studio/templar/Templar.blend."""
from pathlib import Path
from math import sin,cos,pi,tau,sqrt,radians
import bpy,sys,random
from mathutils import Vector
here=Path(__file__).resolve().parent
sys.path[:0]=[str(here.parent),str(here),str(here.parent/'templar')]
from craft import *
from animate import Q,keyframes,phases
from motion import pose
from export import save,choose
sc=bpy.context.scene
rig=sc.objects['Keeper']
bind(sc,rig,bpy.data.materials)
black='Charcoal';red='Oxblood';steel='Nightsteel';gold='Sunmetal';silver='Silver';hide='Hide';mail='Mail';ember='Ember'
sides=[(-1,'.R'),(1,'.L')]
H='Head';B='Ribs';P='Pelvis';A='Hand.R';L='Hand.L'
def dyed(name,base,col,glow=False):
    m=bpy.data.materials[base].copy()
    m.name=name
    m.diffuse_color=(*col,1)
    tree=m.node_tree;sh=tree.nodes.get('Principled BSDF')
    if glow:
        sh.inputs['Base Color'].default_value=(*col,1)
        sh.inputs['Emission Color'].default_value=(*col,1)
        sh.inputs['Emission Strength'].default_value=2.75
    else:
        slot=sh.inputs['Base Color']
        if slot.is_linked:
            source=slot.links[0].from_socket
            mix=tree.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1.
            mix.inputs[2].default_value=(*col,1);mix.location=(-294,349)
            tree.links.new(source,mix.inputs[1]);tree.links.new(mix.outputs['Color'],slot)
    return name
leaf=dyed('Juniper',black,(.57,2.7,1.82))
moon=dyed('Seaglass',ember,(.041,.954,.718),True)
light=dyed('Violet',ember,(.62,.26,1),True)
bone=dyed('Ivory',silver,(1.12,.892,.692))
lapis=dyed('Smalt',black,(.51,1.373,2.32))
egg=dyed('Porcelain',silver,(1.44,1.21,.83))
def bezier(points,c,w,b,tip,n=7):
    p,q,r=[Vector(v) for v in points]
    line(samples(n,lambda u:p.lerp(q,u).lerp(q.lerp(r,u),u)),w,c,b,tip,7)
def feather(p,q,width,b,c,spine):
    p,q=Vector(p),Vector(q)
    normal=(q-p).cross(Vector((0,0,1))).normalized()
    def at(u,t):
        v=2*u-1
        h=t+.05*abs(v)*sin(pi*t)
        return p.lerp(q,h)+normal*(v*width*sin(pi*t)**.62)+Vector((0,0,.019*sin(pi*t)*(1.-v*v)))
    part.patch(5,8,at,c,b,(.14,.32))
    line(samples(9,lambda v:at(.5,v)),.0036,spine,b,.0008,5)
# Hooded forester. A split travelling coat, quiver and asymmetric feather mantle.
begin()
def shawl(u,t):
    a=(u-.5)*2.78
    x=(.245+.14*t)*sin(a)
    z=1.52-t*(.763+.174*cos(6*a)-.121*sin(3*a))
    d=-.126-(.133+.229*t)*cos(a)+.036*t*sin(16*a)
    return (x,d,z)
def cape(p):
    return weighted('Cape1','Cape0',(p[2]-.803)/.39)
part.patch(44,19,shawl,leaf,cape,(1.8,1.6))
for t in [.91,.983]:line(samples(66,lambda u:shawl(u,t)),.004,gold,cape,n=5)
for u in [0,1]:line(samples(22,lambda t:shawl(u,t)),.006,hide,cape)
for k,side in sides:
    for i in range(10):
        v=i/9
        x=.103+.127*v
        feather((k*x,.123,1.548),(k*(x+.061+.136*v),-.223+.129*v,1.492-.24*v),.065,'Arm'+side if i>4 else B,leaf if i%3 else black,hide)
    for j in range(3):
        bezier([(k*.126,.124,1.717-j*.021),(k*.185,.188,1.608-j*.021),(k*.138,.23,1.357-j*.036)],hide,.014,B,.003)
bake('Sparrow')
begin()
for k,side in sides:
    for j in range(6):
        a=.793+j*.146
        feather((k*.098,.138,1.708+j*.013),(k*(.124+.099*cos(a)),-.08-j*.024,1.728+.223*sin(a)),.047,H,leaf if j%2 else steel,silver)
    bezier([(0,.21,1.837),(k*.124,.21,1.696),(k*.167,.086,1.821)],gold,.009,H,.003,12)
oval((0,.214,1.85),(.016,.011,.034),moon,H)
bake('Falcon')
begin()
for j in range(5):
    z=1.11+j*.077
    w=.191+.015*j
    loft([(z,w,.187,.012),(z+.073,w+.013,.194,.008),(z+.091,w,.18,.006)],hide,B,32)
    ring((0,.012,z+.011),(w+.006,.194),.005,gold,B,27,.014)
    for i in range(9):
        a=(i-4)*.238
        oval((w*sin(a),.015+.195*cos(a),z+.038),(.006,.006,.009),gold,B,6,4)
for k,side in sides:
    for i in range(5):
        x=k*(.196+.033*i)
        feather((k*.184,.136,1.564),(x+k*.083,.096,1.409-.048*i),.058,'Arm'+side,steel if i%2 else leaf,gold)
bake('Briarcoat')
begin()
# Broad wrap at the belt for travel.
for i in range(4):
    ring((0,0,1.038+i*.021),(.217-i*.003,.166),.017,leaf,P,32,.038)
for k in [-1,1]:
    line([(k*.086,.168,1.111),(k*.133,.194,.818),(k*.111,.239,.599)],.015,leaf,P,.009)
bake('Samite')
begin()
def quiver(v,x=0,d=0):return (.012+.283*v+x,-.37+.118*v+d,1.013+.64*v)
line([quiver(0),quiver(.34),quiver(.96),quiver(1)],.077,hide,B,.102,20)
for t in [.066,.132,.75,.916,.986]:
    line([quiver(t),quiver(t+.016)],.084+.028*t,gold if t!=.75 else black,B,n=22)
for i in range(9):
    a=i*2.39;x=.068*cos(a);d=.068*sin(a)
    t=1.23+.13*sin(i)
    line([quiver(.948,x,d),quiver(t,x,d)],.0055,hide,B,.004)
    for k in [-1,1]:
        line([quiver(t-.102,x,d),quiver(t-.038,x+.013*k,d),quiver(t,x+.018*k,d)],.008,leaf if i%3 else bone,B,.004)
bake('Quiver')
begin()
for k in [-1,1]:
    def limb(u,x=0):
        return (.331+x,.103+.178*sin(pi*u)-.213*u**1.5,.876+k*.703*u)
    line(samples(24,limb),.025,hide,L,.011,12)
    for j in [-1,1]:
        line(samples(22,lambda u:limb(u,j*(.023-.014*u))),.004,gold,L,.002)
    for i in [2,3,10,17,18]:
        t=i*.05
        line([limb(t),limb(t+.022)],.031-.016*t,gold,L,n=10)
    bezier([limb(.41),(.327,.26,.87+k*.54),limb(.811)],steel,.011,L,.002)
    oval(limb(.436),(.019,.033,.036),moon,L)
line([(.331,.103,.768),(.331,.103,.986)],.031,black,L,n=10)
bake('Windbow')

# Priest and storm scholar. The two hanging panels follow their respective thigh bones.
begin()
for k,side in sides:
    def panel(u,t):
        a=(.1+.15*t)+(pi-.23)*u
        w=.224+.128*t+.019*t*sin(a*12)
        d=.193+.096*t+.017*sin(11*a+t)
        return (k*w*sin(a),d*cos(a)-.053*t,1.03-.878*t+.052*t*cos(a*8))
    def pleat(p):return weighted('Thigh'+side,P,(p[2]-.401)/.569)
    part.patch(42,18,panel,black,pleat,(1.21,1.33),k==-1)
    for u in [.012,.048,.119,.956]:
        line(samples(20,lambda t:panel(u,t)),.006 if u==.012 else .0036,gold if u<.1 else hide,pleat)
    for t in [.872,.921,.98]:line(samples(44,lambda u:panel(u,t)),.005,hide if t==.921 else gold,pleat,n=5)
    for i in range(9):
        h=1.419-.041*i
        line([(k*.192,.096,h+.084),(k*.104,.191,h+.033),(0,.211,h)],.008,black if i%2 else gold,B,.004)
    for i in range(4):
        ring((k*.321,.018,1.064+.025*i),(.078,.086),.008,gold if i in [0,3] else steel,'Forearm'+side,18)
bake('Gown')
begin()
for k,side in sides:
    for j in range(4):
        x=k*(.211+.033*j)
        def trim(a,t):
            return (x+k*.052*t+.086*sin(a),.144*cos(a),1.561-.024*j-.085*t+.046*cos(a*2))
        part.patch(30,6,lambda u,t:trim(tau*u,t),steel,'Arm'+side,(.74,.33))
        line(samples(30,lambda u:trim(tau*u,1)),.008,gold,'Arm'+side)
    for j in range(3):
        def cord(u):
            return (k*(.144+.215*u),.14-.235*u,1.537-.071*j-.146*sin(pi*u))
        line(samples(24,cord),.004,gold,B)
        for i in range(9):oval(cord(i/9),(.007,.008,.009),gold,B,6,4)
circle((0,.225,1.363),.064,.012,gold,B)
oval((0,.222,1.36),(.043,.025,.062),light,B)
bake('Vespers')
begin()
for k,side in sides:
    for j in range(5):
        x=k*(.087+.016*j)
        end=(k*(.119+.046*j),-.148+.044*j,2.079-.065*j)
        bezier([(x,.119,1.71+j*.018),(k*(.262+.018*j),-.064,1.86),end],bone if j%2 else gold,.027,H,.002,17)
    bezier([(0,.237,1.821),(k*.137,.177,1.81),(k*.176,.033,1.759)],gold,.011,H,.004)
    for j in range(5):
        x=k*(.095+j*.011)
        line([(x,.158,1.789),(x,.164,1.601-j*.019)],.0034,gold,H,.0016)
        oval((x,.164,1.6-j*.019),(.007,.005,.014),silver,H,7,5)
oval((0,.222,1.862),(.028,.018,.052),light,H)
bake('Crown')
begin()
for r in [.217,.252,.286]:
    circle((0,-.276,1.718),r,.008,gold,B,52)
for i in range(24):
    a=i*tau/24
    def ray(r):return (sin(a)*r,-.276,1.718+cos(a)*r)
    line([ray(.219),ray(.267),ray(.349+.084*(i%2))],.016,silver if i%2 else gold,B,.001)
    oval(ray(.254),(.009,.009,.012),light,B,6,4)
bake('Nimbus')
def crook(saint):
    begin()
    def pt(x,d,z):
        return (-.333+x,.103+d+.46*z,.874+.888*z)
    tint=moon if saint else light
    line([pt(0,0,-.782),pt(0,0,.12),pt(0,0,.481),pt(0,0,.798)],.016,hide,A,.026,12)
    for z in [-.774,-.728,-.158,.117,.51,.539,.635,.688]:
        line([pt(0,0,z),pt(0,0,z+.023)],.034,gold,A,n=12)
    for k,_ in sides:
        bezier([pt(0,0,.522),pt(.174*k,0,.74),pt(.107*k,0,.992)],silver if saint else steel,.029,A,.002,17)
        bezier([pt(.107*k,0,.992),pt(.191*k,0,1.197),pt(0,0,1.229 if saint else 1.11)],gold,.017,A,.003,17)
        bezier([pt(0,0,.717),pt(.073*k,.074,.85),pt(.061*k,.026,1.017)],gold,.014,A,.004)
    for radius in [.133,.161]:
        line(samples(48,lambda u:pt(sin(tau*u)*radius,0,.947+radius*cos(tau*u))),.006,gold,A)
    for j in range(8):
        a=j*tau/8
        oval(pt(.144*cos(a),0,.947+.144*sin(a)),(.017,.018,.018),gold,A,9,7)
    oval(pt(0,0,.947),(.061,.051,.099),tint,A,18,12)
    bake('Antiphon' if saint else 'Censer')
crook(True);crook(False)
# Lira wears an ivory votive mask under a pleated veil.
begin()
loft([(1.584,.044,.042,.054),(1.64,.076,.079,.045),(1.698,.096,.097,.027),(1.736,.102,.094,.026),(1.784,.109,.112,.019),(1.851,.081,.076),(1.885,.006,.01)],egg,H,36)
for k,_ in sides:
    bezier([(k*.012,.128,1.731),(k*.063,.124,1.746),(k*.086,.086,1.76)],black,.014,H,.006)
    line([(k*.018,.146,1.732),(k*.045,.14,1.736),(k*.07,.118,1.745)],.0042,moon,H,.002)
    bezier([(0,.137,1.755),(k*.053,.15,1.769),(k*.107,.09,1.769)],gold,.007,H,.003)
    for j in range(6):
        u=.018+j*.012
        bezier([(k*u,.141-.005*j,1.687),(k*(u-.01),.144-.006*j,1.628),(0,.115,1.592)],gold,.0034,H,.0014)
    for j in range(4):
        x=.102+.018*j
        bezier([(k*x,.045,1.746),(k*(.087+.04*j),.21,1.585),(k*.152,.197,1.311+.022*j)],lapis if j%2 else black,.024,H,.004,18)
        oval((k*(.124+j*.011),.138,1.631-.035*j),(.013,.013,.017),gold,H)
def veil(u,t):
    a=(u-.5)*tau
    r=.144+.009*cos(19*a+t)
    return (sin(a)*r*(1+.212*t),.139-.371*t+.038*cos(2*a)+.024*cos(13*a)*t,1.694+.197*cos(a)-.221*t*t+.058*sin(t*pi))
part.patch(56,16,veil,lapis,H,(1.542,.84))
for v in [0,.044,.094]:
    line(samples(56,lambda u:veil(u,v)),.009 if v==0 else .003,gold if v!=.044 else egg,H)
bake('Veil')
begin()
for r in [.24,.264,.292]:circle((0,-.273,1.741),r,.006,gold if r!=.264 else moon,B,56)
for i in range(28):
    a=tau*i/28
    x=sin(a);z=cos(a)
    line([(x*.245,-.273,1.741+z*.245),(x*.293,-.274,1.741+z*.293),(x*(.39 if i%4==0 else .327),-.273,1.741+z*(.39 if i%4==0 else .327))],.01,egg,B,.001)
for k,side in sides:
    for i in range(8):
        v=i/7
        feather((k*.108,.115,1.569),(k*(.241+.135*v),-.101+.148*v,1.619-.287*v),.054,'Arm'+side,egg if i%2 else gold,gold)
    for j in range(4):
        bezier([(k*.234,.097,1.579),(k*.19,.26,1.407-.051*j),(0,.241,1.403-.064*j)],gold,.005,B,.004,20)
for j in range(4):oval((0,.235,1.403-.064*j),(.02,.019,.031),moon if not j else gold,B)
bake('Laurel')

def acting(name,t):
    out,offset=pose('Idle',t)
    arch=name in ['Draw','Volley']
    greeting=name=='Salute'
    flash=name=='Hex'
    if greeting:
        w=phases(t,[(0,0),(.21,.4),(.353,1),(.65,.834),(.817,.423),(1,0)])
        out['Head']=Q(8*w,-7*w,-5*w)
        out['Arm.L']=Q(9-43*w,-7-34*w,-6*w)
        out['Forearm.L']=Q(-27-69*w)
        out['Hand.L']=Q(-16-18*w,11*w,39*w)
        out['Spine']=Q(5*w)
        return out,offset
    release=.33 if name in ['Draw','Hex'] else .501
    w=phases(t,[(0,0),(release*.428,.638),(release*.808,1),(release+.103,.976),(.794,.291),(1,0)])
    back=phases(t,[(0,0),(release*.901,1),(release,.993),(release+.168,.42),(.847,.081),(1,0)])
    accent=phases(t,[(0,0),(release*.85,0),(release+.082,1),(release+.29,.53),(1,0)])
    yaw=(-32 if arch else 19)*w+(9 if not arch else 4)*accent
    out['Pelvis']=Q(0,0,yaw*.28)
    out['Spine']=Q(-3*back+8*accent,3*w,yaw*.32)
    out['Ribs']=Q(5*accent,-3*w,yaw*.40)
    out['Head']=Q(-4*accent,-4*w,-yaw*.93)
    if arch:
        out['Arm.L']=Q(9-85*w,-7-14*w,-18*w)
        out['Forearm.L']=Q(-27+16*w)
        out['Hand.L']=Q(-16+77*w,6*accent,23*w)
        out['Arm.R']=Q(9+39*back,7+48*back,-9*back)
        out['Forearm.R']=Q(-27-99*w,-23*back,15*back)
        out['Hand.R']=Q(-16-23*back,31*back,33*back)
    else:
        lift=33 if flash else 78
        out['Arm.R']=Q(9-lift*back+16*accent,7+27*w,6*w)
        out['Forearm.R']=Q(-27-11*w)
        out['Hand.R']=Q(-16+(lift+6)*back+21*accent,-21*w,6*w)
        out['Arm.L']=Q(9-76*w,-6-22*back,19*back)
        out['Forearm.L']=Q(-27-52*back+32*accent)
        out['Hand.L']=Q(-16-23*w,17*accent,-32*back)
    for j in range(3):out['Cape'+str(j)]=Q((9-j)*accent,0,-yaw*.46)
    offset.z-=.061*back+.024*accent
    return out,offset
keyframes(rig,sc,acting,[('Draw',14),('Volley',19),('Hex',19),('Channel',28),('Salute',61)])
rig.animation_data.action=bpy.data.actions['Idle']
sc.frame_end=89;sc.frame_set(0)
sc.name='Order | Pilgrims of Vesper'
save(sc)
choose(sc,1)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'Order.blend'),compress=True)

