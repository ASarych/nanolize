// Apply to Cyber Harbor Bridge variant-b/with-skill/scene.js (upstream blob 85571e482e11c9d43caeafd7deed2486c80b604e).
// Usage: node extend.mjs /path/to/scene.js > scene.js (output in a DIFFERENT directory).
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const src=readFileSync(process.argv[2]);
const sha=createHash('sha1').update('blob '+src.length+'\0').update(src).digest('hex');
assert.equal(sha,'85571e482e11c9d43caeafd7deed2486c80b604e','Unexpected upstream scene');
let code=src.toString();
function replace(a,b){
 assert.equal(code.split(a).length,2,'Patch anchor must be unique: '+a);
 code=code.replace(a,()=>b);
}
replace("import * as THREE from 'three'", "import * as THREE from 'three'\nimport {OrbitControls} from 'three/addons/controls/OrbitControls.js'");
replace('window.initFilm=async(W,H)=>{','window.initFilm=async(W,H,interactive=false)=>{\n s=7');
replace(' const NR=1400',` if(interactive){
  // Full-volume shoreline buildings and bridge approaches on both ends.
  let seed=91;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  const block=(x,y,z,w,h,d,c)=>{
   const m=new THREE.Mesh(BOX,new THREE.MeshBasicMaterial({color:c}));
   m.position.set(x,y,z);m.scale.set(w,h,d);scene.add(m);return m;
  };
  for(const side of [-1,1]){
   block(side*280,3,0,300,6,360,0x111827);
   block(side*160,8,0,60,3.2,10.6,0x0d1322);
   for(const z of [-5.2,5.2]) block(side*160,10.2,z,60,.25,.25,CY);
   for(let i=0;i<5;i++)for(let j=-4;j<=4;j++){
    if(j===0)continue;
    const x=side*(190+i*45),z=j*37,w=18+rnd()*13,d=18+rnd()*12,h=18+rnd()*65;
    block(x,6+h/2,z,w,h,d,0x172238);
    for(let y=10;y<6+h-3;y+=5){
     for(const k of [-1,1]){
      block(x+k*(w/2+.03),y,z,.08,.6,d*.72,i%2?CY:MG);
      block(x,y,z+k*(d/2+.03),w*.72,.6,.08,i%2?CY:MG);
     }
    }
    block(x,6+h+.6,z,w*.85,1.2,d*.85,0x28344a);
   }
   for(const z of [-8,8]) block(side*45,-4,z,5,8,5,0x18233c);
  }
  // Close the sky above the original cylindrical backdrop.
  const dome=new THREE.Mesh(new THREE.SphereGeometry(950,32,16),new THREE.MeshBasicMaterial({color:BG,side:THREE.BackSide,fog:false}));
  scene.add(dome);
 }
 const controls=interactive?new OrbitControls(cam,rdr.domElement):null;
 if(controls){
  cam.position.set(-75,35,160);controls.target.set(0,26,0);
  controls.minDistance=5;controls.maxDistance=650;
  controls.maxPolarAngle=Math.PI/2-.015;controls.enableDamping=true;controls.update();
 }
 const NR=1400`);
replace('cam.position.copy(p);cam.lookAt(l);mir.position.set(p.x,-p.y,p.z);mir.lookAt(l.x,-l.y,l.z)',`if(controls){controls.update();p.copy(cam.position);cam.getWorldDirection(l).add(p)}
  else{cam.position.copy(p);cam.lookAt(l)}
  mir.position.set(p.x,-p.y,p.z);mir.lookAt(l.x,-l.y,l.z)`);
replace('fade.material.opacity=max(1-t/.5,(t-11.4)/.6,0)','fade.material.opacity=interactive?0:max(1-t/.5,(t-11.4)/.6,0);if(interactive)caps.forEach(c=>c.material.opacity=0)');
code+=`\nif(new URLSearchParams(location.search).has('play')){\n const film=await window.initFilm(innerWidth,innerHeight,true),start=performance.now();\n function frame(now){film.draw((now-start)/1000%12);requestAnimationFrame(frame)}\n requestAnimationFrame(frame);\n}\n`;
process.stdout.write(code);
