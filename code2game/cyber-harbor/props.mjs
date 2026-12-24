// Modelled street furniture and facade parts. Each part list merges into one instanced geometry; +z faces the street, y=0 is the base.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const GREY=0x8f9699, DARK=0x23272d, STEEL=0xb4babd, WHITE=0xffffff; // White takes the instance colour.
export const merge=parts=>mergeGeometries(parts.map(([geometry,x,y,z,color=WHITE,rx=0,ry=0,rz=0])=>{
 const g=(geometry.index?geometry.toNonIndexed():geometry.clone()).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz)).setPosition(x,y,z)), c=new THREE.Color(color);
 g.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:g.attributes.position.count},()=>c.toArray()).flat(),3));
 return g;
}));
export const box=(w,h,d,r=0)=>r?new RoundedBoxGeometry(w,h,d,1,r):new THREE.BoxGeometry(w,h,d), rod=(r,l,n=6)=>new THREE.CylinderGeometry(r,r,l,n), hoop=(R,r,arc=Math.PI*2,n=18)=>new THREE.TorusGeometry(R,r,n<18?3:4,n,arc);
export const times=(n,f)=>Array.from({length:n},(_,i)=>f(i)).flat();
export const one=part=>[part];

// Surround, sash and sill for an opening of w×h; the opening is centred on the origin.
const frame=(w,h,{bar,out,sill=0,mullions=[],transoms=[]})=>merge([
 [box(w+bar*2,bar,out),0,h/2+bar/2,out/2],[box(bar,h,out),-w/2-bar/2,0,out/2],[box(bar,h,out),w/2+bar/2,0,out/2],
 [box(w+bar*2+sill,bar*.8,out+sill),0,-h/2-bar*.4,(out+sill)/2],
 ...(sill?[[box(w+bar*2+.1,.05,out+.12),0,h/2+bar+.02,(out+.12)/2]]:[]),
 ...mullions.map(x=>[box(.045,h,.07),x*w,0,.035,DARK]),...transoms.map(y=>[box(w,.045,.07),0,y*h,.035,DARK]),
]);
export const WINDOWS=[ // Same bay widths and openings as the facade shader, by building style.
 {want:1.9,w:1.06,x:.42,y0:.95,y1:2.6,geometry:frame(1.06,1.65,{bar:.11,out:.13,sill:.12,mullions:[0],transoms:[.22]})},
 {want:3.1,w:3,x:.05,y0:1,y1:2.6,geometry:frame(3,1.6,{bar:.07,out:.1,sill:.05,mullions:[-.25,0,.25]})},
 {want:1.35,w:1.23,x:.06,y0:.3,y1:3.2,geometry:frame(1.23,2.9,{bar:.05,out:.16,transoms:[-.2]})},
 {want:2.7,w:2,x:.35,y0:.25,y1:2.6,geometry:frame(2,2.35,{bar:.08,out:.09,mullions:[0]})},
];

const bottles=times(6,i=>one([rod(.05,.2),-.3+i*.12,.45,.0,[0x5a3a1c,0x2d5a34][i%2]]));
export const PROPS={
 aircon:merge([
  [box(.84,.58,.32,.035),0,.33,.2,0xd6d8d3],[hoop(.21,.012,Math.PI*2,14),-.13,.33,.365,GREY],[hoop(.13,.008,Math.PI*2,10),-.13,.33,.37,GREY],[rod(.205,.02,20),-.13,.33,.352,0x15181b,Math.PI/2],
  ...times(3,i=>one([box(.38,.05,.008),-.13,.33,.362,0x4b5156,0,0,i*Math.PI/3])),...times(8,i=>one([box(.17,.012,.02),.29,.14+i*.05,.362,0x8d9291])),
  ...[-.3,.3].flatMap(x=>[[box(.04,.04,.42),x,.02,.2,DARK],[box(.03,.3,.03),x,-.13,.03,DARK,-.0],[box(.03,.4,.03),x,-.12,.2,DARK,.85]]),
  [rod(.022,.7),.46,.05,.1,0xc9c5b6],[rod(.03,.5),.38,.05,.06,0xe0dccd,0,0,.5],
 ]),
 vending:merge([
  [box(1.04,1.86,.7,.03),0,.98,0],[box(.98,.06,.66),0,.04,0,DARK],[box(.94,1.06,.03),0,1.27,.35,DARK],
  [box(1.0,.05,.09),0,1.84,.37],[box(1.0,.05,.09),0,.73,.37],...[-.49,.49].map(x=>[box(.05,1.16,.09),x,1.28,.37]),
  [box(.6,.2,.05,.015),-.1,.3,.35,0x0c0e11],[box(.62,.03,.09),-.1,.42,.37,STEEL],[box(.16,.4,.04,.01),.38,.52,.36,STEEL],[box(.09,.05,.02),.38,.63,.385,0x0c0e11],[box(.05,.05,.03),.38,.47,.385,DARK],
  ...times(6,i=>one([box(.02,.022,.5),.521,.3+i*.05,-.02,DARK])),
 ]),
 drinks:merge(times(3,r=>times(7,c=>{ // Cans and bottles in the window of a vending machine.
  const x=(c-3)*.109,y=1.655-r*.195,k=(r*5+c*3)%8,tint=[0xb3202a,0x1d5fa8,0xe0a020,0x2c8a4a,0x2a1c16,0xe8e4d6,0xd8612a,0x5a3a8a][k],tall=(r+k)%3===0;
  return [[rod(.037,tall?.15:.12,10),x,y-(tall?.01:.025),.03,tint],[rod(.0375,.035,10),x,y-.02,.0301,k%2?0xf0ece0:0xd8b25a],[rod(tall?.014:.03,tall?.05:.012,8),x,y+(tall?.085:.04),.03,STEEL]];
 }))),
 crate:merge([ // Beer crate with bottles.
  ...[-.2,.2].flatMap(z=>times(3,i=>one([box(.62,.075,.025),0,.06+i*.11,z]))),...[-.31,.31].flatMap(x=>times(3,i=>one([box(.025,.075,.4),x,.06+i*.11,0]))),
  ...[-.3,.3].flatMap(x=>[-.19,.19].map(z=>[box(.04,.34,.04),x,.17,z])),[box(.6,.02,.38),0,.02,0],...[-.1,.08].flatMap(z=>bottles.flatMap(([g,x,y,,c])=>[[g,x*.95,.26,z,c],[rod(.018,.12),x*.95,.4,z,c]])),
 ]),
 carton:merge([
  [box(.5,.36,.4,.008),0,.18,0,0x9a7146],[box(.5,.008,.21),0,.372,-.14,0xa87d50,-.22],[box(.5,.008,.21),0,.38,.17,0xa87d50,.5],[box(.06,.37,.405),0,.181,0,0xc4a678],[box(.16,.09,.002),.13,.24,.201,0xe6e0d2],
 ]),
 bag:merge([[(()=>{const g=new THREE.IcosahedronGeometry(.3,3),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),k=1+.09*Math.sin(a*7+y*9)*Math.max(0,y*4+.6);p.setXYZ(i,x*k,Math.max(-.2,y*.95),z*k)}g.computeVertexNormals();return g})(),0,.2,0],[new THREE.ConeGeometry(.09,.16,9,1,true),0,.52,0,WHITE,Math.PI]]),
 planter:merge([[new THREE.CylinderGeometry(.27,.2,.42,18),0,.21,0,0x8a5238],[new THREE.TorusGeometry(.27,.03,8,20),0,.42,0,0x945a3e,Math.PI/2],[rod(.25,.02,18),0,.4,0,0x1d140e]]),
 board:merge([ // Folding menu board.
  ...[1,-1].flatMap(s=>[[box(.56,.92,.03,.008),0,.47,s*.15,0x5a3d26,s*-.2],[box(.47,.7,.006),0,.53,s*.158,0x14211c,s*-.2],...times(5,i=>one([box(.3-.05*(i%3),.018,.004),-.04,.32+i*.1,s*(.206-i*.0203),0xd8d4c4,s*-.2]))]),
 ]),
 bicycle:merge([
  ...[-.52,.52].flatMap(x=>[[hoop(.32,.022),x,.34,0,0x111215],[hoop(.295,.01),x,.34,0,STEEL],[rod(.03,.09),x,.34,0,STEEL,Math.PI/2],...times(6,i=>one([rod(.003,.58,3),x,.34,0,STEEL,0,0,i*Math.PI/6]))]),
  [rod(.018,.62),.2,.55,0,WHITE,0,0,-.95],[rod(.018,.58),-.17,.55,0,WHITE,0,0,.3],[rod(.014,.44),-.3,.34,0,WHITE,0,0,Math.PI/2],[rod(.018,.62),.46,.64,0,WHITE,0,0,.22],
  [rod(.013,.5),.4,.98,0,STEEL,Math.PI/2],[box(.26,.06,.15,.025),-.27,.86,0,0x17181b],[box(.32,.22,.28,.02),.66,.83,0,0x9a9c9b],[box(.34,.02,.14),-.52,.71,0,STEEL],[hoop(.09,.012),-.08,.32,.04,STEEL],[box(.1,.02,.06),.01,.25,.1,DARK],
 ]),
 entrance:merge([ // Sliding shop door: portal, two leaves, pulls, step and mat.
  ...[-.98,.98].map(x=>[box(.12,2.42,.2),x,1.21,.1,STEEL]),[box(2.08,.2,.26),0,2.5,.13,STEEL],[box(.34,.09,.1,.02),0,2.38,.3,DARK],
  ...[-.47,.47].flatMap(x=>[...[-.44,.44].map(o=>[box(.05,2.3,.05),x+o,1.2,.1,GREY]),[box(.9,.07,.05),x,2.32,.1,GREY],[box(.9,.16,.05),x,.13,.1,GREY],[box(.88,.05,.04),x,1.02,.1,GREY]]),
  ...[-.12,.12].map(x=>[rod(.016,.6),x,1.15,.16,0xe6e8e8]),[box(2.2,.09,.5),0,.045,.25,0x77787a],[box(1.3,.018,.4),0,.1,.28,0x1c1d1f],
 ]),
 housing:merge([[box(1,.26,.3,.05),0,.13,.15,0x7d8488],...times(3,i=>one([box(1,.012,.012),0,.06+i*.07,.302,DARK]))]), // Roller-shutter box, unit width.
 pier:merge([[box(.3,2.9,.24,.022),0,1.62,.12],[box(.4,.34,.32,.025),0,.17,.14],[box(.36,.06,.29,.02),0,.365,.13],[box(.38,.12,.3,.025),0,3.1,.14],[box(.34,.05,.27,.015),0,2.98,.13],...[-.09,.09].map(x=>[box(.03,2.4,.02),x,1.65,.243,0xb9b9b9])]),
 cornice:merge([[box(1,.1,.34),0,.05,.17],[box(1,.09,.24),0,-.045,.12],[box(1,.06,.13),0,-.12,.065],[box(1,.02,.36),0,.11,.18,0xdadada]]), // Unit length.
 dentil:merge([[box(.14,.2,.22),0,-.1,.11],[box(.1,.1,.14),0,-.24,.07]]),
 meter:merge([[box(.24,.36,.13,.02),0,.18,.07,0xa9aca6],[rod(.075,.05,16),0,.24,.14,0x3a4146,Math.PI/2],[rod(.02,1.1),0,-.45,.04,GREY],[box(.34,.46,.1,.015),.38,.16,.05,0x8b9088],[rod(.016,1.3),.38,-.55,.04,GREY]]),
 duct:merge([[box(.4,1,.34),0,.5,.24,0xa2a8aa],...times(3,i=>one([box(.45,.035,.39),0,.17+i*.33,.24,0x7d8386]))]), // Unit height.
 tank:merge([[rod(1.1,2,24),0,1.7,0,0xb9bdb6],[new THREE.ConeGeometry(1.16,.45,24),0,2.92,0,0xa5aaa4],...times(3,i=>one([new THREE.TorusGeometry(1.11,.04,6,24),0,1+i*.7,0,0x8d938e,Math.PI/2])),...times(4,i=>one([box(.12,.75,.12),i%2?.7:-.7,.36,i>1?.7:-.7,DARK])),...[-.17,.17].map(x=>[rod(.02,2.6),x,1.5,1.2,DARK]),...times(8,i=>one([rod(.015,.34),0,.4+i*.3,1.2,DARK,0,0,Math.PI/2]))]),
 chiller:merge([[box(1.9,1.3,1.1,.04),0,.8,0,0xaeb3b1],...[-.46,.46].flatMap(x=>[[rod(.4,.16,20),x,1.5,0,0x5c6366],[hoop(.38,.025),x,1.59,0,GREY,Math.PI/2],...times(3,i=>one([box(.74,.02,.06),x,1.58,0,DARK,0,i*Math.PI/3]))]),...times(14,i=>one([box(1.7,.025,.03),0,.35+i*.07,.56,0x6d7475])),...[-.8,.8].map(x=>[box(.12,.16,1.1),x,.08,0,DARK])]),
 balcony:merge([[box(1,.16,1.3),0,.08,.65],[box(1,.24,.07),0,.12,1.32],[box(1,.05,.1),0,1.22,1.3,0x8b9298],[box(1,.035,.04),0,.34,1.3,0x8b9298]]), // Unit width.
 rail:merge(times(4,i=>one([box(.028,.86,.028),-.45+i*.3,.78,1.3,0x767e85]))),
 laundry:merge([[rod(.014,1.9),0,1.75,.95,STEEL,0,0,Math.PI/2],...[[-.65,.42,.6,0xd9d6cc],[-.12,.36,.52,0x7f9bb0],[.42,.5,.72,0xb98d86]].map(([x,w,h,c])=>[box(w,h,.02),x,1.74-h/2,.95,c])]),
 bollard:merge([[rod(.055,.8,14),0,.4,0,0x3d4248],[new THREE.SphereGeometry(.06,14,8),0,.8,0,0x3d4248],[rod(.058,.09,14),0,.66,0,0xe8d9a0],[rod(.09,.03,14),0,.015,0,0x55595d]]),
};
