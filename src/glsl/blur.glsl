uniform sampler2D sourceTex;
uniform vec2 strideUV;
void main(){
  vec3 sum=texture2D(sourceTex,vUv).rgb*.18;
  for(int i=1;i<=5;i++){vec2 d=strideUV*(float(i)*1.65);float w=.176*exp(-float(i*i)*.094);sum+=w*(texture2D(sourceTex,vUv-d).rgb+texture2D(sourceTex,vUv+d).rgb);}
  gl_FragColor=vec4(sum,1.);
}
