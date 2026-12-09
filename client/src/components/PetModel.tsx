import { getPet } from '../game/pets';

interface PetModelProps {
  petId?: string;
}

/** Low-poly pet built only from Box / Sphere / Cylinder geometries. */
export function PetModel({ petId }: PetModelProps) {
  const { body, accent } = getPet(petId);

  return (
    <group>
      {/* Body */}
      <mesh position={[0, 0.75, 0]}>
        <boxGeometry args={[0.9, 0.7, 1.2]} />
        <meshStandardMaterial color={body} />
      </mesh>

      {/* Head */}
      <mesh position={[0, 1.15, -0.75]}>
        <boxGeometry args={[0.65, 0.6, 0.6]} />
        <meshStandardMaterial color={body} />
      </mesh>

      {/* Ears */}
      <mesh position={[-0.2, 1.55, -0.75]}>
        <boxGeometry args={[0.15, 0.3, 0.12]} />
        <meshStandardMaterial color={accent} />
      </mesh>
      <mesh position={[0.2, 1.55, -0.75]}>
        <boxGeometry args={[0.15, 0.3, 0.12]} />
        <meshStandardMaterial color={accent} />
      </mesh>

      {/* Eyes */}
      <mesh position={[-0.18, 1.2, -1.12]}>
        <sphereGeometry args={[0.08, 12, 12]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.18, 1.2, -1.12]}>
        <sphereGeometry args={[0.08, 12, 12]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>

      {/* Legs */}
      {[-0.3, 0.3].map((x) =>
        [-0.35, 0.35].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.25, z]}>
            <boxGeometry args={[0.16, 0.5, 0.16]} />
            <meshStandardMaterial color={accent} />
          </mesh>
        )),
      )}

      {/* Tail */}
      <mesh position={[0, 1, 0.72]} rotation={[0.8, 0, 0]}>
        <cylinderGeometry args={[0.07, 0.1, 0.55, 8]} />
        <meshStandardMaterial color={accent} />
      </mesh>
    </group>
  );
}
