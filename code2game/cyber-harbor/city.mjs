// Procedural harbor district on both banks. The two banks share one mirrored layout in |x|, so one light volume serves both.
import * as THREE from 'three';
import {SURFACE} from './surface.mjs';
import {PROPS,WINDOWS} from './props.mjs';

export const STREET=9.28, WALK=9.42, DETAIL=5;
const VOL={min:[180,8.5,-100],size:[230,27,200],n:[154,18,134]}, FRONT=9, AVENUE=5.3;
const PARCELS=[[187,208],[217,253],[262,298],[307,343],[352,388]], ROWS=[[AVENUE,33.5],[39.5,63.5],[69.5,93.5]], CROSS=[212.5,257.5,302.5,347.5,392.5];
export const roadY=x=>10-(10-STREET)*Math.max(0,Math.min(1,(Math.abs(x)-180)/10));
const onWalk=(x,z)=>PARCELS.some(([a,b])=>x>a&&x<b)&&ROWS.some(([a,b])=>z>a&&z<b);
export const groundY=(x,z)=>Math.abs(x)<190?roadY(x):onWalk(Math.abs(x),Math.abs(z))?WALK:STREET;
const lehmer=s=>()=>(s=s*16807%2147483647)/2147483647;

const NOISE=`
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return .5*noise(p)+.3*noise(p*2.13+7.)+.2*noise(p*4.41+3.);}`;
export const NEON=`
uniform sampler3D uVol;
vec3 neon(vec3 p){vec3 q=(vec3(abs(p.x),p.yz)-vec3(${VOL.min}))/vec3(${VOL.size});
 return any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))?vec3(0.):texture(uVol,q).rgb;}`;

export function city({scene,skins}){
 const U={...skins,uVol:{value:null},uTime:{value:0},uWet:{value:1},uRef:{value:null},uRefM:{value:new THREE.Matrix4()},uRefOn:{value:0}};
 const rnd=lehmer(91), pick=a=>a[Math.floor(rnd()*a.length)], range=(a,b)=>a+rnd()*(b-a);
 const lights=[], obstacles=[], lamps=[], root=new THREE.Group();
 scene.add(root);

 // Every opaque material samples the baked neon volume for coloured diffuse and glossy light.
 const lit=(options,{vertex='',begin='',header='',color='',normal='',rough='',emissive='',end='',wear=null,crisp=false}={})=>{
  const material=new THREE.MeshStandardMaterial(options);
  material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,U);
   const inject=(stage,rows)=>{for(const [chunk,text,before] of rows){
    const tag=`#include <${chunk}>`;
    if(!shader[stage].includes(tag))throw Error('Missing shader chunk '+chunk);
    shader[stage]=shader[stage].replace(tag,before?text+'\n'+tag:tag+'\n'+text);
   }};
   inject('vertexShader',[['common','varying vec3 vP;'+vertex],['begin_vertex',begin],['project_vertex',`
    vec4 worldP=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     worldP=instanceMatrix*worldP;
    #endif
    vP=(modelMatrix*worldP).xyz;`]]);
   inject('fragmentShader',[['common','varying vec3 vP;uniform float uTime,uWet;'+NOISE+NEON+SURFACE+`
   // Bends the normal by a height field in metres, using screen-space derivatives.
   vec3 relief(vec3 n,vec3 view,float h){vec3 dx=dFdx(view),dy=dFdy(view),a=cross(dy,n),b=cross(n,dx);float det=dot(dx,a);
    return normalize(abs(det)*n-sign(det)*(dFdx(h)*a+dFdy(h)*b));}`+header],
    ['color_fragment',(wear?`Skin sk=skin(vP,inverseTransformDirection(normalize(vNormal),viewMatrix),${wear[0]},${wear[1]});diffuseColor.rgb*=mix(vec3(dot(sk.tone,vec3(.33))),sk.tone,.45);
     Skin fine=skin(vP+3.7,inverseTransformDirection(normalize(vNormal),viewMatrix),${wear[0]},${wear[1]}*3.1);diffuseColor.rgb*=.35+.65*dot(fine.tone,vec3(.33));sk.bend+=fine.bend*.7;sk.rough=mix(sk.rough,fine.rough,.4);`:'')+color],
    ['roughnessmap_fragment',(wear?'roughnessFactor*=.55+.9*sk.rough;':'')+rough],['normal_fragment_maps',(wear?`normal=normalize(normal+(viewMatrix*vec4(sk.bend*${wear[2]},0.)).xyz);`:'')+normal+(crisp?'':'\n{vec3 bx=dFdx(normal),by=dFdy(normal);roughnessFactor=sqrt(min(1.,roughnessFactor*roughnessFactor+min(.3,.6*(dot(bx,bx)+dot(by,by)))));}')],['emissivemap_fragment',emissive],['lights_fragment_begin',`
    vec3 worldN=inverseTransformDirection(normal,viewMatrix);
    // Faces turned towards a glowing sign catch more of it than faces turned away.
    vec3 facing=neon(vP+worldN*1.3),behind=neon(vP-worldN*.9);float share=dot(facing,vec3(1.))/(dot(facing+behind,vec3(1.))+1e-4);
    irradiance+=facing*PI*mix(.4,1.5,smoothstep(.3,.8,share));
    radiance+=neon(vP+reflect(normalize(vP-cameraPosition),worldN)*2.6)*(1.-.6*material.roughness);`],['opaque_fragment',end,true]]);
  };
  material.customProgramCacheKey=()=>[wear,crisp,vertex,begin,color,normal,rough,emissive,end].join();
  return material;
 };

 const BOX=new THREE.BoxGeometry(), CYL=new THREE.CylinderGeometry(.5,.5,1,10);
 // Soot, rain runs and splashed dirt near the pavement.
 const grime=`float g=fbm(vP.xz*.9+vP.y*.7),run=fbm(vec2((vP.x+vP.z)*4.5,vP.y*.3)),foot=1.-smoothstep(0.,.7,vP.y-${WALK.toFixed(3)}+.3*g);
  diffuseColor.rgb*=(.6+.7*g)*(1.-.5*smoothstep(.5,.72,run))*(1.-.45*foot);`;
 const blade3d=new THREE.PlaneGeometry(1,1,2,4);
 {const p=blade3d.attributes.position;for(let i=0;i<p.count;i++){const v=p.getY(i)+.5,u=p.getX(i);p.setXYZ(i,u*Math.sin(Math.PI*(.12+.88*v))*.9,v*(1-.18*v),v*v*.75+Math.abs(u)*.25)}blade3d.computeVertexNormals()}
 const KINDS={
  stone:[BOX,lit({roughness:.8},{color:grime,rough:'roughnessFactor=mix(roughnessFactor,.38,uWet*g);',wear:['0.','.7','1.6']})],
  metal:[BOX,lit({roughness:.6,metalness:.55},{color:grime,wear:['1.','.8','1.5']})],
  tube:[CYL,lit({roughness:.6,metalness:.45},{color:grime,wear:['1.','1.1','1.5']})],
  ribbed:[BOX,lit({roughness:.55,metalness:.4},{color:grime+'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.055,.025),smoothstep(.56,.72,fbm(vP.xy*vec2(1.4,.5)+vP.z*1.3))*.8);',wear:['2.','.42','1.1']})],
  leaf:[blade3d,lit({roughness:.5,side:THREE.DoubleSide})],
  glow:[BOX,new THREE.MeshBasicMaterial()],
  bulb:[CYL,new THREE.MeshBasicMaterial()],
 };
 const modelled=lit({roughness:.6,metalness:.12,vertexColors:true},{color:grime,wear:['1.','.9','1.6']});
 for(const [name,geometry] of Object.entries(PROPS))KINDS[name]=[geometry,modelled];
 WINDOWS.forEach(({geometry},i)=>KINDS['window'+i]=[geometry,modelled]);
 const bins=new Map(), M=new THREE.Matrix4(), Q=new THREE.Quaternion(), E=new THREE.Euler(), A=new THREE.Vector3(), B=new THREE.Vector3(), UP=new THREE.Vector3(0,1,0);
 let side=1;
 const add=(kind,color,detail=true)=>{
  const chunk=side*(1+Math.floor((Math.abs(M.elements[12])-120)/45))+'|'+Math.floor((M.elements[14]+100)/67), key=[kind,chunk,detail].join('|');
  if(!bins.has(key))bins.set(key,{kind,detail,items:[]});
  bins.get(key).items.push([M.clone(),new THREE.Color(...(Array.isArray(color)?color:[color]))]);
 };
 const block=(kind,x,y,z,w,h,d,color,{ry=0,rz=0,pitch=0,detail=true}={})=>{
  M.compose(A.set(x*side,y,z),Q.setFromEuler(E.set(pitch,ry*side,rz*side)),B.set(w,h,d));add(kind,color,detail);
 };
 const seg=(a,b,r,color)=>{
  A.set(a[0]*side,a[1],a[2]);B.set(b[0]*side,b[1],b[2]);
  const length=A.distanceTo(B);
  M.compose(A.clone().add(B).multiplyScalar(.5),Q.setFromUnitVectors(UP,B.clone().sub(A).normalize()),new THREE.Vector3(r,length,r));add('tube',color);
 };
 // Leaf fans: thin curved blades around a stem, shared by planters and street trees.
 const foliage=(x,y,z,r)=>{for(let k=0;k<70;k++){
  const a=k*2.4,v=2*rnd()-1,q=r*Math.cbrt(rnd()),u=Math.sqrt(1-v*v),l=.12+.09*rnd();
  M.compose(A.set((x+Math.cos(a)*u*q)*side,y+v*q*.75,z+Math.sin(a)*u*q),Q.setFromEuler(E.set(rnd()*6.3,rnd()*6.3,rnd()*6.3)),B.set(l*.6,l,l*.6));add('leaf',pick([0x1d3f24,0x2a4d28,0x17331f,0x3d5a2a]));
 }};
 const plant=(x,y,z,r)=>{for(let k=0;k<22;k++){
  const a=k*2.4,tilt=.25+.95*rnd(),l=r*(.7+.6*rnd());
  M.compose(A.set((x+Math.cos(a)*r*.25)*side,y,z+Math.sin(a)*r*.2),Q.setFromEuler(E.set(tilt*Math.sin(a),a,-tilt*Math.cos(a)*side,'XZY')),B.set(l*.3,l,l*.3));E.order='XYZ';add('leaf',pick([0x2c6a38,0x3f7d3a,0x1f5233,0x5a8a3a]));
 }};
 const wire=(a,b,sag,r=.025)=>{
  const at=t=>a.map((v,i)=>v+(b[i]-v)*t-(i===1?sag*4*t*(1-t):0));
  for(let i=0;i<8;i++)seg(at(i/8),at((i+1)/8),r,0x0b0d12);
 };
 const light=(x,y,z,color,power,radius=11)=>{if(side===1)lights.push([x,y,z,...color.map(c=>c*power*1.7),radius])};

 // Sign atlas: 8 blade signs, 16 fascias, 3 vending fronts, 5 posters.
 const HUES=[[1,.16,.42],[.1,.85,1],[1,.62,.18],[.35,1,.62],[.68,.36,1],[1,.3,.16],[.95,.9,.72],[.25,.5,1]];
 const css=(c,k=1)=>`rgb(${c.map(v=>Math.round(Math.min(1,v*k)*255))})`;
 const BLADES=['電脳酒場','ラーメン','カラオケ','夜間歯科','ホテル港','麻雀荘','喫茶ネオン','質・時計'];
 const FASCIAS=['港湾ラーメン','NIGHT MARKET','居酒屋 潮風','薬 24H','古書と珈琲','電子部品','寿司 はまかぜ','HARBOR NOODLE','コインランドリー','串カツ 灯','BAR 波止場','スナック 霧','CYBER HARBOR','弁当 おかもち','修理 MODS','花屋 夜咲'];
 const POSTERS=['港','雨','光','夜','波'], FONT='"Yu Gothic","Hiragino Sans","Noto Sans CJK JP","Noto Sans JP",sans-serif';
 const sheet=document.createElement('canvas');sheet.width=sheet.height=2048;
 const g=sheet.getContext('2d'), cells={blade:[],fascia:[],vending:[],poster:[]};
 g.textAlign='center';g.textBaseline='middle';
 const cell=(kind,x,y,w,h,hue,paint)=>{
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x,y);paint(w,h);g.restore();
  cells[kind].push({uv:[x/2048,1-(y+h)/2048,w/2048,h/2048],hue});
 };
 const neonText=(text,x,y,px,hue,max)=>{
  g.font=`900 ${px}px ${FONT}`;g.shadowColor=css(hue);g.shadowBlur=26;g.fillStyle=css(hue);
  for(let i=0;i<2;i++)g.fillText(text,x,y,max);
  g.shadowBlur=0;g.fillStyle=css(hue.map(v=>.55+.45*v));g.font=`700 ${px*.985}px ${FONT}`;g.fillText(text,x,y,max);
 };
 BLADES.forEach((text,i)=>cell('blade',i*256,0,256,1024,HUES[i],(w,h)=>{
  const box=i%3===1, hue=HUES[i];
  g.fillStyle=box?css(hue,.92):'#070910';g.fillRect(0,0,w,h);
  g.strokeStyle=box?'#fff6e0':css(hue);g.lineWidth=9;g.strokeRect(17,17,w-34,h-34);
  const step=(h-90)/text.length;
  [...text].forEach((c,k)=>{const y=45+step*(k+.5),px=Math.min(178,step*.9);
   if(box){g.font=`900 ${px}px ${FONT}`;g.fillStyle='#120a10';g.fillText(c==='ー'?'｜':c,w/2,y)}
   else neonText(c==='ー'?'｜':c,w/2,y,px,hue)});
 }));
 FASCIAS.forEach((text,i)=>{const hue=HUES[(i*3+1)%8];cell('fascia',i%4*512,1024+Math.floor(i/4)*128,512,128,hue,(w,h)=>{
  const box=i%2===0;
  g.fillStyle=box?css(hue,.85):'#090c14';g.fillRect(0,0,w,h);
  if(box){g.fillStyle='#fff8e8';g.fillRect(0,h-13,w,6);g.font=`900 74px ${FONT}`;g.fillStyle=hue[0]+hue[1]>1.4?'#1a1010':'#fff';g.fillText(text,w/2,h/2-2,w-50)}
  else neonText(text,w/2,h/2,76,hue,w-60);
 })});
 for(let i=0;i<3;i++)cell('vending',i*256,1536,256,512,[.75,.9,1],(w,h)=>{
  g.fillStyle=['#e9eef2','#b3172b','#174a9c'][i];g.fillRect(0,0,w,h);g.fillStyle='#f4fbff';g.fillRect(18,22,w-36,290);
  for(let r=0;r<3;r++)for(let c=0;c<7;c++){
   const x=26+c*30,y=40+r*94;
   g.fillStyle=css(HUES[(r*5+c*3+i)%8],.8);g.fillRect(x,y+12,22,56);g.fillStyle='#ffffffb0';g.fillRect(x+3,y+14,4,50);
   g.fillStyle='#1b2028';g.fillRect(x-4,y+72,30,8);g.fillStyle=(r+c)%4?'#33dd77':'#ff4433';g.fillRect(x+7,y+74,8,4);
  }
  g.fillStyle='#10141b';g.fillRect(28,420,w-56,62);g.fillRect(186,330,44,70);g.fillStyle='#64e0ff';g.fillRect(192,338,32,18);
  g.font=`900 40px ${FONT}`;g.fillStyle=i?'#fff':'#c01a30';g.fillText(['つめたい','あったか','港の水'][i],98,366,150);
 });
 POSTERS.forEach((text,i)=>{const hue=HUES[(i*2+1)%8];cell('poster',768+i*256,1536,256,512,hue,(w,h)=>{
  const sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,css(hue,.25));sky.addColorStop(.62,css(hue));sky.addColorStop(1,css(HUES[(i*2+4)%8],.6));
  g.fillStyle=sky;g.fillRect(0,0,w,h);g.fillStyle='#fff3d8';g.beginPath();g.arc(w/2,h*.55,72,0,7);g.fill();
  g.fillStyle='#0a0d16';for(let k=0;k<16;k++){const t=34+hashInt(i*31+k)%104;g.fillRect(k*16,h*.8-t,17,t+h*.2)}
  g.font=`900 150px ${FONT}`;g.fillStyle='#fff';g.fillText(text,w/2,108);g.font=`700 24px ${FONT}`;g.fillText('CYBER HARBOR 2126',w/2,h-34,w-24);
 })});
 const atlas=new THREE.CanvasTexture(sheet);atlas.colorSpace=THREE.SRGBColorSpace;atlas.anisotropy=8;
 const signs=[], turn={blade:0,fascia:0,vending:0,poster:0}, stride={blade:3,fascia:7,vending:1,poster:2};
 const nextCell=kind=>(turn[kind]+=stride[kind])%cells[kind].length;
 const sign=(kind,x,y,z,w,h,ry,{index=nextCell(kind),power=1,screen=0,glow=1}={})=>{
  const {uv,hue}=cells[kind][index];
  M.compose(A.set(x*side,y,z),Q.setFromEuler(E.set(0,ry,0)),B.set(w,h,1));
  signs.push({matrix:M.clone(),uv,data:[rnd(),power,screen]});
  if(glow)light(x+Math.sin(ry)*side*.9,y,z+Math.cos(ry)*.9,hue,glow*Math.min(3.2,.5+w*h*.28),7+Math.min(9,w*h*.6));
 };
 const blade=(x,y,z,w,h,axis)=>{ // Double-sided sign projecting from a wall; axis 'x' faces ±x.
  const index=nextCell('blade'), across=axis==='x';
  block('metal',x,y,z,across?.2:w+.08,h+.08,across?w+.08:.2,0x141821,{detail:false});
  for(const k of [-1,1])sign('blade',x+(across?k*.115:0),y,z+(across?0:k*.115),w,h,across?k*side*Math.PI/2:k>0?0:Math.PI,{index,power:2.1});
 };

 // Buildings: one instanced shell; windows, shops and rooms are ray-marched per face in the shader.
 const shells=[];
 const WALLS=[0x4a4d56,0x5a504a,0x3b444f,0x625b58,0x394039,0x4d3f42];
 function building(x0,x1,z0,z1,floors,{front=0,gable=0,far=false}={}){
  const w=x1-x0,d=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2,h=4.2+3.4*floors+1,seed=rnd(),top=WALK+h,style=Math.floor(seed*4);
  shells.push({x:x*side,z,w,h,d,seed,color:pick(WALLS)});
  if(!far)obstacles.push([x*side,z,w/2+.35,d/2+.35]);
  // Rooftop plant, parapet and antennas read as a silhouette from the bridge.
  for(const k of [-1,1]){block('stone',x+k*(w/2-.1),top+.25,z,.3,.6,d+.2,0x343a44,{detail:false});block('stone',x,top+.25,z+k*(d/2-.1),w+.2,.6,.3,0x343a44,{detail:false})}
  block('stone',x+w*.12,top+1.5,z-d*.1,w*.4,3,d*.35,0x3a404b,{detail:false});
  if(seed>.55)block('tank',x-w*.25,top,z+d*.2,1,1,1,0xffffff,{detail:false});
  for(let k=0;k<2;k++)if(w>7)block('chiller',x+w*(.02+.24*k),top,z+d*.33,1,1,1,0xffffff,{detail:false});
  if(seed<.4){block('tube',x+w*.3,top+4.5,z,.12,9,.12,0x7a838d,{detail:false});block('glow',x+w*.3,top+9.1,z,.26,.26,.26,[4,.15,.12],{detail:false})}
  if(far)return;
  // Modelled relief: every bay gets its own surround, floors get string courses, the top a bracketed cornice.
  const trim=pick([0x6d6a66,0x57595f,0x7a7166,0x4b5058]), bay=WINDOWS[style];
  const faces=[[0,1,w,d],[0,-1,w,d],...(gable?[[gable,0,d,w]]:[])];
  for(const [nx,nz,length,depth] of faces){
   const ry=nx?nx*Math.PI/2:nz>0?0:Math.PI, on=(kind,u,y,sx=1,sy=1,sz=1,color=trim,options={})=>block(kind,x+(nx?nx*depth/2:u),y,z+(nx?u:nz*depth/2),sx,sy,sz,color,{ry,...options});
   const n=Math.max(1,Math.floor(length/bay.want+.3)), pitch=length/n, wide=pitch-2*bay.x;
   for(let f=0;f<floors;f++){
    const y=WALK+4.2+f*3.4;
    if(f)on('cornice',0,y+.02,length+.2,.8,.55,trim,{detail:f>5});
    if(f<8)for(let q=0;q<n;q++)on('window'+style,-length/2+pitch*(q+.5),y+(bay.y0+bay.y1)/2,wide/bay.w,1,1);
   }
   on('cornice',0,WALK+4.24,length+.3,1.5,1.1,trim,{detail:false});on('cornice',0,top-.55,length+.5,2.2,1.7,trim,{detail:false});
   for(let u=-length/2+.35;u<length/2-.2;u+=.7)on('dentil',u,top-.8,1.3,1.4,1.5);
   if(style!==1)for(let q=0;q<=n;q+=style===2?2:1)on('stone',Math.max(-length/2+.12,Math.min(length/2-.12,-length/2+pitch*q)),WALK+4.4+1.7*floors,style===2?.12:.26,3.4*floors-.4,style===2?.34:.2,trim,{detail:false});
  }
  if(gable){ // Street-facing gable: canopy, shop sign, vertical blade and a tall screen.
   const gx=x+gable*w/2, ry=gable*side*Math.PI/2, tall=Math.min(h-6,8);
   block('metal',gx+gable*.6,WALK+3.15,z,1.2,.12,d*.7,0x232933);sign('fascia',gx+gable*.24,WALK+3.68,z,5.6,.84,ry,{power:1.8});
   blade(gx+gable*(tall/8+.35),WALK+4.9+tall/2,z-front*d*.4,tall/4,tall,'z');
   if(floors>6)sign('poster',gx+gable*.26,WALK+18.5,z+front*d*.15,6,12,ry,{power:1.6,screen:1,glow:1.4});
   light(gx+gable*1.4,WALK+2,z,[1,.8,.56],1.3,10);
   for(let q=-2;q<=2;q++)for(let f=0;f<Math.min(5,floors);f++)if(rnd()<.3)block('aircon',gx+gable*.14,WALK+4.5+f*3.4,z+q*d*.17,1,1,1,0xffffff,{ry:gable*Math.PI/2});
  }
  for(const face of front?[front,-front]:[1,-1]){
   const fz=z+face*d/2, main=face===front, count=Math.max(1,Math.round(w/4)), ry=face>0?0:Math.PI, bright=.55+rnd()*.7;
   light(x,WALK+1.9,fz+face*1.3,pick([[1,.72,.42],[.78,.9,1],[1,.82,.62]]),main?1.6:.7,w*.75);
   // Fascia above the glazing with an awning or a lightbox.
   block('metal',x,WALK+3.62,fz+face*.16,w-.3,.95,.34,0x1c212b);
   if(main||rnd()<.45)sign('fascia',x,WALK+3.62,fz+face*.345,Math.min(w-.7,5.8),.82,ry,{power:1.2+bright,glow:main?1:.5});
   if(rnd()<.6){const c=pick([0x7d2230,0x1d4b57,0x6b5423,0x2c3f63]);
    const strips=Math.round(w/.45); // Sloped canvas with a scalloped valance and folding arms.
    for(let k=0;k<strips;k++){
     const ax=x-w/2+w*(k+.5)/strips,color=k%2?c:0xb9b2a4,s=w/strips;
     M.compose(A.set(ax*side,WALK+3.0,fz+face*.8),Q.setFromEuler(E.set(face*.3,0,0)),B.set(s,.02,1.32));add('stone',color);
     block('stone',ax,WALK+2.7,fz+face*1.43,s*.98,.2,.02,color);block('tube',ax,WALK+2.6,fz+face*1.43,s*.92,.018,s*.92,color,{pitch:Math.PI/2});
    }
    for(const k of [-1,1]){seg([x+k*(w/2-.3),WALK+2.35,fz+face*.12],[x+k*(w/2-.3),WALK+2.8,fz+face*1.38],.03,0x9aa0a4);block('stone',x+k*(w/2-.02),WALK+2.72,fz+face*1.43,.05,.05,.05,0x9aa0a4)}}
   for(let k=0;k<=count;k++)block('pier',x-w/2+.17+(w-.34)*k/count,WALK,fz,1,1,1,trim,{ry});
   block('housing',x,WALK+2.94,fz,w-.5,1,1,0xffffff,{ry});
   if(main||rnd()<.6)block('entrance',x+w*(rnd()<.5?-.5:.5)/count,WALK,fz,Math.min(1,(w/count-.5)/2.1),1,1,0xffffff,{ry});
   if(!main)block('meter',x+w/2-.17-face*.13,WALK+1.35,fz+face*.24,.7,.8,.8,0xffffff,{ry});
   if(!main&&rnd()<.6)block('duct',x+w*.31,WALK+3.2,fz,1,h-3.6,1,0xffffff,{ry});
   for(let f=0;f<floors;f++){
    const y=WALK+4.2+f*3.4;
    if(f>6)continue;
    if(style===3&&f%1===0&&w>8){ // Residential balconies with rails.
     const units=Math.max(1,Math.round((w-.6)/4)),span=(w-.6)/units;
     for(let q=0;q<units;q++){
      const bx=x-w/2+.3+span*(q+.5);
      block('balcony',bx,y,fz,span-.14,1,1,trim,{ry});for(let r=0;r<Math.floor(span/1.2);r++)block('rail',bx-span/2+.67+r*1.2,y,fz,1,1,1,0xffffff,{ry});
      block('stone',bx+span/2-.05,y+1.1,fz+face*.6,.06,1.9,1.15,0x8d918f);
      if(rnd()<.4)block('laundry',bx,y+.1,fz,1,1,1,0xffffff,{ry});if(rnd()<.6)block('aircon',bx+span/2-.7,y+.24,fz+face*.15,1,1,1,0xffffff,{ry});
     }
    }else for(let q=0;q<count;q++)if(rnd()<.24){ // Air conditioners on brackets.
     const ax=x-w/2+w*(q+.5)/count;
     block('aircon',ax,y+.12,fz+face*.12,1,1,1,0xffffff,{ry});
    }
   }
   for(const k of [-1,1])if(rnd()<.7){
    const px=x+k*(w/2-.42);
    block('tube',px,WALK+h/2,fz+face*.14,.13,h,.13,0x5f666c);
    for(let y=WALK+2;y<top;y+=3.4)block('metal',px,y,fz+face*.12,.24,.07,.2,0x31373f);
   }
   if(main||rnd()<.5){
    const tall=Math.min(h-5.5,range(3.6,7.5)), bw=tall/4;
    blade(x+pick([-1,1])*(w/2-.6),WALK+4.7+tall/2,fz+face*(bw/2+.35),bw,tall,'x');
   }
   if(main&&rnd()<.5)blade(x+range(-.2,.2)*w,WALK+4.9+.95,fz+face*.75,.5,1.9,'x');
   if(main&&floors>6&&rnd()<.6)sign('poster',x,WALK+18,fz+face*.4,Math.min(5.4,w-2),Math.min(10.8,(w-2)*2),ry,{power:1.5,screen:1,glow:1.4});
   // Door-side clutter stays against the wall, clear of the walking lane.
   const sx=x-w/2+range(.9,1.5), wallZ=fz+face*.48;
   if(rnd()<(main?.5:.3)){
    const vx=x+w/2-1.1;
    block('vending',vx,WALK,wallZ,1,1,1,pick([0xd5dade,0xa01526,0x163f86]),{ry});
    sign('vending',vx,WALK+1.28,wallZ+face*.372,.93,1.06,ry,{power:1.5,glow:1.2});
    obstacles.push([vx*side,wallZ,.8,.65]);
   }else if(rnd()<.6){
    const kind=pick(['crate','carton','bag']),color=pick([0xb58a1e,0x8f1f22,0x24508a]);
    for(let k=0;k<4;k++)block(kind,sx+(k%3)*.62,WALK+(k===3?(kind==='bag'?.0:.36):0),wallZ+(k===3&&kind==='bag'?face*.35:0),1,1,1,kind==='crate'?color:kind==='bag'?pick([0x15171b,0x2a3140,0xa9b0ae]):0xffffff,{ry:ry+range(-.25,.25)});
   }
   else for(let k=0;k<2;k++){block('planter',sx+k*.62,WALK,wallZ,1-.2*k,1-.2*k,1-.2*k,0xffffff);plant(sx+k*.62,WALK+.4-.08*k,wallZ,.42)}
   if(main&&rnd()<.5)block('board',x+range(-.1,.1)*w,WALK,fz+face*.95,1,1,1,0xffffff,{ry:ry+range(-.3,.3)});
   if(main&&rnd()<.4)for(let k=0;k<5;k++){ // Paper lanterns.
    const lx=x-1.4+k*.7;for(const [dy,r,k] of [[0,.32,1],[.14,.27,.8],[-.14,.27,.8]])block('bulb',lx,WALK+2.62+dy,fz+face*.95,r,.15,r,[2.1*k,.3*k,.09*k]);
    for(const dy of [-.23,.23])block('tube',lx,WALK+2.62+dy,fz+face*.95,.17,.05,.17,0x101114);
   }
  }
 }

 for(side of [-1,1]){
  for(const [a,b] of PARCELS)for(const zs of [-1,1])ROWS.forEach(([r0,r1],row)=>{
   block('stone',(a+b)/2,WALK-.6,zs*(r0+r1)/2,b-a-.5,1.18,r1-r0-.5,0x30343c,{detail:false});
   const n=Math.round((b-a-3)/11.5), edges=[a+1.5];
   for(let i=1;i<n;i++)edges.push(a+1.5+(b-a-3)*(i+range(-.14,.14))/n);
   edges.push(b-1.5);
   const near=row?r0+1.2:FRONT, far=r1-1.2;
   for(let i=0;i<n;i++){
    const floors=Math.round((i===0||i===n-1?range(6,13):range(3,9))+(row===1?3:0));
    building(edges[i]+.12,edges[i+1]-.12,Math.min(zs*near,zs*far),Math.max(zs*near,zs*far),floors,{front:-zs,gable:i===0?-1:i===n-1?1:0});
   }
  });
  // Skyline closing the walkable grid.
  for(let x=190;x<430;x+=21)for(const zs of [-1,1])building(x,x+19,Math.min(zs*102,zs*122),Math.max(zs*102,zs*122),Math.round(range(9,24)),{far:true});
  for(let z=-96;z<96;z+=24)building(402,424,z,z+22,Math.round(range(12,30)),{far:true});

  // Quay, bridge approach and its ramp keep the upstream deck height.
  block('stone',280,4.6,0,300,9.2,360,0x20242c,{detail:false});
  block('stone',155,8.38,0,50,3.2,10.6,0x2a2f39,{detail:false});
  block('stone',185,roadY(185)-.12,0,10.05,.2,10.6,0x2a2f39,{rz:-Math.atan(.072),detail:false});
  for(const zs of [-1,1]){
   for(let x=130;x<=180;x+=2.5)block('metal',x,10.55,zs*5.15,.07,1.1,.07,0x69727d);
   for(const y of [.55,1.1])block('metal',155,10+y,zs*5.15,50,.07,.07,0x7f8893,{detail:false});
   block('glow',155,10.12,zs*5.22,50,.05,.05,[.15,1.5,1.9],{detail:false});
   for(let i=0;i<5;i++)for(let k=0;k<3;k++)for(let q=0;q<(i*7+k*3)%4;q++)
    block('ribbed',139+i*9.4,STREET+1.3+q*2.6,zs*(17+k*4.2),8.4,2.5,2.5,pick([0x7c2f27,0x20506a,0x8a6a25,0x39543f,0x5a5f66]),{detail:false});
   for(let x=132;x<186;x+=6)block('metal',x,STREET+.55,zs*12.4,.09,1.1,.09,0x69727d);
   block('metal',159,STREET+1.05,zs*12.4,55,.08,.08,0x7f8893,{detail:false});
  }
  for(let x=15,k=0;x<130;x+=22,k++){ // Bridge lamps light the upstream deck.
   const z=k%2?4.95:-4.95,dir=-Math.sign(z);
   block('tube',x,13,z,.13,6,.13,0x2f3640,{detail:false});block('metal',x,16.02,z+dir*.7,.3,.1,1.5,0x2f3640);block('glow',x,15.95,z+dir*.9,.2,.05,.9,[5,3.7,2.3],{detail:false});
   lamps.push([x*side,15.85,z+dir*.9]);
  }
  // Street lamps: poles, luminaires and the anchors for shadow-casting spots.
  const lamp=(x,z,dir)=>{
   block('tube',x,WALK+3.2,z,.15,6.4,.15,0x2f3640,{detail:false});block('tube',x,WALK+.35,z,.32,.7,.32,0x2f3640);
   seg([x,WALK+6.3,z],[x,WALK+6.75,z+dir*1.9],.09,0x2f3640);
   block('metal',x,WALK+6.72,z+dir*2.2,.36,.12,1.05,0x2f3640);block('glow',x,WALK+6.64,z+dir*2.2,.28,.05,.9,[5,3.7,2.3],{detail:false});
   light(x,WALK+4.2,z+dir*2.2,[1,.72,.44],1.5,12);lamps.push([x*side,WALK+6.55,z+dir*2.2]);obstacles.push([x*side,z,.3,.3]);
  };
  for(let x=193,k=0;x<396;x+=15,k++){
   if(CROSS.some(c=>Math.abs(c-x)<5))continue;
   const zs=k%2?1:-1;
   lamp(x,zs*5.75,-zs);
   // Utility poles opposite, with transformers and sagging cable runs across the avenue.
   const px=x+4,pz=-zs*5.8;
   if(CROSS.some(c=>Math.abs(c-px)<5.4))continue;
   block('tube',px,WALK+5,pz,.27,10,.27,0x5b5a58,{detail:false});obstacles.push([px*side,pz,.4,.4]);
   for(const y of [8.6,9.4])block('metal',px,WALK+y,pz,.1,.1,2.1,0x484d54);
   for(const q of [-.8,0,.8])block('tube',px,WALK+9.55,pz+q,.1,.22,.1,0xcfd3d2);
   if(k%2)block('tube',px+.42,WALK+7.5,pz,.55,.95,.55,0x7b8186);
   for(const q of [-.8,0,.8])wire([px,WALK+9.6,pz+q],[px+30,WALK+9.6,pz+q],1.1);
   wire([px,WALK+8.4,pz],[px+11,WALK+7.9,-pz],1,.035);wire([px,WALK+8,pz],[px+1,WALK+9,Math.sign(pz)*FRONT],.35);
  }
  for(let x=200;x<396;x+=15)for(const zs of [-1,1]){ // Trees in grates along the kerb.
   if(CROSS.some(c=>Math.abs(c-x)<7)||rnd()<.35)continue;
   const z=zs*5.95,h=range(2.6,3.4);
   block('stone',x,WALK+.02,z,.9,.03,.75,0x23262b);seg([x,WALK,z],[x+.12,WALK+h,z],.13,0x3b2d22);
   for(let k=0;k<11;k++){
    const a=k*2.4,r=.35+.75*rnd(),tip=[x+Math.cos(a)*r,WALK+h+range(-.3,1.3),z+Math.sin(a)*r*.8];
    seg([x+.1,WALK+h-.5,z],tip,.045,0x3b2d22);foliage(...tip,.62);
   }
   obstacles.push([x*side,z,.3,.3]);
  }
  for(const c of CROSS)for(const zs of [-1,1]){ // Signals and corner guard rails at each junction.
   const x=c+zs*5.2,z=zs*5.9;
   block('tube',x,WALK+2.6,z,.13,5.2,.13,0x3a4048);seg([x,WALK+5,z],[x,WALK+5.2,z-zs*3],.08,0x3a4048);
   block('metal',x,WALK+5.15,z-zs*3,.24,.36,1.15,0x20252c);
   [[.1,1.9,1],[.12,.1,.03],[.14,.03,.03]].forEach((color,k)=>block('glow',x,WALK+5.15,z-zs*(2.65+k*.35),.27,.22,.22,color));
   light(x,WALK+4.8,z-zs*3,[.1,1,.6],.35,6);obstacles.push([x*side,z,.3,.3]);
  }
  for(const [a,b] of PARCELS)for(const zs of [-1,1])for(let x=a+3;x<b-4;x+=2.2){
   if((Math.floor(x/2.2)%5)===0){for(const k of [.3,1.1,1.9])block('bollard',x+k,WALK,zs*5.55,1,1,1,0xffffff);continue}
   if(rnd()<.3)for(let k=0;k<2;k++)block('bicycle',x+.6+k*.75,WALK,zs*(6+.05*k),1,1,1,pick([0x9b2a2a,0x2b5a86,0xd0d2cf,0x24462e]),{ry:Math.PI/2+range(-.2,.2),rz:0});
   for(const y of [.45,.8])block('tube',x+1.1,WALK+y,zs*5.52,.05,2.1,.05,0xb9bec2,{rz:Math.PI/2});
   for(const k of [0,2.1])block('tube',x+k,WALK+.42,zs*5.52,.065,.84,.065,0xb9bec2);
  }
 }

 const tint=(mesh,items)=>items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
 const chunks=[];
 for(const {kind,detail,items} of bins.values()){
  const [geometry,material]=KINDS[kind], mesh=new THREE.InstancedMesh(geometry,material,items.length);
  tint(mesh,items);mesh.computeBoundingSphere();
  mesh.castShadow=mesh.receiveShadow=!material.isMeshBasicMaterial;
  if(detail){mesh.layers.set(DETAIL);mesh.userData.reach=geometry.attributes.position.count>1500?48:85;chunks.push(mesh)}
  root.add(mesh);
 }

 const attribute=(array,size)=>new THREE.InstancedBufferAttribute(new Float32Array(array),size);
 const shellGeo=BOX.clone().translate(0,.5,0);
 shellGeo.setAttribute('aSize',attribute(shells.flatMap(s=>[s.w,s.h,s.d,s.seed]),4));
 const shell=new THREE.InstancedMesh(shellGeo,lit({roughness:.75},{
  vertex:'attribute vec4 aSize;varying vec4 vSize;varying vec3 vL,vFace;',
  begin:'vSize=aSize;vL=position*aSize.xyz;vFace=normal;',
  header:`varying vec4 vSize;varying vec3 vL,vFace;
   vec3 lampHue(float k){return k<.5?vec3(1.,.68,.38):k<.72?vec3(1.,.88,.7):k<.93?vec3(.62,.84,1.):vec3(1.,.3,.68);}`,
  color:`vec3 fGlow=vec3(0.),fBend=vec3(0.);float fRough=.8,fBump=0.;
  if(vFace.y<.5){
   bool alongZ=abs(vFace.x)>.5,shop=vL.y<4.2;
   float len=alongZ?vSize.z:vSize.x,u=(alongZ?vL.z:vL.x)+len*.5,faceId=dot(vFace,vec3(1.,0.,2.))+3.,style=floor(vSize.w*4.);
   float fh=shop?4.2:3.4,row=shop?0.:1.+floor((vL.y-4.2)/3.4),y=shop?vL.y:mod(vL.y-4.2,3.4);
   float want=shop?3.6:style<1.?1.9:style<2.?3.1:style<3.?1.35:2.7,pw=len/max(1.,floor(len/want+.3)),col=floor(u/pw);
   vec2 f=vec2(u-col*pw,y),lo=shop?vec2(.2,.3):style<1.?vec2(.42,.95):style<2.?vec2(.05,1.):style<3.?vec2(.06,.3):vec2(.35,.25);
   vec2 hi=vec2(pw-lo.x,shop?3.05:style==2.?3.2:2.6);
   vec3 V=normalize(vP-cameraPosition),D=vec3(alongZ?V.z:V.x,V.y,max(.03,-dot(V,vFace)));
   float px=max(fwidth(u),fwidth(vL.y)),far=smoothstep(.12,.5,px);
   vec2 wob=(vec2(noise(vec2(u,vL.y)*46.),noise(vec2(u,vL.y)*46.+40.))-.5)*.007;float ty=(vL.y+wob.y)*11.5;
   vec2 tile=vec2((u+wob.x)*4.3+.5*mod(floor(ty),2.),ty),tf=fract(tile);float bh=hash(floor(tile));
   float joint=smoothstep(.02,.02+.09+fwidth(ty)*.5,min(min(tf.x,1.-tf.x)*2.6,min(tf.y,1.-tf.y))),streak=fbm(vec2(u*1.7,vL.y*.09)+vSize.w*40.);
   bool brick=fract(vSize.w*13.7)<.5;Skin sk=skin(vP,vFace,brick?0.:1.,.55),fine=skin(vP+3.7,vFace,0.,1.9);
   sk.bend+=fine.bend*.8;sk.tone*=.35+.65*dot(fine.tone,vec3(.33));sk.rough=mix(sk.rough,fine.rough,.4);
   vec2 panel=vec2(u,vL.y+.8)/vec2(1.7,1.133),pf=min(fract(panel),1.-fract(panel))*vec2(1.7,1.133);
   float groove=smoothstep(.004,.018,min(pf.x,pf.y)),bolt=1.-smoothstep(.012,.022,length(pf-vec2(.16,.16)));
   float cut=brick?joint:groove;
   vec3 laid=diffuseColor.rgb*(brick?(.62+.6*bh)*mix(vec3(1.),vec3(1.25,.82,.68),step(.55,fract(bh*7.3))*.6)*(bh>.93?.45:1.):vec3(.92+.16*hash(floor(panel))));
   vec3 mortar=brick?vec3(dot(diffuseColor.rgb,vec3(.33)))*.95:diffuseColor.rgb*.4;
   diffuseColor.rgb=mix(mix(mortar,laid,cut),diffuseColor.rgb*.9,smoothstep(.05,.16,px))*(.45+1.2*streak);
   diffuseColor.rgb*=1.-.5*(1.-smoothstep(0.,.8,vL.y+.4*streak));
   diffuseColor.rgb*=mix(vec3(dot(sk.tone,vec3(.33))),sk.tone,.5)*(1.-.45*bolt*float(!brick)*(1.-far));
   // Water marks hang below every sill line and rust seeps from the fixings.
   float drip=smoothstep(.5,.78,noise(vec2(u*5.,floor(vL.y/3.4))))*smoothstep(3.4,.6,y)*.5;diffuseColor.rgb*=1.-drip;
   fBump=(cut*(brick?.0055+.002*bh:.009)-bolt*.004*float(!brick))*(1.-far);fBend=sk.bend*1.5;
   fRough=mix(.62+.3*sk.rough,.3,uWet*smoothstep(.45,.75,streak));
   if(f.x>lo.x&&f.x<hi.x&&f.y>lo.y&&f.y<hi.y&&vL.y<vSize.y-1.){
    vec2 r=f+D.xy/D.z*(shop?.12:.2);
    if(r.x<lo.x||r.x>hi.x||r.y<lo.y||r.y>hi.y)diffuseColor.rgb*=.5;
    else{
     vec2 edge=min(r-lo,hi-r);float mid=abs(r.x-pw*.5);
     if(min(edge.x,edge.y)<.055||(style>0.&&mid<.03)){diffuseColor.rgb=vec3(.05,.055,.065);fRough=.35;fBump=.02*smoothstep(0.,.02,min(edge.x,edge.y));}
     else{
      vec2 id=vec2(col+faceId*31.,row)+floor(vSize.w*977.);
      float h=hash(id),h2=hash(id+71.),on=step(h,shop?.94:.36);
      vec3 room=vec3(pw,fh,shop?5.5:3.6),pos=vec3(r,0.),t3=(step(0.,D)*room-pos)/(D+sign(D)*1e-4),hue=shop?mix(lampHue(h2*.9),vec3(1.),.35):lampHue(h2);
      float t=min(t3.x,min(t3.y,t3.z));vec3 hit=pos+D*t;
      float depth=hit.z/room.z,lampStrip=step(abs(fract(hit.x/room.x*2.)-.5),.16)*step(abs(fract(depth*2.)-.5),.36);
      vec3 inside=t==t3.y?(D.y>0.?vec3(.3)+lampStrip*3.4:vec3(.2,.16,.13)*(.8+.2*step(.5,fract(floor(hit.x*2.)*.5+floor(hit.z*2.)*.5)))):vec3(.34);
      float trade=floor(fract(vSize.w*57.3)*3.);
      if(shop&&t!=t3.y){ // One trade per building: grocer, bookshop or wood-panelled diner.
       vec2 w=t==t3.x?hit.zy:hit.xy,goods=w*(trade==1.?vec2(26.,3.4):vec2(11.,3.4)),gf=fract(goods);float gh=hash(floor(goods)+id),gl=fract(gh*13.7);
       vec3 pack=gh<.3?vec3(.62,.6,.55):gh<.5?vec3(.5,.11,.08):gh<.68?vec3(.1,.24,.36):gh<.85?vec3(.55,.37,.1):vec3(.12,.3,.17);
       float plank=hash(vec2(floor(w.x*3.),id.x)),slit=min(fract(w.x*3.),1.-fract(w.x*3.));
       vec3 wood=vec3(.27,.145,.07)*(.6+.5*plank)*(.7+.6*noise(vec2(w.x*34.+plank*9.,w.y*1.3+plank*20.)))*mix(.25,1.,smoothstep(0.,.05+px*3.,slit));
       if(trade==2.){inside=wood;vec2 m=vec2(fract(w.x*3.2),w.y);if(m.x>.16&&m.x<.8&&m.y>1.55&&m.y<2.3)inside=vec3(.62,.55,.42)*(1.-.8*step(.45,noise(vec2(w.x*42.,w.y*26.)))*step(.28,m.x)*step(m.x,.68));}
       else if(w.y<2.2){
        float top=.55+.32*gl,neck=trade==0.&&gh>.55?mix(.46,.17,smoothstep(top-.28,top-.16,gf.y)):.46,body=step(abs(gf.x-.5),neck)*step(gf.y,top);
        float round=.45+.75*sqrt(max(0.,1.-pow((gf.x-.5)*2.,2.))),label=step(.2,gf.y)*step(gf.y,.42);
        pack=mix(vec3(dot(pack,vec3(.33))),pack,.62)*(trade==1.?.6+.3*gl:.85);
        inside=gf.y<.09?vec3(.24,.21,.18)+vec3(.5,.46,.3)*step(.5,hash(floor(goods*vec2(.5,1.))))*step(.02,gf.y)*step(gf.y,.075)*step(fract(goods.x*.5),.3)
         :mix(vec3(.022)*(1.-gf.y),mix(pack,vec3(.55,.53,.48),label*step(.35,gl))*round*(1.15-.75*gf.y),body);
        inside=mix(inside,vec3(.13,.115,.1),smoothstep(.1,.3,px*3.4));
       }
       else inside=trade==1.?wood:mix(vec3(.4),hue*.3,step(.3,fract(w.y*1.7)));
      }else if(!shop&&t==t3.z)inside=vec3(.36)*(.75+.25*step(.5,noise(hit.xy*vec2(2.2,1.6)+id)));
      vec3 gap=min(hit,room-hit);float nook=t==t3.x?min(gap.y,gap.z):t==t3.y?min(gap.x,gap.z):min(gap.x,gap.y);
      inside*=mix(1.,.55,depth)*(.55+.45*smoothstep(0.,2.6,hit.y))*(.42+.58*smoothstep(0.,.75,nook));
      vec3 q=pos+D*(room.z*(shop?.42:.6)/D.z);
      if(q.x>0.&&q.x<room.x&&q.y>0.&&q.z<hit.z){
       if(shop&&q.y<1.02&&abs(q.x-room.x*.5)<room.x*.36){ // Counter with stools and a clerk behind it.
        vec2 p=vec2(fract(q.x*1.6),q.y);float bevel=smoothstep(.04,.07,min(min(p.x,1.-p.x)*.62,min(p.y-.12,.84-p.y)));
        inside=q.y>.94?vec3(.42,.3,.18)*(.8+.4*noise(q.xy*vec2(6.,60.))):vec3(.16,.09,.055)*(.55+.45*bevel)*(.8+.35*noise(q.xy*vec2(30.,2.)))*(.55+.5*q.y);
       }else if(shop){
        vec2 c=q.xy-vec2(room.x*(.35+.3*h2),1.52),f=c/vec2(.088,.12),k=q.xy-vec2(room.x*(.35+.3*h2)+.5,1.02);
        float a=abs(c.x),turn=.62+.45*sqrt(max(0.,1.-pow(c.x/.2,2.))),shoulder=.215-.15*smoothstep(-.24,-.13,c.y);vec3 skinC=mix(vec3(.5,.33,.24),vec3(.3,.18,.12),h);
        if(length(f)<1.||(length((f-vec2(0.,.22))/vec2(1.16,1.05))<1.&&c.y>-.02)){ // Face under a hairline or a cook's cap.
         float brow=step(abs(c.y-.032),.005)*step(abs(a-.036),.018),eye=step(length((vec2(a,c.y)-vec2(.036,.008))/vec2(.013,.007)),1.),lips=step(length((c-vec2(0.,-.062))/vec2(.026,.006)),1.);
         inside=skinC*(.6+.5*sqrt(max(0.,1.-f.x*f.x)))*(1.-.2*step(a,.012)*step(abs(c.y+.022),.02));
         inside=mix(inside,vec3(.025),max(brow*.8,eye));inside=mix(inside,vec3(.3,.1,.08),lips*.7);
         if(c.y>.055+.03*sin(c.x*30.+h*9.)||a>.082)inside=trade==2.?vec3(.55):vec3(.035,.025,.02)*(.7+.8*noise(c*vec2(160.,30.)));
        }else if(a<.045&&c.y<-.09&&c.y>-.16)inside=skinC*.55;
        else if(a<shoulder&&c.y<-.13){ // Shirt, apron bib with straps, folds.
         vec3 shirt=h2<.4?vec3(.5,.48,.44):h2<.7?vec3(.1,.14,.22):vec3(.3,.07,.06);
         bool bib=(a<.1&&c.y<-.25)||abs(a-.085)<.012;
         inside=(bib?vec3(.05,.07,.06):shirt)*turn*(.82+.3*noise(c*vec2(16.,9.)+h*7.))*(1.-.5*step(abs(a-.145),.004)*step(c.y,-.22));
        }else if(k.y>0.&&k.y<.3&&abs(k.x)<.17)inside=k.y<.09?vec3(.05):abs(k.x)<.15&&k.y>.11&&k.y<.28?vec3(.16,.42,.5)*(.6+.6*step(.5,fract(k.y*22.))):vec3(.09); // Till.
        else if(k.x>.3&&k.x<1.&&k.y>0.&&k.y<.1+.16*hash(vec2(floor(k.x*9.),id.x)))inside=mix(vec3(.45,.4,.3),vec3(.3,.1,.07),hash(vec2(floor(k.x*9.),id.y)))*(.5+.6*sin(fract(k.x*9.)*3.14));
        vec2 l=vec2((fract(q.x/1.3)-.5)*1.3,q.y-2.42);
        if(abs(l.x)<.006&&l.y>.1)inside=vec3(.02);
        if(l.y>0.&&l.y<.14&&abs(l.x)<.2-1.1*l.y)inside=vec3(.04,.05,.05)*(1.+3.*smoothstep(.05,.0,l.y));
        if(l.y<=0.&&l.y>-.035&&abs(l.x)<.11)inside=vec3(4.,3.,1.8);
       }else if(!shop&&q.y<.4+1.1*hash(vec2(floor(q.x*1.6),id.x)))inside=vec3(.07,.06,.06);
      }
      float blind=h2>.42&&!shop?mix(.3,2.4,fract(h2*7.)):0.;
      if(r.y>hi.y-blind)inside=vec3(.42,.38,.33)*(.75+.25*sin(r.y*75.)*(1.-far));
      fGlow=inside*hue*on*(shop?1.7:1.)+inside*.01;
      diffuseColor.rgb=vec3(.012,.016,.022);fRough=.05;fBump=.0025*noise(vec2(u,vL.y)*1.3)+.0006*smoothstep(.62,.7,noise(vec2(u*38.,vL.y*30.)))*uWet*(1.-far);
     }
    }
   }
  }else{diffuseColor.rgb*=.55;fRough=.5;}`,
  rough:'roughnessFactor=fRough;',normal:'normal=relief(normalize(normal+(viewMatrix*vec4(fBend,0.)).xyz),-vViewPosition,fBump);',emissive:'totalEmissiveRadiance+=fGlow;',
 }),shells.length);
 tint(shell,shells.map(s=>[new THREE.Matrix4().compose(new THREE.Vector3(s.x,WALK,s.z),new THREE.Quaternion(),new THREE.Vector3(s.w,s.h,s.d)),new THREE.Color(s.color)]));
 shell.frustumCulled=false;shell.castShadow=shell.receiveShadow=true;root.add(shell);

 const signGeo=new THREE.PlaneGeometry();
 signGeo.setAttribute('aCell',attribute(signs.flatMap(s=>s.uv),4));signGeo.setAttribute('aData',attribute(signs.flatMap(s=>s.data),3));
 const signMat=new THREE.MeshBasicMaterial({map:atlas});
 signMat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,U);
  shader.vertexShader='attribute vec4 aCell;attribute vec3 aData;varying vec3 vData;varying vec2 vQuad;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=aCell.xy+uv*aCell.zw;vData=aData;vQuad=uv;');
  shader.fragmentShader='uniform float uTime;varying vec3 vData;varying vec2 vQuad;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float n=fract(sin(floor(uTime*14.)*12.9+vData.x*78.)*43758.5),flick=vData.x>.93?mix(.25,1.,step(.35,n)):1.-.05*n;
   if(vData.z>.5){float sweep=fract(vQuad.y+uTime*.11+vData.x);
    diffuseColor.rgb*=(.72+.28*sin(vQuad.y*420.))*(1.+.7*smoothstep(.94,1.,sweep));}
   diffuseColor.rgb*=vData.y*flick;`);
 };
 const signMesh=new THREE.InstancedMesh(signGeo,signMat,signs.length);
 signs.forEach((s,i)=>signMesh.setMatrixAt(i,s.matrix));signMesh.frustumCulled=false;root.add(signMesh);

 // Bake every sign, shop and lamp into one half-float irradiance volume.
 {
  const [nx,ny,nz]=VOL.n,sum=new Float32Array(nx*ny*nz*4),step=VOL.size.map((s,i)=>s/VOL.n[i]);
  for(const [x,y,z,r,gr,b,radius] of lights){
   const lo=[x,y,z].map((v,i)=>Math.max(1,Math.floor((v-radius-VOL.min[i])/step[i]))),hi=[x,y,z].map((v,i)=>Math.min(VOL.n[i]-2,Math.ceil((v+radius-VOL.min[i])/step[i])));
   for(let k=lo[2];k<=hi[2];k++)for(let j=lo[1];j<=hi[1];j++)for(let i=lo[0];i<=hi[0];i++){
    const d2=(VOL.min[0]+(i+.5)*step[0]-x)**2+(VOL.min[1]+(j+.5)*step[1]-y)**2+(VOL.min[2]+(k+.5)*step[2]-z)**2,fall=Math.max(0,1-d2/radius**2)**2/(1.6+d2*.55),o=4*(i+nx*(j+ny*k));
    sum[o]+=r*fall;sum[o+1]+=gr*fall;sum[o+2]+=b*fall;
   }
  }
  const volume=new THREE.Data3DTexture(Uint16Array.from(sum,v=>THREE.DataUtils.toHalfFloat(v)),nx,ny,nz);
  Object.assign(volume,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,needsUpdate:true});
  U.uVol.value=volume;
 }

 // Wet ground: lane paint, pavers, puddles, rain ripples and blurred planar reflections.
 const near=(v,list)=>list.map(c=>`abs(${v}-${c.toFixed(1)})`).reduce((a,b)=>`min(${a},${b})`);
 const groundMat=lit({color:0xffffff,envMapIntensity:.25},{
  crisp:true,header:'uniform sampler2D uRef;uniform mat4 uRefM;uniform float uRefOn;float gPool;vec3 gN;',
  color:`{
   vec2 p=vP.xz;float ax=abs(p.x),az=abs(p.y),px=max(fwidth(p.x),fwidth(p.y)),fine=1.-smoothstep(.02,.14,px);
   bool deck=ax<190.,walk=vP.y>${((STREET+WALK)/2).toFixed(3)}&&!deck;
   float big=fbm(p*.23),grit=noise(p*46.)*.6+noise(p*97.)*.4;
   vec3 c=vec3(.034,.037,.043)*(.7+.6*big)*mix(1.,.55+.9*grit,fine);float seam=0.;
   if(walk){
    vec2 t=p*vec2(1.65,3.3);t.x+=.5*mod(floor(t.y),2.);vec2 e=min(fract(t),1.-fract(t));
    seam=(1.-smoothstep(.0,.05,min(e.x,e.y*.6)))*fine;
    c=vec3(.105,.103,.104)*(.75+.35*mix(.5,hash(floor(t)),fine))*(.65+.6*big)*(1.-.6*seam);
    float guide=smoothstep(.02,.0,abs(az-8.45)-.15);vec2 b=fract(p*8.)-.5;
    c=mix(c,vec3(.42,.27,.045)*(.7+.5*mix(.5,smoothstep(.3,.15,length(b)),fine)),guide);
   }else{
    float cross=${near('ax',CROSS)},worn=.45+.55*smoothstep(.28,.55,fbm(p*3.1)),paint=0.,aa=px+.01;
    #define BAND(d,w) (1.-smoothstep(w-aa,w+aa,d))
    if(cross>7.5){paint=max(BAND(abs(az-4.95),.07),BAND(az,.06)*step(.45,fract(ax/9.)));}
    if(cross>5.1&&cross<7.3&&az<5.1&&!deck)paint=BAND(abs(fract(az/.9)-.5)*.9,.24);
    if(az>5.3&&az<8.5&&cross<4.4)paint=BAND(abs(fract(cross/.9)-.5)*.9,.24);
    if(cross>7.6&&cross<8.&&az<5.)paint=1.;
    c=mix(c,vec3(.42,.42,.39),paint*worn);
    vec2 m=vec2(mod(ax,27.)-13.5,az-2.6);float r=length(m);
    if(r<.36){c=vec3(.06)*(.55+.45*step(.5,fract((m.x+m.y)*9.))*fine);if(r>.31)c*=.35;}
    float crack=abs(noise(p*1.3)-.5);c*=mix(1.,smoothstep(0.,.012,crack),.45*fine);
   }
   float low=fbm(p*.31+13.)+(walk?-.07:.03)+.09*smoothstep(3.8,5.2,az)*(walk?0.:1.);
   gPool=smoothstep(.53,.6,low)*uWet*(deck?.6:1.);
   vec3 n=vec3(0.,1.,0.);
   vec2 rough=(vec2(noise(p*34.),noise(p*34.+19.))-.5)*.32*fine*(walk?.55:1.);
   vec2 ripple=vec2(0.);
   for(int k=0;k<3;k++){
    vec2 q=p*(1.9+float(k)*.7)+float(k)*5.3,cellId=floor(q),o=vec2(hash(cellId),hash(cellId+9.))*.6+.2,d=fract(q)-o;
    float life=fract(uTime*(.9+.2*float(k))+hash(cellId+3.)),l=length(d),ring=sin((l-life*.42)*52.)*smoothstep(.07,.0,abs(l-life*.42))*(1.-life);
    ripple+=d/max(l,.001)*ring;
   }
   n.xz=mix(rough,ripple*.2*uWet*fine,gPool);
   gN=normalize(n);
   diffuseColor.rgb=c*mix(1.,.62,uWet)*mix(1.,.45,gPool);
  }`,
  rough:'roughnessFactor=mix(mix(.9,.42,uWet),.05,gPool);',
  normal:'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);',
  end:`if(uRefOn>.5&&vP.y<9.5){
   vec4 clip=uRefM*vec4(vP.x,${STREET},vP.z,1.);vec2 uv=clip.xy/clip.w*.5+.5;
   vec3 toEye=cameraPosition-vP;float nv=max(0.,normalize(toEye).y),fres=.03+.97*pow(1.-nv,5.);
   vec3 mirror=vec3(0.);float spread=mix(.055,.0015,gPool),lod=mix(3.6,.0,gPool);
   for(int k=0;k<6;k++){float s=(float(k)+hash(gl_FragCoord.xy))/6.-.35;mirror+=min(textureLod(uRef,clamp(uv+gN.xz*mix(.05,.12,gPool)+vec2(0.,s*spread),.002,.998),lod).rgb,vec3(6.));}
   outgoingLight=mix(outgoingLight,mirror/6.,uWet*mix(.05+.42*fres,.07+.93*fres,gPool));
  }`,
 });
 const slab=(x,z,w,d,y)=>{const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2),groundMat);mesh.position.set(x,y,z);mesh.receiveShadow=true;root.add(mesh);return mesh};
 const ground=[slab(0,0,260,10.6,10.005)];
 for(side of [-1,1]){
  ground.push(slab(side*310,0,240,360,STREET),slab(side*160,95.5,60,169,STREET),slab(side*160,-95.5,60,169,STREET),slab(side*155,0,50,10.6,10.005));
  const ramp=slab(side*185,0,10.03,10.6,roadY(185)+.004);ramp.rotation.z=-side*Math.atan(.072);ground.push(ramp);
  for(const [a,b] of PARCELS)for(const zs of [-1,1])for(const [r0,r1] of ROWS)ground.push(slab(side*(a+b)/2,zs*(r0+r1)/2,b-a-.3,r1-r0-.3,WALK));
 }
 // Kerb stones close the paver slabs.
 {
  const kerbs=[];
  for(side of [-1,1])for(const [a,b] of PARCELS)for(const zs of [-1,1])for(const [r0,r1] of ROWS)for(const [x,z,w,d] of [[(a+b)/2,r0+.08,b-a,.16],[(a+b)/2,r1-.08,b-a,.16],[a+.08,(r0+r1)/2,.16,r1-r0],[b-.08,(r0+r1)/2,.16,r1-r0]])
   kerbs.push([new THREE.Matrix4().compose(new THREE.Vector3(side*x,WALK-.09,zs*z),new THREE.Quaternion(),new THREE.Vector3(w,.2,d)),new THREE.Color(0x8b8d90)]);
  const mesh=new THREE.InstancedMesh(BOX,KINDS.stone[1],kerbs.length);tint(mesh,kerbs);mesh.receiveShadow=true;root.add(mesh);
 }
 scene.add(new THREE.HemisphereLight(0x6d86b8,0x2a2030,.32));

 // Four real shadow-casting spots follow the nearest lamps; their weight fades to zero before a lamp is swapped out.
 const spots=Array.from({length:4},()=>{
  const s=new THREE.SpotLight(0xffc68c,0,19,1.12,.65,1.6);
  s.castShadow=true;s.shadow.mapSize.set(1024,1024);s.shadow.camera.near=.3;s.shadow.bias=-.0015;s.shadow.normalBias=.03;s.shadow.camera.layers.enable(DETAIL);
  scene.add(s,s.target);return s;
 });
 const eye=new THREE.Vector3(), sphere=new THREE.Sphere();
 function update(time,position){
  U.uTime.value=time;eye.copy(position);
  const sorted=lamps.map(l=>[Math.hypot(l[0]-eye.x,l[2]-eye.z),l]).sort((a,b)=>a[0]-b[0]),edge=Math.min(60,sorted[4][0]);
  spots.forEach((s,i)=>{
   const [d,[x,y,z]]=sorted[i];
   s.position.set(x,y,z);s.target.position.set(x,STREET,z);s.intensity=150*Math.min(1,Math.max(0,(edge-d)/6));s.shadow.autoUpdate=s.intensity>0; // Never hide a light: a new light count recompiles every material.
  });
  for(const mesh of chunks){sphere.copy(mesh.boundingSphere);mesh.visible=sphere.distanceToPoint(eye)<mesh.userData.reach}
 }
 const free=(x,z)=>{
  const ax=Math.abs(x),az=Math.abs(z);
  return (az<=4.7&&ax<=190||ax>=189.5&&ax<=396.5&&az<=95)&&!obstacles.some(([a,b,w,d])=>Math.abs(x-a)<w&&Math.abs(z-b)<d);
 };
 return {U,lit,lamps,ground,chunks,update,free,root};
}
function hashInt(n){n=Math.imul(n^n>>>15,2246822519);return (n^n>>>13)>>>0}
