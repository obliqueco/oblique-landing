#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform float time;
uniform vec2 tilt;

// Studio lights in direction space, with a bright strip inside a broad diffuser.
float panel(vec3 ray, vec3 axis, float width) {
  vec3 across = normalize(vec3(-axis.y, axis.x, 0.));
  vec2 q = vec2(dot(ray, across), dot(ray, cross(axis, across)));
  q /= max(.01, dot(ray, axis));
  float along = q.x / width;
  float falloff = exp(-along * along);
  return falloff * (.32 * exp(-4. * q.y*q.y)
    + 2.4 * (1.-smoothstep(.0, .14, abs(q.y))) * falloff);
}

vec3 studio(vec3 ray) {
  float angle = .12 * sin(time * .26) + tilt.x * .45;
  ray.xy = mat2(cos(angle),sin(angle),-sin(angle),cos(angle)) * ray.xy;
  ray.yz = mat2(cos(tilt.y*.5),sin(tilt.y*.5),-sin(tilt.y*.5),cos(tilt.y*.5)) * ray.yz;
  return vec3(1.,.88,.75) * panel(ray, normalize(vec3(.95,.63,-.25)), .84)
    + vec3(.64,.79,1.) * panel(ray, normalize(vec3(-.66,-.87,-.51)), 1.1);
}

float fresnel(float cosine) {
  return .04 + .96 * pow(clamp(1.-cosine,0.,1.),5.);
}

void main() {
  vec2 p = uv;
  p.y += .055 * p.x * cos(.22*time);
  float d = 1.-dot(p,p);
  float aa = fwidth(d);
  if (d < -aa) {
    color = vec4(0.);
    return;
  }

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
    float f = fresnel(-dot(outgoing,normal));
    throughput *= exp(-distanceToExit * vec3(.12,.07,.04));
    if (f < 1.) light += throughput * (1.-f) * studio(outgoing);
    throughput *= f;
    ray = reflect(ray,normal);
  }
  light *= 5.;
  vec3 rgb = pow(light/(1.+light),vec3(.55)) * smoothstep(0.,2.*aa,d);
  color = vec4(rgb,max(rgb.r,max(rgb.g,rgb.b)));
}
