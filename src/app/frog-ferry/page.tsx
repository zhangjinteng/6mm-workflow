import { ChevronRight, ExternalLink } from "lucide-react";
import { WorkspaceSidebar } from "../workspace-sidebar";
import Gallery from "./gallery";
import "./gallery.css";

export const metadata = { title: "青蛙摆渡素材库 · ZJT Workflow" };

export default function FrogFerryPage() {
  return <div className="workspace">
    <WorkspaceSidebar active="frog-ferry" />
    <div className="workspace-main">
      <header className="topbar"><span>工作空间 <ChevronRight size={14} /><strong>青蛙摆渡素材库</strong></span></header>
      <main className="ff-library">
        <header className="ff-heading"><div><p>Frog Ferry · Chiro Visuals</p><h1>青蛙摆渡素材库</h1></div>
          <a href="https://frogferry.chirostudio.xyz/" target="_blank" rel="noreferrer">游戏官网 <ExternalLink size={15} /></a>
        </header>
        <Gallery />
        <footer>素材来源于 Chiro Visuals 的《Frog Ferry》。模型按原作场景导出为静态 GLB，声音由原作合成器生成。暂未查到公开的开源许可证。</footer>
      </main>
    </div>
  </div>;
}
