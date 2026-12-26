// The first screen: a masked figure holding a glowing network globe, in 3D.
// Layers from back to front: smoke, rings, the figure (bent into relief), the globe, the hands.
import * as THREE from "three";

/** Draws the scene on a canvas. Returns fly(ms) for Enter Now and stop() for leaving the page. */
export function startScene(canvas) {
  const root = document.documentElement;
  const ending = new AbortController();
  const { signal } = ending;
  let frame = 0;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const CAMERA_Z = 6;
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.z = CAMERA_Z;

  // How much of the world the camera sees, top to bottom, at a given depth.
  const viewHeight = (z) => 2 * (CAMERA_Z - z) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

  /* ---------- Layout: change these to move things ---------- */

  const GLOBE_Z = 1.05;
  const GLOBE_AT = 0.71; // Height of the globe's centre: 0 is the top of the screen, 1 the bottom.
  const GLOBE_RADIUS = viewHeight(GLOBE_Z) * 0.262;
  const GLOBE_HOME = new THREE.Vector3(0, (0.5 - GLOBE_AT) * viewHeight(GLOBE_Z), GLOBE_Z);

  const FIGURE_Z = -2.2;
  const FIGURE_SIZE = 1.1; // Height of the photo, compared with the screen.
  const HEAD_ROOM = 100; // Pixels kept free above the hood for the menu. A bigger number makes the person smaller.
  const HANDS_Z = 1.62;
  const PHOTO = { width: 1344, height: 756 };
  const HANDS = { x: 400, y: 470, width: 544, height: 220 }; // Where hands.webp was cut from the photo.

  // Everything behind the globe turns around the globe's centre, so Enter Now stays on it.
  const world = new THREE.Group();
  world.position.copy(GLOBE_HOME);
  scene.add(world);

  function place(object, x, y, z) {
    object.position.set(x, y, z).sub(GLOBE_HOME);
    world.add(object);
    return object;
  }

  /* ---------- Soft textures drawn in code ---------- */

  function paint(size, draw) {
    const surface = document.createElement("canvas");
    surface.width = surface.height = size;
    draw(surface.getContext("2d"), size);
    return new THREE.CanvasTexture(surface);
  }

  function blob(context, x, y, radius, stops) {
    const fill = context.createRadialGradient(x, y, 0, x, y, radius);
    stops.forEach(([at, color]) => fill.addColorStop(at, color));
    context.fillStyle = fill;
    context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  }

  const dotTexture = paint(64, (context) =>
    blob(context, 32, 32, 32, [
      [0, "rgba(255,255,255,1)"],
      [0.22, "rgba(255,255,255,0.95)"],
      [0.42, "rgba(255,255,255,0.28)"],
      [1, "rgba(255,255,255,0)"],
    ])
  );

  const glowTexture = paint(256, (context) =>
    blob(context, 128, 128, 128, [
      [0, "rgba(40,140,255,0.75)"],
      [0.35, "rgba(16,92,220,0.4)"],
      [0.7, "rgba(8,50,150,0.12)"],
      [1, "rgba(4,20,70,0)"],
    ])
  );

  const smokeTexture = paint(256, (context) => {
    for (let i = 0; i < 70; i++) {
      const angle = i * 2.4;
      const reach = Math.sqrt(i / 70) * 74;
      const radius = 18 + ((i * 37) % 34);
      const strength = 0.03 + ((i * 13) % 7) * 0.008;
      blob(context, 128 + Math.cos(angle) * reach, 128 + Math.sin(angle) * reach * 0.7, radius, [
        [0, `rgba(60,150,255,${strength})`],
        [1, "rgba(20,80,200,0)"],
      ]);
    }
  });

  function sprite(map, size, opacity, color = 0xffffff) {
    const material = new THREE.SpriteMaterial({
      map,
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const object = new THREE.Sprite(material);
    object.scale.setScalar(size);
    return object;
  }

  /* ---------- Behind the figure: glow, smoke and rings ---------- */

  const aura = place(sprite(glowTexture, 10, 0.75), 0, 0.9, -4.6);

  const smoke = [
    [-5.6, 0.2, -4.2, 6.5, 0.26],
    [-3.4, -2.4, -3.4, 5, 0.22],
    [4.8, -2.6, -3.2, 5.5, 0.5],
    [6.4, 1.6, -4.4, 6.5, 0.28],
    [2.6, 1.1, -3.6, 3.6, 0.34],
  ].map(([x, y, z, size, opacity], index) => {
    const cloud = place(sprite(smokeTexture, size, opacity), x, y, z);
    cloud.material.rotation = index * 1.3;
    return { cloud, x: cloud.position.x, phase: index * 1.7 };
  });

  const rings = new THREE.Group();
  place(rings, 0, 0.55, -3.6);
  [
    [3.0, 0.4, 0, 1],
    [3.65, 0.5, 0.12, 0.84],
    [4.35, 0.34, 0.55, 0.62],
  ].forEach(([radius, opacity, from, part], index) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius, radius + 0.022, 160, 1, from * Math.PI * 2, part * Math.PI * 2),
      new THREE.MeshBasicMaterial({ color: 0x1d6fe0, transparent: true, opacity, depthWrite: false })
    );
    ring.userData.speed = [0, -0.05, 0.035][index];
    rings.add(ring);
  });

  /* ---------- The figure ---------- */

  const textures = new THREE.TextureLoader();
  const figureTexture = textures.load("/assets/figure.webp");
  const reliefTexture = textures.load("/assets/relief.webp");
  const handsTexture = textures.load("/assets/hands.webp");
  [figureTexture, handsTexture].forEach((texture) => {
    texture.anisotropy = 4;
  });

  // Turns the photo towards the blue of the scene but keeps the neon lines bright.
  const BLUE_GRADE = `
    vec3 grade(vec3 color, float amount) {
      float light = dot(color, vec3(0.3, 0.59, 0.11));
      vec3 blue = light * vec3(0.66, 0.9, 1.22);
      float neon = smoothstep(0.12, 0.4, color.b - color.r);
      return mix(mix(color, blue, amount), color * vec3(0.7, 1.0, 1.25), neon);
    }
  `;

  const figureHeight = viewHeight(FIGURE_Z) * FIGURE_SIZE;
  const figure = new THREE.Mesh(
    new THREE.PlaneGeometry((figureHeight * PHOTO.width) / PHOTO.height, figureHeight, 192, 108),
    new THREE.ShaderMaterial({
      uniforms: { uPhoto: { value: figureTexture }, uRelief: { value: reliefTexture } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        uniform sampler2D uRelief;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          // The arms reach forward: the hands come to the depth of the front layer, the sleeves follow.
          // Points move along the camera's line of sight, so the straight-on view does not change.
          vec2 pixel = vec2(uv.x, 1.0 - uv.y) * vec2(${PHOTO.width}.0, ${PHOTO.height}.0);
          pixel.x = min(pixel.x, ${PHOTO.width}.0 - pixel.x);
          float reach = 1.0 - smoothstep(1.1, 2.7, length((pixel - vec2(484.0, 584.0)) / vec2(95.0, 115.0)));
          float away = ${(CAMERA_Z - FIGURE_Z).toFixed(3)} - texture2D(uRelief, uv).r * 0.75 * (1.0 - reach);
          float closer = mix(1.0, ${(CAMERA_Z - HANDS_Z).toFixed(3)} / away, reach);
          vec3 bent = vec3(position.xy * closer, ${(CAMERA_Z - FIGURE_Z).toFixed(3)} - away * closer);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(bent, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uPhoto;
        uniform sampler2D uRelief;
        varying vec2 vUv;
        ${BLUE_GRADE}
        void main() {
          vec4 photo = texture2D(uPhoto, vUv);
          vec3 color = grade(photo.rgb, 0.8);
          // Deepen the bright mask and leave the dark cloth alone.
          color *= mix(1.1, 0.8, smoothstep(0.2, 0.7, dot(photo.rgb, vec3(0.333))));
          // Blue light along the outline, as if the glow behind wraps around the hood.
          float rim = texture2D(uRelief, vUv).g;
          color += vec3(0.02, 0.16, 0.42) * rim * smoothstep(0.1, 0.55, vUv.y);
          // Light from the globe on the chest and sleeves.
          float near = 1.0 - smoothstep(0.12, 0.36, distance(vUv * vec2(1.78, 1.0), vec2(0.89, 0.3)));
          color += (color * 1.6 + vec3(0.0, 0.02, 0.07)) * near * vec3(0.3, 0.7, 1.3);
          gl_FragColor = vec4(color, photo.a * smoothstep(0.0, 0.1, vUv.y));
        }
      `,
    })
  );
  figure.renderOrder = 1;
  place(figure, 0, 0, FIGURE_Z);

  // The same hands again, in front of the globe. Closer means smaller, so they line up with the photo.
  const perPixel = (viewHeight(HANDS_Z) * FIGURE_SIZE) / PHOTO.height;
  const hands = new THREE.Mesh(
    new THREE.PlaneGeometry(HANDS.width * perPixel, HANDS.height * perPixel),
    new THREE.ShaderMaterial({
      uniforms: { uPhoto: { value: handsTexture }, uShow: { value: 1 } },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uPhoto;
        uniform float uShow;
        varying vec2 vUv;
        ${BLUE_GRADE}
        void main() {
          vec4 photo = texture2D(uPhoto, vUv);
          vec3 color = grade(photo.rgb, 0.55);
          // The sides facing the globe catch its light.
          float inner = 1.0 - smoothstep(0.18, 0.42, abs(vUv.x - 0.5));
          color += color * inner * vec3(0.1, 0.7, 1.5);
          gl_FragColor = vec4(color, photo.a * uShow);
        }
      `,
    })
  );
  hands.renderOrder = 3;
  place(
    hands,
    (HANDS.x + HANDS.width / 2 - PHOTO.width / 2) * perPixel,
    (PHOTO.height / 2 - HANDS.y - HANDS.height / 2) * perPixel,
    HANDS_Z
  );

  /* ---------- The globe ---------- */

  const globe = new THREE.Group();
  globe.position.copy(GLOBE_HOME);
  scene.add(globe);

  const halo = sprite(glowTexture, GLOBE_RADIUS * 3.3, 0.85);
  halo.renderOrder = 2;
  globe.add(halo);

  const spin = new THREE.Group();
  globe.add(spin);

  function globePart(object, order) {
    object.renderOrder = order;
    spin.add(object);
  }

  globePart(
    new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_RADIUS * 0.985, 64, 48),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            vec4 seen = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vView = normalize(-seen.xyz);
            gl_Position = projectionMatrix * seen;
          }
        `,
        fragmentShader: `
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            float edge = 1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0);
            vec3 color = mix(vec3(0.004, 0.05, 0.17), vec3(0.03, 0.34, 0.86), pow(edge, 2.2));
            color += vec3(0.1, 0.5, 0.9) * pow(edge, 7.0);
            gl_FragColor = vec4(color, mix(0.8, 0.95, edge));
          }
        `,
      })
    ),
    2.1
  );

  // An uneven net: the corners of a many-sided ball, each nudged a little, joined by lines.
  const net = new THREE.IcosahedronGeometry(GLOBE_RADIUS, 4);
  const corners = new Map();
  const netPosition = net.getAttribute("position");
  for (let i = 0; i < netPosition.count; i++) {
    const corner = new THREE.Vector3().fromBufferAttribute(netPosition, i);
    const key = corner.toArray().map((n) => Math.round(n * 1000) || 0).join();
    if (!corners.has(key)) {
      const seed = corners.size;
      const nudge = new THREE.Vector3(Math.sin(seed * 12.9), Math.sin(seed * 78.2), Math.sin(seed * 37.7));
      corners.set(key, corner.addScaledVector(nudge, GLOBE_RADIUS * 0.055).setLength(GLOBE_RADIUS));
    }
    netPosition.setXYZ(i, ...corners.get(key).toArray());
  }

  // Lines and dots on the far side are dimmer, which gives the globe its depth.
  const facing = `
    varying float vFront;
    float front(vec3 position) {
      vec4 seen = modelViewMatrix * vec4(position, 1.0);
      return dot(normalize(normalMatrix * position), normalize(-seen.xyz)) * 0.5 + 0.5;
    }
  `;

  const lineMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      ${facing}
      void main() {
        vFront = front(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying float vFront;
      void main() {
        float edge = 1.0 - abs(vFront * 2.0 - 1.0);
        float strength = mix(0.1, 0.42, smoothstep(0.35, 0.65, vFront)) + pow(edge, 4.0) * 0.4;
        gl_FragColor = vec4(0.12, 0.6, 1.0, strength);
      }
    `,
  });
  globePart(new THREE.LineSegments(new THREE.WireframeGeometry(net), lineMaterial), 2.2);
  globePart(
    new THREE.LineSegments(
      new THREE.WireframeGeometry(new THREE.SphereGeometry(GLOBE_RADIUS * 0.996, 16, 12)),
      lineMaterial
    ),
    2.2
  );

  function dots(points, sizes) {
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    geometry.setAttribute("size", new THREE.Float32BufferAttribute(sizes, 1));
    return new THREE.Points(geometry, dotMaterial);
  }

  const dotMaterial = new THREE.ShaderMaterial({
    uniforms: { uDot: { value: dotTexture }, uScale: { value: 1 }, uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float size;
      uniform float uScale;
      uniform float uTime;
      ${facing}
      void main() {
        vFront = front(position);
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        float pulse = 1.0 + 0.25 * sin(uTime * 1.6 + position.x * 9.0 + position.y * 7.0);
        gl_PointSize = size * pulse * uScale / -seen.z;
        gl_Position = projectionMatrix * seen;
      }
    `,
    fragmentShader: `
      uniform sampler2D uDot;
      varying float vFront;
      void main() {
        float glow = texture2D(uDot, gl_PointCoord).a;
        vec3 color = mix(vec3(0.1, 0.55, 1.0), vec3(0.8, 0.96, 1.0), smoothstep(0.5, 1.0, glow));
        gl_FragColor = vec4(color, glow * mix(0.3, 1.0, smoothstep(0.35, 0.6, vFront)));
      }
    `,
  });

  const nodes = [...corners.values()];
  globePart(dots(nodes, nodes.map((_, i) => (i % 17 === 0 ? 0.2 : i % 5 === 0 ? 0.1 : 0.055))), 2.3);

  const DUST = 900;
  const dust = Array.from({ length: DUST }, (_, i) =>
    new THREE.Vector3().setFromSphericalCoords(
      GLOBE_RADIUS * 1.012,
      Math.acos(1 - (2 * (i + 0.5)) / DUST),
      Math.PI * (1 + Math.sqrt(5)) * i
    )
  );
  globePart(dots(dust, dust.map(() => 0.03)), 2.3);

  // Thin rings around the globe, each with a light travelling along it.
  const orbits = [
    { radius: 1.27, tilt: [1.2, 0.42, 0], opacity: 0.95, speed: 0.5, thickness: 0.009 },
    { radius: 1.4, tilt: [1.02, -0.62, 0], opacity: 0.35, speed: -0.32, thickness: 0.005 },
  ].map(({ radius, tilt, opacity, speed, thickness }) => {
    const orbit = new THREE.Group();
    orbit.rotation.set(...tilt);
    // The globe hides the part of the ring behind it.
    const material = new THREE.MeshBasicMaterial({ color: 0x3aa0ff, transparent: true, opacity, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(GLOBE_RADIUS * radius, thickness, 8, 160), material);
    ring.renderOrder = 2.4;
    const light = sprite(dotTexture, 0.2, 1, 0x9fdcff);
    light.renderOrder = 2.5;
    orbit.add(ring, light);
    globe.add(orbit);
    return { light, radius: GLOBE_RADIUS * radius, speed };
  });

  // Draws nothing itself; it only tells the rings which parts are behind the globe.
  const blocker = new THREE.Mesh(
    new THREE.SphereGeometry(GLOBE_RADIUS * 0.98, 48, 32),
    new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true })
  );
  blocker.renderOrder = 2.35;
  globe.add(blocker);

  /* ---------- Floating specks ---------- */

  const specks = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(
      Array.from(
        { length: 170 },
        () => new THREE.Vector3((Math.random() - 0.5) * 15, (Math.random() - 0.5) * 8, Math.random() * 5 - 4)
      )
    ),
    new THREE.PointsMaterial({
      map: dotTexture,
      color: 0x3aa0ff,
      size: 0.07,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(specks);

  /* ---------- Pointer: look around, or drag to turn the globe ---------- */

  const look = { x: 0, y: 0, toX: 0, toY: 0 };
  const drag = { on: false, x: 0, y: 0, turnX: 0, turnY: 0 };

  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") {
      look.toX = (event.clientX / window.innerWidth - 0.5) * 2;
      look.toY = (event.clientY / window.innerHeight - 0.5) * 2;
    }
    if (!drag.on) return;
    drag.turnY += (event.clientX - drag.x) * 0.0055;
    drag.turnX = THREE.MathUtils.clamp(drag.turnX + (event.clientY - drag.y) * 0.004, -0.5, 0.5);
    drag.x = event.clientX;
    drag.y = event.clientY;
  }, { signal });

  window.addEventListener("pointerdown", (event) => {
    if (event.target !== canvas) return;
    Object.assign(drag, { on: true, x: event.clientX, y: event.clientY });
  }, { signal });
  ["pointerup", "pointercancel"].forEach((type) =>
    window.addEventListener(type, () => {
      drag.on = false;
    }, { signal })
  );

  /* ---------- Screen size ---------- */

  function handleResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const aspect = width / height;
    // Heights are parts of the screen: 0 is the top, 1 the bottom. At full size the hood starts just above the screen.
    const hood = -0.012;
    const top = Math.min(HEAD_ROOM / height, 0.16);
    let zoom = 1;
    let lift = 0;
    // This point keeps its place while the hood comes down: the bottom of the photo...
    let keep = 0.5 + FIGURE_SIZE / 2;
    if (aspect < 1.2) {
      // ...or, on tall screens, the bottom of the globe. There the scene fits the width and leaves room for the words.
      zoom = Math.min(0.74, aspect * 1.42);
      lift = 0.5 - 0.5 * zoom - 0.075;
      keep = 0.972;
    }
    const keepAt = 0.5 + (keep - 0.5) * zoom - lift;
    zoom = Math.min(zoom, (keepAt - top) / (keep - hood));
    lift = 0.5 + (keep - 0.5) * zoom - keepAt;

    camera.aspect = aspect;
    camera.zoom = zoom;
    camera.setViewOffset(width, height, 0, lift * height, width, height);
    renderer.setSize(width, height, false);
    dotMaterial.uniforms.uScale.value =
      (renderer.getPixelRatio() * height * zoom) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    // styles.css puts Enter Now here.
    root.style.setProperty("--globe-y", `${(0.5 + (GLOBE_AT - 0.5) * zoom - lift) * 100}%`);
  }
  handleResize();
  window.addEventListener("resize", handleResize, { signal });

  /* ---------- Enter Now: the globe flies to the camera (components/Splash.jsx then opens the analyzer) ---------- */

  const SPIN = Math.PI * 1.25;
  const GLOBE_NEAR = new THREE.Vector3(0, 0, 4.5);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let flight = null;

  /* ---------- Every frame ---------- */

  const clock = new THREE.Clock();

  function animate() {
    frame = requestAnimationFrame(animate);

    const time = calm.matches ? 0 : clock.getElapsedTime();
    const still = calm.matches ? 0 : 1;
    look.x += (look.toX * still - look.x) * 0.05;
    look.y += (look.toY * still - look.y) * 0.05;

    const gone = flight ? easeInOut(Math.min((performance.now() - flight.start) / flight.length, 1)) : 0;

    world.rotation.set(look.y * 0.035, look.x * 0.1, 0);
    world.position.y = GLOBE_HOME.y + Math.sin(time * 1.3) * 0.012;
    hands.material.uniforms.uShow.value = 1 - Math.min(gone * 4, 1);

    aura.material.opacity = 0.75 + Math.sin(time * 1.1) * 0.05;
    smoke.forEach(({ cloud, x, phase }) => {
      cloud.position.x = x + Math.sin(time * 0.12 + phase) * 0.5;
      cloud.material.rotation = phase + time * 0.02;
    });
    rings.children.forEach((ring) => {
      ring.rotation.z = time * ring.userData.speed;
    });
    specks.rotation.y = time * 0.012;

    globe.position.lerpVectors(GLOBE_HOME, GLOBE_NEAR, gone);
    spin.rotation.set(
      (0.16 + drag.turnX + look.y * 0.14) * (1 - gone),
      time * 0.16 + drag.turnY + look.x * 0.22 * (1 - gone) + gone * SPIN,
      0
    );
    dotMaterial.uniforms.uTime.value = time;
    orbits.forEach(({ light, radius, speed }, index) => {
      const angle = time * speed + index * 2 - 0.8;
      light.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
    });

    renderer.render(scene, camera);
  }

  animate();

  return {
    fly(length) {
      flight = { start: performance.now(), length };
    },
    stop() {
      cancelAnimationFrame(frame);
      ending.abort();
      renderer.dispose();
      renderer.forceContextLoss(); // Browsers allow only a few 3D canvases at a time.
    },
  };
}
