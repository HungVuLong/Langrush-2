import { getMatcap } from '../game/matcaps';
import { getPet } from '../game/pets';

interface PetModelProps {
  petId?: string;
}

/**
 * Low-poly pet built only from Box / Sphere / Cylinder geometries.
 * MatCap materials keep the shading to a single texture lookup per pixel, so
 * lights can stay few and dynamic shadows stay off.
 */
export function PetModel({ petId }: PetModelProps) {
  const { body, accent } = getPet(petId);
  const bodyMatcap = getMatcap(body);
  const accentMatcap = getMatcap(accent);

  return (
    <group>
      {/* Body */}
      <mesh position={[0, 0.75, 0]} castShadow={false} receiveShadow={false}>
        <boxGeometry args={[0.9, 0.7, 1.2]} />
        <meshMatcapMaterial matcap={bodyMatcap} />
      </mesh>

      {/* Head */}
      <mesh position={[0, 1.15, -0.75]} castShadow={false} receiveShadow={false}>
        <boxGeometry args={[0.65, 0.6, 0.6]} />
        <meshMatcapMaterial matcap={bodyMatcap} />
      </mesh>

      {/* Ears */}
      <mesh position={[-0.2, 1.55, -0.75]} castShadow={false}>
        <boxGeometry args={[0.15, 0.3, 0.12]} />
        <meshMatcapMaterial matcap={accentMatcap} />
      </mesh>
      <mesh position={[0.2, 1.55, -0.75]} castShadow={false}>
        <boxGeometry args={[0.15, 0.3, 0.12]} />
        <meshMatcapMaterial matcap={accentMatcap} />
      </mesh>

      {/* Eyes */}
      <mesh position={[-0.18, 1.2, -1.12]} castShadow={false}>
        <sphereGeometry args={[0.08, 10, 10]} />
        <meshBasicMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.18, 1.2, -1.12]} castShadow={false}>
        <sphereGeometry args={[0.08, 10, 10]} />
        <meshBasicMaterial color="#0f172a" />
      </mesh>

      {/* Legs */}
      {[-0.3, 0.3].map((x) =>
        [-0.35, 0.35].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.25, z]} castShadow={false}>
            <boxGeometry args={[0.16, 0.5, 0.16]} />
            <meshMatcapMaterial matcap={accentMatcap} />
          </mesh>
        )),
      )}

      {/* Tail */}
      <mesh position={[0, 1, 0.72]} rotation={[0.8, 0, 0]} castShadow={false}>
        <cylinderGeometry args={[0.07, 0.1, 0.55, 8]} />
        <meshMatcapMaterial matcap={accentMatcap} />
      </mesh>
    </group>
  );
}
