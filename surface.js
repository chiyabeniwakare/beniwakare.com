// 木目・壁紙・布・革などの表面を GPU で描いて、色＋ざらつき／凹凸の 2 枚の画像にする
import * as THREE from 'three';
const LIB=`precision highp float; varying vec2 vUv; uniform vec2 uSz;
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)+.137); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.y*1.7+p.x*3.1); }
float vn(vec2 p,vec2 per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,per),b=mod(i+1.,per); return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y); }
float fb(vec2 p,vec2 per){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p,per); p=p*2.+per*7.; per*=2.; p=mod(p,per); a*=.5; } return s; }
float sat(float x){ return clamp(x,0.,1.); }
// uv=0..1（くり返し）、sz=実寸メートル
struct S{ vec3 c; float h; float r; };
S wood(vec2 u,vec2 sz,vec3 c0,vec3 c1,float con,vec2 seed){ vec2 q=u*sz; S s; float w=fb(vec2(u.x*3.,u.y*2.)+seed,vec2(3.,2.)); float w2=fb(vec2(u.x*2.,u.y*3.)+seed.yx+3.,vec2(2.,3.));
  float k=floor(sz.x*11.); float rg=u.x*k+(w-.5)*3.2+(w2-.5)*1.6; float r=.5+.5*sin(6.2831853*rg); r=pow(r,1.7);
  float fine=vn(vec2(u.x*floor(sz.x*900.),u.y*floor(sz.y*9.)),vec2(floor(sz.x*900.),floor(sz.y*9.))); float fine2=vn(vec2(u.x*floor(sz.x*320.),u.y*floor(sz.y*4.)),vec2(floor(sz.x*320.),floor(sz.y*4.)));
  float pore=smoothstep(.70,.93,vn(vec2(u.x*floor(sz.x*700.)+5.,u.y*floor(sz.y*28.)),vec2(floor(sz.x*700.),floor(sz.y*28.))))*(.35+.65*r);
  float tone=.5+con*(.42*(r-.5)+.5*(fine2-.5)+.28*(fine-.5)+.7*(w2-.5)); s.c=mix(c0,c1,sat(tone)); s.c*=1.-.33*pore; s.h=-.00006*pore-.00002*fine; s.r=.95+.25*(r-.5)+.3*pore; return s; }
S surf(vec2 u,vec2 sz);
`;
const DEF={
 wall:[[.8,.8],1024,`S s; float a=vn(u*250.,vec2(250.)),b=vn(u*vec2(130.,90.)+9.,vec2(130.,90.)),c=fb(u*5.,vec2(5.)); s.h=.00035*a*b+.00022*b; s.c=vec3(.70,.665,.605)*(.93+.05*a+.09*(c-.5)+.05*b); s.r=1.; return s;`],
 ceil:[[.8,.8],512,`S s; float a=vn(u*160.,vec2(160.)),c=fb(u*4.,vec2(4.)); s.h=.0003*a; s.c=vec3(.74,.71,.66)*(.96+.04*a+.05*(c-.5)); s.r=1.; return s;`],
 floor:[[1.8,2.4],2048,`vec2 q=u*vec2(12.,2.); float px=floor(q.x); float off=h1(vec2(px,3.))*1.; float yy=q.y+off; float py=mod(floor(yy),2.); vec2 id=vec2(px,py+px*2.); vec2 f=vec2(fract(q.x),fract(yy)); float rn=h1(id+.5),rn2=h1(id+7.7);
   S s=wood(fract(u+vec2(rn*.31,rn2*.77)),sz,vec3(.255,.150,.078),vec3(.50,.335,.195),1.15,floor(vec2(rn,rn2)*9.)); s.c*=.80+.42*rn; s.c=mix(s.c,s.c*vec3(1.06,.98,.88),rn2);
   float ex=min(f.x,1.-f.x)*.15,ey=min(f.y,1.-f.y)*1.2; float g=min(ex,ey); float gr=smoothstep(.0,.0016,g); s.c*=mix(.34,1.,gr); s.h+=.0006*smoothstep(0.,.0028,g); s.r*=mix(1.5,1.,gr); s.r*=.85+.35*fb(u*6.,vec2(6.)); return s;`],
 oak:[[.72,2.0],1024,`return wood(u,sz,vec3(.270,.150,.068),vec3(.545,.365,.205),1.05,vec2(1.,2.));`],
 walnut:[[.72,2.0],1024,`return wood(u,sz,vec3(.110,.058,.032),vec3(.295,.172,.100),1.1,vec2(4.,1.));`],
 vinyl:[[1.,1.],1024,`S s; float a=fb(u*vec2(9.,4.),vec2(9.,4.)),b=vn(u*vec2(500.,60.),vec2(500.,60.)); s.c=vec3(.13,.128,.122)*(.65+.6*a+.25*b); s.h=.00012*b; s.r=.9+.4*a; return s;`],
 tile:[[1.2,1.2],1024,`vec2 q=u*4.; vec2 i=floor(q),f=fract(q); float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y))*.3; float g=smoothstep(.0015,.0035,e); float a=fb(u*14.,vec2(14.)),b=vn(u*300.,vec2(300.)); S s; s.c=mix(vec3(.15,.14,.13),vec3(.27,.245,.215)*(.72+.35*h1(i)+.4*(a-.2)+.12*b),g); s.h=.0014*smoothstep(.001,.005,e)+.00025*a; s.r=mix(1.6,.85+.4*a,g); return s;`],
 bathfloor:[[.4,.4],512,`vec2 q=u*16.; vec2 f=fract(q); float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)); float g=smoothstep(.04,.16,e); S s; s.c=vec3(.62,.585,.55)*(.86+.14*g+.08*vn(u*80.,vec2(80.))); s.h=.0009*g; s.r=1.; return s;`],
 bathwall:[[1.,1.],512,`S s; float a=fb(u*4.,vec2(4.)); s.c=vec3(.80,.775,.73)*(.97+.06*(a-.5)); s.h=.00012*fb(u*30.,vec2(30.)); s.r=1.; return s;`],
 bathceil:[[1.,1.],256,`S s; s.c=vec3(.8,.78,.75); s.h=0.; s.r=1.; return s;`],
 concrete:[[1.2,1.2],512,`S s; float a=fb(u*6.,vec2(6.)),b=vn(u*220.,vec2(220.)); s.c=vec3(.42,.40,.37)*(.6+.7*a+.12*b); s.h=.0006*b+.001*a; s.r=1.; return s;`],
 cotton:[[.13,.13],1024,`float n=170.; vec2 q=u*n; vec2 f=fract(q)-.5; float ck=mod(floor(q.x)+floor(q.y),2.); float t=ck>.5?1.-abs(f.x)*1.7:1.-abs(f.y)*1.7; float v=vn(u*vec2(n,9.),vec2(n,9.))*.5+vn(u*vec2(9.,n)+3.,vec2(9.,n))*.5; S s; s.c=vec3(.80)*(.82+.20*t+.24*(v-.5)); s.h=.00007*t+.00007*v; s.r=1.; return s;`],
 linen:[[.17,.17],1024,`float n=110.; vec2 q=u*n; vec2 f=fract(q)-.5; float ck=mod(floor(q.x)+floor(q.y),2.); float t=ck>.5?1.-abs(f.x)*1.6:1.-abs(f.y)*1.6; float v=vn(u*vec2(n,6.),vec2(n,6.))*.5+vn(u*vec2(6.,n)+3.,vec2(6.,n))*.5; S s; s.c=vec3(.80)*(.72+.26*t+.5*(v-.5)); s.h=.00016*t+.00016*v; s.r=1.; return s;`],
 curtain:[[.18,.18],1024,`float n=120.; vec2 q=u*n; vec2 f=fract(q)-.5; float ck=mod(floor(q.x)+floor(q.y),2.); float t=ck>.5?1.-abs(f.x)*1.6:1.-abs(f.y)*1.6; float v=vn(u*vec2(n,5.),vec2(n,5.))*.6+vn(u*vec2(5.,n)+3.,vec2(5.,n))*.4; S s; s.c=vec3(.80)*(.78+.22*t+.42*(v-.5)); s.h=.00012*t+.00012*v; s.r=1.; return s;`],
 knit:[[.13,.13],1024,`float n=56.; vec2 q=u*vec2(n,n*1.25); q.y+=abs(fract(q.x)-.5)*1.1; vec2 f=fract(q)-.5; float t=1.-smoothstep(.15,.52,abs(f.y)); t*=.6+.4*cos((fract(u.x*n*2.)-.5)*3.14159); float v=fb(u*40.,vec2(40.)); S s; s.c=vec3(.80)*(.58+.5*t+.4*(v-.5)); s.h=.00038*t+.0002*v; s.r=1.; return s;`],
 rug:[[.3,.3],1024,`float n=90.; vec2 q=u*vec2(n,n*.6); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q)-.5; float t=1.-length(f*vec2(1.1,1.5)); float v=vn(floor(q),vec2(n,n*.6)),w=fb(u*70.,vec2(70.)); S s; s.c=vec3(.80)*(.52+.42*t+.36*v+.3*(w-.5)); s.h=.0011*t+.0006*w; s.r=1.; return s;`],
 leather:[[.25,.25],1024,`float m=9.; vec2 q=u*64.; vec2 i=floor(q),f=fract(q); float d2=9.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),o=vec2(h1(mod(i+g,64.)),h1(mod(i+g,64.)+31.)); float d=length(g+o-f); if(d<m){d2=m;m=d;} else d2=min(d2,d); } float e=sat((d2-m)*2.4); float v=fb(u*6.,vec2(6.)); S s; s.c=vec3(.80)*(.72+.2*e+.45*(v-.4)); s.h=.00032*e; s.r=1.15-.35*e+.5*(v-.5); return s;`],
 wicker:[[.21,.155],1024,`vec2 q=u*vec2(14.,16.); float r=floor(q.y); float ph=q.x+.5*mod(r,2.); float over=cos(ph*6.2831853); float y=fract(q.y)-.5; float rd=sqrt(max(0.,1.-4.*y*y)); float st=vn(vec2(u.x*40.,u.y*320.),vec2(40.,320.)); float hh=rd*(.5+.5*over); S s; s.c=vec3(.80)*(.16+.8*hh)*(.75+.5*st); s.h=.0035*hh+.0002*st; s.r=1.; return s;`],
 terracotta:[[.5,.5],512,`S s; float a=fb(u*7.,vec2(7.)),b=vn(u*vec2(12.,180.),vec2(12.,180.)),c=smoothstep(.55,.8,fb(u*5.+2.,vec2(5.))); s.c=mix(vec3(.80)*(.75+.35*a+.12*b),vec3(.95,1.05,1.15)*.8,c*.35); s.h=.0004*b+.0006*a; s.r=1.; return s;`],
 card:[[.4,.4],512,`S s; float a=vn(u*vec2(70.,4.),vec2(70.,4.)),b=fb(u*60.,vec2(60.)); s.c=vec3(.52,.36,.22)*(.88+.12*a+.2*(b-.5)); s.h=.00025*a; s.r=1.; return s;`],
 steel:[[.4,.4],512,`S s; float a=vn(u*vec2(6.,420.),vec2(6.,420.)),b=fb(u*8.,vec2(8.)); s.c=vec3(1.)*(.9+.14*a); s.h=.00002*a; s.r=1.+.10*a+.25*(b-.4); return s;`],
 soil:[[.12,.12],512,`S s; float a=fb(u*26.,vec2(26.)),b=vn(u*50.,vec2(50.)); s.c=vec3(.075,.052,.036)*(.4+1.3*a*b*2.); s.h=.006*a*b; s.r=1.; return s;`],
};
export function makeSurfaces(renderer,only){ const out={}, cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1), sc=new THREE.Scene(), qd=new THREE.Mesh(new THREE.PlaneGeometry(2,2)); qd.frustumCulled=false; sc.add(qd); const an=renderer.capabilities.getMaxAnisotropy();
  for(const [k,[sz,px,code]] of Object.entries(DEF)){ const rt=()=>{ const t=new THREE.WebGLRenderTarget(px,px,{type:THREE.UnsignedByteType,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter}); t.texture.wrapS=t.texture.wrapT=THREE.RepeatWrapping; t.texture.anisotropy=Math.min(16,an); t.texture.repeat.set(1/sz[0],1/sz[1]); t.texture.colorSpace=THREE.NoColorSpace; return t; };
    const mk=main=>new THREE.ShaderMaterial({uniforms:{uSz:{value:new THREE.Vector2(...sz)}},vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',fragmentShader:LIB+`S surf(vec2 u,vec2 sz){ ${code} }\n`+main,depthTest:false,depthWrite:false,toneMapped:false});
    const A=rt(),B=rt(), m1=mk('void main(){ S s=surf(vUv,uSz); gl_FragColor=vec4(sqrt(clamp(s.c,0.,1.)),clamp(s.r*.5,0.,1.)); }'), m2=mk(`void main(){ float e=1./${px.toFixed(1)}; float x=surf(fract(vUv+vec2(e,0.)),uSz).h-surf(fract(vUv-vec2(e,0.)),uSz).h, y=surf(fract(vUv+vec2(0.,e)),uSz).h-surf(fract(vUv-vec2(0.,e)),uSz).h; vec3 n=normalize(vec3(-x/(2.*e*uSz.x),-y/(2.*e*uSz.y),1.)); gl_FragColor=vec4(n*.5+.5,1.); }`);
    for(const [t,m] of [[A,m1],[B,m2]]){ qd.material=m; renderer.setRenderTarget(t); renderer.render(sc,cam); m.dispose(); } renderer.setRenderTarget(null); out[k]={map:A.texture,normal:B.texture}; }
  return out; }
