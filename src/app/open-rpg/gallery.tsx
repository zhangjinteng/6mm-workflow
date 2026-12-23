"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { assetName, assetUrl, categories, category } from "./catalog";

const fonts: Record<string, string> = {
  "Kenney Pixel": "rpg-kenney", "SourceCodePro-Bold": "rpg-source",
  "Roboto-Bold": "rpg-roboto-bold", "Roboto-Italic": "rpg-roboto-italic", "Roboto-Regular": "rpg-roboto",
};

function AssetCard({ path }: { path: string }) {
  const name = assetName(path);
  const url = assetUrl(path);
  const isRegion = /\.(atlastex|anim)$/.test(path);
  const preview = isRegion ? assetUrl("previews/" + path.replace(/\.[^.]+$/, ".webp")) : url;
  const audio = /\.(mp3|wav|ogg)$/.test(path);
  const font = path.endsWith(".ttf");
  return <li className={audio ? "rpg-audio" : undefined}>
    {audio ? <audio controls preload="none" src={url} aria-label={name} /> :
      <a href={preview} target="_blank" rel="noreferrer" className={"rpg-thumb" + (isRegion ? " rpg-pixel" : "")} aria-label={"查看 " + name}>
        {font ? <span style={{ fontFamily: fonts[name] }}>Open RPG<br />0123456789</span> :
          <Image src={preview} alt="" unoptimized fill sizes="220px" />}
      </a>}
    <a className="rpg-file" href={url} download title={path}>
      <span><strong>{name}</strong><small>{path.split("/").pop()}</small></span><ArrowUpRight size={14} aria-hidden="true" />
    </a>
  </li>;
}

export default function Gallery({ files }: { files: string[] }) {
  const [group, setGroup] = useState<string>("战斗角色");
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const matches = files.filter(path => (group === "全部" || category(path) === group) &&
    (assetName(path) + " " + path).toLowerCase().includes(needle));
  return <div className="rpg-catalog">
    <div className="rpg-tools"><h2>素材目录 <small>{files.length}</small></h2>
      <label><Search size={15} /><input type="search" placeholder="搜索名称或路径" aria-label="搜索全部素材" value={query}
        onChange={event => { setQuery(event.target.value); setGroup("全部"); }} /></label>
    </div>
    <nav aria-label="素材分类" className="rpg-tabs">{["全部", ...categories].map(label =>
      <button key={label} type="button" aria-pressed={group === label} onClick={() => setGroup(label)}>{label}</button>)}</nav>
    <p className="rpg-result" role="status">{group} · {matches.length} 项</p>
    {matches.length ? <ul className="rpg-grid">{matches.map(path => <AssetCard key={path} path={path} />)}</ul> :
      <p className="rpg-empty">没有找到匹配的素材</p>}
  </div>;
}
