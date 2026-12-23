"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Armchair,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Blinds,
  ChevronRight,
  Clapperboard,
  Footprints,
  LampFloor,
  Layers,
  Map,
  Moon,
  Network,
  Scan,
  Snowflake,
  Sun,
  Sunrise,
  Sunset,
  X,
} from "lucide-react";
import {
  daylight,
  initial,
  roomIds,
  rooms,
  type Devices,
  type Room,
} from "./plan";
import type { createHouse, View } from "./scene";

const icons = { morning: Sunrise, noon: Sun, dusk: Sunset, night: Moon };
const networkNotes: Record<string, string> = {
  弱电箱: "入户走廊 · 汇集客厅 AP 与电视网口的线路",
  "客厅 AP": "客厅 · 以太网接入弱电箱",
  电视网口: "电视柜 · 有线连接至弱电箱",
};
export default function HomeStudio() {
  const mount = useRef<HTMLDivElement>(null),
    controller = useRef<ReturnType<typeof createHouse> | null>(null),
    drawing = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<Devices>(initial),
    [view, setView] = useState<View>("overview"),
    [room, setRoom] = useState<Room>("living");
  const [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [point, setPoint] = useState("弱电箱");
  const [attempt, setAttempt] = useState(0);
  const update = <K extends keyof Devices>(key: K, value: Devices[K]) =>
    setState((s) => ({ ...s, [key]: value }));
  const deviceClick = useCallback((id: string) => {
    if (id === "lamp")
      setState((s) => ({ ...s, brightness: s.brightness ? 0 : 72 }));
    else if (id === "curtain")
      setState((s) => ({ ...s, curtain: s.curtain > 50 ? 0 : 100 }));
    else if (id === "ac") setState((s) => ({ ...s, ac: !s.ac }));
    else setPoint(id);
  }, []);
  useEffect(() => {
    let active = true;
    import("./scene")
      .then(({ createHouse }) => {
        if (!active || !mount.current) return;
        controller.current = createHouse(mount.current, setRoom, deviceClick);
        setReady(true);
      })
      .catch(() => {
        if (active)
          setError(
            "3D 场景未能启动。可查看原始户型图，或启用浏览器图形加速后重试。",
          );
      });
    return () => {
      active = false;
      controller.current?.dispose();
      controller.current = null;
    };
  }, [deviceClick, attempt]);
  useEffect(() => {
    if (ready) controller.current?.apply(state);
  }, [state, ready]);
  useEffect(() => {
    if (ready) controller.current?.selectRoom(room);
  }, [room, ready]);
  function changeView(v: View, r: Room = room) {
    controller.current?.setView(v, r);
    setView(v);
  }
  const walking = view === "walk",
    movie = state.brightness === 12 && state.curtain === 0;
  return (
    <>
      <div className="house-title">
        <div>
          <span className="house-id">住宅 / 2-2-1702</span>
          <h1>智能小屋</h1>
        </div>
        <button
          className="house-outline"
          onClick={() => drawing.current?.showModal()}
        >
          <Map size={16} />
          查看户型原图
        </button>
      </div>
      <div className="house-layout">
        <section className="house-scene" aria-label="户型场景">
          <div className="house-scene-head">
            <span>
              <Layers size={17} />
              <strong>{walking ? rooms[room].name : "全屋模型"}</strong>
            </span>
            <div className="house-segment">
              <button
                disabled={!ready}
                aria-pressed={!walking}
                onClick={() => changeView("overview")}
              >
                <Scan size={14} />
                俯视
              </button>
              <button
                disabled={!ready}
                aria-pressed={walking}
                onClick={() => changeView("walk")}
              >
                <Footprints size={14} />
                漫游
              </button>
            </div>
          </div>
          <div className={"house-stage " + state.day} data-view={view}>
            <div ref={mount} className="house-canvas" />
            {!ready && (
              <div className="house-loading" role="status">
                {error || "正在载入户型…"}
                {error && (
                  <button
                    onClick={() => {
                      setError("");
                      setAttempt((a) => a + 1);
                    }}
                  >
                    重试
                  </button>
                )}
              </div>
            )}
            {ready && !walking && (
              <div className="house-scale">主尺寸线　8.40 × 11.80 m</div>
            )}
            {walking && (
              <div className="house-pad" aria-label="移动方向">
                {[
                  [0, 1, "前进", ArrowUp],
                  [-1, 0, "左移", ArrowLeft],
                  [0, -1, "后退", ArrowDown],
                  [1, 0, "右移", ArrowRight],
                ].map(([x, f, name, Icon]) => {
                  const I = Icon as typeof ArrowUp;
                  return (
                    <button
                      aria-label={String(name)}
                      key={String(name)}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.currentTarget.setPointerCapture(e.pointerId);
                        controller.current?.walk(Number(x), Number(f));
                      }}
                      onPointerUp={() => controller.current?.walk(0, 0)}
                      onLostPointerCapture={() =>
                        controller.current?.walk(0, 0)
                      }
                      onPointerCancel={() => controller.current?.walk(0, 0)}
                    >
                      <I size={17} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="house-readout">
            <span>
              {walking
                ? "拖动环视 · 方向键 / WASD 或屏幕方向键移动"
                : "拖动旋转 · 滚轮或双指缩放 · 点选房间"}
            </span>
            <b>●　{walking ? "墙体碰撞开启" : "轴测视图"}</b>
          </div>
          <div className="house-rooms">
            <label>
              房间定位
              <select
                aria-label="选择房间"
                value={room}
                onChange={(e) => {
                  const id = e.target.value as Room;
                  setRoom(id);
                  if (walking) changeView("walk", id);
                }}
              >
                {roomIds.map((id) => (
                  <option key={id} value={id}>
                    {rooms[id].name}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="house-enter"
              disabled={!ready}
              onClick={() => changeView(walking ? "overview" : "walk")}
            >
              {walking ? "返回全屋" : "进入房间"}
              <ChevronRight size={15} />
            </button>
          </div>
        </section>
        <aside className="house-panel" aria-label="客厅控制">
          <div className="house-panel-title">
            <Armchair size={18} />
            <h2>客厅控制</h2>
          </div>
          <fieldset disabled={!ready}>
            <legend>日照时段</legend>
            <div className="house-days">
              {(Object.keys(daylight) as (keyof typeof daylight)[]).map(
                (key) => {
                  const Icon = icons[key];
                  return (
                    <button
                      key={key}
                      aria-pressed={state.day === key}
                      onClick={() => update("day", key)}
                    >
                      <Icon size={17} />
                      {daylight[key]}
                    </button>
                  );
                },
              )}
            </div>
            <div className="house-presets">
              <button
                aria-pressed={movie}
                onClick={() =>
                  setState((s) => ({ ...s, brightness: 12, curtain: 0 }))
                }
              >
                <Clapperboard size={14} />
                观影模式
              </button>
              <button
                onClick={() =>
                  setState((s) => ({ ...s, brightness: 65, curtain: 88 }))
                }
              >
                恢复日常
              </button>
            </div>
            <div className="house-device">
              <label htmlFor="lamp-brightness">
                <LampFloor size={16} />
                落地灯 <output>{state.brightness}%</output>
              </label>
              <input
                id="lamp-brightness"
                type="range"
                min="0"
                max="100"
                value={state.brightness}
                onChange={(e) => update("brightness", +e.target.value)}
              />
              <div className="house-tones">
                <button
                  aria-pressed={state.warm}
                  onClick={() => update("warm", true)}
                >
                  暖白
                </button>
                <button
                  aria-pressed={!state.warm}
                  onClick={() => update("warm", false)}
                >
                  冷白
                </button>
                <button
                  onClick={() =>
                    update("brightness", state.brightness ? 0 : 65)
                  }
                >
                  {state.brightness ? "关灯" : "开灯"}
                </button>
              </div>
            </div>
            <div className="house-device">
              <label htmlFor="curtain-gap">
                <Blinds size={16} />
                窗帘开合 <output>{state.curtain}%</output>
              </label>
              <input
                id="curtain-gap"
                type="range"
                min="0"
                max="100"
                value={state.curtain}
                onChange={(e) => update("curtain", +e.target.value)}
              />
            </div>
            <div className="house-device">
              <div className="house-switch">
                <span>
                  <Snowflake size={16} />
                  空调
                </span>
                <button
                  role="switch"
                  aria-label="空调"
                  aria-checked={state.ac}
                  onClick={() => update("ac", !state.ac)}
                >
                  {state.ac ? "开启" : "关闭"}
                </button>
              </div>
              {state.ac && (
                <>
                  <label htmlFor="ac-temp">
                    设定温度<output>{state.temperature} °C</output>
                  </label>
                  <input
                    id="ac-temp"
                    type="range"
                    min="16"
                    max="30"
                    value={state.temperature}
                    onChange={(e) => update("temperature", +e.target.value)}
                  />
                </>
              )}
            </div>
            <div className="house-switch">
              <span>
                <Network size={16} />
                弱电示意
              </span>
              <button
                role="switch"
                aria-label="弱电示意"
                aria-checked={state.wiring}
                onClick={() => update("wiring", !state.wiring)}
              >
                {state.wiring ? "显示" : "隐藏"}
              </button>
            </div>
            {state.wiring && (
              <div className="house-network">
                <select
                  aria-label="弱电点位"
                  value={point}
                  onChange={(e) => setPoint(e.target.value)}
                >
                  {Object.keys(networkNotes).map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                <p>{networkNotes[point]}</p>
              </div>
            )}
          </fieldset>
        </aside>
      </div>
      <p className="house-note">
        墙线按 2-2-1702 平面图描绘，门窗位置按图估算。层高暂设 2.8
        米。客厅用途、家具、设备与弱电走线均为演示布置。
      </p>
      <dialog className="house-plan" ref={drawing}>
        <div>
          <strong>2-2-1702 户型原图</strong>
          <button
            aria-label="关闭原图"
            onClick={() => drawing.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        {/* This local drawing preserves the original dimension lines at full resolution. */}
        <Image
          unoptimized
          width={1810}
          height={1279}
          src="/smart-home/plan-1702.jpg"
          alt="2-2-1702 原始户型平面图，底部尺寸链 1500、3000、3900 毫米，总进深 11800 毫米"
        />
      </dialog>
    </>
  );
}
