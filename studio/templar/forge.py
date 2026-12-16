"""Create the Vesper knight, an interchangeable skinned costume on a single rig.
Run from the project root with Blender in background mode. Dimensions in metres.
Design coordinates below are (right on front view, depth towards viewer, up).
"""
import bpy
import math
from math import sin, cos, pi, tau, sqrt, exp, radians
from pathlib import Path
from mathutils import Vector, Matrix, Quaternion

import sys

HERE=Path(__file__).resolve().parent
ROOT=HERE.parent.parent
sys.path.insert(0,str(HERE))
sys.path.insert(0,str(HERE.parent))
from craft import *
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.fps=30
sc.render.fps_base=1
sc.unit_settings.system='METRIC'
sc.name="Vesper | Keeper of the Last Light"
steel='Nightsteel'
gold='Sunmetal'
rim='Silver'
hide='Hide'
red='Oxblood'
black='Charcoal'
mail='Mail'
lit='Ember'
mats={}
for name,base in [(steel,(.09,.135,.19)),(rim,(.42,.42,.45)),(hide,(.085,.036,.022)),(mail,(.1,.1,.112)),(black,(.033,.025,.023)),(gold,(.5,.31,.11)),(red,(.32,.012,.016)),(lit,(1,.29,.03))]:
    mat=bpy.data.materials.new(name)
    mats[name]=mat
    mat.diffuse_color=(*base,1)
    mat.use_nodes=True
    mat.use_backface_culling=False
    nodes=mat.node_tree.nodes
    shader=nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*base,1)
    def link(a,x,b,y):mat.node_tree.links.new(a.outputs[x],b.inputs[y])
    if name==lit:
        shader.inputs['Emission Color'].default_value=(1,.19,.008,1)
        shader.inputs['Emission Strength'].default_value=3.5
        continue
    def tex(layer,y):
        node=nodes.new('ShaderNodeTexImage')
        node.location=(-906,y)
        node.image=bpy.data.images.load(str(HERE/'surfaces'/(name+'_'+layer+'.png')))
        if layer!='albedo':node.image.colorspace_settings.name='Non-Color'
        node.image.pack()
        return node
    link(tex('albedo',306),0,shader,'Base Color')
    sep=nodes.new('ShaderNodeSeparateColor');sep.location=(-506,-80)
    link(tex('orm',-60),0,sep,0)
    link(sep,1,shader,'Roughness');link(sep,2,shader,'Metallic')
    bump=nodes.new('ShaderNodeNormalMap');bump.location=(-506,-360)
    link(tex('normal',-400),0,bump,1);link(bump,0,shader,'Normal')

ad=bpy.data.armatures.new('Keeper • bones')
rig=bpy.data.objects.new('Keeper',ad)
sc.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
ad.display_type='OCTAHEDRAL'
bpy.ops.object.mode_set(mode='EDIT')
bind(sc,rig,mats)
joint('Pelvis',(0,0,.956),(0,0,1.078))
joint('Spine',(0,0,1.078),(0,0,1.285),'Pelvis')
joint('Ribs',(0,0,1.285),(0,0,1.553),'Spine')
joint('Head',(0,0,1.57),(0,0,1.864),'Ribs')
for i in range(3):
    joint('Cape'+str(i),(0,-.16-.113*i,1.52-.417*i),(0,-.273-.113*i,1.103-.417*i),'Ribs' if i==0 else 'Cape'+str(i-1))
sides=[(-1,'.R'),(1,'.L')]
for k,side in sides:
    joint('Thigh'+side,(k*.116,0,.954),(k*.124,.025,.521),'Pelvis')
    joint('Shin'+side,(k*.124,.025,.521),(k*.128,0,.1),'Thigh'+side)
    joint('Foot'+side,(k*.128,0,.1),(k*.128,.193,.04),'Shin'+side)
    joint('Arm'+side,(k*.235,0,1.51),(k*.308,-.03,1.212),'Ribs')
    joint('Forearm'+side,(k*.308,-.03,1.212),(k*.326,.064,.946),'Arm'+side)
    joint('Hand'+side,(k*.326,.064,.946),(k*.331,.094,.827),'Forearm'+side)
joint('Grip',(-.333,.094,.874),(-.333,.314,.874),'Hand.R')
bpy.ops.object.mode_set(mode='OBJECT')
rig.select_set(False)
def drape(a,t,p):
    f=.004*sin(16*a+t*4)+.003*cos(23*a-t*1.7)
    return (p[0]+f*sin(a),p[1]+f*cos(a),p[2])
def chest(p):
    if p[2]<1.17:return weighted('Pelvis','Spine',(p[2]-1.018)/.15)
    return weighted('Spine','Ribs',(p[2]-1.17)/.16)
def torso():
    begin()
    loft([(.832,.181,.135),(.943,.206,.153),(1.052,.174,.124),(1.154,.164,.116),(1.232,.177,.131),
          (1.305,.198,.14,.003),(1.393,.225,.161,.012),(1.487,.244,.143),(1.541,.205,.117),(1.58,.13,.10),(1.597,.068,.068)],black,chest,36,drape)
    loft([(1.486,.09,.1),(1.536,.092,.084),(1.641,.086,.086)],mail,'Ribs')
    # The lower coat splits at the front so the knees have room to move.
    def coat(u,t,extra=0):
        a=(.39*(1-t)**2+.018)+(tau-2*(.39*(1-t)**2+.018))*u
        wave=(.011+.004*cos(a*6-t*4))*sin(15*a+1.4*t)*(1-t)
        return ((.337-.151*t+extra+wave)*sin(a),(.243-.111*t+extra+wave)*cos(a)-.022*(1-t),.654+.383*t+(.137*cos(a)+.018*sin(5*a))*(1-t))
    def skirt(p):
        side='.L' if p[0]>0 else '.R'
        return weighted('Pelvis','Thigh'+side,clamp((1-p[2])/.43)*clamp((p[1]+.19)/.28))
    part.patch(48,10,coat,black,skirt,(2.4,.72))
    for t in (.025,.074):line(samples(48,lambda u:coat(u,t,.004)),.004,hide,skirt)
    for u in [0,1]:line(samples(10,lambda t:coat(u,t,.003)),.008,hide,skirt)
    for k,side in sides:
        x=k*.126
        def leg(p):
            if p[2]>.8:return weighted('Thigh'+side,'Pelvis',(p[2]-.8)/.183)
            return weighted('Shin'+side,'Thigh'+side,(p[2]-.442)/.146)
        loft([(.32,.066,.075,0,x),(.474,.071,.07,.025,x),(.53,.079,.079,.027,x),(.58,.085,.091,.02,x),(.686,.094,.101,.011,x),(.759,.106,.114,.012,x),(.883,.112,.122,0,k*.109),(.968,.105,.106,0,k*.099)],black,leg,18,drape)
        loft([(.447,.079,.081,.021,x),(.523,.087,.087,.027,x),(.611,.098,.101,.021,x)],mail,leg,20)
        arm='Arm'+side;low='Forearm'+side;hand='Hand'+side
        def elbow(p):return weighted(low,arm,(p[2]-1.144)/.135)
        loft([(.934,.039,.038,.076,k*.328),(1.01,.048,.051,.047,k*.32),(1.132,.055,.06,0,k*.312),(1.207,.064,.065,-.019,k*.308),(1.303,.078,.078,-.025,k*.285),(1.434,.087,.094,-.009,k*.251),(1.516,.097,.095,0,k*.234),(1.568,.079,.067,0,k*.232),(1.598,.018,.026,0,k*.209)],mail,elbow,20)
        loft([(1.254,.086,.086,-.018,k*.299),(1.298,.094,.091,-.016,k*.292),(1.338,.087,.089,-.015,k*.281),(1.403,.096,.098,-.012,k*.267),(1.477,.105,.102,0,k*.247),(1.555,.1,.091,0,k*.229),(1.583,.074,.066,0,k*.213),(1.597,.021,.021,0,k*.205)],black,arm,24,drape)
        ring((k*.299,-.018,1.257),(.086,.086),.007,hide,arm,18)
        ring((k*.292,-.016,1.298),(.094,.091),.006,hide,arm,18)
        loft([(.947,.05,.05,.065,k*.325),(.964,.056,.058,.059,k*.324),(1.09,.076,.081,.011,k*.316),(1.155,.078,.078,-.009,k*.313),(1.171,.069,.069,-.016,k*.313)],hide,low,20)
        for j in range(4):
            t=j/3
            ring((k*(.326-.013*t),.064-.074*t,.959+.192*t),(.055+.022*t,.057+.022*t),.006,black if j==1 else hide,low,16,.006)
            oval((k*(.374+.007*t),.099-.061*t,.96+.19*t),(.007,.006,.007),gold,low,8,4)
        # Closed leather gloves with four articulated-looking finger plates.
        loft([(.802,.0001,.0001,.112,k*.329),(.811,.025,.036,.113,k*.329),(.83,.044,.061,.111,k*.332),(.9,.048,.063,.092,k*.331),(.949,.039,.045,.068,k*.328),(.974,.048,.052,.064,k*.326)],hide,hand,18)
        for j in range(4):
            z=.902-.023*j
            path=[(k*.355,.121,z+.008),(k*.348,.148,z+.003),(k*.317,.154,z),(k*.292,.131,z-.007),(k*.298,.11,z-.009)]
            line(path,.015,black,hand,.011,7)
        line([(k*.312,.096,.921),(k*.288,.109,.909),(k*.289,.137,.89),(k*.295,.142,.874)],.023,hide,hand,.014,8)
        boot='Foot'+side
        loft([(.01,.074,.142,.065,x),(.024,.076,.158,.077,x),(.04,.078,.161,.08,x),(.075,.077,.156,.076,x),
             (.087,.07,.136,.061,x),(.116,.064,.101,.03,x),(.15,.058,.071,0,x)],hide,boot,24)
        loft([(.005,.079,.156,.077,x),(.021,.081,.164,.079,x),(.034,.079,.163,.079,x)],black,boot,24)
        ring((x,.079,.036),(.079,.163),.005,hide,boot)
        calf='Shin'+side
        loft([(.096,.061,.071,0,x),(.137,.067,.079,0,x),(.177,.062,.071,0,x),(.252,.07,.078,-.006,x),(.349,.083,.088,-.005,x),(.41,.087,.087,.011,x),(.437,.084,.081,.012,x)],hide,calf,18,drape)
        for j in range(3):
            ring((x,-.001,.143+.021*j),(.066,.077),.009,hide,calf,18,.009*sin(j*4))
        for z in (.382,.413,.434):ring((x,.011,z),(.086,.092),.008,black if z==.413 else hide,calf,18)
        for j in range(6):
            h=.21+.025*j
            line([(x-.022,.077,h),(x+.022,.078,h+.022)],.0033,black,calf,n=5)
            line([(x+.022,.077,h),(x-.022,.078,h+.022)],.0033,black,calf,n=5)
    bake('Wayfarer')

def costume():
    begin()
    # Swallow-tail mantle, grading its weight over three vertebrae.
    def cape(u,v,f=0):
        k=u*2-1
        length=v*(1.265-.147*k*k-.016*cos(12*pi*u))
        tear=abs(sin(23*u+2)*cos(15*u))*v**16*.062
        wave=.043*sin(29*u+1.2*v)+.023*sin(49*u-2*v)+.011*sin(65*u)
        return (k*(.253+.147*v+.023*sin(3*v))+.036*v*v,-.201-.334*v+.091*k*k+wave*(.36+.64*v)+f,1.536-length+tear)
    def weight(p):
        z=p[2]
        if z>1.39:return weighted('Cape0','Ribs',(z-1.39)/.162)
        if z>.901:return weighted('Cape1','Cape0',(z-.901)/.38)
        return weighted('Cape2','Cape1',(z-.485)/.402)
    part.patch(64,24,cape,red,weight,(1.18,2.36))
    for u in [.016,.046,.954,.984]:
        line(samples(24,lambda v:cape(u,v,-.004)),.005 if u in [.016,.984] else .0025,gold,weight,n=5)
    for v in [.881,.913]:
        line(samples(64,lambda u:cape(u,v,-.004)),.0037,gold,weight,n=5)
    def stitch(fn,w=.004,n=24):
        line(samples(n,lambda v:cape(*fn(v),-.006)),w,gold,weight,n=5)
    # Motif of a black sun with two streaming ribbons, sewn onto the cloth.
    for R in [1,.84]:
        stitch(lambda u:(.5+R*.164*cos(u*tau),.362+R*.079*sin(u*tau)),.005 if R==1 else .003,52)
    for k in (-1,1):
        stitch(lambda u:(.5+k*(.263*sin(u*pi)**1.1)*(1-.58*u),.208+u*.415),.004,34)
        stitch(lambda u:(.5+k*.057*sin(u*pi),.24+.24*u),.005)
        stitch(lambda u:(.5+k*.026*sin(pi*u),.489+.26*u),.003)
        for j in range(3):
            stitch(lambda u:(.5+k*(.064+.086*u+j*.025),.461+j*.012-.06*u),.0037,10)
    stitch(lambda u:(.5,.16+u*.62),.006)
    for j in range(18):
        a=j*tau/18;w=.029 if j%2 else .053
        stitch(lambda u:(.5+(.178+u*w)*sin(a),.362+(.086+w*u*.48)*cos(a)),.0035,5)
    bake('Mantle')
    begin()
    # Load-bearing belt and asymmetric purse.
    loft([(.947,.212,.153),(.963,.22,.168),(1.037,.205,.154),(1.048,.196,.15)],hide,'Pelvis',36)
    for h,w,d in [(.956,.221,.168),(1.033,.209,.158)]:ring((0,0,h),(w,d),.005,gold,'Pelvis',36)
    line([(-.053,.177,.962),(-.053,.177,1.03),(.053,.177,1.03),(.053,.177,.962),(-.053,.177,.962)],.008,gold,'Pelvis',n=8)
    line([(-.02,.18,.994),(.058,.18,.994)],.005,gold,'Pelvis')
    for i in range(16):
        a=.47+i*(tau-.94)/15
        oval((.218*sin(a),.166*cos(a),.997),(.008,.007,.008),gold,'Pelvis',7,4)
    for j in [0,1]:
        x=.201+.037*j;d=.087-.122*j
        loft([(.832,.035,.052,d,x),(.848,.057,.061,d,x),(.912,.057,.062,d,x),(.972,.046,.055,d,x),(.986,.024,.036,d,x)],hide,'Pelvis',14)
        ring((x,d,.918),(.057,.063),.008,black,'Pelvis',14)
        oval((x+.036,d+.049,.918),(.011,.012,.011),gold,'Pelvis',8,5)
    for k,side in sides:
        def tab(u,v):
            x=.087*u-.0435
            return (x*k+k*(.055+.009*v),.223+.043*v+.006*sin(u*10+v),.957-v*(.317+.046*sin(u*pi)+.022*k))
        b=lambda p:weighted('Thigh'+side,'Pelvis',(p[2]-.667)/.264)
        part.patch(12,9,tab,red,b,(.245,.81))
        for u in [.047,.953]:line(samples(11,lambda v:tab(u,v)),.0037,gold,b,n=5)
        line(samples(12,lambda u:tab(u,.911)),.004,gold,b,n=5)
    # Scarf wrapped diagonally, then pinned at the left shoulder.
    for j in range(3):
        def wrap(u,v):
            a=u*tau
            radius=(.247-j*.029-v*.046+.011*sin(6*a+v+j))
            return (radius*sin(a),(.21-j*.016-v*.03+.006*cos(8*a+2*v))*cos(a),1.51+j*.033+v*.079-.037*cos(a)-.027*sin(2*a+j))
        part.patch(42,5,wrap,red,'Ribs',(1.44,.28))
        line(samples(42,lambda u:wrap(u,.023)),.005,gold if j==0 else red,'Ribs',n=6)
    bake('Vestments')

def headwear():
    head='Head'
    begin()
    # Mask, recessed eye slits and a cloth hood with successively smaller open sections.
    loft([(1.55,.059,.056),(1.614,.083,.097,.017),(1.714,.103,.103,.025),(1.77,.101,.109,.02),(1.83,.071,.077,.016),(1.86,.008,.008)],black,head)
    for k,_ in sides:
        line([(k*.011,.134,1.735),(k*.035,.13,1.734),(k*.063,.112,1.738),(k*.082,.094,1.749)],.014,black,head,.008,8)
        line([(k*.017,.149,1.732),(k*.037,.144,1.735),(k*.061,.133,1.741)],.0021,lit,head,.0007,6)
        line([(k*.008,.141,1.737),(k*.042,.128,1.751),(k*.074,.111,1.757),(k*.1,.083,1.747)],.008,hide,head,.014,7)
    def mask(u,t):
        a=(u-.5)*pi
        return (.098*sin(a),.036+(.089+.024*t)*cos(a)+.016*exp(-abs(a)*5),1.583+.117*t+.018*cos(a*4)*t*t+.008*cos(a*2))
    part.patch(26,8,mask,hide,head,(.51,.23))
    for t in (.29,.9,1):line(samples(26,lambda u:mask(u,t)),.0029,gold if t==1 else black,head,n=5)
    for k,_ in sides:
        for j in range(3):
            line(samples(7,lambda t:mask(.5+k*(.071+j*.038-.033*t),.84-.46*t)),.0038,black,head,n=5)
    def hood(u,v):
        a=(u*2-1)*pi
        z=cos(a);x=sin(a)
        r=.142*(1+.059*sin(13*a+v*5))*(1-.85*v**6)
        return (r*x*(1-.127*cos(2*a)),.153-.324*v-.043*x*x+.066*max(0,z)**9*(1-v),1.71+.162*z*(1-v**5)+.033*max(0,z)*sin(v*pi)-.024*v)
    part.patch(48,13,hood,black,head,(1.63,.54))
    for v in [.007,.048,.099]:
        line(samples(48,lambda u:hood(u,v)),.0065 if v==.007 else .0038,red if v!=.048 else gold,head,n=6)
    for k,_ in sides:
        for j in range(2):
            line([(k*(.108+j*.014),.105,1.789),(k*(.119+j*.021),.09,1.7),(k*.142,.05,1.626),(k*.185,.066,1.561)],.016,black,head,.029,9)
    for k,_ in sides:
        line([(0,.206,1.876),(k*.034,.172,1.886),(k*.067,.087,1.897),(k*.055,-.032,1.89)],.006,gold,head,.0024)
        for j in range(4):
            line([(k*.064,.167,1.654-.022*j),(k*.138,.138,1.653-.027*j),(k*.172,.089,1.631-.018*j),(k*.205,.042,1.54)],.018,red,head,.011)
    oval((0,.214,1.863),(.023,.011,.031),gold,head,10,6)
    oval((0,.223,1.865),(.012,.006,.017),black,head,10,6)
    bake('Cowl')
    begin()
    # Cantor's armet. A dark slot separates the swept brow from the raised bevor.
    loft([(1.561,.071,.074),(1.63,.098,.107),(1.729,.116,.121,.003),(1.779,.114,.127),(1.84,.093,.107),(1.877,.054,.069),(1.891,.005,.01)],steel,head,36)
    def visor(u,v):
        a=(u-.5)*3.7
        f=max(0,cos(a))
        return ((.088+.034*v)*sin(a),(.104+.037*v)*cos(a)+f**8*(.026+.028*v),1.586+.153*v+.021*(1-f)-.012*f**4*v)
    def brow(u,v):
        a=(u-.5)*3.77
        f=max(0,cos(a))
        return ((.125-.071*v*v)*sin(a),(.143-.078*v*v)*cos(a)+.054*f**7*(1-v)**2,1.759+.12*v+.03*(1-f)*(1-v))
    part.patch(32,7,visor,steel,head,(.717,.301))
    part.patch(32,7,brow,steel,head,(.704,.231))
    for f,v,r,c in [(visor,.05,.005,rim),(visor,.982,.0058,gold),(brow,.018,.007,gold),(brow,.19,.003,rim)]:
        line(samples(32,lambda u:f(u,v)),r,c,head)
    for k,_ in sides:
        line([(k*.009,.183,1.743),(k*.066,.146,1.752),(k*.115,.076,1.76)],.0052,lit,head,.0018,7)
        for j in range(5):
            line(samples(6,lambda t:visor(.5+k*(.03+.033*j+.042*t),.82-t*(.64-.068*j))),.0048,black,head,.002,6)
        for j in range(3):
            line(samples(10,lambda t:brow(.5+k*((.031+.064*j)*(1-.5*t)+.104*t),.141+.86*t)),.0055,rim if j else gold,head,.0025)
        # Curved gilt fins on each temple, wing-shaped from the isometric view.
        for j in range(4):
            def fin(u,t):
                return (k*(.116+.037*t+.012*u+.005*j),.013-.146*t-.045*u+.018*j,1.702+.017*j+t*(.111+.03*j)+sin(pi*t)*(.028+.031*u))
            part.patch(4,8,fin,gold if j%2 else steel,head,(.072,.382),k==1)
            line(samples(9,lambda t:fin(.09,t)),.007,gold,head,.002)
        oval((k*.121,.001,1.746),(.021,.04,.042),gold,head,14,8)
        oval((k*.137,.001,1.746),(.011,.026,.026),steel,head,12,7)
    line([(0,.147,1.598),(0,.192,1.73),(0,.199,1.759),(0,.135,1.836),(0,.04,1.898),(0,-.066,1.882),(0,-.125,1.806)],.005,gold,head,.011,8)
    # Narrow crimson horsehair swept away from the lens.
    for i in range(7):
        x=(i-3)*.008
        line([(x,.024,1.89),(x*1.16,.013,1.929),(x*1.27,-.069,1.952-.004*i),(x,-.151,1.937-.005*i),(x*1.18,-.215,1.883-.01*i),(x*1.37,-.277,1.757+.016*i)],.01,red,head,.0013,7)
    bake('Armet')


def apparel():
    begin()
    def diagonal(u,t):
        d=.145+.046*sin(t*pi)-.007*cos(2*pi*t)
        return (-.154+.339*t+.045*(u-.5),d+.017*cos((u-.5)*pi),1.034+.464*t-.041*(u-.5))
    part.patch(6,22,diagonal,hide,chest,(.12,.91))
    for u in (.04,.96):line(samples(22,lambda t:diagonal(u,t)),.003,black,chest)
    for j in range(4):
        for k,_ in sides:
            h=1.132+.073*j
            line([(k*.015,.143+.014*j,h),(k*.127,.111+.013*j,h+.026),(k*.173,.018,h+.052)],.006,hide,chest)
            oval((k*.028,.154+.015*j,h),(.007,.005,.007),gold,chest,8,4)
    for j in range(4):
        for k,side in sides:
            z=1.318+j*.045
            x=k*(.29-.015*j)
            ring((x,-.017,z),(.093+j*.003,.099+j*.002),.005,hide,'Arm'+side,18,k*.011)
    circle((.139,.179,1.512),.044,.007,gold,'Ribs',20)
    oval((.139,.174,1.512),(.043,.013,.044),hide,'Ribs')
    oval((.139,.19,1.512),(.017,.009,.023),gold,'Ribs')
    bake('Baldric')
    begin()
    ribs='Ribs'
    # Fluted breastplate with a high central keel and a fan of embossed ridges.
    def carapace(u,v):
        a=u*tau
        f=max(0,cos(a))
        r=.176+.073*sin(v*pi*.789)
        groove=(.006+.002*sin(v*pi))*sin(a*19)**2*f**3
        return ((r+groove)*sin(a),(.145+.051*sin(v*pi)+groove)*cos(a)+.038*f**16+.006*v,1.206+.301*v-.062*f**6*(1-v)**3-.024*f**4*v**5)
    part.patch(68,12,carapace,steel,ribs,(2.1,.59))
    for v,c,r in [(0,gold,.009),(.075,rim,.003),(.923,gold,.004),(1,gold,.009)]:
        line(samples(68,lambda u:carapace(u,v)),r,c,ribs)
    for k,side in sides:
        for j in range(4):
            def scroll(t):return carapace(k*(.009+.011*j+t**1.48*(.111-.007*j)),.156+j*.054+t*.54)
            line(samples(15,scroll),.0065 if j==3 else .0039,rim if j%2==0 else gold,ribs,.0024)
        for j in range(6):
            p=carapace(k*(.031+j*.03),.896)
            oval((p[0],p[1]+.003,p[2]),(.005,.005,.005),gold,ribs,8,4)
    for j in range(3):
        h=1.039+j*.056
        loft([(h,.2,.157,.009),(h+.019,.201,.163,.01),(h+.093,.189,.149,.012)],steel,chest,32)
        ring((0,.011,h+.011),(.204,.164),.006,gold if j!=1 else rim,chest,32,-.003)
    # The bell-star brooch repeats the embroidery on the back.
    for r,w,m in [(.066,.007,gold),(.048,.004,rim),(.023,.006,gold)]:circle((0,.243,1.361),r,w,m,ribs,30)
    oval((0,.228,1.361),(.062,.013,.062),black,ribs,24,9)
    for i in range(14):
        a=i*tau/14
        R=.09 if i%7 else .119
        line([(.048*sin(a),.246,1.361+.048*cos(a)),(.063*sin(a),.248,1.361+.063*cos(a)),(R*sin(a),.213,1.361+R*cos(a))],.006,gold,ribs,.001)
    oval((0,.248,1.361),(.015,.014,.02),lit,ribs,12,7)
    for k,side in sides:
        arm='Arm'+side;low='Forearm'+side;hand='Hand'+side
        # Layered shoulder lames. The high left guard is the signature silhouette.
        boost=1 if k==1 else .77
        for j in range(3):
            def shoulder(u,v):
                a=(u-.5)*4.28
                R=(.144+.014*j)*boost
                r=R*(1+.059*sin(7*a)**2-.27*v**2)
                return (k*(.312-.017*j+r*cos(a)+.016*(1-v)),1.08*r*sin(a)-.017,1.308+.068*j+.091*v+.037*(1-cos(a))+.022*cos(3*a)*(1-v))
            part.patch(26,5,shoulder,steel,arm,(.821,.18),k<0)
            for v in [0,.171]:line(samples(26,lambda u:shoulder(u,v)),.006,gold if v==0 else rim,arm,n=5)
        def pauldron(u,v):
            a=u*tau
            r=boost*(.183-.046*v-.136*v*v)+.008*sin(11*a)**2
            return (k*(.258+r*sin(a)-.036*v),r*cos(a)*.912,1.498+.119*v+boost*.077*max(0,sin(a))**3*(1-v*.72))
        part.patch(44,10,pauldron,steel,arm,(1.39,.33))
        for v in [.023,.22,.94]:line(samples(44,lambda u:pauldron(u,v)),.009 if v==.023 else .005,gold,arm)
        for j in range(9):
            u=.866+j*.0525
            line(samples(7,lambda t:pauldron(u,.16+.8*t)),.005,rim if j%2 else gold,arm,.003)
        for j in range(3):
            p=V(pauldron(.179+j*.071,.38));tip=p+V((k*.076,-.051,.145*boost))
            line([p,p+V((k*.047,-.022,.062)),tip],.021,gold,arm,.002,8)
        if k==1:
            oval((.291,.161,1.503),(.051,.016,.057),red,arm,16,8)
            circle((.291,.175,1.503),.047,.006,gold,arm,20,1.1)
            line([(.291,.183,1.55),(.291,.186,1.467)],.007,gold,arm,.003,6)
            for j in range(2):
                line(samples(20,lambda u:(.084+u*.184,.184+.043*cos(u*3.14),1.428+.078*u-(.042+.031*j)*sin(u*pi))),.004,gold,ribs,n=5)
        # Steel cuffs and articulated knuckles.
        loft([(.929,.059,.062,.07,.328*k),(.974,.069,.073,.059,.326*k),(1.057,.078,.083,.029,.32*k),(1.143,.087,.092,-.006,.315*k),(1.177,.081,.086,-.019,.313*k)],steel,low,21)
        for t in [0,.2,.78,.97]:
            ring(((.328-.015*t)*k,.072-.09*t,.934+.235*t),(.064+.024*t,.066+.025*t),.006,gold if t!=.2 else rim,low,18)
        for j in range(3):
            line([(.376*k,.107,.952),((.394+j*.003)*k,.064-.031*j,1.076),(.387*k,.02-.024*j,1.169)],.004,rim,low)
        loft([(.867,.05,.061,.099,k*.335),(.898,.055,.069,.094,k*.333),(.959,.054,.054,.069,k*.327)],steel,hand,16)
        for j in range(4):
            z=.904-.0227*j
            line([(k*.356,.134,z+.006),(k*.345,.154,z),(k*.322,.16,z)],.011,rim,hand,.008,6)
        for j in range(3):
            def tasset(u,t):
                a=.007+u*1.89
                return (k*(.117+(.129+.023*t)*sin(a)),.184*cos(a)+.039+.025*t,.944-.066*j-.094*t-.028*cos(a*1.8)+.017*u)
            thigh='Thigh'+side
            part.patch(18,4,tasset,steel,thigh,(.43,.136),k<0)
            line(samples(18,lambda u:tasset(u,1)),.005,gold,thigh)
            for f in [.081,.912]:
                oval(tasset(f,.783),(.007,.008,.007),gold,thigh,7,4)
        calf='Shin'+side
        for top in [False,True]:
            def greave(u,v):
                a=(u-.5)*3.76
                f=cos(a)
                if top:return (k*(.126+(.093+.012*sin(v*pi))*sin(a)),.028+(.086+.032*sin(v*pi))*f,.457+.137*v+.064*f**6*v)
                return (k*(.126+(.077+.017*v)*sin(a)),.008+.087*f+.021*f**10,.115+.348*v+.027*(1-f)*(1-v))
            part.patch(24,7,greave,steel,calf,(.546,.281 if top else .63),k<0)
            for f in [0,1]:line(samples(24,lambda u:greave(u,f)),.006,gold,calf)
            for u in [.235,.5,.765]:line(samples(7,lambda t:greave(u,t)),.005,rim,calf,.003)
        foot='Foot'+side
        for j in range(4):
            def toes(u,v):
                a=(u-.5)*pi*.98
                return (k*(.126+.077*sin(a)),.067+.032*j+.05*v+.011*cos(a),.034+(.093-.011*j)*cos(a)+.002*v)
            part.patch(14,3,toes,steel,foot,(.27,.099),k>0)
            line(samples(14,lambda u:toes(u,1)),.004,rim,foot)
    # Crimson and brass knight's gorget overlaps the neck of the cuirass.
    loft([(1.483,.223,.189),(1.511,.217,.191),(1.533,.173,.17),(1.558,.144,.162),(1.575,.137,.158)],steel,ribs,38,lambda a,t,p:(p[0],p[1],p[2]-.026*cos(a)))
    for z,r,d in [(1.495,.224,.194),(1.532,.179,.176),(1.568,.148,.166)]:
        ring((0,0,z),(r,d),.005,gold,ribs,32,-.026)
    bake('Harness')
    begin()
    # The relic is stitched above the halo on the cape.
    def relic(p):
        return weighted('Cape0','Ribs',(p[2]-1.39)/.162)
    for R in [.069,.087]:
        circle((0,-.31,1.321),R,.005,gold,relic,24)
    for j in range(12):
        a=tau*j/12
        line([(.072*sin(a),-.307,1.321+.072*cos(a)),(.099*sin(a),-.31,1.321+.099*cos(a))],.005,gold,relic,.001)
    oval((0,-.296,1.321),(.068,.022,.068),steel,relic,16,7)
    oval((0,-.318,1.321),(.021,.015,.041),lit,relic,12,8)
    bake('Reliquary')

def regalia():
    # A stylised fantasy relic. The inlaid version is unlocked by later drops.
    begin()
    b='Grip'
    def P(x,h,d=0):return (-.331+x,.094+h,.872+d)
    line([P(0,-.172),P(0,.177)],.018,hide,b,.019,10)
    for i in range(12):line([P(-.016,i*.02-.14,.01),P(0,i*.02-.134,.02),P(.016,i*.02-.128,.01)],.003,gold,b,n=5)
    oval(P(0,-.159),(.036,.04,.036),gold,b,12,8)
    for k,_ in sides:
        line([P(0,.147),P(k*.056,.144),P(k*.11,.133),P(k*.142,.152),P(k*.168,.194)],.027,gold,b,.004,9)
        line([P(0,.17),P(k*.048,.195),P(k*.077,.235)],.017,steel,b,.002)
        for j in [-1,1]:
            def blade(u,v):
                r=.062*(1-.37*v)*(1-v**8)
                return P(k*u*r,.156+.927*v,j*(1-u)*.024*(1-v**5))
            part.patch(3,18,blade,rim,b,(.119,1.5),j*k>0)
            line(samples(16,lambda t:blade(.955,t)),.0036,rim,b,.0006,5)
        line([P(k*.012,.218,.012),P(k*.007,.936,.011),P(0,1.059,.004)],.003,steel,b,.0008)
    bake('Pilgrim')
    begin()
    oval(P(0,.156),(.032,.046,.032),lit,b,12,7)
    for k,_ in sides:
        for j in [-1,1]:
            line([P(0,.175,.032*j),P(k*.05,.29,.012*j),P(k*.011,.412,.022*j),P(0,1.036,.01*j)],.0057,lit,b,.0025,7)
            line([P(0,.159,.026*j),P(k*.082,.172,.012*j),P(k*.128,.257),P(k*.116,.305)],.013,gold,b,.002,6)
    bake('Dawn')


if __name__=='__main__':
    torso();costume();headwear();apparel();regalia()
    print("Mesh",sum(len(o.data.polygons) for o in sc.objects if o.type=='MESH'),"quads",len(ad.bones),"bones")
    from motion import record
    record(rig,sc)
    from publish import export
    export(rig,sc,HERE,ROOT)

