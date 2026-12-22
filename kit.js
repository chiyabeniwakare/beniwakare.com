// 形づくりの道具箱。座標は x=右, y=奥(窓側が+), z=上 のメートル。出力時に three.js の向き (x, z, -y) へ直す。
// すべての面は「格子の布（パッチ）」で作り、1 枚ごとに光の画像（ライトマップ）の置き場所を 1 つ持つ。
export function rng(seed){ let a=seed>>>0; const f=()=>{ a=(a+0x6D2B79F5)|0; let t=Math.imul(a^(a>>>15),1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; };
  f.r=(lo,hi)=>lo+(hi-lo)*f(); f.i=n=>Math.floor(f()*n); f.pick=a=>a[Math.floor(f()*a.length)]; return f; }
const lin=c=>c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4);
const cache={}, GI={ceiling:0,desk:1,bed:2,kitchen:3,wash:4,bath:5,entrance:6,outside:7};
export function hex(h){ if(Array.isArray(h)) return h; if(cache[h]) return cache[h]; const n=parseInt(h.slice(1),16); return cache[h]=[lin((n>>16)/255),lin(((n>>8)&255)/255),lin((n&255)/255)]; }
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(a[0],a[1],a[2]), norm=a=>{ const l=len(a)||1; return [a[0]/l,a[1]/l,a[2]/l]; };
export const V={sub,cross,len,norm,add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],lerp:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]};

export class Kit{
  constructor(dens){ this.dens=dens||0.011; this.meshes={}; this.charts=[]; this.M=[1,0,0,0, 0,1,0,0, 0,0,1,0]; this.st=[]; this.part='static'; this.seed=rng(7); this.tris=0; }
  // ── 置き場所
  at(x,y,z,rz,fn,rx,ry){ const S=this.M; this.M=this.M.slice(); this.tr(x,y,z); if(rz) this.rot(2,rz); if(ry) this.rot(1,ry); if(rx) this.rot(0,rx); fn(); this.M=S; }
  tr(x,y,z){ const m=this.M; for(let r=0;r<3;r++) m[r*4+3]+=m[r*4]*x+m[r*4+1]*y+m[r*4+2]*z; }
  rot(ax,a){ const m=this.M,c=Math.cos(a),s=Math.sin(a),i=(ax+1)%3,j=(ax+2)%3; for(let r=0;r<3;r++){ const p=m[r*4+i],q=m[r*4+j]; m[r*4+i]=p*c+q*s; m[r*4+j]=-p*s+q*c; } }
  pt(p){ const m=this.M; return [m[0]*p[0]+m[1]*p[1]+m[2]*p[2]+m[3], m[4]*p[0]+m[5]*p[1]+m[6]*p[2]+m[7], m[8]*p[0]+m[9]*p[1]+m[10]*p[2]+m[11]]; }
  dir(p){ const m=this.M; return [m[0]*p[0]+m[1]*p[1]+m[2]*p[2], m[4]*p[0]+m[5]*p[1]+m[6]*p[2], m[8]*p[0]+m[9]*p[1]+m[10]*p[2]]; }
  mesh(mat){ const k=this.part+'|'+mat; return this.meshes[k]||(this.meshes[k]={part:this.part,mat,pos:[],nor:[],uv:[],col:[],rm:[],lm:[],em:[],idx:[],triChart:[]}); }
  // ── 格子パッチ。f(u,v)→点、法線は du×dv の向き
  // o: c=色, r=粗さ, m=金属, uv=関数(u,v,i,j), n=法線の関数, d=光の画像の細かさ(m/画素), emit=[r,g,b], g=照明グループ
  patch(mat,nu,nv,f,o={}){
    const G=this.mesh(mat), base=G.pos.length/3, W=nu+1, H=nv+1, P=new Array(W*H), us=o.us, vs=o.vs;
    for(let j=0;j<H;j++) for(let i=0;i<W;i++) P[j*W+i]=this.pt(f(us?us[i]:i/nu, vs?vs[j]:j/nv, i, j));
    // 長さ（光の画像の大きさ用）
    let lu=0,lv=0; const su=new Float64Array(W), sv=new Float64Array(H);
    for(let i=1;i<W;i++){ let mx=0; for(let j=0;j<H;j++) mx+=len(sub(P[j*W+i],P[j*W+i-1])); lu+=mx/H; su[i]=lu; }
    for(let j=1;j<H;j++){ let mx=0; for(let i=0;i<W;i++) mx+=len(sub(P[j*W+i],P[(j-1)*W+i])); lv+=mx/W; sv[j]=lv; }
    let N;
    if(o.n){ N=[]; for(let j=0;j<H;j++) for(let i=0;i<W;i++) N.push(norm(this.dir(o.n(us?us[i]:i/nu, vs?vs[j]:j/nv, i, j)))); }
    else { N=P.map(()=>[0,0,0]);
      const add=(k,n)=>{ N[k][0]+=n[0]; N[k][1]+=n[1]; N[k][2]+=n[2]; };
      for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*W+i,b=a+1,c=a+W,d=c+1; const n1=cross(sub(P[b],P[a]),sub(P[c],P[a])), n2=cross(sub(P[d],P[b]),sub(P[c],P[b])); add(a,n1);add(b,n1);add(c,n1);add(b,n2);add(c,n2);add(d,n2); }
      const same=(a,b)=>len(sub(P[a],P[b]))<1e-6, merge=ks=>{ const s=[0,0,0]; for(const k of ks) for(let q=0;q<3;q++) s[q]+=N[k][q]; for(const k of ks) N[k]=s.slice(); };
      if(!o.hard){ if(nu>2 && P.length && [0,H>>1,H-1].every(j=>same(j*W,j*W+nu))) for(let j=0;j<H;j++) merge([j*W,j*W+nu]);
        if(nv>2 && [0,W>>1,W-1].every(i=>same(i,nv*W+i))) for(let i=0;i<W;i++) merge([i,nv*W+i]);
        for(const j of [0,nv]) if(nu>1 && same(j*W,j*W+1) && same(j*W,j*W+(nu>>1))) merge(Array.from({length:W},(_,i)=>j*W+i)); }
      N=N.map(norm); }
    const c=hex(o.c||'#ffffff'), rr=o.r??0.7, mm=o.m??0, ch=this.charts.length, ox=this.seed()*7, oy=this.seed()*7;
    const su1=lu||1, sv1=lv||1;
    for(let j=0;j<H;j++) for(let i=0;i<W;i++){ const k=j*W+i,p=P[k],n=N[k]; G.pos.push(p[0],p[2],-p[1]); G.nor.push(n[0],n[2],-n[1]);
      const u=us?us[i]:i/nu, v=vs?vs[j]:j/nv; let t; if(o.uv) t=o.uv(u,v,i,j); else t=o.swap?[sv[j]+ox,su[i]+oy]:[su[i]+ox,sv[j]+oy]; G.uv.push(t[0],t[1]);
      const cc=o.cf?o.cf(u,v,c):c; G.col.push(cc[0],cc[1],cc[2]); G.rm.push(rr,mm); G.lm.push(su[i]/su1,sv[j]/sv1); if(o.emit) G.em.push(o.emit[0],o.emit[1],o.emit[2],GI[o.g]); else if(G.em.length||mat==='glow') G.em.push(0,0,0,0); }
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=base+j*W+i,b=a+1,cc=a+W,d=cc+1; G.idx.push(a,b,cc,b,d,cc); G.triChart.push(ch,ch); this.tris+=2; }
    const den=(o.d||1)*this.dens;
    if(o.planar){ let A=null; const c0=P[(H-1)*W], e1=norm(sub(P[0],c0)), nn=N[0], e2=cross(nn,e1); let R=1e-6; for(const p of P){ const q=sub(p,c0); R=Math.max(R,Math.abs(q[0]*e1[0]+q[1]*e1[1]+q[2]*e1[2]),Math.abs(q[0]*e2[0]+q[1]*e2[1]+q[2]*e2[2])); } const L0=G.lm.length-W*H*2; P.forEach((p,i)=>{ const q=sub(p,c0); G.lm[L0+i*2]=.5+.5*(q[0]*e1[0]+q[1]*e1[1]+q[2]*e1[2])/R; G.lm[L0+i*2+1]=.5+.5*(q[0]*e2[0]+q[1]*e2[1]+q[2]*e2[2])/R; }); lu=lv=2*R; }
    else if(nu>3) for(const j of [0,nv]) if(len(sub(P[j*W],P[j*W+(nu>>1)]))<1e-6&&len(sub(P[j*W],P[j*W+(nu>>2)]))<1e-6){ const L0=G.lm.length-W*H*2; for(let i=0;i<nu;i++) G.lm[L0+(j*W+i+(j?0:1))*2]=(i+.5)/nu; }
    this.charts.push({lu,lv,w:Math.max(2,Math.min(700,Math.ceil(lu/den)+1)),h:Math.max(2,Math.min(700,Math.ceil(lv/den)+1)),mat:G,base,n:W*H,emit:o.emit,g:o.g,ghost:o.ghost,two:o.two,flip:o.flip,avg:o.avg,pole:nu>3&&!o.planar?[0,nv].map(j=>len(sub(P[j*W],P[j*W+(nu>>1)]))<1e-6&&len(sub(P[j*W],P[j*W+(nu>>2)]))<1e-6?1:0):[0,0]});
    return ch;
  }
  // 平らな四角：角 p、辺 a、辺 b（法線は a×b）
  quad(mat,p,a,b,o={}){ return this.patch(mat,o.nu||1,o.nv||1,(u,v)=>[p[0]+a[0]*u+b[0]*v,p[1]+a[1]*u+b[1]*v,p[2]+a[2]*u+b[2]*v],o); }
  // 角を丸めた箱。skip に描かない面（'x-','z-' など）、grain=木目の向き
  box(mat,x0,x1,y0,y1,z0,z1,o={}){
    const c=[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2], h=[(x1-x0)/2,(y1-y0)/2,(z1-z0)/2], r=Math.min(o.b??0.002,h[0]*.98,h[1]*.98,h[2]*.98), seg=o.seg??(r>0.006?3:1), skip=o.skip||'';
    const F=[['x+',1,2,0,1,1],['x-',1,2,0,-1,-1],['y+',0,2,1,1,-1],['y-',0,2,1,-1,1],['z+',0,1,2,1,1],['z-',0,1,2,-1,-1]];
    const long=h.indexOf(Math.max(...h)), grain=o.grain?'xyz'.indexOf(o.grain):long;
    const ox=this.seed()*9, oy=this.seed()*9;
    for(const [nm,U,Vv,A,s,su] of F){ if(skip.includes(nm)) continue;
      const g=[]; if(r<=0) g.push([-1,0],[1,0]); else { for(let k=0;k<=seg;k++) g.push([-1,(1-k/seg)*Math.PI/4]); for(let k=0;k<=seg;k++) g.push([1,k/seg*Math.PI/4]); }
      const n=g.length-1, P=(i,j)=>{ const a=g[i],b=g[j],d=[0,0,0]; d[U]=su*a[0]*Math.tan(a[1]); d[Vv]=b[0]*Math.tan(b[1]); d[A]=s; const q=norm(d),p=[0,0,0]; p[U]=c[U]+su*a[0]*(h[U]-r)+q[U]*r; p[Vv]=c[Vv]+b[0]*(h[Vv]-r)+q[Vv]*r; p[A]=c[A]+s*(h[A]-r)+q[A]*r; return [p,q]; };
      const uvf=o.uv?o.uv(nm):(u,v,i,j)=>{ const p=P(i,j)[0]; let a=p[U],b=p[Vv]; if(grain===U) return [b+ox+A,a+oy]; if(grain===Vv) return [a+ox+A,b+oy]; return [a+ox,b*0.15+oy]; };
      this.patch(mat,n,n,(u,v,i,j)=>P(i,j)[0],{...o,n:(u,v,i,j)=>P(i,j)[1],uv:uvf}); } }
  // 回転体：prof=[[半径,高さ]…]（下から上で外向き）
  lathe(mat,prof,o={}){ const N=o.seg||24; let sm=o.smooth?spline2(prof,o.smooth):prof; const L=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t], n=sm.length; if(n>2&&!o.uv&&sm[0][0]===0&&sm[1][0]>.02) sm=[sm[0],L(sm[0],sm[1],.25),L(sm[0],sm[1],.6),...sm.slice(1)]; { const m=sm.length; if(n>2&&!o.uv&&sm[m-1][0]===0&&sm[m-2][0]>.02) sm=[...sm.slice(0,m-1),L(sm[m-2],sm[m-1],.4),L(sm[m-2],sm[m-1],.75),sm[m-1]]; }
    this.patch(mat,N,sm.length-1,(u,v,i,j)=>{ const a=u*Math.PI*2; return [Math.cos(a)*sm[j][0],Math.sin(a)*sm[j][0],sm[j][1]]; },{uv:(u,v)=>[u*2*Math.PI*Math.max(...sm.map(q=>q[0])),v*(sm[sm.length-1][1]-sm[0][1]||1)],...o}); }
  // 丸みのある四角の輪を重ねた形：rings=[[半幅x,半幅y,z,角の四角さ n, ずれx, ずれy]…]
  loft(mat,rings,o={}){ const N=o.seg||36, R=o.smooth?spline2(rings,o.smooth):rings;
    this.patch(mat,N,R.length-1,(u,v,i,j)=>{ const [a,b,z,n=2,dx=0,dy=0]=R[j], t=u*Math.PI*2, c=Math.cos(t), s=Math.sin(t), e=2/n; return [dx+a*Math.sign(c)*Math.pow(Math.abs(c),e),dy+b*Math.sign(s)*Math.pow(Math.abs(s),e),z]; },o); }
  // 管：点を通るなめらかな管
  tube(mat,pts,rad,o={}){ const P=o.straight?pts:spline2(pts,o.smooth||6), N=o.seg||8, n=P.length-1; const T=P.map((p,i)=>norm(sub(P[Math.min(n,i+1)],P[Math.max(0,i-1)])));
    let up=Math.abs(T[0][2])<0.9?[0,0,1]:[1,0,0]; const fr=[]; for(let i=0;i<=n;i++){ let s=norm(cross(up,T[i])); const w=cross(T[i],s); fr.push([s,w]); up=w; }
    const R=typeof rad==='function'?rad:()=>rad;
    this.patch(mat,N,n,(u,v,i,j)=>{ const a=u*Math.PI*2, r=R(j/n), [s,w]=fr[j], c=Math.cos(a)*r, d=Math.sin(a)*r, p=P[j]; return [p[0]+s[0]*c+w[0]*d,p[1]+s[1]*c+w[1]*d,p[2]+s[2]*c+w[2]*d]; },{d:2,...o,flip:0});
    if(o.cap!==false) for(const e of [0,n]){ const p=P[e],[s,w]=fr[e],r=R(e/n),sg=e?1:-1; this.patch(mat,N,1,(u,v)=>{ const a=sg*u*Math.PI*2,q=r*(1-v); return [p[0]+(s[0]*Math.cos(a)+w[0]*Math.sin(a))*q,p[1]+(s[1]*Math.cos(a)+w[1]*Math.sin(a))*q,p[2]+(s[2]*Math.cos(a)+w[2]*Math.sin(a))*q]; },{d:3,...o,n:()=>V.mul(T[e],e?1:-1)}); } }
  disc(mat,r,z,o={}){ const s=o.down?-1:1; this.patch(mat,o.seg||24,1,(u,v)=>{ const a=s*u*Math.PI*2,q=r*(1-v)+(o.r0||0)*v; return [Math.cos(a)*q,Math.sin(a)*q,z]; },{...(o.r0?{}:{planar:1}),...o,n:()=>[0,0,s]}); }
  // 壁：axis 方向の一定位置 c、a0..a1 × z0..z1、穴 holes=[[a0,a1,z0,z1]…]、s=表の向き(+1/-1)
  wall(mat,axis,c,a0,a1,z0,z1,s,holes=[],o={}){
    const as=[...new Set([a0,a1,...holes.flatMap(h=>[h[0],h[1]])])].filter(v=>v>=a0-1e-9&&v<=a1+1e-9).sort((p,q)=>p-q);
    for(let i=0;i<as.length-1;i++){ const L=as[i],R=as[i+1],m=(L+R)/2, hs=holes.filter(h=>h[0]<=m&&h[1]>=m).sort((p,q)=>p[2]-q[2]); let z=z0; const seg=[]; for(const h of hs){ if(h[2]>z+1e-6) seg.push([z,h[2]]); z=Math.max(z,h[3]); } if(z<z1-1e-6) seg.push([z,z1]);
      for(const [b,t] of seg){ const w=R-L,hh=t-b; let p,a; if(axis==='x'){ if(s>0){p=[c,L,b];a=[0,w,0];} else {p=[c,R,b];a=[0,-w,0];} } else { if(s>0){p=[R,c,b];a=[-w,0,0];} else {p=[L,c,b];a=[w,0,0];} }
        this.quad(mat,p,a,[0,0,hh],{uv:(u,v)=>[(axis==='x'?p[1]+a[1]*u:p[0]+a[0]*u)*1, b+hh*v],...o}); } } }
}
export function spline2(P,k){ const n=P.length, out=[], dim=P[0].length; for(let i=0;i<n-1;i++){ const a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(n-1,i+2)]; for(let j=0;j<k;j++){ const t=j/k,t2=t*t,t3=t2*t,q=[]; for(let m=0;m<dim;m++) q.push(0.5*((2*b[m])+(-a[m]+c[m])*t+(2*a[m]-5*b[m]+4*c[m]-d[m])*t2+(-a[m]+3*b[m]-3*c[m]+d[m])*t3)); out.push(q); } } out.push(P[n-1]); return out; }
// 光の画像の並べ方（棚詰め）。戻り値 [x,y,w,h,…]、入らなければ null
export function pack(charts,S,pad=2){ const o=charts.map((c,i)=>i).sort((a,b)=>charts[b].h-charts[a].h||charts[b].w-charts[a].w), out=new Array(charts.length*4);
  const sky=[[0,0,S]];   // x, y, 幅
  for(const i of o){ const w=charts[i].w+pad,h=charts[i].h+pad; let best=null; for(let k=0;k<sky.length;k++){ let x=sky[k][0]; if(x+w>S) break; let y=0,rem=w,m=k; while(rem>0&&m<sky.length){ y=Math.max(y,sky[m][1]); rem-=sky[m][2]; m++; } if(y+h>S) continue; if(!best||y<best.y) best={x,y,k}; }
    if(!best) return null; out[i*4]=best.x+1; out[i*4+1]=best.y+1; out[i*4+2]=charts[i].w; out[i*4+3]=charts[i].h;
    const nx=best.x,ne=nx+w,ns=[]; for(const s of sky){ const e=s[0]+s[2]; if(e<=nx||s[0]>=ne){ ns.push(s); continue; } if(s[0]<nx) ns.push([s[0],s[1],nx-s[0]]); if(e>ne) ns.push([ne,s[1],e-ne]); } ns.push([nx,best.y+h,w]); ns.sort((a,b)=>a[0]-b[0]);
    const mg=[]; for(const s of ns){ const l=mg[mg.length-1]; if(l&&l[1]===s[1]) l[2]+=s[2]; else mg.push(s.slice()); } sky.length=0; sky.push(...mg); }
  return out; }
