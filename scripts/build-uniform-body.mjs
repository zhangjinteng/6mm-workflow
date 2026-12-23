// Dimensions are traced in turnaround pixels, relative to the front centreline.
import * as T from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { writeFile } from "node:fs/promises";

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};
const body = new T.Group();
body.name = "UniformBody";
const clay = new T.MeshStandardMaterial({color:0xadadad, roughness:1, side:T.DoubleSide});
function add(name,geometry) {
  const mesh = new T.Mesh(geometry,clay);
  mesh.name = name; body.add(mesh); return mesh;
}
// +Z is the front. Each horizontal profile specifies height, lateral centre,
// width radius, front depth and rear depth. Asymmetric depths shape the profile.
function surface(name,rows,shape,cap=true) {
  const n=80, points=[],indices=[];
  for(let j=0;j<rows;j++) for(let i=0;i<n;i++) {
    points.push(...shape(j,i*2*Math.PI/n));
    if(j+1<rows) {
      const a=j*n+i,b=j*n+(i+1)%n;
      indices.push(a,a+n,b,b,a+n,b+n);
    }
  }
  if(cap) for(const row of [0,rows-1]) {
    // Separate planar cap normals from the profile (especially cuffs and soles).
    const offset=points.length/3, ring=points.slice(row*n*3,(row+1)*n*3);
    points.push(...ring);
    for(let i=1;i<n-1;i++) indices.push(offset,offset+(row?i+1:i),offset+(row?i:i+1));
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(points,3));
  g.setIndex(indices);g.computeVertexNormals();return add(name,g);
}
function loft(name,rows,sign=1,tilt=0) {
  return surface(name,rows.length,(j,a)=>{
    const [row,cx,rx,front,rear]=rows[j],s=Math.sin(a),c=Math.cos(a);
    return [sign*cx+rx*s,825-row+sign*tilt*rx*s,(front+rear)/2+(front-rear)*c/2];
  });
}
function oval(name,x,row,z,rx,ry,rz,angle=0) {
  const m=add(name,new T.SphereGeometry(1,28,20));
  m.position.set(x,825-row,z);m.scale.set(rx,ry,rz);m.rotation.z=angle;return m;
}
loft("Polo",[[108,0,44,34,-40],[120,0,66,46,-55],[133,0,91,60,-67],[155,0,111,66,-77],[187,0,116,74,-85],[240,0,111,81,-88],[302,0,113,88,-92],[339,0,117,96,-94],[351,0,114,93,-92],[361,0,102,84,-84],[367,0,94,75,-78]]);
// The collar is a folded band, open at the top, with two front points.
surface("Folded collar",5,(j,a)=>{
  const c=Math.cos(a),s=Math.sin(a),angle=Math.abs(Math.atan2(s,c));
  const tip=Math.max(0,1-Math.abs(angle-.71)/.69);
  const low=124+23*Math.max(0,c)+37*tip;
  const y=[112,99,96,103,low][j];
  const rx=[42,47,50,53,72][j],rz=[36,38,41,44,62][j];
  return [rx*s,825-y,(rz+(j===4?16*tip:0))*c+(j===4?10*Math.max(c,0):0)];
},false);
loft("Button placket",[[143,0,11,65,49],[151,0,17,69,50],[201,0,17,78,52],[240,0,16,84,61],[242,0,14,83,61]]);
for(const [y,z] of [[166,68],[210,78]]) {
  oval("Button",0,y,z,9,9,3.5);
  for(const x of [-2.3,2.3]) oval("Button stitch",x,y,z+3,1.3,2,1);
}
loft("Waistband",[[356,0,101,79,-83],[363,0,105,85,-87],[377,0,108,89,-89],[382,0,106,87,-88]]);
for(const s of [-1,1]) {
  const part=(name,rows,tilt=0)=>loft(name+(s<0?" L":" R"),rows,s,tilt);
  part("Sleeve",[[143,92,10,25,-24],[150,102,19,35,-36],[161,107,25,43,-44],[183,112,29,48,-48],[221,122,32,49,-52],[254,133,35,44,-50],[267,135,35,42,-48]],.38);
  part("Sleeve hem",[[251,133,35.5,45,-51],[255,134,36,46,-51],[266,136,35,44,-49]],.38);
  part("Arm",[[254,133,27,34,-35],[277,138,29,36,-34],[309,145,28,33,-30],[339,151,25,34,-24],[365,156,24,39,-17],[390,158,21,40,-10],[418,158,19,40,-6],[437,157,17,35,-6]]);
  oval("Palm",s*155,443,17,22,34,21,s*.08);
  for(let f=0;f<4;f++) oval("Finger",s*(141+8*f),466+Math.sin(f)*3,17+f,5.7,21-f,9,s*(-.11+f*.045));
  oval("Thumb",s*135,451,31,7,18,9,s*-.25);
  const shorts=[[373,105,84,-85,0],[390,112,90,-95,0],[417,123,91,-101,.015],[446,131,91,-101,.08],[468,134,90,-99,.23],[492,136,89,-97,.61],[514,137,87,-94,.97],[535,138,85,-92,1]];
  surface("Tailored shorts "+s,shorts.length,(j,a)=>{
    const [y,width,front,rear,mix]=shorts[j], si=s*Math.sin(a),co=Math.cos(a);
    const x=width*((1-mix)*Math.max(0,si)+mix*(.51+.49*si));
    const crotch=12*Math.sin(Math.PI*mix)*Math.min(0,si);
    return [s*x,825-y-crotch,(front+rear)/2+(front-rear)*co/2];
  });
  part("Trouser cuff",[[518,69,70,87,-95],[521,69,71,88,-96],[541,70,70,86,-95],[547,70,67,83,-91]],.04);
  part("Leg",[[531,65,48,62,-66],[555,65,45,61,-62],[582,66,42,60,-55],[605,67,41,57,-52],[625,67,40,50,-52]]);
  part("Sock",[[604,68,43,57,-54],[610,68,44,58,-55],[629,68,44,56,-57],[655,69,43,51,-58],[690,72,38,42,-57],[724,75,33,36,-56],[743,76,33,34,-54]]);
  part("Sock welt",[[605,68,44,58,-55],[609,68,45,59,-56],[620,68,44,57,-56]]);
  part("Shoe upper",[[706,76,31,37,-56],[714,77,36,49,-63],[728,78,40,68,-69],[744,79,45,82,-77],[757,80,48,99,-82],[772,81,52,111,-86],[788,81,53,115,-88],[804,81,53,114,-88]]);
  part("Sole",[[795,81,53,114,-87],[799,81,55,117,-89],[814,81,55,117,-89],[821,81,52,114,-86],[823,81,48,109,-82]]);
  // Raised instep straps arc across the upper, rather than wrapping the heel.
  for(const [row,z] of [[728,72],[749,93]]) {
    const curve=new T.CatmullRomCurve3([-1,-.75,0,.75,1].map(t=>new T.Vector3(s*79+t*42,825-row-12*t*t,z-40*t*t)));
    add("Instep strap",new T.TubeGeometry(curve,28,6,12,false));
  }
}
body.scale.setScalar(.002);
const data=await new GLTFExporter().parseAsync(body,{binary:true});
await writeFile(new URL("../public/braided-hair/UniformBody.glb",import.meta.url),Buffer.from(data));
