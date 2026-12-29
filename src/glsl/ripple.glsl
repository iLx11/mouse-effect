void main(){
  vec3 a=texture2D(field,vUv).rgb;
  vec2 dx=vec2(cell.x,0),dy=vec2(0,cell.y);
  vec2 g=vec2(texture2D(field,vUv+dx).r-texture2D(field,vUv-dx).r,texture2D(field,vUv+dy).r-texture2D(field,vUv-dy).r);
  float caustic=max(0.,-a.b)*3.8;
  float line=dot(g,vec2(-.69,.72));
  vec3 c=tint*(abs(a.r)*.46+length(g)*.45+caustic)+vec3(.83,.97,1.)*(pow(sat(line*5.),2.)*.62+max(0.,line)*1.36+caustic*.47);
  gl_FragColor=vec4(c,1.+a.r*2.8);
}
