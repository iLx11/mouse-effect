varying vec3 motif;
// Analytical antialiasing keeps the engraving legible at sub-native resolution.
float line(float d,float w){
  float a=max(fwidth(d)*.65,.002);
  return (1.-smoothstep(w-a,w+a,abs(d)))*min(1.,1.4*w/a);
}
float polygon(float r,float theta,float n){
  float seg=6.2831853/n;return r*cos(mod(theta+seg*.5,seg)-.5*seg);
}
void main(){
  vec2 p=vUv;float r=length(p), seed=motif.y;
  vec3 gold=tint+vec3(.05,.015,.002);
  vec3 ivory=mix(tint,vec3(1.,.9,.59),.76);
  if(motif.z<.5){
    vec2 q=abs(p);float l=max(q.x,q.y),v=min(q.x,q.y);
    float d=(v*(1.+l*7.)+.21*l);
    float heart=1.-smoothstep(.092,.22,d);
    float rays=exp(-v*19.-l*2.6)*(1.-l);
    float haze=exp(-4.*r)*(1.-sat(r));
    vec3 c=gold*(1.2*rays+.63*haze)+ivory*(1.8*heart)+vec3(.95)*exp(-13.*r);
    gl_FragColor=vec4(c,.2*heart)*motif.x;return;
  }
  float t=atan(p.y,p.x+.00001);
  float c=polygon(r,t,4.),b=polygon(r,t+.785398,4.);
  if(motif.z>1.5){
    float cage=line(c-.58,.018)+.62*line(b-.58,.013)+.36*line(r-.81,.016);
    gl_FragColor=vec4(gold*cage,.09*cage)*motif.x;return;
  }
  float band=line(r-.815,.009)+.56*line(r-.853,.0045)+.5*line(r-.69,.005);
  float ticks=line(sin(t*32.)*.025,.006)*smoothstep(.73,.75,r)*(1.-smoothstep(.80,.81,r));
  float tickMajor=line(sin(t*8.)*.095,.012)*smoothstep(.665,.696,r)*(1.-smoothstep(.82,.84,r));
  float spokes=line(b-.482,.006)+line(c-.482,.006);
  float flower=abs(cos(t*4.+clock*.48));
  float petal=line(r-.314-.225*flower,.007);
  float spoke=line(r-.24,.007)+line(r-.18,.006)+line(r-.57,.004);
  float arc=smoothstep(.18,.24,cos(t*3.+clock*2.1));
  float arc2=smoothstep(.25,.37,cos(t*4.-clock*1.65));
  float body=band+ticks*.83+tickMajor+spokes*.68+petal*.46+spoke*.58;
  float orbit=arc*line(r-.925,.012)+arc2*line(r-.635,.012);
  float disc=exp(-sq((r-.8)*8.))*.13+exp(-sq((r-.42)*4.))*.052;
  vec3 outLight=gold*(body+disc)+ivory*(orbit+.31*tickMajor);
  gl_FragColor=vec4(outLight,.21*body+.17*orbit)*motif.x*(1.-smoothstep(.96,1.,r));
}
