// Moving things: traffic, pedestrians with umbrellas, rain and steam.
import * as THREE from 'three';
import {STREET,DETAIL,NEON,groundY,roadY} from './city.mjs';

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

 // Cars: side profiles with real wheel arches, extruded and bevelled.
 const extrude=(shape,width,bevel)=>new THREE.ExtrudeGeometry(shape,{depth:width-bevel*2,bevelThickness:bevel,bevelSize:bevel*.7,bevelSegments:3,curveSegments:10}).translate(0,0,-width/2+bevel);
 const body=new THREE.Shape();
 body.moveTo(-2.1,.34);body.lineTo(-2.14,.78);body.quadraticCurveTo(-2.1,.98,-1.85,1.0);body.lineTo(1.02,.98);body.quadraticCurveTo(1.85,.9,2.08,.7);body.lineTo(2.12,.34);
 body.lineTo(1.75,.27);body.absarc(1.34,.33,.4,0,Math.PI,false);body.lineTo(-.92,.27);body.absarc(-1.32,.33,.4,0,Math.PI,false);body.lineTo(-2.1,.34);
 const outline=points=>new THREE.Shape(points.map(p=>new THREE.Vector2(...p)));
 const paint=lit({roughness:.24,metalness:.35}), glass=lit({color:0x0a0f16,roughness:.05,metalness:.2}), rubber=lit({color:0x0c0d10,roughness:.85}), rim=lit({color:0xa9b0b6,roughness:.3,metalness:.8});
 const lampMat=new THREE.MeshBasicMaterial(), HULL=[0xb9bec4,0x16181d,0x8a1420,0x174a5e,0xd89a1c,0x3b3f46,0x4b2b63,0xe8e4d8];
 const wheel=new THREE.CylinderGeometry(.33,.33,.22,20).rotateX(Math.PI/2), hub=new THREE.CylinderGeometry(.2,.2,.235,7).rotateX(Math.PI/2);
 const car={
  body:pool(extrude(body,1.72,.09),paint,CARS,HULL),
  glass:pool(extrude(outline([[-1.7,.96],[-1.22,1.42],[.28,1.44],[1.05,.96]]),1.5,.07),glass,CARS),
  roof:pool(extrude(outline([[-1.2,1.4],[-1.1,1.48],[.16,1.5],[.3,1.42]]),1.44,.05),paint,CARS,HULL),
  trim:pool(BOX,rubber,CARS*9),wheels:pool(wheel,rubber,CARS*4),hubs:pool(hub,rim,CARS*4),
  lamps:pool(BOX,lampMat,CARS*5,[[7,6.3,5],[7,6.3,5],[5,.12,.1],[5,.12,.1],[3,1.9,.7]].map(c=>new THREE.Color(...c)),false),
 };
 const beamMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;void main(){float x=clamp(v.x,0.,1.),y=abs(v.y-.5)*2.,w=mix(.3,1.,x),a=smoothstep(w,0.,y)*smoothstep(0.,.08,x)*pow(1.-x,1.7);
   gl_FragColor=vec4(vec3(1.,.86,.66)*a*.24,1.);}`});
 const beams=pool(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(.5,0,0),beamMat,CARS,null,false);

 // People: jointed capsules, coats and umbrellas.
 const cloth=lit({roughness:.85}), skin=lit({roughness:.6}), canopy=lit({roughness:.25,side:THREE.DoubleSide}), dark=lit({color:0x15171c,roughness:.6});
 const COATS=[0x2b3344,0x6a5a48,0x1b1d22,0x7a2632,0x44543f,0x8d8a80,0x2f4c66], LEGS=[0x14161b,0x25304a,0x3a342e,0x1d1f24];
 const coat=new THREE.LatheGeometry([[.0,.62],[.075,.61],[.19,.53],[.215,.4],[.17,.12],[.19,-.12],[.235,-.32],[.2,-.33]].map(p=>new THREE.Vector2(...p)),14).scale(1,1,.68);
 const limb=(r0,r1,l)=>new THREE.CylinderGeometry(r0,r1,l,8).translate(0,-l/2,0);
 const dome=new THREE.SphereGeometry(.62,8,4,0,Math.PI*2,0,1.05).scale(1,.62,1).translate(0,-.38,0);
 const man={
  coat:pool(coat,cloth,PEOPLE,COATS),head:pool(new THREE.SphereGeometry(.115,14,10).scale(.88,1.12,1),skin,PEOPLE,[0xc99a7c,0xa87657,0xe0b797,0x7a5036]),
  hair:pool(new THREE.SphereGeometry(.128,14,8,0,Math.PI*2,0,1.75).scale(.9,1.08,1).rotateX(-.35),cloth,PEOPLE,[0x0d0c0e,0x1e1613,0x3c2618,0x55303f,0x0d0c0e]),
  thigh:pool(limb(.085,.068,.44),cloth,PEOPLE*2,LEGS.flatMap(c=>[c,c])),shin:pool(limb(.066,.048,.44),cloth,PEOPLE*2,LEGS.flatMap(c=>[c,c])),shoe:pool(BOX,dark,PEOPLE*2),
  arm:pool(limb(.055,.042,.3),cloth,PEOPLE*2,COATS.flatMap(c=>[c,c])),fore:pool(limb(.043,.034,.28),cloth,PEOPLE*2,COATS.flatMap(c=>[c,c])),
  umbrella:pool(dome,canopy,PEOPLE,[0x1a1d24,0xb8c4c8,0x99243a,0x1f5566,0x15171b,0xc6a23a]),stick:pool(new THREE.CylinderGeometry(.009,.009,.95,5),dark,PEOPLE),
 };
 for(const mesh of [man.shoe,man.fore,man.stick,car.hubs])mesh.layers.set(DETAIL);

 // Rain streaks live in a box that wraps around the camera and pick up the neon volume.
 const drops=new THREE.InstancedBufferGeometry();
 drops.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3));drops.setIndex([0,1,2,2,1,3]);
 let seed=17;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
 drops.setAttribute('aDrop',new THREE.InstancedBufferAttribute(Float32Array.from({length:RAIN*4},rnd),4));drops.instanceCount=RAIN;
 const rain=new THREE.Mesh(drops,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:`attribute vec4 aDrop;uniform float uTime,uWet;varying vec3 vC;varying vec2 vE;precision highp sampler3D;${NEON}
   void main(){vec3 box=vec3(26.,15.,26.),p=aDrop.xyz*box-vec3(.9,1.,.3)*uTime*(9.+4.*aDrop.w);
    p=mod(p-cameraPosition+box*.5,box)-box*.5+cameraPosition;
    vec3 dir=normalize(vec3(.09,1.,.03)),toEye=normalize(cameraPosition-p),across=normalize(cross(dir,toEye));
    float d=distance(p,cameraPosition);
    vC=(neon(p)*1.3+vec3(.05,.06,.08))*smoothstep(.5,2.5,d)*smoothstep(13.,8.,d)*step(${STREET},p.y)*uWet;vE=vec2(position.x,position.y);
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
   for(const key of ['body','glass','roof'])place(car[key],i,0,0,0);
   [[2.13,.42,0,.06,.2,1.5],[-2.15,.42,0,.06,.2,1.5],[-.42,1.2,0,.08,.46,1.52],[2.17,.5,0,.03,.12,.5],[-2.2,.58,0,.03,.13,.5],[.62,.66,0,.02,.56,1.735],[-.42,.66,0,.02,.56,1.735],[0,.32,0,1.9,.1,1.76],[.78,1.02,0,.16,.12,1.98]].forEach((p,k)=>place(car.trim,i*9+k,...p));
   [[1.34,.76],[1.34,-.76],[-1.32,.76],[-1.32,-.76]].forEach(([a,b],k)=>{for(const key of ['wheels','hubs'])place(car[key],i*4+k,a,.33,b,1,1,1,0,-travelled/.33)});
   [[2.13,.66,.58,.1,.1,.36],[2.13,.66,-.58,.1,.1,.36],[-2.19,.79,.56,.05,.09,.46],[-2.19,.79,-.56,.05,.09,.46]].forEach((p,k)=>place(car.lamps,i*5+k,...p));
   if(i%4===0)place(car.lamps,i*5+4,-.45,1.57,0,.16,.14,.42);else car.lamps.setMatrixAt(i*5+4,hidden);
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
   place(man.coat,i,0,.93+bob,0);place(man.head,i,0,1.65+bob,.02);place(man.hair,i,0,1.675+bob,.005);
   for(let k=0;k<2;k++){
    const e=k?1:-1,swing=Math.sin(phase+k*Math.PI)*.5,knee=.12+Math.max(0,Math.cos(phase+k*Math.PI))*.75,hip=.9+bob,ky=hip-.44*Math.cos(swing),kz=.44*Math.sin(swing),lower=swing-knee;
    place(man.thigh,i*2+k,e*.085,hip,0,1,1,1,-swing);place(man.shin,i*2+k,e*.085,ky,kz,1,1,1,-lower);
    place(man.shoe,i*2+k,e*.085,ky-.43*Math.cos(lower)-.015,kz+.43*Math.sin(lower)+.05,.095,.075,.25,-lower*.6);
    const hold=open&&k===1,raise=hold?.55:-swing*.75,bend=hold?1.5:.3,ex=.3*Math.sin(raise),ey=1.45+bob-.3*Math.cos(raise);
    place(man.arm,i*2+k,e*.215,1.45+bob,0,1,1,1,-raise);place(man.fore,i*2+k,e*.215,ey,ex,1,1,1,-raise-bend);
   }
   if(open){place(man.umbrella,i,.13,2.16+bob,.1,1,1,1,.06,-.08);place(man.stick,i,.19,1.72+bob,.22,1,1,1,-.25,.1)}
   else{man.umbrella.setMatrixAt(i,hidden);man.stick.setMatrixAt(i,hidden)}
  }
  for(const mesh of moving)mesh.instanceMatrix.needsUpdate=true;
 }
 return {update};
}
