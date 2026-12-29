// Distance, not frame number, parameterizes the moving fibers.
varying vec2 strike;
float filament(float d,float width){
  float px=max(.004,fwidth(d)*.53);
  return exp(-sq(d/(width+px)))*width/(width+px);
}
void main(){
  float x=vUv.x,y=vUv.y*2.-1.,t=strike.x;
  float u=x*.019-clock*3.4;
  float fade=(1.-smoothstep(.72,1.,abs(y)))*strike.y;
  vec3 c;float a;
  if(mode==6){
    // Broken ice crust, with a turbulent sub-surface and fissures.
    vec2 q=vec2(x*.035-clock*.34,y*2.9+t*1.5);
    float n=noise(q+noise(q*1.6)*1.8);
    float ice=exp(-abs(y)*(4.+3.*n))*(.2+.75*n);
    float cracks=filament(y+(noise(q*1.6)-.5)*.32,.032)*(1.4-n);
    float fog=exp(-sq(y*2.1))*smoothstep(.19,.97,n)*.4;
    c=tint*(ice+fog+cracks*.7)+vec3(.35,.82,1.)*cracks*.5;
    a=ice*.9+cracks*.36;
  }else if(mode==7){
    float orbit=.36*sin(u*.74+t*3.6);
    float center=filament(y,.018), band=filament(y-orbit,.012)+filament(y+orbit,.012);
    float dash=smoothstep(-.72,.46,cos(x*.102-clock*11.));
    float veil=exp(-abs(y)*5.)*(.08+noise(vec2(u*.42,y*3.))*.15);
    c=tint*(veil+band*(.57+.82*dash))+vec3(1.,.83,.49)*center*1.75;
    a=.17*band+.38*center+veil;
  }else{
    // A pair of crossing silk folds, warm at one edge and cool at the other.
    float w=.22+.29*sq(cos(.54*u));
    float l=y-.38*sin(u*.69+t*4.3),r=y+.33*sin(u*.83+1.74);
    float f=noise(vec2(x*.019+t*1.5,y*4.2-t*2.));
    float hem=filament(l-.48*w,.018)+filament(r+.28*w,.014);
    float thread=filament(l+.09*sin(u*2.3),.01)*f;
    float cloth=exp(-sq(l/w*1.35))*(.065+.29*sq(f)) + exp(-abs(r)*10.)*.22;
    vec3 dye=mix(tint,vec3(.085,.39,.98),.53+.45*sin(u*.51));
    c=dye*(cloth*1.8+hem*(.76+f))+mix(tint,vec3(1.,.41,.59),.53)*(thread*1.8+filament(l,.036));
    a=cloth*.8+hem*.16;
  }
  gl_FragColor=vec4(c,a)*fade;
}
