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
replace(' const NR=1400',` const obstacles=[], roadY=x=>10-.72*Math.max(0,Math.min(1,(Math.abs(x)-180)/10));
 let updateTraffic=()=>{},reflectStreet=()=>{};
 if(interactive){
  // Full-volume shoreline buildings and bridge approaches on both ends.
  let seed=91;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  const batches=new Map();
  const block=(x,y,z,w,h,d,c,tilt=0)=>{
   if(!batches.has(c))batches.set(c,[]);
   batches.get(c).push([x,y,z,w,h,d,tilt]);
  };
  for(const side of [-1,1]){
   block(side*280,4.6,0,300,9.2,360,0x111827);
   block(side*300,9.24,0,240,.08,12,0x0d1322);
   for(let i=0;i<5;i++){
    const x=side*(212.5+i*45);
    block(x,9.24,0,9,.08,350,0x0d1322);
    for(let j=-16;j<=16;j++)if(j!==0)block(x,9.3,j*10,.13,.025,3,0x586779);
   }
   for(let j=-4;j<=4;j++){
    const z=j*37+18.5;
    if(Math.abs(z)>175)continue;
    block(side*300,9.24,z,240,.08,7,0x0d1322);
    for(let i=0;i<5;i++){
     const x=side*(212.5+i*45);
     if(Math.abs(z)<15)continue;
     block(x+side*6,11.5,z+5,.22,4.6,.22,0x34455c);
     block(x+side*6,13.8,z+4,1.1,.18,2.2,CY);
    }
   }
   for(let i=0;i<24;i++)block(side*(185+i*10),9.31,0,3,.025,.15,0x586779);
   block(side*155,8.4,0,50,3.2,10.6,0x0d1322);
   block(side*185,roadY(185)-.1,0,10,.2,10.6,0x0d1322,-side*Math.atan(.072));
   for(const z of [-5.2,5.2]) block(side*160,10.2,z,60,.25,.25,CY);
   for(let i=0;i<5;i++)for(let j=-4;j<=4;j++){
    if(j===0)continue;
    const x=side*(190+i*45),z=j*37,w=18+rnd()*13,d=18+rnd()*12,h=18+rnd()*65;
    block(x,9.32,z,w+3,.24,d+3,0x28344a);
    block(x,9.2+h/2,z,w,h,d,[0x172238,0x202b40,0x25303a,0x192938][(i+Math.abs(j))%4]);obstacles.push([x,z,w/2+.6,d/2+.6]);
    for(const k of [-1,1]){
     block(x+k*(w/2+.06),11,z,.12,2.8,Math.min(d-2,8),0x34455c);
     block(x+k*(w/2+.12),12.6,z,.24,.25,8,i%2?CY:MG);
     block(x,11,z+k*(d/2+.06),Math.min(w-2,8),2.8,.12,0x34455c);
     block(x,12.6,z+k*(d/2+.12),8,.25,.24,i%2?CY:MG);
    }
    for(let y=13;y<9.2+h-3;y+=5){
     for(const k of [-1,1]){
      for(let q=-1;q<=1;q++){
       const c=rnd()<.23?0x34455c:(i+j+q)%3===0?0xffc783:i%2?CY:MG;
       block(x+k*(w/2+.03),y,z+q*d*.23,.08,1.5,d*.16,c);
       block(x+q*w*.23,y,z+k*(d/2+.03),w*.16,1.5,.08,c);
      }
     }
    }
    block(x,9.2+h+.6,z,w*.85,1.2,d*.85,0x28344a);
    if((i+j)%3===0){
     block(x,9.2+h+3,z,w*.48,4,d*.55,0x263449);
     block(x,9.2+h+7,z,.25,8,.25,0x34455c);
     block(x,9.2+h+11,z,.45,.45,.45,MG);
    }
    for(let y=17;y<9.2+h;y+=10)block(x,y,z,w+.35,.22,d+.35,0x34455c);
    block(x,10.8,z,w+.5,3.2,d+.5,0x263449);
    for(const k of [-1,1]){
     for(const q of [-1,1]){
      block(x+k*w*.46,9.2+h/2,z+q*d*.46,.7,h,.7,0x34455c);
     }
     block(x+k*(w/2+.3),12.55,z,.35,.18,d*.8,i%2?CY:MG);
     block(x,12.55,z+k*(d/2+.3),w*.8,.18,.35,i%2?CY:MG);
    }
    block(x,11,z+d/2+.29,3,2.7,.12,0x172238);
    if(i<2&&Math.abs(j)===1){
     const front=x+side*(i===0?1:-1)*(w/2+.31);
     for(const offset of [-4,0,4]){
      block(front,11,z+offset,.16,2.35,3.8,0x192938);
      block(front,10.97,z+offset,.35,1.82,3.3,0xc1905b);
      for(const mullion of [-1.1,0,1.1])block(front,11,z+offset+mullion,.47,2.06,.07,0x263449);
      block(front,10.02,z+offset,.62,.18,3.73,0x28344a);
     }
     block(front,12.2,z,.82,.21,12.4,0x34455c);
    }
   }
   for(const z of [-8,8]) block(side*45,-4,z,5,8,5,0x18233c);
  }
  // Bridge exit to first junction, both banks.
  for(const side of [-1,1]){
   for(const z of [-7.2,7.2]){
    block(side*201,9.38,z,42,.32,2.4,0x28344a);
    for(let x=184;x<=222;x+=9){
     block(side*x,11.5,z,.16,4,.16,0x34455c);
     block(side*x,13.45,z*.83,.65,.16,1.8,0xffd6a0);
     const lamp=new THREE.PointLight(0xffcf99,95,22,2);
     lamp.position.set(side*x,13.25,z*.83);scene.add(lamp);
    }
   }
   for(const edge of [-1,1]){
    const curb=side*212.5+edge*5.1;
    for(const bank of [-1,1]){
     block(curb,9.29,bank*21,1.35,.18,22,0x28344a);
     for(let z=11;z<32;z+=2)block(curb,9.386,bank*z,1.35,.015,.022,0x34455c);
     block(curb-edge*.74,9.296,bank*13,.48,.04,.94,0x34455c);
     for(let rib=-2;rib<=2;rib++)block(curb-edge*.74,9.318,bank*13+rib*.15,.43,.009,.028,0x192938);
    }
   }
   for(let j=-4;j<=4;j++)block(side*205,9.33,j*1.05,.55,.025,.65,0xa3b1bf);
   for(const z of [-12,12]){
    const lamp=new THREE.PointLight(z<0?CY:MG,140,26,2);
    lamp.position.set(side*193,12,z);scene.add(lamp);
   }
  }
  scene.add(new THREE.HemisphereLight(0x91b6ef,0x35203b,.75));
  const asphalt=canvas(128,128,g=>{
   g.fillStyle='#182033';g.fillRect(0,0,128,128);
   for(let i=0;i<2200;i++){
    const v=12+Math.floor(rnd()*19);
    g.fillStyle='rgb('+v+','+(v+5)+','+(v+12)+')';g.fillRect(rnd()*128,rnd()*128,1,1);
   }
  });
  asphalt.wrapS=asphalt.wrapT=THREE.RepeatWrapping;
  const streetRT=new THREE.WebGLRenderTarget(Math.ceil(W/2),Math.ceil(H/2)),streetCam=cam.clone(),streetMatrix=new THREE.Matrix4(),streetActive={value:0};
  const roadVertex=shader=>shader.vertexShader=shader.vertexShader
   .replace('#include <common>','#include <common>\\n varying vec3 vStreet;')
   .replace('#include <project_vertex>','#include <project_vertex>\\n vStreet=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
  const masonry=(color)=>{
   const material=new THREE.MeshStandardMaterial({color,roughness:.78,metalness:.05});
   material.onBeforeCompile=shader=>{
    roadVertex(shader);
    shader.fragmentShader=shader.fragmentShader
     .replace('#include <common>','#include <common>\\n varying vec3 vStreet;')
     .replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'vec3 n=abs(normalize(cross(dFdx(vStreet),dFdy(vStreet))));',
      'vec2 p=vec2(n.x>n.z?vStreet.z:vStreet.x,n.y>.8?vStreet.z:vStreet.y);',
      'vec2 cell=vec2(p.x*2.+.5*mod(floor(p.y*3.),2.),p.y*3.);',
      'vec2 f=fract(cell),aa=max(fwidth(cell),vec2(.002));',
      'vec2 joint=smoothstep(vec2(.035),vec2(.035)+aa,min(f,1.-f));',
      'float variation=fract(sin(dot(floor(cell),vec2(12.9898,78.233)))*43758.5453);',
      'float detail=1.-smoothstep(.03,.3,max(aa.x,aa.y));',
      'diffuseColor.rgb*=mix(1.,mix(.64,.93+variation*.14,joint.x*joint.y),detail);'
     ].join('\\n'));
   };
   return material;
  };
  const wet=new THREE.MeshBasicMaterial({map:asphalt,color:0xffffff});
  wet.onBeforeCompile=shader=>{
   shader.uniforms.streetActive=streetActive;shader.uniforms.streetMap={value:streetRT.texture};shader.uniforms.streetMatrix={value:streetMatrix};
   roadVertex(shader);
   shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>','#include <common>\\n varying vec3 vStreet; uniform float streetActive; uniform sampler2D streetMap; uniform mat4 streetMatrix;')
    .replace('#include <map_fragment>','diffuseColor*=texture2D(map,vStreet.xz*.72);')
    .replace('#include <color_fragment>','#include <color_fragment>\\n float lane=abs(vStreet.z); float streak=pow(.5+.5*sin(vStreet.x*.65+sin(vStreet.z*4.)),8.); float edge=exp(-abs(lane-4.8)*.65); float exitMask=1.-smoothstep(28.,65.,abs(abs(vStreet.x)-193.)); float pools=pow(.5+.5*cos((abs(vStreet.x)-184.)*6.283185/9.),5.)*exp(-abs(lane-6.)*.3)*exitMask; diffuseColor.rgb+=pools*vec3(.13,.08,.04); diffuseColor.rgb+=edge*streak*vec3(.045,.19,.24)+edge*(1.-streak)*vec3(.08,.012,.065); vec4 clip=streetMatrix*vec4(vStreet,1.); vec2 uv=clip.xy/clip.w*.5+.5; float fresnel=pow(1.-abs(normalize(cameraPosition-vStreet).y),3.); float mask=smoothstep(.48,.72,sin(vStreet.x*.21)*sin(vStreet.z*.37)*.5+.5)*(1.-smoothstep(.04,.15,abs(vStreet.y-9.28))); if(streetActive>.5 && clip.w>0. && all(greaterThan(uv,vec2(0.))) && all(lessThan(uv,vec2(1.)))) diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(streetMap,uv+vec2(sin(vStreet.z*19.),cos(vStreet.x*17.))*.001).rgb,exitMask*mask*(.16+.52*fresnel));');
  };
  const dummy=new THREE.Object3D();
  let roadMesh;
  const stone=[0x172238,0x202b40,0x25303a,0x192938,0x263449,0x28344a];
  for(const [color,items] of batches){
   const material=color===0x0d1322?wet:stone.includes(color)?masonry(color):
    [CY,MG,0xffc783,0xffd6a0].includes(color)?new THREE.MeshBasicMaterial({color}):
    new THREE.MeshStandardMaterial({color,roughness:.72,metalness:.15,emissive:color===0xc1905b?0xc1905b:0,emissiveIntensity:.38});
   const mesh=new THREE.InstancedMesh(BOX,material,items.length);
   items.forEach(([x,y,z,w,h,d,tilt],i)=>{
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.z=tilt;dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
   });
   mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);if(color===0x0d1322)roadMesh=mesh;
  }
  streetCam.layers.set(0);
  const streetClip=[new THREE.Plane(new THREE.Vector3(0,1,0),-9.28)],streetLook=new THREE.Vector3();
  reflectStreet=()=>{
   streetActive.value=0;
   if(Math.abs(cam.position.x)<125||Math.abs(cam.position.x)>270||cam.position.y<=9.28)return;
   streetCam.position.copy(cam.position);streetCam.position.y=18.56-cam.position.y;
   cam.getWorldDirection(streetLook);streetLook.y=-streetLook.y;
   streetCam.lookAt(streetLook.add(streetCam.position));streetCam.updateMatrixWorld();
   streetActive.value=1;
   streetMatrix.multiplyMatrices(streetCam.projectionMatrix,streetCam.matrixWorldInverse);
   const old=rdr.getRenderTarget(),planes=rdr.clippingPlanes;
   roadMesh.visible=false;rdr.clippingPlanes=streetClip;
   try{rdr.setRenderTarget(streetRT);rdr.render(scene,streetCam)}
   finally{rdr.setRenderTarget(old);rdr.clippingPlanes=planes;roadMesh.visible=true}
  };
  // Capture static radiance once, before moving actors are added.
  const probe=new THREE.WebGLCubeRenderTarget(128,{type:THREE.HalfFloatType});
  const cube=new THREE.CubeCamera(.5,500,probe);
  cube.position.set(205,13,0);
  for(const car of cars)car.visible=false;
  roadMesh.visible=false;cube.update(rdr,scene);roadMesh.visible=true;
  const pmrem=new THREE.PMREMGenerator(rdr),env=pmrem.fromCubemap(probe.texture);
  scene.environment=env.texture;pmrem.dispose();probe.dispose();
  const shadowTex=canvas(64,64,g=>{
   const gradient=g.createRadialGradient(32,32,0,32,32,32);
   gradient.addColorStop(0,'rgba(0,0,0,.65)');gradient.addColorStop(1,'rgba(0,0,0,0)');
   g.fillStyle=gradient;g.fillRect(0,0,64,64);
  });
  const shadows=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),80);
  shadows.frustumCulled=false;scene.add(shadows);
  const actors=new THREE.Object3D(),parts=[
   [0,.45,0,3.8,.7,1.65,0xa4aab1],[.06,.95,0,1.99,.63,1.38,0x26354d],
   [1.83,.52,0,.08,.17,1.28,0xffefd2],[-1.83,.53,0,.08,.15,1.28,0xff3959],
   ...[-1,1].flatMap(a=>[-1,1].map(b=>[a*1.18,.24,b*.82,.64,.48,.22,0x080b12]))
  ],N=32;
  const profile=points=>{
   const outline=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
   outline.closePath();
   return new THREE.ExtrudeGeometry(outline,{depth:.94,bevelThickness:.03,bevelSize:.018,bevelSegments:2}).translate(0,0,-.47);
  };
  const carGeo=[
   profile([[-.49,-.3],[-.49,.03],[-.41,.28],[-.18,.38],[.31,.34],[.46,.19],[.49,-.21],[.39,-.43],[-.39,-.43]]),
   profile([[-.5,-.45],[-.34,.08],[-.13,.45],[.21,.44],[.47,-.21],[.5,-.45]])
  ];
  const wheelGeo=new THREE.CylinderGeometry(.5,.5,1,16).rotateX(Math.PI/2);
  const fleets=parts.map((p,i)=>{
   const material=i===2||i===3?new THREE.MeshBasicMaterial({color:p[6]}):
    new THREE.MeshStandardMaterial({color:p[6],metalness:i===0?.65:.1,roughness:i<2?.28:.65});
   const m=new THREE.InstancedMesh(carGeo[i]??(i>=4?wheelGeo:BOX),material,N);
   if(p===parts[0])for(let i=0;i<N;i++)m.setColorAt(i,new THREE.Color([0x94a8bc,0x527d99,0x99627e,0x83948a][i%4]));
   m.frustumCulled=false;scene.add(m);return m;
  });
  const people=new THREE.InstancedMesh(BOX,new THREE.MeshBasicMaterial({color:0x71829a}),48);
  for(let i=0;i<48;i++)people.setColorAt(i,new THREE.Color([0xffffff,0x8fa6ca,0xd4a7a0,0x91b4a8][i%4]));
  const limbs=new THREE.InstancedMesh(BOX,new THREE.MeshBasicMaterial({color:0x263449}),192);
  const heads=new THREE.InstancedMesh(new THREE.SphereGeometry(.19,8,6),new THREE.MeshBasicMaterial({color:0xbba18e}),48);
  for(const m of [people,heads,limbs]){m.frustumCulled=false;scene.add(m)}
  const put=(m,i,x,y,z,w,h,d,a=0,tilt=0)=>{
   actors.position.set(x,y,z);actors.scale.set(w,h,d);actors.rotation.set(tilt,a,0);actors.updateMatrix();m.setMatrixAt(i,actors.matrix);
  };
  let elapsed=0,prev=performance.now();
  updateTraffic=()=>{
   const now=performance.now();elapsed+=Math.min(.1,(now-prev)/1000);prev=now;
   for(let i=0;i<N;i++){
    const sign=i%2?1:-1,x=((Math.floor(i/2)*50+elapsed*9)%800-400)*sign,z=sign*2.5;
    const road=roadY(x);
    put(shadows,i,x,road+.025,z,4.8,1,2.5);
    parts.forEach(([a,b,c,w,h,d],j)=>put(fleets[j],i,x+a*sign,road+b,z+c*sign,w,h,d,sign<0?Math.PI:0));
   }
   for(let i=0;i<48;i++){
    const side=i%2?1:-1,lane=Math.floor(i/2)%5,x=side*(212.5+lane*45+5.2),z=(i*29+elapsed*(1+i%3*.2))%320-160;
    put(shadows,N+i,x,9.33,z,.85,1,.85);
    const stride=Math.sin(elapsed*7+i)*.48;
    put(people,i,x,10.38,z,.38,.62,.25);
    put(heads,i,x,10.86,z,1,1,1);
    for(let k=0;k<2;k++){
     const sign=k?1:-1,a=sign*stride;
     put(limbs,i*4+k,x+sign*.11,9.68,z+Math.sin(a)*.24,.15,.85,.16,0,a);
     put(limbs,i*4+2+k,x+sign*.27,10.3,z-Math.sin(a)*.16,.12,.58,.13,0,-a);
    }
   }
   for(const m of [...fleets,people,heads,limbs,shadows])m.instanceMatrix.needsUpdate=true;
  };
  // Close the sky above the original cylindrical backdrop.
  const dome=new THREE.Mesh(new THREE.SphereGeometry(950,32,16),new THREE.MeshBasicMaterial({color:BG,side:THREE.BackSide,fog:false}));
  scene.add(dome);
  const haloTex=canvas(64,64,g=>{
   const a=g.createRadialGradient(32,32,0,32,32,32);
   a.addColorStop(0,'rgba(255,255,255,.85)');a.addColorStop(.18,'rgba(255,255,255,.24)');a.addColorStop(1,'rgba(255,255,255,0)');
   g.fillStyle=a;g.fillRect(0,0,64,64);
  });
  const halos=new THREE.SpriteMaterial({map:haloTex,color:0xffcf99,opacity:.75,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});
  for(const side of [-1,1])for(const z of [-7.2,7.2])for(let x=184;x<=222;x+=9){
   const glow=new THREE.Sprite(halos);glow.position.set(side*x,13.45,z*.83);glow.scale.set(2.5,2.5,1);scene.add(glow);
  }
  scene.fog.density=.0026;
 }
 const controls=interactive?new OrbitControls(cam,rdr.domElement):null;
 let walk=false,last=0,yaw=0,pitch=0,spawned=false,phase=0;
 const saved=new THREE.Vector3();
 const keys=new Set(),dir=new THREE.Vector3();
 if(interactive){
  const el=rdr.domElement;
  el.addEventListener('dblclick',()=>{if(!walk)el.requestPointerLock()?.catch(error=>console.warn(error))});
  addEventListener('keydown',e=>{
   if(walk&&e.code==='Escape'){document.exitPointerLock();return}
   keys.add(e.code);
   if(walk&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('blur',()=>keys.clear());
  document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===el){walk=true;controls.enabled=false;if(!spawned){saved.set(0,11.7,0);yaw=-Math.PI/2;pitch=0;spawned=true}cam.position.copy(saved);last=performance.now()}else{if(walk)saved.copy(cam.position);walk=false;keys.clear();controls.enabled=true;cam.getWorldDirection(dir);controls.target.copy(cam.position).addScaledVector(dir,20);controls.update()}});
  document.addEventListener('mousemove',e=>{if(document.pointerLockElement===el){yaw-=e.movementX*.002;pitch=Math.max(-1.45,Math.min(1.45,pitch-e.movementY*.002))}});
 }
 function move(){
  const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;
  cam.rotation.set(pitch,yaw,0,'YXZ');
  const f=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),r=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
  const speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')?10:4.5)*dt/(Math.hypot(f,r)||1);
  const x=cam.position.x+speed*(r*Math.cos(yaw)-f*Math.sin(yaw)),z=cam.position.z-speed*(r*Math.sin(yaw)+f*Math.cos(yaw));
  const valid=(x,z)=>Math.abs(x)<=420&&(Math.abs(z)<=4.5||Math.abs(x)>=190&&Math.abs(z)<=175)&&!obstacles.some(([a,b,w,d])=>Math.abs(x-a)<w&&Math.abs(z-b)<d);
  if(valid(x,cam.position.z))cam.position.x=x;
  if(valid(cam.position.x,z))cam.position.z=z;
  phase+=dt*Math.hypot(f,r)* (keys.has('ShiftLeft')||keys.has('ShiftRight')?13:8);
  const eye=roadY(cam.position.x)+1.7+((f||r)? .035*Math.sin(phase):0);
  cam.position.y+=(eye-cam.position.y)*(1-Math.exp(-dt*12));
 }
 if(controls){
  cam.position.set(-75,35,160);controls.target.set(0,26,0);
  controls.minDistance=5;controls.maxDistance=650;
  controls.maxPolarAngle=Math.PI/2-.015;controls.enableDamping=true;controls.update();
 }
 const NR=1400`);
replace('cam.position.copy(p);cam.lookAt(l);mir.position.set(p.x,-p.y,p.z);mir.lookAt(l.x,-l.y,l.z)',`if(controls){updateTraffic();if(walk)move();else controls.update();p.copy(cam.position);cam.getWorldDirection(l).add(p)}
  else{cam.position.copy(p);cam.lookAt(l)}
  mir.position.set(p.x,-p.y,p.z);mir.lookAt(l.x,-l.y,l.z)`);
replace('fade.material.opacity=max(1-t/.5,(t-11.4)/.6,0)','fade.material.opacity=interactive?0:max(1-t/.5,(t-11.4)/.6,0);if(interactive)caps.forEach(c=>c.material.opacity=0)');
code+=`\nif(new URLSearchParams(location.search).has('play')){\n const film=await window.initFilm(innerWidth,innerHeight,true),start=performance.now();\n function frame(now){film.draw((now-start)/1000%12);requestAnimationFrame(frame)}\n requestAnimationFrame(frame);\n}\n`;
replace('rdr.setRenderTarget(rt);rdr.render(scene,mir);','rdr.setRenderTarget(rt);rdr.render(scene,mir);if(interactive)reflectStreet();');
replace(' const BOX=new THREE.BoxGeometry()',` let present=()=>rdr.render(scene,cam);
 if(interactive){
  const hdr=new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType});
  const bw=Math.ceil(W/4),bh=Math.ceil(H/4),target=()=>new THREE.WebGLRenderTarget(bw,bh,{type:THREE.HalfFloatType,depthBuffer:false});
  const bloom=target(),scratch=target(),post=new THREE.Scene(),screen=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const vertexShader='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const pass=(fragmentShader,uniforms)=>new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false});
  const extract=pass('uniform sampler2D image;uniform vec2 pixel;varying vec2 v;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec3 q=texture2D(image,v+vec2(float(x),float(y))*pixel).rgb;c+=q*smoothstep(.55,1.2,max(q.r,max(q.g,q.b)));}gl_FragColor=vec4(c/9.,1.);}',{image:{value:hdr.texture},pixel:{value:new THREE.Vector2(1/W,1/H)}});
  const blur=pass('uniform sampler2D image;uniform vec2 stepUV;varying vec2 v;void main(){vec3 c=texture2D(image,v).rgb*.227027;for(int i=1;i<=2;i++){float d=i==1?1.384615:3.230769,w=i==1?.316216:.070270;c+=(texture2D(image,v+stepUV*d).rgb+texture2D(image,v-stepUV*d).rgb)*w;}gl_FragColor=vec4(c,1.);}',{image:{value:bloom.texture},stepUV:{value:new THREE.Vector2()}});
  const mat=pass('uniform sampler2D image,glowMap;varying vec2 v;void main(){vec3 c=texture2D(image,v).rgb+texture2D(glowMap,v).rgb*.35;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.);}',{image:{value:hdr.texture},glowMap:{value:bloom.texture}});
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat);quad.frustumCulled=false;post.add(quad);
  const drawPass=(material,output)=>{quad.material=material;rdr.setRenderTarget(output);rdr.render(post,screen)};
  present=()=>{
   rdr.setRenderTarget(hdr);rdr.render(scene,cam);drawPass(extract,bloom);
   blur.uniforms.image.value=bloom.texture;blur.uniforms.stepUV.value.set(1/bw,0);drawPass(blur,scratch);
   blur.uniforms.image.value=scratch.texture;blur.uniforms.stepUV.value.set(0,1/bh);drawPass(blur,bloom);
   drawPass(mat,null);
  };
 }
 const BOX=new THREE.BoxGeometry()`);
replace('rdr.setRenderTarget(null);rdr.render(scene,cam)','rdr.setRenderTarget(null);present()');
process.stdout.write(code);
