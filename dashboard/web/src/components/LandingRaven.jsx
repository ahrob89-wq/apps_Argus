import { useEffect, useRef, useState } from 'react';
import { Bird } from 'lucide-react';
import ravenAssetUrl from '../../crow.glb?url';
import stoneAssetUrl from '../../obj_nat_rock_01.glb?url';

let ravenModelPromise;
let stoneModelPromise;

function loadRavenModel(GLTFLoader) {
  if (!ravenModelPromise) {
    ravenModelPromise = new GLTFLoader().loadAsync(ravenAssetUrl).catch((error) => {
      ravenModelPromise = undefined;
      throw error;
    });
  }
  return ravenModelPromise;
}

function loadStoneModel(GLTFLoader) {
  if (!stoneModelPromise) {
    stoneModelPromise = new GLTFLoader().loadAsync(stoneAssetUrl).catch((error) => {
      stoneModelPromise = undefined;
      throw error;
    });
  }
  return stoneModelPromise;
}

function smoothStep(edge0, edge1, value) {
  const amount = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return amount * amount * (3 - 2 * amount);
}

function createRavenRig(THREE, sourceMesh, bounds) {
  const geometry = sourceMesh.geometry.clone();
  const positions = geometry.getAttribute('position');
  const skinIndices = new Uint16Array(positions.count * 4);
  const skinWeights = new Float32Array(positions.count * 4);
  const size = bounds.getSize(new THREE.Vector3());
  const min = bounds.min;
  const hip = new THREE.Vector3(min.x + size.x * 0.36, min.y + size.y * 0.32, 0.01);
  const knee = new THREE.Vector3(min.x + size.x * 0.43, min.y + size.y * 0.20, 0.01);
  const ankle = new THREE.Vector3(min.x + size.x * 0.44, min.y + size.y * 0.07, 0.01);
  const base = new THREE.Vector3(min.x + size.x * 0.46, min.y + size.y * 0.56, 0);
  const mid = new THREE.Vector3(min.x + size.x * 0.37, min.y + size.y * 0.70, 0);
  const head = new THREE.Vector3(min.x + size.x * 0.25, min.y + size.y * 0.80, 0);

  for (let vertex = 0; vertex < positions.count; vertex += 1) {
    const x = positions.getX(vertex);
    const y = positions.getY(vertex);
    const headWeight = (1 - smoothStep(-0.12, 0.10, x)) * smoothStep(0.13, 0.28, y);
    const neckRegion = (1 - smoothStep(-0.20, 0.15, x))
      * smoothStep(-0.15, 0.08, y)
      * (1 - smoothStep(0.22, 0.31, y));
    const neckWeight = neckRegion * (1 - headWeight) * 0.85;
    const offset = vertex * 4;
    const legProgress = Math.max(0, Math.min(1, (-0.25 - y) / 0.16));
    const legCenterX = knee.x + legProgress * (ankle.x - knee.x);
    const legWidth = 1 - smoothStep(0.02, 0.075, Math.abs(x - legCenterX));
    const legDepth = 1 - smoothStep(0.025, 0.075, Math.abs(positions.getZ(vertex) - 0.01));
    const legZone = legWidth * legDepth * (1 - smoothStep(-0.40, -0.24, y));

    if (legZone > 0.01) {
      const legWeight = legZone * 0.92;
      const footWeight = smoothStep(0.72, 0.96, legProgress);
      skinIndices[offset] = 1;
      skinIndices[offset + 1] = 6;
      skinIndices[offset + 2] = 7;
      skinIndices[offset + 3] = 7;
      skinWeights[offset] = 1 - legWeight;
      skinWeights[offset + 1] = legWeight * (1 - footWeight);
      skinWeights[offset + 2] = legWeight * footWeight;
      skinWeights[offset + 3] = 0;
    } else {
      const bodyWeight = 1 - headWeight - neckWeight;
      skinIndices[offset] = 1;
      skinIndices[offset + 1] = 2;
      skinIndices[offset + 2] = 3;
      skinIndices[offset + 3] = 4;
      skinWeights[offset] = bodyWeight;
      skinWeights[offset + 1] = neckWeight * 0.28;
      skinWeights[offset + 2] = neckWeight * 0.72;
      skinWeights[offset + 3] = headWeight;
    }
  }

  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

  const rootBone = new THREE.Bone();
  const bodyBone = new THREE.Bone();
  const neckBaseBone = new THREE.Bone();
  const neckMidBone = new THREE.Bone();
  const headBone = new THREE.Bone();
  const legRootBone = new THREE.Bone();
  const legKneeBone = new THREE.Bone();
  const footBone = new THREE.Bone();
  rootBone.name = 'ArgusRoot';
  bodyBone.name = 'Body';
  neckBaseBone.name = 'NeckBase';
  neckMidBone.name = 'NeckMid';
  headBone.name = 'Head';
  legRootBone.name = 'LegRoot';
  legKneeBone.name = 'LegKnee';
  footBone.name = 'Foot';
  rootBone.add(bodyBone);
  bodyBone.add(neckBaseBone);
  neckBaseBone.add(neckMidBone);
  neckMidBone.add(headBone);
  bodyBone.add(legRootBone);
  legRootBone.add(legKneeBone);
  legKneeBone.add(footBone);
  neckBaseBone.position.copy(base);
  neckMidBone.position.copy(mid).sub(base);
  headBone.position.copy(head).sub(mid);
  legRootBone.position.copy(hip);
  legKneeBone.position.copy(knee).sub(hip);
  footBone.position.copy(ankle).sub(knee);

  const skinnedMesh = new THREE.SkinnedMesh(geometry, sourceMesh.material);
  skinnedMesh.name = sourceMesh.name;
  skinnedMesh.position.copy(sourceMesh.position);
  skinnedMesh.quaternion.copy(sourceMesh.quaternion);
  skinnedMesh.scale.copy(sourceMesh.scale);
  skinnedMesh.matrix.copy(sourceMesh.matrix);
  skinnedMesh.matrixAutoUpdate = sourceMesh.matrixAutoUpdate;
  skinnedMesh.visible = sourceMesh.visible;
  skinnedMesh.layers.mask = sourceMesh.layers.mask;
  skinnedMesh.castShadow = sourceMesh.castShadow;
  skinnedMesh.receiveShadow = sourceMesh.receiveShadow;
  skinnedMesh.frustumCulled = sourceMesh.frustumCulled;
  skinnedMesh.renderOrder = sourceMesh.renderOrder;
  skinnedMesh.userData = { ...sourceMesh.userData };
  sourceMesh.parent.add(skinnedMesh);
  skinnedMesh.add(rootBone);
  skinnedMesh.updateMatrixWorld(true);

  const bones = [
    rootBone,
    bodyBone,
    neckBaseBone,
    neckMidBone,
    headBone,
    legRootBone,
    legKneeBone,
    footBone
  ];
  const skeleton = new THREE.Skeleton(bones);
  skeleton.calculateInverses();
  skinnedMesh.bind(skeleton, skinnedMesh.matrixWorld);
  sourceMesh.parent.remove(sourceMesh);

  return {
    neckBaseBone,
    neckMidBone,
    headBone,
    legRootBone,
    legKneeBone,
    footBone,
    footRestPosition: footBone.position.clone(),
    geometry,
    skeleton
  };
}

export default function LandingRaven({ language, prefersReducedMotion }) {
  const hostRef = useRef(null);
  const canvasHostRef = useRef(null);
  const rotationRootRef = useRef(null);
  const dragRef = useRef({ pointerId: null, lastX: 0, startX: 0, startY: 0, moved: false });
  const pointerRef = useRef({ active: false, x: 0, y: 0 });
  const hopTriggerRef = useRef(0);
  const reducedMotionRef = useRef(prefersReducedMotion);
  const requestFrameRef = useRef(null);
  const [status, setStatus] = useState('loading');
  const [featherBursts, setFeatherBursts] = useState([]);
  reducedMotionRef.current = prefersReducedMotion;

  useEffect(() => {
    if (prefersReducedMotion) pointerRef.current.active = false;
    requestFrameRef.current?.();
  }, [prefersReducedMotion]);

  useEffect(() => {
    let cancelled = false;
    let renderer;
    let frame = 0;
    let lastFrame = 0;
    let visible = true;
    let resizeObserver;
    let intersectionObserver;
    let scene;
    let camera;
    let THREE;
    let headMotion;
    let ravenModelGroup = null;
    let animationStart = 0;
    let nextGlanceAt = 3;
    let glanceStart = 0;
    let glanceSide = 1;
    let glanceActive = false;
    let wasTracking = false;
    let nextLegLiftAt = 5;
    let legLiftStart = 0;
    let legLiftActive = false;
    let lastHandledHop = 0;
    let hopActive = false;
    let hopStart = 0;
    const modelMaterials = new Set();
    const modelGeometries = new Set();
    const modelSkeletons = new Set();
    const draw = () => {
      if (!cancelled && renderer && scene && camera) renderer.render(scene, camera);
    };

    const renderFrame = (timestamp) => {
      frame = 0;
      if (cancelled || !renderer || !headMotion) return;
      if (reducedMotionRef.current) {
        headMotion.rotation.set(0, 0, 0);
        headMotion.neckBaseBone.rotation.set(0, 0, 0);
        headMotion.neckMidBone.rotation.set(0, 0, 0);
        headMotion.headBone.rotation.set(0, 0, 0);
        headMotion.legRootBone.rotation.set(0, 0, 0);
        headMotion.legKneeBone.rotation.set(0, 0, 0);
        headMotion.footBone.rotation.set(0, 0, 0);
        headMotion.footBone.position.copy(headMotion.footRestPosition);
        headMotion.legLift = 0;
        draw();
        return;
      }

      const delta = lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.05) : 1 / 30;
      if (timestamp - lastFrame >= 1000 / 30) {
        lastFrame = timestamp;
        const elapsed = (timestamp - animationStart) / 1000;
        const pointer = pointerRef.current;
        let targetYaw = 0;
        let targetPitch = 0;
        let targetCant = 0;

        if (pointer.active) {
          if (!wasTracking) {
            glanceActive = false;
            nextGlanceAt = elapsed + 3;
          }
          wasTracking = true;
          targetYaw = pointer.x * 0.25;
          targetPitch = pointer.y * 0.17;
          targetCant = pointer.x * 0.07;
        } else {
          if (wasTracking) {
            wasTracking = false;
            glanceActive = false;
            nextGlanceAt = elapsed + 3;
          }
          if (!glanceActive && elapsed >= nextGlanceAt) {
            glanceActive = true;
            glanceStart = elapsed;
            glanceSide *= -1;
            nextGlanceAt = elapsed + 3;
          }
          if (glanceActive) {
            const phase = elapsed - glanceStart;
            if (phase < 0.32) {
              const progress = phase / 0.32;
              const eased = progress * progress * (3 - 2 * progress);
              targetYaw = glanceSide * 0.42 * eased;
              targetPitch = -glanceSide * 0.06 * eased;
              targetCant = glanceSide * 0.22 * eased;
            } else if (phase < 0.50) {
              targetYaw = glanceSide * 0.42;
              targetPitch = -glanceSide * 0.06;
              targetCant = glanceSide * 0.22;
            } else if (phase < 0.92) {
              const progress = (phase - 0.50) / 0.42;
              const eased = progress * progress * (3 - 2 * progress);
              targetYaw = glanceSide * 0.42 * (1 - eased);
              targetPitch = -glanceSide * 0.06 * (1 - eased);
              targetCant = glanceSide * 0.22 * (1 - eased);
            } else {
              glanceActive = false;
            }
          }
        }

        headMotion.rotation.x = THREE.MathUtils.damp(
          headMotion.rotation.x,
          targetYaw,
          9,
          delta
        );
        headMotion.rotation.y = THREE.MathUtils.damp(
          headMotion.rotation.y,
          targetPitch,
          9,
          delta
        );
        headMotion.rotation.z = THREE.MathUtils.damp(
          headMotion.rotation.z,
          targetCant,
          9,
          delta
        );
        headMotion.neckBaseBone.rotation.y = headMotion.rotation.x * 0.12;
        headMotion.neckMidBone.rotation.y = headMotion.rotation.x * 0.20;
        headMotion.headBone.rotation.y = headMotion.rotation.x * 0.68;
        const headTilt = headMotion.rotation.y + headMotion.rotation.z;
        headMotion.neckBaseBone.rotation.z = headTilt * 0.12;
        headMotion.neckMidBone.rotation.z = headTilt * 0.20;
        headMotion.headBone.rotation.z = headTilt * 0.68;
        if (!legLiftActive && elapsed >= nextLegLiftAt) {
          legLiftActive = true;
          legLiftStart = elapsed;
          nextLegLiftAt = elapsed + 5;
        }
        let targetLegLift = 0;
        if (legLiftActive) {
          const phase = elapsed - legLiftStart;
          if (phase < 0.40) {
            targetLegLift = smoothStep(0, 0.40, phase);
          } else if (phase < 0.88) {
            targetLegLift = 1 - smoothStep(0.40, 0.88, phase);
          } else {
            legLiftActive = false;
          }
        }
        headMotion.legLift = THREE.MathUtils.damp(headMotion.legLift, targetLegLift, 11, delta);
        headMotion.legRootBone.rotation.z = -0.08 * headMotion.legLift;
        headMotion.legKneeBone.rotation.z = 1.10 * headMotion.legLift;
        headMotion.footBone.rotation.z = -0.45 * headMotion.legLift;
        headMotion.footBone.position.y = headMotion.footRestPosition.y
          + 0.035 * headMotion.legLift;

        if (hopTriggerRef.current > lastHandledHop) {
          lastHandledHop = hopTriggerRef.current;
          hopActive = true;
          hopStart = elapsed;
        }
        if (ravenModelGroup) {
          if (hopActive) {
            const hopPhase = (elapsed - hopStart) / 0.56;
            if (hopPhase >= 1) {
              hopActive = false;
              ravenModelGroup.position.y = 0;
              ravenModelGroup.rotation.z = 0;
            } else {
              const arc = Math.sin(hopPhase * Math.PI);
              ravenModelGroup.position.y = arc * 0.16;
              ravenModelGroup.rotation.z = Math.sin(hopPhase * Math.PI * 2) * 0.045;
              headMotion.headBone.rotation.z += arc * 0.12;
            }
          } else {
            ravenModelGroup.position.y = 0;
            ravenModelGroup.rotation.z = 0;
          }
        }
        draw();
      }

      if (visible) frame = window.requestAnimationFrame(renderFrame);
    };

    const requestFrame = () => {
      if (cancelled || !visible) return;
      if (reducedMotionRef.current) {
        draw();
      } else if (!frame) {
        frame = window.requestAnimationFrame(renderFrame);
      }
    };

    requestFrameRef.current = requestFrame;

    const initialize = async () => {
      try {
        const [threeModule, { GLTFLoader }] = await Promise.all([
          import('three'),
          import('three/addons/loaders/GLTFLoader.js')
        ]);
        THREE = threeModule;
        if (cancelled || !hostRef.current || !canvasHostRef.current) return;

        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: 'low-power'
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        renderer.domElement.className = 'landing-raven-canvas';
        renderer.domElement.setAttribute('aria-hidden', 'true');
        canvasHostRef.current.replaceChildren(renderer.domElement);

        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
        scene.add(new THREE.HemisphereLight(0xdff4e7, 0x141b17, 1.45));

        const keyLight = new THREE.DirectionalLight(0xfff5e8, 2.1);
        keyLight.position.set(-2.2, 3.2, 4);
        scene.add(keyLight);

        const fillLight = new THREE.DirectionalLight(0xd4f2e0, 0.85);
        fillLight.position.set(2.5, 0.8, 2.7);
        scene.add(fillLight);

        const rimLight = new THREE.PointLight(0x65c995, 4.5, 7, 2);
        rimLight.position.set(-1.6, 1.2, -1.2);
        scene.add(rimLight);

        const [gltf, stoneGltf] = await Promise.all([
          loadRavenModel(GLTFLoader),
          loadStoneModel(GLTFLoader)
        ]);
        if (cancelled) {
          renderer.dispose();
          return;
        }

        const model = gltf.scene.clone(true);
        ravenModelGroup = model;
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const largestDimension = Math.max(size.x, size.y, size.z);
        const scale = 1.9 / largestDimension;

        const centeredModel = new THREE.Group();
        centeredModel.position.copy(center).multiplyScalar(-1);
        centeredModel.add(model);
        centeredModel.scale.setScalar(scale);

        const stone = new THREE.Group();
        stone.rotation.y = Math.PI / 2;
        stone.scale.setScalar(0.0088);
        stone.add(stoneGltf.scene.clone(true));
        stone.traverse((object) => {
          if (!object.isMesh) return;
          object.geometry = object.geometry.clone();
          modelGeometries.add(object.geometry);
          const sourceMaterials = Array.isArray(object.material)
            ? object.material
            : [object.material];
          const clonedMaterials = sourceMaterials.map((sourceMaterial) => {
            const material = sourceMaterial.clone();
            if (material.color) material.color.set(0xe8ba84);
            if ('roughness' in material) material.roughness = 0.94;
            if ('metalness' in material) material.metalness = 0.02;
            modelMaterials.add(material);
            return material;
          });
          object.material = Array.isArray(object.material) ? clonedMaterials : clonedMaterials[0];
          object.castShadow = true;
          object.receiveShadow = true;
        });
        stone.updateMatrixWorld(true);
        const stoneBounds = new THREE.Box3().setFromObject(stone);
        const stoneCenter = stoneBounds.getCenter(new THREE.Vector3());
        stone.position.set(
          bounds.min.x + size.x * 0.44 - stoneCenter.x,
          bounds.min.y - stoneBounds.max.y + 0.025,
          center.z - stoneCenter.z
        );
        centeredModel.add(stone);

        const meshObjects = [];
        model.traverse((object) => {
          if (object.isMesh) meshObjects.push(object);
        });
        meshObjects.forEach((object) => {
          const sourceMaterials = Array.isArray(object.material)
            ? object.material
            : [object.material];
          const clonedMaterials = sourceMaterials.map((sourceMaterial) => {
            const material = sourceMaterial.clone();
            modelMaterials.add(material);
            return material;
          });
          object.material = Array.isArray(object.material) ? clonedMaterials : clonedMaterials[0];
          if (!headMotion) {
            const rig = createRavenRig(THREE, object, bounds);
            modelGeometries.add(rig.geometry);
            modelSkeletons.add(rig.skeleton);
            headMotion = {
              ...rig,
              rotation: new THREE.Vector3(),
              legLift: 0
            };
          }
        });

        centeredModel.updateMatrixWorld(true);
        const compositionBounds = new THREE.Box3().setFromObject(centeredModel);
        const compositionSize = compositionBounds.getSize(new THREE.Vector3());
        const compositionCenter = compositionBounds.getCenter(new THREE.Vector3());
        const rotationRoot = new THREE.Group();
        rotationRoot.position.copy(compositionCenter);
        centeredModel.position.sub(compositionCenter);
        rotationRoot.add(centeredModel);
        scene.add(rotationRoot);
        rotationRootRef.current = rotationRoot;

        const fitCamera = () => {
          const { width, height } = hostRef.current.getBoundingClientRect();
          if (!width || !height) return;
          camera.aspect = width / height;
          const verticalFov = THREE.MathUtils.degToRad(camera.fov);
          const verticalDistance = compositionSize.y / (2 * Math.tan(verticalFov / 2));
          const horizontalDiameter = Math.hypot(compositionSize.x, compositionSize.z);
          const horizontalDistance = horizontalDiameter
            / (2 * Math.tan(verticalFov / 2) * camera.aspect);
          camera.position.set(
            compositionCenter.x,
            compositionCenter.y,
            compositionCenter.z + Math.max(verticalDistance, horizontalDistance) * 1.2
          );
          camera.lookAt(compositionCenter);
          camera.updateProjectionMatrix();
          renderer.setSize(width, height, false);
          requestFrame();
        };

        resizeObserver = new ResizeObserver(fitCamera);
        resizeObserver.observe(hostRef.current);
        fitCamera();

        animationStart = performance.now();
        if ('IntersectionObserver' in window) {
          intersectionObserver = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible) requestFrame();
            else if (frame) {
              window.cancelAnimationFrame(frame);
              frame = 0;
            }
          }, { threshold: 0.01 });
          intersectionObserver.observe(hostRef.current);
        }

        setStatus('ready');
        requestFrame();
      } catch (error) {
        if (cancelled) return;
        console.error('Unable to load the Argus raven model.', error);
        setStatus('error');
      }
    };

    initialize();

    return () => {
      cancelled = true;
      if (requestFrameRef.current === requestFrame) requestFrameRef.current = null;
      if (frame) window.cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      modelMaterials.forEach((material) => material.dispose());
      modelGeometries.forEach((geometry) => geometry.dispose());
      modelSkeletons.forEach((skeleton) => skeleton.dispose());
      rotationRootRef.current = null;
      dragRef.current = { pointerId: null, lastX: 0, startX: 0, startY: 0, moved: false };
      renderer?.dispose();
      canvasHostRef.current?.replaceChildren();
    };
  }, []);

  const spawnFeatherBurst = () => {
    if (prefersReducedMotion) return;
    const burstId = Date.now() + Math.random();
    const pieces = Array.from({ length: 8 }, (_, idx) => {
      const angle = (-155 + idx * 38 + (Math.random() * 14 - 7)) * (Math.PI / 180);
      const dist = 62 + Math.random() * 58;
      return {
        id: `${burstId}-${idx}`,
        emerald: idx % 2 === 0,
        dx: `${(Math.cos(angle) * dist).toFixed(1)}px`,
        dy: `${(Math.sin(angle) * dist - 14).toFixed(1)}px`,
        rot: `${((Math.random() * 140) - 70).toFixed(0)}deg`,
        delay: `${(idx * 24)}ms`,
        scale: (0.78 + Math.random() * 0.4).toFixed(2)
      };
    });
    setFeatherBursts((prev) => [...prev.slice(-16), ...pieces]);
    window.setTimeout(() => {
      setFeatherBursts((prev) => prev.filter((item) => !item.id.startsWith(`${burstId}-`)));
    }, 1250);
  };

  const handlePointerMove = (event) => {
    if (dragRef.current.pointerId === event.pointerId) {
      if (
        Math.abs(event.clientX - dragRef.current.startX) > 6
        || Math.abs(event.clientY - dragRef.current.startY) > 6
      ) {
        dragRef.current.moved = true;
      }
      const deltaX = event.clientX - dragRef.current.lastX;
      dragRef.current.lastX = event.clientX;
      if (rotationRootRef.current) {
        rotationRootRef.current.rotation.y += deltaX * 0.012;
        pointerRef.current.active = false;
        requestFrameRef.current?.();
      }
      return;
    }
    if (prefersReducedMotion || event.pointerType !== 'mouse') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    const headArea = { left: 0.16, right: 0.46, top: 0.07, bottom: 0.36 };
    if (x < headArea.left || x > headArea.right || y < headArea.top || y > headArea.bottom) {
      pointerRef.current.active = false;
      return;
    }

    pointerRef.current = {
      active: true,
      x: Math.max(-1, Math.min(1, ((x - headArea.left) / (headArea.right - headArea.left) - 0.5) * 2)),
      y: Math.max(-1, Math.min(1, ((y - headArea.top) / (headArea.bottom - headArea.top) - 0.5) * 2))
    };
  };

  const handlePointerDown = (event) => {
    if (event.button !== 0 || !rotationRootRef.current) return;
    dragRef.current = {
      pointerId: event.pointerId,
      lastX: event.clientX,
      startX: event.clientX,
      startY: event.clientY,
      moved: false
    };
    pointerRef.current.active = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const endPointerDrag = (event) => {
    if (dragRef.current.pointerId !== event.pointerId) return;
    const wasClick = !dragRef.current.moved && event.type === 'pointerup';
    dragRef.current = { pointerId: null, lastX: 0, startX: 0, startY: 0, moved: false };
    pointerRef.current.active = false;
    if (wasClick && status === 'ready') {
      hopTriggerRef.current += 1;
      spawnFeatherBurst();
    }
    requestFrameRef.current?.();
  };

  const handleKeyDown = (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    if (rotationRootRef.current) {
      rotationRootRef.current.rotation.y += event.key === 'ArrowLeft' ? 0.15 : -0.15;
      requestFrameRef.current?.();
    }
  };

  const resetPointer = () => {
    pointerRef.current.active = false;
  };

  const handlePointerCancel = (event) => {
    endPointerDrag(event);
    resetPointer();
  };

  return (
    <div
      ref={hostRef}
      className="landing-raven-scene"
      data-raven-status={status}
      data-reduced-motion={prefersReducedMotion}
      tabIndex={0}
      role="img"
      aria-label={language === 'ar'
        ? 'نموذج غراب ثلاثي الأبعاد. اسحب أفقيًا لتدويره مع الصخرة، أو استخدم الأسهم.'
        : 'A three-dimensional raven model. Drag horizontally to rotate it with the rock, or use the arrow keys.'}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endPointerDrag}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={endPointerDrag}
      onPointerLeave={resetPointer}
      onKeyDown={handleKeyDown}
    >
      <div ref={canvasHostRef} className="landing-raven-canvas-host" />
      <div className="landing-raven-wind" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id="raven-wind-gradient" x1="0" x2="1">
              <stop offset="0" stopColor="#c8f4d8" stopOpacity="0" />
              <stop offset="0.5" stopColor="#d8ffe7" stopOpacity="0.82" />
              <stop offset="1" stopColor="#a9e8c1" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M-12 37 C 3 30, 13 34, 24 39 S 40 44, 49 39 S 67 31, 78 36 S 94 42, 112 34" />
          <path d="M-12 49 C 7 54, 15 48, 27 51 S 43 59, 54 53 S 72 46, 83 51 S 99 57, 112 49" />
          <path d="M-12 61 C 5 57, 16 62, 28 59 S 45 53, 56 59 S 75 67, 87 61 S 101 56, 112 60" />
        </svg>
        <span className="landing-raven-feather landing-raven-feather--emerald">
          <svg viewBox="0 0 18 38">
            <path
              className="landing-raven-feather-shape"
              d="M9 1C13 5 17 10 15 18C13 25 9 31 7 37C5 31 1 24 2 17C3 10 6 4 9 1Z"
            />
            <path
              className="landing-raven-feather-vein"
              d="M9 4C10 15 8 26 7 35M9 11L5 15M9 16L13 18M8 22L4 23M8 27L11 29"
            />
          </svg>
        </span>
        <span className="landing-raven-feather landing-raven-feather--dark">
          <svg viewBox="0 0 18 38">
            <path
              className="landing-raven-feather-shape"
              d="M9 1C13 5 17 10 15 18C13 25 9 31 7 37C5 31 1 24 2 17C3 10 6 4 9 1Z"
            />
            <path
              className="landing-raven-feather-vein"
              d="M9 4C10 15 8 26 7 35M9 11L5 15M9 16L13 18M8 22L4 23M8 27L11 29"
            />
          </svg>
        </span>
        <span className="landing-raven-feather landing-raven-feather--dark">
          <svg viewBox="0 0 18 38">
            <path
              className="landing-raven-feather-shape"
              d="M9 1C13 5 17 10 15 18C13 25 9 31 7 37C5 31 1 24 2 17C3 10 6 4 9 1Z"
            />
            <path
              className="landing-raven-feather-vein"
              d="M9 4C10 15 8 26 7 35M9 11L5 15M9 16L13 18M8 22L4 23M8 27L11 29"
            />
          </svg>
        </span>
      </div>
      {featherBursts.length > 0 && (
        <div className="landing-raven-burst-layer" aria-hidden="true">
          {featherBursts.map((item) => (
            <span
              key={item.id}
              className={`landing-raven-burst-feather ${item.emerald ? 'is-emerald' : 'is-dark'}`}
              style={{
                '--burst-x': item.dx,
                '--burst-y': item.dy,
                '--burst-rot': item.rot,
                '--burst-delay': item.delay,
                '--burst-scale': item.scale
              }}
            >
              <svg viewBox="0 0 18 38">
                <path
                  className="landing-raven-feather-shape"
                  d="M9 1C13 5 17 10 15 18C13 25 9 31 7 37C5 31 1 24 2 17C3 10 6 4 9 1Z"
                />
                <path
                  className="landing-raven-feather-vein"
                  d="M9 4C10 15 8 26 7 35M9 11L5 15M9 16L13 18M8 22L4 23M8 27L11 29"
                />
              </svg>
            </span>
          ))}
        </div>
      )}
      {status !== 'ready' && (
        <div className="landing-raven-fallback" aria-hidden="true">
          <Bird size={76} strokeWidth={1.1} />
        </div>
      )}
    </div>
  );
}
