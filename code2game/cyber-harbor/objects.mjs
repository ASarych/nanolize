// The object library. Every object starts from plain defaults; change its properties, add parts to it, then call world.rebuild().
//  const house=world.add(new House({x:280,wall:'brick'}));   house.front.shop.goods='books';   house.front.add(new Awning(),new Sign({text:'古書'}));
// Metres; y=0 is the pavement and +z is the front. A part on a wall uses x along the wall, z away from it and floor for its height.
import {WINDOWS} from './props.mjs';
import {GROUND,STOREY,bays,lehmer} from './kit.mjs';
import {CEILING} from './interior.mjs';

const defaultsOf=type=>type===Function.prototype?{}:{...defaultsOf(Object.getPrototypeOf(type)),...(Object.hasOwn(type,'defaults')?type.defaults:{})};
const WARM=[5,3.7,2.3], SASH=['sash','ribbon','tall','slider'];
export {SASH as WINDOW_STYLES};

export class Thing{
 static defaults={x:0,y:0,z:0,turn:0};
 static made=0;
 constructor(options={}){
  const known=defaultsOf(this.constructor);
  for(const key in options)if(!(key in known))throw Error(`${this.constructor.name} has no property "${key}"; it has ${Object.keys(known).join(', ')}`);
  Object.assign(this,known,options,{parts:[],seed:++Thing.made});
 }
 add(...parts){for(const part of parts){part.parent=this;this.parts.push(part)}return parts.length>1?parts:parts[0]}
 remove(part){this.parts=this.parts.filter(p=>p!==part)}
 get lift(){return this.y}
 draw(){}
}

// The room behind one shop window; an empty shop is a lit bare room. goods, counter, clerk and lamps furnish it quickly.
// Add furniture for the rest: x runs across, z from the glass inwards (negative), y from the floor.
//  house.front.bay(1).add(new Table({x:-.6,z:-1.8}),new Chair({x:-.6,z:-2.5}));
export class Shop extends Thing{
 static defaults={goods:'none',counter:false,clerk:false,lamps:false,lit:true,wall:0xb9b2a6};
 // Only near the eye; from afar the facade shader paints goods, counter, clerk and lamps.
 furnish(pen,{width:w,depth:d,left,right,tone}){
  const {goods}=this, wood=goods==='diner'||goods==='books', wall=wood?'panelling':'wall', paint=wood?(goods==='diner'?0x7a5238:0x6f5442):this.wall, back=.42*d, put=(thing,seed)=>{thing.seed=this.seed*31+seed;pen.draw(thing)};
  pen.block(wall,0,CEILING/2,-d,w,CEILING,1,paint);
  if(!left)pen.block(wall,-w/2,CEILING/2,-d/2,d,CEILING,1,paint,{ry:Math.PI/2});
  if(!right)pen.block(wall,w/2,CEILING/2,-d/2,d,CEILING,1,paint,{ry:-Math.PI/2});
  pen.block('flooring',0,.01,-d/2,w,d,1,wood?0x7a6450:0x9a948a,{pitch:-Math.PI/2});pen.block('wall',0,CEILING,-d/2,w,d,1,0xc9c5bc,{pitch:Math.PI/2});
  if(this.lit)for(const x of [-.25,.25])for(const z of [-.25,-.75])pen.block('glow',x*w,CEILING-.02,z*d,w*.16,.03,d*.3,lampHue(tone).map(c=>c*3));
  if(goods==='books'||goods==='groceries'){
   const run=(length,place)=>{const n=Math.floor((length+.05)/.98);for(let k=0;k<n;k++)place((k-(n-1)/2)*.98,k)};
   run(w-(left?0:.32)-(right?0:.32),(x,k)=>put(goods==='groceries'&&k===0?new Fridge({x,z:-d}):new Shelf({x,z:-d,goods}),k));
   for(const [open,s] of [[left,-1],[right,1]])if(!open)run(d-1.2,(z,k)=>put(new Shelf({x:s*w/2,z:z-d/2-.15,turn:-s*Math.PI/2,goods}),10+k+s));
   if(tone>.35||!this.counter)put(new Table({x:(tone-.5)*.5,z:-Math.min(1.25,d*.26),dressing:goods==='books'?'stacks':'fruit'}),20);
  }else if(goods==='diner'){
   for(let x=.35-w/2,k=0;x<w/2-.2;x+=.32,k++)pen.label(['menu','special','dish'][(k*2+this.seed)%3],x,1.95,.02-d,.17,.72);
   for(const [open,s] of [[left,-1],[right,1]])if(!open)for(let z=.8-d,k=0;z<-1;z+=.42,k++)pen.label(['dish','menu','special'][(k+this.seed)%3],s*(w/2-.02),1.95,z,.17,.72,{ry:-s*Math.PI/2});
   if(this.counter)for(let k=-1;k<2;k++)put(new Stool({x:k*w*.24,z:.62-back}),30+k);
   if(d>4.5||!this.counter){const s=tone>.5?1:-1;put(new Table({x:s*(w/2-.75),z:-.95,dressing:'dishes'}),34);for(const k of [-1,1])put(new Chair({x:s*(w/2-.75)+k*.62,z:-.95,turn:-k*Math.PI/2}),35+k)}
  }
  if(this.counter){put(new Counter({z:-back,width:w*.72}),40);put(new Till({x:w*(.3*tone-.15)+.5,y:1.03,z:-back}),41);if(goods==='diner')for(const k of [-1,1])put(new Dishes({x:k*w*.24,y:1.03,z:.12-back}),42+k)}
  if(this.clerk)put(new Person({x:w*(.3*tone-.15),z:-back-.55,apron:true,cap:goods==='diner'}),50+Math.floor(tone*40));
  if(this.lamps)for(let k=0,n=Math.max(1,Math.round(w/1.3));k<n;k++)put(new Pendant({x:(k-(n-1)/2)*1.3,z:-back}),45);
  for(const part of this.parts)pen.draw(part);
 }
}
const lampHue=tone=>{const k=tone*.9;return (k<.5?[1,.68,.38]:k<.72?[1,.88,.7]:k<.93?[.62,.84,1]:[1,.3,.68]).map(c=>c*.65+.35)};

export class Side extends Thing{ // One wall of a house.
 static defaults={house:null,name:'',shop:null,wall:null,blind:false};
 own=new Map();
 get length(){return this.name==='front'||this.name==='back'?this.house.width:this.house.depth}
 get bays(){return bays(this.length)}
 bay(i){ // This window alone; it starts as a copy of the shared shop.
  if(!this.own.has(i)){const {goods,counter,clerk,lamps,lit,wall,parts=[]}=this.shop??new Shop(),shop=new Shop({goods,counter,clerk,lamps,lit,wall});shop.parts=[...parts];this.own.set(i,shop)}
  return this.own.get(i);
 }
 shopAt(i){return this.own.has(i)?this.own.get(i):this.shop}
 bayX(i){return this.length*((i+.5)/this.bays-.5)}
 get glazed(){return !this.blind&&(!!this.shop||this.own.size>0)}
 get next(){const {front,right,back,left}=this.house,round=[front,right,back,left];return round[(round.indexOf(this)+1)%4]} // Its first window follows this wall's last one.
 get before(){return this.next.next.next}
 get roomDepth(){const across=this.next,half=across.length/2-.15;return Math.min(5.5,half,this.next.glazed||this.before.glazed?across.length/across.bays:9)} // Around a corner, rooms are as deep as the other wall's windows are wide.
 tone(i){return lehmer(this.house.seed*61+['front','right','back','left'].indexOf(this.name)*17+i+1)()*7919%1}
 rooms(pen){
  const street=this.name==='front'||this.name==='back', width=this.length/this.bays, depth=this.roomDepth;
  for(let i=0;i<this.bays;i++){
   const shop=this.shopAt(i), first=i===0&&this.before.glazed, last=i===this.bays-1&&this.next.glazed;
   if(!shop)continue;
   pen.nearby(this.bayX(i),0,()=>pen.block('glass',this.bayX(i),1.675,-.12,width-.4,2.75,1,0xffffff));
   if(!street&&(first||last))continue; // The front or back room already fills this corner.
   const tone=this.tone(i);
   pen.room(this.bayX(i),width,depth,lampHue(tone),shop.lit?1:.03,()=>shop.furnish(pen,{width,depth,left:first,right:last,tone}));
  }
 }
 draw(pen){
  const {house,length}=this, style=SASH.indexOf(house.windows), trim=house.trim, bright=Array.from({length:this.bays},(_,i)=>this.shopAt(i)?.lit?1:0).reduce((a,b)=>a+b)/this.bays;
  if(this.blind)return;
  if(this.glazed)this.rooms(pen);
  if(bright)pen.light(0,1.9,1.3,[1,.8,.56],1.3*bright,Math.max(6,length*.75)); // Shop windows light the pavement.
  if(style>=0){
   const bay=WINDOWS[style], n=Math.max(1,Math.floor(length/bay.want+.3)), pitch=length/n;
   for(let f=0;f<Math.min(8,house.floors);f++)for(let q=0;q<n;q++)
    pen.block('window'+style,-length/2+pitch*(q+.5),GROUND+f*STOREY+(bay.y0+bay.y1)/2,0,(pitch-2*bay.x)/bay.w,1,1,house.trimColor);
   if(trim!=='none'&&style!==1)for(let q=0;q<=n;q+=style===2?2:1) // Pilasters between the bays.
    pen.block('stone',Math.max(.12-length/2,Math.min(length/2-.12,-length/2+pitch*q)),GROUND+.2+STOREY/2*house.floors,0,style===2?.12:.26,STOREY*house.floors-.4,style===2?.34:.2,house.trimColor,{detail:false});
  }
  if(trim==='none')return;
  for(let f=1;f<house.floors;f++)pen.block('cornice',0,GROUND+f*STOREY+.02,0,length+.2,.8,.55,house.trimColor,{detail:f>5});
  pen.block('cornice',0,GROUND+.04,0,length+.3,1.5,1.1,house.trimColor,{detail:false});
  pen.block('cornice',0,house.height-.55,0,length+.5,2.2,1.7,house.trimColor,{detail:false});
  for(let u=.35-length/2;u<length/2-.2;u+=.7)pen.block('dentil',u,house.height-.8,0,1.3,1.4,1.5,house.trimColor);
  if(this.shop)for(let k=0;k<=this.bays;k++)pen.block('pier',-length/2+.17+(length-.34)*k/this.bays,0,0,1,1,1,house.trimColor);
 }
}

export class House extends Thing{
 // floors counts storeys above the ground floor. wall: plaster, brick, concrete, tile, metal. windows: sash, ribbon, tall, slider, none. trim: none, classic. lit: share of glowing windows. dirt: 0 to 1.
 static defaults={width:10.8,depth:10.8,floors:3,wall:'plaster',color:0x625b58,windows:'sash',trim:'none',trimColor:0x6d6a66,lit:.36,dirt:.15,distant:false};
 constructor(options){
  super(options);
  for(const name of ['front','back','left','right'])this[name]=new Side({house:this,name});
  this.front.shop=new Shop();
  this.roof=new Thing();
 }
 get height(){return GROUND+STOREY*this.floors+1}
 get sides(){return [this.front,this.back,this.left,this.right]}
 draw(pen){
  const {width:w,depth:d,height:h}=this;
  pen.shell(this);
  for(const k of [-1,1]){pen.block('stone',k*(w/2-.1),h+.25,0,.3,.6,d+.2,0x343a44,{detail:false});pen.block('stone',0,h+.25,k*(d/2-.1),w+.2,.6,.3,0x343a44,{detail:false})}
  if(!this.distant){
   pen.solid(w+.7,d+.7);
   [[this.front,0,d],[this.right,Math.PI/2,w],[this.back,Math.PI,d],[this.left,-Math.PI/2,w]].forEach(([side,turn,depth])=>
    pen.at(Math.sin(turn)*depth/2,0,Math.cos(turn)*depth/2,turn,()=>pen.draw(side)));
  }
  pen.at(0,h,0,0,()=>pen.draw(this.roof));
 }
}

// ——— Parts for walls.
export class Fixture extends Thing{
 static defaults={floor:0};
 get lift(){return this.y+(this.floor>0?GROUND+(this.floor-1)*STOREY:0)}
 get span(){return this.width??this.parent.length}
}
export class Sign extends Fixture{ // Lightbox or neon board above the shop windows; any text.
 static defaults={text:'港湾ラーメン',color:[.35,1,.62],neon:false,width:null,board:true,power:1.8,glow:1};
 draw(pen){
  if(this.board)pen.block('metal',0,3.62,.16,this.span-.3,.95,.34,0x1c212b);
  if(this.text)pen.sign('fascia',this.text,0,3.62,.345,Math.min(this.span-.7,5.8),.82,this);
 }
}
export class BladeSign extends Fixture{ // Vertical double-sided sign standing out from the wall.
 static defaults={text:'ラーメン',color:[.1,.85,1],neon:true,height:5,floor:1,power:2.1,glow:1};
 draw(pen){
  const h=this.height,w=h/4,y=.5+h/2,z=w/2+.35;
  pen.block('metal',0,y,z,.2,h+.08,w+.08,0x141821,{detail:false});
  for(const k of [-1,1])pen.sign('blade',this.text,k*.115,y,z,w,h,{...this,ry:k*Math.PI/2});
 }
}
export class Billboard extends Fixture{
 static defaults={text:'港',color:[.1,.85,1],width:5.4,floor:3,power:1.5,glow:1.4};
 draw(pen){pen.sign('poster',this.text,0,this.width,.4,this.width,this.width*2,{...this,screen:1})}
}
export class Awning extends Fixture{
 static defaults={color:0x7d2230,stripe:0xb9b2a4,width:null};
 draw(pen){
  const w=this.span,n=Math.max(2,Math.round(w/.45)),s=w/n;
  for(let k=0;k<n;k++){
   const x=-w/2+s*(k+.5),color=k%2?this.color:this.stripe;
   pen.block('stone',x,3,.8,s,.02,1.32,color,{pitch:.3});pen.block('stone',x,2.7,1.43,s*.98,.2,.02,color);pen.block('tube',x,2.6,1.43,s*.92,.018,s*.92,color,{pitch:Math.PI/2});
  }
  for(const k of [-1,1])pen.seg([k*(w/2-.3),2.35,.12],[k*(w/2-.3),2.8,1.38],.03,0x9aa0a4);
 }
}
export class Canopy extends Fixture{static defaults={width:6,color:0x232933};draw(pen){pen.block('metal',0,3.15,.6,this.width,.12,1.2,this.color)}}
export class Door extends Fixture{static defaults={width:2.1,color:0xffffff};draw(pen){pen.block('entrance',0,0,0,this.width/2.1,1,1,this.color)}}
export class Shutter extends Fixture{static defaults={width:null,color:0xffffff};draw(pen){pen.block('housing',0,2.94,0,this.span-.5,1,1,this.color)}}
export class Aircon extends Fixture{static defaults={floor:1};draw(pen){pen.block('aircon',0,.12,.12,1,1,1,0xffffff);pen.label('maker',.285,.66,.285,.2,.066)}}
export class Balcony extends Fixture{
 static defaults={floor:1,width:3.6,color:0x6d6a66,laundry:false,aircon:false};
 draw(pen){
  const w=this.width;pen.block('balcony',0,0,0,w,1,1,this.color);pen.block('stone',w/2+.02,1.1,.6,.06,1.9,1.15,0x8d918f);
  for(let r=0;r<Math.floor(w/1.2);r++)pen.block('rail',.6-w/2+r*1.2,0,0,1,1,1,0xffffff);
  if(this.laundry)pen.block('laundry',0,.1,0,1,1,1,0xffffff);
  if(this.aircon)pen.block('aircon',w/2-.65,.24,.15,1,1,1,0xffffff);
 }
}
export class Drainpipe extends Fixture{
 static defaults={color:0x5f666c};
 draw(pen){const h=this.parent.house.height;pen.block('tube',0,h/2,.14,.13,h,.13,this.color);for(let y=2;y<h;y+=STOREY)pen.block('metal',0,y,.12,.24,.07,.2,0x31373f)}
}
export class Duct extends Fixture{draw(pen){pen.block('duct',0,3.2,0,1,this.parent.house.height-3.6,1,0xffffff)}}
export class Meter extends Fixture{draw(pen){pen.block('meter',0,1.35,.24,.7,.8,.8,0xffffff);pen.label('volt',0,1.2,.4,.13,.13)}}
export class Label extends Fixture{ // Paper or enamel on the wall: flyer, gig, lost, notice, hours, smoke, park, volt, plate, advert, hazard, recycle, drink, maker, freight, tag.
 static defaults={kind:'notice',width:.42,height:.3,y:1.6};
 draw(pen){pen.label(this.kind,0,0,this.z||.02,this.width,this.height)}
}
export class Lanterns extends Fixture{
 static defaults={count:5,color:[2.1,.3,.09]};
 draw(pen){for(let k=0;k<this.count;k++){
  const x=(k-(this.count-1)/2)*.7;
  for(const [dy,r,v] of [[0,.32,1],[.14,.27,.8],[-.14,.27,.8]])pen.block('bulb',x,2.62+dy,.95,r,.15,r,this.color.map(c=>c*v));
  for(const dy of [-.23,.23])pen.block('tube',x,2.62+dy,.95,.17,.05,.17,0x101114);
 }}
}

// ——— Things that stand on the pavement: by a wall or on their own.
export class Vending extends Thing{
 static defaults={color:0xa01526,panel:'あったか'};
 draw(pen){pen.block('vending',0,0,.48,1,1,1,this.color);pen.sign('vending',this.panel,0,1.28,.852,.93,1.06,{color:[.75,.9,1],power:1.5,glow:1.2});pen.block('drinks',0,0,.852,1,1,1,0xffffff);
  for(const k of [-1,1])pen.label('drink',k*.526,1.12,.48,.6,1.1,{ry:k*Math.PI/2});pen.label('recycle',-.33,.56,.845,.17,.17);pen.solid(1.6,1.3,0,.48)}
}
export class Stack extends Thing{ // kind: crate, carton, bag.
 static defaults={kind:'crate',color:0xb58a1e,count:4};
 draw(pen){const bag=this.kind==='bag';for(let k=0;k<this.count;k++){const up=k===3;pen.block(this.kind,(k%3)*.62,up&&!bag?.36:0,.48+(up&&bag?.35:0),1,1,1,this.kind==='carton'?0xffffff:this.color,{ry:pen.range(-.25,.25)})}}
}
export class Planter extends Thing{static defaults={size:1};draw(pen){const s=this.size;pen.block('planter',0,0,.48,s,s,s,0xffffff);pen.plant(0,.4*s,.48,.42*s)}}
export class MenuBoard extends Thing{draw(pen){pen.block('board',0,0,.95,1,1,1,0xffffff)}}
export class Bicycle extends Thing{static defaults={color:0x9b2a2a};draw(pen){pen.block('bicycle',0,0,0,1,1,1,this.color)}}
export class Bollard extends Thing{draw(pen){pen.block('bollard',0,0,0,1,1,1,0xffffff)}}
export class GuardRail extends Thing{
 static defaults={length:2.1};
 draw(pen){for(const y of [.45,.8])pen.block('tube',0,y,0,.05,this.length,.05,0xb9bec2,{rz:Math.PI/2});for(const k of [-.5,.5])pen.block('tube',k*this.length,.42,0,.065,.84,.065,0xb9bec2)}
}
export class StreetLamp extends Thing{ // The arm reaches out along +z.
 draw(pen){
  pen.block('tube',0,3.2,0,.15,6.4,.15,0x2f3640,{detail:false});pen.block('tube',0,.35,0,.32,.7,.32,0x2f3640);pen.seg([0,6.3,0],[0,6.75,1.9],.09,0x2f3640);
  pen.block('metal',0,6.72,2.2,.36,.12,1.05,0x2f3640);pen.block('glow',0,6.64,2.2,.28,.05,.9,WARM,{detail:false});
  pen.light(0,4.2,2.2,[1,.72,.44],1.5,12);pen.lamp(0,6.55,2.2);pen.solid(.6,.6);
  pen.block('metal',0,2.35,.1,.44,.44,.03,0xb9bec2);pen.label(pen.pick(['park','smoke']),0,2.35,.118,.42,.42);pen.label(pen.pick(['park','smoke']),0,2.35,.083,.42,.42,{ry:Math.PI});
 }
}
export class PowerPole extends Thing{
 static defaults={transformer:false,next:0,across:0,wall:0}; // Cable runs: to the next pole along x, over the street and to a wall along z.
 draw(pen){
  pen.block('tube',0,5,0,.27,10,.27,0x5b5a58,{detail:false});pen.solid(.8,.8);
  for(const k of [-1,1]){ // Enamel plates, a hazard band and flyers wrap the pole.
   pen.block('metal',k*.15,2.75,0,.02,1.3,.33,0x9aa0a4);pen.label(k>0?'plate':'advert',k*.162,2.75,0,.31,1.26,{ry:k*Math.PI/2});
   pen.label('hazard',k*.139,.62,0,.24,.62,{ry:k*Math.PI/2});pen.label('hazard',0,.62,k*.139,.24,.62,{ry:k>0?0:Math.PI});pen.label(pen.pick(['flyer','lost','gig']),0,1.55,k*.139,.21,.29,{ry:k>0?0:Math.PI});
  }
  for(const y of [8.6,9.4])pen.block('metal',0,y,0,.1,.1,2.1,0x484d54);
  for(const q of [-.8,0,.8]){pen.block('tube',0,9.55,q,.1,.22,.1,0xcfd3d2);if(this.next)pen.wire([0,9.6,q],[this.next,9.6,q],1.1)}
  if(this.transformer)pen.block('tube',.42,7.5,0,.55,.95,.55,0x7b8186);
  if(this.across)pen.wire([0,8.4,0],[11,7.9,this.across],1,.035);
  if(this.wall)pen.wire([0,8,0],[1,9,this.wall],.35);
 }
}
export class Tree extends Thing{
 static defaults={height:3,crown:11};
 draw(pen){
  const h=this.height;pen.block('stone',0,.02,0,.9,.03,.75,0x23262b);pen.seg([0,0,0],[.12,h,0],.13,0x3b2d22);
  for(let k=0;k<this.crown;k++){const a=k*2.4,r=.35+.75*pen.rnd(),tip=[Math.cos(a)*r,h+pen.range(-.3,1.3),Math.sin(a)*r*.8];pen.seg([.1,h-.5,0],tip,.045,0x3b2d22);pen.foliage(...tip,.62)}
  pen.solid(.6,.6);
 }
}
export class TrafficLight extends Thing{ // The arm reaches out along +z.
 draw(pen){
  pen.block('tube',0,2.6,0,.13,5.2,.13,0x3a4048);pen.seg([0,5,0],[0,5.2,3],.08,0x3a4048);pen.block('metal',0,5.15,3,.24,.36,1.15,0x20252c);
  [[.1,1.9,1],[.12,.1,.03],[.14,.03,.03]].forEach((color,k)=>pen.block('glow',0,5.15,2.65+k*.35,.27,.22,.22,color));
  pen.light(0,4.8,3,[.1,1,.6],.35,6);pen.solid(.6,.6);
 }
}
// ——— Furniture, for a Shop or for the pavement.
export class Shelf extends Thing{static defaults={goods:'books'};draw(pen){pen.block(this.goods+Math.floor(pen.rnd()*3),0,0,0,1,1,1,0xffffff)}} // goods: books, groceries. The back is at z=0.
export class Fridge extends Thing{draw(pen){pen.block('fridge',0,0,0,1,1,1,0xffffff)}}
export class Counter extends Thing{static defaults={width:2.4};draw(pen){pen.block('counter',0,0,0,this.width,1,1,0xffffff)}}
export class Table extends Thing{static defaults={dressing:'none',color:0xffffff};draw(pen){pen.block('table',0,0,0,1,1,1,this.color);if(this.dressing!=='none')pen.block(this.dressing,0,.75,0,1,1,1,0xffffff)}} // dressing: none, dishes, stacks, fruit.
export class Chair extends Thing{static defaults={color:0xffffff};draw(pen){pen.block('chair',0,0,0,1,1,1,this.color)}}
export class Stool extends Thing{static defaults={color:0xffffff};draw(pen){pen.block('stool',0,0,0,1,1,1,this.color)}}
export class Till extends Thing{draw(pen){pen.block('till',0,0,0,1,1,1,0xffffff,{ry:Math.PI})}}
export class Dishes extends Thing{draw(pen){pen.block('dishes',0,0,0,1,1,1,0xffffff)}}
export class Pendant extends Thing{static defaults={y:2.42};draw(pen){pen.block('pendant',0,0,0,1,1,1,0xffffff);pen.block('bulb',0,0,0,.2,.03,.2,[4,3,1.8])}}
export class Person extends Thing{ // Looks along +z.
 static defaults={apron:false,cap:false,shirt:null,skin:null,hair:null};
 draw(pen){
  const shirt=this.shirt??pen.pick([0xc9c4b6,0x2b3a52,0x6e2a26,0x4e5b46,0x8b8f96]),skin=this.skin??pen.pick([0xe0b89f,0xc79a7e,0xeecbb4,0x94694f]),hair=this.hair??pen.pick([0x0d0c0e,0x1e1613,0x3c2618,0x2a2a2e]),nod=pen.range(-.05,.1);
  pen.block('coat',0,.93,0,1,1,1,shirt);pen.block('neck',0,1.58,.004,1,1,1,skin);pen.block('head',0,1.645,.022,1.1,1.08,1.1,skin,{pitch:nod});
  if(this.cap){pen.block('cap',0,1.7,.0,1,1,1,0xe9e6dc,{pitch:nod})}else pen.block(pen.rnd()<.5?'hair':'bob',0,1.645,.022,1.1,1.08,1.1,hair,{pitch:nod});
  if(this.apron){pen.block('apron',0,.93,.003,1,1,1,0x1f3a33);for(const s of [-1,1])pen.seg([s*.095,1.32,.135],[s*.07,1.475,.06],.02,0x1f3a33)}
  for(const s of [-1,1]){
   const raise=pen.range(.1,.4),wrist=raise+pen.range(.7,1.1),y=1.385-.28*Math.cos(raise),z=.28*Math.sin(raise);
   pen.block('arm',s*.205,1.385,0,1,1,1,shirt,{pitch:-raise});pen.block('fore',s*.212,y,z,1,1,1,shirt,{pitch:-wrist});pen.block('hand',s*.212,y-.28*Math.cos(wrist),z+.28*Math.sin(wrist),1,1,1,skin,{pitch:-wrist});
   pen.block('leg',s*.085,.9,0,1,1,1,0x1d2230);pen.block('shoe',s*.085,.045,.05,1,1,1,0x15171c);
  }
 }
}

export class Container extends Thing{static defaults={color:0x7c2f27};draw(pen){pen.block('ribbed',0,1.25,0,8.4,2.5,2.5,this.color,{detail:false});for(const k of [-1,1])pen.label('freight',2.6*k,1.7,k*1.262,2.1,1.4,{ry:k>0?0:Math.PI})}}

// ——— Roof parts.
export class WaterTank extends Thing{draw(pen){pen.block('tank',0,0,0,1,1,1,0xffffff,{detail:false})}}
export class Chiller extends Thing{draw(pen){pen.block('chiller',0,0,0,1,1,1,0xffffff,{detail:false})}}
export class Antenna extends Thing{static defaults={height:9};draw(pen){const h=this.height;pen.block('tube',0,h/2,0,.12,h,.12,0x7a838d,{detail:false});pen.block('glow',0,h+.1,0,.26,.26,.26,[4,.15,.12],{detail:false})}}
export class RoofRoom extends Thing{static defaults={width:4,depth:4,height:3,color:0x3a404b};draw(pen){pen.block('stone',0,this.height/2,0,this.width,this.height,this.depth,this.color,{detail:false})}}
