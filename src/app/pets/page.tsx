import { ChevronRight, Monitor, PawPrint } from "lucide-react";
import { WorkspaceSidebar } from "../workspace-sidebar";
import PetPlayground from "./pet-playground";
import "./pets.css";

export const metadata = { title: "2D 桌宠 · ZJT Workflow" };

export default function PetsPage() {
  return <div className="workspace pet-workspace">
    <WorkspaceSidebar active="pets" />
    <div className="workspace-main">
      <header className="topbar"><span>工作空间<ChevronRight size={13} /><strong>2D 桌宠</strong></span><span className="topbar-right"><Monitor size={14} />浏览器模式<span className="avatar"><PawPrint size={14} /></span></span></header>
      <main className="pet-content"><PetPlayground /></main>
      <footer className="workspace-footer"><span>ZJT Workflow</span><span>PIXI.JS / LOCAL PLAYGROUND</span></footer>
    </div>
  </div>;
}
