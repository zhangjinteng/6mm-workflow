"""Sculpt the head in turnaround-pixel coordinates; export in the TwinBraids frame."""
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "public/braided-hair"
parts = []
tau = 2*np.pi
scale = np.array([.00114,-.00118,.00118])
origin = np.array([0,1.927,-.009])


def add(name, rows, mat="skin", flip=False):
    h,w,_ = rows.shape
    pos = rows.reshape(-1,3)*scale+origin
    a = (np.arange(h-1)[:,None]*w+np.arange(w-1)).ravel()
    tri = np.stack([a,a+1,a+w,a+1,a+w+1,a+w],axis=-1).reshape(-1,3)
    if flip:
        tri = tri[:,::-1]
    p,q,r = pos[tri].transpose(1,0,2)
    face = np.cross(q-p,r-p)
    normals = np.zeros_like(pos)
    for i in tri.T:
        np.add.at(normals,i,face)
    normals = normals.reshape(rows.shape)
    normals[:,0] += normals[:,-1]
    normals[:,-1] = normals[:,0]
    normals = normals.reshape(-1,3)
    normals /= np.maximum(1e-18,np.linalg.norm(normals,axis=1,keepdims=True))
    if name.startswith("Cranium"):
        field=normals.reshape(h,w,3)
        pad=np.pad(field,((8,8),(0,0),(0,0)),mode="edge")
        k=np.exp(-.5*(np.arange(-8,9)/3.4)**2)
        soft=sum(weight*pad[i:i+h] for i,weight in enumerate(k/k.sum()))
        cheek=.87*(1-np.exp(-(rows[:,:,0]/72)**4)*np.exp(-((rows[:,:,1]-447)/90)**4))
        field[:]=field*(1-cheek[:,:,None])+soft*cheek[:,:,None]
        normals/=np.maximum(1e-18,np.linalg.norm(normals,axis=1,keepdims=True))
    parts.append((name,mat,pos,normals,tri.flatten()))


def xyz(x,y,z):
    return np.stack(np.broadcast_arrays(x,y,z),axis=-1)


def gauss(x,y,cx,cy,wx,wy):
    return np.exp(-((x-cx)/wx)**2-((y-cy)/wy)**2)


def smile(x):
    return 497-14*(np.minimum(abs(x)/65,1.25)**2.45)


def relief(x,y):
    ax = abs(x)
    d = (-14*gauss(ax,y,115,356,64,51)+7*gauss(ax,y,111,277,83,29)
         +13*gauss(ax,y,146,435,65,48)+6*gauss(x,y,0,547,57,29))
    d += 12*gauss(x,y,0,391,22,47)+31*gauss(x,y,0,431,24,18)
    d += 16*gauss(ax,y,22,440,12,11)-11*gauss(ax,y,16,447,5,4)
    d += 3*gauss(x,y,0,449,5,7)-3*gauss(x,y,0,465,7,11)
    dy = y-smile(x)
    lip = np.exp(-(x/58)**6)
    d += lip*(6*np.exp(-((dy+5)/5)**2)+8*np.exp(-((dy-7)/7)**2)
              -5*np.exp(-(dy/2.5)**2))-4*gauss(ax,y,64,482,7,6)
    return d


reference = np.array(Image.open(ROOT / "head-reference.png").convert("L"))


def outlines(left,right):
    mask = reference[:,left:right] < 238
    rows = np.flatnonzero(mask.any(axis=1))
    return rows, left+mask[rows].argmax(axis=1), right-1-mask[rows,::-1].argmax(axis=1)


sy, near, far = outlines(738,1435)
fy, fl, fr = outlines(80,685)
temple_rows = [326,378,430,472,508,541]
temple_widths = [241,230,215,202,183,149]

def smooth(a,sigma):
    n=int(np.ceil(3*sigma))
    kernel=np.exp(-.5*(np.arange(-n,n+1)/sigma)**2)
    return np.convolve(np.pad(a,n,mode="edge"),kernel/kernel.sum(),mode="valid")


# Remove pixel stair steps before differentiating the surface for PBR lighting.
# A separate cheek envelope keeps the lip break from indenting an entire ring.
near=smooth(near,1.4)
far=smooth(far,2.4)
fr=smooth(fr,2)
fl=smooth(fl,2)
bare=1095-near-relief(0,sy)
neutral=bare+(smooth(bare,16)-bare)*np.exp(-((sy-458)/72)**6)


def section(y):
    raw_width = (np.interp(y,fy,fr)-np.interp(y,fy,fl))/2
    # Exclude ears from the skull width only where they break the front silhouette.
    ear = np.clip((y-337)/22,0,1)*np.clip((519-y)/28,0,1)
    w = raw_width*(1-ear)+np.interp(y,temple_rows,temple_widths)*ear
    front = np.interp(y,sy,neutral)
    rear = 1095-np.interp(y,sy,far)
    return np.maximum(.05,w),front,rear


def depth(x,y,c,front,rear):
    v = (front+rear)/2+(front-rear)/2*np.sign(c)*abs(c)**np.where(c>0,.83,1)
    # Profile landmarks: iris at x~890, lateral canthus at ~950, brow tail at ~960.
    ax=abs(x)
    inset=(1-np.exp(-(ax/49)**3))*np.exp(-(ax/206)**8)
    orbit=32*np.exp(-((y-363)/87)**4)+25*np.exp(-((y-242)/59)**4)
    cheek=30*np.exp(-((y-485)/28)**2)*np.exp(-((ax-68)/43)**2)*(1-np.exp(-(ax/28)**2))
    # Brow tail recedes around the temple; the lower iris stays nearly vertical
    # in profile instead of tilting towards the cheek.
    brow_t=np.clip((ax-65)/126,0,1)
    brow_y=248-19*np.sin(np.pi*brow_t)+43*brow_t**2
    brow=28*brow_t**1.25*np.exp(-((y-brow_y)/34)**2-(np.maximum(ax-191,0)/21)**2)
    iris=6*gauss(ax,y,108,386,63,26)
    correction=np.interp(y,sy,bare-neutral)*np.exp(-(x/36)**2)
    return v+(relief(x,y)+correction-inset*orbit-cheek)*np.maximum(c,0)**2+(iris-brow)*np.clip(c*4,0,1)


def face_z(x,y):
    width,front,rear = section(y)
    co = np.sqrt(np.maximum(0,1-(x/width)**2))
    return depth(x,y,co,front,rear)


# Extra scanlines resolve the nose, lip break and the rapid chin-to-neck turn.
ys = np.unique(np.r_[np.arange(36,675,3),np.arange(405,522,1.5),np.arange(569,601),674])
y = ys[:,None]
ang = np.linspace(0,tau,201)[None,:]
w,fp,bp = section(y)
c,s = np.cos(ang),np.sin(ang)
x = w*s
z = depth(x,y,c,fp,bp)
skin=xyz(x,y,z)
for index in (0,-1):
    pole=skin[index].copy()
    pole[:,0]*=.001
    pole[:,2]=pole[:,2].mean()+(pole[:,2]-pole[:,2].mean())*.001
    pole[:,1]+=(-.2 if index==0 else .2)
    skin=np.concatenate(([pole],skin) if index==0 else (skin,[pole]))
add("Cranium, cheeks, nose, lips and neck",skin,flip=True)


def strand(name,path,radius,mat,flatten=(1,1,1)):
    tangent = np.gradient(path,axis=0)
    tangent /= np.linalg.norm(tangent,axis=1,keepdims=True)
    ref = np.eye(3)[np.argmin(np.max(abs(tangent),axis=0))]
    n = np.cross(tangent,ref)
    n /= np.linalg.norm(n,axis=1,keepdims=True)
    b = np.cross(tangent,n)
    a = np.linspace(0,tau,15)[None,:,None]
    ring = np.cos(a)*n[:,None,:]+np.sin(a)*b[:,None,:]
    add(name,path[:,None,:]+ring*np.asarray(radius)[:,None,None]*flatten,mat,True)


def disk(name,func,mat,flip=False):
    r,a = np.meshgrid(np.linspace(.0001,1,29),np.linspace(0,tau,97),indexing="ij")
    add(name,func(r*np.cos(a),r*np.sin(a)),mat,flip)


def eye_uv(u,v):
    return 115+56*u,363+v*np.where(v<0,55,46)-3*u+5*u*u


def eye_depth(x,y):
    u=(abs(x)-115)/56
    d=y-363+3*u-5*u*u
    v=d/np.where(d<0,55,46)
    return face_z(x,y)+1.0+25*np.maximum(0,1-u*u-v*v)**.69


for side,label in [(-1,"L"),(1,"R")]:
    def eye(u,v):
        x,y=eye_uv(u,v)
        return xyz(side*x,y,eye_depth(x,y))
    disk("Eye white."+label,eye,"sclera",side<0)
    def iris(u,v):
        x,y=102+39*u,365+41*v
        return xyz(side*x,y,eye_depth(x,y)+1.2+3*(1-u*u-v*v))
    disk("Sculpted iris."+label,iris,"iris",side<0)
    for upper in [True,False]:
        a=np.linspace(0,np.pi,80)
        u,v=np.cos(a),np.sin(a)*(-1 if upper else 1)
        x,y=eye_uv(u,v)
        taper=.13+.87*np.sin(a)**.65
        path=xyz(side*x,y,face_z(x,y)+1.8)
        strand(("Upper lid." if upper else "Lower lid.")+label,path,taper*(4.9 if upper else 2.9),"skin")
        if upper:
            strand("Lash line."+label,path+[0,1,2.6],taper*1.6,"brow")
    for k in range(5):
        a=.22+k*.215
        x,y=eye_uv(np.cos(a),-np.sin(a))
        t=np.linspace(0,1,14)
        xx=x+(11-k)*t
        yy=y-(3+k)*t-6*t*t
        strand(f"Lash.{label}.{k}",xyz(side*xx,yy,face_z(xx,yy)+2+3*t),
               1.9*(1-.97*t),"brow")
    t=np.linspace(0,1,65)
    xx=65+126*t
    yy=248-19*np.sin(np.pi*t)+43*t*t
    strand("Brow."+label,xyz(side*xx,yy,face_z(xx,yy)+2.8),
           (np.sin(np.pi*t)**.62*8+.15)*(1-.36*t),"brow",(1,1,.52))

    # A forward-tilted pinna with a recessed concha and a raised inner fold.
    def ear(u,v):
        x=side*(225+26*u-9*v)
        y=421+72*v
        r=np.sqrt(u*u+v*v)
        lift=(14+17*np.exp(-((r-.78)/.17)**2)-16*np.exp(-((u+.12)/.49)**2-(v/.56)**2)
              +8*np.exp(-((u-.1-.24*np.cos(v*3))/.16)**2-((v+.03)/.6)**2))
        return xyz(x+side*.96*lift,y,-59-52*u+21*v)
    disk("Pinna."+label,ear,"skin",side<0)
    def ear_back(u,v):
        p=ear(u,v)
        bulge=np.maximum(0,1-u*u-v*v)**.66
        return p-xyz(side*30*bulge,0*bulge,5*bulge)
    disk("Back of ear."+label,ear_back,"skin",side>0)

x=np.linspace(-64,64,92)
t=np.linspace(0,np.pi,len(x))
y=smile(x)
strand("Smile crease",xyz(x,y,face_z(x,y)+1.5),.15+1.5*np.sin(t)**.45,"lips")


def prepare_panels():
    image=reference
    panels=[]
    for center in [384,1095,1783]:
        p=image[:,center-302:center+303].copy()
        for row in p:
            good=np.flatnonzero(row<237)
            if good.size:
                row[:]=np.interp(np.arange(len(row)),good,row[good])
            else:
                row[:]=200
        panels.append(p)
    return panels


panels=prepare_panels()


def baked_clay(pos,name):
    x,y,z=((pos-origin)/scale).T
    def sample(i,x):
        xx=np.clip(302+x,0,603.999)
        yy=np.clip(y,0,722.999)
        j,k=xx.astype(int),yy.astype(int)
        a,b=xx-j,yy-k
        im=panels[i]
        return (1-b)*((1-a)*im[k,j]+a*im[k,j+1])+b*((1-a)*im[k+1,j]+a*im[k+1,j+1])
    # Use the front over both eyes, profile around the pinna and rear over the occiput.
    w,front,rear=section(y)
    co=np.clip((z-(front+rear)/2)/np.maximum(1,(front-rear)/2),-1,1)
    # At the chin/neck the centre of each cross-section moves by over 100 px.
    # Using the origin as its centre paints the front jawline across the cheek.
    f=np.clip((abs(co)-.50)/.43,0,1)
    f=f*f*(3-2*f)
    if name.startswith("Cranium"):
        # Don't stamp an eye or ear from the profile onto the skin underneath.
        eye_patch=gauss(-z,y,-178,355,54,64)*(co>0)
        f=np.maximum(f,eye_patch*.92)
    tone=sample(1,-z)*(1-f)+np.where(co>=0,sample(0,x),sample(2,-x))*f
    if name.startswith(("Eye white.","Sculpted iris.","Upper lid.","Lower lid.","Lash")):
        # The outer (visible in profile) half owns the registered profile image;
        # keep the medial half of the same surface registered to its front view.
        p=np.clip((abs(x)-93)/29,0,1)
        p=p*p*(3-2*p)
        tone=sample(0,x)*(1-p)+sample(1,-z)*p
    if name.startswith("Brow."):
        tone=np.minimum(tone,171+18*((abs(x)-112)/92)**2)
    if name=="Smile crease":
        tone=np.minimum(tone,132+28*(abs(x)/65)**2)
    if name.startswith("Pinna."):
        tone=sample(1,-z)
    elif name.startswith("Back of ear."):
        tone=sample(2,-x)
    gray=tone/255
    value=np.uint8(np.round(255*((gray+.055)/1.055)**2.4))
    return np.stack([value,value,value,np.full_like(value,255)],axis=-1)


def write(name,hair=False,clay=False):
    if hair:
        raw=(ROOT / ("TwinBraids-Clay.glb" if clay else "TwinBraids.glb")).read_bytes()
        n=struct.unpack_from("<I",raw,12)[0]
        doc=json.loads(raw[20:20+n])
        blob=bytearray(raw[28+n:])
    else:
        doc=dict(asset={"version":"2.0"},scene=0,scenes=[{"nodes":[]}],nodes=[],meshes=[],
                 materials=[],accessors=[],bufferViews=[])
        blob=bytearray()
    if clay:
        doc["extensionsUsed"]=sorted(set(doc.get("extensionsUsed",[]))|{"KHR_materials_unlit"})
    root=len(doc["nodes"])
    doc["scenes"][0]["nodes"].append(root)
    children=[]
    doc["nodes"].append(dict(name="PortraitHead",children=children))
    materials={}
    for key,col in dict(skin=[.83,.55,.40],sclera=[.94,.91,.85],iris=[.105,.060,.038],
                        brow=[.073,.038,.025],lips=[.35,.14,.10]).items():
        materials[key]=len(doc["materials"])
        doc["materials"].append(dict(name=key,pbrMetallicRoughness=dict(
            baseColorFactor=([1,1,1] if clay else col)+[1],roughnessFactor=.72,metallicFactor=0)))
        if clay:
            doc["materials"][-1]["extensions"]={"KHR_materials_unlit":{}}
    def attr(a,index=False,position=False,color=False):
        a=a.astype("u1" if color else "<u2" if index else "<f4")
        blob.extend(b"\0"*(-len(blob)%4))
        info=dict(bufferView=len(doc["bufferViews"]),count=len(a),componentType=5121 if color else 5123 if index else 5126,
                  type="VEC4" if color else "SCALAR" if index else "VEC3")
        if color:
            info["normalized"]=True
        if position:
            info.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
        doc["bufferViews"].append(dict(buffer=0,byteOffset=len(blob),byteLength=a.nbytes,target=34963 if index else 34962))
        blob.extend(a.tobytes())
        doc["accessors"].append(info)
        return len(doc["accessors"])-1
    for nm,mat,p,n,idx in parts:
        children.append(len(doc["nodes"]))
        doc["nodes"].append(dict(name=nm,mesh=len(doc["meshes"])))
        attrs=dict(POSITION=attr(p,position=True),NORMAL=attr(n))
        if clay:
            attrs["COLOR_0"]=attr(baked_clay(p,nm),color=True)
        doc["meshes"].append(dict(name=nm,primitives=[dict(attributes=attrs,indices=attr(idx,True),material=materials[mat])]))
    blob.extend(b"\0"*(-len(blob)%4))
    doc["buffers"]=[dict(byteLength=len(blob))]
    j=json.dumps(doc,separators=(",",":")).encode()
    j+=b" "*(-len(j)%4)
    (ROOT / name).write_bytes(struct.pack("<4sII",b"glTF",2,28+len(j)+len(blob))
        +struct.pack("<I4s",len(j),b"JSON")+j+struct.pack("<I4s",len(blob),b"BIN\0")+blob)


write("PortraitHead.glb")
write("PortraitTwinBraids.glb",hair=True)
write("PortraitHead-Clay.glb",clay=True)
write("PortraitTwinBraids-Clay.glb",hair=True,clay=True)
