// Photographed relief for walls and metal: CC0 surfaces by Poly Haven (Concrete Floor by eye-candy.xyz; Concrete Floor Worn 001
// by Dimitrios Savva and Rico Cilliers; Corrugated Iron by Dimitrios Savva and Jenelle van Heerden). '-nr' packs normal XY and roughness.
import * as THREE from 'three';
const NAMES=['concrete_floor','concrete_floor_worn_001','corrugated_iron'], SIZE=1024;

export async function surfaces(){
 const canvas=document.createElement('canvas'), g=canvas.getContext('2d',{willReadFrequently:true}), means=[];
 canvas.width=canvas.height=SIZE;
 const stack=async(suffix,visit)=>{
  const images=await Promise.all(NAMES.map(name=>new THREE.ImageLoader().loadAsync(new URL(`textures/${name}${suffix}.jpg`,import.meta.url).href)));
  const data=new Uint8Array(SIZE*SIZE*4*NAMES.length);
  images.forEach((image,i)=>{g.drawImage(image,0,0,SIZE,SIZE);const pixels=g.getImageData(0,0,SIZE,SIZE).data;data.set(pixels,i*pixels.length);visit?.(pixels)});
  const texture=new THREE.DataArrayTexture(data,SIZE,SIZE,NAMES.length);
  return Object.assign(texture,{wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true,anisotropy:8,needsUpdate:true});
 };
 const mean=pixels=>{let sum=0;for(let i=1;i<pixels.length;i+=64)sum+=pixels[i];means.push(sum*64/pixels.length/255)};
 return {uAlbedo:{value:await stack('',mean)},uRelief:{value:await stack('-nr')},uMean:{value:new THREE.Vector3(...means)}};
}

// Samples one plane chosen by the dominant axis; explicit gradients keep the seams free of mip artefacts.
export const SURFACE=`
precision highp sampler2DArray;
uniform sampler2DArray uAlbedo,uRelief;uniform vec3 uMean;
struct Skin{vec3 tone;vec3 bend;float rough;};
Skin skin(vec3 p,vec3 n,float layer,float scale){
 vec3 a=abs(n),dx=dFdx(p)*scale,dy=dFdy(p)*scale;p*=scale;vec2 u,gx,gy;vec3 T,B=vec3(0.,1.,0.);
 if(a.x>a.y&&a.x>a.z){u=p.zy;gx=dx.zy;gy=dy.zy;T=vec3(0.,0.,1.);}
 else if(a.y>a.z){u=p.xz;gx=dx.xz;gy=dy.xz;T=vec3(1.,0.,0.);B=vec3(0.,0.,1.);}
 else{u=p.xy;gx=dx.xy;gy=dy.xy;T=vec3(1.,0.,0.);}
 vec3 c=textureGrad(uAlbedo,vec3(u,layer),gx,gy).rgb,r=textureGrad(uRelief,vec3(u,layer),gx,gy).rgb;
 float mean=layer<.5?uMean.x:layer<1.5?uMean.y:uMean.z;
 return Skin(pow(c/mean,vec3(1.8)),(T*(r.x*2.-1.)+B*(r.y*2.-1.)),r.z);
}`;
