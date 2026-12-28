import { useMemo, type ReactNode } from 'react';
import * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';
import type { MaterialKey, ModelKey, ZoneKey } from '@shared/types';
import { resolveZone, type ZoneMap, type MaterialPreset } from './materials';
import { marbleTexture, weaveTexture } from './textures';

export interface FurnitureProps {
  modelKey: ModelKey;
  zones?: ZoneMap;
  scale?: [number, number, number] | number;
  rotation?: number;
  position?: [number, number, number];
  lit?: boolean;
  /** Reduces draw calls for tiny props in dense scenes */
  simple?: boolean;
}

const r = (v: number) => Math.round(v * 1000) / 1000;
const lathe = (pairs: [number, number][], segments = 32) => [pairs.map(([x, y]) => new THREE.Vector2(x, y)), segments] as const;

/** Physical material bound to a customisation zone. */
export function ZoneMaterial({ zone, zones, lit, override, texture }: { zone: ZoneKey; zones?: ZoneMap; lit?: boolean; override?: { hex?: string; material?: MaterialKey }; texture?: 'marble' | 'weave' }) {
  const p = useMemo(() => resolveZone(zones, zone, override), [zones, zone, override]);
  const emissiveLit = lit && zone === 'shade';
  const tex = texture === 'marble' ? marbleTexture(p.hex) : texture === 'weave' ? weaveTexture(p.hex) : undefined;
  return (
    <meshPhysicalMaterial
      color={p.hex}
      roughness={p.roughness}
      metalness={p.metalness}
      sheen={p.sheen}
      sheenRoughness={p.sheenRoughness}
      sheenColor={p.sheenColor}
      clearcoat={p.clearcoat}
      clearcoatRoughness={p.clearcoatRoughness}
      transmission={p.transmission}
      thickness={p.thickness}
      ior={p.ior}
      emissive={emissiveLit ? p.hex : '#000000'}
      emissiveIntensity={emissiveLit ? 1.1 : 0}
      transparent={!!p.transmission && p.transmission > 0}
      opacity={p.transmission ? 0.85 : 1}
      map={tex}
      side={p.transmission ? THREE.DoubleSide : THREE.FrontSide}
    />
  );
}

function Legs({ at, height = 0.12, radius = 0.022, zones, material }: { at: [number, number][]; height?: number; radius?: number; zones?: ZoneMap; material?: 'walnut' | 'oak' | 'blackMetal' | 'brass' }) {
  return (
    <>
      {at.map(([x, z], i) => (
        <mesh key={i} position={[x, height / 2, z]} castShadow>
          <cylinderGeometry args={[radius * 0.75, radius, height, 12]} />
          <ZoneMaterial zone="legs" zones={zones} override={{ material }} />
        </mesh>
      ))}
    </>
  );
}

const pillow = (w: number, h: number, d: number, pos: [number, number, number], rot: [number, number, number], zones: ZoneMap | undefined, zone: ZoneKey = 'upholstery', override?: { hex?: string }) => (
  <RoundedBox args={[w, h, d]} radius={Math.min(w, h, d) * 0.35} smoothness={3} position={pos} rotation={rot} castShadow receiveShadow>
    <ZoneMaterial zone={zone} zones={zones} override={override} />
  </RoundedBox>
);

function Sofa({ zones }: { zones?: ZoneMap }) {
  return (
    <group>
      <Legs zones={zones} at={[[-0.95, -0.36], [0.95, -0.36], [-0.95, 0.36], [0.95, 0.36]]} />
      <RoundedBox args={[2.2, 0.26, 0.92]} radius={0.04} smoothness={3} position={[0, 0.25, 0]} castShadow receiveShadow>
        <ZoneMaterial zone="upholstery" zones={zones} />
      </RoundedBox>
      <RoundedBox args={[2.2, 0.5, 0.2]} radius={0.05} smoothness={3} position={[0, 0.6, -0.36]} castShadow receiveShadow>
        <ZoneMaterial zone="upholstery" zones={zones} />
      </RoundedBox>
      {[-1.02, 1.02].map((x) => (
        <RoundedBox key={x} args={[0.16, 0.46, 0.9]} radius={0.05} smoothness={3} position={[x, 0.58, 0]} castShadow receiveShadow>
          <ZoneMaterial zone="upholstery" zones={zones} />
        </RoundedBox>
      ))}
      {[-0.69, 0, 0.69].map((x) => (
        <group key={x}>
          {pillow(0.66, 0.17, 0.66, [x, 0.46, 0.06], [0, 0, 0], zones)}
          {pillow(0.66, 0.38, 0.14, [x, 0.66, -0.22], [-0.12, 0, 0], zones)}
        </group>
      ))}
      {pillow(0.42, 0.42, 0.14, [-0.78, 0.72, -0.12], [-0.3, 0.35, 0.1], zones, 'accent')}
      {pillow(0.42, 0.42, 0.14, [0.8, 0.72, -0.12], [-0.3, -0.3, -0.1], zones, 'accent', { hex: '#D7C8B2' })}
    </group>
  );
}

function Armchair({ zones }: { zones?: ZoneMap }) {
  const backOuter = usePhysicalProps('upholstery', zones);
  const backInner = usePhysicalProps('upholstery', zones, { hexOverride: -0.04 });
  return (
    <group>
      <mesh position={[0, 0.015, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.24, 0.03, 32]} />
        <ZoneMaterial zone="legs" zones={zones} override={{ material: 'brass' }} />
      </mesh>
      <mesh position={[0, 0.14, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.22, 12]} />
        <ZoneMaterial zone="legs" zones={zones} />
      </mesh>
      <RoundedBox args={[0.78, 0.22, 0.76]} radius={0.06} smoothness={4} position={[0, 0.35, 0.02]} castShadow receiveShadow>
        <ZoneMaterial zone="upholstery" zones={zones} />
      </RoundedBox>
      {pillow(0.62, 0.16, 0.58, [0, 0.52, 0.08], [0, 0, 0], zones)}
      <mesh position={[0, 0.66, -0.02]} rotation={[0, Math.PI, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.42, 0.42, 0.56, 32, 1, true, Math.PI * 0.0, Math.PI]} />
        <meshPhysicalMaterial side={THREE.DoubleSide} {...backOuter} />
      </mesh>
      <mesh position={[0, 0.66, -0.02]} rotation={[0, Math.PI, 0]}>
        <cylinderGeometry args={[0.43, 0.43, 0.56, 32, 1, true, Math.PI * 0.0, Math.PI]} />
        <meshPhysicalMaterial side={THREE.BackSide} {...backInner} />
      </mesh>
    </group>
  );
}

function usePhysicalProps(zone: ZoneKey, zones?: ZoneMap, o?: { hexOverride?: number }) {
  // A thin wrapper around resolveZone so plain <mesh> elements can share the zone material config.
  const p = resolveZone(zones, zone);
  const color = new THREE.Color(p.hex).offsetHSL(0, 0, o?.hexOverride ?? 0);
  return { color, roughness: p.roughness, metalness: p.metalness, sheen: p.sheen, sheenRoughness: p.sheenRoughness, sheenColor: p.sheenColor, clearcoat: p.clearcoat, clearcoatRoughness: p.clearcoatRoughness } as const;
}

function CoffeeTable({ zones }: { zones?: ZoneMap }) {
  return (
    <group>
      <mesh position={[0, 0.365, 0]} scale={[1, 1, 0.545]} castShadow receiveShadow>
        <cylinderGeometry args={[0.55, 0.55, 0.03, 48]} />
        <ZoneMaterial zone="top" zones={zones} texture="marble" />
      </mesh>
      {[[-0.38, -0.18], [0.38, -0.18], [-0.38, 0.18], [0.38, 0.18]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.175, z]} rotation={[z > 0 ? -0.1 : 0.1, 0, x > 0 ? 0.1 : -0.1]} castShadow>
          <cylinderGeometry args={[0.014, 0.022, 0.35, 12]} />
          <ZoneMaterial zone="legs" zones={zones} />
        </mesh>
      ))}
    </group>
  );
}

function SideTable({ zones }: { zones?: ZoneMap }) {
  return (
    <group>
      <mesh position={[0, 0.01, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.17, 0.02, 32]} />
        <ZoneMaterial zone="legs" zones={zones} />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.014, 0.014, 0.46, 12]} />
        <ZoneMaterial zone="legs" zones={zones} />
      </mesh>
      <mesh position={[0, 0.49, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.225, 0.225, 0.022, 48]} />
        <ZoneMaterial zone="top" zones={zones} />
      </mesh>
    </group>
  );
}

function DiningTable({ zones }: { zones?: ZoneMap }) {
  return (
    <group>
      <RoundedBox args={[1.9, 0.04, 0.95]} radius={0.012} smoothness={2} position={[0, 0.73, 0]} castShadow receiveShadow>
        <ZoneMaterial zone="top" zones={zones} />
      </RoundedBox>
      {[-0.72, 0.72].map((x) => (
        <RoundedBox key={x} args={[0.06, 0.71, 0.78]} radius={0.01} smoothness={2} position={[x, 0.355, 0]} castShadow receiveShadow>
          <ZoneMaterial zone="legs" zones={zones} />
        </RoundedBox>
      ))}
      <mesh position={[0, 0.12, 0]}>
        <boxGeometry args={[1.4, 0.05, 0.06]} />
        <ZoneMaterial zone="legs" zones={zones} />
      </mesh>
    </group>
  );
}

function DiningChair({ zones }: { zones?: ZoneMap }) {
  return (
    <group>
      <Legs zones={zones} at={[[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]} height={0.44} radius={0.018} />
      {pillow(0.46, 0.07, 0.46, [0, 0.475, 0], [0, 0, 0], zones)}
      {[-0.2, 0.2].map((x) => (
        <mesh key={x} position={[x, 0.66, -0.21]} rotation={[0.08, 0, 0]} castShadow>
          <cylinderGeometry args={[0.014, 0.016, 0.38, 10]} />
          <ZoneMaterial zone="legs" zones={zones} />
        </mesh>
      ))}
      <RoundedBox args={[0.46, 0.1, 0.04]} radius={0.015} smoothness={2} position={[0, 0.83, -0.23]} rotation={[0.08, 0, 0]} castShadow>
        <ZoneMaterial zone="legs" zones={zones} />
      </RoundedBox>
      {pillow(0.4, 0.2, 0.04, [0, 0.64, -0.19], [0.08, 0, 0], zones)}
    </group>
  );
}

function Bed({ zones, simple }: { zones?: ZoneMap; simple?: boolean }) {
  return (
    <group>
      <Legs zones={zones} at={[[-0.78, -1.0], [0.78, -1.0], [-0.78, 0.98], [0.78, 0.98]]} height={0.14} radius={0.03} />
      <RoundedBox args={[1.7, 0.2, 2.1]} radius={0.02} smoothness={2} position={[0, 0.24, 0.02]} castShadow receiveShadow>
        <ZoneMaterial zone="legs" zones={zones} />
      </RoundedBox>
      <RoundedBox args={[1.7, 0.9, 0.12]} radius={0.05} smoothness={3} position={[0, 0.6, -1.02]} castShadow receiveShadow>
        <ZoneMaterial zone="upholstery" zones={zones} />
      </RoundedBox>
      <RoundedBox args={[1.6, 0.22, 2.0]} radius={0.05} smoothness={3} position={[0, 0.45, 0.03]} castShadow receiveShadow>
        <ZoneMaterial zone="linen" zones={zones} />
      </RoundedBox>
      <RoundedBox args={[1.62, 0.09, 1.45]} radius={0.045} smoothness={3} position={[0, 0.6, 0.3]} castShadow receiveShadow>
        <ZoneMaterial zone="linen" zones={zones} override={{ hex: undefined }} />
      </RoundedBox>
      {pillow(0.66, 0.14, 0.42, [-0.4, 0.63, -0.72], [0, 0.05, 0], zones, 'linen')}
      {pillow(0.66, 0.14, 0.42, [0.4, 0.63, -0.72], [0, -0.05, 0], zones, 'linen')}
      {!simple && pillow(0.5, 0.28, 0.14, [0, 0.74, -0.55], [-0.25, 0, 0], zones, 'accent')}
    </group>
  );
}

function Nightstand({ zones }: { zones?: ZoneMap }) {
  return (
    <group>
      <Legs zones={zones} at={[[-0.21, -0.16], [0.21, -0.16], [-0.21, 0.16], [0.21, 0.16]]} height={0.12} radius={0.016} />
      <RoundedBox args={[0.5, 0.4, 0.42]} radius={0.01} smoothness={2} position={[0, 0.32, 0]} castShadow receiveShadow>
        <ZoneMaterial zone="body" zones={zones} />
      </RoundedBox>
      <mesh position={[0, 0.38, 0.215]}>
        <boxGeometry args={[0.44, 0.14, 0.012]} />
        <ZoneMaterial zone="body" zones={zones} override={{ hex: undefined }} />
      </mesh>
      <mesh position={[0, 0.2, 0.215]}>
        <boxGeometry args={[0.44, 0.2, 0.012]} />
        <ZoneMaterial zone="body" zones={zones} />
      </mesh>
      <mesh position={[0, 0.38, 0.23]}>
        <boxGeometry args={[0.1, 0.012, 0.012]} />
        <ZoneMaterial zone="legs" zones={zones} override={{ material: 'brass' }} />
      </mesh>
    </group>
  );
}

function Sideboard({ zones }: { zones?: ZoneMap }) {
  return (
    <group>
      <Legs zones={zones} at={[[-0.82, -0.17], [0.82, -0.17], [-0.82, 0.17], [0.82, 0.17]]} height={0.12} radius={0.02} />
      <RoundedBox args={[1.8, 0.6, 0.45]} radius={0.012} smoothness={2} position={[0, 0.42, 0]} castShadow receiveShadow>
        <ZoneMaterial zone="body" zones={zones} />
      </RoundedBox>
      {[-0.59, 0, 0.59].map((x) => (
        <group key={x}>
          <mesh position={[x, 0.42, 0.228]}>
            <boxGeometry args={[0.56, 0.56, 0.012]} />
            <ZoneMaterial zone="body" zones={zones} />
          </mesh>
          {Array.from({ length: 9 }).map((_, i) => (
            <mesh key={i} position={[x - 0.24 + i * 0.06, 0.42, 0.24]}>
              <boxGeometry args={[0.03, 0.56, 0.012]} />
              <ZoneMaterial zone="body" zones={zones} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function Shelf({ zones }: { zones?: ZoneMap }) {
  const books = useMemo(() => Array.from({ length: 14 }).map((_, i) => ({ x: -0.36 + i * 0.05 + (i % 3) * 0.004, h: 0.2 + ((i * 7) % 5) * 0.02, c: ['#A58B68', '#302820', '#E8DFD2', '#7E7F64', '#B98B70'][i % 5], shelf: i % 5 })), []);
  return (
    <group>
      {[-0.435, 0.435].map((x) => (
        <mesh key={x} position={[x, 0.95, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.03, 1.9, 0.35]} />
          <ZoneMaterial zone="body" zones={zones} />
        </mesh>
      ))}
      {[0.03, 0.5, 0.97, 1.44, 1.88].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.84, 0.025, 0.33]} />
          <ZoneMaterial zone="body" zones={zones} />
        </mesh>
      ))}
      {books.map((b, i) => (
        <mesh key={i} position={[b.x, [0.03, 0.5, 0.97, 1.44, 1.88][b.shelf]! + 0.0125 + b.h / 2, 0.02]} castShadow>
          <boxGeometry args={[0.035, b.h, 0.24]} />
          <meshStandardMaterial color={b.c} roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0.3, 1.1, 0]} castShadow>
        <latheGeometry args={lathe([[0, 0], [0.05, 0], [0.07, 0.08], [0.05, 0.2], [0.03, 0.24]], 24)} />
        <ZoneMaterial zone="pot" zones={zones} />
      </mesh>
    </group>
  );
}

function Desk({ zones }: { zones?: ZoneMap }) {
  return (
    <group>
      <RoundedBox args={[1.4, 0.035, 0.7]} radius={0.01} smoothness={2} position={[0, 0.73, 0]} castShadow receiveShadow>
        <ZoneMaterial zone="top" zones={zones} />
      </RoundedBox>
      {[-0.66, 0.66].map((x) => (
        <RoundedBox key={x} args={[0.04, 0.71, 0.64]} radius={0.008} smoothness={2} position={[x, 0.355, 0]} castShadow receiveShadow>
          <ZoneMaterial zone="legs" zones={zones} />
        </RoundedBox>
      ))}
      <mesh position={[0, 0.14, -0.25]}>
        <boxGeometry args={[1.3, 0.04, 0.04]} />
        <ZoneMaterial zone="legs" zones={zones} />
      </mesh>
      <RoundedBox args={[0.5, 0.11, 0.58]} radius={0.008} smoothness={2} position={[0.4, 0.655, 0]} castShadow receiveShadow>
        <ZoneMaterial zone="legs" zones={zones} />
      </RoundedBox>
    </group>
  );
}

function OfficeChair({ zones }: { zones?: ZoneMap }) {
  return (
    <group>
      {Array.from({ length: 5 }).map((_, i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <group key={i} rotation={[0, a, 0]}>
            <mesh position={[0.16, 0.05, 0]} rotation={[0, 0, 0.1]} castShadow>
              <boxGeometry args={[0.3, 0.03, 0.05]} />
              <ZoneMaterial zone="legs" zones={zones} />
            </mesh>
            <mesh position={[0.3, 0.025, 0]}>
              <sphereGeometry args={[0.025, 12, 12]} />
              <ZoneMaterial zone="legs" zones={zones} />
            </mesh>
          </group>
        );
      })}
      <mesh position={[0, 0.27, 0]}>
        <cylinderGeometry args={[0.025, 0.03, 0.42, 12]} />
        <ZoneMaterial zone="legs" zones={zones} />
      </mesh>
      {pillow(0.5, 0.09, 0.5, [0, 0.5, 0], [0, 0, 0], zones)}
      {pillow(0.48, 0.56, 0.07, [0, 0.85, -0.26], [-0.12, 0, 0], zones)}
      {[-0.27, 0.27].map((x) => (
        <group key={x}>
          <mesh position={[x, 0.62, -0.05]}>
            <boxGeometry args={[0.03, 0.2, 0.03]} />
            <ZoneMaterial zone="legs" zones={zones} />
          </mesh>
          <mesh position={[x, 0.72, 0.0]}>
            <boxGeometry args={[0.05, 0.03, 0.26]} />
            <ZoneMaterial zone="legs" zones={zones} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function FloorLamp({ zones, lit }: { zones?: ZoneMap; lit?: boolean }) {
  return (
    <group>
      <mesh position={[0, 0.012, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.15, 0.024, 32]} />
        <ZoneMaterial zone="legs" zones={zones} />
      </mesh>
      <mesh position={[0, 0.68, 0]}>
        <cylinderGeometry args={[0.011, 0.011, 1.32, 10]} />
        <ZoneMaterial zone="legs" zones={zones} />
      </mesh>
      <mesh position={[0, 1.46, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.21, 0.32, 40, 1, true]} />
        <ZoneMaterial zone="shade" zones={zones} lit={lit} />
      </mesh>
      <mesh position={[0, 1.46, 0]}>
        <cylinderGeometry args={[0.129, 0.209, 0.32, 40, 1, true]} />
        <meshPhysicalMaterial side={THREE.BackSide} color="#F7F4EE" emissive={lit ? '#FFE9C4' : '#000'} emissiveIntensity={lit ? 0.8 : 0} roughness={1} />
      </mesh>
      {lit && <pointLight position={[0, 1.4, 0]} color="#FFD9A6" intensity={6} distance={5} decay={2} castShadow={false} />}
    </group>
  );
}

function TableLamp({ zones, lit }: { zones?: ZoneMap; lit?: boolean }) {
  return (
    <group>
      <mesh position={[0, 0.15, 0]} castShadow>
        <cylinderGeometry args={[0.075, 0.095, 0.3, 32]} />
        <ZoneMaterial zone="legs" zones={zones} />
      </mesh>
      <mesh position={[0, 0.46, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.15, 0.19, 40, 1, true]} />
        <ZoneMaterial zone="shade" zones={zones} lit={lit} />
      </mesh>
      <mesh position={[0, 0.46, 0]}>
        <cylinderGeometry args={[0.099, 0.149, 0.19, 40, 1, true]} />
        <meshPhysicalMaterial side={THREE.BackSide} color="#F7F4EE" emissive={lit ? '#FFE9C4' : '#000'} emissiveIntensity={lit ? 0.8 : 0} roughness={1} />
      </mesh>
      {lit && <pointLight position={[0, 0.45, 0]} color="#FFD9A6" intensity={2.2} distance={3.2} decay={2} />}
    </group>
  );
}

function Pendant({ zones, lit }: { zones?: ZoneMap; lit?: boolean }) {
  return (
    <group>
      <mesh position={[0, 2.3, 0]}>
        <cylinderGeometry args={[0.004, 0.004, 0.8, 6]} />
        <ZoneMaterial zone="legs" zones={zones} />
      </mesh>
      <mesh position={[0, 1.82, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.22, 0.2, 40, 1, true]} />
        <ZoneMaterial zone="shade" zones={zones} lit={lit} />
      </mesh>
      <mesh position={[0, 1.82, 0]}>
        <cylinderGeometry args={[0.049, 0.219, 0.2, 40, 1, true]} />
        <meshPhysicalMaterial side={THREE.BackSide} color="#F7F4EE" emissive={lit ? '#FFE9C4' : '#000'} emissiveIntensity={lit ? 0.9 : 0} roughness={1} />
      </mesh>
      <mesh position={[0, 1.76, 0]}>
        <sphereGeometry args={[0.035, 16, 16]} />
        <meshStandardMaterial color="#FFF4E0" emissive={lit ? '#FFD9A6' : '#000'} emissiveIntensity={lit ? 2 : 0} />
      </mesh>
      {lit && <pointLight position={[0, 1.72, 0]} color="#FFD9A6" intensity={5} distance={6} decay={2} />}
    </group>
  );
}

function Rug({ zones }: { zones?: ZoneMap }) {
  return (
    <group>
      <mesh position={[0, 0.006, 0]} scale={[1, 1, 0.6923]} receiveShadow>
        <cylinderGeometry args={[1.3, 1.3, 0.012, 64]} />
        <ZoneMaterial zone="body" zones={zones} texture="weave" />
      </mesh>
      <mesh position={[0, 0.0125, 0]} scale={[1, 1, 0.6923]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.2, 1.24, 64]} />
        <meshStandardMaterial color="#A58B68" transparent opacity={0.6} />
      </mesh>
    </group>
  );
}

function Plant({ zones, simple }: { zones?: ZoneMap; simple?: boolean }) {
  const leaves = useMemo(() => Array.from({ length: simple ? 5 : 9 }).map((_, i) => ({ x: Math.cos(i * 2.4) * (0.12 + (i % 3) * 0.05), z: Math.sin(i * 2.4) * (0.12 + (i % 2) * 0.06), y: 0.95 + (i % 4) * 0.16, s: 0.14 + ((i * 3) % 4) * 0.03 })), []);
  return (
    <group>
      <mesh position={[0, 0.17, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.17, 0.13, 0.34, 32]} />
        <ZoneMaterial zone="pot" zones={zones} />
      </mesh>
      <mesh position={[0, 0.36, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.02, 32]} />
        <meshStandardMaterial color="#3b2f24" roughness={1} />
      </mesh>
      <mesh position={[0, 0.75, 0]} rotation={[0.08, 0, 0.06]} castShadow>
        <cylinderGeometry args={[0.014, 0.025, 0.8, 8]} />
        <meshStandardMaterial color="#6b5a44" roughness={0.95} />
      </mesh>
      {leaves.map((l, i) => (
        <mesh key={i} position={[l.x, l.y, l.z]} castShadow>
          <icosahedronGeometry args={[l.s, 1]} />
          <meshStandardMaterial color={i % 2 ? '#6f7a55' : '#7d8762'} roughness={0.9} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function Vase({ zones, simple }: { zones?: ZoneMap; simple?: boolean }) {
  return (
    <group>
      <mesh position={[0, 0, 0]} castShadow receiveShadow>
        <latheGeometry args={lathe([[0, 0], [0.08, 0], [0.115, 0.1], [0.1, 0.26], [0.045, 0.38], [0.055, 0.42]], 32)} />
        <ZoneMaterial zone="body" zones={zones} />
      </mesh>
      {!simple && (
        <>
          {[0.2, -0.15, 0.5].map((a, i) => (
            <mesh key={i} position={[Math.sin(a) * 0.06, 0.6, Math.cos(a) * 0.04]} rotation={[a * 0.4, 0, -a]} castShadow>
              <cylinderGeometry args={[0.003, 0.003, 0.5, 5]} />
              <meshStandardMaterial color="#b7a98c" roughness={1} />
            </mesh>
          ))}
          <mesh position={[0.04, 0.86, 0.02]}>
            <icosahedronGeometry args={[0.05, 0]} />
            <meshStandardMaterial color="#d9cfbf" roughness={1} flatShading />
          </mesh>
        </>
      )}
    </group>
  );
}

const archShape = (w: number, h: number, r: number) => {
  const shape = new THREE.Shape();
  const hw = w / 2;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, h - r);
  shape.absarc(0, h - r, hw, 0, Math.PI, false);
  shape.lineTo(-hw, 0);
  return shape;
};

function Mirror({ zones }: { zones?: ZoneMap }) {
  const { outer, inner, glass } = useMemo(() => {
    const frameShape = archShape(0.8, 1.8, 0.4);
    const hole = new THREE.Path();
    const innerShape = archShape(0.72, 1.72, 0.36);
    const pts = innerShape.getPoints(48);
    hole.moveTo(pts[0]!.x, pts[0]!.y);
    pts.slice(1).forEach((p) => hole.lineTo(p.x, p.y));
    frameShape.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(frameShape, { depth: 0.04, bevelEnabled: false });
    const glassGeo = new THREE.ShapeGeometry(innerShape, 48);
    return { outer: g, inner: innerShape, glass: glassGeo };
  }, []);
  return (
    <group>
      <mesh geometry={outer} castShadow receiveShadow position={[0, 0.9 - 0.9, 0]}>
        <ZoneMaterial zone="frame" zones={zones} />
      </mesh>
      <mesh geometry={glass} position={[0, 0.9 - 0.9 + 0.004, 0.02]}>
        <meshPhysicalMaterial color="#dfe3e6" metalness={1} roughness={0.04} envMapIntensity={1.5} />
      </mesh>
    </group>
  );
}

function Cushion({ zones }: { zones?: ZoneMap }) {
  return (
    <group rotation={[-0.2, 0, 0]} position={[0, 0.09, 0]}>
      <RoundedBox args={[0.5, 0.14, 0.5]} radius={0.06} smoothness={4} castShadow receiveShadow>
        <ZoneMaterial zone="body" zones={zones} />
      </RoundedBox>
    </group>
  );
}

function Art({ zones }: { zones?: ZoneMap }) {
  return (
    <group>
      <RoundedBox args={[1.2, 0.9, 0.035]} radius={0.005} smoothness={2} position={[0, 0.45, 0]} castShadow receiveShadow>
        <ZoneMaterial zone="frame" zones={zones} />
      </RoundedBox>
      <mesh position={[0, 0.45, 0.02]}>
        <planeGeometry args={[1.1, 0.8]} />
        <ZoneMaterial zone="body" zones={zones} />
      </mesh>
      <mesh position={[0.12, 0.52, 0.022]}>
        <circleGeometry args={[0.2, 48]} />
        <ZoneMaterial zone="accent" zones={zones} />
      </mesh>
      <mesh position={[-0.22, 0.3, 0.022]}>
        <planeGeometry args={[0.32, 0.14]} />
        <ZoneMaterial zone="accent" zones={zones} override={{ hex: '#302820' }} />
      </mesh>
    </group>
  );
}

function Bench({ zones }: { zones?: ZoneMap }) {
  return (
    <group>
      <Legs zones={zones} at={[[-0.52, -0.14], [0.52, -0.14], [-0.52, 0.14], [0.52, 0.14]]} height={0.32} radius={0.02} />
      <RoundedBox args={[1.2, 0.13, 0.4]} radius={0.05} smoothness={4} position={[0, 0.385, 0]} castShadow receiveShadow>
        <ZoneMaterial zone="upholstery" zones={zones} />
      </RoundedBox>
    </group>
  );
}

function Book() {
  return (
    <group>
      {([[0.3, 0.22, '#A58B68'], [0.26, 0.2, '#302820'], [0.28, 0.19, '#E8DFD2']] as [number, number, string][]).map(([w, d, c], i) => (
        <mesh key={i} position={[i * 0.01, 0.02 + i * 0.035, 0]} rotation={[0, i * 0.2, 0]} castShadow>
          <boxGeometry args={[w, d, 0.03]} />
          <meshStandardMaterial color={c} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function Bowl({ zones }: { zones?: ZoneMap }) {
  return (
    <group>
      <mesh position={[0, 0, 0]} castShadow receiveShadow>
        <latheGeometry args={lathe([[0, 0], [0.08, 0], [0.14, 0.05], [0.15, 0.1]], 32)} />
        <ZoneMaterial zone="body" zones={zones} />
      </mesh>
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.08, 32]} />
        <ZoneMaterial zone="body" zones={zones} />
      </mesh>
    </group>
  );
}

const MODELS: Record<ModelKey, (p: { zones?: ZoneMap; lit?: boolean; simple?: boolean }) => ReactNode> = {
  sofa: Sofa,
  armchair: Armchair,
  coffeeTable: CoffeeTable,
  sideTable: SideTable,
  diningTable: DiningTable,
  diningChair: DiningChair,
  bed: Bed,
  nightstand: Nightstand,
  sideboard: Sideboard,
  shelf: Shelf,
  desk: Desk,
  officeChair: OfficeChair,
  floorLamp: FloorLamp,
  tableLamp: TableLamp,
  pendant: Pendant,
  rug: Rug,
  plant: Plant,
  vase: Vase,
  mirror: Mirror,
  cushion: Cushion,
  art: Art,
  bench: Bench,
  book: Book,
  bowl: Bowl,
};

/** Procedural furniture instance. 1 unit = 1 metre, origin at floor centre, facing +z. */
export function Furniture({ modelKey, zones, scale, rotation = 0, position, lit, simple }: FurnitureProps) {
  const Model = MODELS[modelKey] ?? SideTable;
  const s: [number, number, number] = typeof scale === 'number' ? [scale, scale, scale] : scale ?? [1, 1, 1];
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={s}>
      <Model zones={zones} lit={lit} simple={simple} />
    </group>
  );
}

export function FurnitureBounds({ modelKey, scale }: { modelKey: ModelKey; scale?: [number, number, number] | number }) {
  const s = typeof scale === 'number' ? [scale, scale, scale] : scale ?? [1, 1, 1];
  const b = FURNITURE_BOUNDS[modelKey];
  return { width: b.width * s[0], height: b.height * s[1], depth: b.depth * s[2] };
}

export const FURNITURE_BOUNDS: Record<ModelKey, { width: number; height: number; depth: number }> = {
  sofa: { width: 2.2, height: 0.85, depth: 0.95 },
  armchair: { width: 0.9, height: 0.95, depth: 0.9 },
  coffeeTable: { width: 1.1, height: 0.4, depth: 0.6 },
  sideTable: { width: 0.45, height: 0.5, depth: 0.45 },
  diningTable: { width: 1.9, height: 0.75, depth: 0.95 },
  diningChair: { width: 0.5, height: 0.88, depth: 0.55 },
  bed: { width: 1.7, height: 1.05, depth: 2.16 },
  nightstand: { width: 0.5, height: 0.55, depth: 0.45 },
  sideboard: { width: 1.8, height: 0.72, depth: 0.46 },
  shelf: { width: 0.9, height: 1.9, depth: 0.35 },
  desk: { width: 1.4, height: 0.75, depth: 0.7 },
  officeChair: { width: 0.6, height: 1.13, depth: 0.6 },
  floorLamp: { width: 0.42, height: 1.62, depth: 0.42 },
  tableLamp: { width: 0.3, height: 0.56, depth: 0.3 },
  pendant: { width: 0.45, height: 2.7, depth: 0.45 },
  rug: { width: 2.6, height: 0.02, depth: 1.8 },
  plant: { width: 0.6, height: 1.55, depth: 0.6 },
  vase: { width: 0.26, height: 0.9, depth: 0.26 },
  mirror: { width: 0.8, height: 1.8, depth: 0.06 },
  cushion: { width: 0.5, height: 0.2, depth: 0.5 },
  art: { width: 1.2, height: 0.9, depth: 0.04 },
  bench: { width: 1.2, height: 0.45, depth: 0.4 },
  book: { width: 0.3, height: 0.12, depth: 0.22 },
  bowl: { width: 0.3, height: 0.1, depth: 0.3 },
};

export { r };
