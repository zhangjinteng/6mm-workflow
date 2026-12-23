"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, FileText, Search, X } from "lucide-react";

const groups = [
  ["characters", "角色"], ["maps", "地图"], ["objects", "物件图集"],
  ["singleObjects", "独立物件"], ["ui", "界面"], ["pics", "项目图片"], ["fonts", "字体"],
] as const;
const pageSize = 30;

function groupOf(file: string) {
  return file.startsWith("asset/") ? file.split("/")[1] : "pics";
}

function encodedPath(file: string) {
  return file.split("/").map(encodeURIComponent).join("/");
}

function filename(file: string) {
  return file.slice(file.lastIndexOf("/") + 1);
}

function preview(file: string, full = false) {
  const url = "/microverse-assets/" + encodedPath(file);
  if (file.endsWith(".otf")) return <span className="mv-font">{full ? "像素工作室　Microverse　0123456789" : "像素 Aa"}</span>;
  if (!/\.(png|gif|svg)$/i.test(file)) return <span className="mv-config"><FileText /> Godot 配置文件</span>;
  if (!full && file.startsWith("asset/characters/body/")) {
    return <span className="mv-character" style={{ backgroundImage: 'url("' + url + '")' }} />;
  }
  return <Image src={url} alt={full ? filename(file) : ""} fill unoptimized sizes="100vw" loading={full ? "eager" : "lazy"} />;
}

export default function Gallery({ files, source }: { files: string[]; source: string }) {
  const [group, setGroup] = useState("characters");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const term = query.trim().toLowerCase();
  const filtered = files.filter(file => (group === "all" || groupOf(file) === group) && file.toLowerCase().includes(term));
  const pages = Math.ceil(filtered.length / pageSize);
  const counts: Record<string, number> = {};
  for (const file of files) {
    const key = groupOf(file);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return <section className="mv-gallery" aria-label="浏览素材">
    <div className="mv-filters">{[["all", "全部"], ...groups].map(([key, name]) =>
      <button key={key} aria-pressed={group === key} onClick={() => { setGroup(key); setPage(0); }}>
        {name} <small>{key === "all" ? files.length : counts[key]}</small>
      </button>)}</div>
    <div className="mv-tools"><label><Search size={16} /><input type="search" aria-label="搜索当前分类" placeholder="搜索当前分类的文件名或路径" value={query}
      onChange={event => { setQuery(event.target.value); setPage(0); }} /></label>
      <div className="mv-pager"><span aria-live="polite">{filtered.length} 项 {pages > 0 && " · " + (page + 1) + " / " + pages}</span>
        <button aria-label="上一页" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft size={16}/></button>
        <button aria-label="下一页" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}><ChevronRight size={16}/></button>
      </div></div>
    {filtered.length === 0 && <p className="mv-empty">当前分类没有匹配的素材。</p>}
    <div className="mv-grid">{filtered.slice(page * pageSize, (page + 1) * pageSize).map(file =>
      <button key={file} title={file} onClick={() => { setSelected(file); dialog.current?.showModal(); }}>
        <span className="mv-thumb">{preview(file)}</span><span className="mv-name">{filename(file)}</span>
      </button>)}</div>
    <dialog ref={dialog} className="mv-dialog" aria-labelledby="mv-preview-title" onClose={() => setSelected(null)}>
      {selected && <><header><strong id="mv-preview-title">{filename(selected)}</strong><button aria-label="关闭预览" onClick={() => dialog.current?.close()}><X size={20}/></button></header>
        <div className="mv-full">{preview(selected, true)}</div><p>{selected}</p>
        <div className="mv-links"><a href={"/microverse-assets/" + encodedPath(selected)} target="_blank" rel="noreferrer">打开原文件 <ExternalLink size={13}/></a>
          <a href={source + encodedPath(selected)} target="_blank" rel="noreferrer">GitHub 源文件 <ExternalLink size={13}/></a></div>
      </>}
    </dialog>
  </section>;
}
