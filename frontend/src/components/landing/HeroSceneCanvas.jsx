import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import * as THREE from 'three';

function readColor(name, fallback) {
  if (typeof window === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function CodeNetwork({ reduced }) {
  const group = useRef();

  const { nodes, links } = useMemo(() => {
    const points = [];
    const count = 34;
    for (let i = 0; i < count; i += 1) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const radius = 2.45 + (i % 4) * 0.12;
      points.push(new THREE.Vector3(
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.sin(theta)
      ));
    }
    const segments = [];
    points.forEach((point, index) => {
      points.forEach((other, otherIndex) => {
        if (otherIndex <= index) return;
        if (point.distanceTo(other) < 1.55) segments.push(point, other);
      });
    });
    return { nodes: points, links: segments };
  }, []);

  const positions = useMemo(() => {
    const array = new Float32Array(nodes.length * 3);
    nodes.forEach((node, index) => node.toArray(array, index * 3));
    return array;
  }, [nodes]);

  const linePositions = useMemo(() => {
    const array = new Float32Array(links.length * 3);
    links.forEach((node, index) => node.toArray(array, index * 3));
    return array;
  }, [links]);

  useFrame((state, delta) => {
    if (!group.current || reduced) return;
    group.current.rotation.y += delta * 0.09;
    group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, state.pointer.y * 0.18, 0.04);
    group.current.rotation.z = THREE.MathUtils.lerp(group.current.rotation.z, state.pointer.x * -0.12, 0.04);
  });

  const violet = readColor('--cm-violet', '#8b35ff');
  const cyan = readColor('--cm-cyan', '#00e5ff');

  return (
    <Float speed={reduced ? 0 : 1.1} rotationIntensity={reduced ? 0 : 0.18} floatIntensity={reduced ? 0 : 0.34}>
      <group ref={group}>
        <mesh>
          <icosahedronGeometry args={[2.35, 1]} />
          <meshBasicMaterial color={violet} wireframe transparent opacity={0.18} />
        </mesh>
        <lineSegments>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[linePositions, 3]} />
          </bufferGeometry>
          <lineBasicMaterial color={cyan} transparent opacity={0.28} />
        </lineSegments>
        <points>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          </bufferGeometry>
          <pointsMaterial color={violet} size={0.085} sizeAttenuation transparent opacity={0.95} />
        </points>
        <mesh>
          <sphereGeometry args={[0.42, 24, 24]} />
          <meshBasicMaterial color={cyan} transparent opacity={0.16} />
        </mesh>
        <pointLight position={[4, 4, 5]} color={cyan} intensity={2.2} />
      </group>
    </Float>
  );
}

export default function HeroSceneCanvas({ reduced = false }) {
  return (
    <Canvas
      dpr={[1, 1.6]}
      camera={{ position: [0, 0, 6.6], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      frameloop={reduced ? 'demand' : 'always'}
      style={{ background: 'transparent' }}
    >
      <CodeNetwork reduced={reduced} />
    </Canvas>
  );
}
