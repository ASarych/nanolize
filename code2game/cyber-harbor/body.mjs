// Human shapes shared by pedestrians and shopkeepers, with the paint for faces and cloth. Paint code reads vL, the point in the part's own space.
import * as THREE from 'three';

// Surface through rings of points; every ring runs the same way, so normals come out smooth.
export const loft=(rings,closed)=>{
 const n=rings[0].length,index=[],g=new THREE.BufferGeometry();
 for(let i=0;i<rings.length-1;i++)for(let k=0;k<(closed?n:n-1);k++){const a=i*n+k,b=i*n+(k+1)%n;index.push(a,b,a+n,b,b+n,a+n)}
 g.setAttribute('position',new THREE.Float32BufferAttribute(rings.flat(2),3));g.setIndex(index);g.computeVertexNormals();return g;
};
const ring=([y,w,d,z=0])=>Array.from({length:22},(_,k)=>{const a=-Math.PI*2*k/22,c=Math.cos(a),s=Math.sin(a);return [w*Math.sign(c)*Math.abs(c)**.8,y,z+d*Math.sign(s)*Math.abs(s)**.8]});
export const torso=loft([[-.2,.165,.112],[-.19,.185,.128],[-.06,.182,.126],[.1,.168,.115],[.22,.178,.122,.004],[.34,.198,.132,.006],[.42,.205,.125],[.47,.19,.105,-.008],[.505,.135,.085,-.012],[.53,.085,.075,-.01],[.545,.078,.076],[.6,.074,.074,.004],[.602,.05,.05,.004]].map(ring),true);
export const tails=loft([[.02,.176,.12],[-.2,.195,.135],[-.45,.215,.15],[-.52,.22,.155],[-.52,.19,.13]].map(ring),true);
const bump=(x,y,cx,cy,s)=>Math.exp(-((x-cx)**2+(y-cy)**2)/s);
export const sculpt=(segments,shape)=>{const g=new THREE.SphereGeometry(1,...segments),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setXYZ(i,...shape(p.getX(i),p.getY(i),p.getZ(i)));g.computeVertexNormals();return g};
const skull=(x,y,z)=>{
 const low=Math.max(0,-y),jaw=1-.3*low**1.6,f=Math.max(0,z);
 return [x*.078*jaw+Math.sign(x)*.013*bump(y,z,-.02,-.05,.035)*Math.min(1,Math.abs(x)*1.2),y*.116,z*(z>0?.092:.1)*(1-.12*low*Number(z<0))
  +f*(.024*bump(x,y,0,-.18,.018)+.012*bump(x,y,0,0,.02)-.009*(bump(x,y,.4,.12,.03)+bump(x,y,-.4,.12,.03))+.008*bump(x,y,0,-.5,.05)+.01*bump(x,y,0,-.86,.06))];
};
export const hairOf=(front,back)=>sculpt([26,20],(x,y,z)=>{
 const line=back+(front-back)*THREE.MathUtils.smoothstep(z,-.25,.55),keep=THREE.MathUtils.smoothstep(y,line-.12,line+.04),[a,b,c]=skull(x,y,Math.min(z,.8)),k=.9+.24*keep;
 return [a*k,y<0?b:b*(.97+.12*keep),(c-.004)*k];
});
export const head=()=>sculpt([30,24],skull);
export const hand=()=>sculpt([12,10],(x,y,z)=>[x*.022,y*.055-.02,z*.036+.012*bump(y,z,.1,.9,.1)]);
export const limb=(r0,r1,l)=>new THREE.LatheGeometry([...Array.from({length:5},(_,k)=>[r1*Math.sin(Math.PI/8*k),-l-r1*Math.cos(Math.PI/8*k)]),...Array.from({length:5},(_,k)=>[r0*Math.cos(Math.PI/8*k),r0*Math.sin(Math.PI/8*k)])].map(([a,b])=>new THREE.Vector2(Math.max(0,a),b)),12);
export const FABRIC='float fold=noise(vL.xy*vec2(9.,15.)+vL.z*8.)*.6+noise(vL.zy*vec2(22.,31.))*.4,weave=noise(vP.xy*420.+vP.z*300.)*(1.-smoothstep(.001,.004,fwidth(vP.y)));diffuseColor.rgb*=(.72+.5*fold)*(.85+.3*weave);';
export const FACE=`float z=step(0.,vL.z),ex=abs(vL.x),w=fwidth(vL.x)+fwidth(vL.y)+.0004;vec3 skinC=diffuseColor.rgb;
  vec2 e=vec2(ex-.031,vL.y-.012);float lid=1.-smoothstep(1.-w*60.,1.+w*60.,length(e/vec2(.0155,.0058))),iris=1.-smoothstep(.0055-w,.0055+w,length(e)),brow=(1.-smoothstep(.0035,.0035+w,abs(e.y-.022+.25*abs(e.x+.004))))*step(abs(e.x),.02);
  float lips=1.-smoothstep(1.-w*40.,1.+w*40.,length(vec2(vL.x,vL.y+.058)/vec2(.021,.0068))),slit=(1.-smoothstep(.0008,.0008+w,abs(vL.y+.058)))*step(ex,.02);
  diffuseColor.rgb*=.9+.2*noise(vL.xy*60.);diffuseColor.rgb=mix(diffuseColor.rgb,skinC*vec3(1.03,.8,.75),z*.35*exp(-dot(vec2(ex-.042,vL.y+.022),vec2(ex-.042,vL.y+.022))*2200.));
  diffuseColor.rgb*=1.-z*.35*exp(-dot(e,e)*2600.);diffuseColor.rgb=mix(diffuseColor.rgb,skinC*vec3(.78,.42,.4),lips*z);diffuseColor.rgb*=1.-.7*slit*z;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.34,.32),lid*z);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.018,.012),max(iris*lid,brow*.85)*z);`;

// A person for the object library, standing at the origin and looking along +z; every part is one batch.
export const FIGURE=(merge,{SKIN,CLOTH,PLAIN})=>{
 const part=(geometry,surface)=>[merge([[geometry,0,0,0]]),surface];
 return {
  head:part(head(),SKIN),neck:part(limb(.05,.054,.1),PLAIN),hand:part(hand(),PLAIN),hair:part(hairOf(.42,-.35),PLAIN),bob:part(hairOf(.36,-1.05).scale(1.05,1.12,1.04),PLAIN),
  coat:part(torso,CLOTH),arm:part(limb(.06,.047,.28),CLOTH),fore:part(limb(.046,.038,.24),CLOTH),leg:part(limb(.088,.05,.84),CLOTH),
  apron:part(loft([[-.42,.2],[-.1,.19],[.1,.165],[.2,.125],[.4,.105]].map(([y,w])=>Array.from({length:9},(_,k)=>{const u=k/4-1;return [u*w,y,.142*Math.sqrt(1-.55*u*u*(w/.2)**2)]})),false),CLOTH),
  shoe:part(new THREE.SphereGeometry(1,12,8).scale(.046,.05,.135),PLAIN),
 };
};
