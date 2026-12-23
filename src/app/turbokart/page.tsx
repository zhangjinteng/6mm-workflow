import { ChevronRight, Flag } from "lucide-react";
import { WorkspaceSidebar } from "../workspace-sidebar";
import Garage from "./garage";
import "./garage.css";

export const metadata = { title: "卡丁车展厅 · ZJT Workflow" };

export default function TurboKartPage() {
  return (
    <div className="workspace">
      <WorkspaceSidebar active="turbokart" />
      <div className="workspace-main">
        <header className="topbar">
          <span>
            工作空间 <ChevronRight size={13} />
            <strong>卡丁车展厅</strong>
          </span>
          <span className="topbar-right">
            TurboKart
            <span className="avatar">
              <Flag size={14} />
            </span>
          </span>
        </header>
        <Garage />
      </div>
    </div>
  );
}
