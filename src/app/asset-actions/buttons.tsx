import { actionLabel } from "./labels";
import "./buttons.css";

export function ActionButtons({clips,current,onPlay,atlas=false}:{
  clips: string[]; current: number; onPlay: (index:number)=>void; atlas?: boolean;
}){
  if(!clips.length)return null;
  return <div className="asset-action-group" role="group" aria-label="角色动作">
    <span>动作</span>
    <div className="asset-action-list">
      {atlas&&<button type="button" aria-pressed={current===-1} onClick={()=>onPlay(-1)}>原始图集</button>}
      {clips.map((clip,i)=><button key={i} type="button" aria-pressed={current===i}
        title={clip} onClick={()=>onPlay(i)}>{actionLabel(clip,i)}</button>)}
    </div>
  </div>;
}
