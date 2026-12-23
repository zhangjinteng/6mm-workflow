"""Build the standing schoolgirl GLB from the supplied turnaround (NumPy + Pillow).

Rows describe the front, side and back silhouettes in design-sheet pixels.
Every part has a closed volume and an unwrapped, three-view baked colour map.
"""
import io
import json
import math
import struct
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
reference = np.asarray(Image.open(Path(__file__).with_name("kaykit-schoolgirl") / "standing-views.png").convert("RGB"))
hero=np.asarray(Image.open(Path(__file__).with_name("kaykit-schoolgirl") / "face.png").convert("RGB"))
atlas = Image.new("RGB", (2048, 2048), "#3d3432")
meshes = []
atlas_x = atlas_y = shelf_height = 0


def smooth(x):
    x = np.clip(x, 0, 1)
    return x*x*(3-2*x)


def sample(x, y, image=reference):
    x=np.clip(x,0,image.shape[1]-1.01)
    y=np.clip(y,0,image.shape[0]-1.01)
    i,j=x.astype(int),y.astype(int)
    u,v=(x-i)[...,None],(y-j)[...,None]
    return ((1-v)*((1-u)*image[j,i]+u*image[j,i+1])
            +v*((1-u)*image[j+1,i]+u*image[j+1,i+1]))


def curve(y, knots, values):
    """Monotone cubic Hermite interpolation, also for asymmetric outlines."""
    delta=np.diff(values)/np.diff(knots)
    slopes=np.zeros_like(values)
    slopes[0],slopes[-1]=delta[0],delta[-1]
    same=delta[:-1]*delta[1:]>0
    slopes[1:-1][same]=2/(1/delta[:-1][same]+1/delta[1:][same])
    i=np.clip(np.searchsorted(knots,y)-1,0,len(knots)-2)
    step=knots[i+1]-knots[i]
    t=(y-knots[i])/step
    return ((1+2*t)*(1-t)**2*values[i]+t*(1-t)**2*step*slopes[i]
            +t*t*(3-2*t)*values[i+1]+t*t*(t-1)*step*slopes[i+1])


def part(name, rows, *, mirror=False, side_shift=0, back_shift=0,
         face=False, side_weight=1., front_weight=1., back_weight=1.,
         power=1., width=320, height=160, side_tint=None, fallback=None):
    global atlas_x,atlas_y,shelf_height
    rows=np.array(rows,float)
    top,bottom=rows[0,0],rows[-1,0]
    # The seam is at the nape. The front of the model is +Z.
    def surface(u,v):
        y=top+v*(bottom-top)
        a=(u*2-1)*math.pi
        sin,cos=np.sin(a),np.cos(a)
        sx=np.sign(sin)*np.abs(sin)**power
        cz=np.sign(cos)*np.abs(cos)**power
        l,r,near,far,bl,br=[curve(y,rows[:,0],c) for c in rows.T[1:]]
        x=(l+r)/2+(r-l)/2*sx
        side=(near+far)/2-(far-near)/2*cz
        back=(bl+br)/2-(br-bl)/2*sx
        if name=="Plait":
            braid=smooth((y-89)/9)*(1-smooth((y-119)/5))
            phase=(y-88)*.68
            x+=braid*(.64*np.sin(phase)+.54*sx*np.cos(phase*2))
            side+=braid*.62*np.cos(phase)
        # Both neutral eyes have their own convex orbit. The nose, cheeks and
        # lips turn independently in profile, with no extruded horizontal ridge.
        if face:
            ax=np.abs(x-82)
            front=np.maximum(cos,0)**2
            nose=np.exp(-((x-82)/7.)**2-((y-100)/6.)**2)
            bridge=np.exp(-((x-82)/5.5)**2-((y-92)/11.)**2)
            orbits=np.exp(-((ax-23)/9.)**2-((y-86)/8.)**2)
            cheeks=np.exp(-((ax-30)/13.)**2-((y-101)/10.)**2)
            lips=np.exp(-((x-82)/11.)**2-((y-111)/3.)**2)
            side-=front*(5.5*nose+2*bridge+2.2*orbits+2.5*cheeks+2*lips)
        angle=np.abs(a)
        fs=smooth((angle-.68)/.73)*side_weight
        bs=smooth((angle-1.80)/.69)*back_weight
        # Avoid sampling the paper immediately outside each traced contour.
        px=np.clip(x,l+np.minimum(1.25,(r-l)*.23),r-np.minimum(1.25,(r-l)*.23))
        bx=np.clip(back,bl+np.minimum(1.25,(br-bl)*.23),br-np.minimum(1.25,(br-bl)*.23))
        dx=np.clip(side,near+np.minimum(1.3,(far-near)*.24),far-np.minimum(1.3,(far-near)*.24))
        cf=sample(px,y)
        if face:
            # Transfer the higher-resolution eye and fringe details from the
            # close-up, registered independently to the neutral front view.
            for ex,ey,hx,hy in [(60,86.9,92.6,160.5),(105,85.2,178.5,155.0)]:
                rx=(px-ex)/13.8
                ry=(y-ey)/11.5
                blend=smooth((1.50-np.sqrt(rx*rx+ry*ry))/.53)*.94
                detail=sample(hx+(px-ex)*1.82,hy+(y-ey)*1.82,hero)
                cf=cf*(1-blend[...,None])+detail*blend[...,None]
        cs=sample(dx,y+side_shift)
        cb=sample(bx,y+back_shift)
        if face or name=="Neck":
            # The gap immediately under the chin in the source is white paper.
            low=smooth((y-106)/10) if face else np.ones_like(y)
            for col in (cf,cs,cb):
                paper=smooth((col.min(axis=-1)-168)/44)*smooth((34-np.ptp(col,axis=-1))/17)*low
                col[:]=col*(1-paper[...,None])+np.array([224,177,140])*paper[...,None]
        if side_tint is not None:
            color, strength=side_tint
            cs=cs*(1-strength)+np.array(color)*strength
        if fallback is not None:
            # Hidden surfaces of an arm, the shirt or a bag come from the
            # adjacent visible section of the same fabric.
            cf,cs,cb=fallback(y,sx,cz,cf,cs,cb)
        if front_weight==0:
            cf=cb
        rgb=(cf*(1-fs[...,None])+cs*fs[...,None])*(1-bs[...,None])+cb*bs[...,None]
        px3=82-x if mirror else x-82
        points=np.stack(np.broadcast_arrays(px3,(400-y),257-side),axis=-1)*.005
        return points,rgb

    # Pad each island to prevent colours bleeding between materials at reduced LOD.
    if atlas_x+width+8>atlas.width:
        atlas_x=0;atlas_y+=shelf_height;shelf_height=0
    if atlas_y+height+8>atlas.height:
        raise ValueError("texture atlas exhausted")
    tx,ty=atlas_x+4,atlas_y+4
    atlas_x+=width+8;shelf_height=max(shelf_height,height+8)
    u,v=np.meshgrid(np.linspace(0,1,width),np.linspace(0,1,height))
    _,rgb=surface(u,v)
    rgb=np.uint8(np.clip(rgb,0,255))
    atlas.paste(Image.fromarray(np.pad(rgb,((4,4),(4,4),(0,0)),mode="edge")),(tx-4,ty-4))
    cols=129 if face else 65
    nr=max(20,int((bottom-top)*.70))
    u,v=np.meshgrid(np.linspace(0,1,cols),np.linspace(0,1,nr))
    points,_=surface(u,v)
    uv=np.stack(((tx+.5+u*(width-1))/atlas.width,(ty+.5+v*(height-1))/atlas.height),axis=-1)
    positions=points.reshape(-1,3)
    coords=uv.reshape(-1,2)
    ids=np.arange(len(positions)).reshape(nr,cols)
    i=ids[:-1,:-1].ravel()
    faces=np.stack((i,i+cols,i+1,i+1,i+cols,i+cols+1),axis=-1).reshape(-1,3)
    for row,sign in [(0,1),(-1,-1)]:
        idx=len(positions)
        positions=np.vstack((positions,points[row,:-1].mean(0)))
        coords=np.vstack((coords,uv[row,cols//2]))
        ring=ids[row]
        caps=np.stack((ring[:-1],ring[1:],np.full(cols-1,idx)),axis=-1)
        faces=np.vstack((faces,caps if sign==1 else caps[:,::-1]))
    if mirror:
        faces=faces[:,::-1]
    meshes.append((name,positions,coords,faces))

# Values in each row are height, front L/R, profile nose-side/nape-side,
# and back L/R. The profile looks left, the master front looks toward +Z.
part("Head",[
 (6,71,94,259,271,425,441),(11,53,112,244,285,412,451),
 (24,36,127,216,305,392,472),(44,26,137,204,317,381,484),
 (62,23,139,205,319,378,486),(76,25,138,211,318,379,484),
 (87,27,138,214,314,381,483),(94,28,137,213,311,382,481),
 (100,32,134,213,307,386,477),(109,45,120,214,297,396,468),
 (118,54,111,217,273,404,457),(123,62,104,220,268,411,451),
 (126,70,96,225,256,418,445),(127,78,89,232,244,425,439)
],face=True,width=700,height=320)

def plait_samples(y,x,z,f,s,b):
    # Select actual woven hair and silk rather than the ear behind the root.
    def fiber(c):
        lum=np.mean(c,axis=-1)
        light=np.clip((lum-25)/90,0,1)
        warm=np.stack((33+37*light,27+30*light,25+26*light),axis=-1)
        ridge=np.cos((y-90)*.9+x*3+z*1.6)
        warm += (4.5*ridge)[...,None]
        tie=np.exp(-((y-119.8)/1.6)**4)[...,None]
        return warm*(1-tie)+np.array([52,88,106])*tie
    return fiber(f),fiber(s),fiber(b)

for mirror in (False,True):
    part("Plait",[(84,36,45,275,286,469,476),(90,32,42,278,291,471,480),
          (96,29,39,281,295,474,485),(102,27,37,287,300,475,485),
          (107,25,34,293,304,477,487),(111,24,31,297,307,479,487),
          (115,23,30,301,310,481,489),(119,22,27,304,311,483,489),
          (122,20,26,305,313,483,491),(125,17,25,307,317,485,494),
          (128,18,24,308,315,485,491),(130,21,23,310,312,486,488)],
         mirror=mirror,fallback=plait_samples,width=160,height=112)

part("Neck",[(115,64,101,239,272,415,452),(124,65,99,241,270,416,448),
             (133,65,99,245,269,415,449),(141,68,96,241,270,418,448),
             (152,78,88,240,262,425,438)],width=208,height=80)

# Only the front edge of the polo is exposed in the profile. The forearm and
# the backpack occlude the middle of the shirt on the original turnaround.
def shirt_samples(y,x,z,front,side,back):
    fabric=sample(75+2*x,np.clip(y,197,218))
    hidden=smooth((y-149)/16)*smooth((.74-z)/.45)
    side=side*(1-hidden[...,None])+fabric*hidden[...,None]
    behind=smooth((y-142)/18)
    return front,side,back*(1-behind[...,None])+fabric*behind[...,None]

part("Polo",[(131,66,100,246,272,414,450),(138,52,113,239,280,399,465),
             (146,42,122,234,281,394,469),(159,41,124,230,282,391,473),
             (178,40,125,224,282,393,472),(197,40,123,222,280,392,471),
             (212,39,126,219,280,392,473),(223,37,127,220,282,390,475),
             (229,44,120,224,282,395,470),(232,56,112,229,276,399,462)],
     power=.86,fallback=shirt_samples,width=448,height=224)

for mirror in (False,True):
    part("Sleeve",[(142,42,48,254,264,465,470),(147,38,49,250,273,463,473),
         (159,32,47,247,277,466,480),(172,27,46,246,276,467,484),
         (185,23,44,245,275,468,487),(192,24,42,246,273,469,487),
         (197,33,39,251,267,472,482)],mirror=mirror,width=272,height=128)
    # Medial arm is occluded in the turnaround; use the lateral colour there.
    def arm_samples(y,x,z,f,s,b):
        inside=smooth((x-.30)/.55)
        inside_skin=sample(np.interp(y,[190,221,249,270],[34,27,24,26]),np.clip(y,198,268))
        return f, s*(1-inside[...,None])+inside_skin*inside[...,None],b
    part("Arm and hand",[(190,28,41,248,272,471,486),(197,27,41,248,270,472,486),
         (213,23,39,243,267,472,488),(231,21,35,239,263,474,490),
         (242,20,34,237,260,474,491),(251,18,34,234,258,474,492),
         (259,18,33,234,256,475,493),(266,19,32,235,255,476,492),
         (270,22,30,240,252,478,489),(272,25,29,243,249,480,486)],
         mirror=mirror,power=.91,fallback=arm_samples,width=272,height=144)

def shorts_samples(y,x,z,f,s,b):
    # The backpack covers the high rear waist, and the side hand overlaps the pocket.
    navy=sample(64+x*4,np.clip(y,243,278))
    k=smooth((267-y)/19)
    # Both legs use the unobstructed left rear panel; the purse is its
    # own mesh on the right and should cast no painted silhouette underneath.
    clean_x=np.interp(y,[245,266,280,292,294],[404,408,410,413,415])+14*x
    clean=sample(clean_x,y)
    b=np.where((y>244)[...,None],clean,b)
    for col in (f,s,b):
        skin_or_purse=smooth((col[...,0]-col[...,2]+7)/16)
        col[:]=col*(1-skin_or_purse[...,None])+navy*skin_or_purse[...,None]
    return f,s*(1-k[...,None]*.8)+navy*k[...,None]*.8,b*(1-k[...,None])+navy*k[...,None]

part("Shorts yoke",[(222,47,117,225,278,396,469),(228,42,122,222,281,392,473),
       (238,38,125,221,282,387,476),(250,35,128,222,282,386,479),
       (260,37,128,224,280,386,479),(267,44,120,228,278,393,471),
       (271,71,94,241,262,424,442)],fallback=shorts_samples,power=.86,width=320,height=128)
for mirror in (False,True):
    part("Shorts leg",[(245,38,80,225,278,434,479),(254,35,82,223,281,433,480),
          (266,34,83,224,281,433,480),(279,32,82,225,281,433,481),
          (287,32,81,226,281,434,481),(292,41,77,232,276,438,475),
          (294,53,69,241,269,444,468)],mirror=mirror,fallback=shorts_samples,power=.79,width=256,height=128)
    part("Calf and sock",[(282,45,75,236,271,440,471),(295,46,75,238,270,440,469),
          (307,45,74,241,270,441,469),(316,44,73,242,272,443,469),
          (329,44,71,244,273,444,469),(347,45,68,245,272,446,467),
          (360,45,67,244,272,446,466),(369,45,65,242,271,447,466)],
         mirror=mirror,width=256,height=144)
    part("Mary Jane sneaker",[(352,47,64,247,269,450,463),(357,45,67,242,273,448,466),
          (364,41,69,235,275,444,469),(372,38,70,226,278,442,471),
          (380,34,70,215,279,440,473),(389,32,69,209,280,440,474),
          (395,32,68,209,278,441,473),(398,39,62,217,267,447,466)],
         mirror=mirror,power=.72,width=320,height=128)

def bag_samples(y,x,z,f,s,b):
    # The bag's front face lies against the shirt. Use the bag's own side
    # upholstery up to the side seam, leaving the stars and piping on its flap.
    inner=sample(np.full_like(y,301),np.clip(y,164,250))
    return inner,s,b

part("Lavender schoolbag",[(146,75,91,284,291,420,444),(150,62,103,282,305,409,454),
          (161,53,111,280,317,399,464),(179,44,121,279,326,393,470),
          (195,41,124,279,330,391,473),(209,40,124,278,331,390,474),
          (230,41,123,279,328,391,473),(246,46,118,278,320,396,469),
          (254,56,108,284,307,405,460),(259,71,94,290,298,420,444)],
     fallback=bag_samples,power=.87,width=448,height=224)

# Rear-only accessories still have a complete side wall and front closure.
def charm_samples(y,x,z,f,s,b):
    edge=(.5+.5*np.cos(x*math.pi))*8
    rim=np.stack((223+edge,153+edge,133+edge),axis=-1)
    return rim,rim,b
part("Doll zipper purse",[(243,37,41,289,292,467,471),(249,35,42,289,294,466,472),
         (255,30,45,290,297,462,476),(262,26,48,288,301,457,479),
         (272,23,53,288,303,453,483),(281,25,51,288,302,455,481),
         (288,31,45,289,298,461,475),(290,36,40,291,296,466,470)],
     fallback=charm_samples,width=224,height=112)

# Single GLB with embedded atlas, independent of external image URLs.
def export():
    binary=bytearray()
    doc={"asset":{"version":"2.0","generator":"6mm-workflow / schoolgirl turnaround"},
         "scene":0,"scenes":[{"nodes":[]}],"nodes":[],"meshes":[],"bufferViews":[],"accessors":[],
         "extensionsUsed":["KHR_materials_unlit"],"materials":[{"name":"Studio colours",
           "extensions":{"KHR_materials_unlit":{}},"pbrMetallicRoughness":{"baseColorTexture":{"index":0},
           "metallicFactor":0,"roughnessFactor":1}}],"textures":[{"source":0}]}
    def buffer(data,target=None):
        binary.extend(bytes((-len(binary))%4))
        v={"buffer":0,"byteOffset":len(binary),"byteLength":len(data)}
        if target:v["target"]=target
        doc["bufferViews"].append(v);binary.extend(data)
        return len(doc["bufferViews"])-1
    def attr(a,dtype,component,kind):
        a=np.ascontiguousarray(a,dtype)
        spec={"bufferView":buffer(a.tobytes(),34963 if kind=="SCALAR" else 34962),
              "componentType":component,"count":len(a),"type":kind}
        if kind=="VEC3":spec.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        doc["accessors"].append(spec)
        return len(doc["accessors"])-1
    for i,(name,pos,uv,faces) in enumerate(meshes):
        prim={"attributes":{"POSITION":attr(pos,"<f4",5126,"VEC3"),"TEXCOORD_0":attr(uv,"<f4",5126,"VEC2")},
              "indices":attr(faces.ravel(),"<u2",5123,"SCALAR"),"material":0}
        doc["meshes"].append({"name":name,"primitives":[prim]})
        doc["nodes"].append({"name":name+" "+str(i),"mesh":i});doc["scenes"][0]["nodes"].append(i)
    img=io.BytesIO();atlas.save(img,"JPEG",quality=96,subsampling=0,optimize=True)
    doc["images"]=[{"bufferView":buffer(img.getvalue()),"mimeType":"image/jpeg"}]
    binary.extend(bytes((-len(binary))%4));doc["buffers"]=[{"byteLength":len(binary)}]
    meta=json.dumps(doc,separators=(",",":")).encode();meta+=b" "*((-len(meta))%4)
    glb=struct.pack("<4sIIII",b"glTF",2,28+len(meta)+len(binary),len(meta),0x4e4f534a)+meta
    path=ROOT/"public/kaykit/portraits/Schoolgirl.glb"
    path.parent.mkdir(exist_ok=True)
    path.write_bytes(glb+struct.pack("<II",len(binary),0x004e4942)+binary)
    print(f"{path.name}: {len(meshes)} surfaces, {path.stat().st_size:,} bytes")

export()
