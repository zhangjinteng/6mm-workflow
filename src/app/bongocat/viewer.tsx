"use client";
import Image from "next/image";
import { useState } from "react";
import { File, Gamepad2, Keyboard, Mouse, ExternalLink } from "lucide-react";
import Gallery from "../godot-assets/gallery";

const base = "/bongocat-assets/";
const modes = [
  {id:"standard",name:"键鼠",icon:Mouse}, {id:"keyboard",name:"键盘",icon:Keyboard}, {id:"gamepad",name:"手柄",icon:Gamepad2}
];
const sections = ["模型素材", "按键音效", "应用图标"] as const;
type Pack = {id:string; label:string; author:string; category:string; license:{type:string; url:string}};

export default function Viewer({files,packs,source}:{files:string[];packs:Pack[];source:string}) {
  const [mode,setMode] = useState(modes[0]);
  const [section,setSection] = useState<typeof sections[number]>("模型素材");
  const [packId,setPackId] = useState(packs[0].id);
  const pack = packs.find(p=>p.id===packId)!;
  const model = "resources/models/" + mode.id + "/";
  const cover = model + "resources/cover.png";
  const modelFiles = files.filter(f=>f.startsWith(model));
  const visible = section === "模型素材" ? modelFiles.filter(f=>/\.(png|flac)$/.test(f)).sort((a,b)=>rank(a)-rank(b)) :
    section === "按键音效" ? files.filter(f=>f.startsWith(`plugins/key-sounds/resources/packs/${pack.category}/${pack.id}/`)) :
    files.filter(f=>f.endsWith(".png")&&(f.startsWith("resources/icons/")||f.startsWith("plugins/")));
  const raw = section === "模型素材" ? modelFiles.filter(f=>/\.(moc3|json)$/.test(f)) :
    section === "应用图标" ? files.filter(f=>/\.(ico|icns)$/.test(f)) : [];
  return <>
    <div className="bc-stage">
      <Image src={base + cover} alt={mode.name+"模式的 BongoCat 原始封面"} width={612} height={354} unoptimized loading="eager"/>
      <a href={source + cover} title="封面 Git 源文件" aria-label="封面 Git 源文件" target="_blank" rel="noreferrer"><ExternalLink size={17}/></a>
    </div>
    <div className="bc-modes" aria-label="角色形象">{modes.map(m=><button key={m.id} aria-pressed={mode.id===m.id}
      onClick={()=>{setMode(m);setSection("模型素材");}}><m.icon size={16}/>{m.name}</button>)}</div>
    <div className="bc-sections">{sections.map(s=><button key={s} aria-pressed={s===section} onClick={()=>setSection(s)}>{s}</button>)}</div>
    {section==="按键音效" && <div className="bc-pack"><label>音效包 <select aria-label="音效包" value={packId} onChange={e=>setPackId(e.target.value)}>
      {packs.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
      <span>{pack.author} · <a href={pack.license.url} target="_blank" rel="noreferrer">{pack.license.type}</a></span></div>}
    <Gallery key={[mode.id,section,packId].join(":")} files={visible} base={base} source={source}/>
    {raw.length>0 && <details className="bc-raw" key={model+section}><summary>{section==="应用图标"?"原始图标":"Live2D 模型、动作与表情"} · {raw.length}</summary>
      {raw.map(f=><div key={f}><a href={base+f} download><File size={14}/>{f.split("/").pop()}</a><a href={source+f} target="_blank" rel="noreferrer">Git 源文件</a></div>)}</details>}
  </>;
}

function rank(file:string) {
  if(file.endsWith("/cover.png")) return 0;
  if(file.endsWith("/background.png")) return 1;
  if(file.includes("/texture_")) return 2;
  return 3;
}
