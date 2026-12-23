"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ExternalLink, RotateCcw } from "lucide-react";
import { roster, vehicles, species, styles, type Mode } from "./catalog";
import type { startViewer } from "./viewer";

const modes = { pair: "驾驶展示", driver: "仅车手", kart: "仅车辆" } as const;
const stats = {
  speed: "速度",
  accel: "加速",
  handling: "操控",
  weight: "重量",
  offroad: "越野",
} as const;

export default function Garage() {
  const [racer, select] = useState(roster[0]);
  const [kart, selectKart] = useState(vehicles[0]);
  const ratings = kart.stats;
  const [mode, setMode] = useState<Mode>("pair");
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [attempt, setAttempt] = useState(0);
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<ReturnType<typeof startViewer> | null>(null);

  useEffect(() => {
    let mounted = true;
    import("./viewer")
      .then(({ startViewer }) => {
        if (!mounted || !host.current) return;
        viewer.current = startViewer(host.current, () => setStatus("error"));
        setStatus("ready");
      })
      .catch(() => {
        if (mounted) setStatus("error");
      });
    return () => {
      mounted = false;
      viewer.current?.dispose();
      viewer.current = null;
    };
  }, [attempt]);

  useEffect(() => {
    if (status !== "ready") return;
    const frame = requestAnimationFrame(() => {
      void viewer.current?.show(racer, kart, mode).catch(() => setStatus("error"));
    });
    return () => cancelAnimationFrame(frame);
  }, [racer, kart, mode, status]);

  return (
    <main
      className="kart-gallery"
      style={{ "--paint": kart.cssColor } as CSSProperties}
    >
      <header className="kart-heading">
        <div>
          <p>TurboKart</p>
          <h1>卡丁车展厅</h1>
        </div>
        <a
          href="https://github.com/swissmarley/TurboKart"
          target="_blank"
          rel="noreferrer"
        >
          项目源码 <ExternalLink size={14} />
        </a>
      </header>
      <div className="kart-layout">
        <section className="kart-stage" aria-label="模型展示">
          <div className="kart-stagebar">
            <div role="group" aria-label="展示模式">
              {(Object.keys(modes) as Mode[]).map((key) => (
                <button
                  key={key}
                  aria-pressed={mode === key}
                  onClick={() => setMode(key)}
                >
                  {modes[key]}
                </button>
              ))}
            </div>
            <button
              title="重置视角"
              aria-label="重置视角"
              onClick={() => viewer.current?.reset()}
              disabled={status !== "ready"}
            >
              <RotateCcw size={16} />
            </button>
          </div>
          <div className="kart-display">
            <div ref={host} className="kart-canvas" />
            <div className="kart-feedback kart-asset-loading" role="status">
              正在加载车手…
            </div>
            {status !== "ready" && (
              <div className="kart-feedback" role="status">
                {status === "loading" ? (
                  "正在加载模型…"
                ) : (
                  <>
                    3D 模型加载失败，请重试或检查浏览器图形加速设置。
                    <button
                      onClick={() => {
                        setStatus("loading");
                        setAttempt((a) => a + 1);
                      }}
                    >
                      重新加载
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
          <div className="kart-stagefoot">
            <div>
              {mode !== "driver" && kart.number !== null && (
                <span className="kart-number">#{kart.number}</span>
              )}
              <strong>{mode === "kart" ? styles[kart.kartStyle] : racer.name}</strong>
              {mode === "pair" && <small>{styles[kart.kartStyle]}</small>}
            </div>
            <small>拖动旋转 · 滚轮或双指缩放</small>
          </div>
        </section>
        <aside className="kart-panel">
          <label className="kart-choice">
            选择车辆
            <select value={kart.id} onChange={(e) => {
              const next = vehicles.find((v) => v.id === e.target.value);
              if (next) selectKart(next);
            }}>
              {vehicles.map((v) => <option key={v.id} value={v.id}>
                {v.number !== null ? `#${v.number} · ` : ""}{styles[v.kartStyle]} · {v.name}
              </option>)}
            </select>
          </label>
          <h2>
            选择车手 <span>{roster.length}</span>
          </h2>
          <div className="kart-roster">
            {roster.map((c) => (
              <button
                key={c.id}
                style={{ "--paint": c.cssColor } as CSSProperties}
                aria-pressed={c.id === racer.id}
                onClick={() => select(c)}
              >
                <i style={{ backgroundColor: c.cssColor }} />
                <span>
                  {c.name}
                  <small>{species[c.species]}</small>
                </span>
              </button>
            ))}
          </div>
          {"kaykit" in racer && (
            <small>
              <a href={racer.kaykitPack === "skeletons"
                ? "https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0"
                : "https://kaylousberg.itch.io/kaykit-adventurers"}>
                {racer.kaykitPack === "skeletons" ? "KayKit 骷髅角色" : "KayKit 冒险者"}
              </a>
              {" · "}<a href={`/turbokart/${racer.kaykitPack === "skeletons" ? "kaykit-skeletons" : "kaykit"}/LICENSE.txt`}>CC0</a>
            </small>
          )}
          {"model" in racer && (
            <small>
              角色来自{" "}
              <a href="https://github.com/gdquest-demos/godot-4-3D-Characters">
                GDQuest
              </a>{" "}
              · <a href="/turbokart/gdquest/CREDITS.txt">署名与非商业授权</a>
            </small>
          )}
          <div className="kart-spec-title">
            <h2>{ratings ? "车辆参数" : "展示车型"}</h2>
            <span>{styles[kart.kartStyle]}</span>
          </div>
          {ratings && (
            <dl className="kart-specs">
              {(Object.keys(stats) as (keyof typeof stats)[]).map((k) => (
                <div key={k}>
                  <dt>{stats[k]}</dt>
                  <dd>
                    <span className="kart-meter" aria-hidden="true">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <i key={i} data-lit={i <= ratings[k]} />
                      ))}
                    </span>
                    <span>{ratings[k]}/5</span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </aside>
      </div>
    </main>
  );
}
