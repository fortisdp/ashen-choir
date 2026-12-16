'use strict';
// Composite in linear light. The depth buffer includes the animated mesh and its costume.
function reliefPass(renderer) {
  if (!renderer.capabilities.isWebGL2) return (world, camera) => renderer.render(world, camera);
  const target = new THREE.WebGLRenderTarget(2, 2, {
    stencilBuffer: true,
    depthBuffer: true,
    depthTexture: new THREE.DepthTexture(
      2,
      2,
      THREE.UnsignedInt248Type,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      THREE.DepthStencilFormat,
    ),
  });
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const uniforms = {
    colour: { value: target.texture },
    depthMap: { value: target.depthTexture },
    pixel: { value: new THREE.Vector2() },
    inverseCamera: { value: new THREE.Matrix4() },
    film: { value: 0 },
  };
  const scene = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 st;
    void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
    varying vec2 st;
    uniform sampler2D colour,depthMap;
    uniform vec2 pixel;
    uniform mat4 inverseCamera;
    uniform float film;
    vec3 pointAt(vec2 uv){
      float d=texture2D(depthMap,uv).r;
      vec4 p=inverseCamera*vec4(uv*2.-1.,d*2.-1.,1.);
      return p.xyz/p.w;
    }
    vec3 nearestSide(vec3 p,vec2 offset){
      vec3 a=pointAt(st+offset)-p,b=p-pointAt(st-offset);
      return abs(a.z)<abs(b.z)?a:b;
    }
    float grain(vec2 pos){return fract(52.982*fract(dot(pos,vec2(.06711,.00584))));}
    float luma(vec3 c){return dot(c,vec3(.267,.638,.095));}
    void main(){
      vec3 p=pointAt(st),c=texture2D(colour,st).rgb;
      vec3 N=normalize(cross(nearestSide(p,vec2(pixel.x,0.)),nearestSide(p,vec2(0.,pixel.y))));
      float seed=grain(gl_FragCoord.xy),occlusion=0.;
      vec2 d=vec2(cos(seed*6.283),sin(seed*6.283));
      vec3 halo=vec3(0.);
      float r=mix(.018,.034,film);
      for(int i=0;i<12;i++){
        float k=(float(i)+.8)/12.;
        vec2 off=d*(k*k*r+pixel.y*1.25)*vec2(pixel.x/pixel.y,1.);
        vec3 delta=pointAt(st+off)-p;
        float len=max(.0001,length(delta));
        occlusion+=max(0.,dot(N,delta)/len-.105)*(1.-smoothstep(.13,.81,len));
        vec3 light=texture2D(colour,st+off).rgb;
        halo+=light*smoothstep(.44,.94,luma(light))*(1.-k*.5);
        d=mat2(-.73737,.67549,-.67549,-.73737)*d;
      }
      vec3 crossColour=texture2D(colour,st+vec2(pixel.x,0.)).rgb+
         texture2D(colour,st-vec2(pixel.x,0.)).rgb+
         texture2D(colour,st-vec2(0.,pixel.y)).rgb+
         texture2D(colour,st+vec2(0.,pixel.y)).rgb;
      c+=clamp(.205*(c-.25*crossColour),-c*.21,c*.34);
      c*=max(.39,1.-occlusion*.223*(1.-smoothstep(41.,53.,-p.z)));
      c+=halo*.015;
      float lum=luma(c);
      c=mix(vec3(lum),c,.838);
      c*=mix(vec3(.86,.933,1.04),vec3(1.04,.976,.906),smoothstep(.039,.273,lum));
      c=pow(max(vec3(0.),c),vec3(1.089))*1.10;
      c*=1.-.35*smoothstep(.19,.77,length(st-.5));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(seed-.5)*.021;
    }`,
  });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  const res = new THREE.Vector2();
  return (world, camera) => {
    renderer.getDrawingBufferSize(res);
    if (res.x !== target.width || res.y !== target.height) target.setSize(res.x, res.y);
    uniforms.pixel.value.set(1 / res.x, 1 / res.y);
    uniforms.inverseCamera.value.copy(camera.projectionMatrixInverse);
    uniforms.film.value = camera.isPerspectiveCamera ? 1 : 0;
    renderer.setRenderTarget(target);
    renderer.render(world, camera);
    renderer.setRenderTarget(null);
    renderer.render(scene, cam);
  };
}

// Moving band of incandescent metal. The leading edge arrives at impact, the tip sheds sparks.
function slashTrail(view, p, data, color, reach) {
  const group3 = group(view.world, p.x, 1.018, p.z);
  const spin = data.combo === 1 ? -1 : 1,
    full = data.combo === 2;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1, 80, 8),
    new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        t: { value: 0 },
        radius: { value: reach + 0.135 },
        direction: { value: spin },
        spread: { value: full ? TAU : 3.37 },
        tint: { value: new THREE.Color(color) },
      },
      vertexShader: `
      uniform float t,radius,direction,spread;
      varying vec2 v;
      void main(){
        v=uv;
        float phase=1.-pow(1.-t,3.);
        float theta=direction*(uv.x-.78+.58*phase)*spread;
        float factor=sin(3.14159*uv.x);
        float r=radius*(.68+.34*sqrt(phase))-(1.-uv.y)*.50*factor;
        vec3 p=vec3(sin(theta)*r,.33*sin(theta+phase*3.)+.06*cos(theta*4.),cos(theta)*r);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `uniform float t;uniform vec3 tint;varying vec2 v;
      void main(){
        float s=sin(v.x*3.14159);
        float core=exp(-abs(v.y-.88)*41.);
        float f=pow(v.y,2.)*(.54+.37*cos(v.y*30.+v.x*15.-t*11.));
        gl_FragColor=vec4(mix(tint,vec3(1.,.962,.78),core),s*(core+f*.91)*(1.-t*t));
        #include <colorspace_fragment>
      }`,
    }),
  );
  mesh.frustumCulled = false;
  group3.rotation.y = data.angle;
  group3.add(mesh);
  view.effect(group3, full ? 0.41 : 0.305, (g, t) => (mesh.material.uniforms.t.value = t));
}

// Radial light with two moving fronts, broken spokes, and a different footprint for hollow rings.
function spellFront(view, o, color, r, duration, inner) {
  const mesh = new THREE.Mesh(
    geom('spell-plane', () => new THREE.PlaneGeometry(2.14, 2.14)),
    new THREE.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        t: { value: 0 },
        tint: { value: new THREE.Color(color) },
        hollow: { value: inner / Math.max(0.01, r) },
        details: { value: r > 1.82 ? 1 : 0 },
      },
      vertexShader: `varying vec2 p;
      void main(){
        p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `varying vec2 p;
      uniform vec3 tint;
      uniform float t,hollow,details;
      void main(){
        float x=length(p);
        if(x>1.063||x<hollow-.02)discard;
        float angle=atan(p.y,p.x);
        float u=1.-pow(1.-t,3.);
        float radius=mix(hollow,1.,u);
        float d=radius-x;
        float runes=abs(sin(18.*angle+t*1.78));
        float border=exp(-abs(d)*124.)+.55*exp(-abs(d-.046)*96.);
        float thread=exp(-abs(.15+abs(cos(8.*angle-t))*.158-d)*157.);
        float pulse=sin(37.*angle+t*7.)*.54+sin(21.*angle)*.39+sin(13.*angle-t*8.)*.26;
        float energy=exp(-abs(d)*10.)*(.45+.27*pulse);
        float spokes=exp(-abs(d-.1)*11.)*pow(runes,21.);
        float radiance=(border+energy+(thread*.63+spokes)*details*smoothstep(.2,.61,radius));
        float opacity=(1.-smoothstep(.52,1.,t))*smoothstep(0.,.045,t);
        gl_FragColor=vec4(mix(tint,vec3(1.),min(.78,border*.53)),min(1.,radiance)*opacity);
        #include <colorspace_fragment>
      }`,
    }),
  );
  mesh.position.set(o.x, 0.112, o.z);
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(r, r, 1);
  view.world.add(mesh);
  view.effect(mesh, duration, (g, t) => (g.material.uniforms.t.value = t));
}
// Light rising from the ground. A single draw call animates every shaft in the circle.
function shafts(view, o, r, c, count, height) {
  const geometry = new THREE.BufferGeometry(),
    pos = [],
    uv = [],
    index = [];
  for (let i = 0; i < count; i++) {
    const a = ((i + Math.random() * 0.29) * Math.PI * 2) / count;
    const d = r * (0.77 + 0.22 * Math.random());
    const w = (0.063 + Math.random() * 0.201) * Math.min(1, r / 3);
    const h = height * (0.33 + 0.667 * Math.random());
    for (let top = 0; top < 2; top++)
      for (let sign of [-1, 1]) {
        pos.push(
          Math.cos(a) * (d + top * 0.21) + sign * w,
          top * h,
          Math.sin(a) * (d + top * 0.21) - sign * w,
        );
        uv.push(sign, top);
      }
    const j = i * 4;
    index.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
  }
  geometry.setIndex(index);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { tint: { value: new THREE.Color(c) }, time: { value: 0 } },
    vertexShader: `varying vec2 st;uniform float time;
      void main(){st=uv;vec3 p=position;p.y*=smoothstep(.08,.6,time);p.xz*=.57+.43*(1.-pow(1.-time,4.));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 st;uniform vec3 tint;uniform float time;
      void main(){
        float stripe=exp(-abs(st.x)*4.)+.57*exp(-abs(st.x)*28.);
        float energy=stripe*pow(1.-st.y,1.71)*sin(time*3.14159);
        gl_FragColor=vec4(mix(tint,vec3(1.),energy*.58),energy);
        #include <colorspace_fragment>
      }`,
  });
  const g = new THREE.Mesh(geometry, mat);
  g.position.set(o.x, 0.11, o.z);
  view.world.add(g);
  view.effect(g, 0.69, (g, t) => (mat.uniforms.time.value = t));
}
