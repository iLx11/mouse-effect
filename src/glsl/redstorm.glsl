// Multi-scale angular discharge in the local tangent frame of the fan.
float splitNoise(float q,float phase){
  vec2 p=vec2(q,phase), k=floor(p), f=fract(p);
  return mix(mix(hash(k),hash(k+vec2(1.,0.)),f.x),mix(hash(k+vec2(0.,1.)),hash(k+1.),f.x),smoothstep(.0,1.,f.y))-.5;
}
vec4 fault(float x,float y,float age,float energy){
  float t=clock*7.1;
  float q=x*.009-age*.58;
  float noise1=splitNoise(q,t*.61),noise2=splitNoise(q*3.04,t+3.);
  float zig=splitNoise(q*11.,.95*t)+.48*splitNoise(q*28.,t*1.41);
  float flow=noise1*.59+noise2*.24+zig*.08;
  float envelope=smoothstep(.06,.44,age)*.38+.54;
  vec2 p=vec2(x*.011-clock*2.47,y*3.6-flow*1.48);
  float curls=fbm(p+noise(p*1.46)*1.26);
  float shreds=noise(p*vec2(1.6,9.)+curls*6.7+vec2(-clock*3.2,0.));
  float blast=smoothstep(.33,.75,curls*.67+shreds*.33);
  vec3 color=tint*blast*(.09+.45*shreds)+vec3(.56,.058,.022)*smoothstep(.59,.82,curls);
  float glowArc=0.;
  for(int i=0;i<5;i++){
    if(detail==0 && i>2) break;
    float h=float(i), spread=(mod(h,2.)-.5)*(h*.32+.16);
    float field=flow+spread*envelope+(.26+h*.156)*splitNoise(q*1.14+19.*h,t*.82+h*35.);
    field+=.17*splitNoise(q*5.4+h*3.,t*1.1)+.072*zig*cos(h*4.);
    float d=abs(y-field);
    float w=mix(.007,.033,sq(shreds))*(i==0?1.:.52);
    float aa=clamp(fwidth(y)*.63,.004,.058);
    float intensity=(i==0?.73:.12)+blast*(i==0?1.1:.94);
    float arc=(1.-smoothstep(max(.0,w-aa),w+aa,d))*min(1.,w/aa)*intensity;
    float glow=exp(-d*24.)*intensity;
    if(i==3 || i==4) color+=vec3(.74,1.01,1.57)*arc;
    color+=vec3(2.6,1.58,.89)*arc+tint*(glow*1.78+arc);
    glowArc+=glow;
  }
  float fade=energy*(1.-smoothstep(.58,1.,abs(y)))*(1.-smoothstep(.69,1.,age));
  return vec4(color*fade,(.28*blast+.39*glowArc)*fade);
}
