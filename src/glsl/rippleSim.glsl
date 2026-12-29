uniform sampler2D inject;
uniform float kick,waveCoeff;
void main(){
  vec4 a=texture2D(field,vUv);float src=texture2D(inject,vUv).r*kick;
  vec2 dx=vec2(cell.x,0),dy=vec2(0,cell.y);
  float lap=texture2D(field,vUv+dx).r+texture2D(field,vUv-dx).r+texture2D(field,vUv+dy).r+texture2D(field,vUv-dy).r-4.*a.r;
  float damp=stepTime/(life*(.5+.5*span));
  float v=(a.y+waveCoeff*lap-src*.16)*exp(-2.35*damp);
  gl_FragColor=vec4((a.r+v*stepTime*120.-src*.57)*exp(-1.25*damp),v,lap,0.);
}
