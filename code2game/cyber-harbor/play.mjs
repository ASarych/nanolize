// First-person play: walking, touch, sound and quality settings around the shared harbor scene.
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {city,groundY} from './city.mjs';
import {life} from './life.mjs';
import {figures} from './crowd.mjs';
import {surfaces} from './surface.mjs';
import {surroundings,view} from './view.mjs';

const clamp=THREE.MathUtils.clamp, START={x:196,z:7.4,yaw:-Math.PI/2+.12,pitch:.02};

function sound(){
 const ctx=new AudioContext(), master=ctx.createGain(), seconds=4, noise=ctx.createBuffer(1,ctx.sampleRate*seconds,ctx.sampleRate), data=noise.getChannelData(0);
 let seed=39;
 for(let i=0;i<data.length;i++)data[i]=(seed=seed*16807%2147483647)/1073741823.5-1;
 master.gain.value=.5;master.connect(ctx.destination);
 const band=(type,frequency,q,gain)=>{
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),level=ctx.createGain(),pan=ctx.createStereoPanner();
  source.buffer=noise;source.loop=true;Object.assign(filter,{type});filter.frequency.value=frequency;filter.Q.value=q;level.gain.value=gain;
  source.connect(filter).connect(level).connect(pan).connect(master);source.start(0,Math.random()*seconds);
  return {level,pan,filter};
 };
 const rain=[band('highpass',5200,.3,.05),band('bandpass',1500,.5,.05)], traffic=band('lowpass',170,.7,.35), air=band('bandpass',420,.8,.04);
 const hum=ctx.createGain();hum.gain.value=0;hum.connect(master);
 for(const [f,g] of [[100,.5],[200,.28],[300,.14],[1200,.02]]){const o=ctx.createOscillator(),level=ctx.createGain();o.frequency.value=f;level.gain.value=g;o.connect(level).connect(hum);o.start()}
 let chord=0,next=ctx.currentTime+1;
 const CHORDS=[[45,52,59,60,64],[41,48,55,57,64],[48,55,59,62,67],[43,50,57,59,66]];
 return {
  ctx,master,
  update({wet,x,near}){
   const t=ctx.currentTime,set=(param,v)=>param.setTargetAtTime(v,t,.4);
   set(rain[0].level.gain,.05*wet);set(rain[1].level.gain,.05*wet);set(hum.gain,.02*near);set(traffic.level.gain,Math.abs(x)>185?.32:.2);
   if(t<next-1)return;
   for(const midi of CHORDS[chord++%4]){ // Slow, quiet pad scheduled a second ahead.
    const o=ctx.createOscillator(),f=ctx.createBiquadFilter(),level=ctx.createGain();
    o.type='sawtooth';o.frequency.value=440*2**((midi-69)/12);o.detune.value=(midi%3-1)*7;f.type='lowpass';f.frequency.value=520;
    level.gain.setValueAtTime(0,next);level.gain.linearRampToValueAtTime(.016,next+3);level.gain.linearRampToValueAtTime(0,next+9.5);
    o.connect(f).connect(level).connect(master);o.start(next);o.stop(next+9.6);
   }
   next+=8;
  },
  step(wet,run){
   const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),t=ctx.currentTime;
   s.buffer=noise;f.type='bandpass';f.Q.value=.9;f.frequency.setValueAtTime(wet>.5?1500:620,t);f.frequency.exponentialRampToValueAtTime(260,t+.13);
   g.gain.setValueAtTime(run?.34:.2,t);g.gain.exponentialRampToValueAtTime(.001,t+(wet>.5?.2:.11));
   s.connect(f).connect(g).connect(master);s.start(t,Math.random()*3,.25);
  },
 };
}

export async function play({scene,cam,rdr,W,H}){
 // The film is authored with colour management off; the district is lit in linear light, so convert the film's colours once.
 const managed=THREE.ColorManagement.enabled;
 if(!managed){
  THREE.ColorManagement.enabled=true;
  for(const color of [scene.background,scene.fog.color])color.convertSRGBToLinear();
  scene.traverse(({material:m})=>{if(m?.color){m.color.convertSRGBToLinear();if(m.map){m.map.colorSpace=THREE.SRGBColorSpace;m.map.needsUpdate=true}if(m.isPointsMaterial)m.size*=.35}}); // Film-sized halos would fill the view at walking distance.
 }
 rdr.shadowMap.enabled=true;rdr.shadowMap.type=THREE.PCFSoftShadowMap;
 const [skins,shapes]=await Promise.all([surfaces(),figures()]), world=city({scene,skins,figures:shapes}), actors=life({scene,cam,world}), optics=view({scene,cam,rdr,world});
 const setTime=await surroundings({scene,cam,rdr,world},[235,15,0]);
 // The film's painted night skyline and lamp halos give way to the real sky at dusk.
 const painted=[];scene.traverse(o=>{if(o.isPoints||o.geometry?.parameters?.radiusTop===900){o.material.transparent=true;o.material.depthWrite=false;if(!o.isPoints)o.renderOrder=-.5;painted.push([o,o.material.opacity])}});
 const el=rdr.domElement, orbit=new OrbitControls(cam,el), keys=new Set(), stick={x:0,y:0}, at=new THREE.Vector3(), dir=new THREE.Vector3();
 const state={walk:false,free:false,wet:1,dusk:false,sunlight:0,time:0,moved:0,audio:null,muted:false};
 let yaw,pitch,eye,phase,last=performance.now();
 const restart=()=>{at.set(START.x,groundY(START.x,START.z),START.z);({yaw,pitch}=START);eye=1.66;phase=0;if(state.walk)place()};
 const place=()=>{cam.position.set(at.x,at.y+eye+.025*Math.sin(phase*2),at.z);cam.rotation.set(pitch,yaw,0,'YXZ')};
 restart();
 cam.near=.08;cam.far=Math.max(cam.far,1200);cam.updateProjectionMatrix();
 cam.position.set(-75,35,160);orbit.target.set(0,26,0);Object.assign(orbit,{minDistance:5,maxDistance:650,maxPolarAngle:Math.PI/2-.015,enableDamping:true});orbit.update();

 const wake=()=>{state.audio??=sound();if(state.audio.ctx.state==='suspended')state.audio.ctx.resume()};
 const enter=()=>{state.walk=true;orbit.enabled=false;cam.fov=62;cam.updateProjectionMatrix();place();wake()};
 const leave=()=>{state.walk=false;keys.clear();cam.getWorldDirection(dir);orbit.target.copy(cam.position).addScaledVector(dir,20);orbit.enabled=true;orbit.update()};
 const turn=(dx,dy)=>{yaw-=dx;pitch=clamp(pitch-dy,-1.45,1.45)};
 const act={
  KeyR:restart,
  KeyT(){state.wet=state.wet>.5?0:1},
  KeyL(){state.free=!state.free;if(state.free)document.exitPointerLock?.();else if(state.walk)leave()},
  KeyN(){state.dusk=!state.dusk},
  KeyM(){state.muted=!state.muted;if(state.audio)state.audio.master.gain.setTargetAtTime(state.muted?0:.5,state.audio.ctx.currentTime,.05)},
 };
 el.addEventListener('click',()=>{if(state.free){if(!state.walk)enter()}else if(!state.walk||document.pointerLockElement!==el)el.requestPointerLock?.()?.catch(error=>console.warn(error))});
 document.addEventListener('pointerlockchange',()=>document.pointerLockElement===el?enter():state.free||leave());
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===el)turn(e.movementX*.002,e.movementY*.002)});
 el.addEventListener('pointermove',e=>{if(state.free&&state.walk&&e.pointerType==='mouse'&&e.buttons)turn(e.movementX*-.004,e.movementY*-.004)}); // Free cursor: drag the view.
 addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.code==='Escape'&&state.free&&state.walk)leave();
  if(!e.repeat)act[e.code]?.();
  keys.add(e.code);
  if(state.walk&&/^(Key[WASD]|Arrow|Space)/.test(e.code))e.preventDefault();
 });
 addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
 // Touch: left half is a floating stick, right half looks around.
 const touches=new Map();
 el.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;if(!state.walk)enter();touches.set(e.pointerId,{x:e.clientX,y:e.clientY,left:e.clientX<innerWidth/2})});
 el.addEventListener('pointermove',e=>{
  const t=touches.get(e.pointerId);if(!t)return;
  const dx=e.clientX-t.x,dy=e.clientY-t.y;
  if(t.left){const k=Math.max(60,Math.hypot(dx,dy));stick.x=dx/k;stick.y=-dy/k}
  else{turn(dx*.005,dy*.005);t.x=e.clientX;t.y=e.clientY}
 });
 for(const type of ['pointerup','pointercancel'])el.addEventListener(type,e=>{if(touches.get(e.pointerId)?.left)stick.x=stick.y=0;touches.delete(e.pointerId)});
 el.style.touchAction='none';

 const down=(...codes)=>Number(codes.some(c=>keys.has(c)));
 function walk(dt){
  const f=down('KeyW','ArrowUp')-down('KeyS','ArrowDown')+stick.y,r=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+stick.x,length=Math.hypot(f,r);
  const crouch=down('KeyC'),run=!crouch&&down('ShiftLeft','ShiftRight'),speed=(crouch?1.4:run?6.4:2.9)*dt*Math.min(1,length)/(length||1);
  const x=at.x+speed*(r*Math.cos(yaw)-f*Math.sin(yaw)),z=at.z-speed*(r*Math.sin(yaw)+f*Math.cos(yaw));
  if(world.free(x,at.z))at.x=x;
  if(world.free(at.x,z))at.z=z;
  at.y+=(groundY(at.x,at.z)-at.y)*(1-Math.exp(-dt*14));eye+=((crouch?.95:1.66)-eye)*(1-Math.exp(-dt*9));
  if(length>.1){const before=Math.floor(phase/Math.PI);phase+=dt*(crouch?4:run?10.5:6.6);if(Math.floor(phase/Math.PI)>before)state.audio?.step(world.U.uWet.value,run)}
  place();
 }
 function update(){
  const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;state.time+=dt;
  const wet=world.U.uWet;wet.value+=(state.wet-wet.value)*(1-Math.exp(-dt*1.1));
  if(state.walk)walk(dt);else orbit.update();
  if(state.sunlight!==Number(state.dusk)){state.sunlight=clamp(state.sunlight+(state.dusk?dt:-dt)/2.5,0,1);const k=THREE.MathUtils.smoothstep(state.sunlight,0,1);setTime(k);for(const [o,opacity] of painted){o.material.opacity=opacity*(1-(o.isPoints?.75:1)*k);o.visible=o.material.opacity>.01}}
  cam.updateMatrixWorld();actors.update(state.time,dt);world.update(state.time,cam.position,cam);
  state.audio?.update({wet:wet.value*world.U.uFall.value,x:cam.position.x,near:Math.max(0,1-Math.abs(Math.abs(cam.position.z)-9)/6)*Number(Math.abs(cam.position.x)>186)});
 }
 const resize=(w,h,ratio=1)=>{
  rdr.setPixelRatio(1);rdr.setSize(Math.round(w*ratio),Math.round(h*ratio),false);optics.resize(Math.round(w*ratio),Math.round(h*ratio));
  api.onResize?.(Math.round(w*ratio),Math.round(h*ratio));
  cam.aspect=w/h;cam.updateProjectionMatrix();
 };
 optics.resize(W,H);
 { // Draw everything once from the pavement so that no shader is left to compile during the walk.
  const {position,quaternion}=cam.clone();
  place();cam.updateMatrixWorld();actors.update(0,0);world.update(0,cam.position,cam);
  const culled=[];scene.traverse(o=>{if(o.isMesh){culled.push([o,o.frustumCulled,o.visible]);o.frustumCulled=false;if(world.chunks.includes(o))o.visible=true}});
  optics.reflect();optics.present();
  for(const [o,frustumCulled,visible] of culled)Object.assign(o,{frustumCulled,visible});
  cam.position.copy(position);cam.quaternion.copy(quaternion);cam.updateMatrixWorld();
 }
 THREE.ColorManagement.enabled=managed;
 const api={heading:()=>yaw,canvas:el,state,at,act,update,resize,enter,world,reflect:optics.reflect,present:optics.present,look(x,z,a,p=0){at.set(x,groundY(x,z),z);yaw=a;pitch=p;place()}};
 return api;
}
