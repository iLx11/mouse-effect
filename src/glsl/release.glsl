// A short pressure wave, independent of the trail. Never cover the click target.
uniform vec3 releaseMark;
void main(){
  float t=sat((clock-releaseMark.z)/.285);
  float r=length(vUv)*64.;
  float n=noise(vUv*6.+t*1.7);
  float front=16.+37.*(1.-pow(1.-t,2.))+(n-.5)*t*5.;
  float a=atan(vUv.y,vUv.x+.00001);
  float arc=.22+.78*smoothstep(-.8,.8,cos(3.*a+t*2.)+n*.42);
  float rim=exp(-sq((r-front)/1.28))*arc;
  float wake=exp(-sq((r-front+5.)/3.5))*.27*smoothstep(.3,.75,n);
  vec3 c=mix(tint,vec3(1.),.34)*rim+tint*wake;
  gl_FragColor=vec4(c*(1.-t)*(1.-t)*1.75*smoothstep(10.,17.,r),0.);
}
