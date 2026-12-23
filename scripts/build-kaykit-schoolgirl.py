"""Build the schoolgirl's original surfaces in the Mage bind pose (Python + NumPy + Pillow)."""
import json
import math
import struct
from functools import lru_cache
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1] / "public/kaykit/characters"
source = (ROOT / "Mage.glb").read_bytes()
json_length = struct.unpack_from("<I", source, 12)[0]
doc = json.loads(source[20:20 + json_length])
original = source[28 + json_length:]
joint = {doc["nodes"][node]["name"]: i for i, node in enumerate(doc["skins"][0]["joints"])}
tau = math.tau


@lru_cache(maxsize=None)
def pigment(rgb):
    c = np.array(list(bytes.fromhex(rgb))) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


# Hem and knee heights from the master views, in Mage bind-pose coordinates.
tailor_uniform = False
class Surface:
    def __init__(self):
        self.parts = []

    def grid(self, points, color, binding, wrap=True, flip=False):
        pts = np.array(points, dtype=float)
        h, w, _ = pts.shape
        row, col = np.indices((h - 1, w if wrap else w - 1))
        a = row * w + col
        b = row * w + (col + 1) % w
        faces = np.stack([a, b, a+w, b, b+w, a+w], axis=-1).reshape(-1, 3)
        if flip:
            faces = faces[:, ::-1]
        pts = pts.reshape(-1, 3)
        bind_points = pts.copy()
        if tailor_uniform:
            pts[:,1] = np.interp(pts[:,1], [0,.14,.24,.337,.48,.59,.79,1.14,1.4],
                                  [0,.15,.32,.425,.565,.694,.845,1.14,1.4])
        tris = pts[faces]
        normals = np.zeros_like(pts)
        cross = np.cross(tris[:, 1]-tris[:, 0], tris[:, 2]-tris[:, 0])
        for indices in faces.T:
            np.add.at(normals, indices, cross)
        normals /= np.maximum(np.linalg.norm(normals, axis=1)[:, None], 1e-12)
        if isinstance(color,np.ndarray):
            colors = color.reshape(-1,3)
        elif callable(color):
            colors = np.array([color(p) for p in pts])
        else:
            colors = np.tile(pigment(color), (len(pts), 1))
        joints = np.zeros((len(pts), 4), dtype="u1")
        weights = np.zeros((len(pts), 4))
        for i, point in enumerate(bind_points):
            pairs = binding(point) if callable(binding) else [(binding, 1)]
            for k, (name, weight) in enumerate(pairs):
                joints[i,k], weights[i,k] = joint[name], weight
        self.parts.append((pts, normals, colors, joints, weights, faces))


body = Surface()
bag = Surface()
part = body


def loft(rings, color, bind, segments=40):
    # Horizontal elliptical sections as (height, x, z, half-width, half-depth).
    rows = [[(x+rx*math.sin(a), y, z+rz*math.cos(a)) for a in np.arange(segments)*tau/segments]
            for y,x,z,rx,rz in rings]
    part.grid(rows, color, bind)
    for end, edge in [(0, rows[0]), (-1, rows[-1])]:
        y,x,z,rx,rz = rings[end]
        if min(rx,rz) > .01:
            middle = np.tile([x,y,z], (segments,1))
            part.grid([middle,edge] if end == 0 else [edge,middle], color, bind)


def oval(center, size, color, bind, segments=32):
    x,y,z = center
    rx,ry,rz = size
    rings = []
    for angle in np.linspace(-math.pi/2+.001, math.pi/2-.001, 23):
        rings.append((y+ry*math.sin(angle), x, z, rx*math.cos(angle), rz*math.cos(angle)))
    loft(rings, color, bind, segments)


def tube(points, radii, color, bind, sections=14, guide=(1,0,0)):
    # Sweep an ellipse down a path, smoothly following its tangent.
    pts = np.array(points)
    rings = []
    for i, (p, radius) in enumerate(zip(pts, radii)):
        tangent = pts[min(i+1,len(pts)-1)] - pts[max(0,i-1)]
        tangent /= np.linalg.norm(tangent)
        ref = np.array(guide) if abs(np.dot(guide,tangent)) < .96 else np.array([0.,0.,1.])
        width = ref - tangent*np.dot(ref,tangent)
        width /= np.linalg.norm(width)
        depth = np.cross(width,tangent)
        rw,rd = radius if isinstance(radius, tuple) else (radius,radius)
        rings.append([p+rw*math.sin(a)*width+rd*math.cos(a)*depth for a in np.arange(sections)*tau/sections])
    part.grid(rings, color, bind)
    for end in (0,-1):
        if np.linalg.norm(rings[end][0]-pts[end]) > .02:
            middle=np.tile(pts[end],(sections,1))
            part.grid([middle,rings[end]] if end == 0 else [rings[end],middle],color,bind)


def seam(points, radius, color, bind):
    tube(points, [radius]*len(points), color, bind, 10)


def plate(center,size,r,color,bind):
    # Rounded rectangle extruded toward the viewer, with a bevel on both faces.
    x,y,z=center
    w,h,d=np.array(size)/2
    profile=[]
    for cx,cy,angle in [(w-r,h-r,0),(-w+r,h-r,90),(-w+r,-h+r,180),(w-r,-h+r,270)]:
        for a in np.radians(np.linspace(angle,angle+90,7)):
            profile.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    edge=np.array(profile)
    rows=[[(x+px*k,y+py*k,z+dz) for px,py in edge] for dz,k in
          [(-d,.93),(-d*.65,1),(d*.55,1),(d,.94)]]
    middle=np.tile((x,y,z+d),(len(edge),1))
    part.grid([*rows,middle],color,bind)


def blend(value, low, high, first, second):
    t = float(np.clip((value-low)/(high-low), 0, 1))
    t = t*t*(3-2*t)
    return [(first, 1-t), (second, t)]


def torso(p):
    if p[1] < .78:
        return blend(p[1], .54, .78, "hips", "spine")
    return blend(p[1], .80, 1.04, "spine", "chest")


def center_loft(rings, color, bind):
    loft([(y,0,z,w,d) for y,w,d,z in rings], color, bind)


skin = "f1b58d"
navy = "273751"
blue = "a9c7e2"
white = "fbf6ec"
hair = "292326"
head = "head"

# Reference portraits wrap around a single sculpted, skinned head. At each
# height the front silhouette sets the width and the profile sets the depth.
# Landmarks below are in the cropped design-sheet panels, measured crown to chin.
def sculpt_head():
    from PIL import Image
    folder = Path(__file__).with_name("kaykit-schoolgirl")
    views = [np.array(Image.open(folder / f"{name}.png").convert("RGB")) for name in ("face","profile","back")]
    # Normalized heights, followed by scanline and silhouette limits in each view.
    landmarks = np.array([
        (0,    5,123,132,   5,59,64,   7,59,64),
        (.035,10,87,169,   9,44,87,  10,43,77),
        (.09, 24,64,190,  15,33,98,  16,34,85),
        (.18, 46,43,211,  26,21,110, 25,23,97),
        (.32, 79,28,229,  43,13,121, 41,15,108),
        (.47,115,18,238,  61,11,125, 59,12,115),
        (.58,142,23,240,  73,20,124, 71,13,116),
        (.65,159,26,239,  83,22,120, 80,16,113),
        (.73,180,32,229,  93,16,118, 90,19,110),
        (.81,199,47,216, 101,21,113, 98,24,105),
        (.88,215,66,203, 110,24,100,106,31,99),
        (.94,230,85,183, 116,26,77, 112,41,88),
        (.98,240,109,161,119,31,53, 116,48,79),
        (1,  245,134,140,120,36,40,118,61,66)])
    t = np.linspace(1,0,168)[:,None]
    a = np.arange(320)[None,:]*tau/320
    def column(index):
        return np.interp(t, landmarks[:,0], landmarks[:,index])
    def outline(values):
        # Interpolate a smooth vertical silhouette without faceted horizontal bands.
        heights=np.array([0,.08,.20,.38,.52,.65,.76,.84,.91,.96,1.])
        slopes=np.gradient(values,heights)
        i=np.clip(np.searchsorted(heights,t)-1,0,len(heights)-2)
        dt=heights[i+1]-heights[i]
        f=(t-heights[i])/dt
        v=np.asarray(values)
        return ((2*f**3-3*f**2+1)*v[i]+(f**3-2*f**2+f)*dt*slopes[i]
                +(-2*f**3+3*f**2)*v[i+1]+(f**3-f**2)*dt*slopes[i+1])
    sin,cos = np.sin(a),np.cos(a)
    width=outline([.009,.174,.259,.309,.321,.315,.286,.249,.19,.133,.012])
    x=width*sin
    z_front=outline([-.020,.114,.201,.252,.271,.259,.241,.226,.207,.177,.091])
    z_back=outline([-.030,-.155,-.232,-.282,-.299,-.289,-.25,-.211,-.148,-.083,.072])
    nose=.030*np.exp(-((t-.748)/.052)**2)+.012*np.exp(-((t-.68)/.083)**2)
    z=(z_front+z_back)/2+(z_front-z_back)*cos/2+nose*np.exp(-(x/.051)**2)*np.maximum(0,cos)**8
    y=1.925-.663*t+np.zeros_like(x)
    def sample(im, px, py):
        px=np.clip(px,0,im.shape[1]-1.01); py=np.clip(py,0,im.shape[0]-1.01)
        ix=px.astype(int); iy=py.astype(int)
        u=(px-ix)[...,None]; v=(py-iy)[...,None]
        return (1-v)*((1-u)*im[iy,ix]+u*im[iy,ix+1])+v*((1-u)*im[iy+1,ix]+u*im[iy+1,ix+1])
    def projected(i, position):
        idx=1+i*3
        left,right=column(idx+1),column(idx+2)
        return sample(views[i],(left+right)/2+position*(right-left)/2,column(idx))
    # The close-up is very slightly tilted. Level its eye line while
    # keeping the unmodified projection toward the hairline and the chin.
    tilt = -8*sin*np.exp(-((t-.63)/.195)**2)
    front=sample(views[0],(column(2)+column(3))/2+sin*(column(3)-column(2))/2,column(1)+tilt)
    side=projected(1,-cos)
    back=projected(2,-sin)
    def smooth(x):
        x=np.clip(x,0,1)
        return (x*x*(3-2*x))[...,None]
    angle=np.arccos(np.clip(cos,-1,1))
    w=smooth((angle-.72)/.49)
    rgb=front*(1-w)+side*w
    w=smooth((angle-1.94)/.65)
    rgb=(rgb*(1-w)+back*w)/255
    linear=np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)
    part.grid(np.stack((x,y,z),axis=-1),linear,head)
    # Retain the illustrated facial lighting without casting a second hard
    # shadow over the painted eyes, fringe or nose in the preview studio.
    normals=part.parts[-1][1]
    diffuse=np.stack([np.broadcast_to(sin,x.shape),np.broadcast_to((.50-t)*1.13,x.shape),
                      np.broadcast_to(cos,x.shape)],axis=-1).reshape(-1,3)
    diffuse/=np.linalg.norm(diffuse,axis=1,keepdims=True)
    normals[:]=.20*normals+.80*diffuse
    normals/=np.linalg.norm(normals,axis=1,keepdims=True)

sculpt_head()

for side in (-1,1):
    # Three interleaved locks follow the plait centreline behind each ear.
    def braid(t):
        return np.array([side*(.240+.067*t+.031*t*t),1.475-.190*t,-.174+.031*t*t])
    oval(braid(0),(.050,.054,.044),hair,head)
    for strand, shade in enumerate(("30272a","392e2b","282427")):
        pts=[]; radii=[]
        for t in np.linspace(0,1,54):
            phase=t*tau*2.25+strand*tau/3
            width=.021*(1-.5*t)
            pts.append(braid(t)+[width*math.sin(phase),0,.7*width*math.cos(phase)])
            radii.append(.024-.012*t)
        tube(pts,radii,shade,head,12)
    tip=braid(1)
    for k in range(4):
        fan=k/3-.5
        p0=tip+np.array([0,-.010,fan*.012])
        p1=tip+np.array([side*(.019+.010*fan),-.035,fan*.018])
        p2=tip+np.array([side*(.044+.018*fan),-.044+.019*fan,fan*.030])
        tube([p0,p1,p2],[.013,.011,.001],"332927",head,12)
    oval(tip,(.034,.018,.031),"366c91",head)
    tube([tip+[0,-.008,0],tip+[side*.014,-.038,.005],tip+[side*.046,-.045,.014]],
         [.023,.020,.001],hair,head)

# School polo, tailored navy shorts, white socks and layered trainers.
tailor_uniform = True
center_loft([(1.129,.102,.083,.010),(1.179,.083,.078,.012),
             (1.247,.076,.083,.019),(1.287,.083,.088,.020),(1.331,.102,.102,.023),
             (1.359,.098,.104,.022)],skin,lambda p:blend(p[1],1.239,1.336,"chest","head"))
shirt = [( .582,.208,.137,.004),(.598,.231,.152,.004),(.646,.236,.159,.004),
         (.79,.221,.153,.006),(.96,.233,.158,.008),(1.069,.248,.150,.005),
         (1.111,.236,.138,.005),(1.155,.172,.103,.008),(1.176,.100,.081,.011)]
center_loft(shirt,blue,torso)
center_loft([(.580,.226,.151,.004),(.593,.234,.155,.004),(.603,.233,.156,.004)],"80b2d8",torso)
def shirt_z(x,y):
    arr=np.array(shirt)
    w,d,z=[np.interp(y,arr[:,0],arr[:,k]) for k in (1,2,3)]
    return z+d*math.sqrt(max(.03,1-(x/w)**2))

# Two folded collar panels tessellated onto the chest.
for side in (-1,1):
    rows=[]
    for t in np.linspace(.002,1,14):
        row=[]
        for u in np.linspace(0,1,16):
            x=side*((1-t)*.095+t*(.011+u*.150))
            y=(1-t)*1.023+t*(1.130+.028*u)
            row.append((x,y,shirt_z(x,y)+.009))
        rows.append(row)
    part.grid(rows,white,torso,wrap=False,flip=side<0)
    edge=[(.094,1.024),(.057,1.077),(.014,1.128)]
    seam([(side*x,y,shirt_z(x,y)+.011) for x,y in edge],.0035,"415376",torso)
plate((0,1.030,shirt_z(0,1.030)+.002),(.043,.185,.011),.006,"f4eee4",torso)
for y in (.966,1.045,1.103):
    oval((0,y,shirt_z(0,y)+.010),(.011,.011,.004),"dfd9cb",torso,16)
# The waistband overlaps the legs above the crotch. A shallow curved
# lower edge follows the two front panels and avoids a flat horizontal block.
angles=np.linspace(0,tau,80,endpoint=False)
waist=[]
for t in (0,.12,.46,.82,1):
    row=[]
    for a in angles:
        w=.222-.007*t
        d=.144-.003*t
        lower=.513-.029*math.cos(a)**8
        row.append((w*math.sin(a),lower+(.617-lower)*t,.002+d*math.cos(a)))
    waist.append(row)
part.grid(waist,navy,"hips")

for side, suffix in [(1,".l"),(-1,".r")]:
    thigh,knee,foot=[name+suffix for name in ("upperleg","lowerleg","foot")]
    def leg(p):
        if p[1]<.217:
            return blend(p[1],.12,.19,foot,knee)
        return blend(p[1],.248,.341,knee,thigh)
    x=side*.164
    loft([(y,x,z,w,d) for y,w,d,z in [
        (.116,.059,.062,-.008),(.18,.065,.072,.002),(.247,.073,.076,.011),
        (.292,.081,.082,.008),(.354,.091,.086,.003),(.45,.098,.092,.002)]], skin,leg)
    loft([(y,side*c,z,w,d) for y,c,w,d,z in [
        (.337,.161,.104,.108,.000),(.345,.161,.109,.113,.000),
        (.39,.155,.112,.122,.000),(.48,.135,.135,.148,.000),(.546,.114,.123,.144,.001),(.581,.108,.114,.145,.002),(.594,.106,.110,.141,.002)]],navy,
        lambda p:blend(p[1],.444,.55,thigh,"hips"))
    loft([(y,x,z,w,d) for y,w,d,z in [
        (.103,.062,.073,0),(.178,.071,.076,.002),(.225,.072,.076,.004),(.240,.073,.077,.005)]],white,leg)
    loft([(.226,x,.005,.074,.079),(.234,x,.005,.075,.080),(.243,x,.005,.073,.078)],"dee8e7",leg)
    # Broad toe box and a separate rubber outsole.
    loft([(y,x,z,w,d) for y,w,d,z in [
        (.011,.087,.143,.045),(.026,.094,.151,.045),(.056,.093,.148,.046),
        (.069,.087,.143,.047)]],"ced4d6",foot)
    loft([(y,x,z,w,d) for y,w,d,z in [
        (.049,.093,.148,.048),(.067,.091,.148,.048),(.091,.087,.136,.045),
        (.115,.078,.107,.023),(.141,.066,.074,-.002),(.153,.058,.066,-.006)]],white,foot)
    for z,y in [(.063,.123),(.108,.107)]:
        path=[(x+dx,y+.009*(1-(dx/.067)**2),z+.005*(1-(dx/.067)**2)) for dx in np.linspace(-.067,.067,15)]
        seam([(xx,yy-.004,zz+.014) for xx,yy,zz in path],.0028,"c5c1b9",foot)
        tube(path,[(.013,.0055)]*len(path),"f4f1e9",foot,18,guide=(0,0,1))
    # Small openwork diamonds follow the sock around the shin.
    for layer in range(3):
        for a in np.linspace(0,tau,14,endpoint=False):
            h=.164+.026*layer
            pts=[(x+.073*math.sin(a+da),h+dy,.005+.077*math.cos(a+da))
                 for da,dy in [(0,.011),(.105,0),(0,-.011),(-.105,0),(0,.011)]]
            seam(pts,.0015,"ded9d1",leg)
    upper,lower,wrist,hand=[name+suffix for name in ("upperarm","lowerarm","wrist","hand")]
    def arm(p):
        a=abs(p[0])
        if a<.32: return blend(a,.165,.290,"chest",upper)
        if a<.58: return blend(a,.400,.510,upper,lower)
        if a<.75: return blend(a,.655,.742,lower,wrist)
        return blend(a,.741,.810,wrist,hand)
    sleeve=[(.152,.067,.065),(.181,.088,.084),(.211,.101,.095),(.248,.108,.096),(.277,.109,.096),(.341,.101,.084),(.399,.095,.080)]
    tube([(side*a,1.103,-.003) for a,_,_ in sleeve],[(w,d) for _,w,d in sleeve],navy,arm,30,guide=(0,0,1))
    tube([(side*a,1.103,-.003) for a in (.376,.386,.400,.405)],[(.098,.082),(.098,.082),(.096,.081),(.094,.079)],white,arm,30,guide=(0,0,1))
    arm_points=[(.385,.074,.068),(.455,.072,.066),(.516,.071,.066),(.599,.064,.060),
                (.690,.050,.049),(.738,.044,.044),(.777,.050,.046),(.815,.063,.049),
                (.848,.057,.042),(.862,.048,.035),(.868,.025,.020)]
    tube([(side*a,1.104-max(0,a-.73)*.105,-.010*math.sin((a-.38)*7)) for a,_,_ in arm_points],
         [(w,d) for _,w,d in arm_points],skin,arm,30,guide=(0,0,1))
    for offset,length in [(-.040,.047),(-.015,.065),(.012,.069),(.039,.058)]:
        path=[(side*.835,1.089,offset),(side*.852,1.086,offset),
              (side*(.850+length*.7),1.078,offset+.002),(side*(.852+length),1.068,offset+.006)]
        tube(path,[.018,.018,.015,.007],skin,hand,16,guide=(0,0,1))
        oval(path[-1],(.009,.009,.009),skin,hand,14)
    tube([(side*.790,1.095,.040),(side*.810,1.088,.062),(side*.833,1.077,.067),
          (side*.849,1.068,.060)],[.023,.022,.018,.009],skin,hand,18,guide=(0,0,1))
    # Stitched pocket mouth and rolled shorts hem.
    seam([(side*.181,.578,.102),(side*.207,.535,.075),(side*.235,.493,.072)],
         .0028,"45526a",lambda p:blend(p[1],.444,.55,thigh,"hips"))
    loft([(.343,side*.161,.000,.110,.115),(.353,side*.161,.000,.111,.116),
          (.360,side*.160,.000,.110,.115)],"34425b",thigh,48)

# Removable pastel backpack with shoulder straps, chest buckle and a bear charm.
part=bag
chest="chest"
def pack_shell(levels,color):
    rows=[]
    for y,w,d,z in levels:
        ring=[]
        for a in np.arange(52)*tau/52:
            def rounded(v):return math.copysign(abs(v)**.77,v)
            ring.append((w*rounded(math.sin(a)),y,z+d*rounded(math.cos(a))))
        rows.append(ring)
    part.grid(rows,color,chest)

# The padded flap follows the bag in depth. Its lower edge dips in three
# lobes; a separate contrasting welt makes the scallops visible in profile.
pack_profile=[(.594,.012,.012,-.196),(.604,.133,.082,-.201),(.638,.180,.107,-.215),
            (.733,.198,.115,-.216),(.882,.198,.114,-.211),(1.009,.180,.095,-.200),
            (1.073,.140,.070,-.190),(1.101,.003,.003,-.182)]
pack_shell(pack_profile,"b69bc4")
def flap(angle,t):
    u,v=math.sin(angle),math.cos(angle)
    edge=.856+.021*math.cos(3*math.pi*u)+.060*max(v,0)
    y=edge+(1.108-edge)*math.sin(t*math.pi/2)
    profile=np.array(pack_profile)
    w,d,z=[np.interp(min(y,1.100),profile[:,0],profile[:,k]) for k in (1,2,3)]
    tip=min(1.,(1.109-y)/.008)
    def rounded(n):return math.copysign(abs(n)**.77,n)
    return np.array([(w+.008)*rounded(u)*tip,y,z+(d+.009)*rounded(v)*tip])
angles=np.linspace(0,tau,120,endpoint=False)
part.grid([[flap(a,t) for a in angles] for t in np.linspace(0,.999,25)],"a9d4e4",chest)
seam([flap(a,0) for a in np.linspace(0,tau,121)],.005,"d2ebef",chest)
for u,t in [(-.65,.25),(-.40,.52),(.12,.30),(.52,.45),(.78,.16)]:
    a=math.pi-math.asin(u)
    cx,cy,cz=flap(a,t)
    for dx,dy in [(0,.008),(.006,.0035)]:
        seam([(cx-dx,cy-dy,cz-.002),(cx+dx,cy+dy,cz-.002)],.0018,"fff8e8",chest)
seam([(-.060,1.080,-.199),(-.057,1.141,-.202),(-.038,1.164,-.206),(0,1.172,-.207),
      (.038,1.164,-.206),(.057,1.141,-.202),(.060,1.080,-.199)],.010,"987ca9",chest)
for side in (-1,1):
    line=[(.147,.755,-.214),(.157,.903,-.212),(.166,1.055,-.164),
          (.169,1.126,-.103),(.165,1.158,-.051),(.156,1.157,.027),
          (.147,1.123,.120),(.148,1.055,.149),(.156,.973,.152)]
    tube([(side*x,y,z) for x,y,z in line],[(.036,.011)]*len(line),"a1cddc",torso,22)
    line=[(.156,1.000,.151),(.160,.944,.153),(.176,.875,.136),(.193,.803,.109),
          (.216,.755,.077),(.227,.742,.008),(.215,.743,-.075),(.178,.761,-.145)]
    tube([(side*x,y,z) for x,y,z in line],[(.026,.008)]*len(line),"bea1c5",torso,20)
    plate((side*.160,.957,.157),(.067,.042,.014),.009,"322e34",torso)
    plate((side*.160,.958,.168),(.046,.012,.008),.004,"dfbbd9",torso)
line=[(-.157,.998,.151),(-.09,.996,.168),(0,.995,.176),(.09,.996,.168),(.157,.998,.151)]
tube(line,[(.019,.007)]*len(line),"cba8cc",torso,20,guide=(0,1,0))
plate((0,.995,.184),(.086,.049,.018),.009,"28252b",torso)
plate((.022,.995,.195),(.011,.027,.008),.004,"9b99a3",torso)
# The pink doll purse hangs beside the pack. The front of the charm faces back.
cx,cy,cz=.208,.646,-.289
seam([(.171,.789,-.274),(.194,.763,-.290),(cx,.737,cz)],.004,"a27f86",chest)
loop=[(cx+.019*math.cos(a),cy+.069+.026*math.sin(a),cz) for a in np.linspace(0,tau,34)]
seam(loop,.0055,"d99689",chest)
oval((cx,cy,cz),(.066,.066,.031),"eaa39c",chest)
oval((cx,cy-.002,cz-.015),(.054,.053,.021),"f3c7a2",chest)
for dx in (-.053,.053):
    oval((cx+dx,cy-.002,cz-.018),(.013,.015,.010),"f1bc9a",chest)
for dx in (-.022,.022):
    oval((cx+dx,cy-.001,cz-.034),(.006,.009,.003),"48352c",chest)
    oval((cx+dx-.001,cy+.002,cz-.037),(.002,.002,.001),"fff2e1",chest)
for dx,dy in [(-.032,.032),(-.009,.041),(.015,.043),(.032,.031)]:
    oval((cx+dx,cy+dy,cz-.028),(.014,.010,.006),"bf9068",chest)
seam([(cx-.009,cy-.020,cz-.034),(cx,cy-.023,cz-.035),(cx+.009,cy-.020,cz-.034)],.002,"ae7869",chest)

# Copy the source rig and animation buffers exactly; only the renderable geometry changes.
for node in doc["nodes"]:
    node.pop("mesh",None)
    node.pop("skin",None)
for key in ("materials","meshes","textures","images","samplers"):
    doc.pop(key,None)
old_accessors, old_views = doc["accessors"],doc["bufferViews"]
doc["accessors"],doc["bufferViews"] = [],[]
data=bytearray()
def view(raw):
    data.extend(b"\0"*((-len(data))%4))
    idx=len(doc["bufferViews"])
    doc["bufferViews"].append({"buffer":0,"byteOffset":len(data),"byteLength":len(raw)})
    data.extend(raw)
    return idx
accessor_map,view_map={},{}
def preserve(idx):
    if idx not in accessor_map:
        accessor=dict(old_accessors[idx]); v=accessor["bufferView"]
        if v not in view_map:
            info=old_views[v];offset=info.get("byteOffset",0)
            view_map[v]=view(original[offset:offset+info["byteLength"]])
            if "byteStride" in info: doc["bufferViews"][-1]["byteStride"]=info["byteStride"]
        accessor["bufferView"]=view_map[v]
        accessor_map[idx]=len(doc["accessors"])
        doc["accessors"].append(accessor)
    return accessor_map[idx]
for skin_info in doc["skins"]:
    skin_info["inverseBindMatrices"]=preserve(skin_info["inverseBindMatrices"])
for animation in doc["animations"]:
    for sampler in animation["samplers"]:
        for key in ("input","output"):
            sampler[key]=preserve(sampler[key])

def attribute(array,dtype,component,kind,bounds=False):
    values=np.asarray(array,dtype=dtype)
    desc={"bufferView":view(values.tobytes()),"componentType":component,"count":len(values),"type":kind}
    if bounds:
        desc.update(min=values.min(axis=0).tolist(),max=values.max(axis=0).tolist())
    doc["accessors"].append(desc)
    return len(doc["accessors"])-1

doc["materials"]=[{"name":"Painted surfaces","pbrMetallicRoughness":{"metallicFactor":0,"roughnessFactor":.77}}]
doc["meshes"]=[]
for name,surface in [("Schoolgirl",body),("SchoolBackpack",bag)]:
    arrays=list(zip(*surface.parts))
    positions,normals,colors,joints,weights=[np.concatenate(items) for items in arrays[:5]]
    offsets=np.cumsum([0]+[len(p) for p in arrays[0][:-1]])
    indices=np.concatenate([offset+f.ravel() for offset,f in zip(offsets,arrays[5])])
    attrs={"POSITION":attribute(positions,"<f4",5126,"VEC3",True),
           "NORMAL":attribute(normals,"<f4",5126,"VEC3"),
           "COLOR_0":attribute(colors,"<f4",5126,"VEC3"),
           "JOINTS_0":attribute(joints,"u1",5121,"VEC4"),
           "WEIGHTS_0":attribute(np.rint(weights*255),"u1",5121,"VEC4")}
    doc["accessors"][attrs["WEIGHTS_0"]]["normalized"]=True
    index=attribute(indices,"<u4",5125,"SCALAR")
    doc["meshes"].append({"name":name,"primitives":[{"attributes":attrs,"indices":index,"material":0}]})
    doc["nodes"][doc["scenes"][0]["nodes"][0]]["children"].append(len(doc["nodes"]))
    doc["nodes"].append({"name":name,"mesh":len(doc["meshes"])-1,"skin":0})
doc["asset"]={"version":"2.0","generator":"6mm-workflow schoolgirl model",
              "extras":{"rig":"KayKit Mage (Kay Lousberg), CC0","design":"Custom schoolgirl based on supplied reference"}}
data.extend(b"\0"*((-len(data))%4))
doc["buffers"]=[{"byteLength":len(data)}]
meta=json.dumps(doc,separators=(",",":")).encode()
meta+=b" "*((-len(meta))%4)
result=struct.pack("<4sIIII",b"glTF",2,28+len(meta)+len(data),len(meta),0x4e4f534a)
(ROOT/"Schoolgirl.glb").write_bytes(result+meta+struct.pack("<II",len(data),0x004e4942)+data)
