#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform float time;
uniform vec2 tilt;

float bell(float x) {
  return exp(-x*x);
}

void main() {
  float wave = sin(time * .24);
  vec2 p = uv;
  p.y = p.y * (1. - .045 * wave) + p.x * .07 * cos(time * .24);
  float r = length(p);
  vec2 dir = p / max(.001, r);
  float aa = max(fwidth(r), .001);
  float d = 1. - r;

  // Orthographic view of a flattened glass ellipsoid.
  vec3 n = normalize(vec3(p * vec2(.24,.42), sqrt(max(0., 1.-r*r))));
  vec3 ray = vec3(0.,0.,-1.);
  vec3 reflected = reflect(ray,n);
  vec3 transmitted = refract(ray,n,1./1.51);
  float fresnel = .04 + .96 * pow(1.-n.z,5.);
  float angle = .53 + tilt.x * .52 + .13 * sin(time * .32);
  vec2 light = vec2(cos(angle),sin(angle));
  float exposure = pow(abs(dot(dir,light)), 3.5);
  float inside = smoothstep(-aa,aa,d);

  vec3 ice = vec3(.53,.68,1.);
  vec3 amber = vec3(1.,.52,.23);
  float softbox = pow(abs(dot(reflected.xy,light)),4.);
  vec3 glow = ice * (.24 * softbox + .35 * fresnel) * inside;
  glow += vec3(.93,.95,1.) * .68 * exp(-abs(d)*31.);
  glow += amber * (.39 * bell((d+.004)/(.005+aa)) + .13 * bell((d+.012)/.032));
  glow += ice * .075 * bell(d/.13);

  // The rear bevel shifts relative to the front as the glass tilts.
  vec2 back = p + transmitted.xy * .11;
  back.y += (.17 + tilt.y*.19 + wave*.09) * back.x;
  float edge = length(back) - .91;
  vec3 caustic = ice * (.32 * bell((edge+.018)/.035) + .13 * bell(edge/.095));
  caustic += vec3(.65,.83,1.) * .53 * bell(edge/(.005+aa));
  caustic += amber * .28 * bell((edge-.009)/.013);
  glow += caustic * smoothstep(.0,.045,d);
  glow *= exposure;
  color = vec4(glow, max(glow.r,max(glow.g,glow.b)));
}
