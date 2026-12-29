uniform sampler2D inject;
uniform float kick;
void main(){
 vec4 old=texture2D(field,vUv);vec4 pump=texture2D(inject,vUv)*kick;
 if(old.r+old.a+pump.r<.00012 && texture2D(field,vUv-vec2(0,4.)/size).r<.00012){gl_FragColor=vec4(0);return;}
 vec2 pos=vUv*size-vec2(0,clock*105.);
 vec2 q=pos*.021;
 vec2 swirl=vec2(noise(q+clock*.83)-.5,noise(q*1.43+75.-clock*.57)-.5);
 vec2 vel=vec2(old.g,old.b)+vec2(0.,67.+153.*min(1.,old.r))+swirl*vec2(180.,252.);
 vec2 back=vUv-vel*stepTime/size;
 vec4 a=texture2D(field,back);
 a.r=max(a.r,old.r*exp(-stepTime*5.2));
 float cool=(1.28+1.12*noise(pos*.038+swirl*2.))/(life*(.56+.44*span));
 float heat=max(0.,a.r*exp(-cool*stepTime)-.07*stepTime/life);
 float fresh=pump.r*(1.+.4*swirl.x);
 vec2 inertia=mix(a.gb*exp(-4.3*stepTime),pump.gb*148./max(.001,pump.r),sat(fresh));
 float smoke=(a.a+max(0.,a.r-heat)*.77)*exp(-2.65*stepTime/life);
 gl_FragColor=vec4(min(1.75,heat+fresh),inertia,min(1.,smoke));
}
