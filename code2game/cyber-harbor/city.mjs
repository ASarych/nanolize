// The harbor district: places objects from objects.mjs on a street grid. Both banks mirror one layout in x.
import * as THREE from 'three';
import {kit,lehmer,STREET,WALK} from './kit.mjs';
import {House,Shop,Thing,Sign,BladeSign,Billboard,Awning,Canopy,Door,Shutter,Aircon,Balcony,Drainpipe,Duct,Meter,Label,Person,Lanterns,Vending,Stack,Planter,MenuBoard,Bicycle,Bollard,GuardRail,
 StreetLamp,PowerPole,Tree,TrafficLight,Container,WaterTank,Chiller,Antenna,RoofRoom,WINDOW_STYLES} from './objects.mjs';

const FRONT=9, AVENUE=5.3;
const PARCELS=[[187,208],[217,253],[262,298],[307,343],[352,388]], ROWS=[[AVENUE,33.5],[39.5,63.5],[69.5,93.5]], CROSS=[212.5,257.5,302.5,347.5,392.5];
export const roadY=x=>10-(10-STREET)*Math.max(0,Math.min(1,(Math.abs(x)-180)/10));
const onWalk=(x,z)=>PARCELS.some(([a,b])=>x>a&&x<b)&&ROWS.some(([a,b])=>z>a&&z<b);
export const groundY=(x,z)=>Math.abs(x)<190?roadY(x):onWalk(Math.abs(x),Math.abs(z))?WALK:STREET;

// Wet ground: lane paint, pavers, puddles, rain ripples and blurred planar reflections.
const near=(v,list)=>list.map(c=>`abs(${v}-${c.toFixed(1)})`).reduce((a,b)=>`min(${a},${b})`);
export const wetGround=lit=>lit({color:0xffffff,envMapIntensity:.25},{
  crisp:true,header:'uniform float uFall;uniform sampler2D uRef;uniform mat4 uRefM;uniform float uRefOn;float gPool;vec3 gN;',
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
   n.xz=mix(rough,ripple*.2*uWet*uFall*fine,gPool);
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

const HUES=[[1,.16,.42],[.1,.85,1],[1,.62,.18],[.35,1,.62],[.68,.36,1],[1,.3,.16],[.95,.9,.72],[.25,.5,1]];
// Texts cycle in a fixed order, each with its own colour and lamp type.
const cycle=(texts,stride,look)=>{let i=0;return ()=>{i=(i+stride)%texts.length;return {text:texts[i],...look(i)}}};
const blade=cycle(['電脳酒場','ラーメン','カラオケ','夜間歯科','ホテル港','麻雀荘','喫茶ネオン','質・時計'],3,i=>({color:HUES[i],neon:i%3!==1}));
const board=cycle(['港湾ラーメン','NIGHT MARKET','居酒屋 潮風','薬 24H','古書と珈琲','電子部品','寿司 はまかぜ','HARBOR NOODLE','コインランドリー','串カツ 灯','BAR 波止場','スナック 霧','CYBER HARBOR','弁当 おかもち','修理 MODS','花屋 夜咲'],7,i=>({color:HUES[(i*3+1)%8],neon:i%2===1}));
const poster=cycle(['港','雨','光','夜','波'],2,i=>({color:HUES[(i*2+1)%8]}));

export function city({scene,skins,figures}){
 const world=kit({scene,skins,figures,mirrored:true}), rnd=lehmer(91), pick=a=>a[Math.floor(rnd()*a.length)], range=(a,b)=>a+rnd()*(b-a), chance=p=>rnd()<p;

 // One house of the district: a default House with a random material, windows, stock and fittings.
 function house(x0,x1,z0,z1,floors,{front=1,gable=0,distant=false}={}){
  const width=x1-x0,depth=z1-z0,turn=front>0?0:Math.PI;
  const h=world.add(new House({x:(x0+x1)/2,z:(z0+z1)/2,turn,width,depth,floors,distant,dirt:1,wall:pick(['brick','brick','concrete','concrete','tile','plaster']),
   color:pick([0x4a4d56,0x5a504a,0x3b444f,0x625b58,0x394039,0x4d3f42]),windows:pick(WINDOW_STYLES),trim:'classic',trimColor:pick([0x6d6a66,0x57595f,0x7a7166,0x4b5058])}));
  h.roof.add(new RoofRoom({x:width*.12,z:-depth*.1,width:width*.4,depth:depth*.35}));
  if(chance(.45))h.roof.add(new WaterTank({x:-width*.25,z:depth*.2}));
  if(width>7)h.roof.add(new Chiller({x:width*.02,z:depth*.33}),new Chiller({x:width*.26,z:depth*.33}));
  if(chance(.4))h.roof.add(new Antenna({x:width*.3}));
  if(distant)return;
  const shop=new Shop({goods:pick(['groceries','books','diner']),counter:true,clerk:true,lamps:true}), corner=gable?(gable>0)===(front>0)?h.right:h.left:null;
  for(const side of h.sides){side.shop=shop;for(let i=0;i<side.bays;i++){const bay=side.bay(i);bay.lit=!chance(.06);bay.counter=bay.clerk=i===(side.bays>>1)||chance(.25);if(!bay.counter)bay.lamps=chance(.5);
   if(chance(.3))bay.add(new Person({x:range(-.5,.5),z:range(-2,-1.7),turn:range(-1,1)+(bay.counter?Math.PI:0),busy:chance(.4)})); // A customer.
   if(chance(.3))bay.add(new Planter({x:pick([-1,1])*1.25,z:-.5}));
  }}
  for(const side of [h.left,h.right])side.blind=side!==corner;
  if(corner){
   const height=Math.min(h.height-6,8);
   corner.add(new Canopy({width:depth*.7}),new Sign({...board(),width:6.3,board:false}),new BladeSign({...blade(),x:(corner===h.right?-1:1)*depth*.4,height,y:.2}));
   if(floors>6)corner.add(new Billboard({...poster(),x:(corner===h.right?1:-1)*depth*.15,width:6}));
   for(let q=-2;q<=2;q++)for(let f=1;f<=Math.min(5,floors);f++)if(chance(.3))corner.add(new Aircon({x:q*depth*.17,floor:f}));
  }
  for(const side of [h.front,h.back]){
   const main=side===h.front, n=side.bays, trimColor=h.trimColor;
   const title=board();if(!main&&chance(.55))title.text='';
   side.add(new Sign({...title,power:range(1.75,2.45),glow:main?1:.5}),new Shutter());
   if(chance(.6))side.add(new Awning({color:pick([0x7d2230,0x1d4b57,0x6b5423,0x2c3f63])}));
   if(main||chance(.6))side.add(new Door({x:side.bayX(Math.floor(rnd()*n)),width:Math.min(2.1,width/n-.7)}));
   if(!main)side.add(new Meter({x:width/2-.3}));
   for(let k=0;k<=n;k++)if(chance(main?.55:.7)){const kind=pick(['flyer','gig','lost','hours','smoke','flyer']);side.add(new Label({kind,x:.17-side.length/2+(side.length-.34)*k/n,y:range(1.45,1.75),z:.262,width:.22,height:kind==='smoke'?.22:.3}))}
   if(!main&&chance(.4))side.add(new Label({kind:'tag',x:range(-.3,.3)*width,y:1.35,z:.03,width:2.1,height:1.4}));
   if(!main&&chance(.6))side.add(new Duct({x:width*.31}));
   for(let f=1;f<=Math.min(7,floors);f++){
    if(h.windows==='slider'&&width>8){
     const units=Math.max(1,Math.round((width-.6)/4)),span=(width-.6)/units;
     for(let q=0;q<units;q++)side.add(new Balcony({x:span*(q+.5)-(width-.6)/2,floor:f,width:span-.14,color:trimColor,laundry:chance(.4),aircon:chance(.6)}));
    }else for(let q=0;q<n;q++)if(chance(.24))side.add(new Aircon({x:side.bayX(q),floor:f}));
   }
   for(const k of [-1,1])if(chance(.7))side.add(new Drainpipe({x:k*(width/2-.42)}));
   if(main||chance(.5))side.add(new BladeSign({...blade(),x:pick([-1,1])*(width/2-.6),height:Math.min(h.height-5.5,range(3.6,7.5))}));
   if(main&&chance(.5))side.add(new BladeSign({...blade(),x:range(-.2,.2)*width,height:1.9,y:.2}));
   if(main&&floors>6&&chance(.6))side.add(new Billboard({...poster(),width:Math.min(5.4,width-2)}));
   // Clutter stays against the wall, clear of the walking lane.
   const x=range(.9,1.5)-width/2;
   if(chance(main?.5:.3))side.add(new Vending({x:width/2-1.1,color:pick([0xd5dade,0xa01526,0x163f86]),panel:pick(['つめたい','あったか','港の水'])}));
   else if(chance(.6)){const kind=pick(['crate','carton','bag']);side.add(new Stack({x,kind,color:pick(kind==='bag'?[0x15171b,0x2a3140,0xa9b0ae]:[0xb58a1e,0x8f1f22,0x24508a])}))}
   else side.add(new Planter({x}),new Planter({x:x+.62,size:.8}));
   if(main&&chance(.5))side.add(new MenuBoard({x:range(-.1,.1)*width,turn:range(-.12,.12)}));
   if(main&&chance(.4))side.add(new Lanterns());
  }
 }

 for(const [a,b] of PARCELS)for(const zs of [-1,1])ROWS.forEach(([r0,r1],row)=>{
  const n=Math.round((b-a-3)/11.5), edges=[a+1.5];
  for(let i=1;i<n;i++)edges.push(a+1.5+(b-a-3)*(i+range(-.14,.14))/n);
  edges.push(b-1.5);
  const near=row?r0+1.2:FRONT, far=r1-1.2;
  for(let i=0;i<n;i++)house(edges[i]+.12,edges[i+1]-.12,Math.min(zs*near,zs*far),Math.max(zs*near,zs*far),
   Math.round(row?range(5,12):i===0||i===n-1?range(4,8):range(2,5)),{front:-zs,gable:i===0?-1:i===n-1?1:0});
 });
 // Skyline closing the walkable grid.
 for(let x=190;x<430;x+=21)for(const zs of [-1,1])house(x,x+19,Math.min(zs*102,zs*122),Math.max(zs*102,zs*122),Math.round(range(9,24)),{distant:true});
 for(let z=-107;z<107;z+=24)house(402,424,z,z+22,Math.round(range(12,30)),{distant:true});

 const crossing=(x,gap)=>CROSS.some(c=>Math.abs(c-x)<gap), facing=zs=>zs>0?Math.PI:0;
 for(let x=193,k=0;x<396;x+=15,k++){
  if(crossing(x,5))continue;
  const zs=k%2?1:-1;
  world.add(new StreetLamp({x,z:zs*5.75,turn:facing(zs)}));
  if(!crossing(x+4,5.4))world.add(new PowerPole({x:x+4,z:-zs*5.8,transformer:!!(k%2),next:30,across:zs*11.6,wall:-zs*(FRONT-5.8)}));
 }
 for(let x=200;x<396;x+=15)for(const zs of [-1,1])if(!crossing(x,7)&&!chance(.35))world.add(new Tree({x,z:zs*5.95,height:range(2.6,3.4)}));
 for(const c of CROSS)for(const zs of [-1,1])world.add(new TrafficLight({x:c+zs*5.2,z:zs*5.9,turn:facing(zs)}));
 for(const [a,b] of PARCELS)for(const zs of [-1,1])for(let x=a+3;x<b-4;x+=2.2){
  if(Math.floor(x/2.2)%5===0){for(const k of [.3,1.1,1.9])world.add(new Bollard({x:x+k,z:zs*5.55}));continue}
  if(chance(.3))for(let k=0;k<2;k++)world.add(new Bicycle({x:x+.6+k*.75,z:zs*(6+.05*k),turn:Math.PI/2+range(-.2,.2),color:pick([0x9b2a2a,0x2b5a86,0xd0d2cf,0x24462e])}));
  world.add(new GuardRail({x:x+1.05,z:zs*5.52}));
 }
 for(const zs of [-1,1])for(let i=0;i<5;i++)for(let k=0;k<3;k++)for(let q=0;q<(i*7+k*3)%4;q++)
  world.add(new Container({x:139+i*9.4,y:STREET-WALK+.05+q*2.6,z:zs*(17+k*4.2),color:pick([0x7c2f27,0x20506a,0x8a6a25,0x39543f,0x5a5f66])}));

 // Quay, bridge approach and its ramp keep the upstream deck height; kerb bodies carry the pavements.
 const works=world.add(new Thing({y:-WALK}));
 works.draw=({block,lamp})=>{
  for(const [a,b] of PARCELS)for(const zs of [-1,1])for(const [r0,r1] of ROWS)block('stone',(a+b)/2,WALK-.6,zs*(r0+r1)/2,b-a-.5,1.18,r1-r0-.5,0x30343c,{detail:false});
  block('stone',280,4.6,0,300,9.2,360,0x20242c,{detail:false});
  block('stone',155,8.38,0,50,3.2,10.6,0x2a2f39,{detail:false});
  block('stone',185,roadY(185)-.12,0,10.05,.2,10.6,0x2a2f39,{rz:-Math.atan(.072),detail:false});
  for(const zs of [-1,1]){
   for(let x=130;x<=180;x+=2.5)block('metal',x,10.55,zs*5.15,.07,1.1,.07,0x69727d);
   for(const y of [.55,1.1])block('metal',155,10+y,zs*5.15,50,.07,.07,0x7f8893,{detail:false});
   block('glow',155,10.12,zs*5.22,50,.05,.05,[.15,1.5,1.9],{detail:false});
   for(let x=132;x<186;x+=6)block('metal',x,STREET+.55,zs*12.4,.09,1.1,.09,0x69727d);
   block('metal',159,STREET+1.05,zs*12.4,55,.08,.08,0x7f8893,{detail:false});
  }
  for(let x=15,k=0;x<130;x+=22,k++){ // Bridge lamps light the upstream deck.
   const z=k%2?4.95:-4.95,dir=-Math.sign(z);
   block('tube',x,13,z,.13,6,.13,0x2f3640,{detail:false});block('metal',x,16.02,z+dir*.7,.3,.1,1.5,0x2f3640);block('glow',x,15.95,z+dir*.9,.2,.05,.9,[5,3.7,2.3],{detail:false});
   lamp(x,15.85,z+dir*.9);
  }
 };
 world.rebuild();

 const groundMat=wetGround(world.lit);
 const slab=(x,z,w,d,y)=>{const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2),groundMat);mesh.position.set(x,y,z);mesh.receiveShadow=true;scene.add(mesh);return mesh};
 const ground=[slab(0,0,260,10.6,10.005)];
 for(const side of [-1,1]){
  ground.push(slab(side*310,0,240,360,STREET),slab(side*160,95.5,60,169,STREET),slab(side*160,-95.5,60,169,STREET),slab(side*155,0,50,10.6,10.005));
  const ramp=slab(side*185,0,10.03,10.6,roadY(185)+.004);ramp.rotation.z=-side*Math.atan(.072);ground.push(ramp);
  for(const [a,b] of PARCELS)for(const zs of [-1,1])for(const [r0,r1] of ROWS)ground.push(slab(side*(a+b)/2,zs*(r0+r1)/2,b-a-.3,r1-r0-.3,WALK));
 }
 // Kerb stones close the paver slabs.
 {
  const kerbs=[];
  for(const side of [-1,1])for(const [a,b] of PARCELS)for(const zs of [-1,1])for(const [r0,r1] of ROWS)for(const [x,z,w,d] of [[(a+b)/2,r0+.08,b-a,.16],[(a+b)/2,r1-.08,b-a,.16],[a+.08,(r0+r1)/2,.16,r1-r0],[b-.08,(r0+r1)/2,.16,r1-r0]])
   kerbs.push([new THREE.Matrix4().compose(new THREE.Vector3(side*x,WALK-.09,zs*z),new THREE.Quaternion(),new THREE.Vector3(w,.2,d)),new THREE.Color(0x8b8d90)]);
  const mesh=new THREE.InstancedMesh(...world.KINDS.stone,kerbs.length);world.tint(mesh,kerbs);mesh.receiveShadow=true;scene.add(mesh);
 }

 world.ground.push(...ground);
 world.free=(x,z)=>{
  const ax=Math.abs(x),az=Math.abs(z);
  return (az<=4.7&&ax<=190||ax>=189.5&&ax<=396.5&&az<=95)&&!world.blocked(x,z);
 };
 return world;
}
