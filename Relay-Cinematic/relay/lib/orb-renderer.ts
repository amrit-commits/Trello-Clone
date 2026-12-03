// Shared parametric mesh for spheres, the gold torus and the orbital wires.
function geometry(radius: number, tube = 0) {
  const vertices: number[] = [];
  const indexes: number[] = [];
  const rows = tube ? 20 : 42,
    cols = 96;
  for (let i = 0; i <= rows; i++) {
    const v = ((Math.PI * i) / rows) * (tube ? 2 : 1);
    for (let j = 0; j <= cols; j++) {
      const u = (2 * Math.PI * j) / cols;
      const a = Math.cos(u),
        b = Math.sin(u);
      const radial = tube ? Math.cos(v) : Math.sin(v);
      const normal = [a * radial, b * radial, tube ? Math.sin(v) : Math.cos(v)];
      vertices.push(
        ...normal.map((n, k) =>
          tube ? n * tube + [a, b, 0][k] * radius : n * radius,
        ),
        ...normal,
      );
      const p = i * (cols + 1) + j;
      if (i < rows && j < cols)
        indexes.push(p, p + 1, p + cols + 1, p + 1, p + cols + 2, p + cols + 1);
    }
  }
  return {
    vertices: new Float32Array(vertices),
    indexes: new Uint16Array(indexes),
  };
}
const vertex = `
attribute vec3 pos, normal;
uniform vec3 center, angles;
uniform vec2 look;
uniform float aspect;
varying vec3 N;
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 spin(vec3 p){p.yz=rot(angles.x)*p.yz;p.xz=rot(angles.y)*p.xz;p.xy=rot(angles.z)*p.xy;return p;}
vec3 camera(vec3 p){p.xz=rot(look.x)*p.xz;p.yz=rot(look.y)*p.yz;return p;}
void main(){vec3 p=camera(spin(pos)+center);N=camera(spin(normal));gl_Position=vec4(p.x/aspect,p.y,-p.z*.2,1.);}
`;
const fragment = `
precision mediump float;
uniform vec3 tint;
varying vec3 N;
void main(){
  vec3 n=normalize(N), viewDir=vec3(0.,0.,1.);
  vec3 r=reflect(-viewDir,n);
  float diffuse=max(0.,dot(n,normalize(vec3(-.48,.82,.5))));
  float rim=pow(1.-abs(n.z),2.5);
  float strip=exp(-pow((r.y-.54+r.x*.16)*10.,2.))*smoothstep(-.95,-.55,r.x)*(1.-smoothstep(.22,.82,r.x));
  float kick=pow(max(0.,dot(r,normalize(vec3(.84,-.27,.40)))),12.);
  float gloss=pow(max(0.,dot(r,normalize(vec3(-.45,.65,.55)))),26.);
  vec3 color=tint*(.13+1.12*diffuse+.42*rim+.42*kick)+vec3(.58,.72,1.)*(strip*.68+gloss*.6)+vec3(.45,.68,1.)*rim*.4;
  gl_FragColor=vec4(color,1.);
}
`;
export function mountScene(host: HTMLElement) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!gl) return;
  const program = gl.createProgram()!;
  function attach(type: number, source: string) {
    const shader = gl!.createShader(type)!;
    gl!.shaderSource(shader, source);
    gl!.compileShader(shader);
    gl!.attachShader(program, shader);
    gl!.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, vertex);
  attach(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const buffers: WebGLBuffer[] = [];
  const objects = [
    {
      r: 0.47,
      t: 0,
      at: [-0.17, 0.1, 0.02],
      angle: [0, 0, 0],
      color: [0.035, 0.23, 0.96],
    },
    {
      r: 0.37,
      t: 0.095,
      at: [0.49, -0.26, 0.24],
      angle: [0.85, -0.24, -0.59],
      color: [1, 0.56, 0.045],
    },
    {
      r: 0.16,
      t: 0,
      at: [-0.68, -0.34, 0.34],
      angle: [0, 0, 0],
      color: [1, 0.12, 0.065],
    },
    {
      r: 0.86,
      t: 0.0045,
      at: [-0.07, -0.02, 0],
      angle: [1.1, 0.17, 0.5],
      color: [0.69, 0.78, 0.97],
    },
    {
      r: 0.95,
      t: 0.0033,
      at: [-0.08, 0.02, -0.02],
      angle: [0.99, 0.28, -0.68],
      color: [0.43, 0.55, 0.85],
    },
  ].map((o) => {
    const mesh = geometry(o.r, o.t),
      v = gl.createBuffer()!,
      e = gl.createBuffer()!;
    buffers.push(v, e);
    gl.bindBuffer(gl.ARRAY_BUFFER, v);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indexes, gl.STATIC_DRAW);
    return { ...o, v, e, count: mesh.indexes.length };
  });
  const location = (s: string) => gl.getUniformLocation(program, s);
  const [center, angles, look, aspect, tint] = [
    "center",
    "angles",
    "look",
    "aspect",
    "tint",
  ].map(location);
  const pos = gl.getAttribLocation(program, "pos"),
    normal = gl.getAttribLocation(program, "normal");
  gl.enableVertexAttribArray(pos);
  gl.enableVertexAttribArray(normal);
  host.append(canvas);
  let frame = 0,
    visible = false,
    lost = false,
    w = 1,
    h = 1,
    x = 0,
    y = 0,
    easedX = 0,
    easedY = 0;
  const area = host.parentElement!;
  function pointer(e: PointerEvent) {
    const rect = area.getBoundingClientRect();
    x = (((e.clientX - rect.left) / rect.width) * 2 - 1) * 0.139;
    y = (((e.clientY - rect.top) / rect.height) * 2 - 1) * 0.139;
  }
  function reset() {
    x = 0;
    y = 0;
  }
  function draw(stamp: number) {
    const time = stamp * 0.001;
    easedX += (x - easedX) * 0.08;
    easedY += (y - easedY) * 0.08;
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    gl!.uniform1f(aspect, w / h);
    gl!.uniform2f(look, easedX, easedY);
    for (const [i, o] of objects.entries()) {
      gl!.bindBuffer(gl!.ARRAY_BUFFER, o.v);
      gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, o.e);
      gl!.vertexAttribPointer(pos, 3, gl!.FLOAT, false, 24, 0);
      gl!.vertexAttribPointer(normal, 3, gl!.FLOAT, false, 24, 12);
      gl!.uniform3f(
        center,
        o.at[0],
        o.at[1] + 0.033 * Math.sin(time * 0.63 + i),
        o.at[2],
      );
      gl!.uniform3f(
        angles,
        o.angle[0],
        o.angle[1] + 0.12 * Math.sin(time * 0.33),
        o.angle[2],
      );
      gl!.uniform3fv(tint, o.color);
      gl!.drawElements(gl!.TRIANGLES, o.count, gl!.UNSIGNED_SHORT, 0);
    }
    host.classList.add("gpu-ready");
    frame = requestAnimationFrame(draw);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && !lost)
      frame = requestAnimationFrame(draw);
  }
  function contextLost() {
    lost = true;
    host.classList.remove("gpu-ready");
    schedule();
  }
  const resize = new ResizeObserver(() => {
    w = Math.max(1, host.clientWidth);
    h = Math.max(1, host.clientHeight);
    const d = Math.min(devicePixelRatio, 2);
    canvas.width = w * d;
    canvas.height = h * d;
  });
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  resize.observe(host);
  observer.observe(host);
  area.addEventListener("pointermove", pointer);
  area.addEventListener("pointerleave", reset);
  document.addEventListener("visibilitychange", schedule);
  canvas.addEventListener("webglcontextlost", contextLost);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    resize.disconnect();
    document.removeEventListener("visibilitychange", schedule);
    area.removeEventListener("pointermove", pointer);
    area.removeEventListener("pointerleave", reset);
    canvas.removeEventListener("webglcontextlost", contextLost);
    buffers.forEach((b) => gl.deleteBuffer(b));
    gl.deleteProgram(program);
    canvas.remove();
    host.classList.remove("gpu-ready");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
}
