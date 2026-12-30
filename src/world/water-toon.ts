import * as THREE from 'three'

/** Shader de água Voronoi cel-shaded para usar em buildWater() no lugar do material plano. */
export function createVoronoiWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color('#1b4a6b') },
      uMid: { value: new THREE.Color('#2f8fb3') },
      uHighlight: { value: new THREE.Color('#a8e6f0') },
      uFoam: { value: new THREE.Color('#ffffff') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform vec3 uDeep, uMid, uHighlight, uFoam;
      varying vec3 vWorldPos;

      vec2 hash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      vec2 voronoi(vec2 x) {
        vec2 n = floor(x), f = fract(x);
        float f1 = 8.0, f2 = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = 0.5 + 0.5 * sin(uTime + 6.2831 * hash2(n + g));
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < f1) { f2 = f1; f1 = d; }
            else if (d < f2) { f2 = d; }
          }
        }
        return sqrt(vec2(f1, f2));
      }

      vec2 wave(vec2 uv) {
        float t = uTime * 0.15;
        uv += 0.12 * vec2(
          sin(uv.y * 6.0 + t) + sin(uv.y * 11.0 - t * 1.3),
          cos(uv.x * 5.0 - t) + cos(uv.x * 9.0 + t * 0.7)
        );
        return uv;
      }

      void main() {
        vec2 v = voronoi(wave(vWorldPos.xz * 0.28));
        float foam = 1.0 - smoothstep(0.04, 0.18, v.y - v.x);
        float depth = smoothstep(0.0, 1.0, v.x);
        vec3 col = uDeep;
        col = mix(col, uMid, step(0.30, depth));
        col = mix(col, uHighlight, step(0.70, depth));
        col = mix(col, uFoam, step(0.55, foam));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  })
}
