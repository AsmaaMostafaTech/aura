import { Suspense, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { RotateCcw, Maximize2, Pause, Play, Move3d } from 'lucide-react';
import type { ModelKey, ZoneKey } from '@shared/types';
import { Furniture, FURNITURE_BOUNDS } from './models';
import type { ZoneMap } from './materials';
import { supportsWebGL } from './textures';
import { cn } from '@/lib/utils';
import { Tip } from '@/components/ui/primitives';

export interface Product3DViewerProps {
  modelKey: ModelKey;
  zones?: ZoneMap;
  scale?: [number, number, number];
  className?: string;
  lit?: boolean;
  /** Hides the chrome (used when embedded in the planner preview) */
  bare?: boolean;
  onReady?: () => void;
}

export function is3DSupported() {
  return supportsWebGL();
}

/** Interactive 3D studio: orbit, zoom, turntable, with live material zones. */
export function Product3DViewer({ modelKey, zones, scale, className, lit, bare }: Product3DViewerProps) {
  const bounds = FURNITURE_BOUNDS[modelKey];
  const s = scale ?? [1, 1, 1];
  const height = bounds.height * s[1];
  const width = Math.max(bounds.width * s[0], bounds.depth * s[2]);
  const [autoRotate, setAutoRotate] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const target = useMemo<[number, number, number]>(() => [0, height / 2, 0], [height]);
  const distance = Math.max(1.6, width * 1.9 + height * 0.6);

  if (!supportsWebGL()) return null;

  return (
    <div className={cn('relative h-full w-full bg-gradient-to-b from-surface-2/70 to-canvas', expanded && 'fixed inset-0 z-[75] bg-canvas', className)}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [distance * 0.9, height * 0.9 + 0.6, distance], fov: 32, near: 0.05, far: 60 }} gl={{ antialias: true, powerPreference: 'high-performance' }} onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}>
        <Suspense fallback={null}>
          <StudioLights />
          <Environment resolution={256} frames={1}>
            <Lightformer form="rect" intensity={2.2} color="#fff7ea" position={[0, 4, -4]} scale={[8, 3, 1]} />
            <Lightformer form="rect" intensity={1.4} color="#ffe9d2" position={[-5, 2, 2]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
            <Lightformer form="rect" intensity={0.9} color="#f2ece2" position={[5, 2, 2]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
            <Lightformer form="ring" intensity={0.6} color="#fff" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={6} />
          </Environment>
          <group position={[0, -0.002, 0]}>
            <Furniture modelKey={modelKey} zones={zones} scale={s} lit={lit ?? (modelKey.includes('Lamp') || modelKey === 'pendant')} />
          </group>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.006, 0]}>
            <circleGeometry args={[Math.max(1.4, width * 1.2), 64]} />
            <meshStandardMaterial color="#EFE9DF" roughness={0.95} />
          </mesh>
          <ContactShadows position={[0, -0.005, 0]} opacity={0.55} scale={Math.max(3, width * 2.2)} blur={2.2} far={Math.max(1.2, height + 0.4)} resolution={512} color="#302820" />
          <OrbitControls ref={controlsRef} target={target} enablePan={false} enableDamping dampingFactor={0.08} minDistance={Math.max(0.8, width * 0.9)} maxDistance={distance * 2.2} minPolarAngle={0.2} maxPolarAngle={Math.PI / 2 - 0.03} autoRotate={autoRotate} autoRotateSpeed={0.9} makeDefault />
        </Suspense>
      </Canvas>
      {!bare && (
        <>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between p-4">
            <span className="flex items-center gap-2 bg-canvas/70 px-3 py-1.5 text-[11px] uppercase tracking-[0.16em] text-ink-muted backdrop-blur-sm">
              <Move3d className="h-3.5 w-3.5" /> Drag to rotate · Scroll to zoom
            </span>
            <div className="pointer-events-auto flex items-center gap-1.5">
              <Tip label={autoRotate ? 'Pause turntable' : 'Play turntable'}>
                <button onClick={() => setAutoRotate((v) => !v)} aria-label={autoRotate ? 'Pause turntable' : 'Play turntable'} className="flex h-9 w-9 items-center justify-center border border-line bg-canvas/80 text-ink backdrop-blur-sm transition-colors hover:border-ink">
                  {autoRotate ? <Pause className="h-3.5 w-3.5" strokeWidth={1.5} /> : <Play className="h-3.5 w-3.5" strokeWidth={1.5} />}
                </button>
              </Tip>
              <Tip label="Reset view">
                <button
                  aria-label="Reset view"
                  onClick={() => controlsRef.current?.reset()}
                  className="flex h-9 w-9 items-center justify-center border border-line bg-canvas/80 text-ink backdrop-blur-sm transition-colors hover:border-ink"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              </Tip>
              <Tip label={expanded ? 'Exit full screen' : 'Full screen'}>
                <button onClick={() => setExpanded((v) => !v)} aria-label={expanded ? 'Exit full screen' : 'Full screen'} className="flex h-9 w-9 items-center justify-center border border-line bg-canvas/80 text-ink backdrop-blur-sm transition-colors hover:border-ink">
                  <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              </Tip>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function StudioLights() {
  return (
    <>
      <ambientLight intensity={0.55} color="#fff6ea" />
      <hemisphereLight args={['#fff7ea', '#c9bba8', 0.5]} />
      <directionalLight position={[3.5, 6, 3]} intensity={2.2} color="#fff1dc" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} shadow-camera-near={0.5} shadow-camera-far={20} />
      <directionalLight position={[-4, 3, -2]} intensity={0.6} color="#e9e2d4" />
    </>
  );
}

export type { ZoneKey };
