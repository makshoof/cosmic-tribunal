"use client";

import { Stars } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

const PILLARS = 18;
const RADIUS = 7.2;

function Hall({ progress, reducedMotion }: { progress: number; reducedMotion: boolean }) {
  const rig = useRef<THREE.Group>(null);
  const holograms = useRef<THREE.Group>(null);
  const throneGlow = useRef<THREE.PointLight>(null);
  const current = useRef(0);

  const pillars = useMemo(
    () =>
      Array.from({ length: PILLARS }, (_, index) => {
        const angle = (index / PILLARS) * Math.PI * 2 + Math.PI / PILLARS;
        return { position: [Math.cos(angle) * RADIUS, 2.6, Math.sin(angle) * RADIUS] as const, angle };
      }),
    [],
  );
  const cone = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#d9b46a", transparent: true, opacity: 0.045, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    [],
  );
  const blueCone = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#55b8ff", transparent: true, opacity: 0.03, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    [],
  );

  useFrame((state, delta) => {
    current.current = THREE.MathUtils.damp(current.current, progress, reducedMotion ? 8 : 1.1, delta);
    const t = current.current;
    const elapsed = reducedMotion ? 0 : state.clock.elapsedTime;
    if (rig.current) {
      // camera travels down the aisle toward the bench, then drifts gently when it arrives
      rig.current.position.z = 9 - t * 6.4;
      rig.current.position.y = 0.4 - t * 0.4;
      rig.current.rotation.y = Math.sin(t * Math.PI) * 0.1 + (t > 0.98 ? Math.sin(elapsed * 0.12) * 0.03 : 0);
    }
    if (holograms.current) {
      holograms.current.rotation.y = elapsed * 0.06;
      holograms.current.children.forEach((child, index) => {
        child.rotation.y = elapsed * (0.2 + index * 0.05);
        child.position.y = 1.7 + index * 0.18 + Math.sin(elapsed * 0.5 + index) * 0.08;
      });
    }
    if (throneGlow.current) throneGlow.current.intensity = 10 + Math.sin(elapsed * 0.7) * 1.6;
  });

  return (
    <group ref={rig}>
      {/* floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[RADIUS + 0.6, 96]} />
        <meshStandardMaterial color="#0a0e1c" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[2.6, 2.66, 128]} />
        <meshBasicMaterial color="#d9b46a" transparent opacity={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <ringGeometry args={[4.8, 4.82, 128]} />
        <meshBasicMaterial color="#d9b46a" transparent opacity={0.3} />
      </mesh>
      {/* pillars and the light that falls between them */}
      {pillars.map(({ position, angle }, index) => (
        <group key={index}>
          <mesh position={position}>
            <cylinderGeometry args={[0.12, 0.2, 5.4, 8]} />
            <meshStandardMaterial color="#161b2c" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[position[0], 5.3, position[2]]}>
            <boxGeometry args={[0.5, 0.18, 0.5]} />
            <meshStandardMaterial color="#d9b46a" metalness={0.9} roughness={0.2} emissive="#5a4720" emissiveIntensity={0.4} />
          </mesh>
          {index % 3 === 0 && (
            <mesh position={[Math.cos(angle) * (RADIUS - 1.6), 4.2, Math.sin(angle) * (RADIUS - 1.6)]} rotation={[0, 0, 0]}>
              <coneGeometry args={[1.6, 8.4, 24, 1, true]} />
              <primitive object={index % 2 === 0 ? cone : blueCone} attach="material" />
            </mesh>
          )}
        </group>
      ))}
      {/* the bench and the throne */}
      <group position={[0, 0, -4.6]}>
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[3.2, 0.9, 1.2]} />
          <meshStandardMaterial color="#0f1322" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.92, 0]}>
          <boxGeometry args={[3.3, 0.06, 1.3]} />
          <meshStandardMaterial color="#d9b46a" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0, 2.2, -0.5]}>
          <boxGeometry args={[1.6, 3.2, 0.2]} />
          <meshStandardMaterial color="#121728" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, 3.9, -0.5]}>
          <torusGeometry args={[0.9, 0.02, 8, 96]} />
          <meshBasicMaterial color="#d9b46a" />
        </mesh>
        <mesh position={[0, 3.9, -0.55]}>
          <circleGeometry args={[0.85, 64]} />
          <meshBasicMaterial color="#d9b46a" transparent opacity={0.08} blending={THREE.AdditiveBlending} />
        </mesh>
        <pointLight ref={throneGlow} position={[0, 3.6, 0.6]} intensity={10} color="#d9b46a" distance={9} decay={2} />
      </group>
      {/* floating planetary holograms */}
      <group ref={holograms}>
        {[0, 1, 2, 3, 4].map((index) => {
          const angle = (index / 5) * Math.PI * 2;
          return (
            <mesh key={index} position={[Math.cos(angle) * 3.4, 1.7 + index * 0.18, Math.sin(angle) * 3.4]}>
              <icosahedronGeometry args={[0.24 + (index % 2) * 0.08, 1]} />
              <meshBasicMaterial color={index % 2 ? "#6be8ff" : "#55b8ff"} wireframe transparent opacity={0.6} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

export default function CourtroomScene({ progress = 1, reducedMotion = false }: { progress?: number; reducedMotion?: boolean }) {
  return (
    <Canvas
      className="court-canvas"
      dpr={[1, 1.4]}
      camera={{ position: [0, 1.9, 12], fov: 48 }}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      onCreated={({ gl }) => gl.setClearColor("#050509")}
    >
      <fog attach="fog" args={["#050509", 9, 30]} />
      <ambientLight intensity={0.16} color="#8ea4c8" />
      <spotLight position={[0, 14, 3]} angle={0.5} intensity={22} color="#d9b46a" penumbra={0.9} />
      <pointLight position={[-4, 2, 3]} intensity={6} color="#55b8ff" distance={16} />
      <pointLight position={[4, 2, 3]} intensity={4} color="#8d7cff" distance={16} />
      <Stars radius={90} depth={30} count={900} factor={2.4} fade speed={reducedMotion ? 0 : 0.2} />
      <Hall progress={progress} reducedMotion={reducedMotion} />
    </Canvas>
  );
}
