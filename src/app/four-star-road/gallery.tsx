"use client";

import Image from "next/image";
import { useState } from "react";
import { Box, Download, Images, Music2 } from "lucide-react";
import { AnimatedModel } from "../asset-actions/animated-model";
const url = (file: string) => "/four-star-road/" + file;
const names: Record<string, string> = {
  "goku-tripo": "孙悟空", "eighter-tripo": "人造人 8 号", "murasaki-tripo": "紫军曹",
  "silver-tripo": "西鲁巴上校", "metallic-tripo": "金属中士", "guard-tripo": "守卫",
  "soldier-tripo": "士兵", "snow-tripo": "雪地士兵", "bruiser-tripo": "重装打手",
  snow: "雪地士兵 · 静态", soldier: "士兵 · 静态", elder: "长者", boy: "少年", giran: "基朗", nam: "南无", east: "East",
};
const basename = (file: string) => file.split("/").pop()!.split(".")[0];

export default function Gallery({models,images,sounds}: {models:string[]; images:string[]; sounds:string[]}) {
  const [tab,setTab] = useState("模型");
  const [model,setModel] = useState(models.find(f=>f.includes("goku-tripo")) ?? models[0]);
  const [sound,setSound] = useState(sounds.find(f=>f.endsWith("/road.mp3")) ?? sounds[0]);
  const [group,setGroup] = useState("");
  const groups = [["","全部"],["ui/","界面"],["bg/","场景"],["sp/","精灵图集"]];
  return <>
    <nav className="fs-tabs" aria-label="素材类型">{([{name:"模型",count:models.length,Icon:Box},{name:"图像",count:images.length,Icon:Images},{name:"音频",count:sounds.length,Icon:Music2}]).map(({name,count,Icon})=><button key={name} aria-pressed={tab===name} onClick={()=>setTab(name)}><Icon size={16}/>{name} <small>{count}</small></button>)}</nav>
    {tab==="模型" && model && <section>
      <div className="fs-bar"><label>模型<select value={model} onChange={e=>setModel(e.target.value)}>{models.map(f=><option key={f} value={f}>{names[basename(f)] ?? basename(f)}</option>)}</select></label><a href={url(model)} download><Download size={15}/> GLB</a></div>
      <AnimatedModel key={model} url={url(model)} stageClass="fs-stage"/>
      {model.endsWith("/goku-tripo.glb") && <p className="fs-extra"><a href={url("anim/goku.bin")} download><Download size={14}/>悟空外置动画数据 · BIN</a></p>}
    </section>}
    {tab==="图像" && <section><div className="fs-bar"><label>分类<select value={group} onChange={e=>setGroup(e.target.value)}>{groups.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div>
      <div className="fs-grid">{images.filter(f=>f.startsWith(group)).map(f=><a key={f} href={url(f)} target="_blank" rel="noreferrer"><Image src={url(f)} alt={basename(f)} width={280} height={168} unoptimized/><span>{f}</span></a>)}</div></section>}
    {tab==="音频" && sound && <section><div className="fs-bar"><label>曲目<select value={sound} onChange={e=>setSound(e.target.value)}>
      {([["music","配乐"],["amb","环境音"],["sting","过场短音"],["","音效合集"]]).map(([dir,title])=><optgroup key={dir} label={title}>{sounds.filter(f=>dir ? f.startsWith("snd/"+dir+"/") : f==="snd/sfx.mp3").map(f=><option key={f} value={f}>{basename(f)}</option>)}</optgroup>)}
      </select></label><a href={url(sound)} download><Download size={15}/> MP3</a></div><audio key={sound} controls preload="metadata" src={url(sound)} aria-label={basename(sound)}/></section>}
  </>;
}
