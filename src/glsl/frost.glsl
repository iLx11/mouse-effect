varying vec3 motif;
void main(){
  vec2 p=vUv;
  float k=motif.y;
  if(motif.z>.5){
    vec2 q=abs(p);float g=exp(-16.*min(q.x,q.y)-3.*max(q.x,q.y))*(1.-max(q.x,q.y));
    gl_FragColor=vec4((tint+vec3(.8,1.,1.))*g*3.*motif.x,g*.12);return;
  }
  // Hexagonal prism silhouette split along oblique facet planes, not a sprite.
  float x=p.x,y=p.y;
  float top=.48+.28*k, base=-.6+.29*k;
  float slope=mix(top,top-.19,step(0.,y));
  float w=min(.92,min((1.-x)/(1.-slope),(1.+x)/(1.+base))*.92);
  float edge=w-abs(y), aa=max(fwidth(edge)*.65,.002);
  float mask=smoothstep(-aa,aa,edge);
  float spine=y-(.38*k-.24)*w-.12*(1.-x*x);
  float cap=x-.26-.48*k+abs(y)*.45+.19*y;
  float cut=y*.46+x+.29+.14*k;
  float band=.56+.44*sin(k*29.+clock*2.4);
  float facet=.075+.31*step(0.,spine)+.16*step(0.,cut);
  if(cap>0.)facet=mix(.94,.21,step(0.,spine));
  float rim=exp(-abs(edge)/(.023+aa*.55));
  float ridge=exp(-abs(spine)/(.021+aa*.38));
  float planes=exp(-abs(cap)/(.022+fwidth(cap)*.44))+.55*exp(-abs(cut)/.026);
  float chip=pow(noise(p*vec2(12.,3.)+k*70.),5.);
  float shear=pow(sat(1.-abs(x-.31*y-sin(clock*2.2+7.*k))*.98),12.);
  vec3 deep=tint*vec3(.34,.61,1.2)+vec3(.016,.036,.115);
  vec3 c=deep*(facet+.26*chip)+mix(tint,vec3(.55,1.,1.),.54)*(.17+band*.27)*step(0.,cap);
  c+=(.66*tint+.47)*(.72*rim+.52*ridge+.43*planes+shear*(.14+.67*facet));
  c+=vec3(.36,.74,1.)*pow(sat(.5+.5*x),7.);
  gl_FragColor=vec4(c,.62*facet+.23*ridge)*mask*motif.x;
}
