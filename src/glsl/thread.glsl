varying vec2 strike;
void main(){
  float x=vUv.x*.019-clock*1.3, y=vUv.y*2.-1.;
  float d=y-.18*sin(x)-.21*sin(.66*x+strike.x*5.);
  float thread=exp(-sq(d*43.))+.44*exp(-sq((y+.18*cos(x*.89))*56.));
  float silk=exp(-abs(d)*6.)*(.14+.31*noise(vec2(x,y*3.)));
  float f=strike.y*(1.-smoothstep(.61,1.,abs(y)));
  gl_FragColor=vec4((tint*silk+mix(tint,vec3(.04,.52,1.),.53)*thread*.58)*f,silk*f*.29);
}
