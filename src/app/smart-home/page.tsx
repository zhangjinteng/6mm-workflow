import { ChevronRight, House } from "lucide-react";
import { WorkspaceSidebar } from "../workspace-sidebar";
import HomeStudio from "./studio";
import "./home.css";

export const metadata = { title: "智能小屋 · ZJT Workflow" };
export default function SmartHomePage() {
  return (
    <div className="workspace house-workspace">
      <WorkspaceSidebar active="smart-home" />
      <div className="workspace-main">
        <header className="topbar">
          <span>
            工作空间
            <ChevronRight size={13} />
            <strong>智能小屋</strong>
          </span>
          <span className="topbar-right">
            本地设备模拟
            <span className="avatar">
              <House size={14} />
            </span>
          </span>
        </header>
        <main className="house-main">
          <HomeStudio />
        </main>
      </div>
    </div>
  );
}
