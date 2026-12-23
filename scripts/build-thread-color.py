"""Build standalone color derivatives. Requires Pillow; originals are never modified."""
import json
import re
import struct
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1] / "public/thread-ripper-media"
SOURCE, OUT = ROOT / "assets", ROOT / "color"
# Shadow cloth, lining, outer cloth, metal. These swatches also identify book portraits.
PALETTES = {
    "hero": ("263858", "ae384c", "e85452", "f5c570"),
    "needle": ("392d59", "9977cc", "d7b7f0", "95e5ed"),
    "marionette": ("2c405d", "be6d54", "f6cf9e", "ccddeb"),
    "bobbin": ("493448", "e18e38", "efc756", "ba7770"),
    "spool": ("38465d", "8c633c", "df9a65", "ecc87b"),
    "lantern": ("444b58", "e16c34", "ffb64d", "ffda91"),
    "stitchling": ("263f44", "328675", "97d5a4", "eac878"),
}

def write_model(src, dest):
    b = src.read_bytes()
    length, kind = struct.unpack_from("<II", b, 12)
    assert b[:4] == b"glTF" and kind == 0x4e4f534a
    doc = json.loads(b[20:20+length])
    dark, tone, light, metal = PALETTES[src.stem]
    colors = dict(ClothBlack=dark, ClothTone=tone, ClothWhite=light, Metal=metal,
                  Hair="d8eff4", Skin="ecad8d", Claw="8ce6ee", Eyes="45e5e2")
    for m in doc["materials"]:
        rgb = bytes.fromhex(colors[m["name"]])
        linear = [((v/255+.055)/1.055)**2.4 if v>10 else v/3294.6 for v in rgb]
        m["pbrMetallicRoughness"]["baseColorFactor"] = linear + [1]
    chunk = json.dumps(doc, separators=(",", ":")).encode()
    chunk += b" " * (-len(chunk) % 4)
    body = struct.pack("<II", len(chunk), kind) + chunk + b[20+length:]
    dest.write_bytes(b[:8] + struct.pack("<I", 12+len(body)) + body)

def inks(src):
    name = src.stem
    if name in PALETTES and src.parent.name == "book":
        dark, tone, light, metal = PALETTES[name]
        return dark,tone,metal if name=="hero" else light
    if re.search("tree|fern|bush|grass|canopy|leaf|leaves|moss|reeds|tufts|forest", name):
        return "193439","43775f","c7e191"
    if re.search("claw|atk|^c[0-9]|dead|torii|seal|shrine|sever|gameover",name):
        return "39233b","bd4754","ffb778"
    if re.search("wood|barrel|cart|box|crate|house|log|trunk|rope|gate|stump|loom|spool",name):
        return "3c3040","956547","f2ce95"
    if re.search("lantern|lamp|bell|heal|level|badge|^bd_|chest|glow",name):
        return "463245","b77242","ffe095"
    if re.search("stone|slab|ground|paving|rubble|wall|boulder|step|pebble",name):
        return "39445a","829599","e2e7d9"
    if src.parent.name == "art": return "252942","a54854","ffe2a7"
    return "22334e","408e9d","9ee5dd"

def build():
    for src in sorted(SOURCE.rglob("*")):
        if src.suffix not in {".png",".jpg",".glb"}: continue
        dest = OUT / src.relative_to(SOURCE)
        dest.parent.mkdir(exist_ok=True, parents=True)
        if src.suffix==".glb":
            write_model(src,dest)
            continue
        with Image.open(src) as im:
            dark,mid,light = ("#"+c for c in inks(src))
            pic = ImageOps.colorize(ImageOps.grayscale(im.convert("RGB")),dark,light,mid=mid)
            if src.suffix==".png":
                pic.putalpha(im.convert("RGBA").getchannel("A"))
                pic.save(dest)
            else: pic.save(dest,quality=94,subsampling=0)

if __name__=="__main__": build()
