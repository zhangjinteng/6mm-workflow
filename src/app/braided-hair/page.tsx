import { ChevronRight } from "lucide-react";
import { WorkspaceSidebar } from "../workspace-sidebar";
import HairViewer from "./viewer";
import "./hair.css";

export const metadata = { title: "双辫发型与校服身体 · ZJT Workflow" };

export default async function BraidedHairPage({searchParams}: {searchParams: Promise<{model?: string; view?: string}>}) {
  const {model,view} = await searchParams;
  const body = model === "body";
  return <div className="workspace"><WorkspaceSidebar active="braided-hair"/><div className="workspace-main">
    <header className="topbar"><span>工作空间 <ChevronRight size={14}/> <strong>双辫发型</strong></span></header>
    <main className="hair-page">
      <HairViewer key={(model ?? "hair")+":"+view} body={body} initialSide={view === "side"} headMode={model === "head" || model === "portrait" ? model : undefined}/>
    </main>
  </div></div>;
}
