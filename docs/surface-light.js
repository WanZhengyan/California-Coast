// Material and shore proximity live in a separate two-byte stream, so picking,
// silhouettes, the software rasterizer and instanced models share one geometry.
export const material = Object.freeze({
  solid: 0, meadow: 1, stone: 2, sand: 3, ocean: 4, fresh: 5, scenery: 6, paving: 7,
  foliage: 8, gull: 9, fish: 10
});

// Four repeatable fields share a small, mipmapped texture. Generate it once
// even when the gallery, main board and preview cards have separate contexts.
export const fieldSize = 256;
let fields;
export function surfaceFields() {
  if (fields) return fields;
  const size = fieldSize;
  fields = new Uint8Array(size * size * 4);
  let seed = 38219;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed >>> 8) / 16777216;
  };
  function octave(step) {
    const n = size / step, mask = n - 1;
    const lattice = Float32Array.from({length:n*n}, random);
    const fade = x => x*x*(3-2*x);
    const sample = (x,y) => lattice[(x & mask) + (y & mask)*n];
    return (x,y) => {
      const a = x / step, b = y / step, u = fade(a - Math.floor(a)), v = fade(b - Math.floor(b));
      const p = Math.floor(a), q = Math.floor(b);
      return (1-v)*((1-u)*sample(p,q)+u*sample(p+1,q))
        + v*((1-u)*sample(p,q+1)+u*sample(p+1,q+1));
    };
  }
  const wide = octave(32), patch = octave(16), brush = octave(4), fine = octave(2);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (x + y*size)*4;
      const w = wide(x,y), d = patch(x,y), b = brush(x,y), f = fine(x,y);
      fields[i] = 255*(.54*w+.27*d+.13*b+.06*f);
      fields[i+1] = 255*(.47*b+.32*f+.21*random());
      fields[i+2] = 255*random();
      // Cross-swell is stretched along the wind. The disturbance wraps at
      // the texture boundaries so there is no seam across the Pacific.
      fields[i+3] = 255*(.57*brush(x,y*4+7*d)+.28*fine(x,y*2+5*b)+.15*f);
    }
  }
  return fields;
}

// An orthographic sun looking from the northwest. Shear each point along
// the light ray onto sea level. Its height orders points on that ray.
const projectSun = `
vec2 sunPlane(vec3 world) {
  return world.xy + world.z * vec2(0.62,0.43)/0.66;
}`;
export const shadowVertex = `
attribute vec3 aPosition;
attribute vec4 aPlacement;
attribute vec3 aOrientation;
uniform vec4 uSun;
varying mediump float vHeight;
${projectSun}
void main(){
  vec2 r=aOrientation.xy;
  vec3 p=vec3(mat2(r.x,r.y,-r.y,r.x)*aPosition.xy,aPosition.z)*aPlacement.w+aPlacement.xyz;
  vHeight=clamp(p.z/128.,0.,1.);
  gl_Position=vec4((sunPlane(p)-uSun.xy)*uSun.z*2.,1.-2.*vHeight,1.);
}`;
export const shadowFragment = `
precision mediump float;
varying mediump float vHeight;
void main(){gl_FragColor=vec4(vHeight,0.,0.,1.);}`;

export const surfaceVertex = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec3 aColor;
attribute vec2 aSurface;
attribute vec4 aPlacement;
attribute vec3 aOrientation;
uniform vec2 uCenter;
uniform vec2 uScale;
uniform vec4 uView;
uniform vec2 uDepth;
uniform vec4 uSun;
uniform float uTime;
varying mediump vec4 vColor;
varying mediump float vHaze;
varying mediump vec3 vNormal;
varying mediump vec2 vSurface;
varying highp vec3 vWorld;
varying highp vec2 vShadow;
${projectSun}
void main(){
  vec2 rot=aOrientation.xy;
  mat2 model=mat2(rot.x,rot.y,-rot.y,rot.x);
  vWorld=vec3(model*aPosition.xy,aPosition.z)*aPlacement.w+aPlacement.xyz;
  vNormal=vec3(model*aNormal.xy,aNormal.z);
  if(aSurface.x>9.5) {
    // The resource stays on its parcel. A wave runs down the body toward
    // the forked tail, with a different starting phase for each shoal.
    float weight=aSurface.y/255.;
    float cycle=5.8*uTime+dot(vWorld.xy,vec2(.052,.083));
    vWorld.xy+=vec2(-.51,.86)*sin(cycle-1.8*weight)*weight*weight*1.8;
    vWorld.z+=.31*sin(cycle*.42);
  } else if(aSurface.x>8.5) {
    // A pair circles the same patch of water. Alternate short bursts of
    // flapping and banked glides, with the body tangent to the flight path.
    float wingman=aSurface.y;
    float seed=dot(aPlacement.xy,vec2(.049,.061));
    float phase=uTime*(.58+.065*sin(seed))+seed-.65*wingman;
    vec2 radius=vec2(cos(phase),sin(phase));
    mat2 heading=mat2(-radius.y,radius.x,-radius.x,-radius.y);
    float stroke=uTime*10.+seed+wingman*1.9;
    float beat=sin(stroke)*smoothstep(-.45,.55,sin(phase*2.+wingman));
    vec3 p=aPosition;
    float fold=.13+.43*beat;
    p.z+=abs(p.y)*sin(fold)+p.y*.17;
    p.y*=cos(fold);
    vWorld.xy=aPlacement.xy+heading*p.xy+radius*(20.-6.*wingman);
    vWorld.z=aPlacement.z+p.z+2.4*sin(phase*2.)-3.8*wingman+.24*beat;
    vNormal.xy=heading*aNormal.xy;
    if(vNormal.z<0.)vNormal=-vNormal;
  } else if(aSurface.x>7.5) {
    // A wind front travels inland. The height weight is local to each tree
    // so that a shrub on a high cliff doesn't bend like a tall redwood.
    float h=aSurface.y/255.;
    float air=dot(vWorld.xy,vec2(.044,.021))-1.68*uTime;
    float gust=.66*sin(air)+.34*sin(air*1.87+.19*vWorld.y-.77*uTime);
    vWorld.xy+=(h*h*.81+h*.17)*vec2(gust,.32*gust+.26*sin(.94*air));
  }
  vec2 ground=mat2(uView.x,uView.y,-uView.y,uView.x)*(vWorld.xy-uCenter);
  float height=ground.y*uView.z-vWorld.z*uView.w;
  float depth=ground.y*uView.w+vWorld.z*uView.z;
  gl_Position=vec4(vec2(ground.x,height)*uScale,(uDepth.x-depth)*uDepth.y,1.);
  // Low views look through more marine haze toward the far edge.
  vHaze=gl_Position.y*uView.w;
  vColor=vec4(aColor,aOrientation.z);
  vSurface=vec2(aSurface.x,aSurface.y/255.);
  vShadow=(sunPlane(vWorld)-uSun.xy)*uSun.z+.5;
}`;

export const surfaceFragment = `
precision highp float;
varying mediump vec4 vColor;
varying mediump float vHaze;
varying mediump vec3 vNormal;
varying mediump vec2 vSurface;
varying highp vec3 vWorld;
varying highp vec2 vShadow;
uniform vec4 uView;
uniform vec4 uSun;
uniform sampler2D uElevation;
uniform sampler2D uFields;
uniform float uTime;
${projectSun}

float inShadow(float bias) {
  if(uSun.z==0.)return 0.;
  // Interpolate the four comparisons, never the heights. A narrow branch
  // should cast a soft shadow, not a ramp down to the ground.
  vec2 p=vShadow/uSun.w-.5;
  vec2 uv=(floor(p)+.5)*uSun.w;
  vec2 stepUV=vec2(uSun.w,0.);
  vec4 h=vec4(texture2D(uElevation,uv).r,texture2D(uElevation,uv+stepUV).r,
              texture2D(uElevation,uv+stepUV.yx).r,texture2D(uElevation,uv+stepUV.xx).r);
  vec4 test=smoothstep(vec4(bias),vec4(bias+1.1),h*128.-vWorld.z);
  vec2 f=fract(p);
  return mix(mix(test.x,test.y,f.x),mix(test.z,test.w,f.x),f.y);
}

vec3 waterColor(vec3 base,vec4 field,vec3 eye) {
  float tide=uTime*(vSurface.x<4.5?1.:.54);
  // Two different wind directions keep crests from looking like a single
  // sliding surface. Bottom color and the shore distance stay world-locked.
  vec4 swell=texture2D(uFields,(vWorld.xy-vec2(2.86,1.74)*tide)/213.);
  vec4 ripples=texture2D(uFields,(mat2(.84,-.54,.54,.84)*vWorld.xy-vec2(-1.15,1.06)*tide)/114.);
  float wave=(swell.a-.5)*.78+(ripples.a-.5)*.44;
  float shelf=clamp(vSurface.y+.18*(field.r-.5)+.1*wave,0.,1.);
  float coast=smoothstep(.39,1.,shelf);
  vec3 shallow=vSurface.x<4.5 ? vec3(.17,.64,.60) : vec3(.34,.67,.59);
  vec3 sea=mix(base,shallow,coast);
  sea+=vec3(.09,.19,.17)*(field.r-.5)+vec3(.21,.25,.22)*wave;
  // Sky reflectance increases toward grazing angles, with narrow sun glitter
  // on the crests that face the camera. Both vary with orbit, not screen XY.
  vec3 n=normalize(vec3(.36*(swell.g-.5)+.17*(ripples.r-.5),wave*.83,1.));
  float edge=pow(1.-clamp(dot(eye,n),0.,1.),3.);
  vec3 halfVector=normalize(eye+vec3(-.62,-.43,.66));
  float glint=pow(clamp(dot(halfVector,n),0.,1.),156.);
  sea+=vec3(.19,.26,.29)*edge+vec3(.65,.57,.38)*glint;
  float surge=sin(tide*1.62+field.r*5.+field.a*.48);
  float runup=.908+.054*surge;
  float line=abs(shelf-runup+.073*(ripples.g-.5));
  float foam=(1.-smoothstep(.006,.047,line))*smoothstep(.24,.68,swell.g+.1*surge);
  float swash=1.-smoothstep(.01,.048,abs(shelf-.754-.068*sin(1.86*tide+field.r*4.)));
  foam+=.34*swash*smoothstep(.39,.74,ripples.a);
  return mix(sea,vec3(.86,.96,.82),foam*.86);
}

void main(){
  vec3 n=vNormal;
  vec3 eye=vec3(uView.yx*uView.w,uView.z);
  float kind=vSurface.x;
  vec3 paint=vColor.rgb;
  float bounce=0.;
  if(kind>.5 && kind<8.5){
    bool sea=kind>3.5 && kind<5.5;
    // Choose a plane facing the polygon to avoid stretching rock and grass
    // textures into streaks on the steeper sides of a mountain.
    vec2 uv=vWorld.xy;
    if(!sea && abs(n.z)<.68)uv=abs(n.x)>abs(n.y)?vWorld.yz:vWorld.xz;
    vec4 f=texture2D(uFields,uv/213.);
    if(sea){
      paint=waterColor(paint,f,eye);
    }else{
      vec4 grit=texture2D(uFields,uv/68.);
      float detail=(f.g-.5)*.33+(f.b-.5)*.135+(grit.g-.5)*.18;
      float patches=f.r*.72+grit.r*.28;
      if(kind<1.5){
        // Warm dry grass gives way to sage in the lower, cooler hollows.
        paint+=vec3(.23,.106,-.015)*(patches-.5);
        paint*=.945+detail+.18*(grit.r-.5);
      }else if(kind<2.5){
        // A dipping seam continues across separate faces. A second family
        // of fractures cuts across it. Both stay put as the view rotates.
        vec2 fault=vec2(dot(vWorld,vec3(.048,-.079,.134)),
                        dot(vWorld,vec3(.123,.079,.031)));
        vec4 rock=texture2D(uFields,fault.yx*vec2(.075,.038));
        vec2 split=fract(fault+rock.rg*vec2(1.83,.86)+.41*grit.rg)-.5;
        float joint=(1.-smoothstep(.01,.102,min(abs(split.x),abs(split.y)*1.8)))
          *smoothstep(.31,.68,rock.g+.5*(grit.r-.5));
        float sunEdge=(1.-smoothstep(.01,.091,abs(split.x-.11)))*smoothstep(.4,.63,rock.r);
        float grain=detail+.64*(rock.g-.5)+.38*(patches-.5);
        float metal=smoothstep(.005,.06,paint.b-paint.r);
        paint*=.98+grain-.325*joint+.17*sunEdge;
        paint+=vec3(.13,.123,.11)*smoothstep(19.,37.,vWorld.z+11.*(rock.r-.5));
        float sheen=pow(max(0.,dot(n,normalize(eye+vec3(-.62,-.43,.66)))),16.);
        paint+=metal*vec3(.21,.26,.29)*(sheen+.32*smoothstep(.6,.75,grit.g));
      }else if(kind<3.5){
        paint*=.99+.62*detail+.17*(patches-.5);
      }else if(kind>6.5 && kind<7.5){
        vec2 slab=uv/vec2(5.,3.);
        slab.x+=.5*mod(floor(slab.y),2.);
        vec2 seam=abs(fract(slab)-.5);
        float joint=smoothstep(.405,.49,max(seam.x,seam.y));
        paint*=1.+.54*detail-.11*joint;
      }else{
        bool leaf=paint.g>paint.r*1.05 && paint.g>paint.b*1.08;
        paint*=1.+detail*(leaf ? 1.45 : .5);
        // Fine overlapping rows of terracotta along sloped roofs.
        if(!leaf && n.z>.45 && n.z<.99 && paint.r>paint.g*1.52){
          paint*=1.-.14*smoothstep(.36,.5,abs(fract(vWorld.z*.90)-.5));
        }
        if(leaf)bounce=.08*smoothstep(4.,19.,vWorld.z);
      }
    }
  }
  float bias=.45+(.3+1.15*(1.-abs(n.z)))*uSun.w/max(uSun.z,.0001);
  float shade=(kind>8.5 && kind<9.5) ? 0. : inShadow(bias);
  float sun=max(0.,dot(n,vec3(-.62,-.43,.66))+.09);
  vec3 sky=vec3(.54,.595,.69)+max(n.z,0.)*vec3(.09,.055,.044)
    +min(n.z,0.)*vec3(.11,.16,.24);
  float grazing=1.-abs(dot(n,eye));
  float rim=grazing*grazing*(1.-abs(n.z))*(.11+.14*sun);
  // A broad, soft cloud layer crosses water, buildings and hilltops at the
  // same speed. It dims direct light most and preserves blue skylight.
  vec2 cloudUV=(sunPlane(vWorld)-vec2(6.8,2.7)*uTime)/1376.;
  float cloud=smoothstep(.445,.72,texture2D(uFields,cloudUV,3.).r);
  vec3 daylight=vec3(.66,.563,.38)*sun*(1.-shade*.92)*(1.-.39*cloud);
  vec3 lit=paint*(sky*(1.-shade*.09)+daylight+rim+bounce);
  vec3 hot=max(lit-.84,0.);
  vec3 color=lit-hot*hot/(hot+.27);
  float haze=.175*smoothstep(-.04,.9,vHaze);
  gl_FragColor=vec4(mix(color,vec3(.72,.79,.81),haze)*vColor.a,1.);
}`;
