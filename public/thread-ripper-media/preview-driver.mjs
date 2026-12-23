// Drive one actor at a time through the game's own animation and effects systems.
export function startPreview({hero,layer,enemies,fx,env,ambient,renderer,scene,camera,overlay,
  screenCamera,pitch,dashLength,swellTime,floatHeight}) {
  const canvas=renderer.domElement, zero={x:0,z:0}, yaw=1.06, dx=Math.sin(yaw), dz=Math.cos(yaw);
  const center=hero.pos.clone().set(0,0,4), focus=center.clone();
  const units=new Map(enemies.list.map(u=>[u.kind,u]));
  const loops=new Set(["Idle","Walk","Run","Move","Waddle"]);
  let actor="hero", clip="Idle", revision=-1, unit=null, elapsed=0, period=Infinity;
  let speed=1, paused=false, zoom=1, angle=0, elevation=pitch, behavior=false;
  let dirty=true;
  const walk={x:dx,z:dz,run:false}, run={x:dx,z:dz,run:true};

  function reset() {
    enemies.clear();enemies.updateParticles(1,camera);
    hero.anim.mixer.stopAllAction(); hero.anim.current=null; hero.revive();
    hero.pos.copy(center); hero.yaw=hero.prevYaw=hero.root.rotation.y=yaw;
    for(const ghost of hero.ghosts){ghost.age=10;ghost.g.visible=false}
    unit=units.get(actor);layer.visible=!unit;elapsed=0;behavior=false;
    period=loops.has(clip)?Infinity:1.8;
    if(unit) {
      // Native spawn restores ink uniforms, shadows, strings and mixer state after death.
      enemies.spawn([center.x,center.z],{type:actor,hp:20});
      unit.pos.copy(center); unit.root.scale.setScalar(1);unit.size=1;unit.r=unit.T.r;
      unit.model.position.y=actor==="marionette"?floatHeight:0;
      unit.yaw=unit.root.rotation.y=yaw;unit.state="run";unit.t=1;
      unit.coolT=unit.throwT=unit.flank=0;unit.spd=0;
      hero.pos.x+=1.4*dx;hero.pos.z+=1.4*dz;
    }
    // Expire pooled effects from the previous take, including its persistent ink decals.
    fx.update(60,camera);
    if(!unit){
      if(clip==="Dash"){hero.pos.x-=dx*dashLength/2;hero.pos.z-=dz*dashLength/2}
      env.colliders.teleport(hero.pos);
      hero.anim.update(0);hero.root.updateMatrixWorld(true);
      for(const cloth of hero.cloths)cloth.reset();
      if(clip.startsWith("Attack")) hero.startAttack(Number(clip.at(-1))-1,null,zero);
      else if(clip==="Dash") hero.startDash(null,zero);
      else if(clip==="Spin") hero.startSpin();
      else if(clip==="Hit") hero.hurt();
      else if(clip==="Death") hero.die();
      else if(clip==="Idle")hero.force(clip);
      if(Number.isFinite(period)) period=Math.max(1.15,hero.anim.duration(clip,1)+0.55);
    }else{
      unit.mixer.stopAllAction();unit.cur=null;
      enemies.play(unit,loops.has(clip)?clip.toLowerCase():"idle",false,0);
      if(!loops.has(clip)){
        behavior=true;
        if(clip==="Leap") enemies.windUp(unit,dx,dz,1.4);
        else if(clip==="Burst") enemies.burst(unit);
        else if(clip==="Death") enemies.kill(unit,-dx*0.3,-dz*0.3);
        else if(clip==="Hit") enemies.damage(unit,1,-dx,-dz,1);
        else {
          enemies.update(1/240,camera);
          if(clip==="Swell") period=swellTime;
        }
      }
    }
    Object.assign(canvas.dataset,{actor,clip});
  }
  function step(dt){
    if(elapsed+dt>=period) reset();
    elapsed+=dt;
    if(!unit){
      const move=clip==="Walk"?walk:clip==="Run"?run:zero;
      if(move!==zero)hero.pos.copy(center);
      hero.update(dt,{},move,null);
    }
    else if(behavior){
      enemies.update(dt,camera);
      // Once recovered, don't let the AI choose an unrelated follow-up attack.
      if(unit.state==="run"||unit.state==="off") behavior=false;
    }else{
      unit.mixer.update(dt);
      if(unit.root.visible)unit.strings?.update(elapsed,unit.snapT);
      enemies.needles.update(dt,p=>enemies.needleHit(p));enemies.updateParticles(dt,camera);
    }
    fx.update(dt,camera);env.update(dt,center,camera);ambient.update(dt,hero,camera);
  }
  const pointers=new Map();
  const pinch=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
  const clampZoom=z=>Math.min(2.5,Math.max(.55,z));
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})};
  canvas.onpointermove=e=>{
    const prev=pointers.get(e.pointerId);if(!prev)return;
    dirty=true;
    const dist=pointers.size===2?pinch():0;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(dist)zoom=clampZoom(zoom*dist/Math.max(1,pinch()));
    else{angle-=(e.clientX-prev.x)*.009;elevation=Math.max(.22,Math.min(1.35,elevation+(e.clientY-prev.y)*.006))}
  };
  canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.addEventListener("wheel",e=>{e.preventDefault();dirty=true;zoom=clampZoom(zoom*Math.exp(Math.sign(e.deltaY)*.1))},{passive:false});
  addEventListener("resize",()=>{dirty=true});
  function render(){
    const wide=clip==="Dash"||clip==="Spin"||clip==="Burst"||clip==="Lunge";
    const height=unit?.T.height??1.9;
    const distance=(wide?13:loops.has(clip)?Math.max(4.8,height*3.5):9.6)*zoom/Math.min(1,camera.aspect);
    focus.copy(center);focus.y=height*.45;
    if(unit&&(clip==="Leap"||clip==="Lunge"))focus.lerp(unit.pos,.45);
    camera.position.set(focus.x+distance*Math.cos(elevation)*Math.sin(angle),focus.y+distance*Math.sin(elevation),focus.z+distance*Math.cos(elevation)*Math.cos(angle));
    camera.lookAt(focus);camera.updateMatrixWorld();
    renderer.clear();renderer.render(scene,camera);renderer.render(overlay,screenCamera);
  }
  reset();step(0);render();
  let last=performance.now();
  renderer.setAnimationLoop(now=>{
    let dt=Math.min(.05,Math.max(0,(now-last)/1000))*speed;last=now;
    if(!paused)while(dt>1e-8){const sub=Math.min(1/60,dt);step(sub);dt-=sub}
    if(!paused||dirty){render();dirty=false}
  });
  const ready=()=>parent.postMessage({type:"tr-preview-ready"},location.origin);
  addEventListener("message",e=>{
    if(e.source!==parent||e.origin!==location.origin)return;
    const m=e.data;
    if(m?.type==="tr-preview-probe")return ready();
    if(m?.type!=="tr-preview-control"||typeof m.clip!=="string")return;
    if(!(m.actor==="hero"?hero.anim.has(m.clip):units.get(m.actor)?.acts[m.clip.toLowerCase()]))return;
    if(actor!==m.actor||clip!==m.clip||revision!==m.revision){
      actor=m.actor;clip=m.clip;revision=m.revision;reset();step(0);
    }
    speed=[.25,.5,1,1.5,2].includes(m.speed)?m.speed:1;paused=!!m.paused;
    Object.assign(canvas.dataset,{paused:String(paused),pose:unit?.cur?.getClip().name??hero.animName,
      effects:String(fx.live.length),ghosts:String(hero.ghosts.filter(g=>g.g.visible).length)});
    render();
  });
  addEventListener("pagehide",e=>{
    if(!e.persisted){renderer.setAnimationLoop(null);renderer.dispose();renderer.forceContextLoss()}
  });
  ready();
}
