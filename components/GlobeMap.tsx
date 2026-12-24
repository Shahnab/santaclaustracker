import React, { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame, useLoader } from '@react-three/fiber';
import { Html, Line, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { CITY_COUNT, STATIONS_EAST_TO_WEST } from '../services/trackingService';

type LatLon = [number, number];

const INK = '#0a0a0a';
const RED = '#e3120b';
const RADIUS = 2;
const FOV = 30;
const DEG = Math.PI / 180;
const LAND_MASK_URL = 'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_specular_2048.jpg';
const NORTH_POLE: LatLon = [90, 0];

const toVector = ([lat, lon]: LatLon, radius = RADIUS) =>
  new THREE.Vector3().setFromSphericalCoords(radius, (90 - lat) * DEG, (lon + 90) * DEG);

// Great-circle polyline through every point of a route
const toArc = (route: LatLon[], radius: number) => route.slice(1).flatMap((to, i) => {
  const start = toVector(route[i], 1);
  const end = toVector(to, 1);
  const rotation = new THREE.Quaternion().setFromUnitVectors(start, end);
  const steps = Math.max(1, Math.ceil(start.angleTo(end) / 0.03));
  return Array.from({ length: steps + 1 }, (_, s) =>
    start.clone().applyQuaternion(new THREE.Quaternion().slerp(rotation, s / steps)).multiplyScalar(radius)
  );
});

const solarLongitude = (now: Date) => (12 - now.getUTCHours() - now.getUTCMinutes() / 60) * 15;

const calmMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// White globe, shaded faintly grey on the night side
const Ocean = () => {
  const uniforms = useMemo(() => ({ sun: { value: new THREE.Vector3(1, 0, 0) } }), []);

  useFrame(() => {
    uniforms.sun.value.copy(toVector([-23.4, solarLongitude(new Date())], 1));
  });

  return (
    <mesh>
      <sphereGeometry args={[RADIUS, 96, 96]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={`
          varying vec3 vWorld;
          varying vec3 vNormalView;
          varying vec3 vToCamera;
          void main() {
            vec4 view = modelViewMatrix * vec4(position, 1.0);
            vWorld = normalize(position);
            vNormalView = normalize(normalMatrix * normal);
            vToCamera = -view.xyz;
            gl_Position = projectionMatrix * view;
          }
        `}
        fragmentShader={`
          uniform vec3 sun;
          varying vec3 vWorld;
          varying vec3 vNormalView;
          varying vec3 vToCamera;
          void main() {
            float day = smoothstep(-0.12, 0.12, dot(vWorld, sun));
            float rim = 1.0 - abs(dot(normalize(vNormalView), normalize(vToCamera)));
            vec3 color = mix(vec3(0.925), vec3(0.992), day) - pow(rim, 3.0) * 0.16;
            gl_FragColor = vec4(color, 1.0);
          }
        `}
      />
    </mesh>
  );
};

const LandDots = () => {
  const mask = useLoader(THREE.TextureLoader, LAND_MASK_URL);
  const uniforms = useMemo(() => ({ size: { value: 1 }, color: { value: new THREE.Color(INK) } }), []);

  const geometry = useMemo(() => {
    const image = mask.image as HTMLImageElement;
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(image, 0, 0);
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);

    // Fibonacci sphere gives evenly spaced dots; the mask keeps the ones on land
    const count = 36000;
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < count; i++) {
      const lat = Math.asin(1 - (2 * (i + 0.5)) / count) / DEG;
      const lon = ((i * 137.50776) % 360) - 180;
      const x = Math.floor(((lon + 180) / 360) * width);
      const y = Math.floor(((90 - lat) / 180) * height);
      if (data[(y * width + x) * 4] < 100) points.push(toVector([lat, lon], RADIUS * 1.002));
    }
    return new THREE.BufferGeometry().setFromPoints(points);
  }, [mask]);

  useFrame(({ gl }) => {
    uniforms.size.value = (0.021 * gl.domElement.height) / (2 * Math.tan((FOV * DEG) / 2));
  });

  return (
    <points geometry={geometry}>
      <shaderMaterial
        uniforms={uniforms}
        transparent
        depthWrite={false}
        vertexShader={`
          uniform float size;
          varying float vFacing;
          void main() {
            vec4 view = modelViewMatrix * vec4(position, 1.0);
            vFacing = dot(normalize(normalMatrix * normalize(position)), normalize(-view.xyz));
            gl_PointSize = size / -view.z;
            gl_Position = projectionMatrix * view;
          }
        `}
        fragmentShader={`
          uniform vec3 color;
          varying float vFacing;
          void main() {
            float edge = 1.0 - smoothstep(0.36, 0.5, length(gl_PointCoord - 0.5));
            gl_FragColor = vec4(color, edge * smoothstep(0.05, 0.45, vFacing) * 0.82);
            #include <colorspace_fragment>
          }
        `}
      />
    </points>
  );
};

// The meridian where it is 00:00 right now, the line Santa is chasing
const MidnightLine = () => {
  const ref = useRef<THREE.Group>(null);
  const points = useMemo(() => toArc([[90, 0], [0, 0], [-90, 0]], RADIUS * 1.006), []);

  useFrame(() => {
    if (ref.current) ref.current.rotation.y = (solarLongitude(new Date()) + 180) * DEG;
  });

  return (
    <group ref={ref}>
      <Line points={points} color={RED} lineWidth={1} dashed dashSize={0.015} gapSize={0.03} />
    </group>
  );
};

// Cities already flown stay as a faint thread: red where Christmas began, black where it closed
const Thread = ({ route, color, radius }: { route: LatLon[], color: string, radius: number }) => {
  const points = useMemo(() => toArc(route, RADIUS * radius), [route, radius]);
  return points.length > 1 ? <Line points={points} color={color} lineWidth={1.2} transparent opacity={0.4} /> : null;
};

// The leg under way: a comet tail that gets stronger towards Santa
const Tail = ({ from, to, color }: { from: LatLon, to: LatLon, color: string }) => {
  const points = toArc([from, to], RADIUS * 1.018);
  const full = new THREE.Color(color);
  const colors = points.map((_, i) => new THREE.Color('#ffffff').lerp(full, 0.15 + 0.85 * i / (points.length - 1)));
  return <Line points={points} vertexColors={colors} lineWidth={5} />;
};

// Dashes that run from Santa to where he is going
const NextLeg = ({ from, to, color }: { from: LatLon, to: LatLon, color: string }) => {
  const line = useRef<React.ComponentRef<typeof Line>>(null);
  useFrame((_, delta) => {
    if (line.current && !calmMotion()) line.current.material.dashOffset -= delta * 0.12;
  });
  return <Line ref={line} points={toArc([from, to], RADIUS * 1.014)} color={color} lineWidth={1.8} dashed dashSize={0.045} gapSize={0.035} />;
};

// Small black: waiting. Red: Christmas there now. Large black: Santa has closed it.
const Stations = ({ openedCount, closedCount }: { openedCount: number, closedCount: number }) => (
  <>
    {STATIONS_EAST_TO_WEST.map((station, i) => (
      <mesh key={`${station.name} ${station.country}`} position={toVector(station.coordinates, RADIUS * 1.016)}>
        <sphereGeometry args={[i < openedCount ? 0.015 : 0.008, 10, 10]} />
        <meshBasicMaterial color={i < closedCount || i >= openedCount ? INK : RED} />
      </mesh>
    ))}
  </>
);

// Flat ring lying on the surface
const Ring = React.forwardRef<THREE.Mesh, { inner: number, outer: number, color: string }>(({ inner, outer, color }, ref) => (
  <mesh ref={ref}>
    <ringGeometry args={[inner, outer, 48]} />
    <meshBasicMaterial color={color} transparent side={THREE.DoubleSide} depthWrite={false} />
  </mesh>
));

const toSurface = (at: LatLon) => {
  const position = toVector(at, RADIUS * 1.02);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), position.clone().normalize());
  return { position, quaternion };
};

const Surface = ({ at, children }: { at: LatLon, children: React.ReactNode }) => (
  <group {...toSurface(at)}>{children}</group>
);

// A label pinned to the globe that fades out when its point turns away
const Label = ({ at, className, children }: { at: LatLon, className: string, children: React.ReactNode }) => {
  const element = useRef<HTMLDivElement>(null);
  useFrame(({ camera }) => {
    if (element.current) {
      const facing = toVector(at, 1).dot(camera.position.clone().normalize());
      element.current.style.opacity = facing > 0.3 ? '1' : '0';
    }
  });
  return (
    <Html zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <div ref={element} className={className}>{children}</div>
    </Html>
  );
};

const Pulse = ({ speed }: { speed: number }) => {
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ring.current) {
      const t = calmMotion() ? 0.25 : (clock.getElapsedTime() * speed) % 1;
      ring.current.scale.setScalar(1 + t * 3);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = 1 - t;
    }
  });
  return <Ring ref={ring} inner={0.05} outer={0.059} color={RED} />;
};

const Santa = ({ at, toward }: { at: LatLon, toward: LatLon }) => {
  // Direction of travel, expressed in the flat plane of the marker
  const heading = toVector(toward, 1).sub(toVector(at, 1)).applyQuaternion(toSurface(at).quaternion.invert());

  return (
    <Surface at={at}>
      <mesh>
        <circleGeometry args={[0.048, 32]} />
        <meshBasicMaterial color={RED} />
      </mesh>
      <Ring inner={0.048} outer={0.068} color="#ffffff" />
      <group rotation={[0, 0, Math.atan2(heading.y, heading.x)]}>
        <mesh position={[0.11, 0, 0]}>
          <circleGeometry args={[0.045, 3]} />
          <meshBasicMaterial color={RED} side={THREE.DoubleSide} />
        </mesh>
      </group>
      <Pulse speed={0.7} />
      <Label at={at} className="globe-tag">Santa</Label>
    </Surface>
  );
};

// Tracker off: Santa is home, shown as a blinking dot on the North Pole
const AtNorthPole = () => {
  const dot = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (dot.current) dot.current.opacity = calmMotion() || clock.getElapsedTime() % 1.2 < 0.7 ? 1 : 0.2;
  });

  return (
    <Surface at={NORTH_POLE}>
      <mesh>
        <circleGeometry args={[0.055, 32]} />
        <meshBasicMaterial ref={dot} color={RED} transparent />
      </mesh>
      <Pulse speed={0.83} />
      <Label at={NORTH_POLE} className="globe-tag pole-tag">Santa · North Pole</Label>
    </Surface>
  );
};

// Keeps Santa facing the viewer, and hands control back while the globe is being dragged.
// Without a focus point (tracker off) the globe drifts, tipped to show the North Pole.
const CameraRig = ({ focus }: { focus?: LatLon }) => {
  const dragging = useRef(false);
  const releasedAt = useRef(-Infinity);
  const started = useRef(false);

  useFrame(({ camera, size, clock }, delta) => {
    const aspect = Math.min(1, size.width / size.height);
    const halfFov = Math.atan(Math.tan((FOV * DEG) / 2) * aspect);
    // A little more room while idle so the North Pole label is never clipped
    const distance = (RADIUS * (focus ? 1.06 : 1.16)) / Math.sin(halfFov);
    const direction = camera.position.clone().normalize();

    if (!dragging.current && performance.now() - releasedAt.current > 4000) {
      const target = focus
        ? toVector([THREE.MathUtils.clamp(focus[0], -35, 48), focus[1]], 1)
        : toVector([50, 100 - clock.getElapsedTime() * 3], 1);
      direction.lerp(target, started.current ? 1 - Math.exp(-delta * 2) : 1).normalize();
      started.current = true;
    }

    camera.position.copy(direction.multiplyScalar(distance));
    camera.lookAt(0, 0, 0);
  });

  return (
    <OrbitControls
      enablePan={false}
      enableZoom={false}
      rotateSpeed={0.5}
      minPolarAngle={0.35}
      maxPolarAngle={Math.PI - 0.35}
      onStart={() => { dragging.current = true; }}
      onEnd={() => {
        dragging.current = false;
        releasedAt.current = performance.now();
      }}
    />
  );
};

type GlobeProps = { isLive: false } | {
  isLive: true,
  path: LatLon[], // Every stop reached so far, ending at Santa's current position
  openedCount: number,
  closedCount: number,
  destination: { name: string, coordinates: LatLon },
  closing: boolean
};

const GlobeMap = (props: GlobeProps) => (
  <Canvas flat dpr={[1, 2]} camera={{ fov: FOV, position: [0, 0, 9] }}>
    <Ocean />
    <Suspense fallback={null}>
      <LandDots />
    </Suspense>
    {props.isLive ? <Mission {...props} /> : <><AtNorthPole /><CameraRig /></>}
  </Canvas>
);

const Mission = ({ path, openedCount, closedCount, destination, closing }: Extract<GlobeProps, { isLive: true }>) => {
  const santa = path[path.length - 1];
  const lastStop = path[path.length - 2];
  const flown = path.slice(0, -1);
  const color = closing ? INK : RED;

  return (
    <>
      <MidnightLine />
      {/* The first CITY_COUNT + 1 points are the opening round; closing starts from the last city */}
      <Thread route={flown.slice(0, CITY_COUNT + 1)} color={RED} radius={1.01} />
      <Thread route={flown.slice(CITY_COUNT)} color={INK} radius={1.012} />
      <Tail from={lastStop} to={santa} color={color} />
      <NextLeg from={santa} to={destination.coordinates} color={color} />
      <Stations openedCount={openedCount} closedCount={closedCount} />
      <Surface at={destination.coordinates}>
        <Ring inner={0.048} outer={0.062} color={color} />
        {/* Below the city unless it is well north of Santa, so the two labels do not collide on short hops */}
        <Label at={destination.coordinates} className={destination.coordinates[0] > santa[0] + 8 ? 'city-tag above' : 'city-tag'}>
          {destination.name.toLowerCase()}
        </Label>
      </Surface>
      <Santa at={santa} toward={destination.coordinates} />
      <CameraRig focus={santa} />
    </>
  );
};

export default GlobeMap;
