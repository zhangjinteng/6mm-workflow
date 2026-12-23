import { readdir } from "node:fs/promises";
import path from "node:path";
import { ChevronRight, ExternalLink } from "lucide-react";
import { WorkspaceSidebar } from "../workspace-sidebar";
import Gallery from "./gallery";
import "./gallery.css";

export const metadata = { title: "四星之路素材库 · ZJT Workflow" };

export default async function FourStarRoadPage() {
  const root = path.join(process.cwd(), "public/four-star-road");
  const files = (await readdir(root, { recursive: true })).sort();
  return <div className="workspace"><WorkspaceSidebar active="four-star-road" /><div className="workspace-main">
    <header className="topbar"><span>工作空间 <ChevronRight size={14} /><strong>四星之路素材库</strong></span></header>
    <main className="fs-library">
      <header className="fs-head"><div><p>Goku: Four-Star Road · Aniket</p><h1>四星之路素材库</h1></div>
        <a href="https://app.usecrayon.ai/play/76dbd04f-0684-4486-8cc4-eae0585295e8" target="_blank" rel="noreferrer">Crayon 原作 <ExternalLink size={15} /></a>
      </header>
      <Gallery models={files.filter(f=>f.endsWith(".glb"))} images={files.filter(f=>/\.(webp|png)$/.test(f))} sounds={files.filter(f=>f.endsWith(".mp3"))} />
      <footer>素材取自 Aniket 在 Crayon 发布的同人游戏，仅供本地查看。未确认素材再分发授权。</footer>
    </main>
  </div></div>;
}
