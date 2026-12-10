/**
 * Horizon curvature for the flat low-poly track. Vertices bend down as they
 * recede, so the straight 140-unit strip reads like a tiny toy planet instead
 * of a flat plane. Applied through `onBeforeCompile` so the standard
 * lighting/fog pipeline is kept and zero extra draw calls are added.
 */
const CURVE_STRENGTH = '0.00042';

const PROJECT_VERTEX_WITH_CURVE = `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
float langrushCurveDistance = max( 0.0, - mvPosition.z );
mvPosition.y -= langrushCurveDistance * langrushCurveDistance * ${CURVE_STRENGTH};
gl_Position = projectionMatrix * mvPosition;
`;

/** `onBeforeCompile` hook shared by every curved material. */
export function curvedWorldHook(shader: { vertexShader: string }): void {
  shader.vertexShader = shader.vertexShader.replace(
    '#include <project_vertex>',
    PROJECT_VERTEX_WITH_CURVE,
  );
}

/**
 * three's program cache key ignores `onBeforeCompile`, so a curved material
 * could otherwise share the cached shader of a flat material with the same
 * options. A distinct key keeps the two programs apart.
 */
export function curvedWorldCacheKey(): string {
  return 'langrush-curved-world';
}
