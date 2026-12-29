// plant: screen centre, radius, depth group. part: angle, tier, seed, opacity.
// pose: roll, elevation, development, detachment.
attribute vec4 plant,part,pose;
uniform vec2 size;
varying vec2 vUv;
varying vec3 normalView;
varying vec4 materialInfo;

// Local frame: radial, across the petal, height above the calyx. The open
// edge is curved in both axes, so its underside is visible from the front.
vec3 blade(float s,float t,float tier,float seed,float unfurl) {
  float sepal=1.-step(-.5,tier);
  float row=max(tier,0.);
  float lengthScale=(.93-.213*row)*(.935+.135*seed);
  float wave=sin(7.6*s+seed*11.+2.2*t);
  float a=t*(1.-(.205+.023*row)*s*s+.016*wave*t+.015*sin(4.*s+seed*9.));
  float width=mix(.311-.023*row,.158,sepal)*(.88+.2*seed);
  float profile=mix(.118+.96*sin(2.53*t)*(.76+.3*t),.03+sin(t*3.10),sepal);
  float side=s*width*profile*(.39+.61*unfurl);
  float fold=(s*s*(.105-.031*sepal)+s*(.08+.079*seed)+.017*wave)*t;
  float cup=.06*a+(.57+.052*row)*a*a-.29*a*a*a*a*a*a;
  float radial=.085+lengthScale*(.84*a+.16*a*a);
  float height=.051*row+(cup*(.74+seed*.36)+fold)*(.28+.72*unfurl);
  if(sepal>.5){
    float lift=mix(.52,-.06,unfurl);
    return vec3(a*(.24+.49*unfurl),side,-.075+lift*a-.18*sin(3.14*a)*unfurl+fold*.38);
  }
  float angle=(1.-unfurl)*(1.28+.075*row)-pose.w*(.63+seed);
  vec2 rz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*vec2(radial-.085,height);
  return vec3(.056+rz.x+.055*(1.-unfurl)*a, side+.025*sin(3.2*t+seed*6.)*t, rz.y);
}

void main(){
  float s=position.x,t=uv.y, tier=part.y,seed=part.z;
  float g=pose.z,fall=pose.w;
  float bud=1.-min(1.,g*1.85);
  float grow=1.-bud*bud*bud;
  float unfurl=smoothstep(.035,1.,g);
  float theta=part.x+.108*unfurl+fall*(seed-.5)*2.;
  float c=cos(theta),d=sin(theta),cp=cos(pose.y),sp=sin(pose.y);
  mat3 orbit=mat3(c,d,0., -d,c,0., 0.,0.,1.);
  mat3 view=mat3(1.,0.,0., 0.,-sp,cp, 0.,cp,sp);
  float co=cos(pose.x),si=sin(pose.x);
  mat3 roll=mat3(co,-si,0., si,co,0., 0.,0.,1.);
  mat3 basis=roll*view*orbit;
  vec3 point,n;
  vUv=vec2(s,t);
  if(tier<2.5){
    point=blade(s,t,tier,seed,unfurl);
    vec3 along=blade(s,t+.004,tier,seed,unfurl)-point;
    vec3 across=blade(s+.004,t,tier,seed,unfurl)-point;
    n=normalize(cross(along,across));
    point.x+=fall*(.58+.57*seed);
    point.z+=.28*fall-1.23*fall*fall;
  }else if(tier<3.5){
    // A single raised cushion, not a screen-facing sprite.
    float a=uv.x*6.2831853;
    n=vec3(cos(a)*t,sin(a)*t,1.-t*t);
    point=n*vec3(.166,.166,.121)+vec3(0.,0.,.117);
  }else{
    // Bending anthers, with a wider band of geometry at the tip.
    float reach=.078+.13*seed;
    float lift=.164+.07*cos(theta*7.)+.035*seed;
    float bulb=smoothstep(.68,.86,t);
    float halfWidth=mix(.0046,.023,bulb)*(plant.w<0.?1.65:1.);
    point=vec3(.043+reach*t*t,s*halfWidth,.137+lift*t+.05*t*t);
    n=vec3(0.,s,1.);
  }
  vec3 p=basis*point*grow;
  normalView=basis*n;
  materialInfo=vec4(tier,seed,part.w,plant.z);
  // Perspective is local to each flower. Depth groups keep a clicked bloom
  // entirely in front of the trail, even when it grows at the same point.
  float w=max(.65,1.-.158*p.z);
  vec2 screen=plant.xy+vec2(p.x,-p.y)*plant.z/w;
  vec2 clip=(screen/size*2.-1.)*vec2(1.,-1.);
  gl_Position=vec4(clip,-plant.w-clamp(p.z*.22,-.33,.33),1.)*w;
}
