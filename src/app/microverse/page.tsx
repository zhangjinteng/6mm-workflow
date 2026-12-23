import { readdir } from "node:fs/promises";
import path from "node:path";
import { ChevronRight, ExternalLink } from "lucide-react";
import { WorkspaceSidebar } from "../workspace-sidebar";
import Gallery from "./gallery";
import "./microverse.css";

export const metadata = { title: "Microverse 素材库 · ZJT Workflow" };

const revision = "7a061d41ed67825496588e39ca37b0b2b7465fb2";
const repository = "https://github.com/KsanaDock/Microverse";

export default async function MicroversePage() {
  const root = path.join(process.cwd(), "public/microverse-assets");
  const entries = await readdir(path.join(root, "asset"), { recursive: true, withFileTypes: true });
  const files = entries.filter(entry => entry.isFile())
    .map(entry => path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"))
    .concat("icon.svg", "office-preview.png")
    .sort(new Intl.Collator("en", { numeric: true }).compare);

  return <div className="workspace"><WorkspaceSidebar active="microverse" /><div className="workspace-main">
    <header className="topbar"><span>工作空间 <ChevronRight size={13} /><strong>Microverse 素材库</strong></span></header>
    <main className="mv-library">
      <header className="mv-cover">
        <div><h1>Microverse 素材库</h1><p>像素角色、办公场景与界面组件</p>
          <a href={repository} target="_blank" rel="noreferrer">KsanaDock / Microverse <ExternalLink size={14} /></a>
        </div>
      </header>
      <Gallery files={files} source={repository + "/blob/" + revision + "/"} />
      <footer>素材来源 <a href={repository + "/tree/" + revision}>KsanaDock/Microverse · {revision.slice(0, 7)}</a>
        <span>美术 <a href="https://limezu.itch.io/">LimeZu</a></span>
        <span>字体 <a href="https://github.com/TakWolf/fusion-pixel-font">Fusion Pixel Font</a> · <a href="/microverse-assets/FONT-LICENSE.txt">OFL</a></span>
        <a href="/microverse-assets/LICENSE">仓库许可证</a>
      </footer>
    </main>
  </div></div>;
}
