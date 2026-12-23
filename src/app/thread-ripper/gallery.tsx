"use client";

import Image from "next/image";
import { createContext, useContext, useCallback, useEffect, useRef, useState } from "react";
import { Box, Check, Download, Image as Picture, Layers, Mountain, Music2, Pause, Play, RotateCcw, Search, Type, X } from "lucide-react";
import { base,categories,idOf,kind,moves,title,type Asset,type Group } from "./catalog";

const Edition=createContext(false);
const assetURL=(file:string,color:boolean)=>color&&!/^(audio|fonts)\//.test(file)?"/thread-ripper-media/color/"+file:base+file;
const icons={models:Box,env:Mountain,art:Picture,ui:Layers,audio:Music2,fonts:Type};
function DownloadFile({file}:{file:string}){
  const color=useContext(Edition), url=assetURL(file,color), label=url===base+file?"下载原文件":"下载彩色素材";
  return <a className="tr-icon" href={url} download title={label} aria-label={label}><Download size={17}/></a>;
}
function Model({asset}:{asset:Asset}){
  const color=useContext(Edition);
  const frame=useRef<HTMLIFrameElement>(null);
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    function receive(e:MessageEvent){
      if(e.origin===location.origin&&e.source===frame.current?.contentWindow&&e.data?.type==="tr-preview-ready")setReady(true);
    }
    window.addEventListener("message",receive);
    frame.current?.contentWindow?.postMessage({type:"tr-preview-probe"},location.origin);
    return ()=>window.removeEventListener("message",receive);
  },[]);
  const send=useCallback((state:object)=>frame.current?.contentWindow?.postMessage({type:"tr-preview-control",...state},location.origin),[]);
  return <><div className="tr-stage"><iframe ref={frame} title={color?"断线者彩色动作预览":"断线者原版动作预览"} src={"/thread-ripper-media/preview.html"+(color?"?edition=color":"")}
    onLoad={()=>frame.current?.contentWindow?.postMessage({type:"tr-preview-probe"},location.origin)}/></div>
    <Playback key={asset.file} asset={asset} ready={ready} send={send}/></>;
}
function Playback({asset,ready,send}:{asset:Asset;ready:boolean;send:(state:object)=>void}){
  const [clip,setClip]=useState("Idle"),[paused,setPaused]=useState(false),[speed,setSpeed]=useState(1),[revision,replay]=useState(0);
  useEffect(()=>{if(ready)send({actor:idOf(asset.file),clip,paused,speed,revision})},[asset.file,clip,paused,speed,revision,ready,send]);
  function play(name:string){setClip(name);setPaused(false);replay(n=>n+1)}
  return <div className="tr-play">
    <div className="tr-actions" role="group" aria-label="动作" aria-busy={!ready}>
      <span>动作</span>
      {asset.clips.map(c=><button type="button" key={c} value={c} disabled={!ready}
        aria-pressed={clip===c} onClick={()=>play(c)}>{moves[c]??c}</button>)}
    </div>
      <button className="tr-icon" disabled={!ready} aria-label={paused?"播放":"暂停"} title={paused?"播放":"暂停"} onClick={()=>setPaused(!paused)}>{paused?<Play size={17}/>:<Pause size={17}/>}</button>
      <button className="tr-icon" disabled={!ready} aria-label="重播当前动作" title="重播当前动作" onClick={()=>play(clip)}><RotateCcw size={16}/></button>
      <label>速度<select disabled={!ready} value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[0.25,0.5,1,1.5,2].map(n=><option key={n} value={n}>{n}×</option>)}</select></label>
    </div>;
}
function Recording({a}:{a:Asset}){
  return <div className="tr-record"><span><Music2 size={18}/>{title(a)}<small>{kind(a)}</small></span><audio src={base+a.file} controls preload="none" aria-label={title(a)} onPlay={e=>{document.querySelectorAll<HTMLAudioElement>(".tr-record audio").forEach(el=>{if(el!==e.currentTarget)el.pause()})}}/><DownloadFile file={a.file}/></div>
}
export default function Gallery({files,color=false}:{files:Asset[];color?:boolean}){
  const [group,setGroup]=useState<Group>("models"),[model,setModel]=useState("models/hero.glb"),[q,setQ]=useState(""),[detail,setDetail]=useState<Asset|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const items=files.filter(a=>a.group===group&&(title(a)+" "+kind(a)+" "+a.file).toLowerCase().includes(q.trim().toLowerCase()));
  const selected=items.find(a=>a.file===model)??items[0];
  const models=items.slice().sort((a,b)=>Number(idOf(b.file)==="hero")-Number(idOf(a.file)==="hero"));
  return <>
    <Edition.Provider value={color}><nav className="tr-tabs" aria-label="素材分类">{(Object.keys(categories) as Group[]).map(k=>{const Icon=icons[k];return <button key={k} aria-pressed={group===k} onClick={()=>{setGroup(k);setQ("")}}><Icon size={16}/>{categories[k]} <small>{files.filter(a=>a.group===k).length}</small></button>})}</nav>
    <div className="tr-tools"><span>{categories[group]} <b>{items.length}</b></span><label><Search size={15}/><input type="search" placeholder="筛选当前分类" aria-label="筛选当前分类" value={q} onChange={e=>setQ(e.target.value)}/></label></div>
    {!items.length?<p className="tr-empty">没有匹配的素材</p>:group==="models"?<div className="tr-layout"><section className="tr-inspect">
      <header><div><small>{kind(selected)} · GLB</small><h2>{title(selected)}</h2></div><DownloadFile file={selected.file}/></header>
      <Model asset={selected}/></section>
      <div className="tr-actors">{models.map(a=><button key={a.file} aria-pressed={selected.file===a.file} onClick={()=>setModel(a.file)}>
        <Image src={assetURL("art/book/"+idOf(a.file)+".jpg",color)} alt="" width={56} height={62} unoptimized/><span>{title(a)}<small>{kind(a)} · {a.clips.length} 段动作</small></span>{selected.file===a.file&&<Check size={17}/>}</button>)}</div></div>
    :group==="audio"?<div>{items.map(a=><Recording key={a.file} a={a}/>)}</div>
    :group==="fonts"?<div>{items.map(a=>{const w=Number(idOf(a.file).split("-").pop());return <div className="tr-font" key={a.file}><header><b>{title(a)}</b><DownloadFile file={a.file}/></header><p style={{fontWeight:w}}>断线者　糸と影　Thread Ripper　012345</p><small>{a.file}</small></div>})}</div>
    :<div className="tr-grid">{items.map(a=><button key={a.file} onClick={()=>{setDetail(a);dialog.current?.showModal()}}>
      <Image width={200} height={124} unoptimized src={assetURL(a.file,color)} alt=""/><span>{title(a)}</span><small>{kind(a)} · {idOf(a.file)}</small></button>)}</div>}
    <dialog ref={dialog} className="tr-detail" onClose={()=>setDetail(null)} onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
      {detail&&<><header><h2>{title(detail)}</h2><DownloadFile file={detail.file}/><button className="tr-icon" aria-label="关闭" title="关闭" onClick={()=>dialog.current?.close()}><X size={18}/></button></header>
      <Image width={900} height={600} unoptimized src={assetURL(detail.file,color)} alt={title(detail)}/><small>{detail.file}</small></>}</dialog></Edition.Provider>
  </>;
}
