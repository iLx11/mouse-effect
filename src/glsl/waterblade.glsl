// Advect a stretched thin sheet in stroke coordinates. The sheet tears where
// its thickness reaches zero; specular lighting rides the thinning rim.
float lace(float v,float w){
  float aa=clamp(fwidth(v)*.57,.001,.035);
  return (1.-smoothstep(max(.0,w-aa),w+aa,abs(v)))*min(1.,w/aa);
}
vec4 surge(float x,float y,float age,float power){
  vec2 uv=vec2(x*.008-clock*1.84,y*2.37+age*.86);
  float n=noise(uv*1.5+clock*.36);
  vec2 q=uv+vec2(n*.74,n*.36);
  float w=fbm(q*vec2(1.62,2.4)+clock*.42);
  float grain=noise(q*vec2(9.1,17.)+w*2.6);
  float ripple=noise(vec2(x*.0037+age,y*11.+w*1.56));
  float z=y-.49+.28*(w-.5)+.145*(n-.5)+.036*(grain-.5);
  float flank=smoothstep(-.2,.21,z);
  float width=.174+.27*n+.17*(w-.5)+.12*(grain-.5)*flank;
  float hole=smoothstep(.5,.87,w*.63+grain*.37)*(.47+age*.35);
  float film=width-abs(z)-hole-age*.124;
  float inside=smoothstep(-.014,.019,film);
  float torn=lace(film,.011)+.4*lace(film+.047,.004);
  float keel=z+.108+.03*sin(x*.016)+.08*(w-.5);
  float edge=lace(keel,.006)+.37*lace(keel+.043,.003);
  float groove=z+.18*(w-.5)+.06*(grain-.5)+.077*(ripple-.5);
  float fold=lace(groove+.055,.023)*.39+lace(groove-.133,.021)*.49;
  // Screen-space derivatives of the moving height sheet approximate a
  // reflected strip light. Broken grazing highlights, not an opaque ribbon.
  float surface=w*.54+ripple*.31+grain*.11+film*.42;
  vec2 slope=vec2(dFdx(surface),dFdy(surface))*size/vec2(1100.,620.);
  float shine=pow(sat(1.-abs(14.*dot(slope,vec2(.47,.88))-.59)),6.);
  float glass=.034+.19*sq(ripple)+.34*sq(n)*w;
  float wash=smoothstep(.22,.71,n+.22*grain-.16*age);
  float flash=inside*(fold*(.52+grain)+shine*(.28+1.3*flank)+edge*wash*1.32);
  float foam=torn*(.22+wash*1.46)+smoothstep(.61,.81,grain)*inside*flank*1.24;
  vec3 silver=mix(tint,vec3(.57,.7,1.),.37);
  vec3 color=silver*glass*inside+mix(silver,vec3(1.),.63)*(flash+foam);
  color+=vec3(.37,.20,.061)*lace(film-.022,.006)*wash;
  color+=vec3(.03,.14,.42)*lace(film+.022,.006);
  float fade=power*1.16*(1.-smoothstep(.65,1.,age))*smoothstep(.015,.13,y)*(1.-smoothstep(.85,.997,y));
  return vec4(color*fade,(inside*(surface+.18)+torn*.45+fold*.15)*fade);
}
