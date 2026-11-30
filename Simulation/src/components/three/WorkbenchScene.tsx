// ============================================================
// Workbench Scene — Table, Pen, Bottle, Mug, Destination
// Clean industrial look — no sci-fi glow
// ============================================================

import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Html } from '@react-three/drei';

// ---- Table ----
export const Table: React.FC = () => {
  return (
    <group position={[0, 0.25, 0]}>
      {/* Table top */}
      <mesh position={[0, 0.26, 0]} receiveShadow castShadow>
        <boxGeometry args={[1.8, 0.04, 1.0]} />
        <meshStandardMaterial color="#4a5568" metalness={0.35} roughness={0.6} />
      </mesh>
      {/* Front edge strip */}
      <mesh position={[0, 0.275, 0.49]}>
        <boxGeometry args={[1.82, 0.005, 0.02]} />
        <meshStandardMaterial color="#63b3ed" metalness={0.5} roughness={0.3} emissive="#63b3ed" emissiveIntensity={0.15} />
      </mesh>
      {/* Legs */}
      {[[-0.8, 0, -0.4], [0.8, 0, -0.4], [-0.8, 0, 0.4], [0.8, 0, 0.4]].map((pos, i) => (
        <mesh key={i} position={pos as [number, number, number]} castShadow>
          <boxGeometry args={[0.04, 0.52, 0.04]} />
          <meshStandardMaterial color="#718096" metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
};

// ---- Pen Object ----
interface PenProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  isHighlighted?: boolean;
  label?: string;
  onClick?: () => void;
}

export const PenObject: React.FC<PenProps> = ({
  position,
  rotation = [0, 0, Math.PI / 2],
  isHighlighted = false,
  label,
  onClick,
}) => {
  return (
    <group
      position={position}
      rotation={rotation}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'default';
      }}
    >
      {/* Pen body */}
      <mesh castShadow>
        <cylinderGeometry args={[0.006, 0.006, 0.16, 12]} />
        <meshStandardMaterial color="#1a237e" metalness={0.4} roughness={0.3} />
      </mesh>
      {/* Pen tip */}
      <mesh position={[0, -0.085, 0]} castShadow>
        <coneGeometry args={[0.006, 0.02, 12]} />
        <meshStandardMaterial color="#222" metalness={0.8} roughness={0.2} />
      </mesh>
      {/* Pen cap */}
      <mesh position={[0, 0.085, 0]} castShadow>
        <cylinderGeometry args={[0.007, 0.007, 0.02, 12]} />
        <meshStandardMaterial color="#0d47a1" metalness={0.5} roughness={0.3} />
      </mesh>
      {/* Pen clip */}
      <mesh position={[0.007, 0.07, 0]} castShadow>
        <boxGeometry args={[0.002, 0.04, 0.005]} />
        <meshStandardMaterial color="#444" metalness={0.8} roughness={0.2} />
      </mesh>
      {/* 3D Retinal Bounding Box */}
      {isHighlighted && (
        <group>
          <mesh>
            <boxGeometry args={[0.035, 0.19, 0.035]} />
            <meshBasicMaterial color="#ef4444" wireframe transparent opacity={0.8} />
          </mesh>
          <mesh>
            <torusGeometry args={[0.025, 0.002, 8, 24]} />
            <meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.9} />
          </mesh>
        </group>
      )}
      {label && (
        <Html position={[0, 0.12, 0]} center distanceFactor={4} occlude>
          <div style={{
            color: '#ffffff',
            fontSize: '9px',
            fontFamily: "'JetBrains Mono', monospace",
            fontWeight: 700,
            background: 'rgba(9, 9, 11, 0.92)',
            padding: '2px 7px',
            borderRadius: '2px',
            border: '1px solid #ef4444',
            boxShadow: '0 0 8px rgba(239, 68, 68, 0.3)',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}>
            {label}
          </div>
        </Html>
      )}
    </group>
  );
};

// ---- Water Bottle ----
interface BottleProps {
  position: [number, number, number];
  isHighlighted?: boolean;
  label?: string;
  onClick?: () => void;
}

export const WaterBottle: React.FC<BottleProps> = ({
  position,
  isHighlighted = false,
  label,
  onClick,
}) => {
  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'default';
      }}
    >
      <mesh position={[0, 0.07, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.035, 0.14, 16]} />
        <meshStandardMaterial color="#1565c0" metalness={0.15} roughness={0.4} transparent opacity={0.75} />
      </mesh>
      <mesh position={[0, 0.155, 0]} castShadow>
        <cylinderGeometry args={[0.015, 0.025, 0.04, 16]} />
        <meshStandardMaterial color="#1976d2" metalness={0.15} roughness={0.4} transparent opacity={0.75} />
      </mesh>
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.017, 0.017, 0.015, 16]} />
        <meshStandardMaterial color="#e0e0e0" metalness={0.5} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.028, 0.033, 0.1, 16]} />
        <meshStandardMaterial color="#42a5f5" metalness={0.05} roughness={0.5} transparent opacity={0.35} />
      </mesh>
      <mesh position={[0, 0.07, 0]}>
        <cylinderGeometry args={[0.032, 0.037, 0.04, 16]} />
        <meshStandardMaterial color="#ddd" metalness={0.05} roughness={0.8} transparent opacity={0.4} />
      </mesh>
      {/* 3D Retinal Bounding Box */}
      {isHighlighted && (
        <group position={[0, 0.10, 0]}>
          <mesh>
            <boxGeometry args={[0.08, 0.22, 0.08]} />
            <meshBasicMaterial color="#ef4444" wireframe transparent opacity={0.8} />
          </mesh>
          <mesh position={[0, -0.03, 0]}>
            <torusGeometry args={[0.05, 0.002, 8, 24]} />
            <meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.9} />
          </mesh>
        </group>
      )}
      {label && (
        <Html position={[0, 0.23, 0]} center distanceFactor={4} occlude>
          <div style={{
            color: '#ffffff',
            fontSize: '9px',
            fontFamily: "'JetBrains Mono', monospace",
            fontWeight: 700,
            background: 'rgba(9, 9, 11, 0.92)',
            padding: '2px 7px',
            borderRadius: '2px',
            border: '1px solid #ef4444',
            boxShadow: '0 0 8px rgba(239, 68, 68, 0.3)',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}>
            {label}
          </div>
        </Html>
      )}
    </group>
  );
};

// ---- Mug ----
interface MugProps {
  position: [number, number, number];
  isHighlighted?: boolean;
  label?: string;
  onClick?: () => void;
}

export const MugObject: React.FC<MugProps> = ({
  position,
  isHighlighted = false,
  label,
  onClick,
}) => {
  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'default';
      }}
    >
      <mesh position={[0, 0.04, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.03, 0.08, 16]} />
        <meshStandardMaterial color="#5d4037" metalness={0.25} roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.075, 0]}>
        <cylinderGeometry args={[0.032, 0.027, 0.01, 16]} />
        <meshStandardMaterial color="#3e2723" metalness={0.15} roughness={0.8} />
      </mesh>
      <mesh position={[0.045, 0.04, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <torusGeometry args={[0.02, 0.005, 8, 16, Math.PI]} />
        <meshStandardMaterial color="#4e342e" metalness={0.25} roughness={0.5} />
      </mesh>
      {/* 3D Retinal Bounding Box */}
      {isHighlighted && (
        <group position={[0.01, 0.045, 0]}>
          <mesh>
            <boxGeometry args={[0.095, 0.10, 0.08]} />
            <meshBasicMaterial color="#ef4444" wireframe transparent opacity={0.8} />
          </mesh>
          <mesh>
            <torusGeometry args={[0.05, 0.002, 8, 24]} />
            <meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.9} />
          </mesh>
        </group>
      )}
      {label && (
        <Html position={[0, 0.13, 0]} center distanceFactor={4} occlude>
          <div style={{
            color: '#ffffff',
            fontSize: '9px',
            fontFamily: "'JetBrains Mono', monospace",
            fontWeight: 700,
            background: 'rgba(9, 9, 11, 0.92)',
            padding: '2px 7px',
            borderRadius: '2px',
            border: '1px solid #ef4444',
            boxShadow: '0 0 8px rgba(239, 68, 68, 0.3)',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}>
            {label}
          </div>
        </Html>
      )}
    </group>
  );
};

// ---- Destination Zone ----
interface DestinationProps {
  position: [number, number, number];
  isActive?: boolean;
}

export const DestinationZone: React.FC<DestinationProps> = ({ position, isActive = false }) => {
  const ref = useRef<THREE.Mesh>(null!);

  useFrame(({ clock }) => {
    if (ref.current) {
      const mat = ref.current.material as THREE.MeshStandardMaterial;
      mat.opacity = 0.25 + Math.sin(clock.elapsedTime * 2) * 0.08;
    }
  });

  const color = isActive ? '#43a047' : '#888';

  return (
    <group position={position}>
      <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[0.06, 0.1, 32]} />
        <meshStandardMaterial color={color} transparent opacity={0.3} side={THREE.DoubleSide} />
      </mesh>
      {[0, Math.PI / 2].map((rot, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, rot]} receiveShadow>
          <planeGeometry args={[0.2, 0.002]} />
          <meshStandardMaterial color={color} transparent opacity={0.2} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <Html position={[0, 0.05, 0]} center distanceFactor={4} occlude>
        <div style={{
          color: isActive ? '#43a047' : '#666',
          fontSize: '8px',
          fontFamily: "'JetBrains Mono', monospace",
          background: 'rgba(0,0,0,0.85)',
          padding: '1px 5px',
          borderRadius: '2px',
          border: `1px solid ${isActive ? '#43a04788' : '#66666644'}`,
          whiteSpace: 'nowrap',
          pointerEvents: 'none',
        }}>
          TARGET
        </div>
      </Html>
    </group>
  );
};

// ---- Grid Floor ----
export const GridFloor: React.FC = () => {
  return (
    <group>
      <gridHelper args={[10, 40, '#2d3748', '#1a202c']} position={[0, 0, 0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]} receiveShadow>
        <planeGeometry args={[10, 10]} />
        <meshStandardMaterial color="#0f1117" metalness={0.1} roughness={0.9} />
      </mesh>
    </group>
  );
};
