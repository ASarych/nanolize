// People: loads the shapes from human.mjs, bends them in the vertex shader and draws everybody in shared batches.
import * as THREE from 'three';
import {SHAPES,EYE,EYES,HIP,KNEE,ANKLE,SIN,COS,SHOULDER,ELBOW,WRIST} from './human.mjs';

export const LOOKS={
 he:{tops:['jacket','puffer','hoodie','trench'],hair:['crop','parted']},she:{tops:['coat','blouse','puffer','coat'],hair:['bob','long','tail']},
 skin:[0xc4947a,0xae7c5f,0xcfa08a,0x7d533c,0xc79a7e],shade:[0x14100f,0x1a1210,0x2c1c14,0x0e0c0d,0x4a3222,0x55504c],
 top:[0x2b3a4f,0x8a6a4c,0x24262b,0x6e2a2c,0x5c6b58,0xa39c8c,0x39424f,0x7a4a2a],legs:[0x1c1f28,0x2a3650,0x3a342e,0x23252b],
};
const NEAR=7, MANY=140;

// Meshes every shape on the spare processor cores.
export async function figures(){
 const jobs=Object.keys(SHAPES).flatMap(name=>[[name,false],[name,true]]).sort((a,b)=>a[1]-b[1]||b[0].startsWith('head')-a[0].startsWith('head')),shapes={};
 await Promise.all(Array.from({length:Math.max(1,Math.min(8,(navigator.hardwareConcurrency??4)-1))},async()=>{
  const worker=new Worker(new URL('./human.mjs',import.meta.url),{type:'module'});
  try{for(let job;job=jobs.shift();)shapes[job[0]+(job[1]?'.far':'')]=await new Promise((done,fail)=>{worker.onmessage=e=>done(e.data);worker.onerror=e=>fail(Error('Shape '+job[0]+': '+e.message));worker.postMessage(job)})}
  finally{worker.terminate()}
 }));
 return shapes;
}

// Vertex code: aPose is phase, stride, right hand raised (an umbrella), both hands busy in front.
const POSE=`attribute vec4 aPose,aRoom;attribute vec2 aTone;attribute vec4 aLeg,aArm;varying vec2 vTone;varying vec4 vRoom;
vec3 bend(vec3 v,vec3 axis,float a){float c=cos(a),s=sin(a);return v*c+cross(axis,v)*s+axis*dot(axis,v)*(1.-c);}
float pulse(float t,float at,float width){return exp(-(1.-cos(t-at))/width);}
vec3 gait(float t,float a){ // Hip, knee and ankle angles; the heel lands at t=0.
 return vec3(.44*cos(t)+.07-.1*pulse(t,3.7,.3),.07+.24*pulse(t,.8,.16)+1.02*pulse(t,4.45,.3),-.42*pulse(t,3.75,.12)+.12*pulse(t,5.2,.4)+.12*pulse(t,0.,.1))*a;}
float drop(vec3 g){return ${(HIP-KNEE).toFixed(3)}*cos(g.x)+${(KNEE-ANKLE).toFixed(3)}*cos(g.x-g.y);}
void pose(inout vec3 p,inout vec3 n,vec4 k,float time){
 float a=k.y,t=k.x,idle=1.-a;vec3 R=gait(t,a),L=gait(t+3.14159,a),g=mix(L,R,aLeg.x);
 float side=aArm.x,sway=sin(time*.7+seed*50.)*idle;
 // Arms: elbow, then down to the body, then the swing.
 float hold=side>0.?k.z:0.,busy=k.w,leg=side>0.?cos(t):cos(t+3.14159);
 vec3 S=vec3(side*${SHOULDER[0]},${SHOULDER[1]},${SHOULDER[2]}),E=vec3(side*${ELBOW[0].toFixed(4)},${ELBOW[1].toFixed(4)},${ELBOW[2]}),X=vec3(-1.,0.,0.);
 vec3 hinge=normalize(cross(vec3(side*${SIN},-${COS},0.),vec3(0.,0.,1.)));
 float swing=mix(mix(-.36*leg*a+.03,.62,hold),.42+.1*sin(time*1.7+side*1.3+seed*9.),busy),flex=mix(mix(.22+.26*max(0.,-leg)*a,1.75,hold),1.05+.16*sin(time*2.3+side*2.+seed*9.),busy);
 if(aTone.x<0.){ // Fingers close around a handle.
  float grip=side*aTone.x*mix(.18+.12*busy,1.15,hold);vec3 along=vec3(side*${SIN},-${COS},0.),palm=vec3(-side*${COS},-${SIN},0.),W=vec3(side*${WRIST[0].toFixed(4)},${WRIST[1].toFixed(4)},${WRIST[2]}),Z=vec3(0.,0.,1.);
  float tip=smoothstep(.11,.125,dot(p-W,along))*grip;vec3 J=W+along*.117+palm*.012;p=J+bend(p-J,Z,tip);n=bend(n,Z,tip);J=W+along*.08;p=J+bend(p-J,Z,grip);n=bend(n,Z,grip);
 }
 float e=flex*aArm.z;p=E+bend(p-E,hinge,e);n=bend(n,hinge,e);
 float down=-side*mix(.5,.42,hold)*aArm.y;p=S+bend(p-S,vec3(0.,0.,1.),down);n=bend(n,vec3(0.,0.,1.),down);
 vec3 twist=vec3(0.,1.,0.);float inwards=-side*(.1*hold+.3*busy)*aArm.y;p=S+bend(p-S,twist,inwards);n=bend(n,twist,inwards);
 p=S+bend(p-S,X,swing*aArm.y);n=bend(n,X,swing*aArm.y);
 // Legs from the ankle up.
 float s=aLeg.x*2.-1.;vec3 A=vec3(s*.104,${ANKLE},-.01),K=vec3(s*.097,${KNEE},.004),H=vec3(s*.09,${HIP},0.);
 float q=(g.y-g.x+g.z)*aLeg.w;p=A+bend(p-A,X,q);n=bend(n,X,q);
 p=K+bend(p-K,X,-g.y*aLeg.z);n=bend(n,X,-g.y*aLeg.z);p=H+bend(p-H,X,g.x*aLeg.y);n=bend(n,X,g.x*aLeg.y);
 // Trunk: the shoulders turn against the hips, the chest breathes, the head looks around.
 float up=smoothstep(.95,1.35,rest.y),turn=(.13*up-.07)*cos(t)*a*(1.-aLeg.y)+.03*sway;
 float gaze=(.22*sin(time*.43+seed*30.)+.14*sin(time*.91+seed*60.))*aArm.w,chin=(.05*sin(time*.6+seed*20.)+.1*busy)*aArm.w;
 vec3 N=vec3(0.,1.47,-.02);p=N+bend(p-N,vec3(1.,0.,0.),chin);n=bend(n,vec3(1.,0.,0.),chin);p=N+bend(p-N,twist,gaze);n=bend(n,twist,gaze);
 p.z+=.004*sin(time*1.6+seed*40.)*smoothstep(1.,1.25,rest.y)*step(0.,n.z);
 p=bend(p,twist,turn);n=bend(n,twist,turn);
 float lean=.035*a*smoothstep(.9,1.4,rest.y);p.z+=lean;p.x+=(.016*sin(t)*a+.012*sway)*smoothstep(.1,.9,rest.y);
 p.y+=max(drop(R),drop(L))-${(HIP-ANKLE).toFixed(3)};vTone=aTone;vRoom=aRoom;
 // Everybody gets a build and a face width of their own.
 float skull=aArm.w,wide=1.+mix(.06*sin(seed*31.),.05*sin(seed*77.),skull);p.xz*=wide;p.y+=skull*(p.y-1.5)*.05*sin(seed*113.);
}`.replace('void pose(inout vec3 p,inout vec3 n,vec4 k,float time){','void pose(inout vec3 p,inout vec3 n,vec4 k,float time){vec3 rest=p;float seed=aRoom.w;');

// Fragment code. SKIN paints blood, brows, lips and eyes; vTone holds the kind of surface and the baked shade.
const SKIN=`float shine=.55,rise=0.;{
 vec3 q=vL-vec3(0.,${EYES},0.),base=diffuseColor.rgb;float ex=abs(q.x),w=fwidth(q.x)+fwidth(q.y)+.0002,front=smoothstep(.02,.05,q.z);
 if(vTone.x>.5){ // Eyeball.
  vec2 e=vec2(ex-${EYE[0]},q.y+.0004);float r=length(e),ray=noise(vec2(atan(e.y,e.x)*9.,r*300.));
  vec3 white=vec3(.5,.45,.42)*(1.-.35*smoothstep(.006,.013,abs(e.x))),iris=mix(vec3(.10,.05,.025),vec3(.24,.13,.06),ray)*(.55+.8*smoothstep(.0045,.002,r));
  diffuseColor.rgb=mix(white,iris,1.-smoothstep(.0056-w*.5,.0056+w*.5,r));diffuseColor.rgb*=smoothstep(.0020-w*.5,.0020+w*.5,r)*.97+.03;
  diffuseColor.rgb*=mix(.3,1.,smoothstep(.0036,-.0006,q.y));shine=.08;
  if(fract(uTime*(.2+.1*vRoom.w)+vRoom.w*7.)>.975){diffuseColor.rgb=base*mix(.2,.72,smoothstep(-.0052,-.0034,q.y));shine=.5;} // Blink.
 }else if(q.y>-.13){
  float cheek=exp(-dot(vec2(ex-.043,q.y+.03),vec2(ex-.043,q.y+.03))*1500.)*front,tip=exp(-dot(vec3(ex,q.y+.033,q.z-.1),vec3(ex,q.y+.033,q.z-.1))*2600.),ear=smoothstep(.07,.078,ex);
  float mottle=noise(q.xy*70.+q.z*40.)*.6+noise(q.xy*230.)*.4;
  base*=.9+.18*mottle;base=mix(base,base*vec3(1.08,.72,.66),.55*cheek+.5*tip+.5*ear);
  vec2 e=vec2(ex-${EYE[0]},q.y);base*=1.-.3*front*exp(-dot(e*vec2(1.,1.35),e*vec2(1.,1.35))*3800.);
  float u=(ex-${EYE[0]})/.0148,rim=.0043*pow(max(0.,1.-u*u),.7)-.0011+.0013*u,lash=(1.-smoothstep(.0009,.0013+w,abs(q.y-rim-.0004)))*step(abs(u),1.06)*front;
  float by=q.y-.0205+.10*abs(ex-.034)-.0032*sin((ex-.012)*70.),hairs=noise(vec2(ex*900.+q.y*500.,q.y*160.)),brow=(1.-smoothstep(.0018,.0046,abs(by)*(1.+22.*max(0.,ex-.035))))*smoothstep(.009,.014,ex)*smoothstep(.054,.046,ex)*front;
  vec2 m=vec2(ex,q.y+.0655);float lipShape=m.y>0.?.0068-.0016*exp(-ex*ex*90000.):.0083,lips=(1.-smoothstep(.75,1.05,abs(m.y)/(lipShape*sqrt(max(.0001,1.-pow(ex/.0225,2.))))))*step(ex,.0222)*front,slit=(1.-smoothstep(.0004,.0011+w*.6,abs(m.y+.0004)))*step(ex,.0215)*front;
  base=mix(base,base*vec3(.86,.47,.45),lips*.85);base*=1.-.72*slit;
  base=mix(base,vec3(.022,.016,.013),brow*(.55+.4*hairs));base=mix(base,vec3(.018,.013,.012),lash*.9);
  base*=1.-.5*exp(-dot(vec3(ex-.0056,q.y+.0425,q.z-.0925),vec3(ex-.0056,q.y+.0425,q.z-.0925))*90000.);
  diffuseColor.rgb=base;shine=.52-.14*tip-.18*lips+.1*mottle;rise=.0004*mottle;
 }else{float mottle=noise(vL.xy*90.+vL.z*70.);base=mix(base,base*vec3(1.05,.78,.72),.35*smoothstep(.93,.84,vL.y)*step(.3,ex));diffuseColor.rgb=base*(.9+.18*mottle);rise=.0005*mottle;}
 diffuseColor.rgb*=mix(vec3(.62,.42,.36),vec3(1.),vTone.y);
}`;
const WEAVE=`float weave=0.,rise=0.,shine=.86;{float fine=1.-smoothstep(.0004,.0012,fwidth(vL.y)+fwidth(vL.x));vec2 t=vec2(vL.x+vL.z,vL.y)*1900.;weave=mix(.5,.5+.5*sin(t.x+t.y)*sin(t.x-t.y),fine);
 diffuseColor.rgb*=(.84+.2*noise(vL.xy*13.+vL.z*11.)+.12*weave)*mix(.38,1.,vTone.y);rise=weave*.00015;}`;
const line=(d,w='.0016')=>`(1.-smoothstep(${w},${w}+px,abs(${d})))`;
const TRIM=`{float px=fwidth(vL.x)+fwidth(vL.y)+.0003,f=step(0.,vL.z),ax=abs(vL.x),mark=0.,s=(ax-${SHOULDER[0]})*${SIN}+(${SHOULDER[1]}-vL.y)*${COS},sleeve=step(.2,s)*step(.2,ax);`;
const CLOTHES={ // Paint per garment.
 jacket:WEAVE+TRIM+`mark=max(${line('vL.x')}*f*(1.-sleeve),${line('s-.5')}*sleeve);mark=max(mark,${line('vL.y-.90')}*(1.-sleeve));mark=max(mark,${line('vL.y-1.02+.5*(ax-.1)','.0022')}*step(.065,ax)*step(ax,.14)*f);
  float zip=${line('vL.x','.004')}*f*(1.-sleeve)*step(vL.y,1.5);diffuseColor.rgb*=1.-.6*mark;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4),zip*.55*step(.4,fract(vL.y*170.)));shine=.62;rise-=.001*mark;}`,
 puffer:WEAVE+TRIM+`float zip=${line('vL.x','.005')}*f*(1.-sleeve);diffuseColor.rgb*=1.-.6*zip;shine=.38;rise+=.0012*noise(vL.xy*vec2(60.,140.)+vL.z*50.);}`,
 hoodie:WEAVE+TRIM+`float rib=max(step(vL.y,.915)*(1.-sleeve),step(.485,s)*sleeve);diffuseColor.rgb*=1.-.35*rib*step(.5,fract((vL.x+vL.z)*150.));mark=${line('vL.y-1.12')}*step(ax,.09)*f+${line('ax-.09-.35*max(0.,1.06-vL.y)')}*step(vL.y,1.12)*step(.93,vL.y)*f;
  mark+=${line('ax-.028-.02*(1.44-vL.y)','.0032')}*step(1.27,vL.y)*step(vL.y,1.44)*f*-1.4;diffuseColor.rgb*=1.-.5*mark;shine=.92;}`,
 coat:WEAVE+TRIM+`float edge=vL.x-.028;mark=max(${line('edge')}*f*(1.-sleeve),${line('vL.y-1.06','.0018')}*(1.-sleeve)*.7);float lapel=${line('ax-.012-.42*max(0.,vL.y-1.3)','.0022')}*step(1.3,vL.y)*step(vL.y,1.46)*f;mark=max(mark,lapel);
  vec2 b=vec2(ax-.045,fract(vL.y/.13)*.13-.065);float button=(1.-smoothstep(.0085,.0085+px,length(b)))*f*step(.75,vL.y)*step(vL.y,1.3)*(1.-sleeve);diffuseColor.rgb*=1.-.5*mark;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.022,.018),button);shine=mix(.9,.3,button);rise+=.0016*button-.0008*mark;}`,
 blouse:WEAVE+TRIM+`mark=${line('vL.x')}*f*(1.-sleeve);diffuseColor.rgb*=1.-.35*mark;rise+=.0007*step(.5,fract((vL.x+vL.z)*85.));shine=.9;}`,
 shirt:WEAVE+TRIM+`mark=max(${line('ax-.013')}*f*(1.-sleeve),${line('s-.49')}*sleeve);vec2 b=vec2(vL.x,fract(vL.y/.09)*.09-.045);float button=(1.-smoothstep(.0045,.0045+px,length(b)))*f;diffuseColor.rgb*=1.-.35*mark;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6),button*.6);shine=.8;}`,
 apron:WEAVE+`shine=.85;{float px=fwidth(vL.x)+fwidth(vL.y)+.0003;float mark=max(${line('vL.y-.9+.0','.0016')}*step(abs(vL.x),.11),${line('abs(vL.x)-.11','.0016')}*step(vL.y,.9)*step(.74,vL.y));diffuseColor.rgb*=1.-.45*mark;}`,
};
CLOTHES.trench=CLOTHES.coat;
const LEGS=`float weave=0.,rise=0.,shine=.88;if(vTone.x>.5){ // Shoes.
  float sole=1.-smoothstep(.024,.026,vL.y),lace=step(.045,vL.y)*step(abs(abs(vL.x)-.108),.017)*step(.03,vL.z)*step(vL.z,.1)*step(.5,fract(vL.z*75.));
  diffuseColor.rgb=mix(mix(vec3(.028),diffuseColor.rgb,.25),vec3(.42,.4,.37)*(.7+.4*noise(vL.zy*vec2(60.,200.))),sole);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4),lace*.7);diffuseColor.rgb*=mix(.4,1.,vTone.y);shine=.5;rise=.0015*lace;
 }else{float fine=1.-smoothstep(.0004,.0014,fwidth(vL.y)+fwidth(vL.x)),px=fwidth(vL.x)+fwidth(vL.z)+.0004,ax=abs(vL.x);weave=mix(.5,.5+.5*sin((vL.x+vL.z)*2100.+vL.y*2100.),fine);
  float fade=exp(-pow((vL.y-.62)/.2,2.))*smoothstep(.0,.08,vL.z),seam=(1.-smoothstep(.0016,.0016+px,abs(vL.z)))*step(.1,ax);
  diffuseColor.rgb*=(.8+.25*noise(vL.xy*16.+vL.z*9.)+.14*weave+.35*fade)*mix(.38,1.,vTone.y)*(1.-.4*seam);rise=.00012*weave;}`;
const HAIR=`float shine=.42,rise=0.;{vec3 q=vL-vec3(0.,${EYES},0.);float a=atan(q.x,q.z+.02),fine=1.-smoothstep(.0008,.004,fwidth(vL.y)+fwidth(vL.x)),s=noise(vec2(a*42.,q.y*14.))*.6+mix(.5,noise(vec2(a*130.,q.y*22.)),fine)*.4;
  diffuseColor.rgb*=(.45+1.15*s)*mix(.35,1.,vTone.y);rise=.0022*s;}`;

const ROOMLIGHT=`if(vRoom.r+vRoom.g+vRoom.b>0.){vec3 n=worldN;float e=.42+.5*max(0.,n.y*.75+.35)+.25*max(0.,dot(n,normalize(cameraPosition-vP)));outgoingLight=outgoingLight*.2+diffuseColor.rgb*vRoom.rgb*e*mix(.6,1.,vTone.y);}`;

export function crowd({scene,lit,U,layer,shapes}){
 const CAP=new THREE.Color(0xe9e6dc),APRON=new THREE.Color(0x1f3a33);
 const dress=(paint,roughness=.8)=>lit({roughness},{vertex:'uniform float uTime;varying vec3 vL;'+POSE,normalVertex:'vec3 posed=position;pose(posed,objectNormal,aPose,uTime);',begin:'vL=position;transformed=posed;',header:'varying vec3 vL;varying vec2 vTone;varying vec4 vRoom;',
  color:paint,rough:'roughnessFactor=shine;',normal:'normal=relief(normal,-vViewPosition,rise);',end:ROOMLIGHT});
 const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
 depth.onBeforeCompile=shader=>{shader.uniforms.uTime=U.uTime;shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;'+POSE).replace('#include <begin_vertex>','vec3 transformed=position,turned=normal;pose(transformed,turned,aPose,uTime);')};
 const paints={head:dress(SKIN),legs:dress(LEGS),hair:dress(HAIR),apron:dress(CLOTHES.apron)},pools=new Map(),people=[];
 paints.hand=paints.head;paints.shoe=paints.legs;paints.cap=paints.apron;
 for(const name in CLOTHES)paints['top.'+name]??=dress(CLOTHES[name]);paints['top.trench']=paints['top.coat'];
 const flow=(array,size)=>new THREE.InstancedBufferAttribute(array,size).setUsage(THREE.DynamicDrawUsage),color=new THREE.Color(),at=new THREE.Vector3(),ball=new THREE.Sphere(at,1.4),frustum=new THREE.Frustum(),project=new THREE.Matrix4();
 for(const [key,shape] of Object.entries(shapes)){
   const g=new THREE.BufferGeometry(),name=key.replace('.far','');
   for(const [to,from,size] of [['position','position',3],['normal','normal',3],['aTone','tone',2],['aLeg','leg',4],['aArm','arm',4]])g.setAttribute(to,new THREE.BufferAttribute(shape[from],size));
   g.setIndex(new THREE.BufferAttribute(shape.index,1));g.setAttribute('aPose',flow(new Float32Array(MANY*4),4));g.setAttribute('aRoom',flow(new Float32Array(MANY*4),4));
   const mesh=new THREE.InstancedMesh(g,paints[name]??paints[name.split('.')[0]],MANY);
   mesh.name=key;mesh.setColorAt(0,color);mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;mesh.customDepthMaterial=depth;
   for(const a of [mesh.instanceMatrix,mesh.instanceColor])a.setUsage(THREE.DynamicDrawUsage);
   if(/^(hand|shoe)/.test(name))mesh.layers.set(layer);
   pools.set(key,mesh);scene.add(mesh);
 }
 // look: {sex,top,hair,cap,apron,colors:{skin,top,legs,hair},seed}; pose: phase, stride, raised hand, busy hands; room: light of the room around.
 const put=(look,matrix,pose,room)=>people.push([look,matrix,pose,room]);
 function draw(eye,cam){
  for(const mesh of pools.values())mesh.count=0;
  if(cam)frustum.setFromProjectionMatrix(project.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  for(const [look,matrix,pose,room] of people){
   at.setFromMatrixPosition(matrix);at.y+=.9;const away=at.distanceTo(eye);
   if(away>110||cam&&away>14&&!frustum.intersectsSphere(ball))continue;
   const far=away>NEAR?'.far':'',{sex,colors}=look;
   for(const [name,paint] of [['head.'+sex,colors.skin],['hand',colors.skin],['legs.'+sex,colors.legs],['shoe',colors.legs],['top.'+look.top,colors.top],['hair.'+look.hair,colors.hair],look.cap?['cap',CAP]:[],look.apron?['apron',APRON]:[]]){
    if(!name)continue;
    const mesh=pools.get(name+far),i=mesh.count;if(i>=MANY)continue;
    mesh.count++;mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,paint);mesh.geometry.attributes.aPose.array.set(pose,i*4);mesh.geometry.attributes.aRoom.array.set([...(room??[0,0,0]),look.seed],i*4);
   }
  }
  people.length=0;
  for(const mesh of pools.values()){
   if(!(mesh.visible=mesh.count>0))continue;
   for(const a of [mesh.instanceMatrix,mesh.instanceColor,mesh.geometry.attributes.aPose,mesh.geometry.attributes.aRoom]){a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true}
  }
 }
 return {put,draw};
}
// Fills in whatever a look leaves open.
export const dressUp=(rnd,{sex,top,hair,cap=false,apron=false,colors={}}={})=>{
 const pick=list=>list[Math.floor(rnd()*list.length)];sex??=rnd()<.5?'he':'she';if(!LOOKS[sex])throw Error(`Unknown sex "${sex}"; use he or she`);
 const look={sex,top:top??pick(LOOKS[sex].tops),hair:hair??(cap?(sex==='he'?'crop':'tail'):pick(LOOKS[sex].hair)),cap,apron,seed:rnd(),colors:{}};
 for(const [name,list] of [['skin',LOOKS.skin],['top',LOOKS.top],['legs',LOOKS.legs],['hair',LOOKS.shade]])look.colors[name]=new THREE.Color(colors[name]??pick(list)); // Converted now: the film switches colour management off while it draws;
 for(const name of ['top.'+look.top,'hair.'+look.hair])if(!SHAPES[name])throw Error(`Unknown ${name}; use ${Object.keys(SHAPES).filter(k=>k.startsWith(name.split('.')[0])).join(', ')}`);
 return look;
};
