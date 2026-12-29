varying vec4 fuse;
void main(){
  float seed=fuse.z,t=fuse.w,u=vUv.x,d=abs(vUv.y);
  float hot=smoothstep(.78,.94,u)*(1.-smoothstep(.96,1.,u));
  float ash=smoothstep(.1,.44,t);
  float cuts=sin((t+seed)*186.+sin(77.*t+seed*13.)*1.4);
  float broken=mix(1.,smoothstep(-.37,.72,cuts),ash*(1.-hot));
  float taper=.067+.107*u+hot*.128;
  float wire=exp(-sq(d/taper));
  float halo=exp(-d*4.)*(1.-smoothstep(.72,1.,d));
  float light=fuse.x*pow(u,1.45)*broken*(1.-smoothstep(.958,1.,u));
  vec3 gold=mix(tint,vec3(1.,.53,.048),.31+.19*seed);
  vec3 hue=fuse.y<.42?gold:(fuse.y<.72?vec3(.96,.026,.11+.42*seed):vec3(.055,.68,1.));
  vec3 fire=hue*(wire*2.1+halo*1.82)+vec3(1.,.83,.54)*hot*wire*2.58;
  gl_FragColor=vec4(fire*light,wire*light*.12);
}
