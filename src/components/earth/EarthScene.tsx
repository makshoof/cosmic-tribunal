"use client";

/* eslint-disable react-hooks/immutability -- Three.js materials, textures, lights and uniforms are mutable render state. */

import { Line, OrbitControls, Stars, useTexture } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { planetMarkers } from "@/data/markers";
import { latLonToVector3 } from "@/engine/camera-engine";

export type EarthTreatment = "none" | "sunrise" | "ring" | "dark";

export type EarthProps = {
  mode: "realistic" | "holographic";
  spinning?: boolean;
  interactive?: boolean;
  reducedMotion?: boolean;
  approach?: number;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  treatment?: EarthTreatment;
  /** Hides markers and labels entirely, for purely cinematic shots. */
  quiet?: boolean;
};

type LightTarget = { color: THREE.Color; intensity: number; position: THREE.Vector3; ambient: number; glow: THREE.Color };

const LIGHTING: Record<EarthTreatment, LightTarget> = {
  none: { color: new THREE.Color("#fff1d2"), intensity: 3.1, position: new THREE.Vector3(5, 1.2, 2), ambient: 0.18, glow: new THREE.Color(0.33, 0.62, 1.0) },
  sunrise: { color: new THREE.Color("#ffc46a"), intensity: 4.2, position: new THREE.Vector3(1.6, 0.9, -3.4), ambient: 0.1, glow: new THREE.Color(0.95, 0.72, 0.38) },
  ring: { color: new THREE.Color("#dbe9ff"), intensity: 2.8, position: new THREE.Vector3(4, 2, 2.5), ambient: 0.22, glow: new THREE.Color(0.42, 0.9, 1.0) },
  dark: { color: new THREE.Color("#b86a6a"), intensity: 1.1, position: new THREE.Vector3(-4, 0.6, 1.5), ambient: 0.06, glow: new THREE.Color(0.75, 0.25, 0.3) },
};

function makeLabel(text: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (!context) return new THREE.CanvasTexture(canvas);
  context.fillStyle = "rgba(5,5,9,0.78)";
  context.fillRect(8, 10, 240, 44);
  context.strokeStyle = "rgba(107,232,255,0.6)";
  context.lineWidth = 1.5;
  context.strokeRect(8, 10, 240, 44);
  context.fillStyle = "#f4f5f8";
  context.font = "500 21px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text.toUpperCase(), 128, 32);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function Globe({
  mode,
  spinning = true,
  reducedMotion = false,
  approach = 0,
  selectedId,
  onSelect,
  treatment = "none",
  quiet = false,
}: EarthProps) {
  const group = useRef<THREE.Group>(null);
  const clouds = useRef<THREE.Mesh>(null);
  const earthMat = useRef<THREE.MeshPhongMaterial>(null);
  const cloudMat = useRef<THREE.MeshPhongMaterial>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const ambient = useRef<THREE.AmbientLight>(null);
  const scanA = useRef<THREE.Mesh>(null);
  const scanB = useRef<THREE.Mesh>(null);
  const guard = useRef<THREE.Group>(null);
  const mix = useRef(mode === "holographic" ? 1 : 0);
  const approachCurrent = useRef(0);
  const ringCurrent = useRef(treatment === "ring" ? 1 : 0);
  const labels = useMemo(() => planetMarkers.map((marker) => ({ id: marker.id, texture: makeLabel(marker.name) })), []);
  useEffect(() => () => labels.forEach((item) => item.texture.dispose()), [labels]);
  const [colorMap, cloudMap, normalMap, specMap, lightMap] = useTexture([
    "/textures/earth-color.jpg",
    "/textures/earth-clouds.png",
    "/textures/earth-normal.jpg",
    "/textures/earth-specular.jpg",
    "/textures/earth-lights.png",
  ]);

  useEffect(() => {
    colorMap.colorSpace = THREE.SRGBColorSpace;
    cloudMap.colorSpace = THREE.SRGBColorSpace;
    lightMap.colorSpace = THREE.SRGBColorSpace;
    colorMap.anisotropy = 8;
  }, [cloudMap, colorMap, lightMap]);

  const atmosphere = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.BackSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uOpacity: { value: 1 }, uColor: { value: LIGHTING.none.glow.clone() } },
        vertexShader: `varying vec3 vNormal; void main(){ vNormal = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        // Glow hugs the limb and fades towards the disc centre, so it still reads as a halo when the planet turns translucent.
        fragmentShader: `varying vec3 vNormal; uniform float uOpacity; uniform vec3 uColor; void main(){ float d = abs(dot(vNormal, vec3(0.0, 0.0, 1.0))); float intensity = pow(0.62 + d, 2.2) * (1.0 - smoothstep(0.42, 0.7, d)); gl_FragColor = vec4(uColor, 1.0) * intensity * uOpacity; }`,
      }),
    [],
  );
  const lights = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uMap: { value: lightMap },
          uSun: { value: LIGHTING.none.position.clone().normalize() },
          uOpacity: { value: 1 },
        },
        vertexShader: `varying vec3 vNormal; varying vec2 vUv; void main(){ vUv = uv; vNormal = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform sampler2D uMap; uniform vec3 uSun; uniform float uOpacity; varying vec3 vNormal; varying vec2 vUv; void main(){ float night = smoothstep(0.18, -0.25, dot(normalize(vNormal), uSun)); vec3 city = texture2D(uMap, vUv).rgb; gl_FragColor = vec4(city, night * uOpacity); }`,
      }),
    [lightMap],
  );
  // The hologram reads the specular map (bright = water) so continents and coastlines
  // are drawn as data while the oceans stay translucent.
  const hologram = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uMask: { value: specMap } },
        vertexShader: `varying vec3 vNormal; varying vec2 vUv; void main(){ vUv = uv; vNormal = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform sampler2D uMask; uniform float uTime; uniform float uOpacity;
          varying vec3 vNormal; varying vec2 vUv;
          void main(){
            float facing = abs(dot(vNormal, vec3(0.0, 0.0, 1.0)));
            float fresnel = pow(1.0 - facing, 1.7);
            float water = texture2D(uMask, vUv).r;
            float land = 1.0 - smoothstep(0.3, 0.6, water);
            float e = 0.002;
            float wx = texture2D(uMask, vUv + vec2(e, 0.0)).r - texture2D(uMask, vUv - vec2(e, 0.0)).r;
            float wy = texture2D(uMask, vUv + vec2(0.0, e)).r - texture2D(uMask, vUv - vec2(0.0, e)).r;
            float coast = clamp(length(vec2(wx, wy)) * 2.4, 0.0, 1.0);
            float gx = smoothstep(0.47, 0.5, abs(fract(vUv.x * 24.0) - 0.5));
            float gy = smoothstep(0.47, 0.5, abs(fract(vUv.y * 12.0) - 0.5));
            float scan = smoothstep(0.485, 0.5, abs(fract(vUv.y - uTime * 0.06) - 0.5));
            float sweep = smoothstep(0.42, 0.5, abs(fract(vUv.x + uTime * 0.035) - 0.5));
            float body = land * 0.24 * (0.35 + 0.65 * facing);
            float lines = (gx + gy) * 0.1 + coast * 0.95 + scan * 0.16 + sweep * land * 0.22;
            float alpha = (fresnel * 0.55 + body + lines + 0.02) * uOpacity;
            vec3 deep = vec3(0.08, 0.32, 0.74);
            vec3 cyan = vec3(0.42, 0.91, 1.0);
            vec3 gold = vec3(0.85, 0.71, 0.42);
            vec3 color = mix(deep, cyan, clamp(fresnel * 0.8 + coast + land * 0.85, 0.0, 1.0));
            color = mix(color, gold, scan * 0.5);
            gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
          }`,
      }),
    [specMap],
  );
  const scanMaterial = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#55b8ff", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    [],
  );
  const markerMaterials = useMemo(
    () => ({
      warning: new THREE.MeshBasicMaterial({ color: "#e34d5b", transparent: true, opacity: 0.4 }),
      observe: new THREE.MeshBasicMaterial({ color: "#6be8ff", transparent: true, opacity: 0.4 }),
    }),
    [],
  );
  const guardMaterial = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#6be8ff", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    [],
  );

  useEffect(() => {
    return () => {
      atmosphere.dispose();
      lights.dispose();
      hologram.dispose();
      scanMaterial.dispose();
      guardMaterial.dispose();
      markerMaterials.warning.dispose();
      markerMaterials.observe.dispose();
    };
  }, [atmosphere, guardMaterial, hologram, lights, markerMaterials, scanMaterial]);

  useFrame((state, delta) => {
    const target = mode === "holographic" ? 1 : 0;
    const speed = reducedMotion ? 10 : 1.6;
    mix.current = THREE.MathUtils.damp(mix.current, target, speed, delta);
    const m = mix.current;
    const elapsed = reducedMotion ? 0 : state.clock.elapsedTime;

    if (group.current && spinning && !reducedMotion) group.current.rotation.y += delta * 0.045;
    if (clouds.current && !reducedMotion) clouds.current.rotation.y += delta * 0.055;
    // A faint ghost of the real planet stays under the hologram so the transformation reads as data over matter.
    if (earthMat.current) earthMat.current.opacity = 1 - m * 0.97;
    if (cloudMat.current) cloudMat.current.opacity = 0.42 * (1 - m);
    lights.uniforms.uOpacity.value = 1 - m;
    hologram.uniforms.uOpacity.value = m;
    hologram.uniforms.uTime.value = elapsed;
    atmosphere.uniforms.uOpacity.value = 1 - m * 0.35;
    scanMaterial.opacity = m * 0.55;
    markerMaterials.warning.opacity = quiet ? 0 : 0.35 + m * 0.65;
    markerMaterials.observe.opacity = quiet ? 0 : 0.35 + m * 0.65;

    if (scanA.current && scanB.current) {
      scanA.current.rotation.z = elapsed * 0.25;
      scanA.current.rotation.x = Math.PI / 2 + Math.sin(elapsed * 0.3) * 0.35;
      scanB.current.rotation.z = -elapsed * 0.18;
      scanB.current.rotation.y = Math.PI / 3 + Math.cos(elapsed * 0.22) * 0.3;
      scanA.current.visible = m > 0.02;
      scanB.current.visible = m > 0.02;
    }

    const lighting = LIGHTING[treatment];
    if (sun.current) {
      sun.current.color.lerp(lighting.color, Math.min(1, delta * 1.2));
      sun.current.intensity = THREE.MathUtils.damp(sun.current.intensity, lighting.intensity, 1.4, delta);
      sun.current.position.lerp(lighting.position, Math.min(1, delta * 0.9));
      (lights.uniforms.uSun.value as THREE.Vector3).copy(sun.current.position).normalize();
    }
    if (ambient.current) ambient.current.intensity = THREE.MathUtils.damp(ambient.current.intensity, lighting.ambient, 1.4, delta);
    (atmosphere.uniforms.uColor.value as THREE.Color).lerp(lighting.glow, Math.min(1, delta * 1.2));

    ringCurrent.current = THREE.MathUtils.damp(ringCurrent.current, treatment === "ring" ? 1 : 0, 1.3, delta);
    guardMaterial.opacity = ringCurrent.current * 0.8;
    if (guard.current) {
      guard.current.visible = ringCurrent.current > 0.02;
      guard.current.rotation.y = elapsed * 0.12;
      guard.current.scale.setScalar(1.2 + (1 - ringCurrent.current) * 0.6);
    }

    approachCurrent.current = THREE.MathUtils.damp(approachCurrent.current, approach, 1.4, delta);
    state.camera.position.z = 3.55 - approachCurrent.current * 1.15;
    state.camera.lookAt(0, 0, 0);
  });

  return (
    <>
      {/* lights stay in world space so the planet turns beneath the sun */}
      <ambientLight ref={ambient} intensity={0.18} color="#8ea4c8" />
      <directionalLight ref={sun} position={[5, 1.2, 2]} intensity={3.1} color="#fff1d2" />
    <group ref={group} rotation={[0, Math.PI, 0]}>
      <mesh>
        <sphereGeometry args={[1, 72, 72]} />
        <meshPhongMaterial ref={earthMat} map={colorMap} normalMap={normalMap} specularMap={specMap} shininess={14} transparent />
      </mesh>
      <mesh ref={clouds} scale={1.012}>
        <sphereGeometry args={[1, 48, 48]} />
        <meshPhongMaterial ref={cloudMat} map={cloudMap} transparent opacity={0.42} depthWrite={false} />
      </mesh>
      <mesh scale={1.001}>
        <sphereGeometry args={[1, 48, 48]} />
        <primitive object={lights} attach="material" />
      </mesh>
      <mesh scale={1.004}>
        <sphereGeometry args={[1, 64, 64]} />
        <primitive object={hologram} attach="material" />
      </mesh>
      <mesh scale={1.14}>
        <sphereGeometry args={[1, 48, 48]} />
        <primitive object={atmosphere} attach="material" />
      </mesh>
      {/* scanning rings, holographic mode only */}
      <mesh ref={scanA} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.22, 0.0045, 8, 160]} />
        <primitive object={scanMaterial} attach="material" />
      </mesh>
      <mesh ref={scanB} rotation={[Math.PI / 3, Math.PI / 3, 0]}>
        <torusGeometry args={[1.3, 0.003, 8, 160]} />
        <primitive object={scanMaterial} attach="material" />
      </mesh>
      {/* protective ring, probation treatment */}
      <group ref={guard} rotation={[0.35, 0, 0.2]}>
        <mesh>
          <torusGeometry args={[1.42, 0.012, 12, 200]} />
          <primitive object={guardMaterial} attach="material" />
        </mesh>
        <mesh>
          <torusGeometry args={[1.5, 0.003, 8, 200]} />
          <primitive object={guardMaterial} attach="material" />
        </mesh>
        {Array.from({ length: 12 }, (_, index) => {
          const angle = (index / 12) * Math.PI * 2;
          return (
            <mesh key={index} position={[Math.cos(angle) * 1.42, 0, Math.sin(angle) * 1.42]}>
              <sphereGeometry args={[0.012, 8, 8]} />
              <primitive object={guardMaterial} attach="material" />
            </mesh>
          );
        })}
      </group>
      {!quiet &&
        planetMarkers.map((marker, index) => {
          const position = latLonToVector3(marker.lat, marker.lon, 1.05);
          const next = planetMarkers[(index + 1) % planetMarkers.length];
          const end = latLonToVector3(next.lat, next.lon, 1.05);
          const mid = new THREE.Vector3(...position)
            .add(new THREE.Vector3(...end))
            .multiplyScalar(0.5)
            .normalize()
            .multiplyScalar(1.35);
          const points = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...position), mid, new THREE.Vector3(...end)).getPoints(24);
          const label = labels.find((item) => item.id === marker.id);
          const selected = selectedId === marker.evidenceId;
          return (
            <group key={marker.id}>
              <Line points={points} color="#55b8ff" transparent opacity={mode === "holographic" ? 0.45 : 0} />
              <group position={position}>
                <mesh
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelect?.(marker.evidenceId);
                  }}
                  onPointerOver={() => {
                    document.body.style.cursor = "pointer";
                  }}
                  onPointerOut={() => {
                    document.body.style.cursor = "";
                  }}
                >
                  <sphereGeometry args={[selected ? 0.034 : 0.022, 16, 16]} />
                  <primitive object={markerMaterials[marker.tone]} attach="material" />
                </mesh>
                <mesh scale={selected ? 1.6 : 1}>
                  <ringGeometry args={[0.04, 0.046, 32]} />
                  <meshBasicMaterial color={marker.tone === "warning" ? "#e34d5b" : "#6be8ff"} transparent opacity={mode === "holographic" ? 0.7 : 0} side={THREE.DoubleSide} />
                </mesh>
                {label && (
                  <sprite position={[0, 0.1, 0]} scale={[0.44, 0.11, 1]}>
                    <spriteMaterial map={label.texture} transparent depthWrite={false} opacity={mode === "holographic" ? 1 : 0} />
                  </sprite>
                )}
              </group>
            </group>
          );
        })}
    </group>
    </>
  );
}

export default function EarthScene(props: EarthProps) {
  return (
    <Canvas
      className="earth-canvas"
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 3.55], fov: 42 }}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      onCreated={({ gl }) => gl.setClearColor("#050509")}
    >
      <Stars radius={80} depth={40} count={1400} factor={3} fade speed={props.reducedMotion ? 0 : 0.25} />
      <Suspense fallback={null}>
        <Globe {...props} />
      </Suspense>
      {props.interactive && <OrbitControls enablePan={false} minDistance={1.7} maxDistance={4.5} enableDamping />}
    </Canvas>
  );
}
