// Drives the assembled page in Chromium: node smoke.mjs [screenshot.png]. Needs scene.mjs (see extend.mjs) and playwright.
// HARBOR_CHROME=1 uses the installed Chrome on the real GPU instead of SwiftShader.
import {createServer} from 'node:http';
import {readFile,readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const FILES=['index.html','scene.mjs','play.mjs','city.mjs','life.mjs','view.mjs','surface.mjs','props.mjs','kit.mjs','objects.mjs','interior.mjs','human.mjs','crowd.mjs',...(await readdir(new URL('textures/',import.meta.url))).map(name=>'textures/'+name)], gpu=!!process.env.HARBOR_CHROME;
const server=createServer(async(request,response)=>{
 const name=new URL(request.url,'http://localhost').pathname.slice(1)||'index.html';
 if(!FILES.includes(name)){response.writeHead(name==='favicon.ico'?204:404).end();return}
 response.setHeader('content-type',name.endsWith('.html')?'text/html':name.endsWith('.jpg')?'image/jpeg':'text/javascript');
 response.end(await readFile(new URL(name,import.meta.url)));
}).listen(0);
const browser=await chromium.launch(gpu?{channel:'chrome',args:['--enable-gpu']}:{args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const page=await browser.newPage({viewport:gpu?{width:1280,height:720}:{width:320,height:180}}), errors=[];
 page.setDefaultTimeout(gpu?30000:120000);
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://localhost:'+server.address().port);
 await page.waitForFunction(()=>window.ready).catch(()=>{throw Error(errors.join('\n')||'Scene did not start')});
 const at=()=>page.evaluate(()=>({x:harbor.at.x,z:harbor.at.z}));
 await page.evaluate(()=>{harbor.state.free=true}); // Never capture the mouse of the machine that runs the test.
 await page.locator('canvas').click({position:{x:40,y:40}});
 await page.waitForFunction(()=>harbor.state.walk);assert(await page.evaluate(()=>!document.pointerLockElement),'Captured the mouse');
 const yaw=()=>page.evaluate(()=>harbor.heading()),facing=await yaw();
 await page.mouse.move(60,60);await page.mouse.down();await page.mouse.move(90,60);await page.mouse.up();assert.notEqual(await yaw(),facing,'Dragging did not turn the view');
 await page.evaluate(()=>harbor.act.KeyR());
 const from=await at();
 await page.keyboard.down('w');await page.waitForFunction(x=>harbor.at.x>x+.8,from.x);await page.keyboard.up('w');
 // Walk into a shop front: the player must stop at the wall line (|z| = 9 minus clearance).
 await page.evaluate(()=>harbor.look(200,8,Math.PI));
 await page.keyboard.down('w');await page.waitForTimeout(1500);await page.keyboard.up('w');
 assert((await at()).z<8.7,'Walked through a building');
 await page.keyboard.press('t');await page.waitForFunction(()=>harbor.world.U.uWet.value<.6);await page.keyboard.press('t');
 for(const end of [1,0]){ // Skip most of the fade: a software renderer needs seconds for each of its frames.
  await page.keyboard.press('n');await page.evaluate(end=>{harbor.state.sunlight=Math.abs(end-.03)},end);await page.waitForFunction(end=>harbor.state.sunlight===end,end);
 }
 await page.keyboard.press('r');assert.deepEqual(await at(),from,'Restart did not return to the start');
 await page.setViewportSize({width:400,height:240});await page.waitForFunction(()=>Math.abs(harbor.canvas.width/harbor.canvas.height-400/240)<.02);
 if(gpu)await page.setViewportSize({width:1280,height:720});
 await page.waitForTimeout(500);
 const lit=await page.evaluate(()=>{ // The frame must hold a picture, not a blank or saturated buffer.
  film.draw(1);const gl=harbor.canvas.getContext('webgl2'),{width:w,height:h}=harbor.canvas,p=new Uint8Array(w*h*4);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);let sum=0;for(let i=0;i<p.length;i+=4)sum+=p[i]+p[i+1]+p[i+2];
  return {mean:sum/(w*h*3),error:gl.getError()};
 });
 assert.equal(lit.error,0);assert(lit.mean>12&&lit.mean<170,'Unexpected exposure '+lit.mean);
 await page.screenshot({path:process.argv[2]??'harbor.png'});
 assert.deepEqual(errors,[]);
 console.log('Smoke passed, mean level',lit.mean.toFixed(1));
}finally{await browser.close();server.close()}
