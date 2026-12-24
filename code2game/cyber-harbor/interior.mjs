// Rooms behind shop windows: furniture shapes and the material that lights them from the ceiling panels of their own room.
import * as THREE from 'three';
import {box,rod,hoop,merge,times,one} from './props.mjs';
import {FACE,FABRIC,FIGURE} from './body.mjs';

export const CEILING=4.15, REACH=28; // Beyond this many metres (kit's reach option) the facade shader paints the room instead.
export const PLAIN=0, PLANKS=1, TILES=2, PRINT=3, PLASTER=4, SKIN=5, CLOTH=6, GRAIN=7, BARE=8; // BARE shapes have no colours of their own.
const WOOD=0x6b4526, PALE=0xa57c4e, DARK=0x23272d, STEEL=0xb4babd;

// A box without its back and underside, which a shelf always hides.
const slab=(w,h,d)=>{const g=new THREE.BoxGeometry(w,h,d),i=[...g.index.array];g.setIndex([...i.slice(0,18),...i.slice(24,30)]);return g};
const random=seed=>()=>(seed=seed*16807%2147483647)/2147483647;
const COVERS=[0x6e3a34,0x3b4c5e,0xb8b09c,0x46574a,0x9a7f4c,0x3a3640,0x77604e,0xc6c1b4,0x54343f,0x55696c,0x94604a,0x2a2d33];
const rack=(wood,rows,fill)=>merge([
 [box(.03,2.24,.3),-.485,1.12,.15,wood],[box(.03,2.24,.3),.485,1.12,.15,wood],[box(.94,2.2,.01),0,1.1,.01,0x2a2320],
 ...times(rows+1,i=>one([box(.94,.03,.29),0,.1+i*2.1/rows,.15,wood])),[box(.94,.08,.02),0,.04,.27,wood],...times(rows,fill),
]);
const books=seed=>{const r=random(seed);return rack(WOOD,6,row=>{
 const list=[];
 for(let x=-.455;x<.43;){
  if(r()<.05){x+=.05+.08*r();continue} // A gap, or a cover shown to the front.
  if(r()<.05&&x<.28){list.push([slab(.15,.22,.02),x+.08,.235+row*.35,.2,COVERS[Math.floor(r()*12)],-.16]);x+=.17;continue}
  const w=.017+.03*r(),h=.19+.1*r(),d=.16+.06*r();list.push([slab(w,h,d),x+w/2,.115+row*.35+h/2,.04+d/2+.03*r(),COVERS[Math.floor(r()*r()*12)],0,0,r()<.07?-.13:0]);x+=w+.0015;
 }
 return list;
})};
const PACKS=[0x96403c,0x3f6386,0xbd9a4c,0x4d7a58,0xd8d3c4,0xb4704a,0x65557c,0x3a2c26];
const groceries=seed=>{const r=random(seed);return rack(0xc9ccca,5,row=>{
 const list=[[box(.94,.045,.008),0,.09+row*.42,.302,0xe9d36a]];
 for(let x=-.45;x<.36;){ // Several facings of one product stand side by side.
  const kind=Math.floor(r()*4),c=PACKS[Math.floor(r()*8)],c2=PACKS[Math.floor(r()*8)],w=[.075,.07,.12,.09][kind],h=[.26,.11,.2+.1*r(),.17][kind],y=.115+row*.42;
  for(let n=2+Math.floor(r()*3);n>0&&x+w<.47;n--,x+=w+.008){
   const X=x+w/2;
   if(kind===0)list.push([rod(.034,.18,8),X,y+.09,.22,c],[rod(.012,.09,6),X,y+.215,.22,c2],[rod(.035,.07,8),X,y+.09,.2205,0xeee8d8]);
   else if(kind===1)list.push([rod(.033,h,8),X,y+h/2,.23,c],[rod(.033,h,8),X,y+h*1.5+.004,.23,c],[rod(.0335,.05,8),X,y+h/2,.2305,c2]);
   else list.push([slab(w,h,.16),X,y+h/2,.2,c],[slab(w*.8,h*.35,.004),X,y+h*.6,.281,kind===2?0xf0eadb:c2]);
  }
  x+=.012;
 }
 return list;
})};
const seat=(h,back)=>[[box(.4,.035,.38,.012),0,h,0,PALE],...times(4,i=>one([box(.035,h,.035),i%2?.17:-.17,h/2,i>1?.16:-.16,WOOD])),[box(.32,.03,.02),0,h*.45,.16,WOOD],...(back?[...[-.17,.17].map(x=>[box(.035,.46,.03),x,h+.24,-.17,WOOD]),[box(.38,.14,.022),0,h+.38,-.17,PALE],[box(.36,.03,.02),0,h+.2,-.17,WOOD]]:[])];

export const FURNITURE={ // name: [geometry, surface]
 wall:[new THREE.PlaneGeometry(),PLASTER],panelling:[new THREE.PlaneGeometry(),PLANKS],flooring:[new THREE.PlaneGeometry(),TILES],
 ...Object.fromEntries([11,223,3571].flatMap((seed,i)=>[['books'+i,[books(seed),PLAIN]],['groceries'+i,[groceries(seed),PLAIN]]])),
 counter:[merge([[box(1,.05,.66,.012),0,1.0,.02,0xb08a5c],[box(1,.95,.5),0,.5,0,0x5a3a22],[box(1,.09,.52),0,.045,0,0x241812],...[-.25,.25].flatMap(x=>[[box(.44,.66,.02),x,.53,.255,0x6e492b],[box(.34,.55,.02),x,.53,.262,0x55361f]])]),GRAIN], // Unit width.
 table:[merge([[box(.8,.04,.7,.012),0,.73,0,PALE],[box(.7,.07,.6),0,.68,0,WOOD],...times(4,i=>one([box(.05,.7,.05),i%2?.34:-.34,.35,i>1?.29:-.29,WOOD]))]),GRAIN],
 chair:[merge(seat(.44,true)),GRAIN],stool:[merge(seat(.62,false)),GRAIN],
 till:[merge([[box(.36,.1,.34,.015),0,.05,0,0x2a2e35],[box(.34,.24,.03,.01),0,.27,-.05,0x1a1d22,-.25],[box(.06,.12,.05),0,.13,-.06,DARK],[box(.3,.19,.004),0,.272,-.068,0x4fb4c8,-.25],[box(.13,.02,.17),.3,.02,.05,0x3a3f47],[box(.16,.1,.012),0,.19,.13,0x68e0f0,.3]]),PLAIN],
 dishes:[merge([...[-.2,.2].flatMap(x=>[[new THREE.CylinderGeometry(.085,.045,.075,14),x,.04,.12*Math.sign(x),0xa8322a],[rod(.074,.006,14),x,.073,.12*Math.sign(x),0xc98d4a],[box(.2,.008,.008),x,.008,.12*Math.sign(x)+.13,0x3a2214]]),[rod(.028,.11,10),0,.055,0,0x2a1410],[rod(.012,.03,8),0,.12,0,0xb3202a],[rod(.03,.1,10),.08,.05,.02,0xd8d4c4],[box(.1,.08,.07),-.08,.04,.0,0xe6e2d6]]),PLAIN],
 stacks:[merge(times(4,i=>times(2,k=>{const r=random(97+i*13+k*7),n=3+Math.floor(r()*6);return times(n,j=>one([box(.15,.026,.21),-.29+i*.195,.013+j*.027,-.14+k*.27,COVERS[Math.floor(r()*12)],0,(r()-.5)*.16]))}))),PLAIN],
 fruit:[merge(times(2,k=>[[box(.36,.03,.5),k*.4-.2,.02,0,PALE],...[-1,1].flatMap(s=>[[box(.36,.12,.02),k*.4-.2,.06,s*.25,PALE],[box(.02,.12,.5),k*.4-.2+s*.18,.06,0,PALE]]),...times(24,i=>one([new THREE.IcosahedronGeometry(.047,1),k*.4-.2-.12+(i%4)*.08+(i>>2)%2*.01,.09+.02*(i%3),-.2+(i>>2)*.08,k?0xd87a1e:0xb0262a]))])),PLAIN],
 fridge:[merge([[box(.98,2.1,.6,.02),0,1.05,.3,0xd9dcdc],[box(.86,1.5,.02),0,1.1,.59,0xf2f8fa],...[-.45,.45].map(x=>[box(.05,1.62,.06),x,1.1,.62,DARK]),[box(.95,.06,.06),0,1.9,.62,DARK],[box(.95,.06,.06),0,.31,.62,DARK],[box(.02,.5,.03),.4,1.1,.67,STEEL],[box(.9,.1,.02),0,2.0,.605,0x1d5fa8],
  ...times(5,row=>[[box(.86,.015,.1),0,.4+row*.3,.63,STEEL],...times(10,c=>{const k=(row*3+(c>>1))%8,tall=row<3;return [[rod(.03,tall?.17:.11,8),-.38+c*.084,.41+row*.3+(tall?.085:.055),.64,PACKS[k]],[rod(.0305,.04,8),-.38+c*.084,.47+row*.3,.6405,0xeee8d8],...(tall?[[rod(.012,.05,6),-.38+c*.084,.6+row*.3,.64,STEEL]]:[])]})])]),PLAIN],
 pendant:[merge([[rod(.006,1.6,4),0,.95,0,0x111315],[new THREE.CylinderGeometry(.03,.2,.15,18,1,true),0,.085,0,0x27433c],[rod(.035,.06,10),0,.17,0,0x27433c]]),PLAIN], // The shade's rim is at the origin.
 cap:[merge([[rod(.098,.09,18),0,.02,0],[new THREE.SphereGeometry(.112,16,8,0,Math.PI*2,0,Math.PI/2).scale(1,.6,1),0,.06,0]]),PLAIN], // Cook's cap.
 ...FIGURE(merge,{SKIN,CLOTH,PLAIN}),
};

// Room lookup, three texels each: origin and turn, light colour and width, depth.
export function interior(U,noise){
 const cache=new Map();
 U.uRooms={value:null};
 return (style,map=null)=>{
  const key=style+(map?.uuid??'');
  if(!cache.has(key))cache.set(key,new THREE.ShaderMaterial({uniforms:map?{...U,uPrint:{value:map}}:U,vertexColors:![PLANKS,PLASTER,TILES,PRINT,BARE].includes(style),side:[PLAIN,CLOTH,BARE].includes(style)?THREE.DoubleSide:THREE.FrontSide,
   vertexShader:`uniform sampler2D uRooms;varying vec3 vL,vTint,vIn,vEye,vN;varying vec4 vLamp;varying float vDeep;varying vec2 vUv;
    void main(){mat4 m=instanceMatrix;int id=int(m[0][3]+.5);m[0][3]=0.; // The spare matrix cell carries the room number.
     vec4 a=texelFetch(uRooms,ivec2(0,id),0);vLamp=texelFetch(uRooms,ivec2(1,id),0);vDeep=texelFetch(uRooms,ivec2(2,id),0).x;
     mat3 turn=mat3(cos(a.w),0.,sin(a.w),0.,1.,0.,-sin(a.w),0.,cos(a.w));
     vec4 p=modelMatrix*m*vec4(position,1.);vIn=turn*(p.xyz-a.xyz);vEye=turn*(cameraPosition-a.xyz);
     vN=turn*(mat3(m)*(normal/vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz))));
     vL=position;vUv=uv;vTint=vec3(1.);
     #ifdef USE_COLOR
      vTint*=color;
     #endif
     #ifdef USE_INSTANCING_COLOR
      vTint*=instanceColor;
     #endif
     gl_Position=projectionMatrix*viewMatrix*p;}`,
   fragmentShader:`uniform float uNeon;varying vec3 vL,vTint,vIn,vEye,vN;varying vec4 vLamp;varying float vDeep;varying vec2 vUv;
    #define STYLE ${style}
    #if STYLE==${PRINT}
     uniform sampler2D uPrint;
    #endif
    ${noise}
    void main(){
     vec4 diffuseColor=vec4(vTint,1.);vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 side=abs(N);float gloss=.12;
     vec2 w=side.y>.6?vIn.xz:side.x>.6?vIn.zy:vIn.xy;
     #if STYLE==${PLANKS}
      float plank=hash(vec2(floor(w.x*3.),7.)),slit=min(fract(w.x*3.),1.-fract(w.x*3.));
      diffuseColor.rgb*=(.6+.5*plank)*(.7+.6*noise(vec2(w.x*34.+plank*9.,w.y*1.3+plank*20.)))*mix(.25,1.,smoothstep(0.,.05+fwidth(w.x)*3.,slit));
      if(w.y<.14)diffuseColor.rgb*=.4;
     #elif STYLE==${TILES}
      vec2 tile=w*2.,tf=min(fract(tile),1.-fract(tile));diffuseColor.rgb*=(.78+.22*mod(floor(tile.x)+floor(tile.y),2.))*(.85+.3*hash(floor(tile)))*(.8+.3*noise(w*9.))*mix(.5,1.,smoothstep(.0,.015+fwidth(tile.x),min(tf.x,tf.y)));gloss=.5;
     #elif STYLE==${PLASTER}
      diffuseColor.rgb*=.86+.2*fbm(w*1.7);if(w.y<.14&&side.y<.5)diffuseColor.rgb*=.35;
     #elif STYLE==${GRAIN}
      diffuseColor.rgb*=.72+.5*noise(vec2(w.x*3.,w.y*46.))*(.6+.6*noise(w*vec2(7.,2.)));gloss=.3;
     #elif STYLE==${PRINT}
      vec4 ink=texture2D(uPrint,vUv);if(ink.a<.35)discard;diffuseColor.rgb*=ink.rgb;
     #elif STYLE==${SKIN}
      {${FACE}}
     #elif STYLE==${CLOTH}
      {vec3 vP=vIn;${FABRIC}}
     #endif
     vec3 V=normalize(vEye-vIn),e=vec3(.2),shine=vec3(0.);
     for(int i=0;i<4;i++){ // The four ceiling panels.
      vec3 l=vec3((i%2==0?-.25:.25)*vLamp.w,${CEILING.toFixed(2)},(i<2?-.25:-.75)*vDeep)-vIn;float d=dot(l,l);l/=sqrt(d);
      e+=max(0.,dot(N,l)*.8+.2)*3.4/(1.6+d);shine+=pow(max(0.,dot(N,normalize(l+V))),48.)*gloss*2./(1.6+d);
     }
     vec3 gap=vec3(vLamp.w*.5-abs(vIn.x),vIn.y,vDeep+vIn.z),nook=mix(mix(vec3(.45),vec3(1.),smoothstep(0.,.8,gap)),vec3(1.),side);
     e*=nook.x*nook.y*nook.z;
     gl_FragColor=vec4(((diffuseColor.rgb*e+shine)*vLamp.rgb+diffuseColor.rgb*.012)*1.7*(.7+.3*uNeon),1.);
    }`}));
  return cache.get(key);
 };
}
