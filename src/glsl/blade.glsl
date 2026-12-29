varying vec2 strike;
void main(){
  float x=vUv.x,y=vUv.y,age=strike.x,e=strike.y;
  float n=fbm(vec2(x*.014-clock*3.,y*5.+age*1.78));
  float tear=smoothstep(.13,.44,n-age*age*.46);
  float edge=exp(-abs(y-.19)*74.)*5.;
  float wing=smoothstep(.07,.19,y)*exp(-max(y-.19,0.)*4.6);
  float echoes=exp(-abs(y-.58-.035*sin(x*.015+clock*5.))*123.)+.56*exp(-abs(y-.79-.062*n)*145.);
  float fibers=noise(vec2(x*.008-clock*2.,y*46.+n*1.85));
  float filigree=pow(sat(1.-abs(n-.5)*3.),4.)*wing;
  wing*=.69+.44*fibers;
  filigree+=pow(fibers,5.)*(1.-y)*smoothstep(.16,.27,y)*2.2;
  float shock=exp(-abs(y-.025-age*.068)*116.)*sat(1.-age*4.);
  vec3 c=tint*(wing*1.63+echoes*1.1+filigree*.85+shock)+vec3(1.,.96,.81)*edge+vec3(.33,.21,.19)*wing;
  gl_FragColor=vec4(c*e*mix(1.,tear,smoothstep(.02,.59,age)),(wing+echoes+shock)*e);
}
