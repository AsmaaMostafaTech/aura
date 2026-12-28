import { useMemo, useRef, useEffect, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { RoomItem, RoomPalette, RoomScene } from '@shared/types';
import { Furniture, FURNITURE_BOUNDS } from './models';
import { woodTexture } from './textures';
import { MODEL_FOOTPRINT } from '@shared/constants';

export const ROOM_W = 6;
export const ROOM_D = 5;
export const ROOM_H = 2.7;

export type LightingMode = RoomPalette['lighting'];

/** Anchor height for hotspot markers per model (metres above the item origin). */
export function anchorHeight(item: Pick<RoomItem, 'modelKey' | 'scale'>) {
  const b = FURNITURE_BOUNDS[item.modelKey];
  const s = item.scale?.[1] ?? 1;
  if (item.modelKey === 'pendant') return 1.8;
  if (item.modelKey === 'rug') return 0.02;
  if (item.modelKey === 'mirror' || item.modelKey === 'art') return b.height * s * 0.55;
  return Math.min(b.height * s * 0.75, 1.6);
}

// ---------------------------------------------------------------------------
// Room shell
// ---------------------------------------------------------------------------
function Wall({ position, rotation, size, color, hideWhen }: { position: [number, number, number]; rotation: [number, number, number]; size: [number, number]; color: string; hideWhen: (cam: THREE.Vector3) => boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    if (ref.current) ref.current.visible = !hideWhen(camera.position);
  });
  return (
    <mesh ref={ref} position={position} rotation={rotation} receiveShadow>
      <planeGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.96} side={THREE.DoubleSide} />
    </mesh>
  );
}

function Window({ lighting }: { lighting: LightingMode }) {
  const night = lighting === 'night';
  const evening = lighting === 'evening';
  return (
    <group position={[4.35, 1.5, 0.012]}>
      <mesh>
        <boxGeometry args={[2.2, 1.7, 0.08]} />
        <meshStandardMaterial color="#F1EBE1" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.045]}>
        <planeGeometry args={[2.06, 1.56]} />
        <meshBasicMaterial color={night ? '#2b2f3a' : evening ? '#f1c892' : '#f7f3ea'} />
      </mesh>
      <mesh position={[0, 0, 0.05]}>
        <boxGeometry args={[0.04, 1.56, 0.02]} />
        <meshStandardMaterial color="#E3D9C8" />
      </mesh>
      <mesh position={[0, 0, 0.05]}>
        <boxGeometry args={[2.06, 0.04, 0.02]} />
        <meshStandardMaterial color="#E3D9C8" />
      </mesh>
      {/* sheer curtain */}
      <mesh position={[-1.05, -0.1, 0.2]} rotation={[0, 0.15, 0]}>
        <planeGeometry args={[0.5, 2.4]} />
        <meshStandardMaterial color="#F7F4EE" transparent opacity={0.55} side={THREE.DoubleSide} roughness={1} />
      </mesh>
      <mesh position={[1.05, -0.1, 0.2]} rotation={[0, -0.15, 0]}>
        <planeGeometry args={[0.5, 2.4]} />
        <meshStandardMaterial color="#F7F4EE" transparent opacity={0.55} side={THREE.DoubleSide} roughness={1} />
      </mesh>
    </group>
  );
}

function RoomShell({ palette, lighting, occluderRef }: { palette: RoomPalette; lighting: LightingMode; occluderRef: React.RefObject<THREE.Group | null> }) {
  const floorTex = useMemo(() => woodTexture(palette.floor, 10, palette.floorMaterial === 'walnut' ? 11 : 5), [palette.floor, palette.floorMaterial]);
  const wall = palette.wall;
  return (
    <group>
      {/* floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[ROOM_W / 2, 0, ROOM_D / 2]} receiveShadow>
        <planeGeometry args={[ROOM_W, ROOM_D]} />
        <meshStandardMaterial map={floorTex} roughness={palette.floorMaterial === 'concrete' ? 0.95 : 0.55} color={palette.floorMaterial === 'stone' || palette.floorMaterial === 'concrete' ? palette.floor : '#ffffff'} />
      </mesh>
      {/* back wall (z=0) */}
      <group ref={occluderRef as never}>
        <Wall position={[ROOM_W / 2, ROOM_H / 2, 0]} rotation={[0, 0, 0]} size={[ROOM_W, ROOM_H]} color={wall} hideWhen={(c) => c.z < 0} />
        <Wall position={[0, ROOM_H / 2, ROOM_D / 2]} rotation={[0, Math.PI / 2, 0]} size={[ROOM_D, ROOM_H]} color={palette.wallAccent} hideWhen={(c) => c.x < 0} />
        <Wall position={[ROOM_W, ROOM_H / 2, ROOM_D / 2]} rotation={[0, -Math.PI / 2, 0]} size={[ROOM_D, ROOM_H]} color={wall} hideWhen={(c) => c.x > ROOM_W} />
        <Wall position={[ROOM_W / 2, ROOM_H / 2, ROOM_D]} rotation={[0, Math.PI, 0]} size={[ROOM_W, ROOM_H]} color={palette.wallAccent} hideWhen={(c) => c.z > ROOM_D} />
      </group>
      {/* ceiling */}
      <Ceiling color={palette.ceiling} />
      {/* baseboards */}
      <mesh position={[ROOM_W / 2, 0.06, 0.015]}>
        <boxGeometry args={[ROOM_W, 0.12, 0.03]} />
        <meshStandardMaterial color={palette.trim} roughness={0.8} />
      </mesh>
      <mesh position={[0.015, 0.06, ROOM_D / 2]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[ROOM_D, 0.12, 0.03]} />
        <meshStandardMaterial color={palette.trim} roughness={0.8} />
      </mesh>
      <mesh position={[ROOM_W - 0.015, 0.06, ROOM_D / 2]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[ROOM_D, 0.12, 0.03]} />
        <meshStandardMaterial color={palette.trim} roughness={0.8} />
      </mesh>
      <Window lighting={lighting} />
    </group>
  );
}

function Ceiling({ color }: { color: string }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    if (ref.current) ref.current.visible = camera.position.y < ROOM_H - 0.05;
  });
  return (
    <mesh ref={ref} position={[ROOM_W / 2, ROOM_H, ROOM_D / 2]} rotation={[Math.PI / 2, 0, 0]}>
      <planeGeometry args={[ROOM_W, ROOM_D]} />
      <meshStandardMaterial color={color} roughness={1} side={THREE.DoubleSide} />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// Lighting moods
// ---------------------------------------------------------------------------
function MoodLighting({ lighting }: { lighting: LightingMode }) {
  const day = lighting === 'day';
  const evening = lighting === 'evening';
  return (
    <>
      <ambientLight intensity={day ? 0.9 : evening ? 0.45 : 0.22} color={day ? '#fff8ee' : '#ffe9d2'} />
      <hemisphereLight args={[day ? '#fffaf2' : '#f6dcc0', day ? '#c9bba8' : '#4a3f33', day ? 0.9 : evening ? 0.4 : 0.18]} />
      <directionalLight position={[7.5, 5.2, -1.5]} intensity={day ? 2.6 : evening ? 1.3 : 0.15} color={day ? '#fff5e6' : '#ffb877'} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.03} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-camera-near={0.5} shadow-camera-far={24} />
      <Environment resolution={128} frames={1} background={false}>
        <Lightformer form="rect" intensity={day ? 1.6 : 0.5} color="#fff7ea" position={[0, 3, -5]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={day ? 0.8 : 0.25} color="#ffe9d2" position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
      </Environment>
    </>
  );
}

// ---------------------------------------------------------------------------
// Furniture placement with picking + highlight
// ---------------------------------------------------------------------------
export interface ExplorerItem extends RoomItem {
  productSlug?: string | null;
}

function Item({ item, selected, hovered, lit, onSelect, onHover, liveZones }: { item: ExplorerItem; selected: boolean; hovered: boolean; lit: boolean; onSelect: (id: string) => void; onHover: (id: string | null) => void; liveZones?: RoomItem['zones'] }) {
  const ref = useRef<THREE.Group>(null);
  useEffect(() => {
    const g = ref.current;
    if (!g) return;
    const active = selected || hovered;
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[];
      const mats = Array.isArray(mat) ? mat : [mat];
      for (const mm of mats) {
        if (!mm.emissive) continue;
        if (mm.userData.origEmissive === undefined) {
          mm.userData.origEmissive = mm.emissive.getHex();
          mm.userData.origIntensity = mm.emissiveIntensity ?? 0;
        }
        mm.emissive.setHex(active ? 0xa58b68 : (mm.userData.origEmissive as number));
        mm.emissiveIntensity = active ? 0.22 : (mm.userData.origIntensity as number);
      }
    });
  }, [selected, hovered]);
  const clickable = !!item.productId || item.modelKey !== 'rug';
  return (
    <group
      ref={ref}
      userData={{ itemId: item.id }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (!clickable) return;
        e.stopPropagation();
        onSelect(item.id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(item.id);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = '';
      }}
    >
      <Furniture modelKey={item.modelKey} zones={liveZones ? { ...item.zones, ...liveZones } : item.zones} scale={item.scale} rotation={item.rotation} position={item.position} lit={lit} simple={item.modelKey === 'plant' || item.modelKey === 'vase'} />
    </group>
  );
}

function CameraRig({ scene, controlsRef }: { scene: RoomScene; controlsRef: React.RefObject<OrbitControlsImpl | null> }) {
  const { camera } = useThree();
  const anim = useRef<{ from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; t: number } | null>(null);
  useEffect(() => {
    anim.current = { from: camera.position.clone(), to: new THREE.Vector3(...scene.camera.position), tFrom: controlsRef.current?.target.clone() ?? new THREE.Vector3(3, 1, 2.5), tTo: new THREE.Vector3(...scene.camera.target), t: 0 };
  }, [scene, camera, controlsRef]);
  useFrame((_, dt) => {
    const a = anim.current;
    if (!a || a.t >= 1) return;
    a.t = Math.min(1, a.t + dt / 1.4);
    const k = 1 - Math.pow(1 - a.t, 3);
    camera.position.lerpVectors(a.from, a.to, k);
    if (controlsRef.current) controlsRef.current.target.lerpVectors(a.tFrom, a.tTo, k);
  });
  return null;
}

/** Projects item anchors into screen space and raycasts occluders so hidden markers fade out. */
export interface HotspotState {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  depth: number;
}

function HotspotProjector({ items, occluderRef, onTick }: { items: ExplorerItem[]; occluderRef: React.RefObject<THREE.Group | null>; onTick: (s: HotspotState[]) => void }) {
  const { camera, size } = useThree();
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const frame = useRef(0);
  const last = useRef<HotspotState[]>([]);
  useFrame(() => {
    frame.current++;
    if (frame.current % 3 !== 0) return;
    const v = new THREE.Vector3();
    const next: HotspotState[] = [];
    for (const item of items) {
      const h = anchorHeight(item);
      v.set(item.position[0], item.position[1] + h, item.position[2]).project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      const inFront = v.z < 1;
      next.push({ id: item.id, x, y, visible: inFront, depth: v.z });
    }
    // Occlusion: only every 6th projection; otherwise keep the previous visibility
    if (frame.current % 6 === 0 && occluderRef.current) {
      const dir = new THREE.Vector3();
      for (const s of next) {
        const item = items.find((i) => i.id === s.id);
        if (!item) continue;
        const target = new THREE.Vector3(item.position[0], item.position[1] + anchorHeight(item), item.position[2]);
        dir.copy(target).sub(camera.position);
        const dist = dir.length();
        dir.normalize();
        raycaster.set(camera.position, dir);
        raycaster.far = Math.max(0.1, dist - 0.2);
        const hits = raycaster.intersectObjects(occluderRef.current.children, true);
        s.visible = s.visible && hits.length === 0;
      }
    } else {
      for (const s of next) {
        const prev = last.current.find((p) => p.id === s.id);
        if (prev) s.visible = prev.visible && s.visible;
      }
    }
    last.current = next;
    onTick(next);
  });
  return null;
}

function ResetListener() {
  const controls = useThree((s) => s.controls) as { reset?: () => void } | null;
  useEffect(() => {
    const onReset = () => controls?.reset?.();
    window.addEventListener('room:reset', onReset);
    return () => window.removeEventListener('room:reset', onReset);
  }, [controls]);
  return null;
}

export function RoomCanvas({ scene, lighting, selectedId, hoveredId, onSelect, onHover, onHotspots, liveZones, autoRotate = false, children }: { scene: RoomScene; lighting: LightingMode; selectedId: string | null; hoveredId: string | null; onSelect: (id: string) => void; onHover: (id: string | null) => void; onHotspots: (s: HotspotState[]) => void; liveZones?: Record<string, RoomItem['zones']>; autoRotate?: boolean; children?: React.ReactNode }) {
  const occluderRef = useRef<THREE.Group>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const lit = lighting !== 'day';
  const items = scene.items;
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ position: scene.camera.position, fov: scene.camera.fov, near: 0.05, far: 80 }} gl={{ antialias: true, powerPreference: 'high-performance' }} onCreated={({ gl }) => {
      gl.toneMapping = THREE.ACESFilmicToneMapping;
      gl.toneMappingExposure = lighting === 'night' ? 0.9 : 1.0;
    }}>
      <MoodLighting lighting={lighting} />
      <RoomShell palette={scene.palette} lighting={lighting} occluderRef={occluderRef} />
      {items.map((item) => (
        <Item key={item.id} item={item} selected={selectedId === item.id} hovered={hoveredId === item.id} lit={lit} onSelect={onSelect} onHover={onHover} liveZones={liveZones?.[item.id]} />
      ))}
      <OrbitControls ref={controlsRef} target={scene.camera.target} enablePan={false} enableDamping dampingFactor={0.08} minDistance={1.6} maxDistance={9.5} minPolarAngle={0.35} maxPolarAngle={Math.PI / 2 - 0.02} minAzimuthAngle={-Math.PI / 2 + 0.1} maxAzimuthAngle={Math.PI / 2 - 0.1} autoRotate={autoRotate} autoRotateSpeed={0.6} makeDefault />
      <CameraRig scene={scene} controlsRef={controlsRef} />
      <ResetListener />
      <HotspotProjector items={items} occluderRef={occluderRef} onTick={onHotspots} />
      {children}
    </Canvas>
  );
}

export function footprintOf(item: Pick<RoomItem, 'modelKey' | 'scale'>) {
  const f = MODEL_FOOTPRINT[item.modelKey];
  const s = item.scale ?? [1, 1, 1];
  return { width: f.width * s[0], depth: f.depth * s[2], height: f.height * s[1] };
}
