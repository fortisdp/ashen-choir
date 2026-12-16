"""In-place clips with diagonal trot, quadruped flexion and independent ear and jaw cues."""
from animate import *
sides=[(-1,'.R'),(1,'.L')]
tail=[(-.64,.893),(-.879,.781),(-1.123,.515),(-1.413,.365)]
chains=[
    ('Pelvis',['Haunch','Shank','Hock','Hindpaw'],[(-.46,.82),(-.319,.548),(-.61,.307),(-.53,.114),(-.361,.046)]),
    ('Chest',['Shoulder','Foreleg','Forepaw'],[(.449,.904),(.312,.563),(.459,.114),(.627,.05)])]
clips=[('Rest',90),('Prowl',31),('Trot',18),('Bite',27),('Leap',35),('Howl',43),('Stagger',12),('Fall',22)]
def ik(points,front,d,h):
    def length(i):
        x,y=points[i];u,v=points[i+1]
        return hypot(x-u,y-v)
    a,b=length(0),length(1)
    root,knee,end=points[:3]
    def angle(p,q):return atan2(p[0]-q[0],p[1]-q[1])
    l=max(abs(a-b)+.0001,min(a+b-.00001,hypot(d,h)))
    tilt=atan2(-d,h)
    sign=1 if front else -1
    top=tilt+sign*acos((l*l+a*a-b*b)/(2*l*a))-angle(root,knee)
    bottom=tilt-sign*acos((l*l+b*b-a*a)/(2*l*b))-angle(knee,end)
    return degrees(top),degrees(bottom)
def pose(name,t):
    a=t*tau
    def env(target,*knots):
        return phases(t,[(0,0),*knots,(1,0)]) if name==target else 0
    walk=name=='Prowl';run=name=='Trot'
    walkcycle=walk or run
    bite=env('Bite',(.35,-.56),(.68,.96),(.78,1))
    leap=env('Leap',(.216,-.85),(.396,.8),(.56,1),(.734,.22),(.78,-.299))
    air=sin(pi*clamp((t-.281)/.499)) if name=='Leap' else 0
    howl=env('Howl',(.16,-.213),(.421,.93),(.678,1),(.79,.91))
    stagger=env('Stagger',(.247,1),(.53,.47))
    fall=curve(t/.802) if name=='Fall' else 0
    jaws=env('Howl',(.239,.05),(.37,1),(.754,.79),(.863,.416))+env('Bite',(.35,.125),(.63,.987),(.704,1),(.786,-.07))+env('Leap',(.225,.1),(.557,1),(.711,.79),(.781,0))
    crouch=env('Leap',(.194,1),(.32,0),(.656,0),(.802,.856))+env('Bite',(.287,1),(.657,.4),(.83,.316))
    alert=env('Bite',(.15,1),(.634,.966),(.811,.134))+env('Leap',(.168,1),(.481,1),(.811,.26))
    bob=.007*sin(a)
    if walkcycle:bob=(-.041-.027*cos(2*a)) if run else (-.016-.011*cos(2*a))
    dz=bob+.482*air-.162*crouch-.037*stagger-.554*fall
    dd=.124*bite-.061*stagger-.072*crouch
    tilt=1.18*sin(a)-9*leap+7*bite+9*crouch-3*howl
    nod=2.6*sin(a+.53)-12*leap-22*howl-6*bite-14*stagger
    out={'Pelvis':Q(0,88*fall,0),'Chest':Q(tilt,0,2.1*sin(a)),
         'Neck':Q(nod,2.2*cos(a),3.14*sin(a+.41)-15*stagger),
         'Skull':Q(1.29*cos(a)-25*howl-tilt*.61-nod*.34+13*stagger+3*bite,3*stagger,-4.2*cos(a)-9*stagger),
         'Jaw':Q(3+1.8*sin(2*a)+29*jaws+4*run)}
    for j in range(3):
        out['Tail'+str(j)]=Q((14*run+27*air-12*howl)/(1+j)+5*cos(a-.94*j),0,9*sin(a-.847*j)+6*fall)
    for idx,(k,side) in enumerate(sides):
        out['Ear'+side]=Q(-51*alert+3.8*cos(2*a+idx)-14*stagger,-k*21*alert,k*7*sin(a+idx))
        for front,(parent,labels,points) in enumerate(chains):
            u=(t+idx*.5+(0 if front else (.45 if run else .692)))%1
            step=lift=toe=0
            if walkcycle:
                stance=.375 if run else .574
                stride=1.93 if run else 1.04
                s=(u+stance*.5)%1
                if s<stance:
                    step=(stance*.5-s)*stride
                    toe=22*curve((s/stance-.739)/.261)
                else:
                    v=(s-stance)/(1-stance)
                    step=-.5*stance*stride*cos(v*pi)
                    lift=(.213 if run else .101)*sin(v*pi)**1.49
                    toe=phases(v,[(0,22),(.271,54),(.712,3),(.898,-11),(1,0)])
            step+=(1 if front else -1)*air*.392+(.15*bite if front else 0)
            lift+=air*(.168 if front else .088)+.28*fall
            toe+=air*(-21 if front else 41)+47*fall
            hipD,hipZ=points[0]
            targetD,targetZ=points[2]
            if front:
                b=radians(tilt)
                hipD,hipZ=(-.09+(hipD+.09)*cos(b)+(hipZ-.86)*sin(b),.86+(hipZ-.86)*cos(b)-(hipD+.09)*sin(b))
            shift=step-dd
            h=hipZ-targetZ+dz-.482*air+.554*fall-lift
            upper,lower=ik(points,front,targetD-hipD+shift*(1 if front else .74),h)
            angles=[upper,lower]
            if not front:angles.append(-shift*67+toe*.38)
            angles.append(toe)
            prev=tilt if front else 0
            for label,rot in zip(labels,angles):
                out[label+side]=Q(rot-prev)
                prev=rot
    return out, Vector((-.22*fall,-dd,dz))
def record(rig,sc):keyframes(rig,sc,pose,clips)

