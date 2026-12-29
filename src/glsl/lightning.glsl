varying vec4 arc;
void main(){
  float end=max(abs(vUv.x)-arc.x,0.);
  float d=length(vec2(end,vUv.y)), r=d/max(.08,arc.y);
  float along=clamp(.5+.5*vUv.x/max(.01,arc.x),.0,1.);
  float rough=.8+.32*noise(gl_FragCoord.xy*.34+clock*3.);
  float radius=arc.y*(arc.w<.5?(.68+.51*along+.25*sin(6.28*along))*rough:rough);
  float core=1.-smoothstep(max(.0,radius*.39-.45),radius*.39+.51,d);
  float overlap=exp(-end*.67);
  vec3 violet=mix(tint,vec3(.47,.018,1.),.39);
  vec3 c;
  if(arc.w<.5){
    // Keep the purple sheath out of the gold channel near the spine.
    float gold=exp(-r*1.18)*overlap;
    float corona=smoothstep(.85,2.48,r)*exp(-r*.51)*overlap;
    c=vec3(2.9,1.98,.68)*core+vec3(4.7,1.65,.22)*gold+violet*corona*2.07;
  }else{
    c=vec3(1.43,.88,1.92)*core+violet*exp(-r*.76)*overlap*2.64;
  }
  gl_FragColor=vec4(c*arc.z,arc.z*.38*exp(-r*.67)*overlap);
}
