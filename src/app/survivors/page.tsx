import Image from "next/image";
import { ArrowUpRight, ChevronRight, Images } from "lucide-react";
import { WorkspaceSidebar } from "../workspace-sidebar";
import { sections, spriteLayout } from "./catalog";
import "./gallery.css";

export const metadata = { title: "幸存者素材库 · ZJT Workflow" };
const root = "/survivors-assets/";
const upstream = "https://github.com/brannotaylor/SurvivorsClone_Complete/tree/965d7613bb42bfb1e872dc6518af13050b558564";

function Asset({ path }: { path: string }) {
  const name = path.split("/").pop()!;
  const url = root + path;
  const layout = spriteLayout(path);
  return <li>
    {path.startsWith("Audio/") ? <audio controls preload="none" aria-label={name} src={url} /> :
      <a className="sv-preview" href={url} target="_blank" rel="noreferrer" aria-label={name + " 原文件"}>
        {layout ? <span className={"sv-sprite sv-" + layout} style={{ backgroundImage: `url("${url}")` }} /> :
          path.endsWith(".otf") ? <span className="sv-font">Survivors 0123</span> :
          <Image src={url} alt="" fill unoptimized sizes="200px" />}
      </a>}
    <a className="sv-filename" href={url} target="_blank" rel="noreferrer">{name}<ArrowUpRight size={13} /></a>
  </li>;
}

export default function SurvivorsPage() {
  return <div className="workspace">
    <WorkspaceSidebar active="survivors" />
    <div className="workspace-main">
      <header className="topbar"><span>工作空间 <ChevronRight size={13} /><strong>幸存者素材库</strong></span><Images size={16} /></header>
      <main className="sv-library">
        <div className="sv-title"><div><small>Survivors Clone</small><h1>幸存者素材库</h1></div>
          <a href={upstream} target="_blank" rel="noreferrer">素材来源 <ArrowUpRight size={14} /></a></div>
        <nav className="sv-index" aria-label="素材分类">{sections.map(section =>
          <a href={"#" + section.id} key={section.id}>{section.name} <b>{section.paths.length}</b></a>)}</nav>
        {sections.map(section => <section key={section.id} id={section.id}>
          <h2>{section.name} <small>{String(section.paths.length).padStart(2, "0")}</small></h2>
          <ul className={section.id === "audio" ? "sv-audio" : undefined}>{section.paths.map(path => <Asset key={path} path={path} />)}</ul>
        </section>)}
        <footer>brannotaylor / SurvivorsClone_Complete · <a href={root + "LICENSE"}>仓库许可证</a></footer>
      </main>
    </div>
  </div>;
}
