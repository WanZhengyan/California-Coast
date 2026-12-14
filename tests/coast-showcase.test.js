import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {bayCamera,bayPieces} from '../docs/coast-showcase.js';
import {createMeshRenderer,makeMesh,projectMeshPoint} from '../docs/scene-mesh.js';

test('the bay spire, boats and base fit throughout a full orbit on a narrow display',()=>{
  const whole=makeMesh();
  for(const part of bayPieces())whole.append(part.mesh,part.x,part.y,part.z,part.scale,part.yaw);
  const {vertices,triangleCount}=whole.finish();
  assert.ok(triangleCount<15000,'the cover should remain cheaper than the main board');
  const coords=new Set();
  for(let i=0;i<vertices.length;i+=9)coords.add([vertices[i],vertices[i+1],vertices[i+2]].join(','));
  const points=Array.from(coords,key=>key.split(',').map(Number));
  for(let n=0;n<36;n++){
    const cam=bayCamera(300,216,.33+n*Math.PI/18);
    for(const [x,y,z] of points){
      const [u,v]=projectMeshPoint(cam,x,y,z);
      assert.ok(u>1 && u<299 && v>1 && v<215,'model clipped at bearing '+cam.yaw);
    }
  }
});

test('the model also draws and turns when WebGL is unavailable',()=>{
  let pixels;
  const doc={createElement:()=>({getContext:kind=>kind==='2d'?{
    createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
    putImageData:image=>{pixels=image.data.slice();}
  }:null})};
  const renderer=createMeshRenderer({document:doc}),pieces=bayPieces();
  const context={save(){},setTransform(){},drawImage(){},restore(){}};
  const paint=angle=>{
    renderer.draw(context,bayCamera(320,230,angle),pieces);
    let painted=0;
    for(let i=3;i<pixels.length;i+=4)if(pixels[i])painted++;
    assert.ok(painted>30000);
    return pixels;
  };
  const front=paint(.33);
  assert.notDeepEqual(paint(1.7),front);
  assert.deepEqual(paint(.33),front);
  renderer.destroy();
});

test('the home model loads only versioned art modules without campaign or network logic',()=>{
  const root=new URL('../docs/',import.meta.url);
  const file=new URL('index.html',root);
  const home=readFileSync(existsSync(file)?file:new URL('../app/campaign-document.html',root),'utf8');
  const {imports}=JSON.parse(home.match(/<script type="importmap">([^]*?)<\/script>/)[1]);
  const queue=new Set(['./coast-showcase.js']);
  for(const name of queue){
    const source=readFileSync(new URL(name,root),'utf8');
    const hash=createHash('sha256').update(source).digest('hex').slice(0,12);
    assert.equal(imports[name],name+'?asset='+hash);
    assert.doesNotMatch(source,/\b(?:fetch|localStorage|WebSocket)\b/);
    for(const match of source.matchAll(/from\s*['"](\.\/[^'"]+\.js)['"]/g))queue.add(match[1]);
  }
  assert.ok(!queue.has('./rules.js'));
  assert.deepEqual(new Set(Object.keys(imports)),queue);
});
