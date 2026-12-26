// The wireframe globe and base rings behind the shield. It continues the globe from the first screen.
import * as THREE from "three";

/** Draws the globe. Throws without WebGL. Returns a function that stops it. */
export function startGlobe(canvas, isPaused) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
  camera.position.set(0, 0.35, 6.2);
  camera.lookAt(0, 0, 0);

  const line = (color, opacity) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide });

  const globe = new THREE.Group();
  globe.position.y = 0.3;
  scene.add(globe);

  const sphere = (radius, w, h, material) =>
    new THREE.Mesh(new THREE.SphereGeometry(radius, w, h), material);
  globe.add(sphere(1.36, 40, 40, line(0x0b3a8a, 0.35)));
  const wire = line(0x38bdf8, 0.28);
  wire.wireframe = true;
  globe.add(sphere(1.4, 30, 20, wire));

  const count = 900;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    positions.set(
      [1.42 * Math.sin(phi) * Math.cos(theta), 1.42 * Math.cos(phi), 1.42 * Math.sin(phi) * Math.sin(theta)],
      i * 3
    );
  }
  const dots = new THREE.BufferGeometry();
  dots.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  globe.add(new THREE.Points(dots, new THREE.PointsMaterial({ color: 0x7dd3fc, size: 0.035 })));

  const orbits = [
    [1.85, 0.42, -0.12],
    [2.0, -0.3, 0.16],
  ].map(([radius, tiltX, tiltZ]) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.012, 8, 120), line(0x22d3ee, 0.55));
    ring.rotation.set(Math.PI / 2 + tiltX * 0.4, tiltZ, 0);
    scene.add(ring);
    return ring;
  });

  // Flat glowing rings the globe stands on.
  [
    [0.5, 0.56, 0.9],
    [0.95, 0.99, 0.7],
    [1.45, 1.5, 0.5],
    [1.78, 1.81, 0.3],
  ].forEach(([inner, outer, opacity]) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 96), line(0x38bdf8, opacity));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -1.4;
    scene.add(ring);
  });

  let seconds = 0;
  let last = 0;
  const draw = () => {
    globe.rotation.y = seconds * 0.18;
    orbits[0].rotation.z = seconds * 0.2;
    orbits[1].rotation.z = -seconds * 0.15;
    renderer.render(scene, camera);
  };
  const spin = (time) => {
    const step = Math.min((time - last) / 1000, 0.1);
    last = time;
    // A video check on this computer needs all its power, so the globe waits (see Checker.jsx).
    if (isPaused()) return;
    seconds += step;
    draw();
  };

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const size = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Narrow boxes need a wider view so the rings are not cut off.
    camera.fov = width / height < 1 ? 38 / (width / height) : 38;
    camera.updateProjectionMatrix();
    draw();
  });
  size.observe(canvas);

  // Only spin while the globe is on screen.
  const seen = new IntersectionObserver(([entry]) => {
    renderer.setAnimationLoop(entry.isIntersecting && !still ? spin : null);
  });
  seen.observe(canvas);

  return () => {
    size.disconnect();
    seen.disconnect();
    renderer.setAnimationLoop(null);
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
