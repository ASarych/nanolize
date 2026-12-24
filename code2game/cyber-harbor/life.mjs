// Moving things: traffic, pedestrians with umbrellas, rain and steam.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {STREET,DETAIL,NEON} from './kit.mjs';
import {groundY,roadY} from './city.mjs';

export function life({scene,cam,world}){
 const {lit,U}=world, CARS=36, PEOPLE=84, RAIN=9000;
 const BOX=new THREE.BoxGeometry(), M=new THREE.Matrix4(), base=new THREE.Matrix4(), joint=new THREE.Matrix4(), hidden=new THREE.Matrix4().makeScale(0,0,0);
 const V=()=>new THREE.Vector3(), pos=V(), size=V(), q=new THREE.Quaternion(), euler=new THREE.Euler();
 const pool=(geometry,material,count,colors,shadow=true)=>{
  const mesh=new THREE.InstancedMesh(geometry,material,count);
  if(colors)for(let i=0;i<count;i++)mesh.setColorAt(i,new THREE.Color(colors[i%colors.length]));
  mesh.frustumCulled=false;mesh.castShadow=shadow;mesh.receiveShadow=shadow;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);
  return mesh;
 };
 const place=(mesh,i,x,y,z,sx=1,sy=1,sz=1,rx=0,rz=0)=>mesh.setMatrixAt(i,M.multiplyMatrices(base,joint.compose(pos.set(x,y,z),q.setFromEuler(euler.set(rx,0,rz)),size.set(sx,sy,sz))));

 const local={vertex:'varying vec3 vL;',begin:'vL=position;',header:'varying vec3 vL;'};
 // Surface through rings of points; every ring runs the same way, so normals come out smooth.
 const loft=(rings,closed)=>{
  const n=rings[0].length,index=[],g=new THREE.BufferGeometry();
  for(let i=0;i<rings.length-1;i++)for(let k=0;k<(closed?n:n-1);k++){const a=i*n+k,b=i*n+(k+1)%n;index.push(a,b,a+n,b,b+n,a+n)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(rings.flat(2),3));g.setIndex(index);g.computeVertexNormals();return g;
 };
 const curve=points=>x=>{ // Monotone cubic through [x,y] pairs.
  let i=0;while(i<points.length-2&&x>points[i+1][0])i++;
  const slope=k=>k<1||k>points.length-2?0:((a,b)=>a*b<=0?0:2*a*b/(a+b))((points[k][1]-points[k-1][1])/(points[k][0]-points[k-1][0]),(points[k+1][1]-points[k][1])/(points[k+1][0]-points[k][0]));
  const [[a,p],[b,q]]=[points[i],points[i+1]],w=b-a,t=Math.min(1,Math.max(0,(x-a)/w));
  return p*(1+2*t)*(1-t)**2+slope(i)*w*t*(1-t)**2+q*t*t*(3-2*t)+slope(i+1)*w*t*t*(t-1);
 };

 // Cars: one lofted shell; glass, lamps, shut lines and arches are drawn in body space by the shader.
 const roof=curve([[-2.2,.7],[-2.14,.9],[-1.75,.99],[-1.45,1.05],[-.85,1.4],[-.2,1.47],[.35,1.4],[1.08,1.0],[1.6,.92],[2.02,.79],[2.2,.6]]), plan=curve([[-2.2,.62],[-2.08,.78],[-1.6,.86],[0,.88],[1.5,.86],[2.0,.77],[2.2,.55]]), belt=curve([[-2.2,.62],[-1.9,.86],[-1,.93],[.9,.9],[1.7,.8],[2.2,.52]]);
 const nose=(ring,s)=>[.99,.9,.6,.3,0].map(k=>ring.map(([x,y,z])=>[x+s*.05*Math.sqrt(1-k*k),y,z*k])); // Bumper faces close both ends.
 const shell=Array.from({length:61},(_,i)=>{
  const x=-2.2*Math.cos(Math.PI*i/60),top=roof(x),shoulder=Math.min(belt(x),top-.03),w=plan(x),cabin=Math.max(0,top-shoulder-.1),half=[];
  for(let k=0;k<=9;k++){const t=k/9,y=.24+(shoulder-.24)*t;half.push([x,y,w*(.93+.07*Math.sin(Math.PI*Math.min(1,t*1.25)*.8)-.05*Math.max(0,t-.75)*4*.6)])}
  for(let k=1;k<=12;k++){const a=Math.PI/2*k/12,h=Math.sin(a)**.62,edge=Math.cos(a)**(cabin>.05?.42:.6);half.push([x,shoulder+(top-shoulder)*h,(w*.94-Math.min(.24,cabin*.55)*h)*edge])}
  return [...half,...half.slice(0,-1).reverse().map(([a,b,c])=>[a,b,-c])];
 });
 const hull=loft([...nose(shell[0],-1).reverse(),...shell,...nose(shell[60],1)].reverse(),false);
 const paint=lit({roughness:.2,metalness:.3,envMapIntensity:1.6},{...local,header:local.header+'float cLamp,cBump;',color:`
  float ax=abs(vL.z),side=smoothstep(.45,.6,ax),gloss=1.;cBump=0.;cLamp=0.;vec3 paintC=diffuseColor.rgb;float w=fwidth(vL.x)+fwidth(vL.y)+.002;
  #define IN(a,b,v) (smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v)))
  float k=(vL.y-.96)/.4,flank=IN(.965,1.33,vL.y)*smoothstep(.5,.56,ax)*IN(-1.32+.5*k,.98-.62*k,vL.x)*(1.-IN(-.42,-.33,vL.x));
  float front=IN(1.02,1.375,vL.y)*smoothstep(.4,.45,vL.x)*(1.-smoothstep(.69-.12*k,.71-.12*k,ax)),back=IN(1.07,1.36,vL.y)*(1.-smoothstep(-.96,-.9,vL.x))*(1.-smoothstep(.66-.12*k,.68-.12*k,ax));
  float pane=max(flank,max(front,back));
  float seam=0.;
  if(ax>.5&&vL.y<.95){for(int i=0;i<3;i++){float at=i==0?-1.1:i==1?-.38:.84;seam=max(seam,1.-smoothstep(.004,.004+w,abs(vL.x-at)));}seam*=smoothstep(.3,.31,vL.y);}
  if(vL.y>.8&&vL.x>1.05)seam=max(seam,1.-smoothstep(.004,.004+w,abs(ax-.66)));
  if(vL.x<-1.7&&vL.y>.5)seam=max(seam,(1.-smoothstep(.004,.004+w,abs(ax-.64)))*step(.62,vL.y));
  float handle=IN(.79,.82,vL.y)*max(IN(-.62,-.46,vL.x),IN(.1,.26,vL.x))*step(.6,ax);
  float arch=min(length(vL.xy-vec2(1.34,.33)),length(vL.xy-vec2(-1.32,.33))),well=(1.-smoothstep(.395,.395+w,arch))*step(.35,ax),lip=IN(.395,.43,arch)*step(.6,ax);
  float sill=1.-smoothstep(.33,.35,vL.y),grille=IN(.36,.52,vL.y)*step(1.95,vL.x)*(1.-smoothstep(.5,.52,ax)),slat=step(.45,fract(vL.y*32.));
  float plate=step(1.9,abs(vL.x))*(1.-smoothstep(.17,.175,ax))*(vL.x>0.?IN(.3,.39,vL.y):IN(.5,.6,vL.y));
  float head=step(1.75,vL.x)*IN(.585,.705,vL.y)*IN(.4,.79,ax),tail=(1.-step(-1.95,vL.x))*IN(.7,.82,vL.y)*step(.34,ax);
  float beads=smoothstep(.66,.74,noise(vL.xz*70.+vL.y*50.))*uWet*(1.-smoothstep(.004,.012,w));
  diffuseColor.rgb=mix(paintC,vec3(.008,.01,.013),pane);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.01),max(max(seam*.9,sill*.85),max(well,grille*(.5+.5*slat))));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6),max(handle*.6,plate));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.02,.025),max(head,tail)*.7);
  gloss=max(well,sill);cBump=-.006*seam+.006*lip+.0012*beads+.004*handle;
  cLamp=head*(.25+.75*max(IN(.44,.55,ax),IN(.6,.71,ax)))-tail*(.35+.65*step(.5,fract(vL.y*50.)));`,
  rough:'roughnessFactor=mix(mix(roughnessFactor,.04,pane),.8,gloss);',normal:'normal=relief(normal,-vViewPosition,cBump);',
  emissive:'totalEmissiveRadiance+=cLamp>0.?vec3(7.,6.2,5.)*cLamp:vec3(4.5,.1,.06)*-cLamp;'});
 const rubber=lit({color:0x0c0d10,roughness:.85}), HULL=[0xb9bec4,0x16181d,0x8a1420,0x174a5e,0xd89a1c,0x3b3f46,0x4b2b63,0xe8e4d8];
 const tyre=new THREE.LatheGeometry([[.2,-.1],[.31,-.11],[.335,-.08],[.335,.08],[.31,.11],[.2,.1]].map(p=>new THREE.Vector2(...p)),28).rotateX(Math.PI/2);
 const alloy=lit({color:0xa9b0b6,roughness:.28,metalness:.85},{...local,color:'float r=length(vL.xy),spoke=abs(fract(atan(vL.y,vL.x)*.7958)-.5);diffuseColor.rgb*=r>.185?1.:r>.055&&spoke>.24+.4*(.19-r)?.03:1.;'});
 const car={
  body:pool(hull,paint,CARS,HULL),mirror:pool(new THREE.SphereGeometry(1,12,8).scale(.09,.065,.1),paint,CARS*2,HULL.flatMap(c=>[c,c])),
  wheels:pool(tyre,rubber,CARS*4),hubs:pool(new THREE.SphereGeometry(1,24,10).scale(.21,.21,.075),alloy,CARS*4),
  lamps:pool(BOX,new THREE.MeshBasicMaterial(),CARS,[new THREE.Color(3,1.9,.7)],false),
 };
 const beamMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;void main(){float x=clamp(v.x,0.,1.),y=abs(v.y-.5)*2.,w=mix(.3,1.,x),a=smoothstep(w,0.,y)*smoothstep(0.,.08,x)*pow(1.-x,1.7);
   gl_FragColor=vec4(vec3(1.,.86,.66)*a*.24,1.);}`});
 const beams=pool(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(.5,0,0),beamMat,CARS,null,false);

 // People: lofted jackets, sculpted heads and rounded limbs.
 const fabric='float fold=noise(vL.xy*vec2(9.,15.)+vL.z*8.)*.6+noise(vL.zy*vec2(22.,31.))*.4,weave=noise(vP.xy*420.+vP.z*300.)*(1.-smoothstep(.001,.004,fwidth(vP.y)));diffuseColor.rgb*=(.72+.5*fold)*(.85+.3*weave);';
 const FOLD='normal=relief(normal,-vViewPosition,fold*.016+weave*.0006);';
 const cloth=lit({roughness:.85},{...local,color:fabric,normal:FOLD});
 const jacket=lit({roughness:.7},{...local,color:fabric+`float w=fwidth(vL.x)+fwidth(vL.y)+.001,line=vL.z>0.?1.-smoothstep(.003,.003+w,abs(vL.x)):0.,pocket=vL.z>0.?(1.-smoothstep(.003,.003+w,abs(vL.y-.02-.3*abs(abs(vL.x)-.1))))*step(.06,abs(vL.x))*step(abs(vL.x),.14):0.;
  diffuseColor.rgb*=1.-.75*max(pocket,1.-smoothstep(.004,.004+w,abs(vL.y+.17)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.45),line*.7*step(.35,fract(vL.y*60.)));
  if(vL.y>.545)diffuseColor.rgb*=.6;fold+=-.3*pocket+.2*line;`,normal:FOLD});
 const flesh=lit({roughness:.5},{...local,color:`float z=step(0.,vL.z),ex=abs(vL.x),w=fwidth(vL.x)+fwidth(vL.y)+.0004;vec3 skinC=diffuseColor.rgb;
  vec2 e=vec2(ex-.031,vL.y-.012);float lid=1.-smoothstep(1.-w*60.,1.+w*60.,length(e/vec2(.0155,.0058))),iris=1.-smoothstep(.0055-w,.0055+w,length(e)),brow=(1.-smoothstep(.0035,.0035+w,abs(e.y-.022+.25*abs(e.x+.004))))*step(abs(e.x),.02);
  float lips=1.-smoothstep(1.-w*40.,1.+w*40.,length(vec2(vL.x,vL.y+.058)/vec2(.021,.0068))),slit=(1.-smoothstep(.0008,.0008+w,abs(vL.y+.058)))*step(ex,.02);
  diffuseColor.rgb*=.9+.2*noise(vL.xy*60.);diffuseColor.rgb=mix(diffuseColor.rgb,skinC*vec3(1.03,.8,.75),z*.35*exp(-dot(vec2(ex-.042,vL.y+.022),vec2(ex-.042,vL.y+.022))*2200.));
  diffuseColor.rgb*=1.-z*.35*exp(-dot(e,e)*2600.);diffuseColor.rgb=mix(diffuseColor.rgb,skinC*vec3(.78,.42,.4),lips*z);diffuseColor.rgb*=1.-.7*slit*z;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.34,.32),lid*z);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.018,.012),max(iris*lid,brow*.85)*z);`,
  rough:'roughnessFactor=mix(roughnessFactor,.12,lid*z);'});
 const locks=lit({roughness:.45},{...local,color:'float strand=noise(vec2(atan(vL.x,vL.z)*34.,vL.y*3.))*.7+noise(vec2(atan(vL.x,vL.z)*90.,vL.y*5.))*.3;diffuseColor.rgb*=.65+.7*strand;',normal:'normal=relief(normal,-vViewPosition,strand*.002);'});
 const canopy=lit({roughness:.25,side:THREE.DoubleSide},{...local,color:'float rib=abs(fract(atan(vL.z,vL.x)*1.27324)-.5);diffuseColor.rgb*=.75+.5*smoothstep(.0,.12,.5-rib);'}), dark=lit({color:0x15171c,roughness:.6});
 const COATS=[0x2b3344,0x6a5a48,0x1b1d22,0x7a2632,0x44543f,0x8d8a80,0x2f4c66], LEGS=[0x14161b,0x25304a,0x3a342e,0x1d1f24], twice=list=>list.flatMap(c=>[c,c]);
 const ring=([y,w,d,z=0])=>Array.from({length:22},(_,k)=>{const a=-Math.PI*2*k/22,c=Math.cos(a),s=Math.sin(a);return [w*Math.sign(c)*Math.abs(c)**.8,y,z+d*Math.sign(s)*Math.abs(s)**.8]});
 const torso=loft([[-.2,.165,.112],[-.19,.185,.128],[-.06,.182,.126],[.1,.168,.115],[.22,.178,.122,.004],[.34,.198,.132,.006],[.42,.205,.125],[.47,.19,.105,-.008],[.505,.135,.085,-.012],[.53,.085,.075,-.01],[.545,.078,.076],[.6,.074,.074,.004],[.602,.05,.05,.004]].map(ring),true);
 const tails=loft([[.02,.176,.12],[-.2,.195,.135],[-.45,.215,.15],[-.52,.22,.155],[-.52,.19,.13]].map(ring),true);
 const bump=(x,y,cx,cy,s)=>Math.exp(-((x-cx)**2+(y-cy)**2)/s);
 const sculpt=(segments,shape)=>{const g=new THREE.SphereGeometry(1,...segments),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setXYZ(i,...shape(p.getX(i),p.getY(i),p.getZ(i)));g.computeVertexNormals();return g};
 const skull=(x,y,z)=>{
  const low=Math.max(0,-y),jaw=1-.3*low**1.6,f=Math.max(0,z);
  return [x*.078*jaw+Math.sign(x)*.013*bump(y,z,-.02,-.05,.035)*Math.min(1,Math.abs(x)*1.2),y*.116,z*(z>0?.092:.1)*(1-.12*low*Number(z<0))
   +f*(.024*bump(x,y,0,-.18,.018)+.012*bump(x,y,0,0,.02)-.009*(bump(x,y,.4,.12,.03)+bump(x,y,-.4,.12,.03))+.008*bump(x,y,0,-.5,.05)+.01*bump(x,y,0,-.86,.06))];
 };
 const hairOf=(front,back)=>sculpt([26,20],(x,y,z)=>{
  const line=back+(front-back)*THREE.MathUtils.smoothstep(z,-.25,.55),keep=THREE.MathUtils.smoothstep(y,line-.12,line+.04),[a,b,c]=skull(x,y,Math.min(z,.8)),k=.9+.24*keep;
  return [a*k,y<0?b:b*(.97+.12*keep),(c-.004)*k];
 });
 const limb=(r0,r1,l)=>new THREE.LatheGeometry([...Array.from({length:5},(_,k)=>[r1*Math.sin(Math.PI/8*k),-l-r1*Math.cos(Math.PI/8*k)]),...Array.from({length:5},(_,k)=>[r0*Math.cos(Math.PI/8*k),r0*Math.sin(Math.PI/8*k)])].map(([a,b])=>new THREE.Vector2(Math.max(0,a),b)),12);
 const dome=new THREE.SphereGeometry(.62,32,6,0,Math.PI*2,0,1.05).scale(1,.62,1).translate(0,-.38,0);
 {const p=dome.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z),k=1-.1*(r/.55)**2*Math.sin(Math.atan2(z,x)*4)**2;p.setXYZ(i,x*k,p.getY(i)+.05*(1-k)*8*r,z*k)}dome.computeVertexNormals()}
 const HAIR=[0x0d0c0e,0x1e1613,0x3c2618,0x55303f,0x2a2a2e], SKIN=[0xe0b89f,0xc79a7e,0xeecbb4,0x94694f];
 const man={
  coat:pool(torso,jacket,PEOPLE,COATS),tails:pool(tails,cloth,PEOPLE,COATS),head:pool(sculpt([30,24],skull),flesh,PEOPLE,SKIN),neck:pool(limb(.05,.054,.1),lit({roughness:.6}),PEOPLE,SKIN),
  hair:pool(hairOf(.42,-.35),locks,PEOPLE,HAIR),bob:pool(hairOf(.36,-1.05).scale(1.05,1.12,1.04),locks,PEOPLE,HAIR),
  thigh:pool(limb(.088,.064,.44),cloth,PEOPLE*2,twice(LEGS)),shin:pool(limb(.063,.05,.42),cloth,PEOPLE*2,twice(LEGS)),
  shoe:pool(sculpt([14,10],(x,y,z)=>[x*.046*(1-.15*Math.max(0,-z)),Math.max(-.035,y*(z>0?.045:.06)),z*.135]),dark,PEOPLE*2),
  arm:pool(limb(.06,.047,.28),cloth,PEOPLE*2,twice(COATS)),fore:pool(limb(.046,.038,.24),cloth,PEOPLE*2,twice(COATS)),
  hand:pool(sculpt([12,10],(x,y,z)=>[x*.022,y*.055-.02,z*.036+.012*bump(y,z,.1,.9,.1)]),lit({roughness:.6}),PEOPLE*2,twice(SKIN)),
  pack:pool(new RoundedBoxGeometry(.3,.42,.15,3,.05),cloth,PEOPLE,[0x20242c,0x5a4632,0x3a4a3a]),
  umbrella:pool(dome,canopy,PEOPLE,[0x1a1d24,0xb8c4c8,0x99243a,0x1f5566,0x15171b,0xc6a23a]),stick:pool(new THREE.CylinderGeometry(.009,.009,.95,5),dark,PEOPLE),
 };
 for(const mesh of [man.shoe,man.fore,man.stick,car.hubs])mesh.layers.set(DETAIL);

 // Rain streaks live in a box that wraps around the camera and pick up the neon volume.
 const drops=new THREE.InstancedBufferGeometry();
 drops.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3));drops.setIndex([0,1,2,2,1,3]);
 let seed=17;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
 drops.setAttribute('aDrop',new THREE.InstancedBufferAttribute(Float32Array.from({length:RAIN*4},rnd),4));drops.instanceCount=RAIN;
 const rain=new THREE.Mesh(drops,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:`attribute vec4 aDrop;uniform float uTime,uWet,uFall;varying vec3 vC;varying vec2 vE;precision highp sampler3D;${NEON}
   void main(){vec3 box=vec3(26.,15.,26.),p=aDrop.xyz*box-vec3(.9,1.,.3)*uTime*(9.+4.*aDrop.w);
    p=mod(p-cameraPosition+box*.5,box)-box*.5+cameraPosition;
    vec3 dir=normalize(vec3(.09,1.,.03)),toEye=normalize(cameraPosition-p),across=normalize(cross(dir,toEye));
    float d=distance(p,cameraPosition);
    vC=(neon(p)*1.3+vec3(.05,.06,.08))*smoothstep(.5,2.5,d)*smoothstep(13.,8.,d)*step(${STREET},p.y)*uWet*uFall;vE=vec2(position.x,position.y);
    p+=across*position.x*max(.0022,d*.0007)+dir*position.y*(.26+.2*aDrop.w);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:'varying vec3 vC;varying vec2 vE;void main(){vec2 e=clamp(vec2(1.-abs(vE.x),vE.y*(1.-vE.y)),0.,1.);gl_FragColor=vec4(vC*e.x*e.y*2.2,1.);}'}));
 rain.frustumCulled=false;rain.layers.set(DETAIL);rain.renderOrder=5;scene.add(rain);

 // Steam rises from the manholes painted by the ground shader.
 const vents=[-1,1].flatMap(s=>[202.5,229.5,283.5,337.5].map((x,i)=>[s*x,i%2?2.6:-2.6])), PUFFS=7;
 const steam=new THREE.InstancedMesh(new THREE.PlaneGeometry(),new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
  vertexShader:`uniform float uTime;varying vec2 v;varying float vLife,vId;varying vec3 vC;precision highp sampler3D;${NEON}
   void main(){vec3 o=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float id=float(gl_InstanceID);vLife=fract(uTime*.16+id/${PUFFS}.);vId=id;v=uv;
    o+=vec3(sin(id*4.+uTime*.6)*.25+vLife*.9,vLife*3.4,cos(id*7.+uTime*.4)*.25);vC=neon(o)*.5+vec3(.03,.035,.045);
    vec4 c=viewMatrix*vec4(o,1.);c.xy+=position.xy*(.5+vLife*2.4);gl_Position=projectionMatrix*c;}`,
  fragmentShader:`varying vec2 v;varying float vLife,vId;varying vec3 vC;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
   float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
   void main(){vec2 p=v+vec2(vId*3.7,-vLife*1.3);float a=(n(p*3.)*.6+n(p*7.)*.4)*smoothstep(.5,.08,length(v-.5));gl_FragColor=vec4(vC,a*.42*smoothstep(0.,.12,vLife)*(1.-vLife));}`}),vents.length*PUFFS);
 vents.forEach(([x,z],i)=>{for(let k=0;k<PUFFS;k++)steam.setMatrixAt(i*PUFFS+k,M.makeTranslation(x,STREET+.05,z))});
 steam.frustumCulled=false;steam.layers.set(DETAIL);steam.renderOrder=4;scene.add(steam);

 const face=(x,y,z,a,pitch=0)=>base.compose(pos.set(x,y,z),q.setFromEuler(euler.set(0,a,pitch,'YZX')),size.set(1,1,1));
 const moving=[...Object.values(car),...Object.values(man),beams];
 let travelled=0;
 function update(time,dt){
  travelled+=dt*9;
  for(let i=0;i<CARS;i++){
   const s=i%2?1:-1,x=((Math.floor(i/2)*44.4+(i*37%11)+travelled*(s>0?1:.92))%800-400)*s,slope=(roadY(x+s*1.3)-roadY(x-s*1.3))/2.6;
   face(x,roadY(x),s*2.6,s>0?0:Math.PI,Math.atan(slope));
   place(car.body,i,0,0,0);for(const k of [0,1])place(car.mirror,i*2+k,.72,.98,k?.95:-.95);
   [[1.34,.76],[1.34,-.76],[-1.32,.76],[-1.32,-.76]].forEach(([a,b],k)=>{place(car.wheels,i*4+k,a,.33,b,1,1,1,0,-travelled/.33);place(car.hubs,i*4+k,a,.33,b*1.05,1,1,1,0,-travelled/.33)});
   if(i%8===4)place(car.lamps,i,-.2,1.54,0,.16,.12,.4);else car.lamps.setMatrixAt(i,hidden);
   place(beams,i,2.2,.03,0,11,1,4.4);
  }
  for(let i=0;i<PEOPLE;i++){
   // Four lanes per pavement share one pace and direction each, so walkers never pass through one another.
   const s=i%2?1:-1,track=(i>>2)%4,d=track<2?1:-1,speed=[1.45,1.15,1.1,1.4][track],lane=6.45+.5*track,span=208;
   const x=s*(188+((((i>>4)*36+i%16*7.3+d*time*speed)%span)+span)%span),row=(i%4<2?1:-1)*lane,ahead=x-cam.position.x,aside=row-cam.position.z;
   // Walkers step around the player instead of through the camera.
   const z=row+(aside<0?-1:1)*Math.max(0,1.15-Math.abs(aside))*Math.exp(-ahead*ahead/3),y=groundY(x,z);
   if(Math.hypot(x-cam.position.x,z-cam.position.z)>120){for(const key in man)for(let k=0;k<man[key].count/PEOPLE;k++)man[key].setMatrixAt(i*man[key].count/PEOPLE+k,hidden);continue}
   const phase=time*speed*4.4+i*1.7,tall=.93+.12*((i*3%7)/7),open=i%5!==0,bob=Math.abs(Math.cos(phase))*.025;
   face(x,y,z,d*s>0?Math.PI/2:-Math.PI/2);base.scale(size.set(tall,tall,tall));
   place(man.coat,i,0,.93+bob,0);place(man.head,i,0,1.645+bob,.022,1.1,1.08,1.1);place(man.neck,i,0,1.58+bob,.004);
   for(const [key,on] of [['tails',i%3===0],['hair',i%5<3],['bob',i%5>2],['pack',i%4===1]])if(on)place(man[key],i,0,(key==='tails'?.93:key==='pack'?1.24:1.645)+bob,key==='pack'?-.19:key==='tails'?0:.022,...(key==='hair'||key==='bob'?[1.1,1.08,1.1]:[]));else man[key].setMatrixAt(i,hidden);
   for(let k=0;k<2;k++){
    const e=k?1:-1,swing=Math.sin(phase+k*Math.PI)*.5,knee=.12+Math.max(0,Math.cos(phase+k*Math.PI))*.75,hip=.9+bob,ky=hip-.44*Math.cos(swing),kz=.44*Math.sin(swing),lower=swing-knee;
    place(man.thigh,i*2+k,e*.085,hip,0,1,1,1,-swing);place(man.shin,i*2+k,e*.085,ky,kz,1,1,1,-lower);
    place(man.shoe,i*2+k,e*.085,ky-.43*Math.cos(lower)-.015,kz+.43*Math.sin(lower)+.045,1,1,1,-lower*.6);
    const hold=open&&k===1,raise=hold?.55:-swing*.75,bend=hold?1.5:.3,ex=.28*Math.sin(raise),ey=1.385+bob-.28*Math.cos(raise),wrist=raise+bend;
    place(man.arm,i*2+k,e*.205,1.385+bob,0,1,1,1,-raise);place(man.fore,i*2+k,e*.215,ey,ex,1,1,1,-wrist);place(man.hand,i*2+k,e*.215,ey-.28*Math.cos(wrist),ex+.28*Math.sin(wrist),1,1,1,-wrist);
   }
   if(open&&U.uWet.value*U.uFall.value>.4){place(man.umbrella,i,.13,2.16+bob,.1,1,1,1,.06,-.08);place(man.stick,i,.19,1.72+bob,.22,1,1,1,-.25,.1)}
   else{man.umbrella.setMatrixAt(i,hidden);man.stick.setMatrixAt(i,hidden)}
  }
  for(const mesh of moving)mesh.instanceMatrix.needsUpdate=true;
 }
 return {update};
}
