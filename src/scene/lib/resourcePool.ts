import * as THREE from "three";

/**
 * Shared procedural Three.js geometry and base material pool to minimize draw-call
 * allocations and ensure deterministic GPU cleanup on scene unmount.
 */
export interface SharedSceneResources {
  readonly boxGeo: THREE.BoxGeometry;
  readonly cylinderGeo: THREE.CylinderGeometry;
  readonly hexPrismGeo: THREE.CylinderGeometry;
  readonly octahedronGeo: THREE.OctahedronGeometry;
  readonly torusRingGeo: THREE.TorusGeometry;
  readonly sphereGeo: THREE.SphereGeometry;
  readonly packetSphereGeo: THREE.SphereGeometry;
  readonly basePedestalGeo: THREE.BoxGeometry;
  readonly edgeConeGeo: THREE.ConeGeometry;
  readonly unitPlaneGeo: THREE.PlaneGeometry;
  readonly baseBodyMat: THREE.MeshStandardMaterial;
  readonly darkChassisMat: THREE.MeshStandardMaterial;
  readonly metalTrimMat: THREE.MeshStandardMaterial;
  dispose(): void;
}

export function createSharedSceneResources(): SharedSceneResources {
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylinderGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 20);
  const hexPrismGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.85, 6);
  const octahedronGeo = new THREE.OctahedronGeometry(0.62, 0);
  const torusRingGeo = new THREE.TorusGeometry(0.88, 0.045, 10, 32);
  const sphereGeo = new THREE.SphereGeometry(0.45, 16, 12);
  const packetSphereGeo = new THREE.SphereGeometry(0.11, 10, 10);
  const basePedestalGeo = new THREE.BoxGeometry(1.42, 0.14, 1.42);
  const edgeConeGeo = new THREE.ConeGeometry(0.08, 0.18, 3);
  const unitPlaneGeo = new THREE.PlaneGeometry(1, 1);

  const baseBodyMat = new THREE.MeshStandardMaterial({
    color: "#111b2e",
    roughness: 0.42,
    metalness: 0.35,
  });

  const darkChassisMat = new THREE.MeshStandardMaterial({
    color: "#0b1220",
    roughness: 0.55,
    metalness: 0.25,
  });

  const metalTrimMat = new THREE.MeshStandardMaterial({
    color: "#334155",
    roughness: 0.32,
    metalness: 0.65,
  });

  return {
    boxGeo,
    cylinderGeo,
    hexPrismGeo,
    octahedronGeo,
    torusRingGeo,
    sphereGeo,
    packetSphereGeo,
    basePedestalGeo,
    edgeConeGeo,
    unitPlaneGeo,
    baseBodyMat,
    darkChassisMat,
    metalTrimMat,
    dispose(): void {
      boxGeo.dispose();
      cylinderGeo.dispose();
      hexPrismGeo.dispose();
      octahedronGeo.dispose();
      torusRingGeo.dispose();
      sphereGeo.dispose();
      packetSphereGeo.dispose();
      basePedestalGeo.dispose();
      edgeConeGeo.dispose();
      unitPlaneGeo.dispose();
      baseBodyMat.dispose();
      darkChassisMat.dispose();
      metalTrimMat.dispose();
    },
  };
}
