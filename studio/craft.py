"""Shared, UV-mapped skinned surface builder. All positions are (right, forward, up)."""
import bpy
from math import pi,tau,sin,cos
from mathutils import Vector
from collections import defaultdict

def bind(scene,armature,materials):
    global sc,rig,ad,mats
    sc,rig,ad,mats=scene,armature,armature.data,materials

V=Vector
def xyz(p): return (p[0],-p[1],p[2])
def clamp(x): return min(1,max(0,x))
def smooth(x):
    x=clamp(x); return x*x*(3-2*x)
def blend(x,y,t): return (1-t)*x+t*y
def weighted(a,b,u):
    u=smooth(u)
    return {a:1-u,b:u}

def joint(name,base,end,parent=None):
    b=ad.edit_bones.new(name)
    b.head=xyz(base);b.tail=xyz(end)
    if parent:b.parent=ad.edit_bones[parent]
    return b
# A single draw group for each material inside each swappable costume part.
class Piece:
    def __init__(self):
        self.points=[];self.uv=[];self.faces=[];self.surface_ids=[];self.palette=[]
        self.weights=defaultdict(lambda:defaultdict(list))
    def patch(self,n,m,fn,c,b,repeat=(1,1),rev=False):
        if c not in self.palette:self.palette.append(c)
        ix=self.palette.index(c)
        for j in range(m+1):
            t=j/m
            for i in range(n+1):
                u=i/n
                p=fn(u,t)
                idx=len(self.points)
                self.points.append(xyz(p));self.uv.append((u*repeat[0],t*repeat[1]))
                weights=b(p) if callable(b) else b
                if isinstance(weights,str):weights={weights:1.0}
                for key,value in weights.items():
                    if value>.00001:self.weights[key][round(value,5)].append(idx)
                if i*j:
                    face=(idx-n-2,idx-n-1,idx,idx-1)
                    self.faces.append(face[::-1] if rev else face);self.surface_ids.append(ix)
    def bake(self,name):
        mesh=bpy.data.meshes.new(name+' | geometry')
        mesh.from_pydata(self.points,[],self.faces)
        for key in self.palette:mesh.materials.append(mats[key])
        mesh.polygons.foreach_set('material_index',self.surface_ids)
        mesh.polygons.foreach_set('use_smooth',[True]*len(self.faces))
        uv=mesh.uv_layers.new(name='Surface')
        uv.data.foreach_set('uv',[coord for f in self.faces for vid in f for coord in self.uv[vid]])
        mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        sc.collection.objects.link(obj);obj.parent=rig
        for bn,weights in self.weights.items():
            group=obj.vertex_groups.new(name=bn)
            for value,ids in weights.items():group.add(ids,value,'REPLACE')
        mod=obj.modifiers.new('Skin','ARMATURE')
        mod.object=rig
        return obj

def begin():
    part.__init__()
def bake(name):return part.bake(name)
def oval(p,r,c,b,n=10,m=6):
    def at(u,t):
        a=u*tau;v=(t-.5)*pi
        return (p[0]+r[0]*sin(a)*cos(v),p[1]+r[1]*cos(a)*cos(v),p[2]+r[2]*sin(v))
    part.patch(n,m,at,c,b,(max(.06,5*r[0]),max(.06,3*r[2])))
def line(points,w,c,b,end=None,n=6):
    # Parallel-transport cross section around a carved trim or strap.
    pts=[V(p) for p in points]
    if end==None:end=w
    tangents=[];sides=[]
    ref=V((0,0,1))
    for j,p in enumerate(pts):
        t=(pts[min(len(pts)-1,j+1)]-pts[max(0,j-1)]).normalized()
        if j==0 and abs(t.dot(ref))>.92:ref=V((1,0,0))
        a=(ref-t*t.dot(ref)).normalized()
        if a.length<.1:a=V((0,1,0))
        ref=a
        tangents.append((a,t.cross(a)))
    def f(u,t):
        j=round(t*(len(pts)-1))
        r=blend(w,end,t)
        a,d=tangents[j]
        return pts[j]+a*(r*sin(u*tau))+d*(r*cos(u*tau))
    part.patch(n,len(pts)-1,f,c,b,(w*9,max(.13,(pts[0]-pts[-1]).length*2)))
def samples(n,fn):return [fn(i/n) for i in range(n+1)]
def ring(pos,r,w,c,b,n=24,tilt=0):
    x,d,h=pos;rx,rd=r
    line(samples(n,lambda u:(x+rx*sin(u*tau),d+rd*cos(u*tau),h+tilt*cos(u*tau))),w,c,b,n=5)
def circle(pos,r,w,c,b,n=24,squeeze=1):
    x,d,h=pos
    line(samples(n,lambda u:(x+r*sin(u*tau),d,h+squeeze*r*cos(u*tau))),w,c,b,n=5)
def loft(rows,c,b,n=24,style=None,uv=None):
    # height, width, depth, optional centre depth and centre x
    def at(u,t):
        row=rows[round(t*(len(rows)-1))]
        h,r,d=row[:3]
        cd=row[3] if len(row)>3 else 0
        x=row[4] if len(row)>4 else 0
        a=tau*u
        p=x+r*sin(a),cd+d*cos(a),h
        return style(a,t,p) if style else p
    k=1.36
    part.patch(n,len(rows)-1,at,c,b,uv or (max(row[1] for row in rows)*5.6*k,abs(rows[-1][0]-rows[0][0])*k))

part=Piece()
