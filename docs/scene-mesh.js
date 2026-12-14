// One format for terrain, architecture and miniatures. X/Y are atlas ground units;
// Z is elevation. No textures or camera-facing model planes are involved.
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
    triangle(a, b, c, color) {
      const normal = faceNormal(a, b, c);
      if (!normal) return builder;
      const col = rgb(color);
      for (const p of [a, b, c])
        data.push(p[0], p[1], p[2], normal[0], normal[1], normal[2], col[0], col[1], col[2]);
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
        triangleCount: vertices.length / (3 * STRIDE),
        bounds: Object.freeze(bounds)
      });
    }
  };
  return builder;
}

export {cameraProject as projectMeshPoint} from './map-camera.js';

function prepareFrame(camera, instances) {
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
    if (Math.abs(u) - eu > halfW || Math.abs(v * pitch - mz * lift) - ev * pitch - ez * lift > halfH)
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
  return { groups, cos, sin, pitch, lift, eyeX: sin * lift, eyeY: cos * lift, minDepth, maxDepth };
}

// Use the same world-space sun on the GPU and in the software rasterizer.
const VERTEX_SOURCE = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec3 aColor;
attribute vec4 aPlacement;
attribute vec3 aOrientation;
uniform vec2 uCenter;
uniform vec2 uScale;
uniform vec4 uView;
uniform vec2 uDepth;
varying vec3 vColor;
void main(){
  vec2 rot=aOrientation.xy;
  mat2 model=mat2(rot.x,rot.y,-rot.y,rot.x);
  vec2 world=model*aPosition.xy*aPlacement.w+aPlacement.xy-uCenter;
  float z=aPosition.z*aPlacement.w+aPlacement.z;
  vec2 ground=mat2(uView.x,uView.y,-uView.y,uView.x)*world;
  float height=ground.y*uView.z-z*uView.w;
  float depth=ground.y*uView.w+z*uView.z;
  gl_Position=vec4(vec2(ground.x,height)*uScale,(uDepth.x-depth)*uDepth.y,1.);
  vec3 n=vec3(model*aNormal.xy,aNormal.z);
  // A broad Pacific sky fills the shadow side. Keep a little reflected
  // sunlight past the terminator to round out domes, sails and figures.
  float sun=max(0.,dot(n,vec3(-0.62,-0.43,0.66))+0.09);
  vec3 sky=vec3(0.54,0.595,0.69)+max(n.z,0.)*vec3(0.09,0.055,0.044)
    +min(n.z,0.)*vec3(0.11,0.16,0.24);
  // A grazing reflection picks out the silhouette. Horizontal sea and
  // ground planes keep their colour when the player tilts the camera.
  vec3 eye=vec3(uView.yx*uView.w,uView.z);
  float grazing=1.-abs(dot(n,eye));
  float rim=grazing*grazing*(1.-abs(n.z))*(0.11+0.14*sun);
  // Ease the top end so adjacent slabs of ivory and canvas stay distinct.
  vec3 lit=aColor*(sky+vec3(0.63,0.548,0.38)*sun+rim);
  vec3 hot=max(lit-0.84,0.);
  vColor=(lit-hot*hot/(hot+0.27))*aOrientation.z;
}`;
const FRAGMENT_SOURCE = `
precision mediump float;
varying vec3 vColor;
void main(){gl_FragColor=vec4(vColor,1.);}
`;

function compile(gl, kind, source) {
  const shader = gl.createShader(kind);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  const error = gl.getShaderInfoLog(shader);
  gl.deleteShader(shader);
  throw new Error(error || '3D shader compilation failed');
}

function initGPU(gl) {
  const program = gl.createProgram();
  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX_SOURCE),
    fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SOURCE);
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const error = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(error || '3D shader linking failed');
  }
  const attributes = Object.fromEntries(
    ['aPosition', 'aNormal', 'aColor', 'aPlacement', 'aOrientation'].map((n) => [
      n,
      gl.getAttribLocation(program, n)
    ])
  );
  const uniforms = Object.fromEntries(
    ['uCenter', 'uScale', 'uView', 'uDepth'].map((n) => [n, gl.getUniformLocation(program, n)])
  );
  const instanced = gl.getExtension('ANGLE_instanced_arrays');
  const placements = gl.createBuffer(),
    buffers = new Map();
  const settings = {
    gl,
    program,
    attributes,
    uniforms,
    instanced,
    placements,
    buffers,
    usedBytes: 0,
    frame: 0,
    placementData: new Float32Array(0),
    maxSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)
  };
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.clearColor(0, 0, 0, 0);
  gl.clearDepth(1);
  return settings;
}

function discardGPU(gpu) {
  if (!gpu) return;
  const { gl } = gpu;
  for (const { buffer } of gpu.buffers.values()) gl.deleteBuffer(buffer);
  gl.deleteBuffer(gpu.placements);
  gl.deleteProgram(gpu.program);
  gpu.buffers.clear();
}

function drawGPU(gpu, surface, frame, camera) {
  const { gl, program, attributes: a, uniforms: u, instanced, buffers } = gpu;
  gpu.frame++;
  gl.viewport(0, 0, surface.width, surface.height);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(program);
  gl.uniform2f(u.uCenter, camera.cx, camera.cy);
  gl.uniform2f(u.uScale, (2 * camera.scale) / camera.width, (-2 * camera.scale) / camera.height);
  gl.uniform4f(u.uView, frame.cos, frame.sin, frame.pitch, frame.lift);
  gl.uniform2f(u.uDepth, (frame.maxDepth + frame.minDepth) / 2, 2 / (frame.maxDepth - frame.minDepth + 2));
  // All repeated models share one placement buffer and one upload for the frame.
  // Moving the camera does not cause separate uploads for every grass or wall mesh.
  let placementOffset = 0;
  if (instanced) {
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
  for (const [mesh, group] of frame.groups) {
    let entry = buffers.get(mesh);
    if (!entry) {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
      entry = { buffer, lastUsed: gpu.frame };
      buffers.set(mesh, entry);
      gpu.usedBytes += mesh.vertices.byteLength;
    } else gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
    entry.lastUsed = gpu.frame;
    for (const [i, attr] of [a.aPosition, a.aNormal, a.aColor].entries()) {
      gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr, 3, gl.FLOAT, false, STRIDE * 4, i * 12);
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
  // An atlas can survive many campaigns. Never retain a history of rebuilt maps,
  // town silhouettes, models that left sight or transient animation geometries.
  for (const [mesh, entry] of buffers) {
    if (
      entry.lastUsed < gpu.frame &&
      (entry.lastUsed < gpu.frame - 3 || gpu.usedBytes > 48 * 1024 * 1024 || buffers.size > 320)
    ) {
      gl.deleteBuffer(entry.buffer);
      buffers.delete(mesh);
      gpu.usedBytes -= mesh.vertices.byteLength;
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
  const gain = brightness * 255;
  const r = litByte(verts[i + 6] * red, gain);
  const g = litByte(verts[i + 7] * green, gain);
  const b = litByte(verts[i + 8] * blue, gain);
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
    draw(context, camera, instances, { pixelRatio = 1 } = {}) {
      if (disposed || camera.width <= 0 || camera.height <= 0 || !instances.length) return;
      const frame = prepareFrame(camera, instances);
      if (!frame.groups.size) return;
      if (gpu && gl.isContextLost()) gpu = null;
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
        drawGPU(gpu, surface, frame, camera);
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
