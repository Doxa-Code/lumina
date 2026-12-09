import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { fibonacciSphere, greatArc, type Point } from './globe-geometry';

const RADIUS = 2;
const DOTS = 1600;
const SERVICES = 16;
const ARC_SEGMENTS = 64;
const TRAIL = 10;
/** The radius of the orbit, as a multiple of the radius of the globe. */
const ORBIT = 1.35;

/** The connections between services, as pairs of service indexes. The ones marked failing are drawn in the error color. */
const CONNECTIONS: { from: number; to: number; failing?: boolean }[] = [
  { from: 0, to: 5 }, { from: 0, to: 9 }, { from: 1, to: 6 }, { from: 2, to: 11 },
  { from: 3, to: 8, failing: true }, { from: 4, to: 13 }, { from: 5, to: 12 }, { from: 6, to: 14 },
  { from: 7, to: 2 }, { from: 8, to: 15 }, { from: 9, to: 3 }, { from: 10, to: 1 },
  { from: 11, to: 4, failing: true }, { from: 12, to: 7 }, { from: 13, to: 10 }, { from: 14, to: 0 },
];

/** A color of the design system, read from its CSS variable (`--primary: 150 100% 50%`). */
function tokenColor(variable: string): THREE.Color {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return new THREE.Color(`hsl(${value.split(/\s+/).join(', ')})`);
}

const toVector = (p: Point) => new THREE.Vector3(p.x, p.y, p.z);

/** Picks the services among the dots: spread over the sphere and always the same, so the picture does not change between visits. */
function servicePositions(dots: Point[]): Point[] {
  const step = Math.floor(dots.length / SERVICES);
  return Array.from({ length: SERVICES }, (_, index) => dots[Math.floor(step * index + step / 2)]!);
}

interface Pulse {
  path: THREE.Vector3[];
  line: THREE.Line;
  speed: number;
  offset: number;
}

function buildScene(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0, 8.4);

  const primary = tokenColor('--primary');
  const destructive = tokenColor('--destructive');
  const muted = tokenColor('--muted-foreground');
  const background = tokenColor('--background');

  const globe = new THREE.Group();
  globe.rotation.set(0.35, 0, -0.12);
  scene.add(globe);

  // A solid core in the color of the page, so the dots of the far side fade behind it.
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(RADIUS * 0.985, 48, 48), new THREE.MeshBasicMaterial({ color: background })));

  const dots = fibonacciSphere(DOTS, RADIUS);
  const dotGeometry = new THREE.BufferGeometry().setFromPoints(dots.map(toVector));
  globe.add(new THREE.Points(dotGeometry, new THREE.PointsMaterial({ color: muted, size: 0.028, transparent: true, opacity: 0.55 })));

  // Latitude lines: a raw, technical frame around the dots.
  const frameMaterial = new THREE.LineBasicMaterial({ color: primary, transparent: true, opacity: 0.08 });
  for (const latitude of [-60, -30, 0, 30, 60]) {
    const y = Math.sin((latitude * Math.PI) / 180) * RADIUS * 1.002;
    const ring = Math.cos((latitude * Math.PI) / 180) * RADIUS * 1.002;
    const curve = new THREE.EllipseCurve(0, 0, ring, ring, 0, Math.PI * 2, false, 0);
    const geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(96).map((p) => new THREE.Vector3(p.x, y, p.y)));
    globe.add(new THREE.LineLoop(geometry, frameMaterial));
  }

  // Services: cubes, in keeping with the hard edges of the design system.
  const services = servicePositions(dots);
  const cubeGeometry = new THREE.BoxGeometry(0.075, 0.075, 0.075);
  const cubeMaterial = new THREE.MeshBasicMaterial({ color: primary });
  const haloMaterial = new THREE.MeshBasicMaterial({ color: primary, wireframe: true, transparent: true, opacity: 0.35 });
  const halos: THREE.Mesh[] = [];
  for (const service of services) {
    const position = toVector(service).multiplyScalar(1.01);
    const cube = new THREE.Mesh(cubeGeometry, cubeMaterial);
    cube.position.copy(position);
    cube.lookAt(0, 0, 0);
    globe.add(cube);

    const halo = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), haloMaterial);
    halo.position.copy(position);
    halo.lookAt(0, 0, 0);
    globe.add(halo);
    halos.push(halo);
  }

  // Requests between services: a faint arc for the route and a bright trail running over it.
  const pulses: Pulse[] = CONNECTIONS.map(({ from, to, failing }, index) => {
    const color = failing ? destructive : primary;
    const lift = 0.18 + (index % 4) * 0.07;
    const path = greatArc(services[from]!, services[to]!, lift, ARC_SEGMENTS).map(toVector);

    const route = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(path),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: failing ? 0.35 : 0.22 }),
    );
    globe.add(route);

    const trail = new THREE.BufferGeometry().setFromPoints(path.slice(0, TRAIL));
    const line = new THREE.Line(trail, new THREE.LineBasicMaterial({ color }));
    globe.add(line);

    return { path, line, speed: 0.12 + ((index * 7) % 5) * 0.035, offset: (index * 0.37) % 1 };
  });

  // An orbit around the globe, with a satellite: the collector watching over everything.
  const orbit = new THREE.Group();
  orbit.rotation.set(1.15, 0.2, 0.4);
  scene.add(orbit);
  const orbitCurve = new THREE.EllipseCurve(0, 0, RADIUS * ORBIT, RADIUS * ORBIT, 0, Math.PI * 2, false, 0);
  const orbitLine = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(orbitCurve.getPoints(160).map((p) => new THREE.Vector3(p.x, p.y, 0))),
    new THREE.LineDashedMaterial({ color: primary, dashSize: 0.08, gapSize: 0.08, transparent: true, opacity: 0.4 }),
  );
  orbitLine.computeLineDistances();
  orbit.add(orbitLine);
  const satellite = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.12, 0.12),
    new THREE.MeshBasicMaterial({ color: primary, wireframe: true }),
  );
  orbit.add(satellite);

  const resize = (width: number, height: number) => {
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
  };

  /** Moves everything to the moment `seconds` of the animation. */
  const update = (seconds: number, spin: number, tilt: { x: number; y: number }) => {
    globe.rotation.y = spin;
    globe.rotation.x = 0.35 + tilt.y;
    globe.rotation.z = -0.12 + tilt.x * 0.5;
    orbit.rotation.z = 0.4 + tilt.x;

    for (const pulse of pulses) {
      const progress = (seconds * pulse.speed + pulse.offset) % 1;
      const head = Math.floor(progress * (pulse.path.length + TRAIL));
      const positions = pulse.line.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < TRAIL; i++) {
        const point = pulse.path[Math.min(Math.max(head - i, 0), pulse.path.length - 1)]!;
        positions.setXYZ(i, point.x, point.y, point.z);
      }
      positions.needsUpdate = true;
    }

    halos.forEach((halo, index) => {
      const beat = 1 + 0.25 * Math.sin(seconds * 2.4 + index);
      halo.scale.setScalar(beat);
      halo.rotation.z = seconds * 0.6 + index;
    });

    const angle = seconds * 0.35;
    satellite.position.set(Math.cos(angle) * RADIUS * ORBIT, Math.sin(angle) * RADIUS * ORBIT, 0);
    satellite.rotation.set(seconds, seconds * 1.3, 0);

    renderer.render(scene, camera);
  };

  const dispose = () => {
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Points) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    renderer.dispose();
  };

  return { resize, update, dispose };
}

function supportsWebgl(): boolean {
  const probe = document.createElement('canvas');
  return Boolean(probe.getContext('webgl2') ?? probe.getContext('webgl'));
}

/** The scene, or null when the browser cannot give a WebGL context after all. */
function tryBuildScene(canvas: HTMLCanvasElement): ReturnType<typeof buildScene> | null {
  try {
    return buildScene(canvas);
  } catch {
    return null;
  }
}

/**
 * The 3D picture of the homepage: services spread over a globe, with requests running between them.
 * Drag to spin it; it leans toward the pointer. Still when the visitor asks for reduced motion, and paused off screen.
 */
export function TraceGlobe() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [supported] = useState(supportsWebgl);

  useEffect(() => {
    const canvas = canvasRef.current;
    const scene = canvas ? tryBuildScene(canvas) : null;
    if (!canvas || !scene) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tilt = { x: 0, y: 0 };
    const targetTilt = { x: 0, y: 0 };
    let spin = 0.6;
    let spinVelocity = 0.0025;
    let dragFrom: number | null = null;
    let frame = 0;
    let visible = true;
    const startedAt = performance.now();
    const seconds = () => (reducedMotion ? 2 : (performance.now() - startedAt) / 1000);

    const draw = () => scene.update(seconds(), spin, tilt);

    const loop = () => {
      if (dragFrom === null) spinVelocity += (0.0025 - spinVelocity) * 0.02;
      spin += spinVelocity;
      tilt.x += (targetTilt.x - tilt.x) * 0.05;
      tilt.y += (targetTilt.y - tilt.y) * 0.05;
      draw();
      frame = visible ? requestAnimationFrame(loop) : 0;
    };

    const resizeObserver = new ResizeObserver(([entry]) => {
      if (!entry) return;
      scene.resize(entry.contentRect.width, entry.contentRect.height);
      draw();
    });
    resizeObserver.observe(canvas);

    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      if (visible && !reducedMotion && frame === 0) frame = requestAnimationFrame(loop);
    });
    visibilityObserver.observe(canvas);

    const onPointerMove = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      targetTilt.x = ((event.clientX - box.left) / box.width - 0.5) * 0.4;
      targetTilt.y = ((event.clientY - box.top) / box.height - 0.5) * 0.3;
      if (dragFrom !== null) {
        spinVelocity = (event.clientX - dragFrom) * 0.004;
        dragFrom = event.clientX;
        if (reducedMotion) {
          spin += spinVelocity;
          draw();
        }
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      dragFrom = event.clientX;
      canvas.setPointerCapture(event.pointerId);
    };
    const onPointerUp = () => {
      dragFrom = null;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    if (reducedMotion) draw();
    else frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      scene.dispose();
    };
  }, []);

  if (!supported) {
    return (
      <div className="flex h-full w-full items-center justify-center font-mono text-xs uppercase text-muted-foreground">
        3D view unavailable in this browser
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full cursor-grab touch-pan-y active:cursor-grabbing"
      role="img"
      aria-label="A globe of services with requests travelling between them"
    />
  );
}

export default TraceGlobe;
