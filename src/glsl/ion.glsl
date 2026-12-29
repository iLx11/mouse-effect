varying vec2 strike;
void main(){
  float x=vUv.x*.021-clock*1.32,y=vUv.y*2.-1.,age=strike.x;
  vec2 uv=vec2(x,y*2.+age*3.2);
  float cloud=fbm(uv+noise(uv*1.6)*1.5);
  float grit=noise(uv*vec2(7.,8.)+cloud*5.);
  float haze=smoothstep(.21,.83,cloud+.23*(grit-.5));
  float field=1.-smoothstep(.03,.83,abs(y-.49*(cloud-.5)));
  float edge=y+.41*sin(.59*x+cloud*4.5)+.21*(grit-.47);
  float flash=exp(-abs(edge)*28.)*smoothstep(.33,.86,grit+cloud*.3);
  float fade=field*strike.y;
  vec3 ion=mix(tint,vec3(.67,.048,.64),.29);
  gl_FragColor=vec4((ion*haze*(.48+.31*grit)+vec3(1.1,.74,1.33)*flash)*fade,.59*fade*haze);
}
