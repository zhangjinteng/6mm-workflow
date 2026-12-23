"use client";

import Image from "next/image";
import { AnimatedModel } from "../asset-actions/animated-model";
import { useRef, useState } from "react";
import { AudioLines, Box, ChevronLeft, ChevronRight, ExternalLink, Search, X } from "lucide-react";

const size = 24;
const audio = (path: string) => /\.(mp3|ogg|wav|flac)$/i.test(path);
const encode = (path: string) => path.split("/").map(encodeURIComponent).join("/");
const filename = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const kinds = ["全部", "图片", "音频", "模型"] as const;
const typeOf = (p: string) => audio(p) ? "音频" : p.endsWith(".glb") ? "模型" : "图片";

export default function Gallery({ files, base, source }: { files: string[]; base: string; source: string }) {
  const [kind, setKind] = useState<typeof kinds[number]>("全部");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const soundCount = files.filter(audio).length;
  const modelCount = files.filter(p => typeOf(p) === "模型").length;
  const counts = [files.length, files.length - soundCount - modelCount, soundCount, modelCount];
  const term = query.trim().toLowerCase();
  const matches = files.filter(p => (kind === "全部" || kind === typeOf(p)) && p.toLowerCase().includes(term));
  const pages = Math.ceil(matches.length / size);
  return <section aria-label="素材目录">
    <div className="gd-tools"><div className="gd-kinds" aria-label="素材类型">{kinds.map((k,i) =>
      counts[i] > 0 && <button key={k} aria-pressed={kind === k} onClick={() => { setKind(k); setPage(0); }}>{k} <small>{counts[i]}</small></button>)}</div>
      <label><Search size={15}/><input type="search" placeholder="搜索文件名或目录" aria-label="搜索本项目素材" value={query}
        onChange={e => { setQuery(e.target.value); setPage(0); }}/></label>
    </div>
    <div className="gd-grid">{matches.slice(page * size, (page + 1) * size).map(p =>
      <button key={p} type="button" className="gd-card" title={p} onClick={() => { setSelected(p); dialog.current?.showModal(); }}>
        <span className="gd-thumb">{audio(p) ? <AudioLines size={32}/> : typeOf(p) === "模型" ? <Box size={32}/> :
          <Image src={base + encode(p)} alt="" fill unoptimized sizes="200px"/>}</span>
        <span className="gd-name">{filename(p)}</span><small>{p.slice(0,p.lastIndexOf("/") + 1) || "/"}</small>
      </button>)}</div>
    {!matches.length && <p className="gd-empty">本项目没有匹配的素材。</p>}
    <div className="gd-pages"><span aria-live="polite">{matches.length} 项{pages > 0 && ` · ${page + 1} / ${pages}`}</span>
      <button aria-label="上一页" disabled={!page} onClick={() => setPage(page - 1)}><ChevronLeft size={16}/></button>
      <button aria-label="下一页" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}><ChevronRight size={16}/></button></div>
    <dialog ref={dialog} className="gd-dialog" aria-labelledby="gd-preview" onClose={() => setSelected("")}>
      {selected && <><header><strong id="gd-preview">{filename(selected)}</strong><button aria-label="关闭预览" onClick={() => dialog.current?.close()}><X size={18}/></button></header>
        {typeOf(selected)==="模型" ? <AnimatedModel key={selected} url={base+encode(selected)} stageClass="gd-preview"/> :
          <div className="gd-preview">{audio(selected) ? <audio src={base + encode(selected)} controls preload="metadata"/> :
          <Image src={base + encode(selected)} alt={filename(selected)} fill unoptimized sizes="90vw"/>}</div>}
        <p>{selected}</p><div className="gd-links"><a href={base + encode(selected)} target="_blank" rel="noreferrer">本地原文件 <ExternalLink size={13}/></a>
        <a href={source + encode(selected)} target="_blank" rel="noreferrer">Git 源文件 <ExternalLink size={13}/></a></div></>}
    </dialog>
  </section>;
}
