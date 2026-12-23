import { ChevronRight, GitBranch } from "lucide-react";
import catalog from "../../../public/bongocat-assets/catalog.json";
import { WorkspaceSidebar } from "../workspace-sidebar";
import Viewer from "./viewer";
import "../godot-assets/library.css";
import "./page.css";

export const metadata = { title: "BongoCat 素材库 · ZJT Workflow" };

export default function BongoCatPage() {
  const source = catalog.repo + "/blob/" + catalog.revision + "/";
  return <div className="workspace"><WorkspaceSidebar active="bongocat"/><div className="workspace-main">
    <header className="topbar"><span>工作空间 <ChevronRight size={13}/><strong>BongoCat 素材库</strong></span></header>
    <main className="gd-library bc-library">
      <header className="gd-heading"><div><p>桌宠素材库</p><h1>BongoCat</h1></div>
        <a href={catalog.repo} target="_blank" rel="noreferrer"><GitBranch size={16}/>ayangweb / BongoCat</a></header>
      <Viewer files={catalog.files} packs={catalog.packs} source={source}/>
      <footer><strong>来源与授权</strong><p>模型与图层来自 BongoCat。音效包保留各自的作者和许可；未收录限制独立分发的两组 Pixabay 音效。</p>
        <a href={catalog.repo + "/tree/" + catalog.revision}>Git 版本 · {catalog.revision.slice(0,8)}</a>
        <a href="/bongocat-assets/LICENSE">仓库许可 · Apache-2.0</a>
        <a href={source + "plugins/key-sounds/resources/PROVENANCE.md"}>音效来源说明</a>
      </footer>
    </main>
  </div></div>;
}
