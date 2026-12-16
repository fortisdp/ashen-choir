"""Keyframe the actions in Blender; clips are in-place to match the game navmesh."""
import bpy
from mathutils import Vector, Matrix, Quaternion
from math import sin, cos, pi, tau, atan2, acos, hypot, radians, degrees, sqrt

from animate import clamp,curve,phases,Q,keyframes

def pose(name,t):
    a=t*tau
    breath=sin(a)
    walk=name=='Walk'
    run=name=='Run'
    moving=walk or run
    slash=name in ['Cut','Return','Judgement']
    power=name=='Invoke'
    dash=name=='Evade'
    spin=(1 if name=='Cut' else -1) if slash and name!='Judgement' else 0
    sweep=phases(t,[(0,0),(.18,-.65),(.37,.81),(.53,1),(.8,.28),(1,0)]) if slash else 0
    impact=phases(t,[(0,0),(.16,.27),(.33,1),(.49,.83),(.76,.29),(1,0)]) if slash else 0
    overhead=phases(t,[(0,0),(.18,1),(.36,.49),(.51,.23),(.91,0),(1,0)]) if name=='Judgement' else 0
    magic=phases(t,[(0,0),(.28,1),(.47,.92),(.86,.08),(1,0)]) if power else 0
    evade=phases(t,[(0,0),(.17,.93),(.48,1),(.78,.48),(1,0)]) if dash else 0
    punch=sin(pi*t)**2 if name=='Fist' else 0
    if name=='Fist':punch=phases(t,[(0,0),(.32,1),(.42,.94),(.68,.11),(1,0)])
    torso=spin*sweep
    hips=-4+torso*18
    tilt=0
    lean=1.5
    h=-.021-.004*breath
    side=.012*breath
    zturn=-5+torso*31+punch*21
    if moving:
        hips=sin(a)*5
        side=(.013 if run else .022)*sin(a)
        lean=(9 if run else 3)+1.4*sin(2*a+.29)
        tilt=-sin(a)*(4 if run else 2.21)
        zturn=-sin(a+.28)*(15 if run else 9)
        h=(-.058-.031*cos(2*a-.21)) if run else (-.023-.009*cos(2*a))
    else:
        lean+=impact*11-overhead*16-magic*11+evade*23+punch*8+.85*breath
        h-=.09*impact+.144*evade+.053*magic+.028*punch
    out={'Pelvis':Q(0,0,hips),'Spine':Q(lean*.58,tilt*.5,zturn*.44),
         'Ribs':Q(lean*.42,tilt*.5+torso*6,zturn*.56),
         'Head':Q(-lean*.79-1+1.9*cos(a),-tilt*.35,-.68*(hips+zturn)+1.7*sin(a+.67))}
    for idx,(k,key) in enumerate([(-1,'.R'),(1,'.L')]):
        # Solve knee and ankle from the travelling footprint instead of oscillating both joints.
        u=(t+idx*.5)%1
        if moving:
            ph=u*tau
            if run:
                # Stance is 31% of a 16-frame stride at 5.35 m/s.
                s=(u+.155)%1
                if s<=.31:
                    d=.39-2.853*s;lift=.003+.092*curve((s-.155)/.155)
                    foot=36*curve((s-.137)/.177)
                else:
                    d=phases(s,[(.31,-.494),(.39,-.567),(.65,.011),(.93,.455),(1,.39)])
                    lift=phases(s,[(.31,.095),(.48,.328),(.66,.178),(.93,.038),(1,.003)])
                    foot=phases(s,[(.31,36),(.444,62),(.76,7),(.92,-9),(1,0)])
            else:
                s=(u+.27)%1
                if s<=.54:
                    d=.178-s*.66;lift=.032*curve((s-.36)/.18)
                    foot=13*curve((s-.38)/.16)
                else:
                    d=phases(s,[(.54,-.178),(.61,-.194),(.92,.189),(1,.178)])
                    lift=phases(s,[(.54,.032),(.7,.09),(.9,.031),(1,0)])
                    foot=phases(s,[(.54,13),(.66,23),(.92,-8),(1,0)])
            spread=-k*.45
        else:
            d=-k*(.093+.143*impact+.241*evade+.073*punch)
            lift=.047*evade*(idx==1)
            foot=2+14*evade*idx
            spread=-k*(4+6*magic+2*impact)
        r=.854+h-lift
        dist=min(.8555,hypot(r,d))
        a1=acos(min(1,(dist**2+.434**2-.422**2)/(2*dist*.434)))
        a2=acos(min(1,(dist**2+.422**2-.434**2)/(2*dist*.422)))
        thigh=degrees(-atan2(d,r)-a1)+3.3
        lower=degrees(a1+a2)-6.7
        out['Thigh'+key]=Q(thigh,spread,-hips+k*3.2)
        out['Shin'+key]=Q(lower)
        out['Foot'+key]=Q(foot-thigh-lower,-spread,k*4)
        if moving:
            arm=-(29 if run else 21)*sin(ph+.12)
            elbow=(-52 if run else -19)+(10 if run else 8)*sin(ph+1.13)
            shoulder=(19 if run else 7)+arm
            palm=13 if run else -5
            roll=-k*(7 if run else 3)
            yaw=-k*(10 if run else 5)
            wrist=k*(27 if run else 21)
        else:
            shoulder=10+1.5*breath
            roll=-k*(6+.76*sin(a+.87))
            yaw=-k*4
            elbow=-27+1.7*breath
            palm=-16
            wrist=k*15
            if k==-1:
                shoulder+=-56*impact-66*overhead-69*magic+31*evade-72*punch
                elbow+=15*impact-19*overhead+17*magic+6*evade+19*punch
                roll+=17*impact+11*magic+21*evade
                yaw+=28*torso-7*overhead-22*magic
                palm+=32*impact-12*overhead+7*magic+19*evade
                wrist+=66*torso+21*overhead-18*magic+4*punch
            else:
                shoulder+=-19*impact-76*magic-54*evade+17*punch
                elbow+=-28*impact+15*magic-21*evade-34*punch
                roll-=20*impact+41*magic+11*evade
                yaw-=37*impact
        out['Arm'+key]=Q(shoulder,roll,yaw)
        out['Forearm'+key]=Q(elbow)
        out['Hand'+key]=Q(palm,0,wrist)
    # Armour and blade remain rigid within a deforming costume.
    out['Grip']=Q(-7,0,0)
    for j in range(3):
        lag=.51*j
        flutter=(sin((a*2 if moving else a)-lag)+.36*sin(a*3+.65-lag))
        capePitch=(14 if run else 6 if walk else 3) if j==0 else (6 if run else 1)
        out['Cape'+str(j)]=Q(capePitch+flutter*(2+j*1.32)+evade*(19-j*4)+magic*(6-j),sin(a-lag)*2.4, -torso*(23-j*5)+sin(a+.28-lag)*(7 if run else 2.6))
    return out,Vector((side,0,h))

def record(rig,sc):
    keyframes(rig,sc,pose,[('Idle',90),('Walk',36),('Run',16),('Cut',15),('Return',15),('Judgement',15),('Invoke',18),('Evade',11),('Fist',15)])
