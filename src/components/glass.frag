#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform float time;
uniform float reveal;
uniform vec2 tilt;
uniform vec3 keyLight;
uniform vec3 fillLight;
uniform float lightAngle;

// Studio lights in direction space, with a bright strip inside a broad diffuser.
float panel(vec3 ray, vec3 axis, float width) {
  vec3 across = normalize(vec3(-axis.y, axis.x, 0.));
  vec2 q = vec2(dot(ray, across), dot(ray, cross(axis, across)));
  float facing = dot(ray, axis);
  if (facing <= 0.) return 0.;
  q /= max(.01, facing);
  float along = q.x / width;
  float falloff = exp(-along * along);
  return falloff * (.32 * exp(-4. * q.y*q.y)
    + 2.4 * (1.-smoothstep(.0, .14, abs(q.y))) * falloff);
}

vec3 studio(vec3 ray) {
  float angle = lightAngle + .12 * sin(time * .26) + tilt.x * .45;
  ray.xy = mat2(cos(angle),sin(angle),-sin(angle),cos(angle)) * ray.xy;
  ray.yz = mat2(cos(tilt.y*.5),sin(tilt.y*.5),-sin(tilt.y*.5),cos(tilt.y*.5)) * ray.yz;
  return keyLight * panel(ray, normalize(vec3(.95,.63,-.25)), .84)
    + fillLight * panel(ray, normalize(vec3(-.66,-.87,-.51)), 1.1);
}

float fresnel(float cosine) {
  return .04 + .96 * pow(clamp(1.-cosine,0.,1.),5.);
}

vec3 traceGlass(vec2 p) {
  float d = 1.-dot(p,p);
  if (d <= 0.) return vec3(0.);

  // Intersect in unit sphere space and evaluate normals in physical space.
  vec3 scale = vec3(1./1.95,1.,1./.34);
  vec3 hit = vec3(p,sqrt(max(0.,d)));
  vec3 normal = normalize(hit * scale);
  vec3 eye = vec3(0.,0.,-1.);
  float front = fresnel(normal.z);
  vec3 light = front * studio(reflect(eye,normal));
  vec3 ray = refract(eye,normal,1./1.51);
  vec3 throughput = vec3(1.-front);

  // Follow the transmitted ray to the rear surface and two internal reflections.
  for (int i=0; i<3; i++) {
    vec3 stepDir = ray * scale;
    float distanceToExit = -2.*dot(hit,stepDir)/dot(stepDir,stepDir);
    hit += stepDir * distanceToExit;
    normal = -normalize(hit * scale);
    vec3 outgoing = refract(ray,normal,1.51);
    // Ease into total internal reflection to avoid abrupt changes at grazing angles.
    float exitCos = -dot(outgoing,normal);
    float f = mix(1., fresnel(exitCos), smoothstep(0., .35, exitCos));
    throughput *= exp(-distanceToExit * vec3(.12,.07,.04));
    if (f < 1.) light += throughput * (1.-f) * studio(outgoing);
    throughput *= f;
    // The last bounce collapses into subpixel glints at the silhouette.
    if (i == 1) throughput *= smoothstep(.027, .065, d);
    ray = reflect(ray,normal);
  }
  light *= 5.;
  return pow(light/(1.+light),vec3(.55));
}

// Split a glint at the lower bevel and let the two paths meet at the top.
vec3 illuminate(vec3 glass, vec2 p, float d, float pixel) {
  vec2 dir = p / max(.001, length(p));
  vec2 origin = vec2(-.8, -.6);
  float arc = acos(clamp(dot(dir,origin), -1., 1.)) / 3.141593;
  float side = dot(dir,vec2(.6,-.8));
  float front = smoothstep(0., .88, reveal);
  float gap = front - arc - .08 * side;
  float body = smoothstep(-.06, .32, gap - .12 * max(d,0.));
  glass *= mix(body, 1., smoothstep(.72, 1., reveal));

  float radius = abs(d) / max(pixel, .0001);
  float line = exp(-radius * radius * .56);
  float bloom = exp(-abs(d) * 26.);
  float spark = exp(-gap * gap * 390.);
  float trail = exp(-abs(gap) * 7.) * smoothstep(-.06, .01, gap);
  vec3 tint = mix(fillLight, keyLight, .5 + .5 * side);
  float fade = smoothstep(0., .12, reveal) * (1. - smoothstep(.72,1.,reveal));
  return glass + fade * (tint * trail * (.64 * line + .13 * bloom)
    + spark * (.56 * line + .26 * bloom));
}

void main() {
  vec2 p = uv;
  p.y += .055 * p.x * cos(.22*time);
  float d = 1.-dot(p,p);
  vec2 slope = vec2(dFdx(d),dFdy(d));
  float pixel = length(slope);
  vec2 dx = dFdx(p);
  vec2 dy = dFdy(p);

  // Average across the rim where a pixel spans many reflection angles.
  vec3 rgb = vec3(0.);
  if (d > -pixel && d < .15) {
    vec2 direction = (dx * slope.x + dy * slope.y) / pixel;
    int samples = d < .025 ? 12 : 4;
    for (int i=0; i<samples; i++) {
      float offset = (float(i)+.5)/float(samples)-.5;
      rgb += traceGlass(p + direction * offset);
    }
    rgb /= float(samples);
  } else if (d > 0.) {
    rgb = traceGlass(p);
  }
  if (reveal < 1.) rgb = illuminate(rgb, p, d, pixel);
  color = vec4(rgb,max(rgb.r,max(rgb.g,rgb.b)));
}
