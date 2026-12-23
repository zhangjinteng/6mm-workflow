import { readdir } from "node:fs/promises";
import path from "node:path";
import { Blocks, ChevronRight, ExternalLink } from "lucide-react";
import { WorkspaceSidebar } from "../workspace-sidebar";
import Gallery from "./gallery";
import "../survivors/gallery.css";
import "./mario.css";

export const metadata = { title: "马里奥素材库 · ZJT Workflow" };
const source = "https://github.com/JHDev2006/Super-Mario-Bros.-Remastered-Public/tree/7fe1ff7340ec7fd8ace6854faa0e620dd7dba05a";

export default async function MarioPage() {
  const root = path.join(process.cwd(), "public/mario-assets");
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  const files = entries.filter(e => e.isFile()).map(e => path.relative(root, path.join(e.parentPath, e.name)).split(path.sep).join("/"))
    .filter(p => p !== "LICENSE" && p !== "credits.txt").sort();
  return <div className="workspace"><WorkspaceSidebar active="mario" /><div className="workspace-main">
    <header className="topbar"><span>工作空间 <ChevronRight size={13} /><strong>马里奥素材库</strong></span><Blocks size={16}/></header>
    <main className="sv-library mr-library">
      <div className="sv-title"><div><small>Super Mario Bros. Remastered</small><h1>马里奥素材库</h1></div>
        <a href={source} target="_blank" rel="noreferrer">上游仓库 <ExternalLink size={14}/></a></div>
      <Gallery files={files} />
      <footer>JHDev2006 · 美术 KrystalPhantasm · <a href="/mario-assets/credits.txt">制作名单</a> · <a href="/mario-assets/LICENSE">仓库许可证</a></footer>
    </main></div></div>;
}
