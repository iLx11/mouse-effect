uniform sampler2D inject;
uniform float kick;
void main(){
 vec2 p=vUv*size, q=p*.023+vec2(.39,.26)*clock;
 vec4 a=texture2D(field,vUv),i=texture2D(inject,vUv)*kick;
 vec2 curl=vec2(noise(q+vec2(0,.13))-noise(q-vec2(0,.13)),noise(q-vec2(.13,0))-noise(q+vec2(.13,0)));
 vec2 flow=a.gb*.66+curl*(236.+abs(a.a)*438.);
 vec4 b=texture2D(field,vUv-flow*stepTime/size);
 float k=min(i.r,1.);
 vec2 vel=mix(b.gb*exp(-stepTime*3.),-i.gb*174./max(.01,i.r),k);
 float heat=exp(-stepTime*3.78/(life*(.5+.5*span)));
 gl_FragColor=vec4(min(1.75,b.r*heat+i.r),vel,min(1.,b.a*heat+i.a));
}
