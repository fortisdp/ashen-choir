"""Keyframe the actions in Blender; clips are in-place to match the game navmesh."""
import bpy
from mathutils import Vector, Matrix, Quaternion
from math import sin, cos, pi, tau, atan2, acos, hypot, radians, degrees, sqrt

def clamp(u):
    return max(0,min(1,u))
def curve(u):
    a=clamp(u)
    return a*a*(3-2*a)
def phases(t,knots):
    for (l,x),(r,y) in zip(knots,knots[1:]):
        if t<=r:
            return x+(y-x)*curve((t-l)/(r-l))
    return knots[-1][1]
def Q(x=0,y=0,z=0):
    return Quaternion((0,0,1),radians(z)) @ Quaternion((0,1,0),radians(y)) @ Quaternion((1,0,0),radians(x))

def keyframes(rig,sc,pose,clips):
    rig.animation_data_create()
    axes={p.name:p.bone.matrix_local.to_quaternion() for p in rig.pose.bones}
    for name,frames in clips:
        action=bpy.data.actions.new(name)
        action.use_fake_user=True
        rig.animation_data.action=action
        prev={}
        for frame in range(frames+1):
            rot,offset=pose(name,frame/frames)
            for p in rig.pose.bones:
                ax=axes[p.name]
                q=ax.inverted() @ rot[p.name] @ ax
                if p.name in prev and q.dot(prev[p.name])<0:q.negate()
                p.rotation_mode='QUATERNION'
                p.rotation_quaternion=q
                prev[p.name]=q
                p.keyframe_insert('rotation_quaternion',frame=frame,group=p.name)
                if p.name=='Pelvis':
                    p.location=ax.inverted() @ offset
                    p.keyframe_insert('location',frame=frame,group=p.name)
    rig.animation_data.action=bpy.data.actions[clips[0][0]]
    sc.frame_start=0;sc.frame_end=clips[0][1]-1;sc.frame_set(0)
