varying vec3 motif;

void main(){
  vec2 p=vUv;
  float fade=motif.x,seed=motif.y;
  vec3 ice=vec3(.23,1.13,1.74);
  if(motif.z< -1.5){
    float t=.5+.5*p.x;
    float x=p.y-.16*sin(t*3.14159)*cos(7.*seed+2.*t);
    float aa=max(.005,fwidth(x)*.55);
    float width=.038+.195*t*t*t+.019*exp(-20.*t);
    float stem=1.-smoothstep(width-aa,width+aa,abs(x));
    float shine=exp(-sq((x+.39*width)/(.46*width+aa)));
    vec3 gradient=mix(vec3(.016,.22,.21),mix(tint,ice,.51),t);
    vec3 color=gradient*(.34+1.24*shine)*stem;
    // Two folded leaves branching from the same living stem.
    float side=step(0.,x), z=sat((t-.145-side*.107)*2.35);
    float leaf=sin(z*3.14159), mid=z*(.92-.13*side)+.112*leaf;
    float across=abs(x)-mid;
    float shape=leaf*(1.-smoothstep(.18*leaf,.18*leaf+aa,abs(across)));
    color+=mix(vec3(.009,.111,.147),ice*.57,z)*shape*(.32+.51*step(0.,across)+.92*exp(-abs(across)*38.));
    float reach=1.-smoothstep(.01,.16+.047*side,t);
    float roots=abs(x)-(.46+.21*side+.064*sin(36.*t+seed*11.))*reach;
    color+=mix(ice,tint,.41)*(.34*exp(-abs(roots)*28.)+.21*exp(-abs(roots-.29*reach)*37.))*reach;
    color+=ice*.82*exp(-abs(x)*12.-t*9.);
    fade*=smoothstep(0.,.069,t);
    gl_FragColor=vec4(color*fade,(stem+shape*(1.-stem))*.56*fade);return;
  }
  if(motif.z<-.5){
    float d=length(p);vec2 v=abs(p);
    float sun=(exp(-d*4.)+exp(-min(v.x,v.y)*23.)*(1.-d))*max(0.,1.-d);
    gl_FragColor=vec4(mix(ice*2.,vec3(3.2,1.42,.32),step(.22,seed))*sun*fade,0.);return;
  }
  float t=.5+.5*p.x, h=.84*sqrt(max(0.,1.-p.x*p.x))*(.53+.59*t);
  float x=p.y+.16*sin(4.1*t+seed*8.);
  float edge=abs(x)-h;
  float aa=max(.02,.55*fwidth(edge));
  float alpha=(1.-smoothstep(-aa,aa,edge))*fade;
  vec3 silk=mix(tint*.45,ice,.63*t*t)*(.42+.64*smoothstep(-.1,.1,x));
  gl_FragColor=vec4((silk+ice*.7*exp(-abs(edge)*13.))*alpha,alpha);
}
