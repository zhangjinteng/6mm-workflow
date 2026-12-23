"""Build the bob, lining and plaits in the coordinate system of the clay turnaround."""
import json
import math
import struct
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1] / "public/braided-hair"
TAU = math.tau
source = np.asarray(Image.open(ROOT / "sculpt-reference.png").convert("L"), dtype=float)
doc = dict(asset={"version": "2.0", "generator": "6MM hair sculpt"}, scene=0,
           scenes=[{"nodes": [0]}], nodes=[{"name": "TwinBraids", "children": []}],
           meshes=[], accessors=[], bufferViews=[], materials=[],
           extensionsUsed=["KHR_materials_unlit"])
blob = bytearray()


def interp(x, knots, values):
    """Monotone cubic Hermite interpolation of traced profile landmarks."""
    k, val = np.asarray(knots), np.asarray(values)
    slopes = np.diff(val) / np.diff(k)
    m = np.zeros(len(k))
    m[0], m[-1] = slopes[0], slopes[-1]
    for j, (a, b) in enumerate(zip(slopes, slopes[1:]), 1):
        if a*b > 0:
            m[j] = 2*a*b/(a+b)
    x = np.clip(x, k[0], k[-1])
    i = np.clip(np.searchsorted(k, x)-1, 0, len(k)-2)
    span = k[i+1]-k[i]
    t = (x-k[i])/span
    return (1-t)**2*((1+2*t)*val[i]+span*t*m[i]) + t*t*((3-2*t)*val[i+1]+span*(t-1)*m[i+1])


def extended_panel(center):
    # Extend boundary colours a few pixels beyond the mask so the white
    # backdrop never gets baked onto an oblique or sub-pixel silhouette.
    panel = source[:, center-325:center+326].copy()
    mask_image = Image.fromarray((255*(panel<218)).astype("uint8"))
    mask = np.asarray(mask_image.filter(ImageFilter.MinFilter(5))) / 255
    filled = np.full_like(panel,174)

    def box_sum(values, radius):
        padded = np.pad(values, radius, mode="constant")
        acc = np.pad(padded.cumsum(0).cumsum(1), ((1,0),(1,0)))
        d = radius*2+1
        return acc[d:,d:]-acc[:-d,d:]-acc[d:,:-d]+acc[:-d,:-d]

    # Smoothly extend the pigment into the small unobserved margins.
    for radius in (100,32,10,3):
        weight = box_sum(mask,radius)
        np.divide(box_sum(panel*mask,radius),weight,out=filled,where=weight>0)
    return np.where(mask>0,panel,filled)



front, side, back = [extended_panel(c) for c in (436, 1087, 1744)]
# A seam-safe planar albedo atlas for close-up views of the sculpt.
# Each panel covers the same 651 x 724 pixel window used by sample().
Image.fromarray(np.concatenate((front,side,back),axis=1).astype("uint8")).save(ROOT/"clay-albedo.png")
front_pitch, back_pitch = .015, .078


def sample(panel, x, y):
    x = np.clip(x+325, 0, panel.shape[1]-1.001)
    y = np.clip(y, 0, panel.shape[0]-1.001)
    i, j = x.astype(int), y.astype(int)
    a, b = x-i, y-j
    return ((1-b)*((1-a)*panel[j,i]+a*panel[j,i+1])
            + b*((1-a)*panel[j+1,i]+a*panel[j+1,i+1]))


def clay_values(pos, normals, lining, detail):
    x, h, z = pos.T
    yf = 320 - h*math.cos(front_pitch) + z*math.sin(front_pitch)
    yb = 320 - h*math.cos(back_pitch) - z*math.sin(back_pitch)
    # The plaits are farther from the cameras than the fringe; all three
    # reference drawings register their ties at the same image row.
    if detail:
        yf = yb = 320-h
    if detail:
        # Front, profile and back have slightly different braid spacing. Keep
        # the thickness of each lobe and tie within its own registered panel.
        frac = np.clip((yf-478)/120,0,1)
        palm = np.sign(x)
        xf = x + palm*(5-1.5*frac)
        xb = -(x-palm*(3+5*frac))
        xs = -z + 2.5*frac
    else:
        xf, xb, xs = x,-x,-z
        # The far nape sits higher when seen through the frontal opening.
        # Register this bounded patch without projecting the gap between
        # the two braids onto the lining.
        far = np.clip((-z+10)/65,0,1)
        weight = np.clip((yf-458)/78,0,1)**2
        yf = yf-14*far*weight
    scenes = np.stack([sample(front,xf,yf), sample(side,xs,320-h), sample(back,xb,yb)],axis=1)
    nx, ny, nz = normals.T
    if lining:
        # The smooth inner wall is visible through the opening below the fringe.
        return np.clip(.80*scenes[:,0]+.20*(152+9*ny), 99, 177), scenes
    strengths = np.stack([np.maximum(nz,0), abs(nx), np.maximum(-nz,0)],axis=1)
    weights = strengths**2.4 + .0001
    gray = (scenes*weights).sum(axis=1)/weights.sum(axis=1)
    softbox = 168 + 15*ny + 5*nx + 4*nz
    return np.clip(.68*gray+.32*softbox, 84, 206), scenes


def accessor(arr, kind, component, target, bounds=False, normalized=False):
    blob.extend(bytes(-len(blob) % 4))
    data = np.ascontiguousarray(arr).tobytes()
    doc["bufferViews"].append(dict(buffer=0, byteOffset=len(blob), byteLength=len(data), target=target))
    info = dict(bufferView=len(doc["bufferViews"])-1, componentType=component, count=len(arr), type=kind)
    if bounds:
        info.update(min=arr.min(axis=0).tolist(), max=arr.max(axis=0).tolist())
    if normalized:
        info["normalized"] = True
    doc["accessors"].append(info)
    blob.extend(data)
    return len(doc["accessors"])-1


def mesh(name, pos, material=0, reverse=False, periodic=False, lining=False):
    rows, cols, _ = pos.shape
    r, c = np.indices((rows-1, cols-1))
    i = r*cols+c
    faces = np.stack([i,i+1,i+cols,i+1,i+cols+1,i+cols],axis=-1).reshape(-1,3)
    if reverse:
        faces = faces[:, ::-1]
    points = pos.reshape(-1,3)
    normals = np.zeros_like(points)
    cross = np.cross(points[faces[:,1]]-points[faces[:,0]], points[faces[:,2]]-points[faces[:,0]])
    for corner in faces.T:
        np.add.at(normals, corner, cross)
    normals = normals.reshape(pos.shape)
    if periodic:
        normals[:,0] += normals[:,-1]
        normals[:,-1] = normals[:,0]
    normals = normals.reshape(-1,3)
    lengths = np.linalg.norm(normals,axis=1)
    normals /= np.maximum(lengths[:,None],1e-12)
    normals[lengths<1e-10] = [0,1,0]
    level, directions = clay_values(points,normals,lining,name.startswith(("Woven","Hair tie","Feathered")))
    level /= 255
    linear = ((level+.055)/1.055)**2.4
    colors = np.repeat(np.rint(linear[:,None]*255).astype('u1'),3,axis=1)
    # Normalized RGB byte attributes need a four-byte vertex stride in glTF.
    colors = np.column_stack([colors, np.full(len(colors),255,dtype='u1')])
    world = (points*.0012 + [0,1.62,-.012]).astype('<f4')
    attrs = dict(POSITION=accessor(world,'VEC3',5126,34962,bounds=True),
                 NORMAL=accessor(normals.astype('<f4'),'VEC3',5126,34962),
                 COLOR_0=accessor(colors,'VEC4',5121,34962,normalized=True),
                 _clayviews=accessor(np.column_stack([np.rint(255*((directions/255+.055)/1.055)**2.4).astype("u1"), np.full(len(points),255,dtype="u1")]),"VEC4",5121,34962,normalized=True))
    big = len(points)>65535
    indices = accessor(faces.ravel().astype('<u4' if big else '<u2'),'SCALAR',5125 if big else 5123,34963)
    doc["nodes"][0]["children"].append(len(doc["nodes"]))
    doc["nodes"].append(dict(name=name,mesh=len(doc["meshes"])))
    doc["meshes"].append(dict(name=name,primitives=[dict(attributes=attrs,indices=indices,material=material)]))


# Ring sections traced in image pixels. Each has maximum half-width, face-side
# depth, far depth, depth of the widest cheek, and width of the facial opening.
rows = np.array([
    [58,.3,-18,-18.6,-18.3,0], [61,66,40,-67,-15,0], [75,119,101,-126,-10,0],
    [100,164,159,-174,-8,0],[135,198,205,-211,-5,0],[190,237,246,-246,-2,0],
    [250,262,268,-265,0,0],[280,269,270,-270,0,0],[305,272,267,-271,0,0],
    [320,272.5,265,-271,-1,0],[326,273,263,-271,-1,32],[327.5,273,248,-271,-2,93],
    [329,273,220,-271,-3,125],[335,273,186,-270,-5,157],[344,273,143,-269,-10,183],
    [353,272,102,-267,-16,195],[372,270,83,-263,-28,200],[400,266,61,-255,-54,205],
    [420,260,36,-248,-70,207],[439,252,-25,-237,-89,206],[460,241,-71,-224,-114,202],
    [480,226,-83,-208,-142,196],[493,208,-86,-191,-151,189],[506,186,-86,-170,-140,176],
    [520,158,-82,-147,-125,151],[532,119,-77,-122,-104,115],
    [540,71,-72,-102,-89,70],[545,1,-68,-73,-71,.6]
],float)


def crown():
    # Denser rings around the blunt fringe and the nape's return curl.
    ys = np.unique(np.r_[np.linspace(58,545,182),rows[:,0],np.arange(309,337,1)])
    y, a = np.meshgrid(ys,np.linspace(-np.pi,np.pi,461),indexing='ij')
    width,zfront,zback,zside,opening = [interp(y,rows[:,0],col) for col in rows.T[1:]]
    k = abs(a)
    start = np.arcsin(np.minimum(opening/width,.996))
    phi = np.where(k<np.pi/2, start+(np.pi/2-start)*k/(np.pi/2), k)
    x = np.sign(a)*width*np.sin(phi)
    z = zside + np.where(k<np.pi/2, (zfront-zside)*np.cos(phi)/np.cos(start), (zside-zback)*np.cos(phi))
    # Duplicate the front rim vertex after the fringe opens; split the mesh
    # into mirrored wings below rather than bridging the aperture with faces.
    h = 320-y
    h -= 17*np.exp(-(x/23)**2)*np.exp(-((y-60)/43)**2)
    h += 8*np.exp(-(x/22)**2)*np.exp(-((y-545)/26)**2)
    edge = np.exp(-(k/.13)**2)
    # use absolute x from the uncut front arcs for the individual fringe tips
    frontness = np.clip((z-96)/95,0,1)
    progression = np.sin(np.clip((y-66)/252,0,1)*np.pi/2)**.9
    relief = np.zeros_like(x)
    for end in [-184,-150,-98,-35,12,68,138,183]:
        offset = x-end*progression
        depth = 4+4*progression
        relief -= depth*np.exp(-(offset/(2.8+2*progression))**2)*frontness
        h += (5+8*abs(end)/190)*np.exp(-(offset/3.6)**2)*np.exp(-((y-329)/19)**2)*frontness
    # Swept sections converge just above the plait rather than pointing
    # straight down the scalp. Define their courses in the profile plane.
    sideweight = np.clip((abs(x)/np.maximum(width,1)-.4)/.48,0,1)
    for heights,depths,depth in [
        ([73,140,230,322,400,448,482],[46,79,78,50,-25,-122,-176],9),
        ([68,140,230,325,402,458,482],[41,8,-43,-112,-157,-175,-179],8),
        ([65,140,226,326,415,482],[-42,-122,-177,-213,-204,-182],6),
    ]:
        delta = z-interp(y,heights,depths)
        size=8 + 4*np.sin(np.pi*np.clip((y-65)/430,0,1))
        relief += (-depth*np.exp(-(delta/size)**2)+2*np.exp(-((delta-size*1.7)/(size*2))**2))*sideweight*np.clip((490-y)/19,0,1)
    # Paired leaf-like panels run from the rear part into the low ties.
    fraction = np.clip(abs(x)/198,0,1)
    rear = np.clip((-z-48)/100,0,1)
    for line,depth,spread in [(284+205*fraction**.50,9,12),
                              (467+35*np.sin(np.pi*fraction)+20*fraction,8,11)]:
        relief -= depth*np.exp(-((y-line)/spread)**2)*rear
    relief -= 8*np.exp(-(x/6.7)**2)*rear
    radial = np.maximum(1,np.hypot(x,z))
    x += relief*x/radial
    z += relief*z/radial
    # Soften the edge of the aperture inwards.
    z -= edge*np.maximum(0,opening/207)*1.4
    return np.stack([x,h,z],axis=-1)


outer = crown()
mid = outer.shape[1]//2
# Each side gets its own front edge vertex; before the opening the two coincide.
for sign, wing in [(-1,outer[:,:mid+1].copy()), (1,outer[:,mid:].copy())]:
    end = -1 if sign<0 else 0
    y = np.unique(np.r_[np.linspace(58,545,182),rows[:,0],np.arange(309,337,1)])
    wing[:,end,0] = sign*interp(y,rows[:,0],rows[:,-1])
    if sign<0:
        wing = wing[:,::-1]
    label = "L" if sign<0 else "R"
    mesh("Sculpted fringe and swept crown."+label,wing,reverse=sign>0)
    inner = wing.copy()
    inner[:,:,0] *= .966
    inner[:,:,2] *= .960
    inner[:,:,1] *= .979
    mesh("Concave inner shell."+label,inner,material=2,reverse=sign<0,lining=True)
    seam = np.stack([wing[:,0],(wing[:,0]+inner[:,0])*.5+[0,-1.5,0],inner[:,0]],axis=1)
    mesh("Soft fringe lip."+label,seam,reverse=sign<0)
    mesh("Nape hem."+label,np.stack([wing[-1],inner[-1]]),reverse=sign>0)


def tube(name, path, radius, material=0, flatten=1.0):
    tangent = np.gradient(path,axis=0)
    tangent /= np.linalg.norm(tangent,axis=1,keepdims=True)
    seed = np.eye(3)[np.argmin(np.max(abs(tangent),axis=0))]
    n = np.cross(tangent,seed)
    n /= np.linalg.norm(n,axis=1,keepdims=True)
    b = np.cross(tangent,n)
    a = np.linspace(0,TAU,31)[:,None]
    ring = np.cos(a)*n[:,None,:]+flatten*np.sin(a)*b[:,None,:]
    mesh(name,path[:,None,:]+ring*radius[:,None,None],material,periodic=True)


for sign, label in [(-1,"L"),(1,"R")]:
    def braid_axis(t):
        return np.stack([sign*(195+45*t+1.5*t*t),320-(478+119*t),-154-14*t],axis=-1)
    t = np.linspace(0,1,113)
    for j in range(3):
        phase = TAU*(.86*t+j/3+.12)
        r = 17*(1-.45*t)
        strand = np.stack([sign*r*np.sin(phase),r*.30*np.sin(phase),r*.99*np.sin(2*phase)],axis=-1)
        tube("Woven lock."+label+str(j),braid_axis(t)+strand,20.5*(1-.52*t),flatten=.89)
    end = braid_axis(np.array(1))
    # Five small leaf-shaped ends split and curl outward below the elastics.
    for j,(cx,cy,dx,down,dz) in enumerate([
            (-4,53,-25,61,14), (0,65,-7,64,2), (7,60,15,57,-13),
            (22,46,35,39,-31), (32,33,54,25,-52)]):
        t = np.linspace(0,1,49)
        blend = 3*t*t*(1-t)
        lead = 3*(1-t)**2*t
        path = end + np.stack([sign*(lead*(j-2)*2+blend*cx+t**3*dx),
                               -(lead*23+blend*cy+t**3*down),
                               lead*(2-j)+blend*.33*dz+t**3*dz],axis=-1)
        radius=(8+5*np.sin(np.pi*t))*(1-t**2)*(.88+.12*np.sin(np.pi*t))+.15
        tube("Feathered end."+label+str(j),path,radius,flatten=.75)
    for j in range(2):
        t = np.linspace(0,TAU,81)
        loop = end + np.stack([sign*(j*2+14*np.cos(t)),4-j*7+4*np.cos(t),12*np.sin(t)],axis=-1)
        tube("Hair tie."+label+str(j),loop,np.full_like(t,4.5),1)


def write_model(filename, colors):
    doc["materials"] = [
        dict(name=name,extensions={"KHR_materials_unlit":{}},doubleSided=True,
             pbrMetallicRoughness=dict(baseColorFactor=[*color,1],roughnessFactor=.92,metallicFactor=0))
        for name,color in zip(("Hair","Ties","Lining"),[*colors,colors[0]])]
    binary = bytes(blob) + bytes(-len(blob)%4)
    doc["buffers"] = [dict(byteLength=len(binary))]
    raw = json.dumps(doc,separators=(",",":")).encode()
    raw += b" "*(-len(raw)%4)
    (ROOT/filename).write_bytes(struct.pack("<4sII",b"glTF",2,28+len(raw)+len(binary))+
                                struct.pack("<I4s",len(raw),b"JSON")+raw+struct.pack("<I4s",len(binary),b"BIN\0")+binary)


write_model("TwinBraids-Clay.glb", [(1,1,1),(1,1,1)])
write_model("TwinBraids.glb", [(.19,.113,.079),(.04,.24,.61)])
