// Connects play.mjs to Cyber Harbor Bridge variant-b/with-skill/scene.js (upstream blob 85571e482e11c9d43caeafd7deed2486c80b604e).
// Usage: node extend.mjs /path/to/upstream/scene.js > scene.mjs, next to the modules in this folder.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const src=Buffer.from(readFileSync(process.argv[2],'utf8').replaceAll('\r\n','\n')); // Windows checkouts may hold CRLF.
const sha=createHash('sha1').update('blob '+src.length+'\0').update(src).digest('hex');
assert.equal(sha,'85571e482e11c9d43caeafd7deed2486c80b604e','Unexpected upstream scene');
let code=src.toString();
for(const [a,b] of [
 ["import * as THREE from 'three'","import * as THREE from 'three'\nimport {play} from './play.mjs'"],
 ['window.initFilm=async(W,H)=>{','window.initFilm=async(W,H,interactive=false)=>{\n s=7'],
 [' const NR=1400',` let game=null;
 if(interactive){
  for(const car of cars)car.visible=false;
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(950,32,16),new THREE.MeshBasicMaterial({color:BG,side:THREE.BackSide,fog:false})));
  scene.fog.density=.0026;
  game=window.harbor=await play({scene,cam,rdr,W,H});
 }
 const NR=1400`],
 ['cam.position.copy(p);cam.lookAt(l);mir.position.set(p.x,-p.y,p.z);mir.lookAt(l.x,-l.y,l.z)',`if(game){game.update();p.copy(cam.position);cam.getWorldDirection(l).add(p)}
  else{cam.position.copy(p);cam.lookAt(l)}
  mir.position.set(p.x,-p.y,p.z);mir.lookAt(l.x,-l.y,l.z)
  if(game){mir.projectionMatrix.copy(cam.projectionMatrix);rain.visible=!game.state.walk&&game.state.wet>.5}`],
 [' return{gl:',` if(game)game.onResize=(w,h)=>{water.material.uniforms.res.value.set(w,h);rt.setSize(Math.ceil(w/2),Math.ceil(h/2))}
 return{gl:`],
 ['fade.material.opacity=max(1-t/.5,(t-11.4)/.6,0)','fade.material.opacity=game?0:max(1-t/.5,(t-11.4)/.6,0);if(game)caps.forEach(c=>c.material.opacity=0)'],
 ['drones.material.size=a==2?5+1.2*sin(t*7):2.4','drones.material.size=(a==2?5+1.2*sin(t*7):2.4)*(game?.35:1)'],
 // The harbor water is out of sight from inside the district, so its mirror pass can rest there.
 ['rdr.setRenderTarget(rt);rdr.render(scene,mir);','if(!game||Math.abs(p.x)<200){rdr.setRenderTarget(rt);rdr.render(scene,mir)}game?.reflect();'],
 ['rdr.setRenderTarget(null);rdr.render(scene,cam)','if(game)game.present();else{rdr.setRenderTarget(null);rdr.render(scene,cam)}'],
]){
 assert.equal(code.split(a).length,2,'Patch anchor must be unique: '+a);
 code=code.replace(a,()=>b);
}
process.stdout.write(code);
