// Draws the objects of objects.mjs: shared materials, instanced batches, sign lettering, facade shader and the baked neon light.
import * as THREE from 'three';
import {SURFACE} from './surface.mjs';
import {FURNITURE,interior,CEILING,REACH,PLAIN,BARE,PRINT} from './interior.mjs';
import {crowd} from './crowd.mjs';
import {PROPS,WINDOWS} from './props.mjs';

export const STREET=9.28, WALK=9.42, DETAIL=5, GROUND=4.2, STOREY=3.4;
export const WALLS=['plaster','brick','concrete','tile','metal'], GOODS=['none','groceries','books','diner'];
export const bays=length=>Math.max(1,Math.floor(length/3.6+.3)); // Shop windows along a wall, as the facade shader divides it.
export const lehmer=s=>()=>(s=s*16807%2147483647)/2147483647;
const VOL={min:[180,8.5,-100],size:[230,27,200],n:[154,18,134]};

const NOISE=`
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return .5*noise(p)+.3*noise(p*2.13+7.)+.2*noise(p*4.41+3.);}`;
export const NEON=`
uniform sampler3D uVol;uniform float uNeon;
vec3 neon(vec3 p){vec3 q=(vec3(abs(p.x),p.yz)-vec3(${VOL.min}))/vec3(${VOL.size});
 return any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))?vec3(0.):texture(uVol,q).rgb*uNeon;}`;

// With mirrored:true everything is drawn twice, at x and -x; one light volume serves both halves.
export function kit({scene,skins,figures,mirrored=false,reach=REACH}){
 const U={...skins,uLook:{value:null},uVol:{value:null},uTime:{value:0},uWet:{value:1},uFall:{value:1},uOpen:{value:0},uNeon:{value:1},uRef:{value:null},uRefM:{value:new THREE.Matrix4()},uRefOn:{value:0}};
 const lights=[], obstacles=[], lamps=[], chunks=[], things=[], root=new THREE.Group();
 scene.add(root);

 // Every opaque material samples the baked neon volume for coloured diffuse and glossy light.
 const lit=(options,{vertex='',normalVertex='',begin='',header='',color='',normal='',rough='',emissive='',end='',wear=null,crisp=false}={})=>{
  const material=new THREE.MeshStandardMaterial(options);
  material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,U);
   const inject=(stage,rows)=>{for(const [chunk,text,before] of rows){
    const tag=`#include <${chunk}>`;
    if(!shader[stage].includes(tag))throw Error('Missing shader chunk '+chunk);
    shader[stage]=shader[stage].replace(tag,before?text+'\n'+tag:tag+'\n'+text);
   }};
   inject('vertexShader',[['common','varying vec3 vP;'+vertex],['beginnormal_vertex',normalVertex],['begin_vertex',begin],['project_vertex',`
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
  material.customProgramCacheKey=()=>[wear,crisp,vertex,normalVertex,begin,color,normal,rough,emissive,end].join();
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

 // Furniture works anywhere: a room lights it from its ceiling, outdoors it takes the street light.
 const inside=interior(U,NOISE), local={vertex:'varying vec3 vL;',begin:'vL=position;',header:'varying vec3 vL;'};
 for(const [name,[geometry,surface]] of Object.entries(FURNITURE))KINDS[name]=[geometry,modelled,surface];
 const people=crowd({scene,lit,U,layer:DETAIL,shapes:figures});
 // Shop glass only adds its reflections to the room behind it.
 KINDS.glass=[new THREE.PlaneGeometry(),lit({color:0x0b1014,roughness:.05,transparent:true,opacity:.1,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor},
  {header:'uniform float uOpen;',end:'{float open=smoothstep(uOpen,uOpen-5.,distance(vP,cameraPosition));outgoingLight*=open;diffuseColor.a*=open;}'})];

 // Printed labels: paper, enamel and paint that take the same light and shadow as the surface below.
 {
  const page=document.createElement('canvas');page.width=2048;page.height=1024;
  const c=page.getContext('2d'), SANS='"Yu Gothic","Hiragino Sans","Noto Sans CJK JP","Noto Sans JP",sans-serif';
  const fill=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}, text=(s,x,y,px,color,max,weight=800)=>{c.font=`${weight} ${px}px ${SANS}`;c.fillStyle=color;c.fillText(s,x,y,max)};
  const small=(x,y,w,rows,color='#555')=>{for(let i=0;i<rows;i++)fill(color,x,y+i*13,w*(.55+.45*((i*7+3)%5)/4),4)};
  const down=(s,x,y,px,color)=>[...s].forEach((ch,i)=>text(ch,x,y+i*px*1.08,px,color));
  const LABELS={ // name: [x, y, w, h, painter]
   plate:[0,0,128,512,()=>{fill('#1c4f9c',0,0,128,512);c.strokeStyle='#e9eef2';c.lineWidth=5;c.strokeRect(8,8,112,496);down('港町三丁目',64,62,62,'#f2f5f7');text('14',64,440,64,'#f2f5f7')}],
   advert:[128,0,128,512,()=>{fill('#e8c51c',0,0,128,512);fill('#b3202a',0,0,128,92);text('質',64,48,72,'#fff');down('高価買取',64,150,68,'#17130a');text('駅前 2F',64,440,30,'#17130a');text('3番出口',64,480,26,'#b3202a')}],
   hazard:[256,0,256,256,()=>{fill('#d9b21c',0,0,256,256);c.fillStyle='#17171a';for(let i=-4;i<5;i++){c.beginPath();c.moveTo(i*64,256);c.lineTo(i*64+32,256);c.lineTo(i*64+288,0);c.lineTo(i*64+256,0);c.fill()}}],
   flyer:[512,0,192,256,()=>{fill('#efe9da',0,0,192,256);fill('#c4362f',10,10,172,58);text('求人募集',96,40,38,'#fff');text('時給1500円',96,100,32,'#222',170);small(18,132,150,5);for(let i=0;i<6;i++)fill('#b9b3a4',i*32+30,212,2,44)}],
   gig:[704,0,192,256,()=>{const s=c.createLinearGradient(0,0,192,256);s.addColorStop(0,'#1e2a6b');s.addColorStop(.6,'#c7386d');s.addColorStop(1,'#f0a03c');c.fillStyle=s;c.fillRect(0,0,192,256);c.fillStyle='#fbe9c0';c.beginPath();c.arc(96,118,48,0,7);c.fill();text('夜光',96,120,64,'#1a1434');text('LIVE 12.24',96,206,30,'#fff',170);text('港ホール',96,236,20,'#fff')}],
   lost:[896,0,192,256,()=>{fill('#f4f2ea',0,0,192,256);text('猫を探しています',96,24,22,'#b3202a',176);fill('#9fb0b5',26,44,140,112);c.fillStyle='#3a2f2a';c.beginPath();c.ellipse(96,122,36,30,0,0,7);c.fill();c.beginPath();c.arc(96,86,22,0,7);c.moveTo(76,78);c.lineTo(80,54);c.lineTo(94,68);c.moveTo(116,78);c.lineTo(112,54);c.lineTo(98,68);c.fill();small(20,176,152,4);text('045-000-0000',96,240,20,'#222')}],
   smoke:[1088,0,256,256,()=>{fill('#f3f3ef',0,0,256,256);fill('#444',62,112,120,20);fill('#e08a3a',182,112,16,20);c.strokeStyle='#c8232c';c.lineWidth=20;c.beginPath();c.arc(128,120,84,0,7);c.moveTo(70,62);c.lineTo(186,178);c.stroke();text('禁煙',128,230,36,'#c8232c')}],
   volt:[1344,0,256,256,()=>{fill('#e6bd18',0,0,256,256);c.fillStyle='#16161a';c.beginPath();c.moveTo(128,18);c.lineTo(222,176);c.lineTo(34,176);c.fill();c.fillStyle='#e6bd18';c.beginPath();c.moveTo(140,60);c.lineTo(104,120);c.lineTo(126,120);c.lineTo(114,164);c.lineTo(154,104);c.lineTo(132,104);c.fill();text('高電圧 危険',128,214,40,'#16161a',236)}],
   notice:[1600,0,384,256,()=>{fill('#f1f1ec',0,0,384,256);fill('#2467a8',0,0,384,62);text('お知らせ',192,33,42,'#fff');small(26,92,330,9)}],
   park:[256,256,256,256,()=>{fill('#f3f3ef',0,0,256,256);fill('#c8232c',0,0,256,86);text('駐輪禁止',128,45,56,'#fff',240);text('NO PARKING',128,122,34,'#c8232c',236);small(28,158,200,6)}],
   hours:[512,256,192,256,()=>{fill('#17191e',0,0,192,256);text('営業中',96,46,50,'#f3e9cf');text('OPEN',96,92,30,'#d9a441');text('17:00 — 02:00',96,140,24,'#f3e9cf');small(30,176,132,4,'#8c8778')}],
   maker:[704,256,384,128,()=>{fill('#e4e5e0',0,0,384,128);text('港電機',104,44,48,'#28486e');small(212,22,150,6);text('AC 200V  50/60Hz',118,98,20,'#444',200)}],
   recycle:[1088,256,256,256,()=>{fill('#1d7a4c',0,0,256,256);c.strokeStyle='#eef4ef';c.lineWidth=20;for(let i=0;i<3;i++){const a=i*2.094-.9;c.beginPath();c.arc(128,102,58,a,a+1.45);c.stroke();const e=a+1.6;c.fillStyle='#eef4ef';c.beginPath();for(let k=0;k<3;k++)c.lineTo(128+58*Math.cos(e)+24*Math.cos(e+1.57+k*2.094),102+58*Math.sin(e)+24*Math.sin(e+1.57+k*2.094));c.fill()}text('びん・かん',128,212,42,'#eef4ef')}],
   drink:[1344,256,256,256,()=>{const s=c.createLinearGradient(0,0,0,256);s.addColorStop(0,'#c9202c');s.addColorStop(1,'#7c0f1c');c.fillStyle=s;c.fillRect(0,0,256,256);fill('#1a1412',96,60,64,128);fill('#d8b25a',96,82,64,46);text('珈琲',128,106,28,'#1a1412');text('港の一杯',128,30,40,'#fff');text('BLACK',128,222,44,'#fff')}],
   freight:[1600,256,384,256,()=>{c.clearRect(0,0,384,256);text('KANAMI',192,62,88,'#e9e6dc',370,900);text('HRBU 214 706 5',192,142,44,'#e9e6dc',360);small(40,190,240,4,'#e9e6dc')}],
   tag:[704,384,384,256,()=>{c.lineJoin='round';c.lineWidth=20;c.strokeStyle='#14161c';c.font=`italic 900 120px ${SANS}`;c.save();c.translate(192,128);c.rotate(-.1);c.strokeText('波Kaze',0,0,350);c.fillStyle='#56c8d8';c.fillText('波Kaze',0,0,350);c.restore()}],
  };
  LABELS.menu=[256,512,96,512,()=>{fill('#ece2c8',0,0,96,512);down(['焼き鳥','冷や奴','生ビール'][0],48,60,64,'#1c1512');text('三五〇円',48,470,20,'#a3231c')}];LABELS.special=[352,512,96,512,()=>{fill('#e7d9b4',0,0,96,512);down('生ビール',48,60,64,'#a3231c');text('五〇〇円',48,470,20,'#1c1512')}];LABELS.dish=[448,512,96,512,()=>{fill('#ece2c8',0,0,96,512);down('冷や奴',48,60,64,'#1c1512');text('二八〇円',48,470,20,'#a3231c')}];
  c.textAlign='center';c.textBaseline='middle';
  const map=new THREE.CanvasTexture(page);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  const printed=lit({roughness:.62,map,alphaTest:.35,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1},{color:'{float age=fbm(vP.xy*2.1+vP.z*1.7);diffuseColor.rgb*=.72+.42*age;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33)))*vec3(.95,.85,.7),.5*smoothstep(.5,.75,age));}'});
  for(const [name,[x,y,w,h,paint]] of Object.entries(LABELS)){
   c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(x,y);paint();c.restore();
   const plane=new THREE.PlaneGeometry(),uv=plane.attributes.uv;for(let i=0;i<4;i++)uv.setXY(i,(x+uv.getX(i)*w)/2048,1-(y+(1-uv.getY(i))*h)/1024);
   KINDS['label.'+name]=[plane,printed,PRINT,map];
  }
 }

 // Lettering is painted into the atlas the first time a text is used.
 const sheet=document.createElement('canvas');sheet.width=4096;sheet.height=2048;
 const g=sheet.getContext('2d'), cells=new Map(), HUES=[[1,.16,.42],[.1,.85,1],[1,.62,.18],[.35,1,.62],[.68,.36,1],[1,.3,.16],[.95,.9,.72],[.25,.5,1]];
 const AREA={blade:[0,256,1024,1],fascia:[1024,512,128,4],vending:[1536,256,512,1],poster:[1536,256,512,1]}, used={0:0,1024:0,1536:0}, FONT='"Yu Gothic","Hiragino Sans","Noto Sans CJK JP","Noto Sans JP",sans-serif';
 g.textAlign='center';g.textBaseline='middle';
 const css=(c,k=1)=>`rgb(${c.map(v=>Math.round(Math.min(1,v*k)*255))})`;
 const neonText=(text,x,y,px,hue,max)=>{
  g.font=`900 ${px}px ${FONT}`;g.shadowColor=css(hue);g.shadowBlur=26;g.fillStyle=css(hue);
  for(let i=0;i<2;i++)g.fillText(text,x,y,max);
  g.shadowBlur=0;g.fillStyle=css(hue.map(v=>.55+.45*v));g.font=`700 ${px*.985}px ${FONT}`;g.fillText(text,x,y,max);
 };
 const PAINT={
  blade(text,hue,neon,w,h){
   g.fillStyle=neon?'#070910':css(hue,.92);g.fillRect(0,0,w,h);g.strokeStyle=neon?css(hue):'#fff6e0';g.lineWidth=9;g.strokeRect(17,17,w-34,h-34);
   const step=(h-90)/[...text].length;
   [...text].forEach((c,k)=>{const y=45+step*(k+.5),px=Math.min(178,step*.9);c=c==='ー'?'｜':c;
    if(neon)neonText(c,w/2,y,px,hue);else{g.font=`900 ${px}px ${FONT}`;g.fillStyle='#120a10';g.fillText(c,w/2,y)}});
  },
  fascia(text,hue,neon,w,h){
   g.fillStyle=neon?'#090c14':css(hue,.85);g.fillRect(0,0,w,h);
   if(neon)neonText(text,w/2,h/2,76,hue,w-60);
   else{g.fillStyle='#fff8e8';g.fillRect(0,h-13,w,6);g.font=`900 74px ${FONT}`;g.fillStyle=hue[0]+hue[1]>1.4?'#1a1010':'#fff';g.fillText(text,w/2,h/2-2,w-50)}
  },
  vending(text,hue,neon,w,h){
  g.fillStyle='#e9eef2';g.fillRect(0,0,w,h);g.fillStyle='#f4fbff';g.fillRect(18,22,w-36,290);
  for(let r=0;r<3;r++)for(let c=0;c<7;c++){
   const x=26+c*30,y=40+r*94;
   g.fillStyle='#1b2028';g.fillRect(x-4,y+72,30,12);g.fillStyle=(r+c)%4?'#33dd77':'#ff4433';g.fillRect(x+7,y+76,8,4);
  }
  g.fillStyle='#10141b';g.fillRect(28,420,w-56,62);g.fillRect(186,330,44,70);g.fillStyle='#64e0ff';g.fillRect(192,338,32,18);
  g.font=`900 40px ${FONT}`;g.fillStyle='#c01a30';g.fillText(text,98,366,150);
  },
  poster(text,hue,neon,w,h){
  const sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,css(hue,.25));sky.addColorStop(.62,css(hue));sky.addColorStop(1,css([hue[2],hue[0],hue[1]],.6));
  g.fillStyle=sky;g.fillRect(0,0,w,h);g.fillStyle='#fff3d8';g.beginPath();g.arc(w/2,h*.55,72,0,7);g.fill();
  g.fillStyle='#0a0d16';for(let k=0;k<16;k++){const t=34+hashInt(text.codePointAt(0)*31+k)%104;g.fillRect(k*16,h*.8-t,17,t+h*.2)}
  g.font=`900 150px ${FONT}`;g.fillStyle='#fff';g.fillText(text,w/2,108);g.font=`700 24px ${FONT}`;g.fillText('CYBER HARBOR 2126',w/2,h-34,w-24);
  },
 };
 const cell=(kind,text,hue,neon)=>{
  const key=[kind,text,hue,neon].join('|');
  if(!cells.has(key)){
   const [top,w,h,rows]=AREA[kind],i=used[top]++,columns=4096/w;
   if(i>=columns*rows)throw Error(`No room left for another ${kind} text: ${text}`);
   const x=i%columns*w,y=top+Math.floor(i/columns)*h;
   g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x,y);PAINT[kind](text,hue,neon,w,h);g.restore();
   cells.set(key,[x/4096,1-(y+h)/2048,w/4096,h/2048]);atlas.needsUpdate=true;
  }
  return cells.get(key);
 };
 const atlas=new THREE.CanvasTexture(sheet);atlas.colorSpace=THREE.SRGBColorSpace;atlas.anisotropy=8;
 const signMat=new THREE.MeshBasicMaterial({map:atlas});
 signMat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,U);
  shader.vertexShader='attribute vec4 aCell;attribute vec3 aData;varying vec3 vData;varying vec2 vQuad;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=aCell.xy+uv*aCell.zw;vData=aData;vQuad=uv;');
  shader.fragmentShader='uniform float uTime,uNeon;varying vec3 vData;varying vec2 vQuad;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float n=fract(sin(floor(uTime*14.)*12.9+vData.x*78.)*43758.5),flick=vData.x>.93?mix(.25,1.,step(.35,n)):1.-.05*n;
   if(vData.z>.5){float sweep=fract(vQuad.y+uTime*.11+vData.x);
    diffuseColor.rgb*=(.72+.28*sin(vQuad.y*420.))*(1.+.7*smoothstep(.94,1.,sweep));}
   diffuseColor.rgb*=vData.y*flick*(.3+.7*uNeon);`);
 };
 // The ground floor is a mesh of its own: only its glass can open, so the walls above keep the early depth test.
 const [groundMat,shellMat]=[true,false].map(ground=>lit({roughness:.75},{
  vertex:'attribute vec4 aSize;attribute vec4 aLook;varying vec4 vSize,vLook;varying vec3 vL,vFace,vEye,vOut;',
  begin:`float cut=4.2/aSize.y;transformed.y=${ground?'position.y*cut':'mix(cut,1.,position.y)'};vSize=aSize;vL=transformed*aSize.xyz;vFace=normal;vLook=aLook;
   {mat3 turn=mat3(normalize(instanceMatrix[0].xyz),normalize(instanceMatrix[1].xyz),normalize(instanceMatrix[2].xyz));
    vEye=((modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz-cameraPosition)*turn;vOut=turn*normal;}`,
  header:`varying vec4 vSize,vLook;varying vec3 vL,vFace,vEye,vOut;uniform sampler2D uLook;uniform float uOpen;
   vec3 lampHue(float k){return k<.5?vec3(1.,.68,.38):k<.72?vec3(1.,.88,.7):k<.93?vec3(.62,.84,1.):vec3(1.,.3,.68);}`,
  color:`vec3 fGlow=vec3(0.),fBend=vec3(0.);float fRough=.8,fBump=0.;
  if(vFace.y<.5){
   bool alongZ=abs(vFace.x)>.5,shop=${ground};
   float len=alongZ?vSize.z:vSize.x,u=(alongZ?vL.z:vL.x)+len*.5,faceId=dot(vFace,vec3(1.,0.,2.))+3.,style=floor(vLook.y+.5);
   int side=(vFace.z>.5?0:vFace.z<-.5?1:vFace.x>.5?2:3)*16,home=int(vLook.x+.5),wall=int(texelFetch(uLook,ivec2(side+15,home),0).r*255.+.5);
   float fh=shop?4.2:3.4,row=shop?0.:1.+floor((vL.y-4.2)/3.4),y=shop?vL.y:mod(vL.y-4.2,3.4);
   float want=shop?3.6:style<1.?1.9:style<2.?3.1:style<3.?1.35:2.7,pw=len/max(1.,floor(len/want+.3)),col=floor(u/pw);
   ivec4 stock=ivec4(texelFetch(uLook,ivec2(side+int(clamp(col,0.,14.)),home),0)*255.+.5);bool counter=(stock.g&2)>0,clerk=(stock.g&4)>0,lampsOn=(stock.g&8)>0;
   vec2 f=vec2(u-col*pw,y),lo=shop?vec2(.2,.3):style<1.?vec2(.42,.95):style<2.?vec2(.05,1.):style<3.?vec2(.06,.3):vec2(.35,.25);
   vec2 hi=vec2(pw-lo.x,shop?3.05:style==2.?3.2:2.6);
   vec3 V=normalize(vEye),D=vec3(alongZ?V.z:V.x,V.y,max(.03,-dot(V,vFace)));
   float px=max(fwidth(u),fwidth(vL.y)),far=smoothstep(.12,.5,px);
   vec2 wob=(vec2(noise(vec2(u,vL.y)*46.),noise(vec2(u,vL.y)*46.+40.))-.5)*(wall==1?.007:0.);vec2 rate=wall==3?vec2(9.,18.):vec2(4.3,11.5);float ty=(vL.y+wob.y)*rate.y;
   vec2 tile=vec2((u+wob.x)*rate.x+(wall==1?.5*mod(floor(ty),2.):0.),ty),tf=fract(tile);float bh=hash(floor(tile));
   float joint=smoothstep(.02,.02+.09+fwidth(ty)*.5,min(min(tf.x,1.-tf.x)*rate.y/rate.x,min(tf.y,1.-tf.y))),streak=fbm(vec2(u*1.7,vL.y*.09)+vSize.w*40.);
   bool brick=wall==1||wall==3,panels=wall==2;Skin sk=skin(vP,vOut,wall==4?2.:panels?1.:0.,wall==4?.4:.55),fine=skin(vP+3.7,vOut,0.,1.9);
   sk.bend+=fine.bend*.8;sk.tone*=.35+.65*dot(fine.tone,vec3(.33));sk.rough=mix(sk.rough,fine.rough,.4);
   vec2 panel=vec2(u,vL.y+.8)/vec2(1.7,1.133),pf=min(fract(panel),1.-fract(panel))*vec2(1.7,1.133);
   float groove=smoothstep(.004,.018,min(pf.x,pf.y)),bolt=1.-smoothstep(.012,.022,length(pf-vec2(.16,.16)));
   float cut=brick?joint:panels?groove:1.;
   vec3 laid=diffuseColor.rgb*(wall==3?vec3(.85+.3*bh):!brick&&!panels?vec3(.9+.2*noise(vec2(u,vL.y)*.7)):brick?(.62+.6*bh)*mix(vec3(1.),vec3(1.25,.82,.68),step(.55,fract(bh*7.3))*.6)*(bh>.93?.45:1.):vec3(.92+.16*hash(floor(panel))));
   vec3 mortar=brick?vec3(dot(diffuseColor.rgb,vec3(.33)))*.95:diffuseColor.rgb*.4;
   diffuseColor.rgb=mix(mix(mortar,laid,cut),diffuseColor.rgb*.9,smoothstep(.05,.16,px))*mix(1.,.45+1.2*streak,vLook.w);
   diffuseColor.rgb*=1.-.5*vLook.w*(1.-smoothstep(0.,.8,vL.y+.4*streak));
   diffuseColor.rgb*=mix(vec3(dot(sk.tone,vec3(.33))),sk.tone,.5)*(1.-.45*bolt*float(panels)*(1.-far));
   // Water marks hang below every sill line and rust seeps from the fixings.
   float drip=smoothstep(.5,.78,noise(vec2(u*5.,floor(vL.y/3.4))))*smoothstep(3.4,.6,y)*.5*vLook.w;diffuseColor.rgb*=1.-drip;
   fBump=(cut*(brick?.0055+.002*bh:.009)-bolt*.004*float(panels))*(1.-far);fBend=sk.bend*1.5;
   fRough=mix((wall==3?.25:wall==4?.4:.62)+.3*sk.rough,.3,uWet*smoothstep(.45,.75,streak));
   if((shop?(stock.g&1)>0:style<4.)&&f.x>lo.x&&f.x<hi.x&&f.y>lo.y&&f.y<hi.y&&vL.y<vSize.y-1.){
    vec2 r=f+D.xy/D.z*(shop?.12:.2);
    if(r.x<lo.x||r.x>hi.x||r.y<lo.y||r.y>hi.y)diffuseColor.rgb*=.5;
    else{
     vec2 edge=min(r-lo,hi-r);float mid=abs(r.x-pw*.5);
     if(min(edge.x,edge.y)<.055||(style>0.&&mid<.03)){diffuseColor.rgb=vec3(.05,.055,.065);fRough=.35;fBump=.02*smoothstep(0.,.02,min(edge.x,edge.y));}
     else{
      ${ground?'if(shop&&(stock.g&32)>0&&hash(gl_FragCoord.xy+floor(fract(uTime)*61.))<smoothstep(uOpen,uOpen-5.,distance(vP,cameraPosition)))discard;':''} // Near the eye the real room shows through.
      vec2 id=vec2(col+faceId*31.,row)+floor(vSize.w*977.);
      float h=hash(id),h2=shop?float(stock.a)/255.:hash(id+71.),on=shop?float((stock.g&16)>0):step(h,vLook.z);
      vec3 room=vec3(pw,fh,shop?float(stock.b)/20.:3.6),pos=vec3(r,0.),t3=(step(0.,D)*room-pos)/(D+sign(D)*1e-4),hue=shop?mix(lampHue(h2*.9),vec3(1.),.35):lampHue(h2);
      float t=min(t3.x,min(t3.y,t3.z));vec3 hit=pos+D*t;
      float depth=hit.z/room.z,lampStrip=step(abs(fract(hit.x/room.x*2.)-.5),.16)*step(abs(fract(depth*2.)-.5),.36);
      vec3 inside=t==t3.y?(D.y>0.?vec3(.3)+lampStrip*3.4:vec3(.2,.16,.13)*(.8+.2*step(.5,fract(floor(hit.x*2.)*.5+floor(hit.z*2.)*.5)))):vec3(.34);
      float trade=float(stock.r)-1.;
      if(shop&&t!=t3.y&&trade<0.)inside=vec3(.36)*(.9+.2*noise(hit.xy+hit.z));
      else if(shop&&t!=t3.y){ // Groceries, books or a wood-panelled diner.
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
       if(shop&&counter&&q.y<1.02&&abs(q.x-room.x*.5)<room.x*.36){ // Counter with stools and a clerk behind it.
        vec2 p=vec2(fract(q.x*1.6),q.y);float bevel=smoothstep(.04,.07,min(min(p.x,1.-p.x)*.62,min(p.y-.12,.84-p.y)));
        inside=q.y>.94?vec3(.42,.3,.18)*(.8+.4*noise(q.xy*vec2(6.,60.))):vec3(.16,.09,.055)*(.55+.45*bevel)*(.8+.35*noise(q.xy*vec2(30.,2.)))*(.55+.5*q.y);
       }else if(shop){
        vec2 c=q.xy-vec2(room.x*(.35+.3*h2),1.52),f=c/vec2(.088,.12),k=q.xy-vec2(room.x*(.35+.3*h2)+.5,1.02);
        float a=abs(c.x),turn=.62+.45*sqrt(max(0.,1.-pow(c.x/.2,2.))),shoulder=.215-.15*smoothstep(-.24,-.13,c.y);vec3 skinC=mix(vec3(.5,.33,.24),vec3(.3,.18,.12),h);
        if(clerk&&(length(f)<1.||(length((f-vec2(0.,.22))/vec2(1.16,1.05))<1.&&c.y>-.02))){ // Face under a hairline or a cook's cap.
         float brow=step(abs(c.y-.032),.005)*step(abs(a-.036),.018),eye=step(length((vec2(a,c.y)-vec2(.036,.008))/vec2(.013,.007)),1.),lips=step(length((c-vec2(0.,-.062))/vec2(.026,.006)),1.);
         inside=skinC*(.6+.5*sqrt(max(0.,1.-f.x*f.x)))*(1.-.2*step(a,.012)*step(abs(c.y+.022),.02));
         inside=mix(inside,vec3(.025),max(brow*.8,eye));inside=mix(inside,vec3(.3,.1,.08),lips*.7);
         if(c.y>.055+.03*sin(c.x*30.+h*9.)||a>.082)inside=trade==2.?vec3(.55):vec3(.035,.025,.02)*(.7+.8*noise(c*vec2(160.,30.)));
        }else if(clerk&&a<.045&&c.y<-.09&&c.y>-.16)inside=skinC*.55;
        else if(clerk&&a<shoulder&&c.y<-.13){ // Shirt, apron bib with straps, folds.
         vec3 shirt=h2<.4?vec3(.5,.48,.44):h2<.7?vec3(.1,.14,.22):vec3(.3,.07,.06);
         bool bib=(a<.1&&c.y<-.25)||abs(a-.085)<.012;
         inside=(bib?vec3(.05,.07,.06):shirt)*turn*(.82+.3*noise(c*vec2(16.,9.)+h*7.))*(1.-.5*step(abs(a-.145),.004)*step(c.y,-.22));
        }else if(counter&&k.y>0.&&k.y<.3&&abs(k.x)<.17)inside=k.y<.09?vec3(.05):abs(k.x)<.15&&k.y>.11&&k.y<.28?vec3(.16,.42,.5)*(.6+.6*step(.5,fract(k.y*22.))):vec3(.09); // Till.
        else if(counter&&k.x>.3&&k.x<1.&&k.y>0.&&k.y<.1+.16*hash(vec2(floor(k.x*9.),id.x)))inside=mix(vec3(.45,.4,.3),vec3(.3,.1,.07),hash(vec2(floor(k.x*9.),id.y)))*(.5+.6*sin(fract(k.x*9.)*3.14));
        vec2 l=vec2((fract(q.x/1.3)-.5)*1.3,q.y-2.42);
        if(lampsOn&&abs(l.x)<.006&&l.y>.1)inside=vec3(.02);
        if(lampsOn&&l.y>0.&&l.y<.14&&abs(l.x)<.2-1.1*l.y)inside=vec3(.04,.05,.05)*(1.+3.*smoothstep(.05,.0,l.y));
        if(lampsOn&&l.y<=0.&&l.y>-.035&&abs(l.x)<.11)inside=vec3(4.,3.,1.8);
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
  rough:'roughnessFactor=fRough;',normal:'normal=relief(normalize(normal+(viewMatrix*vec4(fBend,0.)).xyz),-vViewPosition,fBump);',emissive:'totalEmissiveRadiance+=fGlow*(.7+.3*uNeon);',
 }));

 // The pen draws in the frame of the current object. Mirroring conjugates the matrix, so lettering stays readable.
 const F=new THREE.Matrix4(), L=new THREE.Matrix4(), M=new THREE.Matrix4(), Q=new THREE.Quaternion(), E=new THREE.Euler(), A=new THREE.Vector3(), B=new THREE.Vector3(), ONE=new THREE.Vector3(1,1,1), UP=new THREE.Vector3(0,1,0);
 let bins, pools=new Map(), signs, shells, rooms, sets, folk, set=null, room=null, flip=false;
 const settle=()=>{M.multiplyMatrices(F,L);if(flip)for(const i of [1,2,4,8,12])M.elements[i]*=-1;return M};
 const add=(kind,color,detail=true)=>{
  settle();
  if(!KINDS[kind])throw Error('Unknown shape '+kind);
  const item=[M.clone(),new THREE.Color(...(Array.isArray(color)?color:[color]))];
  if(set){
   const indoors=room!==null&&!KINDS[kind][1].isMeshBasicMaterial;if(indoors)item[0].elements[3]=room;
   set.items.push([kind+(indoors?'|in':''),item]);return;
  }
  const key=[kind,Math.floor(M.elements[12]/45),Math.floor((M.elements[14]+100)/67),detail].join('|');
  if(!bins.has(key))bins.set(key,{kind,detail,items:[]});
  bins.get(key).items.push(item);
 };
 const spot=(x,y,z)=>{L.makeTranslation(x,y,z);const e=settle().elements;return [e[12],e[13],e[14]]};
 // Leaf fans: thin curved blades around a stem, shared by planters and street trees.
 const foliage=(x,y,z,r)=>{for(let k=0;k<70;k++){
  const a=k*2.4,v=2*pen.rnd()-1,q=r*Math.cbrt(pen.rnd()),u=Math.sqrt(1-v*v),l=.12+.09*pen.rnd();
  L.compose(A.set(x+Math.cos(a)*u*q,y+v*q*.75,z+Math.sin(a)*u*q),Q.setFromEuler(E.set(pen.rnd()*6.3,pen.rnd()*6.3,pen.rnd()*6.3)),B.set(l*.6,l,l*.6));add('leaf',pen.pick([0x1d3f24,0x2a4d28,0x17331f,0x3d5a2a]));
 }};
 const plant=(x,y,z,r)=>{for(let k=0;k<22;k++){
  const a=k*2.4,tilt=.25+.95*pen.rnd(),l=r*(.7+.6*pen.rnd());
  L.compose(A.set(x+Math.cos(a)*r*.25,y,z+Math.sin(a)*r*.2),Q.setFromEuler(E.set(tilt*Math.sin(a),a,-tilt*Math.cos(a),'XZY')),B.set(l*.3,l,l*.3));E.order='XYZ';add('leaf',pen.pick([0x2c6a38,0x3f7d3a,0x1f5233,0x5a8a3a]));
 }};
 const pen={
  rnd:Math.random,range:(a,b)=>a+pen.rnd()*(b-a),pick:list=>list[Math.floor(pen.rnd()*list.length)],plant,foliage,
  at(x,y,z,turn,body){const keep=F.clone();F.multiply(L.compose(A.set(x,y,z),Q.setFromEuler(E.set(0,turn,0)),ONE));body();F.copy(keep)},
  scale(s,body){const keep=F.clone();F.multiply(L.makeScale(s,s,s));body();F.copy(keep)},
  draw(thing){
   const keep=pen.rnd;pen.rnd=lehmer(thing.seed*48271%2147483647||1);
   pen.at(thing.x,thing.lift,thing.z,thing.turn,()=>{thing.draw(pen);for(const part of thing.parts)pen.draw(part)});pen.rnd=keep;
  },
  block(kind,x,y,z,w,h,d,color,{ry=0,rz=0,pitch=0,detail=true}={}){L.compose(A.set(x,y,z),Q.setFromEuler(E.set(pitch,ry,rz)),B.set(w,h,d));add(kind,color,detail)},
  seg(a,b,r,color){A.set(...a);B.set(...b);const length=A.distanceTo(B);L.compose(A.clone().add(B).multiplyScalar(.5),Q.setFromUnitVectors(UP,B.clone().sub(A).normalize()),new THREE.Vector3(r,length,r));add('tube',color)},
  wire(a,b,sag,r=.025){const at=t=>a.map((v,i)=>v+(b[i]-v)*t-(i===1?sag*4*t*(1-t):0));for(let i=0;i<8;i++)pen.seg(at(i/8),at((i+1)/8),r,0x0b0d12)},
  // Everything drawn by body stands in one room: x across, z from the glass inwards (negative), y from the floor.
  room(x,width,depth,hue,on,body){
   const [px,py,pz]=spot(x,0,0),e=M.elements;room=rooms.length/12;
   rooms.push(px,py,pz,Math.atan2(e[8],e[10]),...hue.map(c=>c*on),width,depth,0,0,0);
   pen.nearby(x,-depth/2,()=>pen.at(x,0,0,0,body));room=null;
  },
  nearby(x,z,body){set={at:new THREE.Vector3(...spot(x,2,z)),items:[],people:[]};sets.push(set);body();set=null}, // Drawn only while the eye is close and looking this way.
  light(x,y,z,color,power,radius=11){if(room===null&&!flip)lights.push([...spot(x,y,z),...color.map(c=>c*power*1.7),radius])},
  lamp(x,y,z){if(room===null)lamps.push(spot(x,y,z))}, // A place for one of the shadow-casting spots.
  person(look,pose){ // Stands at the origin of the current object, looking along +z.
   L.identity();const matrix=settle().clone(),k=room===null?null:rooms.slice(room*12+4,room*12+7).map(c=>c*1.5);(set?set.people:folk).push([look,matrix,pose,k]);
  },
  label(name,x,y,z,w,h,options){pen.block('label.'+name,x,y,z,w,h,1,0xffffff,options)},
  solid(w,d,x=0,z=0){if(room!==null)return;const [px,,pz]=spot(x,0,z),e=M.elements;obstacles.push([px,pz,w/2,d/2,e[0],e[2]])},
  sign(kind,text,x,y,z,w,h,{color,neon=false,ry=0,power=1,screen=0,glow=1}){
   const uv=cell(kind,text,color,neon);L.compose(A.set(x,y,z),Q.setFromEuler(E.set(0,ry,0)),B.set(w,h,1));
   signs.push({matrix:settle().clone(),uv,data:[pen.rnd(),power,screen]});
   if(glow)pen.light(x+Math.sin(ry)*.9,y,z+Math.cos(ry)*.9,color,glow*Math.min(3.2,.5+w*h*.28),7+Math.min(9,w*h*.6));
  },
  shell(house){
   const {width:w,height:h,depth:d}=house, look=['sash','ribbon','tall','slider'].indexOf(house.windows), row=new Uint8Array(256);
   // Shader faces are +z, -z, +x, -x with bays counted along +x or +z; mirroring swaps the ends.
   [[house.front,0,flip],[house.back,1,!flip],[house.right,flip?3:2,true],[house.left,flip?2:3,false]].forEach(([side,face,backwards])=>{
    const wall=WALLS.indexOf(side.wall??house.wall),n=side.bays;
    if(wall<0)throw Error(`Unknown wall material "${side.wall??house.wall}"; use ${WALLS.join(', ')}`);
    row[(face*16+15)*4]=wall;
    for(let i=0;i<Math.min(n,15);i++){
     const shop=side.shopAt(i);if(!shop)continue;
     const goods=GOODS.indexOf(shop.goods);if(goods<0)throw Error(`Unknown goods "${shop.goods}"; use ${GOODS.join(', ')}`);
     row.set([goods,1+2*shop.counter+4*shop.clerk+8*shop.lamps+16*shop.lit+32*(!side.blind&&!house.distant),Math.round(side.roomDepth*20),Math.round(side.tone(i)*255)],(face*16+(backwards?n-1-i:i))*4);
    }
   });
   L.makeScale(w,h,d);shells.push({matrix:settle().clone(),size:[w,h,d,pen.rnd()],look:[shells.length,look<0?4:look,house.lit,house.dirt],row,color:new THREE.Color(house.color)});
  },
 };

 const attribute=(array,size)=>new THREE.InstancedBufferAttribute(new Float32Array(array),size);
 const tint=(mesh,items)=>items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
 // Redraws every object after an edit. Materials stay, so nothing is recompiled.
 function rebuild(){
  for(const mesh of root.children){mesh.dispose();if(mesh.userData.own)mesh.geometry.dispose()}
  root.clear();bins=new Map();signs=[];shells=[];rooms=[];sets=[];folk=[];pools.clear();
  for(const list of [lights,obstacles,lamps,chunks])list.length=0;
  for(flip of mirrored?[false,true]:[false])for(const thing of things){F.makeTranslation(0,WALK,0);pen.draw(thing)}
  U.uRooms.value?.dispose();U.uRooms.value=new THREE.DataTexture(new Float32Array(rooms.length?rooms:12),3,Math.max(1,rooms.length/12),THREE.RGBAFormat,THREE.FloatType);U.uRooms.value.needsUpdate=true;
  const totals=new Map();for(const {items} of sets)for(const [key] of items)totals.set(key,(totals.get(key)??0)+1);
  for(const [key,total] of totals){ // One mesh per shape, refilled every frame from the rooms in view.
   const [kind,indoors]=key.split('|'),[geometry,street,surface=PLAIN,map]=KINDS[kind];
   const mesh=new THREE.InstancedMesh(geometry,indoors?inside(geometry.attributes.color||surface!==PLAIN?surface:BARE,map):street,total);
   mesh.setColorAt(0,new THREE.Color());mesh.count=0;mesh.frustumCulled=false;mesh.layers.set(DETAIL);
   for(const a of [mesh.instanceMatrix,mesh.instanceColor])a.setUsage(THREE.DynamicDrawUsage);
   pools.set(key,mesh);root.add(mesh);
  }
  for(const s of sets)s.items=s.items.map(([key,item])=>[pools.get(key),...item]);
  for(const {kind,detail,items} of bins.values()){
   const [geometry,material]=KINDS[kind], mesh=new THREE.InstancedMesh(geometry,material,items.length);
   tint(mesh,items);mesh.computeBoundingSphere();
   mesh.castShadow=mesh.receiveShadow=!material.isMeshBasicMaterial;
   if(detail){mesh.layers.set(DETAIL);mesh.userData.reach=geometry.attributes.position.count>1500?48:85;chunks.push(mesh)}
   root.add(mesh);
  }
  if(shells.length){
   const geometry=BOX.clone().translate(0,.5,0), rows=new Uint8Array(shells.length*256);
   geometry.setAttribute('aSize',attribute(shells.flatMap(s=>s.size),4));geometry.setAttribute('aLook',attribute(shells.flatMap(s=>s.look),4));
   shells.forEach((s,i)=>rows.set(s.row,i*256));
   U.uLook.value?.dispose();U.uLook.value=new THREE.DataTexture(rows,64,shells.length);U.uLook.value.needsUpdate=true;
   for(const material of [groundMat,shellMat]){
    const mesh=new THREE.InstancedMesh(geometry,material,shells.length);
    tint(mesh,shells.map(s=>[s.matrix,s.color]));mesh.userData.own=true;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
   }
  }
  if(signs.length){
   const geometry=new THREE.PlaneGeometry();
   geometry.setAttribute('aCell',attribute(signs.flatMap(s=>s.uv),4));geometry.setAttribute('aData',attribute(signs.flatMap(s=>s.data),3));
   const mesh=new THREE.InstancedMesh(geometry,signMat,signs.length);
   signs.forEach((s,i)=>mesh.setMatrixAt(i,s.matrix));mesh.userData.own=true;mesh.frustumCulled=false;root.add(mesh);
  }
  // Bake every sign, shop and lamp into one half-float irradiance volume.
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
  U.uVol.value?.dispose();U.uVol.value=volume;
 }
 const world={
  U,lit,reach,people,KINDS,tint,lamps,chunks,things,root,rebuild,ground:[],
  add(...list){things.push(...list);return list.length>1?list:list[0]},
  remove(thing){const i=things.indexOf(thing);if(i>=0)things.splice(i,1)},
  blocked:(x,z)=>obstacles.some(([a,b,w,d,c,s])=>{const dx=x-a,dz=z-b;return Math.abs(dx*c+dz*s)<w&&Math.abs(dz*c-dx*s)<d}),
  update,daylight:k=>daylight(k),now:()=>now,key:()=>({sun,tone}),
 };

 // One key light gives every object a shape: the moon at night, a low sun along the avenue at dusk. Its shadow box follows the eye.
 const NIGHT={sun:[.34,.46,.75],from:[-.42,.78,.46],sky:[.22,.32,.6],earth:[.05,.035,.06],top:[.0025,.005,.014],low:[.012,.013,.03],neon:1,fall:1,air:.0015,exposure:1,lamp:1,fog:.0026};
 const DUSK={sun:[11.5,6.6,3.3],from:[.8,.6,.17],sky:[1.75,1.9,2.35],earth:[1.15,.82,.62],top:[.13,.25,.5],low:[1.15,.62,.34],neon:.5,fall:0,air:.009,exposure:.86,lamp:.25,fog:.0021};
 const now=structuredClone(NIGHT), sun=new THREE.DirectionalLight(0xffffff,1), dome=new THREE.HemisphereLight(0xffffff,0xffffff,1), HALF=62;
 sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);Object.assign(sun.shadow.camera,{left:-HALF,right:HALF,top:HALF,bottom:-HALF,near:1,far:420});
 sun.shadow.autoUpdate=false;sun.shadow.bias=-.0004;sun.shadow.normalBias=.045;sun.shadow.camera.layers.enable(DETAIL);scene.add(sun,sun.target,dome);
 const tone={uTop:{value:new THREE.Vector3()},uLow:{value:new THREE.Vector3()},uSun:{value:new THREE.Vector3()},uSunColor:{value:new THREE.Vector3()},uTime:U.uTime};
 const sky=new THREE.Mesh(new THREE.SphereGeometry(940,48,24),new THREE.ShaderMaterial({uniforms:tone,side:THREE.BackSide,depthWrite:false,
  vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec3 uTop,uLow,uSun,uSunColor;uniform float uTime;varying vec3 v;${NOISE}
   void main(){vec3 d=normalize(v);float up=max(d.y,0.),s=max(dot(d,uSun),0.);vec3 c=mix(uLow,uTop,1.-exp(-up*3.6));
    vec2 p=d.xz/(d.y+.16);float cloud=smoothstep(.46,.78,fbm(p*1.3+uTime*.004)+.22*fbm(p*5.+3.)-.08)*smoothstep(.02,.22,d.y);
    c=mix(c,uLow*.75+uSunColor*(.016+.07*pow(s,5.)),cloud*.75);
    c+=uSunColor*(.045*pow(s,7.)+.16*pow(s,90.)+6.*smoothstep(.99985,.99995,s));gl_FragColor=vec4(c,1.);}`}));
 sky.renderOrder=-1;sky.frustumCulled=false;scene.add(sky);scene.fog??=new THREE.FogExp2(0,.0026);
 // k runs from night (0) to dusk (1).
 function daylight(k){
  for(const key in now)now[key]=Array.isArray(now[key])?NIGHT[key].map((a,i)=>a+(DUSK[key][i]-a)*k):NIGHT[key]+(DUSK[key]-NIGHT[key])*k;
  sun.color.setRGB(...now.sun);dome.color.setRGB(...now.sky);dome.groundColor.setRGB(...now.earth);
  tone.uTop.value.set(...now.top);tone.uLow.value.set(...now.low);tone.uSun.value.set(...now.from).normalize();tone.uSunColor.value.set(...now.sun);
  scene.fog.color.setRGB(...now.low);scene.fog.density=now.fog;U.uNeon.value=now.neon;U.uFall.value=now.fall;
 }
 daylight(0);
 const right=new THREE.Vector3(), upward=new THREE.Vector3();
 function aim(){ // Whole-texel steps keep shadow edges still while walking.
  const d=tone.uSun.value,texel=2*HALF/4096;right.set(0,1,0).cross(d).normalize();upward.crossVectors(d,right);
  const a=Math.round(eye.dot(right)/texel)*texel,b=Math.round(eye.dot(upward)/texel)*texel,c=eye.dot(d);
  sun.target.position.set(0,0,0).addScaledVector(right,a).addScaledVector(upward,b).addScaledVector(d,c);sun.position.copy(sun.target.position).addScaledVector(d,230);
  sun.target.updateMatrixWorld();
 }
 // Four real shadow-casting spots follow the nearest lamps; their weight fades to zero before a lamp is swapped out.
 const spots=Array.from({length:4},()=>{
  const s=new THREE.SpotLight(0xffc68c,0,19,1.12,.65,1.6);
  s.castShadow=true;s.shadow.autoUpdate=false;s.shadow.mapSize.set(1024,1024);s.shadow.camera.near=.3;s.shadow.bias=-.0015;s.shadow.normalBias=.03;s.shadow.camera.layers.enable(DETAIL);
  scene.add(s,s.target);return s;
 });
 let odd=false;
 const eye=new THREE.Vector3(), sphere=new THREE.Sphere();
 const frustum=new THREE.Frustum(), project=new THREE.Matrix4();
 function furnish(cam){
  for(const mesh of pools.values())mesh.count=0;
  if(cam)frustum.setFromProjectionMatrix(project.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  for(const person of folk)people.put(...person);
  for(const {at,items,people:inside} of sets){
   if(at.distanceTo(eye)>reach+4||cam&&!frustum.intersectsSphere(sphere.set(at,4.2)))continue;
   for(const person of inside)people.put(...person);
   for(const [mesh,matrix,color] of items){matrix.toArray(mesh.instanceMatrix.array,mesh.count*16);color.toArray(mesh.instanceColor.array,mesh.count++*3)}
  }
  for(const mesh of pools.values()){
   if(!(mesh.visible=mesh.count>0))continue;
   for(const a of [mesh.instanceMatrix,mesh.instanceColor]){a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true}
  }
 }
 function update(time,position,cam){
  U.uTime.value=time;eye.copy(position);sky.position.copy(eye);aim();odd=!odd;sun.shadow.needsUpdate=!odd||!time; // Sun and lamps redraw their shadows on alternate frames.
  const sorted=lamps.map(l=>[Math.hypot(l[0]-eye.x,l[2]-eye.z),l]).sort((a,b)=>a[0]-b[0]),edge=Math.min(60,sorted[4]?.[0]??60);
  spots.forEach((s,i)=>{
   if(!sorted[i]){s.intensity=0;return}
   const [d,[x,y,z]]=sorted[i];
   s.position.set(x,y,z);s.target.position.set(x,STREET,z);s.intensity=150*now.lamp*Math.min(1,Math.max(0,(edge-d)/6));s.shadow.needsUpdate=s.intensity>0&&(odd||!time); // Never hide a light: a new light count recompiles every material.
  });
  furnish(cam);people.draw(eye,cam);
  for(const mesh of chunks){sphere.copy(mesh.boundingSphere);mesh.visible=sphere.distanceToPoint(eye)<mesh.userData.reach}
 }
 return world;
}
function hashInt(n){n=Math.imul(n^n>>>15,2246822519);return (n^n>>>13)>>>0}
