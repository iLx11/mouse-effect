uniform sampler2D inject;
uniform float kick,waveCoeff;
void main(){
 vec4 c=texture2D(field,vUv),src=texture2D(inject,vUv)*kick;
 float lap=texture2D(field,vUv+vec2(cell.x,0)).r+texture2D(field,vUv-vec2(cell.x,0)).r+texture2D(field,vUv+vec2(0,cell.y)).r+texture2D(field,vUv-vec2(0,cell.y)).r-4.*c.r;
 float loss=stepTime/(life*(.5+.5*span));
 float vel=(c.g+waveCoeff*lap-.24*src.r)*exp(-3.6*loss);
 float h=(c.r+vel*stepTime*120.-.75*src.r)*exp(-1.3*loss);
 gl_FragColor=vec4(clamp(h,-4.,4.),clamp(vel,-1.,1.),min(1.,c.b*exp(-6.*loss)+src.g*.9),lap);
}

