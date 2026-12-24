// Human shapes modelled as distance fields and meshed in workers while the game loads; crowd.mjs draws them.
// Rest pose: metres, feet at y=0, looking along +z, arms held 35 degrees away from the body. Paint code reads vL, the rest position.

const {min,max,abs,hypot,sqrt,floor}=Math, clamp=(v,a=0,b=1)=>min(b,max(a,v)), step=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
const join=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25}, carve=(a,b,k)=>-join(-a,b,k); // Smooth union, smooth difference.
const ball=(x,y,z,a,b,c,r)=>hypot(x-a,y-b,z-c)-r;
const egg=(x,y,z,a,b,c,p,q,r)=>{x-=a;y-=b;z-=c;const k=hypot(x/p,y/q,z/r);return k*(k-1)/max(1e-6,hypot(x/p/p,y/q/q,z/r/r))};
const rod=(x,y,z,[a,b,c],[d,e,f],r,s=r)=>{const u=d-a,v=e-b,w=f-c,t=clamp(((x-a)*u+(y-b)*v+(z-c)*w)/(u*u+v*v+w*w));return hypot(x-a-u*t,y-b-v*t,z-c-w*t)-r-(s-r)*t};
const slab=(x,y,z,p,q,r,e)=>{x=abs(x)-p+e;y=abs(y)-q+e;z=abs(z)-r+e;return hypot(max(x,0),max(y,0),max(z,0))+min(0,max(x,y,z))-e};
const grain=(a,b,c)=>{let h=Math.imul(a,374761393)^Math.imul(b,668265263)^Math.imul(c,2147483647);h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296};
const lump=(x,y,z)=>{ // Value noise.
 const a=floor(x),b=floor(y),c=floor(z);x-=a;y-=b;z-=c;x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z);
 const row=(j,k)=>grain(a,j,k)*(1-x)+grain(a+1,j,k)*x;
 return (row(b,c)*(1-y)+row(b+1,c)*y)*(1-z)+(row(b,c+1)*(1-y)+row(b+1,c+1)*y)*z;
};
// Trunk from horizontal sections [y, half width, depth in front, depth behind].
const trunk=sections=>(x,y,z)=>{
 let i=0;while(i<sections.length-2&&y>sections[i+1][0])i++;
 const a=sections[i],b=sections[i+1],t=step(a[0],b[0],y),w=a[1]+(b[1]-a[1])*t,k=z>0?2:3,d=a[k]+(b[k]-a[k])*t;
 return max(((abs(x/w)**2.3+abs(z/d)**2.3)**(1/2.3)-1)*min(w,d),sections[0][0]-y,y-sections.at(-1)[0]);
};

// Surface nets over the field; far cells are skipped in blocks of four.
function mesh(field,[x0,y0,z0],[x1,y1,z1],cell,bones){
 const nx=Math.ceil((x1-x0)/cell/4)*4+1,ny=Math.ceil((y1-y0)/cell/4)*4+1,nz=Math.ceil((z1-z0)/cell/4)*4+1,v=new Float32Array(nx*ny*nz).fill(1),at=(i,j,k)=>i+nx*(j+ny*k);
 for(let k=0;k<nz-1;k+=4)for(let j=0;j<ny-1;j+=4)for(let i=0;i<nx-1;i+=4){
  const d=field(x0+(i+2)*cell,y0+(j+2)*cell,z0+(k+2)*cell),skip=abs(d)>cell*8;
  for(let c=0;c<=4;c++)for(let b=0;b<=4;b++)for(let a=0;a<=4;a++){const q=at(i+a,j+b,k+c);if(skip){if(v[q]===1)v[q]=d}else if((a<4||i+4===nx-1)&&(b<4||j+4===ny-1)&&(c<4||k+4===nz-1)||v[q]===1||abs(v[q])>cell*5)v[q]=field(x0+(i+a)*cell,y0+(j+b)*cell,z0+(k+c)*cell)}
 }
 const index=new Int32Array(nx*ny*nz).fill(-1),position=[],normal=[],tone=[],leg=[],arm=[],faces=[],e=cell*.5;
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
  let n=0,px=0,py=0,pz=0;
  const c=[0,1,2,3,4,5,6,7].map(q=>v[at(i+(q&1),j+(q>>1&1),k+(q>>2))]),inside=c.filter(d=>d<0).length;
  if(!inside||inside===8)continue;
  for(let q=0;q<8;q++)for(const b of [1,2,4])if(!(q&b)&&c[q]<0!==c[q|b]<0){const t=c[q]/(c[q]-c[q|b]);px+=(q&1)+(b===1?t:0);py+=(q>>1&1)+(b===2?t:0);pz+=(q>>2)+(b===4?t:0);n++}
  let x=x0+(i+px/n)*cell,y=y0+(j+py/n)*cell,z=z0+(k+pz/n)*cell;
  let gx=field(x+e,y,z)-field(x-e,y,z),gy=field(x,y+e,z)-field(x,y-e,z),gz=field(x,y,z+e)-field(x,y,z-e);const l=hypot(gx,gy,gz)||1;gx/=l;gy/=l;gz/=l;
  index[at(i,j,k)]=position.length/3;position.push(x,y,z);normal.push(gx,gy,gz);
  let light=1;for(const h of [.008,.024])light*=clamp(.35+.65*field(x+gx*h,y+gy*h,z+gz*h)/h);
  const w=bones(x,y,z);tone.push(w.kind??0,light);leg.push(...w.leg);arm.push(...w.arm);
 }
 const quad=(a,b,c,d,flip)=>{if(min(a,b,c,d)<0)return;flip?faces.push(a,c,b,a,d,c):faces.push(a,b,c,a,c,d)};
 for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
  const s=v[at(i,j,k)]<0;
  if(s!==v[at(i+1,j,k)]<0)quad(index[at(i,j-1,k-1)],index[at(i,j,k-1)],index[at(i,j,k)],index[at(i,j-1,k)],!s);
  if(s!==v[at(i,j+1,k)]<0)quad(index[at(i-1,j,k-1)],index[at(i-1,j,k)],index[at(i,j,k)],index[at(i,j,k-1)],!s);
  if(s!==v[at(i,j,k+1)]<0)quad(index[at(i-1,j-1,k)],index[at(i,j-1,k)],index[at(i,j,k)],index[at(i-1,j,k)],!s);
 }
 return {position,normal,tone,leg,arm,faces};
}
const mirrored=m=>({position:m.position.map((v,i)=>i%3?v:-v),normal:m.normal.map((v,i)=>i%3?v:-v),tone:m.tone,leg:m.leg.map((v,i)=>i%4?v:1-v),arm:m.arm.map((v,i)=>i%4?v:-v),faces:m.faces.map((_,i)=>m.faces[i-i%3+2-i%3])});

// Joints. The shader bends around the same points.
export const SIN=.5736, COS=.8192, SHOULDER=[.158,1.378,-.012], ELBOW=[.158+.285*SIN,1.378-.285*COS,-.012], WRIST=[.158+.535*SIN,1.378-.535*COS,-.006];
export const EYES=1.612, HIP=.9, KNEE=.48, ANKLE=.085;
const along=(x,y)=>(abs(x)-SHOULDER[0])*SIN+(SHOULDER[1]-y)*COS;
const nod=y=>step(1.44,1.54,y), RIGID=[0,0,0,0];

// Heads: skull, jaw, lids, lips and ears; the eyes are balls of their own.
export const EYE=[.0315,0,.0655];
const face=female=>{
 const j=female?.92:1, brow=female?.0065:.0098, lip=female?1.18:1, nose=female?.88:1;
 return (X,Y,z)=>{
  const x=abs(X),y=Y-EYES;
  let d=egg(x,y,z,0,.026,-.014,.0745,.084,.095);
  d=join(d,egg(x,y,z,0,-.036,.02,.0605*j,.076,.063),.03);
  d=join(d,rod(x,y,z,[.05*j,-.05,-.004],[.017*j,-.092,.05],.0165),.03);
  d=join(d,ball(x,y,z,.006,-.096,.0585,female?.0125:.0155),.02);
  d=join(d,ball(x,y,z,.045*j,-.021,.043,.0195),.026);
  d=join(d,rod(x,y,z,[.013,.0175,.0785],[.046,.0165,.0585],brow),.016);
  d=carve(d,egg(x,y,z,.0315,-.001,.092,.018,.0125,.0165),.013);
  d=join(d,rod(x,y,z,[0,.012,.078],[0,-.027,.0955*(.1+.9*nose)+.004],.0058,.0078*nose),.013);
  d=join(d,ball(x,y,z,0,-.031,.0985*(.1+.9*nose)+.0025,.0088*nose),.008);
  d=join(d,ball(x,y,z,.0105*nose,-.035,.0885,.0066*nose),.006);
  d=carve(d,egg(x,y,z,.0056*nose,-.0425,.0925,.0032,.004,.0055),.003);
  d=join(d,egg(x,y,z,0,-.062,.061,.028,.021,.0225),.016);
  d=carve(d,rod(x,y,z,[0,-.047,.0955],[0,-.055,.0915],.0022),.006); // Groove under the nose.
  d=join(d,rod(x,y,z,[.002,-.0605,.0838],[.0205,-.0645,.0705],.0042*lip,.0016),.005);
  d=join(d,rod(x,y,z,[0,-.0705,.0826],[.017,-.0665,.0712],.0056*lip,.002),.005);
  d=carve(d,rod(x,y,z,[0,-.0655,.0905],[.0195,-.0652,.0785],.0012),.004);
  d=carve(d,ball(x,y,z,0,-.083,.0855,.0065),.012);
  { // Lids wrap the eyeball and leave an almond open.
   const u=(x-EYE[0])/.0148,open=max(abs(y+.0011-.0013*u)-.0043*max(0,1-u*u)**.7,-(z-.066));
   d=join(d,max(ball(x,y,z,...EYE,.0141),-open*.8),.004);d=max(d,-max(open,ball(x,y,z,...EYE,.021)));
  }
  let ear=egg(x-.0035*step(-.02,.03,y),y,z+.18*y,.0765,-.004,-.012,.0085,.031,.0185);
  ear=carve(ear,egg(x,y,z+.18*y,.0855,-.003,-.008,.0055,.0185,.0095),.004);d=join(d,ear,.005);
  const neck=female?.046:.055;
  d=join(d,rod(x,y,z,[0,-.24,-.028],[0,-.05,-.022],neck+.006,neck),.024);
  return join(d,rod(x,y,z,[.02,-.2,.012],[.056,-.045,-.022],.009),.02);
 };
};
const headBones=(x,y)=>({leg:RIGID,arm:[0,0,0,nod(y)]});
const eyeball=()=>{
 const o={position:[],normal:[],tone:[],leg:[],arm:[],faces:[]},n=18,m=12;
 for(let i=0;i<=m;i++)for(let k=0;k<=n;k++){
  const a=Math.PI*i/m,b=2*Math.PI*k/n,v=[Math.sin(a)*Math.sin(b),Math.cos(a),Math.sin(a)*Math.cos(b)],q=i*(n+1)+k;
  o.position.push(EYE[0]+v[0]*.0126,EYE[1]+EYES+v[1]*.0126,EYE[2]+v[2]*.0126);o.normal.push(...v);o.tone.push(1,1);o.leg.push(...RIGID);o.arm.push(0,0,0,1);
  if(i<m&&k<n)o.faces.push(q,q+n+1,q+1,q+1,q+n+1,q+n+2);
 }
 return o;
};

// A relaxed hand on the end of the raised arm: u points to the thumb side, v to the palm, t down the arm.
const hand=(x,y,z)=>{
 const a=x-WRIST[0],b=y-WRIST[1],t=a*SIN-b*COS,v=-a*COS-b*SIN,u=z-WRIST[2];
 let d=rod(u,v,t,[0,0,-.09],[0,0,.012],.0255,.0225);
 d=join(d,slab(u-.001,v,t-.05,.037-.05*max(0,.03-t),.0125,.042,.011),.02);
 d=join(d,egg(u,v,t,.022,.007,.035,.014,.012,.026),.012);
 [[.0285,.071,.0083],[.0098,.08,.0086],[-.0092,.074,.0082],[-.0272,.058,.0073]].forEach(([o,l,r],i)=>{
  const k=.16+.07*i,m=[o*1.04,.006+l*k*.5,.084+l*.42],n=[o*1.02,.012+l*(k+.26),.084+l*.72],q=[o,.018+l*(k+.62),.084+l*.86];
  d=join(d,min(rod(u,v,t,[o,0,.08],m,r,r*.95),rod(u,v,t,m,n,r*.96,r*.88),rod(u,v,t,n,q,r*.88,r*.76)),.005);
 });
 return join(d,min(rod(u,v,t,[.024,.004,.018],[.046,.012,.052],.0125,.0098),rod(u,v,t,[.046,.012,.052],[.05,.02,.08],.0098,.008)),.009);
};
const handBones=(x,y)=>({kind:-step(.074,.09,(x-WRIST[0])*SIN-(y-WRIST[1])*COS),leg:RIGID,arm:[1,1,1,0]}); // Negative kinds are fingers.

// Clothes: a trunk, sleeves and creases gathered where cloth is squeezed.
const crease=(x,y,z,size=.006)=>{const w=lump(x*7+3,y*5,z*7)*2.2,a=abs(lump(x*11+w,y*17+w,z*11)*2-1),b=abs(lump(x*23,y*34+w*2,z*23+5)*2-1);return size*((1-a)**2*1.1+(1-b)**2*.45-.45)};
const near=(x,y,z,[a,b,c],r)=>Math.exp(-((abs(x)-a)**2+(y-b)**2+(z-c)**2)/r/r);
const top=({sections,sleeve=[.059,.054,.045],cuff=WRIST,collar=null,hood=false,hem=.0,folds=.006,quilt=0})=>{
 const body=trunk(sections);
 const sleeveOf=(x,y,z)=>{const a=abs(x);return max(min(rod(a,y,z,SHOULDER,ELBOW,sleeve[0],sleeve[1]),rod(a,y,z,ELBOW,cuff,sleeve[1],sleeve[2])),along(x,y)-(cuff===WRIST?.53:.13))};
 const field=(x,y,z)=>{
  const s=along(x,y);let d=join(join(body(x,y,z),rod(abs(x),y,z,[.05,1.432,-.022],[.15,1.372,-.014],.046,.05),.04),sleeveOf(x,y,z),.05);
  const squeeze=near(x,y,z,ELBOW,.085)+.7*near(x,y,z,WRIST,.07)+.8*near(x,y,z,[.145,1.3,.02],.08)+.55*Math.exp(-(((y-1.05)/.07)**2));
  d-=crease(x,y,z,folds*(.55+1.15*squeeze));
  if(quilt&&s<.5){const q=abs(((abs(x)>.17?s*1.1+.2:y)/quilt)%1-.5)*2;d-=.011*(1-q**3)-.004}
  if(hem){d=join(d,max(abs(body(x,y,z))-.006,abs(y-sections[0][0]-.022)-.022),.006)}
  const neck=hypot(x,z+.022);
  if(collar)d=join(d,max(abs(neck-collar[0]-.12*(y-1.47)*(z>0?1.6:.4))-.0055,1.43-y,y-collar[1]+.18*max(0,z)),.012);
  if(hood)d=join(d,max(egg(x,y,z,0,1.45,-.075,.115,.068,.075),-egg(x,y,z,0,1.5,-.055,.075,.06,.05)),.03);
  return max(d,-max(neck-(collar?collar[0]-.007:.062),1.435+.045*step(.02,-.04,z)-y)); // The neck opening.
 };
 const bones=(x,y,z)=>{
  const s=along(x,y),a=clamp(.5+(body(x,y,z)-sleeveOf(x,y,z))/.055)*step(-.06,.05,s),low=step(1.0,.72,y);
  return {leg:[step(-.13,.13,x),low*.8,step(.6,.35,y)*.35,0],arm:[Math.sign(x)||1,a,a*step(.235,.335,s),0]};
 };
 return {field,bones,low:sections[0][0]};
};
const HE=[[1.05,.162,.112,.108],[1.18,.176,.122,.115],[1.3,.186,.124,.118],[1.36,.17,.108,.108],[1.42,.118,.08,.09],[1.46,.082,.066,.078],[1.5,.06,.058,.07]];
const SHE=[[1.06,.133,.096,.094],[1.16,.147,.108,.1],[1.27,.158,.126,.102],[1.35,.15,.096,.096],[1.415,.102,.07,.08],[1.455,.07,.058,.07],[1.49,.052,.05,.062]];
const TOPS={
 jacket:()=>top({sections:[[.86,.18,.124,.134],[.95,.18,.124,.13],...HE],collar:[.064,1.5],hem:1,folds:.0065}),
 puffer:()=>top({sections:[[.88,.182,.13,.128],[.96,.19,.14,.136],...HE.map(([y,w,a,b])=>[y,w+.012,a+.016,b+.014])],sleeve:[.068,.066,.05],collar:[.069,1.515],hem:1,folds:.003,quilt:.075}),
 hoodie:()=>top({sections:[[.87,.178,.122,.134],[.95,.186,.13,.134],...HE],sleeve:[.061,.058,.045],hood:true,hem:1,folds:.008}),
 coat:()=>top({sections:[[.5,.2,.142,.15],[.75,.188,.132,.152],[.93,.179,.12,.138],...SHE],sleeve:[.05,.048,.043],collar:[.056,1.49],folds:.006}),
 trench:()=>top({sections:[[.56,.206,.146,.15],[.8,.194,.136,.15],[.95,.182,.124,.136],...HE],collar:[.065,1.505],folds:.0065}),
 blouse:()=>top({sections:[[.9,.164,.116,.134],[.98,.15,.108,.118],...SHE],sleeve:[.047,.044,.035],collar:[.051,1.475],folds:.006}),
 shirt:()=>top({sections:[[.88,.174,.118,.134],[.97,.17,.116,.122],...HE],sleeve:[.055,.051,.042],collar:[.064,1.5],folds:.007}),
};
const trousers=female=>{
 const w=female?.94:1,k=female?.86:1;
 const field=(x,y,z)=>{
  const a=abs(x);let d=egg(a,y,z,0,.945,-.004,.149*w,.115,.1*w);
  d=join(d,ball(a,y,z,0.066,.905,-.034,.07),.04);
  const leg=min(rod(a,y,z,[.09,.88,-.002],[.097,KNEE,.006],.083*w,.066*k),rod(a,y,z,[.097,KNEE,.006],[.103,.06,-.012],.066*k,.06*k));
  d=join(d,leg,.03);
  const squeeze=near(x,y,z,[.1,.47,.0],.09)+.9*near(x,y,z,[.103,.12,0],.07)+.7*near(x,y,z,[.05,.84,.07],.07);
  return max(d-crease(x,y*1.05,z,.0045+.0065*squeeze),.055-y,y-1.04);
 };
 return {field,low:.05,bones:(x,y)=>({leg:[x>0?1:0,step(.965,.8,y),step(.56,.4,y),step(.1,.06,y)*.5],arm:RIGID})};
};
const shoe=(x,y,z)=>{
 x-=.105;const u=x-.12*(z-.03)*.4;
 let d=join(egg(u,y,z,0,.046,.075,.041,.036,.082),egg(u,y,z,0,.06,-.012,.036,.052,.062),.04);
 d=join(d,rod(u,y,z,[0,.05,-.022],[0,.11,-.016],.036),.02);
 const width=.043-.35*max(0,.0-z)*.12,sole=max(hypot(max(0,abs(z-.04)-.075),0)+abs(u)*0-.0,0);
 return min(d,hypot(max(0,hypot(u,max(0,abs(z-.045)-.072))-width+.006),max(0,abs(y-.014)-.008))-.006+sole*0);
};

// Hair: a cap over the skull, thin at the hairline and combed into locks.
const hair=({line,length=0,thick,fringe=0,volume=0,tail=false,part=0,crop=false})=>(x,Y,z)=>{
 const y=Y-EYES,a=abs(x),angle=Math.atan2(x-part*.03,z+.02);
 const comb=y>-.02?lump(angle*7+9,y*9,(z+x)*6)*.6+lump(angle*17,y*16,4)*.4:lump(angle*8+9,y*5,2)*.6+lump(angle*19,y*7,4)*.4, tips=lump(angle*26+3,y*8,z*8);
 const side=crop?step(.064,.034,z):step(.055,-.005,z), edge=line+.012*(tips-.5)-.014*(a/.05)**2*(1-side)-side*(line+(crop?.004:.012))-step(.0,-.05,z)*(crop?.064:.07)-fringe*(.6+.8*tips)*step(.068,.03,abs(x-part*.024))*(1-side);
 const long=length>.05, body=long&&z<.03?1:step(0,.03,y-edge); // Locks taper towards the forehead.
 let d=egg(x,y,z,0,.028,-.017,.076+thick*.7,.086+thick,.097+thick)+(1-body)*(thick*.75+.001)-volume*step(.01,.09,y)*(.35+comb)*body-.009*(comb-.5)*body;
 if(long){
  const r=hypot(a/(.083+thick*.7+.05*max(0,-y-.05)),(z+.022)/(.086+thick),max(0,y+.005)/(.108+thick))-1;
  d=join(d,max(r*.083-.007*(comb-.5),-(y+length+.02*(tips-.5)),z-.04+.3*max(0,-y-.03)+.01*comb),.02);
 }
 d=max(d,(long?min(edge-y,max(z-.032+.012*comb,-(y+length+.02*(tips-.5)))):edge-y)*.8);
 return tail?min(join(d,ball(x,y,z,0,.035,-.122,.022),.02),rod(x,y,z,[0,.03,-.132],[0,-.12,-.128],.025,.012)-.007*comb):d;
};
const HAIRS={
 crop:hair({line:.07,thick:.0045,volume:.012,crop:true}),
 parted:hair({line:.07,thick:.01,volume:.018,fringe:.03,part:1}),
 bob:hair({line:.07,length:.1,thick:.011,fringe:.04}),
 long:hair({line:.072,length:.215,thick:.009,fringe:.016,part:1}),
 tail:hair({line:.07,thick:.005,fringe:.008,tail:true}),
};

// Shapes by name; both sexes share the hands. A second, coarser set serves the distance.
const pair=m=>[m,mirrored(m)];
export const SHAPES={hand:k=>pair(mesh(hand,[.355,.65,-.09],[.675,1.0,.1],.0045*(k>1?2:1),handBones)),
 shoe:k=>pair(mesh(shoe,[.04,-.015,-.09],[.175,.16,.18],.0065*(k>1?2:1),()=>({kind:1,leg:[1,1,1,1],arm:RIGID}))),
 cap:k=>[mesh((x,Y,z)=>{const y=Y-EYES-.052,d=join(max(hypot(x,z+.016)-.099-.06*max(0,y),abs(y)-.034),egg(x,y,z,0,.058,-.018,.122,.044,.122),.02);return d-crease(x,y+1,z,.006*step(.03,.06,y))},[-.14,1.6,-.16],[.14,1.77,.13],.006*(k>1?2:1),()=>({leg:RIGID,arm:[0,0,0,1]}))],
 apron:k=>{const t=TOPS.shirt();return [mesh((x,y,z)=>{const d=t.field(x,max(y,.9),z),w=y>1.08?.105-.12*(y-1.08):.105+.075*step(1.08,1.02,y);return min(max(d-.013,abs(x)-w,.03-z,.6-y,y-1.3),max(d-.01,abs(abs(x)-.1+.32*max(0,y-1.28))-.012,.0-z,1.28-y,y-1.45))},[-.2,.57,-.02],[.2,1.47,.18],.0105*(k>1?1.8:1),()=>({leg:RIGID,arm:RIGID}))]}};
for(const sex of ['he','she']){
 SHAPES['head.'+sex]=k=>[mesh(face(sex==='she'),[-.098,1.36,-.125],[.098,1.735,.118],.0036*(k>1?2.4:1),headBones),...pair(eyeball())];
 SHAPES['legs.'+sex]=k=>{const t=trousers(sex==='she');return [mesh(t.field,[-.2,.03,-.17],[.2,1.07,.17],.0135*(k>1?2.3:1),t.bones)]};
}
for(const name in TOPS)SHAPES['top.'+name]=k=>{const t=TOPS[name]();return [mesh(t.field,[-.56,t.low-.03,-.21],[.56,1.56,.21],.0135*(k>1?2.4:1),t.bones)]};
for(const name in HAIRS)SHAPES['hair.'+name]=k=>[mesh(HAIRS[name],[-.125,1.37,-.19],[.125,1.76,.115],.0052*(k>1?2.1:1),(x,y)=>({leg:RIGID,arm:[0,0,0,max(nod(y),y<EYES-.1?.75:0)]}))];

// Joins parts into the arrays one batch needs.
export function build(name,far){
 const parts=SHAPES[name](far?2:1),faces=[],out={};let base=0;
 for(const p of parts){for(const i of p.faces)faces.push(i+base);base+=p.position.length/3}
 for(const key of ['position','normal','tone','leg','arm'])out[key]=Float32Array.from(parts.flatMap(p=>p[key]));
 out.index=Uint32Array.from(faces);return out;
}
if(typeof WorkerGlobalScope!=='undefined')self.onmessage=({data:[name,far]})=>{const out=build(name,far);self.postMessage(out,Object.values(out).map(a=>a.buffer))};
