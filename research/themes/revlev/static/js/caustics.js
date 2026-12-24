/* Caustics background, ported from revlev.org (js/background.js).
   Usage: <canvas data-caustics data-strength="1" data-scale="1" data-vignette="1"
                  data-res="0.5" data-fps="30"></canvas>
   data-res: internal resolution per CSS pixel (the soft light is upscaled by the
   browser); data-fps: frame-rate cap. Low-memory devices and Save-Data get one
   still frame.
   Colours come from CSS custom properties on the canvas:
     --cx-base, --cx-tint, --cx-accent  (as "r g b", 0-255)
   Static single frame under prefers-reduced-motion; paused when off screen. */
{
  const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FRAG = `
precision highp float;
uniform float t;uniform vec2 res;uniform vec2 mouse;uniform float fade;
uniform vec3 cBase;uniform vec3 cTint;uniform vec3 cAccent;
uniform float strength;uniform float scale;uniform float vignette;
vec2 hash(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return -1.+2.*fract(sin(p)*43758.5453123);}
float vEdge(vec2 uv,float tt,vec2 m,float r){
  vec2 i=floor(uv),f=fract(uv);float d1=8.,d2=8.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 n=vec2(float(x),float(y));vec2 pt=hash(i+n);pt=.5+.5*sin(tt*.4+6.2831*pt);
    vec2 cw=i+n+pt;vec2 df=m-cw;float dd=length(df);
    float pull=.75*exp(-(dd*dd)/(2.*r*r));cw+=df*pull;
    float d=length(cw-uv);
    if(d<d1){d2=d1;d1=d;}else if(d<d2){d2=d;}
  }
  return d2-d1;
}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float layer(vec2 p,vec2 mw,float sc,vec2 drift,float ang,float sp,float w){
  vec2 q=(p*sc+drift)*rot(ang);vec2 m=(mw*sc+drift)*rot(ang);
  return smoothstep(w,0.,vEdge(q,t*sp,m,.122*sc));
}
void main(){
  vec2 uv=gl_FragCoord.xy/res;float asp=res.x/res.y;
  vec2 p=(uv-.5)*vec2(asp,1.);vec2 mw=(mouse-.5)*vec2(asp,1.);
  float c=0.;
  c+=layer(p,mw,2.8*scale,vec2(t*.015,t*.01),.42,.5,.06)*.45;
  c+=layer(p,mw,4.2*scale,vec2(-t*.02,t*.018),1.15,.65,.05)*.35;
  c+=layer(p,mw,6.5*scale,vec2(t*.012,-t*.022),2.1,.8,.045)*.25;
  float vig=smoothstep(0.,.7,1.-length((uv-.5)*1.6));
  c*=mix(1.,vig,vignette);
  float k=c*.65*strength;
  vec3 col=mix(cBase,cTint,clamp(k*1.3,0.,1.));
  col=mix(col,cAccent,clamp(pow(k,1.8)*.85,0.,1.));
  col=mix(cBase,col,fade);
  gl_FragColor=vec4(col,1.);
}`;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  function rgb(el, name, fb) {
    const v = getComputedStyle(el).getPropertyValue(name).trim();
    const n = (v || fb).split(/[\s,]+/).map(Number);
    return n.length === 3 && n.every(x => !isNaN(x)) ? n.map(x => x / 255) : fb.split(' ').map(x => x / 255);
  }

  function start(cv) {
    const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false });
    if (!gl) { cv.classList.add('cx-off'); return; }
    const sh = (src, type) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const vs = sh(VERT, gl.VERTEX_SHADER), fs = sh(FRAG, gl.FRAGMENT_SHADER);
    if (!vs || !fs) { cv.classList.add('cx-off'); return; }
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const la = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(pr, n);
    const u = { t: U('t'), res: U('res'), mouse: U('mouse'), fade: U('fade'), b: U('cBase'), ti: U('cTint'), a: U('cAccent'), s: U('strength'), sc: U('scale'), v: U('vignette') };
    const ds = cv.dataset;
    gl.uniform1f(u.s, +(ds.strength || 1)); gl.uniform1f(u.sc, +(ds.scale || 1)); gl.uniform1f(u.v, +(ds.vignette ?? 1));

    let colors;
    const readColors = () => {
      colors = [rgb(cv, '--cx-base', '255 255 255'), rgb(cv, '--cx-tint', '219 232 255'), rgb(cv, '--cx-accent', '71 133 255')];
      gl.uniform3fv(u.b, colors[0]); gl.uniform3fv(u.ti, colors[1]); gl.uniform3fv(u.a, colors[2]);
    };
    readColors();

    const m = { x: .5, y: .5 }, ms = { x: .5, y: .5 };
    const res = +(ds.res || 1), maxW = 1280;
    const frameGap = 1000 / +(ds.fps || 60) - 2;
    const conn = navigator.connection;
    const lowEnd = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (conn && conn.saveData);
    const size = () => {
      const r = cv.getBoundingClientRect();
      let d = Math.min(devicePixelRatio || 1, 1.5) * res;
      if (r.width * d > maxW) d = maxW / r.width;
      cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d));
      gl.viewport(0, 0, cv.width, cv.height);
    };
    const ro = new ResizeObserver(() => { size(); if (!running) frame(8); }); ro.observe(cv); size();

    const point = (x, y) => { const r = cv.getBoundingClientRect(); m.x = (x - r.left) / r.width; m.y = 1 - (y - r.top) / r.height; };
    addEventListener('pointermove', e => point(e.clientX, e.clientY), { passive: true });

    let t0 = 0, raf = 0, running = false, visible = true, last = 0;
    function frame(t, f) {
      ms.x += (m.x - ms.x) * .08; ms.y += (m.y - ms.y) * .08;
      gl.uniform1f(u.t, t); gl.uniform2f(u.res, cv.width, cv.height);
      gl.uniform2f(u.mouse, ms.x, ms.y); gl.uniform1f(u.fade, f ?? 1);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    function loop(ts) {
      raf = requestAnimationFrame(loop);
      if (ts - last < frameGap) return;
      last = ts;
      if (!t0) t0 = ts;
      const e = (ts - t0) / 1000, f = Math.min(1, e / 1.6);
      frame(e + 8, 1 - (1 - f) ** 3);
    }
    function sync() {
      const want = visible && !reduce.matches && !document.hidden && !lowEnd;
      if (want && !running) { running = true; raf = requestAnimationFrame(loop); }
      else if (!want && running) { running = false; cancelAnimationFrame(raf); }
      if (!running) frame(8);
    }
    new IntersectionObserver(es => { visible = es[0].isIntersecting; sync(); }).observe(cv);
    reduce.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    const recolor = () => requestAnimationFrame(() => { readColors(); if (!running) frame(8); });
    new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);
    sync();
    cv.classList.add('cx-on');
  }

  document.querySelectorAll('canvas[data-caustics]').forEach(start);
}
