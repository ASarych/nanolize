// Presentation: planar street mirror, MSAA HDR frame, half-resolution AO + neon haze, bloom pyramid and grade.
import * as THREE from 'three';
import {NEON,STREET,DETAIL} from './city.mjs';

export function view({scene,cam,rdr,world}){
 const {U}=world, HALF={type:THREE.HalfFloatType,depthBuffer:false}, rt=options=>new THREE.WebGLRenderTarget(1,1,options);
 const hdr=rt({type:THREE.HalfFloatType,samples:4}), air=rt(HALF), soft=rt(HALF), levels=Array.from({length:6},()=>rt(HALF));
 hdr.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
 const mirror=rt({type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
 U.uRef.value=mirror.texture;cam.layers.enable(DETAIL);

 const post=new THREE.Scene(), screen=new THREE.OrthographicCamera(-1,1,1,-1,0,1), quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));
 quad.frustumCulled=false;post.add(quad);
 const pass=(uniforms,fragmentShader)=>new THREE.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 v;\n'+fragmentShader});
 const draw=(material,target)=>{quad.material=material;rdr.setRenderTarget(target);rdr.render(post,screen)};
 const tex=value=>({value}), texel=tex(new THREE.Vector2()), inverse=tex(new THREE.Matrix4()), camera=tex(new THREE.Matrix4()), range=tex(new THREE.Vector2());
 const DEPTH='uniform sampler2D depth;uniform vec2 range;float linear(vec2 u){float d=texture2D(depth,u).r;return range.x*range.y/(range.y-d*(range.y-range.x));}\n';
 const shared={depth:tex(hdr.depthTexture),range,texel};
 const airPass=pass({...shared,inverse,camera,uVol:U.uVol,uTime:U.uTime,uWet:U.uWet},`precision highp sampler3D;${DEPTH}${NEON}
  uniform mat4 inverse,camera;uniform vec2 texel;uniform float uTime,uWet;
  vec3 at(vec2 u){vec4 p=inverse*vec4(u*2.-1.,1.,1.);p.xyz/=p.w;return p.xyz/-p.z*linear(u);}
  void main(){
   vec3 p=at(v);float z=-p.z,dither=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   vec3 l=p-at(v-vec2(texel.x,0.)),r=at(v+vec2(texel.x,0.))-p,b=p-at(v-vec2(0.,texel.y)),t=at(v+vec2(0.,texel.y))-p;
   vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
   float occ=0.,a=dither*6.283,radius=clamp(.55/(z*texel.y*1.2),4.,90.);
   if(z<70.)for(int i=0;i<16;i++){
    float s=(float(i)+.5)/16.;a+=2.39996;vec3 d=at(v+vec2(cos(a),sin(a))*s*s*radius*texel)-p;float q=dot(d,d);
    occ+=max(0.,dot(n,d)*inversesqrt(q+1e-5)-.09)*max(0.,1.-q*1.4);
   }
   vec3 world=(camera*vec4(p,1.)).xyz,eye=camera[3].xyz,ray=world-eye;float len=min(length(ray),75.);ray=normalize(ray);
   vec3 haze=vec3(0.);
   for(int i=0;i<20;i++){float s=(float(i)+dither)/20.;s*=s;vec3 q=eye+ray*s*len;haze+=neon(q)*(2.*sqrt(s))*(.7+.3*sin(q.x*.21+uTime*.2)*sin(q.z*.27-uTime*.13))*exp(-(q.y-${STREET})*.07);}
   gl_FragColor=vec4(haze/20.*len*mix(.0042,.0085,uWet),clamp(1.-occ*.17,.25,1.));
  }`);
 const softPass=pass({...shared,image:tex(air.texture)},`${DEPTH}uniform sampler2D image;uniform vec2 texel;
  void main(){float z=linear(v),w=0.;vec4 c=vec4(0.);
   for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){vec2 u=v+vec2(x,y)*texel*2.;float k=exp(-abs(linear(u)-z)/(.02*z+.05));c+=texture2D(image,u)*k;w+=k;}
   gl_FragColor=c/w;}`);
 const down=pass({image:tex(null),step:tex(new THREE.Vector2()),cut:tex(0)},`uniform sampler2D image;uniform vec2 step;uniform float cut;
  vec3 s(float x,float y){vec3 c=min(texture2D(image,v+vec2(x,y)*step).rgb,vec3(12.));return cut>0.?c*smoothstep(cut*.6,cut*2.,max(c.r,max(c.g,c.b))):c;}
  void main(){vec3 c=s(0.,0.)*4.;for(int i=0;i<4;i++){float x=i<2?-1.:1.,y=i%2==0?-1.:1.;c+=s(x,y)*2.+s(x*2.,y*2.);}gl_FragColor=vec4(c/16.,1.);}`);
 const up=pass({image:tex(null),step:tex(new THREE.Vector2())},`uniform sampler2D image;uniform vec2 step;
  void main(){vec3 c=texture2D(image,v).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(i<2?-1.:1.,i%2==0?-1.:1.);c+=texture2D(image,v+d*step).rgb*2.+texture2D(image,v+vec2(d.x,0.)*step*(i%2==0?1.:0.)+vec2(0.,d.y)*step*(i%2==0?0.:1.)).rgb;}gl_FragColor=vec4(c/16.,1.);}`);
 up.blending=THREE.AdditiveBlending;up.transparent=true;
 const grade=pass({...shared,image:tex(hdr.texture),airMap:tex(soft.texture),bloom:tex(levels[0].texture),uTime:U.uTime,uWet:U.uWet},`
  uniform sampler2D image,airMap,bloom;uniform vec2 texel;uniform float uTime,uWet;
  void main(){
   vec2 q=v-.5;float r2=dot(q,q);vec2 shift=q*r2*.0035;
   vec3 c=vec3(texture2D(image,v+shift).r,texture2D(image,v).g,texture2D(image,v-shift).b);
   vec4 a=texture2D(airMap,v);float l=dot(c,vec3(.2126,.7152,.0722));
   c=c*mix(a.a,1.,smoothstep(.5,2.,l))+a.rgb+texture2D(bloom,v).rgb*.055;
   c*=1.12*(1.-r2*.62);
   c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
   l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.08);c+=(1.-smoothstep(0.,.35,l))*vec3(-.002,.003,.009);
   c=pow(max(c,0.),vec3(1./2.2));
   float n=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*91.7,vec2(12.9898,78.233)))*43758.5453);
   gl_FragColor=vec4(c+(n-.5)*.018,1.);
  }`);

 function resize(w,h){
  hdr.setSize(w,h);mirror.setSize(Math.ceil(w*.75),Math.ceil(h*.75));
  for(const target of [air,soft])target.setSize(Math.ceil(w/2),Math.ceil(h/2));
  levels.forEach((target,i)=>target.setSize(Math.max(2,w>>i+1),Math.max(2,h>>i+1)));
  texel.value.set(1/w,1/h);
 }
 // Oblique near plane at street level: no clipping planes, so materials need no second program.
 const eye=new THREE.PerspectiveCamera(), look=new THREE.Vector3(), plane=new THREE.Plane(), clip=new THREE.Vector4(), corner=new THREE.Vector4();
 function reflect(){
  U.uRefOn.value=0;
  if(Math.abs(cam.position.x)<120||cam.position.y<=STREET||cam.position.y>60)return;
  cam.getWorldDirection(look);
  eye.position.copy(cam.position);eye.position.y=2*STREET-cam.position.y;look.y*=-1;eye.up.set(0,1,0);eye.lookAt(look.add(eye.position));eye.updateMatrixWorld();
  eye.projectionMatrix.copy(cam.projectionMatrix);
  U.uRefM.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
  plane.setComponents(0,1,0,-(STREET+.02)).applyMatrix4(eye.matrixWorldInverse);
  clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
  const e=eye.projectionMatrix.elements;
  corner.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);clip.multiplyScalar(2/clip.dot(corner));
  e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w;eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  const auto=rdr.shadowMap.autoUpdate;
  for(const mesh of world.ground)mesh.visible=false;
  rdr.shadowMap.autoUpdate=false;
  try{rdr.setRenderTarget(mirror);rdr.clear();rdr.render(scene,eye)}
  finally{rdr.shadowMap.autoUpdate=auto;for(const mesh of world.ground)mesh.visible=true;rdr.setRenderTarget(null)}
  U.uRefOn.value=1;
 }
 function present(){
  rdr.setRenderTarget(hdr);rdr.render(scene,cam);
  inverse.value.copy(cam.projectionMatrixInverse);camera.value.copy(cam.matrixWorld);range.value.set(cam.near,cam.far);
  draw(airPass,air);draw(softPass,soft);
  let source=hdr;
  levels.forEach((target,i)=>{down.uniforms.image.value=source.texture;down.uniforms.step.value.set(1/source.width,1/source.height);down.uniforms.cut.value=i?0:.95;draw(down,target);source=target});
  const clear=rdr.autoClear;rdr.autoClear=false;
  for(let i=levels.length-1;i>0;i--){up.uniforms.image.value=levels[i].texture;up.uniforms.step.value.set(1/levels[i].width,1/levels[i].height);draw(up,levels[i-1])}
  rdr.autoClear=clear;draw(grade,null);
 }
 return {resize,reflect,present};
}
