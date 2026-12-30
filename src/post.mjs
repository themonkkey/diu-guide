import * as T from 'three';
// Film pass: one soft copy of the frame gives both lens blur and glow, then a grade on top.
export function film(R){
  const mk=(w,h,o={})=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,...o});
  const full=mk(4,4,{samples:4}); full.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType);
  const a=mk(4,4,{depthBuffer:false}), b=mk(4,4,{depthBuffer:false});
  const cam=new T.OrthographicCamera(-1,1,1,-1,0,1), quad=new T.Mesh(new T.PlaneGeometry(2,2)), sc=new T.Scene(); quad.frustumCulled=false; sc.add(quad);
  const vs='varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const blur=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{t:{value:null},d:{value:new T.Vector2()}},vertexShader:vs,
    fragmentShader:`varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=min(texture2D(t,v).rgb,vec3(6.))*.196;
      c+=(min(texture2D(t,v+d*1.41).rgb,vec3(6.))+min(texture2D(t,v-d*1.41).rgb,vec3(6.)))*.297; c+=(min(texture2D(t,v+d*3.29).rgb,vec3(6.))+min(texture2D(t,v-d*3.29).rgb,vec3(6.)))*.094; c+=(min(texture2D(t,v+d*5.2).rgb,vec3(6.))+min(texture2D(t,v-d*5.2).rgb,vec3(6.)))*.011; gl_FragColor=vec4(c,1.); }`});
  const out=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{t:{value:full.texture},s:{value:a.texture},z:{value:full.depthTexture},foc:{value:8},n:{value:.1},f:{value:900},time:{value:0},amt:{value:1},night:{value:0},px:{value:new T.Vector2()},ps:{value:800}},vertexShader:vs,
    fragmentShader:`varying vec2 v; uniform sampler2D t,s,z; uniform float foc,n,f,time,amt,night,ps; uniform vec2 px; float iz(vec2 p){ float d=texture2D(z,p).x; return (f-d*(f-n))/(n*f); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ float d=texture2D(z,v).x; float Z=n*f/(f-d*(f-n)); vec3 c=texture2D(t,v).rgb, b=texture2D(s,v).rgb;
        if (Z<70.){ float i0=1./Z, rad=clamp(.34*ps/Z,3.,70.), an=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*.785, ao=0.; for (int i=0;i<4;i++){ float q=an+float(i)*.785; vec2 o=vec2(cos(q),sin(q))*rad*(float(i)+.7)*.25*px; float dd=((iz(v+o)+iz(v-o))*.5-i0)*Z*Z; ao+=smoothstep(.006,.11,dd)*(1.-smoothstep(.3,.8,dd)); } c*=1.-ao*.25*.72*(1.-smoothstep(35.,70.,Z)); }
        float c1=smoothstep(foc*1.7,foc*7.,Z)*.8, c2=smoothstep(foc*.62,foc*.25,Z); float k=d>.9999?0.:max(c1,c2)*amt; c=mix(c,b,k);
        float l=dot(b,vec3(.3,.6,.1)); c+=b*smoothstep(mix(.85,.3,night),2.2,l)*mix(.5,.8,night);
        c=c*(1.+c*.12)/(1.+c*.34)*1.17;                       // gentle highlight rolloff
        float g=dot(c,vec3(.3,.6,.1)); c=mix(vec3(g),c,1.1); c=mix(c,c*vec3(1.05,1.,.93),smoothstep(.25,.9,g)); c+=vec3(-.004,.0,.012)*(1.-smoothstep(0.,.35,g));
        vec2 q=v-.5; c*=1.-dot(q,q)*.42; c+=(h(v*900.+fract(time))-.5)*.014;
        gl_FragColor=vec4(max(c,0.),1.);
        #include <colorspace_fragment>
      }`});
  const pass=(m,rt)=>{ quad.material=m; R.setRenderTarget(rt); R.render(sc,cam); };
  return { size(w,h){ full.setSize(w,h); const k=Math.max(1,Math.round(w/4)), j=Math.max(1,Math.round(h/4)); a.setSize(k,j); b.setSize(k,j); },
    render(S,C,focus,time,amt,night){ R.setRenderTarget(full); R.render(S,C); const w=a.width,h=a.height; blur.uniforms.t.value=full.texture; blur.uniforms.d.value.set(1/w,0); pass(blur,b); blur.uniforms.t.value=b.texture; blur.uniforms.d.value.set(0,1/h); pass(blur,a);
      const u=out.uniforms; u.foc.value=focus; u.time.value=time; u.amt.value=amt; u.night.value=night; u.px.value.set(1/full.width,1/full.height); u.ps.value=full.height*.5*C.projectionMatrix.elements[5]; pass(out,null); } };
}
