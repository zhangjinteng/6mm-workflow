"use client";

import Image from "next/image";
import { ActionButtons } from "../asset-actions/buttons";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, FileText, Search, X } from "lucide-react";

const groups: Record<string,string> = { Players:"角色", Enemies:"敌人", Items:"道具", Blocks:"方块", Tilesets:"地形", Backgrounds:"背景", Particles:"特效", UI:"界面", Editor:"编辑器", BGM:"音乐", SFX:"音效", Data:"配置" };
const image = /\.(png|svg)$/i, audio = /\.(mp3|wav)$/i;
const url = (p: string) => "/mario-assets/" + p.split("/").map(encodeURIComponent).join("/");
const name = (p: string) => p.split("/").pop()!;
const groupOf = (p: string) => !image.test(p) && !audio.test(p) ? "Data" : p.split("/")[2] || "UI";
const first = ["Mario/Small.png","Mario/Big.png","Mario/Fire.png","Luigi/Small.png","Luigi/Big.png","Luigi/Fire.png"].map(p => "Assets/Sprites/Players/" + p);
const empty = new Set(["Assets/Sprites/Backgrounds/FGs/Default.png","Assets/Sprites/Editor/ConnectableIcon.png"]);
type Clip = {frames: number[][]; speed: number; loop: boolean};

function Detail({file, config, close}: {file: string; config?: string; close: () => void}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text,setText] = useState(""), [clips,setClips] = useState<Record<string,Clip>>({});
  const [action,setAction] = useState(""), [frame,setFrame] = useState(0);
  const clip = clips[action];
  const clipNames=Object.keys(clips);
  const [take,restart]=useState(0);
  useEffect(() => {ref.current?.showModal();}, []);
  useEffect(() => {
    const isData = groupOf(file) === "Data";
    if (!isData && !config) return;
    const ac = new AbortController();
    fetch(url(isData ? file : config!), {signal:ac.signal}).then(async r => {
      if (!r.ok) throw Error();
      if (isData) {setText(await r.text()); return;}
      const raw = (await r.json()).animations ?? {};
      const valid = Object.fromEntries(Object.entries(raw).filter(([,v]) => {
        const c = v as Clip;
        return c && Array.isArray(c.frames) && c.frames.length && c.frames.every(f => Array.isArray(f) && f.length === 4 && f.every(Number.isFinite) && f[2]>0 && f[3]>0);
      })) as Record<string,Clip>;
      setClips(valid);
    }).catch(() => {if (!ac.signal.aborted && isData) setText("无法读取配置文件");});
    return () => ac.abort();
  },[file,config]);
  useEffect(() => {
    if (!clip || clip.frames.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setFrame(i => clip.loop === false ? Math.min(i+1,clip.frames.length-1) : (i+1)%clip.frames.length),1000 / Math.min(60,Math.max(1,clip.speed || 5)));
    return () => clearInterval(id);
  },[clip,take]);
  const rect = clip?.frames[frame];
  const scale = rect ? Math.min(4,240 / Math.max(rect[2],rect[3])) : 1;
  return <dialog ref={ref} className="mr-dialog" onClose={close}>
    <div className="mr-dialoghead"><h2>{name(file)}</h2><button aria-label="关闭预览" onClick={() => ref.current?.close()}><X size={18}/></button></div>
    <p>{file}</p>
    {image.test(file) ? <>
      <div className="mr-stage">{empty.has(file) ? "全透明图层" : rect ?
        <span style={{width:rect[2]*scale,height:rect[3]*scale,overflow:"hidden",position:"relative"}}>
          {/* The full atlas stays at natural size before the frame transform. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt={action} src={url(file)} style={{position:"absolute",maxWidth:"none",maxHeight:"none",left:-rect[0]*scale,top:-rect[1]*scale,transformOrigin:"top left",transform:"scale("+scale+")"}}/>
        </span> : <Image src={url(file)} alt={name(file)} width={512} height={256} unoptimized />}</div>
      <ActionButtons atlas clips={clipNames} current={clipNames.indexOf(action)} onPlay={i=>{
        setAction(clipNames[i]??"");setFrame(0);restart(n=>n+1);
      }}/>
    </> : <pre>{text}</pre>}
    <a href={url(file)} target="_blank" rel="noreferrer">打开原文件 ↗</a>
  </dialog>;
}

export default function Gallery({files}: {files: string[]}) {
  const [group,setGroup] = useState("Players"), [query,setQuery] = useState(""), [page,setPage] = useState(0), [detail,setDetail] = useState("");
  const counts = useMemo(()=>files.reduce<Record<string,number>>((a,p)=>{const g=groupOf(p);a[g]=(a[g]||0)+1;return a;},{}),[files]);
  const matches = useMemo(()=>[...first.filter(p=>files.includes(p)), ...files.filter(p=>!first.includes(p))]
    .filter(p=>(!group || groupOf(p)===group) && p.toLowerCase().includes(query.trim().toLowerCase())),[files,group,query]);
  const total = Math.ceil(matches.length/30);
  const config = detail.replace(/\.png$/i,".json");
  return <>
    <div className="mr-tools"><label><Search size={16}/><input type="search" aria-label="搜索素材" placeholder="搜索名称或路径" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
      <select aria-label="素材分类" value={group} onChange={e=>{setGroup(e.target.value);setPage(0);}}>
        <option value="">全部 · {files.length}</option>{Object.entries(groups).map(([k,v])=><option key={k} value={k}>{v} · {counts[k]||0}</option>)}
      </select></div>
    <div className="mr-section"><h2>{groups[group] || "全部素材"} <small>{matches.length}</small></h2>
      <div className="mr-pages"><button aria-label="上一页" disabled={!page} onClick={()=>setPage(page-1)}><ArrowLeft size={16}/></button>
        <span>{total ? page+1 : 0} / {total}</span><button aria-label="下一页" disabled={page+1>=total} onClick={()=>setPage(page+1)}><ArrowRight size={16}/></button></div></div>
    {!matches.length && <p role="status">没有找到匹配的素材</p>}
    <ul className={group==="BGM" || group==="SFX" ? "sv-audio" : ""}>{matches.slice(page*30,page*30+30).map(p=><li key={p}>
      {audio.test(p) ? <audio src={url(p)} controls preload="none" aria-label={name(p)}/> :
        <button className="sv-preview" aria-label={"预览 "+p} onClick={()=>setDetail(p)}>
          {empty.has(p) ? "全透明图层" : image.test(p) ? <Image src={url(p)} alt="" fill unoptimized sizes="200px"/> : <FileText size={26}/>}
        </button>}
      <div className="sv-filename">{name(p)}</div><small className="mr-path">{p.split("/").slice(1,-1).join(" / ") || "项目图标"}</small>
    </li>)}</ul>
    {detail && <Detail key={detail} file={detail} config={config!==detail && files.includes(config)?config:undefined} close={()=>setDetail("")}/>}
  </>;
}
