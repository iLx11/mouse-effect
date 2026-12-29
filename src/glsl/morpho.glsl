varying vec3 motif;
// Two swept wing lobes per side. Radial coordinates anchor the veins to
// the thorax, so iridescence can move without sliding the wing pattern.
void main(){
  vec2 p=vUv;
  float seed=motif.y;
  vec3 dye=mix(tint,vec3(.98,.135,.43),.43+.36*cos(seed*17.));
  vec3 ice=mix(tint,vec3(.13,.63,1.),.74);
  if(motif.z>.5){
    float d=abs(p.y+.25*sin(p.x*3.))+.86*sq(p.x);
    float m=1.-smoothstep(.38,.8,d);
    gl_FragColor=vec4(mix(dye,ice,seed)*(.62+.44*p.y)+vec3(.22)*pow(m,4.),m*.11)*m*motif.x;return;
  }
  p.x=abs(p.x);
  float r=length(p),t=atan(p.y,p.x+.0001);
  float a=abs(t+.62), b=abs(t-.56);
  float front=1.11*pow(sat(1.-sq(a/.79)),.65)*(1.-.23*sin(3.5*t+1.4));
  float back=.69*pow(sat(1.-sq(b/.73)),.51)+.32*exp(-sq((t-.91)*9.));
  float contour=max(front,back)*(.966+.034*cos(28.*t+seed));
  float d=contour-r, aa=max(.009,fwidth(d)*.55);
  float mask=smoothstep(-aa,aa,d)*smoothstep(.005,.064,p.x);
  float u=sat(r/max(.05,contour));
  float rim=exp(-sq(d/(.032+aa)));
  float veins=pow(abs(cos(10.*t-.88*r+seed*.76)),23.);
  float chains=smoothstep(.74,1.,cos(29.*t+seed))*exp(-sq((u-.82)*17.));
  float foil=.5+.5*cos(5.*r-3.*t+clock*2.6+seed*9.);
  vec3 c=mix(dye,ice,sat(.16+.55*foil+.37*t));
  c*=.31+.74*sq(u)+.37*foil;
  c=mix(c,c*.17,veins*.8);
  c+=mix(dye,vec3(1.,.83,1.),.52)*(rim*1.08+chains*1.28+.52*exp(-sq((u-.64)*20.)));
  float thorax=exp(-sq(p.x/.038)-sq(p.y/.32));
  float antenna=exp(-sq((p.x-.37*abs(p.y+.16))/.016))*smoothstep(.13,.28,-p.y)*(1.-smoothstep(.42,.57,-p.y));
  vec3 body=(.91*dye+vec3(.51))*(thorax+antenna*.7);
  gl_FragColor=vec4(c*mask+body,mask*(.31+.5*u))*motif.x;
}
