varying vec3 motif;
// Fluted, translucent crystal fan. Points are seeded in petal space rather
// than screen space: they move out with the veins when each layer opens.
void main(){
  vec2 p=vUv; float light=motif.x,seed=motif.y,layer=motif.z;
  vec3 ice=vec3(.24,.87,1.48), ink=mix(vec3(.018,.034,.21),tint,.35);
  if(layer< -1.5){
    float filament=exp(-abs(p.y)*4.)*(1.-smoothstep(.82,1.,abs(p.x)));
    gl_FragColor=vec4(ice*filament*light,.0); return;
  }
  if(layer<-.5){
    float d=length(p);vec2 v=abs(p);
    float sun=(exp(-d*4.)+exp(-min(v.x,v.y)*23.)*(1.-d))*max(0.,1.-d);
    gl_FragColor=vec4(mix(ice*2.,vec3(3.2,1.42,.32),step(.22,seed))*sun*light,0.);return;
  }
  if(layer>3.5){
    float r=length(p),a=atan(p.y,p.x);
    float t=mod(a,.349066)-.174533;
    float l=.568+.14*sin(7.*(a-t)+seed)+.141*cos(4.*(a-t));
    float pin=length(vec2(r-l,t*r));
    float wire=exp(-abs(t)*28.)*(1.-smoothstep(l,l+.012,r));
    vec3 core=ice*(1.36*wire+exp(-sq(r/.33))*1.41)+vec3(3.2,1.88,.95)*exp(-sq(pin/.066));
    core+=vec3(.87,1.,1.4)*smoothstep(.53,.79,noise(p*17.))*(1.-smoothstep(.24,.52,r))*2.;
    gl_FragColor=vec4(core*light,exp(-r*3.)*light);return;
  }
  float x=.5+.54*p.x,y=p.y+.07*x*sin(x*5.7+seed*7.8);
  float flute=y/(.23+.82*x)+.084*sin(x*4.8+seed*11.);
  float grain=noise(vec2(flute*11.+seed*32.,x*2.2));
  float vein=noise(vec2(flute*33.+grain*.76,x*4.3));
  float z=x+.039*sin(y*7.+seed*10.)+.022*(grain-.5)+.068*abs(y);
  float arc=sqrt(max(.0001,4.*z*(1.-z)))*(.46+.8*x);
  float d=max(max(-x,z-1.),abs(y)-arc*.95);
  float aa=clamp(fwidth(d)*.67,.009,.085);
  float mask=1.-smoothstep(-aa,aa,d);
  float rim=exp(-abs(d)/(.011+aa*.42));
  float fold=.5+.5*sin(flute*10.2+seed*4.+grain*.65+1.53*x);
  float fiber=sq(vein)*(.16+.67*fold);
  float caustic=pow(sat(fold+.23*grain-.1),7.)*(.45+.55*grain);
  vec3 petal=ink*(.29+.77*grain)+tint*(.18*layer+.47*fiber+.61*caustic);
  petal+=ice*(.06+fiber*.38+caustic*.45)*(1.-x);
  float sheen=.27+.55*fold+.32*grain;
  petal*=(.22+.84*sin(3.14159*sat(x))+.19*seed)*sheen;
  petal+=ice*caustic*pow(sat(1.-x),2.)*.58;
  petal*=.43+.57*smoothstep(.0,.14,abs(d));
  petal+=ice*rim*(.35+1.74*grain)*(.28+.72*x);
  vec2 cellP=vec2(flute*19.+seed*71.,x*23.+seed*4.);
  vec2 key=floor(cellP);
  float star=hash(key);
  float flicker=.57+.43*sin(star*243.+clock*4.1);
  vec2 loc=fract(cellP)-vec2(.5,.23+.53*hash(key+8.));
  float dust=exp(-dot(loc,loc)*24.)*smoothstep(.47,.90,star)*smoothstep(.24,.91,x);
  vec3 glint=mix(vec3(.91,1.28,2.35),vec3(2.6,.75,.13),step(.86,star)*smoothstep(.47,.91,x));
  petal+=dust*glint*(.48+1.88*flicker);
  float alpha=mask*light;
  gl_FragColor=vec4(petal*alpha,min(1.,alpha*.96));
}
