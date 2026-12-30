import * as T from 'three';
import {film} from './post.mjs';
import {build, scooter, rickshaw, boat, palmGeo, houseGeo, houseGeo2, bird, plane, Mesh3} from './models.mjs';

const {GEO, LEGS, STOPS} = window.DIU;
export const X = lon => (lon-70.937)*1041.3, Z = lat => -(lat-20.712)*1105.7;   // 1 unit = 100 m
const v2 = ([la,lo]) => new T.Vector2(X(lo), -Z(la));
const G = .3;                                                                     // ground height
const lerp = (a,b,t) => a+(b-a)*t, clamp = (x,a=0,b=1) => Math.min(b,Math.max(a,x));
const ease = t => t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
let seed = 7; const rnd = () => (seed = (seed*16807)%2147483647)/2147483647;

// ---- light through the day: hour, sky top, horizon, sun, sun power, fill power, deep sea, shallow sea, night ----
const DAY = [
  [0,'#040a20','#10204c','#8fa9ff',.55,.5,'#06163a','#123a68',1],
  [5.2,'#070f30','#1d2f68','#8fa9ff',.5,.55,'#071a42','#15436f',1],
  [6.4,'#1c2d6e','#e0728a','#ffb39a',.8,.85,'#123066','#3b6c98',.6],
  [7.35,'#4a78c4','#ffb36b','#ffc98a',2.1,1.05,'#1c568f','#5fb0b8',.08],
  [8,'#3f8ad6','#fbe6c8','#ffe2b4',2.5,1.2,'#1461a0','#4dbcc0',0],
  [9,'#2f7fd6','#bfe4f5','#fff0d2',2.9,1.35,'#0c65a8','#38c0c4',0],
  [12.5,'#1668cc','#a9def7','#fffaf0',3.3,1.5,'#0763b0','#2cc9cb',0],
  [15.9,'#1f74d2','#c4e6f2','#ffeac0',3.1,1.35,'#0a62a8','#30c0c0',0],
  [16.9,'#3f70c0','#ffd9a0','#ffcf8a',2.8,1.15,'#14579a','#5fb5b0',0],
  [17.6,'#4a4f9e','#ff8f4a','#ffa257',2.5,.95,'#1f3f7d','#d98c70',.1],
  [18.35,'#33287a','#ff5a4d','#ff7448',1.7,.8,'#241f5e','#b95f73',.35],
  [19,'#131a52','#8f3f7c','#b98cff',.7,.6,'#101545','#3b3f7e',.85],
  [20,'#070d2e','#1b2a66','#8fa9ff',.55,.5,'#071540','#143a68',1],
  [24,'#050b24','#142457','#8fa9ff',.55,.5,'#06163a','#123a68',1],
].map(r => ({h:r[0], c:[1,2,3,6,7].map(i => new T.Color(r[i])), n:[r[4],r[5],r[8]]}));

const VIEW = { // compass bearing camera looks along, distance, tilt
    start:[330,6.2,17], 'khukri-museum':[325,6.2,13], stpaul:[25,5.4,12], fort:[70,9.5,17], lunch:[340,5,16], naida:[185,5.6,13], gangeshwar:[205,5.8,12], nagoa:[215,8,12],
    sunset:[243,7.5,7.5], jallandhar:[232,6,9], heritage:[250,6.2,13], dinner:[20,5.2,14], park:[330,6.2,20], d2start:[300,6.4,20], vanakbara:[290,7.6,11], gomtimata:[116,7,7.5], breakfast:[70,5.6,18], checkout:[330,6.4,18], ghoghla:[120,8,12], return:[100,15,24], fudam:[20,7.5,13]};
export function createScene(canvas, {onFrame}){
  const R = new T.WebGLRenderer({canvas, antialias:false, powerPreference:'high-performance'});
  let dpr = Math.min(devicePixelRatio||1, 1.75); R.setPixelRatio(dpr);
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
  const post = film(R); let filmOn = true;
  const S = new T.Scene(); S.fog = new T.Fog('#fff', 34, 150);
  const cam = new T.PerspectiveCamera(44, 1, .1, 900);
  const sun = new T.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera, {left:-13,right:13,top:13,bottom:-13,near:1,far:90}); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03;
  const fill = new T.HemisphereLight('#fff','#c9a26b',1.2); S.add(sun, sun.target, fill);

  const U = {uT:{value:0}, uTop:{value:new T.Color()}, uHor:{value:new T.Color()}, uSun:{value:new T.Color()}, uDeep:{value:new T.Color()}, uShal:{value:new T.Color()}, uDir:{value:new T.Vector3(0,1,0)}, uNight:{value:0}};

  Object.assign(U,{uRef:{value:null}, uRM:{value:new T.Matrix4()}, uRefOn:{value:1}});
  const MIRROR=`varying vec3 w; uniform float uT,uNight,uRefOn; uniform vec3 uTop,uHor,uSun,uDir,uDeep,uShal; uniform sampler2D uRef; uniform mat4 uRM;
    float h2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    vec2 wv(vec2 p,vec2 d,float f,float s,float a){ return d*cos(dot(p,d)*f+uT*s)*a; }
    float rip(vec2 p){ return vn(p*2.3+uT*vec2(.35,.22))*.6+vn(p*5.1-uT*vec2(.3,.45))*.3; }
    vec3 swell(vec2 p,float D){ vec2 q=p+vec2(vn(p*.35+uT*.06),vn(p*.35+31.-uT*.05))*2.2; vec2 g=wv(q,vec2(.8,.6),1.3,1.,.035)+wv(q,vec2(-.35,.94),2.3,1.4,.03)+wv(q,vec2(.98,-.2),4.1,2.,.026);
      float e=.06, r0=rip(p); g+=vec2(rip(p+vec2(e,0.))-r0,rip(p+vec2(0.,e))-r0)/e*.05*(1.-smoothstep(8.,45.,D)*.85); float q1=1./(1.+D*.035); return normalize(vec3(-g.x*q1,1.,-g.y*q1)); }
    float fres(vec3 n,vec3 v){ return .03+.97*pow(1.-clamp(dot(n,v),0.,1.),4.2)*.9; }
    vec3 mirror(vec3 w,vec3 n,float D){ vec4 p=uRM*vec4(w.x,0.,w.z,1.); vec2 u=p.xy/p.w*.5+.5; float k=1./(1.+D*.02); u+=n.xz*vec2(.2,.5)*k; vec3 sky=mix(uHor,uTop,.3); vec2 b=smoothstep(vec2(0.),vec2(.03),u)*smoothstep(vec2(1.),vec2(.97),u); return mix(sky,texture2D(uRef,clamp(u,.004,.996)).rgb,uRefOn*b.x*b.y); }
    vec3 glint(vec3 n,vec3 v,float D){ float s=max(dot(reflect(-v,normalize(n*vec3(1.6,1.,1.6))),uDir),0.); return uSun*(pow(s,700.)*5.+pow(s,60.)*.22)*(1.-uNight*.6); }
  `;
  // sky dome
  const sky = new T.Mesh(new T.SphereGeometry(600,32,20), new T.ShaderMaterial({side:T.BackSide, depthWrite:false, fog:false, uniforms:U,
    vertexShader:`varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec3 d; uniform vec3 uTop,uHor,uSun,uDir; uniform float uNight,uT;
      float h2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ return vn(p)*.5+vn(p*2.1+3.)*.27+vn(p*4.3+7.)*.15+vn(p*8.7)*.08; }
      float hash(vec3 p){ return fract(sin(dot(p,vec3(17.1,113.7,71.3)))*43758.5453); }
      void main(){ vec3 n=normalize(d); float h=max(n.y,0.);
        vec3 c=mix(uHor,uTop,pow(smoothstep(0.,.55,h),.7));
        float s=max(dot(n,uDir),0.);
        c+=uSun*(pow(s,14.)*.28+pow(s,120.)*.35)*(1.-uNight*.6);
        vec2 cp=n.xz/(h+.16)*vec2(.9,1.7)+uT*.006; float cl=smoothstep(.5,.82,fb(cp))*smoothstep(.02,.2,h); c=mix(c,mix(uHor,vec3(1.),.45)*(1.-uNight*.7)+uSun*pow(s,6.)*.35,cl*.62);
        c=mix(c,mix(uSun,vec3(1.),.55)*2.2,smoothstep(.99885,.99915,s));
        vec3 g=floor(n*150.); float st=step(.9965,hash(g))*smoothstep(.05,.3,h);
        c+=st*uNight*(.55+.45*sin(uT*2.+hash(g+1.)*40.));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`})); S.add(sky);

  // sea
  const sea = new T.Mesh(new T.PlaneGeometry(1400,1400), new T.ShaderMaterial({uniforms:U,
    vertexShader:`varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader:MIRROR+`
      void main(){ float D=length(cameraPosition-w); vec3 v=normalize(cameraPosition-w), n=swell(w.xz,D); float f=fres(n,v);
        float patch_=vn(w.xz*.05+uT*.01); vec3 body=mix(uDeep*.62,uShal*.55,.1+.25*patch_); body+=uShal*.12*max(n.x*uDir.x+n.z*uDir.z,0.)*4.;
        vec3 c=mix(body,mirror(w,n,D),f)+glint(n,v,D);
        c=mix(c,uHor,smoothstep(90.,300.,D));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`})); sea.rotation.x = -Math.PI/2; S.add(sea);

  // surfaces: plaster, stone, tile, glass... drawn in the shader, lit by the sun and by the sky itself
  const BUMP=`vec3 bump(vec3 N,float h,float k){ vec3 P=-vViewPosition, x=dFdx(P), y=dFdy(P); vec3 a=cross(y,N), b=cross(N,x); float d=dot(x,a); vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b); return normalize(abs(d)*N-g*k); }`;
  const vc = new T.MeshStandardMaterial({vertexColors:true, roughness:.9, metalness:0});
  vc.onBeforeCompile = sh => { sh.vertexShader='attribute float mt; varying float vM; varying vec3 vL,vO;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vM=mt; vL=position; vO=normal;
      #ifdef USE_INSTANCING
        vL+=floor(instanceMatrix[3].xyz*7.);
      #endif`);
    sh.fragmentShader='varying float vM; varying vec3 vL,vO; float hB=0., rB=.9, kB=0.;\n'+NOISE+'\n'+sh.fragmentShader.replace('#include <normal_pars_fragment>','#include <normal_pars_fragment>\n'+BUMP).replace('#include <color_fragment>',`#include <color_fragment>
      { int m=int(vM+.5); vec3 an=abs(vO); vec2 u=an.y>.6?vL.xz:an.x>an.z?vL.zy:vL.xy; float nr=1.-smoothstep(9.,26.,length(vViewPosition)); float big=vn(u*5.), fine=vn(u*70.), mid=vn(u*21.);
        if (m==0){ float run=vn(vec2(u.x*34.,u.y*3.)); diffuseColor.rgb*=.96+.08*big+.03*(mid-.5)-.06*smoothstep(.65,.95,run)*step(an.y,.6); hB=fine*.4+mid*.6; kB=.0022; rB=.93; }
        else if (m==1){ diffuseColor.rgb*=.42; rB=.07; }
        else if (m==2){ vec2 b=u/vec2(.12,.06); b.x+=mod(floor(b.y),2.)*.5; vec2 f=fract(b); float e=smoothstep(0.,.09,f.x)*smoothstep(0.,.16,f.y)*smoothstep(1.,.91,f.x)*smoothstep(1.,.84,f.y); float t=h2(floor(b)); diffuseColor.rgb*=mix(1.,(.8+.3*t)*mix(.62,1.,e),nr)*(.84+.24*big); hB=e+fine*.35; kB=.01; rB=.95; }
        else if (m==3){ diffuseColor.rgb*=.72+.5*mid; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.25,1.1,.6),big*.4); hB=mid+fine; kB=.012; rB=.6; }
        else if (m==4){ float r=abs(fract(vL.x*22.)-.5)*2., w=fract(length(vL.zy)*17.); diffuseColor.rgb*=mix(1.,.62+.45*r-.16*smoothstep(.8,1.,w),nr)*(.78+.4*vn(vec2(floor(vL.x*22.),floor(length(vL.zy)*17.))*3.1)); hB=r; kB=.014; rB=.86; }
        else if (m==5){ float s=vn(vec2(vL.y*13.+big*3.,vL.x*2.)); diffuseColor.rgb*=(.6+.5*s)*(.8+.4*fine); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.23,.1),smoothstep(.55,.9,vO.y*.7+big*.5)*.4); hB=s*1.6+fine*.7+mid; kB=.02; rB=.97; }
        else if (m==6){ rB=.2; }
        else if (m==7){ diffuseColor.rgb*=.7+.5*vn(vec2(u.x*60.,u.y*7.)); hB=vn(vec2(u.x*20.,u.y*42.)); kB=.01; rB=.85; }
        else rB=.8;
        kB*=nr; }`).replace('#include <roughnessmap_fragment>','float roughnessFactor=rB;').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n if (kB>.0001) normal=bump(normal,hB,kB);'); };
  // land
  const NOISE=`float h2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`;
  const ground = (c1,c2) => { const m = new T.MeshStandardMaterial({color:'#fff'}); m.onBeforeCompile = sh => { sh.uniforms.uT=U.uT; sh.uniforms.c1={value:new T.Color(c1)}; sh.uniforms.c2={value:new T.Color(c2)};
    sh.vertexShader = 'varying vec3 vW;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = 'varying vec3 vW; uniform float uT; uniform vec3 c1,c2; float hB=0., kB=0.;'+NOISE+'\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float a=vn(vW.xz*.32)*.6+vn(vW.xz*1.3)*.4; vec3 gc=mix(c1,c2,smoothstep(.3,.7,a)); gc*=.9+.2*vn(vW.xz*9.); float cs=smoothstep(.5,.72,vn(vW.xz*.045+uT*.012)); float nr=1.-smoothstep(8.,30.,length(vViewPosition)), gr=vn(vW.xz*46.), bl=vn(vec2(vW.x*150.,vW.z*60.)); gc*=mix(1.,.86+.17*gr+.1*bl,nr); gc=mix(gc,gc*vec3(1.18,1.02,.78),smoothstep(.55,.8,vn(vW.xz*3.1))*.6); diffuseColor.rgb=gc*(1.-cs*.22); hB=gr+bl*.6; kB=.007*nr;`).replace('#include <normal_pars_fragment>','#include <normal_pars_fragment>\n'+BUMP).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n if (kB>.0001) normal=bump(normal,hB,kB);'); }; return m; };
  const smooth = (p,closed) => { for (let k=0;k<2;k++){ const q=[]; const n=p.length; for (let i=0;i<(closed?n:n-1);i++){ const a=p[i], b=p[(i+1)%n]; q.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75]); } p=q; } return p; };
  const isle = smooth(GEO.island.slice(0,-1),true), mainC = smooth(GEO.main.slice(0,-2),false);
  const landMat = [ground('#cdbd84','#93a05c'), new T.MeshStandardMaterial({color:'#e8c48c'})];
  const land = pts => { const g = new T.ExtrudeGeometry(new T.Shape(pts.map(v2)), {depth:G, bevelEnabled:false}); g.rotateX(-Math.PI/2); const m = new T.Mesh(g, landMat); m.receiveShadow = true; S.add(m); };
  land(isle); land([...mainC,...GEO.main.slice(-2)]); land(GEO.fortim);
  const flat = (pts,y,mat) => { const g = new T.ShapeGeometry(new T.Shape(pts.map(v2))); g.rotateX(-Math.PI/2); const m = new T.Mesh(g,mat); m.position.y = y; m.receiveShadow = true; S.add(m); };
  flat(smooth(GEO.wls.slice(0,-1),true), G+.012, ground('#7d9c56','#5c8350'));
  function ribbon(pts, w, y, mat, order=0){            // flat strip along a line, with across/along coordinates
    const P=[], I=[], V=[]; const n = pts.length; let run=0;
    for (let i=0;i<n;i++){ const a=pts[Math.max(0,i-1)], b=pts[Math.min(n-1,i+1)]; let dx=b[0]-a[0], dz=b[1]-a[1]; const l=Math.hypot(dx,dz)||1; dx/=l; dz/=l; if (i) run+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
      for (const s of [-1,0,1]) { P.push(pts[i][0]-dz*s*w/2, y, pts[i][1]+dx*s*w/2); V.push(s,run); }
      if (i<n-1) for (const k of [0,1]) I.push(i*3+k,i*3+k+1,i*3+k+3,i*3+k+1,i*3+k+4,i*3+k+3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P,3)); g.setAttribute('uv', new T.Float32BufferAttribute(V,2)); g.setIndex(I); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_,i)=>i%3===1?1:0),3));
    const m = new T.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = order; S.add(m); return m; }
  const xz = p => p.map(([a,b]) => [X(b),Z(a)]);
  const coast = [xz([...isle,isle[0]]), xz(mainC)];
  const DS = T.DoubleSide;
  const sand = new T.MeshStandardMaterial({color:'#f6e3b8', side:DS, transparent:true}); sand.onBeforeCompile = sh => { sh.vertexShader='varying vec2 sU;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n sU=uv;'); sh.fragmentShader='varying vec2 sU;'+NOISE+'\n'+sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.a*=smoothstep(1.,.35,abs(sU.x)+(vn(vec2(sU.y*1.6,sU.x*2.))-.5)*.5);'); };
  const water = (frag) => new T.ShaderMaterial({uniforms:U, transparent:true, depthWrite:false, side:DS, vertexShader:'varying vec2 q; varying vec3 w; void main(){ q=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader:'varying vec2 q; varying vec3 w; uniform float uT,uNight; uniform vec3 uShal,uHor,uSun;'+NOISE+'void main(){ float a=min(abs(q.x),1.), D=length(cameraPosition-w), far=1.-smoothstep(45.,120.,D); '+frag+'\n#include <colorspace_fragment>\n}'});
  const lagoon = new T.ShaderMaterial({uniforms:U, transparent:true, depthWrite:false, side:DS, vertexShader:'varying vec2 q; varying vec3 w; void main(){ q=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader:MIRROR+`varying vec2 q; void main(){ float a=min(abs(q.x),1.), D=length(cameraPosition-w), k=pow(1.-a,1.4); vec3 v=normalize(cameraPosition-w), n=swell(w.xz,D);
      vec2 p=w.xz+n.xz*.8; float ca=pow(1.-abs(vn(p*3.1+uT*.22)-vn(p*3.4-uT*.19+9.)),7.); vec3 bed=mix(uShal*.95,vec3(.93,.84,.62)*(uHor*.55+.25)*(1.-uNight*.8),smoothstep(.72,1.,k)*.75); bed+=uSun*ca*.16*(1.-uNight)*k;
      vec3 c=mix(bed,mirror(w,n,D),fres(n,v))+glint(n,v,D); gl_FragColor=vec4(c,smoothstep(0.,.55,k)*(1.-smoothstep(60.,150.,D)));
      #include <colorspace_fragment>
      }`});
  const surf = water(`float br=vn(vec2(q.y*1.1,uT*.12)), wob=(vn(vec2(q.y*.8,3.))-.5)*.28; float f=0.; for (int i=0;i<3;i++){ float ph=fract(uT*.07+float(i)/3.+wob*.6); float r=mix(1.,.12,ph)+wob*.3; float e=smoothstep(.055,0.,abs(a-r))*smoothstep(0.,.35,ph)*smoothstep(1.,.82,ph); f+=e*smoothstep(.25,.6,vn(vec2(q.y*2.6+float(i)*7.,a*5.+uT*.1))+br*.25); }
    f+=smoothstep(.2,.05,a)*.5; gl_FragColor=vec4(mix(vec3(1.),uHor,.2+uNight*.6),clamp(f,0.,1.)*.85*(1.-uNight*.55)*far);`);
  const wet=[sea]; coast.forEach(c => { ribbon(c,.9,G+.008,sand); wet.push(ribbon(c,8,.02,lagoon,1), ribbon(c,3.4,.03,surf,2)); });
  const roadM = new T.MeshStandardMaterial({color:'#e9dcc0', side:DS}), tar = new T.MeshStandardMaterial({color:'#8d8478', side:DS});
  GEO.roads.forEach(([big,p]) => ribbon(xz(smooth(p,false)), big?.26:.17, G+.02+(big?.004:0), roadM));
  ribbon(xz(GEO.runway), .6, G+.03, tar);

  // scatter: houses in town and villages, palms everywhere else
  const poly = GEO.island.map(([a,b]) => [X(b),Z(a)]);
  const inside = (x,z) => { let c=false; for (let i=0,j=poly.length-1;i<poly.length;j=i++){ const [a,b]=poly[i],[d,e]=poly[j]; if ((b>z)!==(e>z) && x<(d-a)*(z-b)/(e-b)+a) c=!c; } return c; };
  const roadPts = []; [...GEO.roads.map(r=>r[1]), ...Object.values(LEGS).map(l=>l.p)].forEach(p => { const q=xz(p); for (let i=0;i<q.length-1;i++){ const [a,b]=q[i],[c,d]=q[i+1], n=Math.ceil(Math.hypot(c-a,d-b)/.3); for (let k=0;k<n;k++) roadPts.push([lerp(a,c,k/n),lerp(b,d,k/n)]); } });
  const cell = new Set(roadPts.map(([x,z]) => Math.round(x/.36)+','+Math.round(z/.36)));
  const nearRoad = (x,z) => cell.has(Math.round(x/.36)+','+Math.round(z/.36));
  const marks = STOPS.map(s => [X(s.ll[1]),Z(s.ll[0])]);
  const lanes = STOPS.map(s => { const [az,d]=VIEW[s.id], r=az*Math.PI/180; return [X(s.ll[1]),Z(s.ll[0]),-Math.sin(r),Math.cos(r),d]; });
  const inLane = (x,z,w) => lanes.some(([a,b,dx,dz,d]) => { const t=(x-a)*dx+(z-b)*dz; return t>0 && t<d+.6 && Math.abs((x-a)*dz-(z-b)*dx)<w+t*.09; });   // keep camera sight lines open
  const wls = GEO.wls.map(([a,b]) => [X(b),Z(a)]), xs=wls.map(p=>p[0]), zs=wls.map(p=>p[1]);
  const inWls = (x,z) => { let c=false; for (let i=0,j=wls.length-1;i<wls.length;j=i++){ const [a,b]=wls[i],[d,e]=wls[j]; if ((b>z)!==(e>z) && x<(d-a)*(z-b)/(e-b)+a) c=!c; } return c; };
  const clear = (x,z,r) => marks.every(([a,b]) => Math.hypot(a-x,b-z)>r) && Math.hypot(x-X(70.9225),z-Z(20.7148))>4;
  const tryPut = (list,x,z,r,s) => { if (inside(x,z) && !nearRoad(x,z) && (list===palms ? !inLane(x,z,1) : clear(x,z,r+.55) && !inLane(x,z,.35)) && !inWls(x,z) && clear(x,z,r) && inside(x+.5,z) && inside(x-.5,z) && inside(x,z+.5) && inside(x,z-.5) && (list===palms || free(x,z))) list.push([x,z,s]); };
  const houses=[], palms=[], used=new Set();
  const free=(x,z) => { const a=Math.round(x/.5), b=Math.round(z/.5); for (let i=-1;i<2;i++) for (let j=-1;j<2;j++) if ((i===0||j===0) && used.has((a+i)+','+(b+j))) return false; used.add(a+','+b); return true; };
  for (let i=0;i<7000;i++) tryPut(houses, X(70.9775)+rnd()*20, Z(20.7195)+rnd()*11, 1.25, .8+rnd()*.7);
  for (const [la,lo,n,r] of [[20.7125,70.9600,120,4],[20.7168,70.8790,170,4],[20.7215,70.9333,90,4],[20.7090,70.9165,40,3],[20.7270,70.9171,80,4]])
    for (let i=0;i<n;i++){ const a=rnd()*6.28, d=Math.sqrt(rnd())*r; tryPut(houses, X(lo)+Math.cos(a)*d, Z(la)+Math.sin(a)*d, 1.5, .8+rnd()*.5); }
  for (let i=0;i<1500;i++) tryPut(palms, X(70.868)+rnd()*122, Z(20.735)+rnd()*36, 1.3, .7+rnd()*.7);
  const M = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0,1,0), tmpC = new T.Color();
  const inst = (geo,list,mat,cols,cast) => { const m = new T.InstancedMesh(geo,mat,list.length); list.forEach(([x,z,s],i) => { M.compose(new T.Vector3(x,G,z), Q.setFromAxisAngle(UP,cols?Math.round(rnd()*3)*1.57+.2:rnd()*6.28), new T.Vector3(s,s*(.8+rnd()*.5),s)); m.setMatrixAt(i,M); if (cols) m.setColorAt(i,tmpC.set(cols[Math.floor(rnd()*cols.length)])); }); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; S.add(m); return m; };
  const paint=['#fffdf7','#fbf1df','#f3cf7c','#a9c9de','#e9b39d','#fffdf7','#c3d9c9','#f0e2c8','#fbf6ea'];
  inst(houseGeo(), houses.filter((_,i)=>i%5>1), vc, paint, true); inst(houseGeo2(), houses.filter((_,i)=>i%5<2), vc, paint, true);
  { const pg=palmGeo(), cells=new Map(); palms.forEach(p=>{ const k=Math.floor(p[0]/14)+','+Math.floor(p[1]/14); cells.has(k)?cells.get(k).push(p):cells.set(k,[p]); }); cells.forEach(l=>{ const m=inst(pg,l,vc,null,true); m.computeBoundingSphere(); m.frustumCulled=true; }); }
  // lit windows at night
  const wp=[]; houses.forEach(([x,z,s]) => { if (rnd()<.75) wp.push(x+(rnd()-.5)*.5, G+.12+rnd()*.22*s, z+(rnd()-.5)*.5); });
  const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wp,3));
  const winM = new T.PointsMaterial({color:'#ffc46b', size:.13, transparent:true, opacity:0, depthWrite:false}); S.add(new T.Points(wg,winM));

  // landmarks at each stop
  const built = {}; const anim = [];
  STOPS.forEach(s => { const k = s.ll.join(); if (built[k]) return; built[k]=1;
    const o = build(s.id, vc); if (!o) return; o.group.position.set(X(s.ll[1]), G, Z(s.ll[0])); o.group.rotation.y = -VIEW[s.id][0]*Math.PI/180 + (s.id==='vanakbara'?Math.PI:s.id==='start'?.5:0); if (s.id==='breakfast') { o.group.position.x+=.55; o.group.position.z+=.85; o.group.scale.setScalar(.75); } S.add(o.group); if (o.tick) anim.push(o.tick); });

  // ride
  const bike = scooter(vc), auto = rickshaw(vc); S.add(bike.group); bike.group.add(auto); auto.visible=false;
  const lamp = new T.PointLight('#ffd9a0', 0, 7, 1.4); S.add(lamp);

  // boats at sea, birds, plane
  const bg = boat(), boats = [[20.7010,70.9400],[20.6975,70.9560],[20.7000,70.9080],[20.7060,71.0010],[20.7155,71.0060],[20.7225,70.9985],[20.7225,70.9870],[20.6980,70.9850],[20.6965,70.9700],[20.7200,70.8690],[20.7165,70.8680],[20.7120,70.8690],[20.7000,70.8830],[20.7290,71.0120],[20.7320,71.0130],[20.6960,70.9230]].map(([a,b]) => [X(b),Z(a),rnd()*6.28,.7+rnd()*.6]);
  const bm = new T.InstancedMesh(bg, vc, boats.length); bm.castShadow = true; bm.frustumCulled = false; S.add(bm);
  const flock = Array.from({length:9},(_,i) => { const b = bird(); S.add(b.group); return {...b, a:i*.33+rnd()*.3, r:3.2+rnd()*1.6, y:3+rnd()*1.3}; });
  const pl = plane(vc); S.add(pl);

  // title standing in the sea behind the town, so palms and roofs overlap it
  const tc = document.createElement('canvas'); tc.width=1536; tc.height=640; const tt = new T.CanvasTexture(tc); tt.colorSpace = T.SRGBColorSpace;
  const drawTitle = () => { const x=tc.getContext('2d'); x.clearRect(0,0,1536,640); x.fillStyle='#fff'; x.font='620px Marcellus'; x.textAlign='center'; x.textBaseline='alphabetic'; x.fillText('Diu',768,545,1500); tt.needsUpdate=true; };
  const titleM = new T.Mesh(new T.PlaneGeometry(24,10), new T.MeshBasicMaterial({map:tt, transparent:true, fog:false, alphaTest:.04})); titleM.visible=false; titleM.renderOrder=3; S.add(titleM);
  document.fonts.load('100px Marcellus').then(drawTitle, drawTitle);

  // ---- time of day ----
  const cur = {night:0};
  let SR=7.33, SS=18.25; const warp = h => h<SR ? h/SR*7.33 : h<SS ? 7.33+(h-SR)/(SS-SR)*10.92 : 18.25+(h-SS)/(24-SS)*5.75;   // the colours above are for late December: move them to the real sunrise and sunset
  function setHour(h){ h=warp(((h%24)+24)%24); let i=0; while (i<DAY.length-2 && DAY[i+1].h<=h) i++; const a=DAY[i], b=DAY[i+1], t=clamp((h-a.h)/(b.h-a.h));
    [U.uTop,U.uHor,U.uSun,U.uDeep,U.uShal].forEach((u,k) => u.value.lerpColors(a.c[k],b.c[k],t));
    const [si,fi,ni] = a.n.map((n,k) => lerp(n,b.n[k],t));
    // sun path: up 7:20 in ESE, high in south, down 18:15 in WSW; moon after dark
    let az, el; if (h>6.6 && h<18.75){ const p=(h-7.33)/(18.25-7.33); az=lerp(114,246,p); el=Math.sin(p*Math.PI)*46+(p<0?p*40:p>1?-(p-1)*60:0)+1.2; } else { az=h<12?225:125; el=34; }
    const A=az*Math.PI/180, E=el*Math.PI/180; U.uDir.value.set(Math.sin(A)*Math.cos(E), Math.sin(E), -Math.cos(A)*Math.cos(E));
    sun.color.copy(U.uSun.value); sun.intensity=si; fill.color.copy(U.uHor.value).lerp(U.uTop.value,.35).lerp(tmpC.set('#fff'),.35*(1-ni)); fill.intensity=fi*lerp(.45,1.1,ni); S.environmentIntensity=lerp(.8,1.3,ni);
    S.fog.color.copy(U.uHor.value); U.uNight.value=cur.night=ni; winM.opacity=ni; }

  // ---- the sky as a light: every surface reflects it ----
  const pm = new T.PMREMGenerator(R), envS = new T.Scene(), envs = new Map(), under = new T.MeshBasicMaterial({fog:false});
  { const m=new T.Mesh(sky.geometry,sky.material); envS.add(m); const g=new T.Mesh(new T.CircleGeometry(500,24),under); g.rotation.x=-Math.PI/2; g.position.y=-26; envS.add(g); }
  let envK=null; const envAt = h => { const k=Math.round((((h%24)+24)%24)*2)/2; if (k===envK) return; envK=k; if (!envs.has(k)){ const keep=st.h; setHour(k); under.color.set('#8d8462').multiplyScalar(lerp(.75,.06,U.uNight.value)); envs.set(k,pm.fromScene(envS,.01,1,700,{size:128}).texture); setHour(h); } S.environment=envs.get(k); };
  // ---- mirror of the world, for the water ----
  const rt = new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType}); U.uRef.value=rt.texture; const mc = new T.PerspectiveCamera(); mc.matrixAutoUpdate=false; let mirrorOn=2, tick2=0;
  const bx=new T.Vector3(), by=new T.Vector3(), bz=new T.Vector3();
  function reflectPass(){ cam.updateMatrixWorld(); cam.matrixWorld.extractBasis(bx,by,bz); bx.set(-bx.x,bx.y,-bx.z); by.y*=-1; bz.y*=-1; mc.matrix.makeBasis(bx,by,bz).setPosition(cam.position.x,-cam.position.y,cam.position.z); mc.matrixWorld.copy(mc.matrix); mc.matrixWorldInverse.copy(mc.matrix).invert(); mc.projectionMatrix.copy(cam.projectionMatrix); mc.projectionMatrixInverse.copy(cam.projectionMatrixInverse); mc.near=cam.near; mc.far=cam.far;
    U.uRM.value.multiplyMatrices(mc.projectionMatrix,mc.matrixWorldInverse); wet.forEach(m=>m.visible=false); sky.position.y=-cam.position.y; R.setRenderTarget(rt); R.render(S,mc); sky.position.y=cam.position.y; wet.forEach(m=>m.visible=true); }

  // ---- camera ----
  const st = {tx:0,ty:G+.75,tz:0,az:0,d:10,el:15,h:10, uAz:0,uEl:0,uZ:1};
  const stopPt = s => { const [x,z]=[X(s.ll[1]),Z(s.ll[0])]; return {x,z}; };
  const parkAt = (x,z,s) => { const b=(VIEW[s.id]||[0])[0]*Math.PI/180; bike.group.position.set(x-Math.sin(b)*1.5+Math.cos(b)*.75, G+.02, z+Math.cos(b)*1.5+Math.sin(b)*.75); bike.group.rotation.y = -b+.9; };
  let fly = null, idle = 0, now = 0, liftPx = 0, chrome = 0;
  const angLerp = (a,b,t) => a+(((b-a+540)%360)-180)*t;
  function apply(){ const a=(st.az+st.uAz)*Math.PI/180, e=clamp(st.el+st.uEl,4,80)*Math.PI/180, d=st.d*st.uZ;
    cam.position.set(st.tx-Math.sin(a)*Math.cos(e)*d, Math.max(.75, st.ty+Math.sin(e)*d), st.tz+Math.cos(a)*Math.cos(e)*d); cam.lookAt(st.tx, st.ty+d*.07, st.tz);
    sun.target.position.set(st.tx,0,st.tz); sun.position.copy(U.uDir.value).multiplyScalar(40).add(sun.target.position); if (sun.position.y<6) sun.position.y=6; sky.position.copy(cam.position); }
  function jump(s){ fly=null; const p=stopPt(s), v=VIEW[s.id]||[0,7,14]; Object.assign(st,{tx:p.x,tz:p.z,az:v[0],d:v[1],el:v[2],h:s.h,uAz:0,uEl:0,uZ:1}); parkAt(p.x,p.z,s); setHour(s.h); apply(); }
  function go(from, to, path, ms, done){          // path: [[lat,lon]...] real road, or null for a jump through the air
    const p1=stopPt(to), v1=VIEW[to.id]||[0,7,14]; let P=null, L=null;
    if (path){ P=xz(path); L=[0]; for (let i=1;i<P.length;i++) L.push(L[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1])); }
    const span = P ? L[L.length-1] : Math.hypot(p1.x-st.tx,p1.z-st.tz);
    fly = {t:0, ms, from:{...st, az:st.az+st.uAz, el:st.el+st.uEl, d:st.d*st.uZ}, p1, v1, P, L, span, h0:from.h, h1:to.h<from.h&&to.day===from.day?to.h:to.h, to, done}; st.uAz=st.uEl=0; st.uZ=1; }
  const at = (P,L,s) => { let i=1; while (i<L.length-1 && L[i]<s) i++; const k=clamp((s-L[i-1])/((L[i]-L[i-1])||1)); return [lerp(P[i-1][0],P[i][0],k), lerp(P[i-1][1],P[i][1],k), Math.atan2(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1])]; };
  let hdg = 0;
  function step(dt){
    now += dt; U.uT.value = now;
    if (fly){ const f=fly; f.t=Math.min(1,f.t+dt*1000/f.ms); const e=ease(f.t), a=f.from;
      let gx=lerp(a.tx,f.p1.x,e), gz=lerp(a.tz,f.p1.z,e);
      const rise=Math.sin(Math.PI*clamp(f.t))**1.2;
      if (f.P){ const [bx,bz]=at(f.P,f.L,f.L[f.L.length-1]*e); const ah=at(f.P,f.L,Math.min(f.L[f.L.length-1],f.L[f.L.length-1]*e+.5));
        const want=Math.atan2(ah[0]-bx,ah[1]-bz); if (Math.hypot(ah[0]-bx,ah[1]-bz)>.05) hdg += ((((want-hdg)*180/Math.PI+540)%360)-180)*Math.PI/180*Math.min(1,dt*9);
        bike.group.position.set(bx,G+.03+Math.abs(Math.sin(now*14))*.012,bz); bike.group.rotation.y=hdg;
        const w=clamp(Math.min(f.t/.18,(1-f.t)/.22)); const s=w*w*(3-2*w); gx=lerp(gx,bx,s); gz=lerp(gz,bz,s);
        if (f.t<.18) { gx=lerp(a.tx,bx,s); gz=lerp(a.tz,bz,s); } }
      st.tx=gx; st.tz=gz; st.az=angLerp(a.az,f.v1[0],e)+rise*18; st.d=lerp(a.d,f.v1[1],e)+rise*clamp(f.span*.16,1.2,13); st.el=lerp(a.el,f.v1[2],e)+rise*clamp(9+f.span*.12,9,22);
      st.h=lerp(f.h0,f.h1,e); setHour(st.h);
      if (f.t>=1){ fly=null; idle=0; if (!f.P) parkAt(f.p1.x,f.p1.z,f.to); f.done&&f.done(); } }
    else { idle+=dt; st.az += Math.sin(idle*.22)*dt*1.5; }
    const night=cur.night; lamp.intensity=night*5; lamp.position.copy(bike.group.position).add(tmpV.set(0,.7,0)); bike.beam.visible=night>.4;
    boats.forEach(([x,z,r,s],i) => { E3.set(Math.sin(now*1.1+i)*.06, r+Math.sin(now*.12+i)*.15, Math.cos(now*.9+i*2)*.08); M.compose(tmpV.set(x,.03+Math.sin(now*1.3+i)*.04,z),Q.setFromEuler(E3),SC.set(s,s,s)); bm.setMatrixAt(i,M); }); bm.instanceMatrix.needsUpdate=true;
    flock.forEach(b => { const a=b.a+now*.22; b.group.position.set(st.tx+Math.cos(a)*b.r*1.6, b.y+Math.sin(now+b.a*5)*.2, st.tz+Math.sin(a)*b.r*1.6); b.group.rotation.y=-a; b.flap(Math.sin(now*9+b.a*20)*.55+.15); b.group.visible=night<.7; });
    const pa=now*.05; pl.position.set(X(70.9225)+Math.cos(pa)*34, 11+Math.sin(pa*2)*2, Z(20.708)+Math.sin(pa)*20); pl.rotation.set(0,-pa,-.25);
    anim.forEach(f => f(now,night)); apply();
    if (titleM.visible){ const o=titleM.material; o.opacity=fly?Math.max(0,1-fly.t*4):Math.min(1,o.opacity+dt*.7); if (fly&&fly.t>.3) titleM.visible=false; }
    envAt(st.h); R.shadowMap.autoUpdate=true; if (mirrorOn && (mirrorOn>1 || tick2++%2===0)){ reflectPass(); R.shadowMap.autoUpdate=false; }
    if (filmOn) post.render(S,cam,st.d*st.uZ,now,fly?.45:1,night); else { R.setRenderTarget(null); R.render(S,cam); } }
  const tmpV=new T.Vector3(), SC=new T.Vector3(), E3=new T.Euler();

  let running=false, last=0, slow=0, frames=0;
  function loop(ts){ if (!running) return; requestAnimationFrame(loop); const dt=Math.min(.05,(ts-last)/1000||.016); const real=ts-last; last=ts; step(dt); onFrame&&onFrame(st,!!fly,cur.night);
    if (real<400 && ++frames>30){ slow=slow*.94+real*.06; if (frames%45===0 && slow>42){ if (dpr>1){ dpr=Math.max(1,dpr-.35); R.setPixelRatio(dpr); size(); slow=20; } else if (mirrorOn>1){ mirrorOn=1; slow=20; } else if (filmOn){ filmOn=false; slow=20; } else if (mirrorOn){ mirrorOn=0; U.uRefOn.value=0; slow=20; } else if (sun.shadow.mapSize.x>1024){ sun.shadow.mapSize.set(1024,1024); sun.shadow.map?.dispose(); sun.shadow.map=null; slow=20; } } } }
  function size(){ const w=canvas.clientWidth,h=canvas.clientHeight; if (!w||!h) return; R.setSize(w,h,false); post.size(Math.round(w*dpr),Math.round(h*dpr)); rt.setSize(Math.round(w*dpr*.5),Math.round(h*dpr*.5)); cam.aspect=w/h; cam.fov = w/h<.75?74:52; cam.setViewOffset(w,h,0,liftPx?Math.max(0,h/2-(chrome+h-liftPx)/2)*.92:h*.15,w,h); }
  addEventListener('resize', size);
  // drag to look around, pinch or wheel to zoom
  const pts=new Map(); let pd=0;
  canvas.addEventListener('pointerdown',e=>{ pts.set(e.pointerId,[e.clientX,e.clientY]); try{canvas.setPointerCapture(e.pointerId);}catch{} pd=0; });
  canvas.addEventListener('pointermove',e=>{ const p=pts.get(e.pointerId); if(!p||fly) return; if (pts.size===1){ st.uAz-=(e.clientX-p[0])*.35; st.uEl=clamp(st.uEl+(e.clientY-p[1])*.2,-st.el+4,60); } pts.set(e.pointerId,[e.clientX,e.clientY]); if (pts.size===2){ const [a,b]=[...pts.values()], d=Math.hypot(a[0]-b[0],a[1]-b[1]); if (pd) st.uZ=clamp(st.uZ*pd/d,.45,5); pd=d; } });
  ['pointerup','pointercancel'].forEach(t => canvas.addEventListener(t,e=>{ pts.delete(e.pointerId); pd=0; }));
  canvas.addEventListener('wheel',e=>{ e.preventDefault(); st.uZ=clamp(st.uZ*Math.exp(e.deltaY*.001),.45,5); },{passive:false});

  const pv=new T.Vector3();
  return { jump, go, size, step,
    sun(r,s){ if (r===SR && s===SS) return; SR=r; SS=s; envs.forEach(t=>t.dispose()); envs.clear(); envK=null; },
    frame(sheet,top){ if (sheet===liftPx && top===chrome) return; liftPx=sheet; chrome=top; size(); },
    vehicle(v){ auto.visible = v==='auto'; bike.body.visible = !auto.visible; },
    start(){ if(!running){ running=true; last=performance.now(); size(); requestAnimationFrame(loop); } }, stop(){ running=false; },
    look(o){ Object.assign(st,o); }, intro(s,ms,done){ const p=stopPt(s); if (!titleM.visible) Object.assign(st,{tx:p.x-34,tz:p.z+6,az:62,d:26,el:9,uAz:0,uEl:0,uZ:1}); parkAt(p.x,p.z,s); go({h:titleM.visible?st.h:s.h,day:s.day},s,null,ms,done); },
    pose(){ Object.assign(st,{tx:X(70.9765),tz:Z(20.7095),az:52,d:25,el:9,h:SR+.22,uAz:0,uEl:0,uZ:1}); setHour(SR+.22); const a=52*Math.PI/180; titleM.position.set(st.tx+Math.sin(a)*22,7.4,st.tz-Math.cos(a)*22); titleM.rotation.y=-a; titleM.visible=true; titleM.material.opacity=0; },
    project(ll,y=1){ pv.set(X(ll[1]),G+y,Z(ll[0])).project(cam); return {x:(pv.x+1)/2*canvas.clientWidth, y:(1-pv.y)/2*canvas.clientHeight, ok:pv.z<1}; },
    zoomOut(k){ st.uZ=k; st.uEl=24; }, tint(){ const c=U.uDeep.value.clone().lerp(U.uHor.value,.12).multiplyScalar(.3); return '#'+c.getHexString(); }, info:()=>({film:filmOn,mirror:mirrorOn,calls:R.info.render.calls,tris:R.info.render.triangles,dpr,slow,houses:houses.length,palms:palms.length}) };
}
window.createDiuScene = createScene;
