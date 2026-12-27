// One format for terrain, architecture and miniatures. X/Y are atlas ground units;
// Z is elevation. Surface detail is sampled in world space, never on billboards.
import {material, surfaceVertex, surfaceFragment, shadowVertex, shadowFragment, surfaceFields, fieldSize} from './surface-light.js';
const STRIDE = 9;
const TAU = Math.PI * 2;
const colors = new Map();
const rings = new Map();

function rgb(color) {
  let result = colors.get(color);
  if (result) return result;
  let hex = String(color).replace(/^#/, '');
  if (hex.length === 3)
    hex = hex
      .split('')
      .map((digit) => digit + digit)
      .join('');
  if (!/^[\da-f]{6}$/i.test(hex)) throw new TypeError('Expected a hex mesh color, got ' + color);
  const n = parseInt(hex, 16);
  result = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  if (colors.size > 4096) colors.clear();
  colors.set(color, result);
  return result;
}

function ring(count) {
  count = Math.max(3, Math.min(64, Math.round(count)));
  if (!rings.has(count))
    rings.set(
      count,
      Array.from({ length: count }, (_, i) => [Math.cos((i * TAU) / count), Math.sin((i * TAU) / count)])
    );
  return rings.get(count);
}

function faceNormal(a, b, c) {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2];
  const vx = c[0] - a[0],
    vy = c[1] - a[1],
    vz = c[2] - a[2];
  const nx = uy * vz - uz * vy,
    ny = uz * vx - ux * vz,
    nz = ux * vy - uy * vx;
  const length = Math.hypot(nx, ny, nz);
  return length > 1e-10 ? [nx / length, ny / length, nz / length] : null;
}

export function makeMesh() {
  const data = [];
  let surfaces = null, kind = 0, rootHeight = 0;
  function surfaceVertexData(type, depth) {
    if (type && !surfaces) surfaces = Array(data.length / STRIDE * 2).fill(0);
    if (surfaces) surfaces.push(type, depth);
  }
  function quad(a, b, c, d, color) {
    builder.triangle(a, b, c, color);
    builder.triangle(a, c, d, color);
  }
  function cappedTube(bottom, top, color) {
    for (let i = 0; i < bottom.length; i++) {
      const j = (i + 1) % bottom.length;
      quad(bottom[i], bottom[j], top[j], top[i], color);
      if (i > 0 && j !== 0) {
        builder.triangle(bottom[0], bottom[j], bottom[i], color);
        builder.triangle(top[0], top[i], top[j], color);
      }
    }
  }
  const builder = {
    material(type, base = 0) {
      kind = type;
      rootHeight = base;
      return builder;
    },
    triangle(a, b, c, color, shore) {
      const normal = faceNormal(a, b, c);
      if (!normal) return builder;
      const gradient = Array.isArray(color);
      const face = gradient ? null : rgb(color);
      let j = 0;
      for (const p of [a, b, c]) {
        const col = gradient ? rgb(color[j]) : face;
        if (kind || surfaces) {
          // Every vertex at the root stays anchored, even on a steep ridge.
          let weight = shore ? shore[j] : 0;
          if (kind === material.foliage) weight = Math.min(255, Math.max(0, Math.round((p[2] - rootHeight) * 8)));
          // Bake the tail's flexibility before the school is turned to face the current.
          if (kind === material.fish) weight = Math.min(255, Math.max(0, Math.round((4.5 - p[0]) * 15.5)));
          surfaceVertexData(kind, weight);
        }
        data.push(p[0], p[1], p[2], normal[0], normal[1], normal[2], col[0], col[1], col[2]);
        j++;
      }
      return builder;
    },
    box(x, y, z, w, d, h, color) {
      const x0 = x - w / 2,
        x1 = x + w / 2,
        y0 = y - d / 2,
        y1 = y + d / 2;
      const base = [
        [x0, y0, z],
        [x1, y0, z],
        [x1, y1, z],
        [x0, y1, z]
      ];
      cappedTube(
        base,
        base.map(([px, py]) => [px, py, z + h]),
        color
      );
      return builder;
    },
    cylinder(x, y, z, r, h, color, sides = 8) {
      const base = ring(sides).map(([u, v]) => [x + r * u, y + r * v, z]);
      cappedTube(
        base,
        base.map(([px, py]) => [px, py, z + h]),
        color
      );
      return builder;
    },
    cone(x, y, z, r, h, color, sides = 8) {
      const points = ring(sides).map(([u, v]) => [x + r * u, y + r * v, z]);
      const peak = [x, y, z + h];
      for (let i = 0; i < points.length; i++) {
        const j = (i + 1) % points.length;
        builder.triangle(points[i], points[j], peak, color);
        if (i > 0 && j !== 0) builder.triangle(points[0], points[j], points[i], color);
      }
      return builder;
    },
    ellipsoid(x, y, z, rx, ry, rz, color, sides = 8, latitudes = 4) {
      const circle = ring(sides),
        bottom = [x, y, z - rz],
        top = [x, y, z + rz];
      const steps = Math.max(2, Math.min(32, Math.round(latitudes)));
      let previous = null;
      for (let i = 1; i < steps; i++) {
        const angle = Math.PI * (i / steps - 0.5),
          radial = Math.cos(angle),
          height = z + rz * Math.sin(angle);
        const row = circle.map(([u, v]) => [x + rx * radial * u, y + ry * radial * v, height]);
        for (let j = 0; j < row.length; j++) {
          const k = (j + 1) % row.length;
          if (previous) quad(previous[j], previous[k], row[k], row[j], color);
          else builder.triangle(bottom, row[k], row[j], color);
          if (i === steps - 1) builder.triangle(row[j], row[k], top, color);
        }
        previous = row;
      }
      return builder;
    },
    beam(a, b, r, color, sides = 8) {
      const ax = b[0] - a[0],
        ay = b[1] - a[1],
        az = b[2] - a[2];
      const length = Math.hypot(ax, ay, az);
      if (length < 1e-8) return builder;
      const nx = ax / length,
        ny = ay / length,
        nz = az / length;
      // A second perpendicular vector is obtained by crossing the axis with U.
      const horizontal = Math.hypot(nx, ny);
      const ux = horizontal > 1e-8 ? -ny / horizontal : 1,
        uy = horizontal > 1e-8 ? nx / horizontal : 0;
      const vx = -nz * uy,
        vy = nz * ux,
        vz = nx * uy - ny * ux;
      const base = ring(sides).map(([u, v]) => [
        a[0] + r * (u * ux + v * vx),
        a[1] + r * (u * uy + v * vy),
        a[2] + r * v * vz
      ]);
      cappedTube(
        base,
        base.map(([x, y, z]) => [x + ax, y + ay, z + az]),
        color
      );
      return builder;
    },
    append(mesh, x = 0, y = 0, z = 0, scale = 1, yaw = 0) {
      const cos = Math.cos(yaw),
        sin = Math.sin(yaw),
        src = mesh.vertices;
      for (let i = 0; i < src.length; i += STRIDE) {
        if (kind || surfaces || mesh.surfaces) {
          const j = 2 * i / STRIDE;
          surfaceVertexData(mesh.surfaces?.[j] || kind, mesh.surfaces?.[j+1] || 0);
        }
        const px = src[i],
          py = src[i + 1],
          nx = src[i + 3],
          ny = src[i + 4];
        data.push(
          x + (cos * px - sin * py) * scale,
          y + (sin * px + cos * py) * scale,
          z + src[i + 2] * scale,
          cos * nx - sin * ny,
          sin * nx + cos * ny,
          src[i + 5],
          src[i + 6],
          src[i + 7],
          src[i + 8]
        );
      }
      return builder;
    },
    // Estimate how much sky is blocked by nearby stone in each octant.
    // Bake once into vertex colors, so small crevices also shade in Canvas.
    shadeRock() {
      if (!surfaces) return builder;
      const corners = new Map();
      for (let i = 0; i < data.length; i += STRIDE) {
        if (surfaces[2*i/STRIDE] !== material.stone) continue;
        const x = data[i], y = data[i+1], z = data[i+2];
        const key = x + ',' + y + ',' + z;
        if (!corners.has(key)) corners.set(key, {x,y,z,offsets:[]});
        corners.get(key).offsets.push(i);
      }
      const points = [...corners.values()], skyline = new Float32Array(8);
      for (const p of points) {
        if (p.z === 0) continue; // shared shoreline and hex rim
        skyline.fill(0);
        for (const q of points) {
          const dz = q.z-p.z;
          if (dz < .25) continue;
          const dx=q.x-p.x, dy=q.y-p.y, d2=dx*dx+dy*dy;
          if (d2 > 256) continue;
          const sector = (dx<0 ? 4 : 0) + (dy<0 ? 2 : 0) + (Math.abs(dx)<Math.abs(dy) ? 1 : 0);
          const slope = dz*dz/(d2+dz*dz) * (1-d2/256);
          skyline[sector] = Math.max(skyline[sector], slope);
        }
        let shadow = 0;
        for (const s of skyline) shadow += s;
        for (const i of p.offsets) {
          data[i+6] *= 1-.071*shadow;
          data[i+7] *= 1-.065*shadow;
          data[i+8] *= 1-.053*shadow;
        }
      }
      return builder;
    },
    finish() {
      const vertices = new Float32Array(data);
      const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let i = 0; i < vertices.length; i += STRIDE)
        for (let axis = 0; axis < 3; axis++) {
          const v = vertices[i + axis];
          if (v < bounds[axis]) bounds[axis] = v;
          if (v > bounds[axis + 3]) bounds[axis + 3] = v;
        }
      if (!vertices.length) bounds.fill(0);
      return Object.freeze({
        vertices,
        surfaces: surfaces && new Uint8Array(surfaces),
        triangleCount: vertices.length / (3 * STRIDE),
        bounds: Object.freeze(bounds)
      });
    }
  };
  return builder;
}

// Intersect the screen ray with triangles in the mesh's own XY coordinates.
// (kx,ky) gives the XY distance along the ray per unit of world height.
export function meshHitHeight(instance,wx,wy,kx,ky) {
  const {mesh,x,y,z}=instance,px=wx-x+kx*z,py=wy-y+ky*z;
  const [l,t,b,r,f,h]=mesh.bounds;
  if(px<l-Math.max(kx*b,kx*h) || px>r-Math.min(kx*b,kx*h) ||
     py<t-Math.max(ky*b,ky*h) || py>f-Math.min(ky*b,ky*h))return -Infinity;
  const v=mesh.vertices;
  let best=-Infinity;
  for(let i=0;i<v.length;i+=27) {
    const az=v[i+2],bz=v[i+11]-az,cz=v[i+20]-az;
    const ax=v[i]-kx*az,ay=v[i+1]-ky*az;
    const bx=v[i+9]-v[i]-kx*bz,by=v[i+10]-v[i+1]-ky*bz;
    const cx=v[i+18]-v[i]-kx*cz,cy=v[i+19]-v[i+1]-ky*cz,denom=bx*cy-by*cx;
    if(Math.abs(denom)<1e-7)continue;
    const dx=px-ax,dy=py-ay,u=(dx*cy-dy*cx)/denom,w=(bx*dy-by*dx)/denom;
    if(u>=0&&w>=0&&u+w<=1)best=Math.max(best,z+az+u*bz+w*cz);
  }
  return best;
}

export {cameraProject as projectMeshPoint} from './map-camera.js';

function prepareFrame(camera, instances, shadows) {
  const pitch = camera.pitch ?? 1,
    lift = Math.sqrt(Math.max(0, 1 - pitch * pitch));
  const cos = Math.cos(camera.yaw || 0),
    sin = Math.sin(camera.yaw || 0);
  const halfW = camera.width / (2 * camera.scale),
    halfH = camera.height / (2 * camera.scale);
  const groups = new Map();
  let minDepth = Infinity,
    maxDepth = -Infinity;
  for (const item of instances) {
    const mesh = item.mesh ?? item;
    if (!mesh.triangleCount) continue;
    const { x = 0, y = 0, z = 0, scale = 1, yaw = 0, light = 1 } = item;
    const ca = Math.cos(yaw),
      sa = Math.sin(yaw),
      ac = cos * ca - sin * sa,
      as = sin * ca + cos * sa;
    const [x0, y0, z0, x1, y1, z1] = mesh.bounds;
    const mx = ((x1 + x0) * scale) / 2,
      my = ((y1 + y0) * scale) / 2,
      mz = z + ((z1 + z0) * scale) / 2;
    const tx = x - camera.cx,
      ty = y - camera.cy;
    const originU = cos * tx - sin * ty,
      originV = sin * tx + cos * ty;
    const u = originU + mx * ac - my * as,
      v = originV + mx * as + my * ac;
    const ex = ((x1 - x0) * scale) / 2,
      ey = ((y1 - y0) * scale) / 2,
      ez = ((z1 - z0) * scale) / 2;
    const eu = Math.abs(ac) * ex + Math.abs(as) * ey,
      ev = Math.abs(as) * ex + Math.abs(ac) * ey;
    // Retain a caster just outside the frame when its shadow can still
    // enter it. Models on the ground need no additional margin.
    const reach = shadows ? Math.max(0, mz + ez) * 1.15 : 0;
    if (Math.abs(u) - eu > halfW + reach ||
        Math.abs(v * pitch - mz * lift) - ev * pitch - ez * lift > halfH + reach * (pitch + lift))
      continue;
    const near = v * lift + mz * pitch,
      extent = ev * lift + ez * pitch;
    minDepth = Math.min(minDepth, near - extent);
    maxDepth = Math.max(maxDepth, near + extent);
    let group = groups.get(mesh);
    if (!group) {
      group = [];
      groups.set(mesh, group);
    }
    group.push({ x, y, z, scale, ca, sa, ac, as, originU, originV, light });
  }
  return { groups, shadows, cos, sin, pitch, lift, eyeX: sin * lift, eyeY: cos * lift, minDepth, maxDepth };
}

function compile(gl, kind, source) {
  const shader = gl.createShader(kind);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  const error = gl.getShaderInfoLog(shader);
  gl.deleteShader(shader);
  throw new Error(error || '3D shader compilation failed');
}

// Bind the common attributes once so the sun and eye passes can share the
// same mesh buffers and instance offsets, even on WebGL 1.
const attributes = {aPosition:0, aNormal:1, aColor:2, aPlacement:3, aOrientation:4, aSurface:5};

function linkProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  const vs = compile(gl, gl.VERTEX_SHADER, vertex),
    fs = compile(gl, gl.FRAGMENT_SHADER, fragment);
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  for (const [name, index] of Object.entries(attributes)) gl.bindAttribLocation(program, index, name);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const error = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(error || '3D shader linking failed');
  }
  return program;
}

function initGPU(gl) {
  const program = linkProgram(gl, surfaceVertex, surfaceFragment);
  const uniforms = Object.fromEntries(
    ['uCenter', 'uScale', 'uView', 'uDepth', 'uFields', 'uElevation', 'uSun', 'uTime'].map(n => [n, gl.getUniformLocation(program, n)])
  );
  const fields = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, fields);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fieldSize, fieldSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, surfaceFields());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  const instanced = gl.getExtension('ANGLE_instanced_arrays');
  const placements = gl.createBuffer(),
    buffers = new Map();
  const settings = {
    gl,
    program,
    attributes,
    uniforms,
    instanced,
    placements, fields,
    buffers,
    usedBytes: 0,
    frame: 0,
    placementData: new Float32Array(0),
    maxSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)
  };
  gl.useProgram(program);
  gl.uniform1i(uniforms.uFields, 0);
  gl.uniform1i(uniforms.uElevation, 1);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.clearColor(0, 0, 0, 0);
  gl.clearDepth(1);
  return settings;
}

// Allocate the sun target only on a detailed map. Portrait miniatures and
// overview maps need no extra pass. A missing framebuffer disables shadows
// independently of anti-aliasing, depth testing and material detail.
function makeSunTarget(gl, size) {
  const texture = gl.createTexture(), depth = gl.createRenderbuffer(), buffer = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size);
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.activeTexture(gl.TEXTURE0);
  if (!complete) {
    gl.deleteTexture(texture);
    gl.deleteRenderbuffer(depth);
    gl.deleteFramebuffer(buffer);
    return null;
  }
  let program;
  try {
    program = linkProgram(gl, shadowVertex, shadowFragment);
  } catch (error) {
    gl.deleteTexture(texture);
    gl.deleteRenderbuffer(depth);
    gl.deleteFramebuffer(buffer);
    throw error;
  }
  return { texture, depth, buffer, size, program, sun:gl.getUniformLocation(program,'uSun') };
}

function deleteMesh(gl, entry) {
  gl.deleteBuffer(entry.buffer);
  if (entry.surfaces) gl.deleteBuffer(entry.surfaces);
}

function discardGPU(gpu) {
  if (!gpu) return;
  const { gl } = gpu;
  for (const entry of gpu.buffers.values()) deleteMesh(gl, entry);
  gl.deleteTexture(gpu.fields);
  if (gpu.sun) {
    gl.deleteTexture(gpu.sun.texture);
    gl.deleteProgram(gpu.sun.program);
    gl.deleteRenderbuffer(gpu.sun.depth);
    gl.deleteFramebuffer(gpu.sun.buffer);
  }
  gl.deleteBuffer(gpu.placements);
  gl.deleteProgram(gpu.program);
  gpu.buffers.clear();
}

function drawGPU(gpu, surface, frame, camera, time, reuse) {
  const { gl, program, uniforms: u, instanced, buffers } = gpu;
  gpu.frame++;
  // All repeated models share one placement buffer and one upload for the frame.
  // Moving the camera does not cause separate uploads for every grass or wall mesh.
  if (instanced && !reuse) {
    let needed = 0;
    for (const group of frame.groups.values()) if (group.length > 1) needed += group.length * 7;
    if (needed > 0) {
      if (gpu.placementData.length < needed)
        gpu.placementData = new Float32Array(2 ** Math.ceil(Math.log2(needed)));
      const out = gpu.placementData;
      let i = 0;
      for (const group of frame.groups.values())
        if (group.length > 1)
          for (const p of group) {
            out[i++] = p.x;
            out[i++] = p.y;
            out[i++] = p.z;
            out[i++] = p.scale;
            out[i++] = p.ca;
            out[i++] = p.sa;
            out[i++] = p.light;
          }
      gl.bindBuffer(gl.ARRAY_BUFFER, gpu.placements);
      gl.bufferData(gl.ARRAY_BUFFER, out.subarray(0, needed), gl.STREAM_DRAW);
    }
  }
  // The world-space projection snaps to whole texels during a pan. Do not
  // include hidden tiles or units in a second, independent scene traversal.
  const detailed = frame.shadows && (reuse ? frame.light : [...frame.groups.keys()].some(mesh => mesh.surfaces));
  if (detailed && gpu.sun === undefined) {
    const limit = Math.min(gpu.maxSize, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    try {
      gpu.sun = makeSunTarget(gl, Math.min(limit, camera.width < 960 ? 1024 : 1536));
    } catch {
      // A lost device or a driver shader error must not strand the main pass.
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gpu.sun = null;
    }
  }
  const sun = detailed && gpu.sun;
  let light = [0,0,0,0];
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gpu.fields);
  // The shadow map records fixed geometry in sunlight. Reuse it for idle
  // motion, including foliage whose displacement is less than one map unit.
  if (sun && reuse) {
    light = frame.light;
    gl.bindTexture(gl.TEXTURE_2D, sun.texture);
  } else if (sun) {
    const w = camera.width / camera.scale, h = camera.height / (camera.scale * frame.pitch);
    const c = Math.abs(frame.cos), s = Math.abs(frame.sin);
    const span = Math.max(w*c+h*s, w*s+h*c) + 240;
    const unit = span/sun.size;
    light = [Math.round(camera.cx/unit)*unit, Math.round(camera.cy/unit)*unit, 1/span, 1/sun.size];
    frame.light = light;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sun.buffer);
    gl.viewport(0,0,sun.size,sun.size);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(sun.program);
    gl.uniform4f(sun.sun, ...light);
    drawGroups(gpu, frame, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, sun.texture);
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.viewport(0, 0, surface.width, surface.height);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(program);
  gl.uniform1f(u.uTime, time);
  gl.uniform2f(u.uCenter, camera.cx, camera.cy);
  gl.uniform2f(u.uScale, (2 * camera.scale) / camera.width, (-2 * camera.scale) / camera.height);
  gl.uniform4f(u.uView, frame.cos, frame.sin, frame.pitch, frame.lift);
  gl.uniform2f(u.uDepth, (frame.maxDepth + frame.minDepth) / 2, 2 / (frame.maxDepth - frame.minDepth + 2));
  gl.uniform4f(u.uSun, ...light);
  drawGroups(gpu, frame, false);
  // An atlas can survive many campaigns. Never retain a history of rebuilt maps,
  // town silhouettes, models that left sight or transient animation geometries.
  for (const [mesh, entry] of buffers) {
    if (
      entry.lastUsed < gpu.frame &&
      (entry.lastUsed < gpu.frame - 3 || gpu.usedBytes > 48 * 1024 * 1024 || buffers.size > 320)
    ) {
      deleteMesh(gl, entry);
      buffers.delete(mesh);
      gpu.usedBytes -= mesh.vertices.byteLength + (mesh.surfaces?.byteLength || 0);
    }
  }
}

function drawGroups(gpu, frame, sunPass) {
  const { gl, attributes:a, instanced, buffers } = gpu;
  let placementOffset = 0;
  for (const [mesh, group] of frame.groups) {
    if (sunPass && mesh.airborne) {
      if (instanced && group.length > 1) placementOffset += group.length * 28;
      continue;
    }
    let entry = buffers.get(mesh);
    if (!entry) {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
      let surfaces;
      if (mesh.surfaces) {
        surfaces = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, surfaces);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.surfaces, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      }
      entry = { buffer, surfaces, lastUsed: gpu.frame };
      buffers.set(mesh, entry);
      gpu.usedBytes += mesh.vertices.byteLength + (mesh.surfaces?.byteLength || 0);
    } else gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
    entry.lastUsed = gpu.frame;
    const count = sunPass ? 1 : 3;
    for (let i = 0; i < count; i++) {
      const attr = a.aPosition + i;
      gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr, 3, gl.FLOAT, false, STRIDE * 4, i * 12);
    }
    if (!sunPass) {
      if (entry.surfaces) {
        gl.bindBuffer(gl.ARRAY_BUFFER, entry.surfaces);
        gl.enableVertexAttribArray(a.aSurface);
        gl.vertexAttribPointer(a.aSurface, 2, gl.UNSIGNED_BYTE, false, 0, 0);
      } else {
        gl.disableVertexAttribArray(a.aSurface);
        gl.vertexAttrib2f(a.aSurface, 0, 0);
      }
    }
    if (instanced && group.length > 1) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gpu.placements);
      gl.enableVertexAttribArray(a.aPlacement);
      gl.vertexAttribPointer(a.aPlacement, 4, gl.FLOAT, false, 28, placementOffset);
      gl.enableVertexAttribArray(a.aOrientation);
      gl.vertexAttribPointer(a.aOrientation, 3, gl.FLOAT, false, 28, placementOffset + 16);
      placementOffset += group.length * 28;
      instanced.vertexAttribDivisorANGLE(a.aPlacement, 1);
      instanced.vertexAttribDivisorANGLE(a.aOrientation, 1);
      instanced.drawArraysInstancedANGLE(gl.TRIANGLES, 0, mesh.triangleCount * 3, group.length);
      instanced.vertexAttribDivisorANGLE(a.aPlacement, 0);
      instanced.vertexAttribDivisorANGLE(a.aOrientation, 0);
      gl.disableVertexAttribArray(a.aPlacement);
      gl.disableVertexAttribArray(a.aOrientation);
    } else {
      for (const p of group) {
        gl.vertexAttrib4f(a.aPlacement, p.x, p.y, p.z, p.scale);
        gl.vertexAttrib3f(a.aOrientation, p.ca, p.sa, p.light);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.triangleCount * 3);
      }
    }
  }
}

const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;

function litByte(value, gain) {
  if (value > 0.84) {
    const hot = value - 0.84;
    value -= hot * hot / (hot + 0.27);
  }
  return Math.max(0, Math.min(255, Math.round(value * gain)));
}

// Mirror the vertex shader once per flat-shaded triangle, outside the
// rasterizer's pixel loop. Fog and memory attenuate every source of light.
function packedColor(verts, i, normalX, normalY, brightness, frame) {
  const nz = verts[i + 5];
  const sun = Math.max(0, -0.62 * normalX - 0.43 * normalY + 0.66 * nz + 0.09);
  const sky = Math.max(0, nz), ground = Math.min(0, nz);
  const grazing = 1 - Math.abs(normalX * frame.eyeX + normalY * frame.eyeY + nz * frame.pitch);
  const rim = grazing * grazing * (1 - Math.abs(nz)) * (0.11 + 0.14 * sun);
  const red = 0.54 + 0.09 * sky + 0.11 * ground + 0.63 * sun + rim;
  const green = 0.595 + 0.055 * sky + 0.16 * ground + 0.548 * sun + rim;
  const blue = 0.69 + 0.044 * sky + 0.24 * ground + 0.38 * sun + rim;
  // Approximate blended terrain faces by sampling their centroid.
  const gain = brightness * 255;
  const r = litByte((verts[i + 6]+verts[i + 15]+verts[i + 24]) / 3 * red, gain);
  const g = litByte((verts[i + 7]+verts[i + 16]+verts[i + 25]) / 3 * green, gain);
  const b = litByte((verts[i + 8]+verts[i + 17]+verts[i + 26]) / 3 * blue, gain);
  return littleEndian ? r | (g << 8) | (b << 16) | (255 << 24) : (r << 24) | (g << 16) | (b << 8) | 255;
}

// Barycentric depth testing is essential for troops between buildings, intersecting
// ridgelines and adjacent roofs. Sorting triangle centers fails in each of these cases.
function fillTriangle(target, p, color) {
  let ax = p[0],
    ay = p[1],
    bx = p[3],
    by = p[4],
    cx = p[6],
    cy = p[7];
  const az = p[2],
    ux = bx - ax,
    uy = by - ay,
    vx = cx - ax,
    vy = cy - ay,
    area = ux * vy - uy * vx;
  if (Math.abs(area) < 1e-8) return;
  const { width, height, pixels, depth } = target;
  const minY = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
    maxY = Math.min(height - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
  if (minY > maxY || Math.max(ax, bx, cx) < 0.5 || Math.min(ax, bx, cx) > width - 0.5) return;
  const dzB = p[5] - az,
    dzC = p[8] - az;
  const dzdx = (dzB * vy - dzC * uy) / area,
    dzdy = (dzC * ux - dzB * vx) / area;
  const origin = az + dzdx * (0.5 - ax) + dzdy * (0.5 - ay);
  // Walk the two edges that intersect this scanline. Large apron triangles
  // and thin roof beams visit only covered pixels, independent of aspect ratio.
  let swap;
  if (ay > by) {
    swap = ax;
    ax = bx;
    bx = swap;
    swap = ay;
    ay = by;
    by = swap;
  }
  if (by > cy) {
    swap = bx;
    bx = cx;
    cx = swap;
    swap = by;
    by = cy;
    cy = swap;
  }
  if (ay > by) {
    swap = ax;
    ax = bx;
    bx = swap;
    swap = ay;
    ay = by;
    by = swap;
  }
  const long = (cx - ax) / (cy - ay);
  const upper = by > ay ? (bx - ax) / (by - ay) : 0,
    lower = cy > by ? (cx - bx) / (cy - by) : 0;
  for (let y = minY; y <= maxY; y++) {
    const center = y + 0.5;
    const a = ax + (center - ay) * long;
    const b = center < by || cy === by ? ax + (center - ay) * upper : bx + (center - by) * lower;
    const left = Math.max(0, Math.ceil(Math.min(a, b) - 0.5000001)),
      right = Math.min(width - 1, Math.floor(Math.max(a, b) - 0.4999999));
    let z = origin + left * dzdx + y * dzdy;
    const last = y * width + right;
    for (let off = y * width + left; off <= last; off++, z += dzdx) {
      if (z >= depth[off]) {
        depth[off] = z;
        pixels[off] = color;
      }
    }
  }
}

function softwareTarget(ctx, width, height) {
  const image = ctx.createImageData(width, height);
  return {
    image,
    width,
    height,
    pixels: new Uint32Array(image.data.buffer, image.data.byteOffset, width * height),
    depth: new Float32Array(width * height)
  };
}

function drawSoftware(target, frame, camera) {
  const { width, height } = target;
  const sx = (width / camera.width) * camera.scale,
    sy = (height / camera.height) * camera.scale;
  target.pixels.fill(0);
  target.depth.fill(-Infinity);
  const points = new Float64Array(9);
  for (const [mesh, group] of frame.groups) {
    const vertices = mesh.vertices;
    for (const p of group) {
      const originX = width / 2 + p.originU * sx,
        originY = height / 2 + (p.originV * frame.pitch - p.z * frame.lift) * sy;
      const originDepth = p.originV * frame.lift + p.z * frame.pitch;
      const cos = p.ac * p.scale,
        sin = p.as * p.scale;
      for (let i = 0; i < vertices.length; i += 3 * STRIDE) {
        for (let j = 0; j < 3; j++) {
          const k = i + j * STRIDE,
            x = vertices[k],
            y = vertices[k + 1],
            z = vertices[k + 2] * p.scale;
          const v = x * sin + y * cos;
          points[j * 3] = originX + (x * cos - y * sin) * sx;
          points[j * 3 + 1] = originY + (v * frame.pitch - z * frame.lift) * sy;
          points[j * 3 + 2] = originDepth + v * frame.lift + z * frame.pitch;
        }
        const nx = vertices[i + 3],
          ny = vertices[i + 4];
        const color = packedColor(vertices, i, nx * p.ca - ny * p.sa, nx * p.sa + ny * p.ca, p.light, frame);
        fillTriangle(target, points, color);
      }
    }
  }
}

export function createMeshRenderer({
  document: doc = globalThis.document,
  onInvalidate,
  forceSoftware = false
} = {}) {
  const surface = doc.createElement('canvas');
  let gl = null,
    gpu = null,
    softwareCanvas = null,
    softwareCtx = null,
    target = null,
    disposed = false;
  function initialize() {
    if (forceSoftware || disposed) return;
    try {
      gl = surface.getContext('webgl', {
        alpha: true,
        depth: true,
        stencil: false,
        antialias: true,
        premultipliedAlpha: true,
        preserveDrawingBuffer: false
      });
      if (typeof gl?.TRIANGLES === 'number' && typeof gl.createShader === 'function') gpu = initGPU(gl);
    } catch {
      gpu = null;
    }
  }
  function lost(event) {
    event.preventDefault();
    gpu = null;
    onInvalidate?.();
  }
  function restored() {
    initialize();
    onInvalidate?.();
  }
  surface.addEventListener?.('webglcontextlost', lost);
  surface.addEventListener?.('webglcontextrestored', restored);
  initialize();
  return {
    get mode() {
      return gpu ? 'webgl' : 'canvas';
    },
    get supportsMotion() {
      return Boolean(gpu?.instanced);
    },
    draw(context, camera, instances, { pixelRatio = 1, time = 0, ambientOnly = false } = {}) {
      if (disposed || camera.width <= 0 || camera.height <= 0 || !instances.length) return;
      if (gpu && gl.isContextLost()) gpu = null;
      const shadows = gpu && camera.width >= 240 && camera.scale > (camera.width < 650 ? .4 : .65);
      const reuse = ambientOnly && gpu && gpu.camera === camera && gpu.instances === instances;
      const frame = reuse ? gpu.prepared : prepareFrame(camera, instances, Boolean(shadows));
      if (!frame.groups.size) return;
      const sizeLimit = gpu ? gpu.maxSize : 4096;
      const pixelBudget = gpu ? 10_000_000 : 3_000_000;
      const ratio = Math.min(
        pixelRatio,
        sizeLimit / camera.width,
        sizeLimit / camera.height,
        Math.sqrt(pixelBudget / (camera.width * camera.height))
      );
      const width = Math.max(1, Math.round(camera.width * ratio)),
        height = Math.max(1, Math.round(camera.height * ratio));
      let source = surface;
      if (gpu) {
        if (surface.width !== width) surface.width = width;
        if (surface.height !== height) surface.height = height;
        drawGPU(gpu, surface, frame, camera, Number.isFinite(time) ? time : 0, reuse);
        gpu.prepared = frame;
        gpu.instances = instances;
        gpu.camera = camera;
      } else {
        if (!softwareCanvas) {
          softwareCanvas = doc.createElement('canvas');
          softwareCtx = softwareCanvas.getContext('2d');
        }
        if (!target || target.width !== width || target.height !== height) {
          softwareCanvas.width = width;
          softwareCanvas.height = height;
          target = softwareTarget(softwareCtx, width, height);
        }
        drawSoftware(target, frame, camera);
        softwareCtx.putImageData(target.image, 0, 0);
        source = softwareCanvas;
      }
      context.save();
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      context.drawImage(source, 0, 0, camera.width, camera.height);
      context.restore();
    },
    destroy() {
      disposed = true;
      surface.removeEventListener?.('webglcontextlost', lost);
      surface.removeEventListener?.('webglcontextrestored', restored);
      discardGPU(gpu);
      gl?.getExtension?.('WEBGL_lose_context')?.loseContext();
      gpu = null;
      gl = null;
      target = null;
      surface.width = 1;
      surface.height = 1;
      if (softwareCanvas) {
        softwareCanvas.width = 1;
        softwareCanvas.height = 1;
      }
      softwareCtx = null;
      softwareCanvas = null;
    }
  };
}
