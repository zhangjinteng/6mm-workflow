"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

const views = ["三视图", "正面", "侧面", "背面"] as const;
const revision = "clay-turnaround-5";
export function hairFile(clay: boolean) {
  return "/braided-hair/" + (clay ? "TwinBraids-Clay.glb" : "TwinBraids.glb") + "?v=" + revision;
}

export default function SculptView({ clay }: { clay: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const apply = useRef<((index: number, clay: boolean) => void) | null>(null);
  const [view, setView] = useState(0);
  const status = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = host.current!;
    const label = status.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas.current!, antialias: true }); }
    catch { label.textContent = "当前浏览器无法运行三维预览，可下载 GLB 查看。"; return; }
    renderer.setClearColor(0xffffff);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setScissorTest(true);
    const scene = new THREE.Scene();
    const cameras = views.slice(1).map(() => new THREE.OrthographicCamera(-1,1,1,-1,.01,10));
    const orbit = new OrbitControls(cameras[0], renderer.domElement);
    orbit.enablePan = false;
    orbit.minZoom = .55;
    orbit.maxZoom = 4;
    let index = 0, gray = true, loaded = false, disposed = false;
    let materials: THREE.MeshBasicMaterial[] = [];
    const center = new THREE.Vector3();
    let fullWidth = 1;

    function draw() {
      if (!loaded || disposed) return;
      const width = element.clientWidth, height = element.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      const count = index === 0 ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const x = Math.round(i * width / count);
        const panel = Math.round((i + 1) * width / count) - x;
        const camera = cameras[i];
        const aspect = panel / height;
        const half = Math.max(.724 * 1.2, fullWidth / (.85 * aspect)) / 2;
        const shift = count === 3 ? [-74, -1, 66][i] / 362 * half * aspect : 0;
        camera.left = -half * aspect + shift; camera.right = half * aspect + shift;
        camera.top = half; camera.bottom = -half;
        camera.updateProjectionMatrix();
        renderer.setViewport(x,0,panel,height);
        renderer.setScissor(x,0,panel,height);
        renderer.render(scene,camera);
      }
    }

    function preset() {
      const count = index === 0 ? 3 : 1;
      orbit.enabled = index !== 0;
      for (let i=0; i<count; i++) {
        const angle = index === 0 ? i : index-1;
        const yaw = angle * Math.PI / 2;
        const pitch = [ .015, 0, .078 ][angle];
        const camera = cameras[i];
        camera.zoom = 1;
        camera.position.copy(center).addScaledVector(new THREE.Vector3(
          Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), Math.cos(yaw)*Math.cos(pitch)), 2);
        camera.lookAt(center);
      }
      orbit.target.copy(center);
      orbit.update();
    }
    function finish() {
      materials.forEach(material => {
        if (gray) material.color.setRGB(1,1,1);
        else if (material.name === "Ties") material.color.setRGB(.04,.24,.61);
        else material.color.setRGB(.19,.113,.079);
      });
    }
    apply.current = (next, nextClay) => {
      const changed = next !== index;
      index = next; gray = nextClay;
      if (loaded) {
        if (changed) preset();
        finish(); draw();
      }
    };
    function release(group: THREE.Group) {
      const mats = new Set<THREE.Material>();
      group.traverse(child => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          for (const mat of [child.material].flat()) mats.add(mat);
        }
      });
      mats.forEach(mat => mat.dispose());
    }
    const atlasReady = { value: 0 };
    const atlas = new THREE.TextureLoader().load("/braided-hair/clay-albedo.png?v=" + revision, () => {
      if (!disposed) { atlasReady.value = 1; draw(); }
    });
    atlas.flipY = false;
    new GLTFLoader().load(hairFile(true), ({scene: model}) => {
      if (disposed) { release(model); return; }
      scene.add(model);
      const mats = new Set<THREE.MeshBasicMaterial>();
      model.traverse(child => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) mats.add(child.material);
      });
      materials = [...mats];
      // Orthogonal projections supply fine strand tones at the drawing's three
      // measured views. Between them use the sculpt normals to light the relief.
      for (const material of materials) {
        material.onBeforeCompile = shader => {
          shader.uniforms.clayAtlas = { value: atlas };
          shader.uniforms.useAtlas = atlasReady;
          shader.uniforms.isLining = { value: material.name === "Lining" ? 1 : 0 };
          shader.vertexShader = shader.vertexShader
            .replace("#include <common>", `#include <common>
              attribute vec4 _clayviews;
              varying vec3 clayViews, clayPoint, clayNormal;`)
            .replace("#include <color_vertex>", `#include <color_vertex>
              clayViews = _clayviews.rgb;
              clayPoint = (position - vec3(0.,1.62,-.012)) / .0012;
              clayNormal = normalMatrix * normal;`);
          shader.fragmentShader = shader.fragmentShader
            .replace("#include <common>", `#include <common>
              uniform sampler2D clayAtlas;
              uniform float useAtlas, isLining;
              varying vec3 clayViews, clayPoint, clayNormal;
              float panel(float i, float x, float y) {
                vec2 uv = vec2((i*651.+clamp(x+325.5,.5,650.5))/1953.,
                               clamp(y+.5,.5,723.5)/724.);
                return pow((texture2D(clayAtlas,uv).r+.055)/1.055,2.4);
              }`)
            .replace("#include <color_fragment>", `
              vec3 eye = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
              vec3 w = vec3(max(eye.z,0.),abs(eye.x),max(-eye.z,0.));
              float alignment = max(w.x,max(w.y,w.z));
              float sideY = 320.-clayPoint.y;
              float fy = 320.-clayPoint.y*cos(.015)+clayPoint.z*sin(.015);
              float by = 320.-clayPoint.y*cos(.078)-clayPoint.z*sin(.078);
              float plait = smoothstep(165.,185.,abs(clayPoint.x))*smoothstep(484.,511.,sideY);
              float t = clamp((sideY-478.)/120.,0.,1.);
              float s = sign(clayPoint.x);
              float xf = clayPoint.x+plait*s*(5.-1.5*t);
              float xb = -clayPoint.x+plait*s*(3.+5.*t);
              fy -= (1.-plait)*14.*clamp((-clayPoint.z+10.)/65.,0.,1.)
                *pow(clamp((fy-458.)/78.,0.,1.),2.);
              vec3 photo = vec3(panel(0.,xf,mix(fy,sideY,plait)),panel(1.,-clayPoint.z+plait*2.5*t,sideY),
                                panel(2.,xb,mix(by,sideY,plait)));
              vec3 tones = mix(clayViews,photo,useAtlas);
              w = pow(w,vec3(8.));
              float projected = dot(tones,w)/max(.0001,dot(w,vec3(1.)));
              vec3 n = normalize(clayNormal)*(gl_FrontFacing ? 1. : -1.);
              float lit = mix(.265,.485,max(0.,dot(n,normalize(vec3(-.45,.6,.75)))));
              lit *= mix(1.,.78,isLining);
              diffuseColor.rgb *= mix(lit,projected,smoothstep(.87,.995,alignment));`);
        };
      }
      const bounds = new THREE.Box3().setFromObject(model);
      bounds.getCenter(center);
      // The empty face aperture belongs in the frame along with the nape.
      center.set(0, 1.62 - 42 * .0012, -.012);
      const size = bounds.getSize(new THREE.Vector3());
      fullWidth = Math.max(size.x,size.z);
      preset(); finish(); loaded = true; draw(); label.hidden = true;
    },undefined,() => { if (!disposed) label.textContent = "发型载入失败，可下载 GLB 查看。"; });
    orbit.addEventListener("change",draw);
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    return () => {
      disposed = true; apply.current = null; observer.disconnect(); orbit.dispose();
      for (const child of scene.children) if (child instanceof THREE.Group) release(child);
      atlas.dispose(); renderer.dispose();
    };
  },[]);
  useEffect(() => { apply.current?.(view,clay); },[view,clay]);

  return <>
    <div ref={host} className={"hair-sculpt " + (view === 0 ? "hair-triptych" : "hair-orbit")}>
      <canvas ref={canvas} aria-label={view === 0 ? "双辫发型模型的正面、侧面和背面" : views[view] + "，可拖动旋转"}/>
      <span ref={status} role="status">正在载入发型模型…</span>
    </div>
    <div className="hair-angles" role="group" aria-label="切换发型视角">
      {views.map((name,i) => <button type="button" key={name} aria-pressed={i === view} onClick={() => setView(i)}>{name}</button>)}
    </div>
  </>;
}
