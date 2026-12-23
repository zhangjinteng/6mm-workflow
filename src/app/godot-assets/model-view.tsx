"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

type ModelViewProps = {
  url: string;
  orientation?: { yaw: number };
  orthographic?: boolean;
  clayPreview?: boolean;
  studioPortrait?: boolean;
  initializeAnimation?: (asset: GLTF, mixer: THREE.AnimationMixer) => void;
};

export default function ModelView({ url, studioPortrait = false, initializeAnimation, orientation, clayPreview = false, orthographic = false }: ModelViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const preset = useRef<number | undefined>(undefined);
  const orbit = useRef<((yaw: number) => void) | null>(null);
  const clay = useRef(false);
  const updateFinish = useRef<((enabled: boolean) => void) | null>(null);
  useEffect(() => {
    clay.current = clayPreview;
    updateFinish.current?.(clayPreview);
  }, [clayPreview]);
  useEffect(() => {
    preset.current = orientation?.yaw;
    if (orientation) orbit.current?.(orientation.yaw);
  }, [orientation]);
  useEffect(() => {
    const node = host.current!;
    const label = status.current!;
    label.hidden = false;
    label.textContent = "正在载入模型…";
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas.current!, antialias: true, alpha: true }); }
    catch { label.textContent = "当前设备不支持 WebGL，可打开下方原文件。"; return; }
    let closed = false;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(studioPortrait ? 16 : 38, 1, 0.01, 1000);
    const ortho = orthographic ? new THREE.OrthographicCamera(-1,1,1,-1,.01,100) : null;
    const activeCamera = ortho ?? camera;
    let frame: THREE.Vector3 | undefined;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const controls = new OrbitControls(activeCamera, renderer.domElement);
    const light = new THREE.DirectionalLight(0xffffff, 2.5);
    light.position.set(3, 5, 4);
    scene.add(light, new THREE.HemisphereLight(0xffffff, 0xa2b0b7, 2));
    const resize = () => {
      const w = Math.max(1,node.clientWidth), h = Math.max(1,node.clientHeight);
      camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w,h,false);
      if (ortho && frame) {
        const half = Math.max(.58*frame.y,.67*Math.max(frame.x,frame.z)/camera.aspect);
        ortho.top=half; ortho.bottom=-half; ortho.right=half*camera.aspect; ortho.left=-ortho.right;
        ortho.updateProjectionMatrix();
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    let mixer: THREE.AnimationMixer | undefined, last = 0;
    let restoreFinish: (() => void) | undefined;
    function dispose(root: THREE.Object3D) {
      root.traverse(obj => {
        if (!(obj instanceof THREE.Mesh)) return;
        obj.geometry.dispose();
        for (const mat of [obj.material].flat()) {
          for (const val of Object.values(mat)) if (val instanceof THREE.Texture) val.dispose();
          mat.dispose();
        }
        if (obj instanceof THREE.SkinnedMesh) obj.skeleton.dispose();
      });
    }
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(url, gltf => {
      const model = gltf.scene;
      if (closed) { dispose(model); return; }
      scene.add(model);
      if (preset.current !== undefined) {
        // Keep the sculpting key light on the visible side during the turnaround.
        activeCamera.add(light);
        scene.add(activeCamera);
        activeCamera.add(light.target);
        light.target.position.set(0, 0, -4);
        light.position.set(-3, 4, .8);
        const entries: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
        model.traverse(obj => { if (obj instanceof THREE.Mesh) entries.push([obj,obj.material]); });
        const matte = new THREE.MeshStandardMaterial({ color: 0xa7a4a1, roughness: .9 });
        updateFinish.current = enabled => {
          for (const [mesh, original] of entries) mesh.material = enabled ? matte : original;
        };
        updateFinish.current(clay.current);
        restoreFinish = () => { updateFinish.current?.(false); matte.dispose(); };
      }
      if (gltf.animations.length && initializeAnimation) {
        mixer = new THREE.AnimationMixer(model);
        initializeAnimation(gltf, mixer);
        mixer.update(0);
      }
      const bounds = new THREE.Box3().setFromObject(model,true);
      const sphere = bounds.getBoundingSphere(new THREE.Sphere());
      frame = bounds.getSize(new THREE.Vector3());
      if (ortho) resize();
      const fov = Math.min(1,camera.aspect) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.position.copy(sphere.center).addScaledVector(new THREE.Vector3(0.72,0.38,1).normalize(),sphere.radius * 1.18 / Math.sin(Math.atan(fov)));
      if (studioPortrait) {
        const size = bounds.getSize(new THREE.Vector3());
        const distance = Math.max(size.y, size.x / camera.aspect) * .58 / Math.tan(THREE.MathUtils.degToRad(8));
        camera.position.copy(sphere.center).addScaledVector(new THREE.Vector3(.105,.018,1).normalize(),distance);
        const sheet = document.createElement("canvas");
        sheet.width = sheet.height = 128;
        const ctx = sheet.getContext("2d");
        if (ctx) {
          const gradient = ctx.createRadialGradient(64,64,2,64,64,64);
          gradient.addColorStop(0,"rgba(59,43,43,.32)");
          gradient.addColorStop(.46,"rgba(69,55,53,.15)");
          gradient.addColorStop(1,"rgba(69,55,53,0)");
          ctx.fillStyle = gradient;
          ctx.fillRect(0,0,128,128);
          const shadow = new THREE.Mesh(new THREE.PlaneGeometry(size.x*1.37,size.x*.90),
            new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sheet),transparent:true,depthWrite:false}));
          shadow.rotation.x = -Math.PI/2;
          shadow.position.set(sphere.center.x,bounds.min.y-.002,sphere.center.z);
          scene.add(shadow);
        }
      }
      controls.target.copy(sphere.center); controls.update();
      orbit.current = yaw => {
        if (ortho) {
          ortho.zoom=1; ortho.updateProjectionMatrix();
          ortho.position.copy(sphere.center).addScaledVector(new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)),sphere.radius*5);
          controls.target.copy(sphere.center); controls.update(); return;
        }
        camera.fov = 10; camera.updateProjectionMatrix();
        const height = bounds.max.y - bounds.min.y, width = Math.max(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z);
        const distance = .66*Math.max(height,width/camera.aspect)/Math.tan(THREE.MathUtils.degToRad(camera.fov/2)) + width*.35;
        camera.position.copy(sphere.center).addScaledVector(new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)),distance);
        controls.target.copy(sphere.center); controls.update();
      };
      if (preset.current !== undefined) orbit.current(preset.current);
      const clip = gltf.animations.find(a => /idle/i.test(a.name)) ?? gltf.animations[0];
      if (clip && !mixer) { mixer = new THREE.AnimationMixer(model); mixer.clipAction(clip).play(); }
      label.hidden = true;
      renderer.setAnimationLoop(now => {
        mixer?.update(Math.min((now-last)/1000,0.05)); last = now; renderer.render(scene,activeCamera);
      });
    }, undefined, () => { if (!closed) label.textContent = "模型加载失败，可打开下方原文件。"; });
    return () => {
      closed = true; orbit.current = null; observer.disconnect(); renderer.setAnimationLoop(null); controls.dispose();
      restoreFinish?.(); updateFinish.current = null;
      mixer?.stopAllAction(); dispose(scene); renderer.dispose();
    };
  }, [url, initializeAnimation, studioPortrait, orthographic]);
  return <div ref={host} className="gd-model" aria-label="三维模型预览"><canvas ref={canvas}/><span ref={status} role="status">正在载入模型…</span></div>;
}
