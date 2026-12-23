import { readdir } from "node:fs/promises";
import path from "node:path";
import { ChevronRight } from "lucide-react";
import { WorkspaceSidebar } from "../workspace-sidebar";
import { packs } from "./catalog";
import Gallery from "./gallery";
import "./kaykit.css";

export const metadata = { title: "KayKit 素材库 · ZJT Workflow" };

async function models(directory: string) {
  const files = await readdir(path.join(process.cwd(), "public", "kaykit", directory));
  return files.filter(file => /\.(glb|gltf)$/.test(file)).sort();
}

export default async function KayKitPage() {
  const [characters, equipment, dungeon] = await Promise.all(["characters", "equipment", "dungeon"].map(models));
  return <div className="workspace"><WorkspaceSidebar active="kaykit" /><div className="workspace-main">
    <header className="topbar"><span>工作空间 <ChevronRight size={14}/> <strong>KayKit 素材库</strong></span></header>
    <main className="kk-library">
      <header className="kk-heading"><h1>KayKit 素材库</h1><p>Kay Lousberg · 低多边形 3D 素材</p></header>
      <Gallery files={{ characters, equipment, dungeon }} />
      <footer>GitHub 来源
        {Object.values(packs).map(pack => <a key={pack.repo} href={pack.repo + "/tree/" + pack.revision} target="_blank" rel="noreferrer">{pack.name}</a>)}
        <span>授权 <a href="/kaykit/characters/LICENSE.txt">角色包 CC0</a> · <a href="/kaykit/dungeon/LICENSE.txt">地牢包 CC0</a></span>
      </footer>
    </main>
  </div></div>;
}
