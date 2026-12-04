import * as THREE from 'three';
import { BLOCKS, type Block } from '../shared/blocks';
import type { Goal } from '../shared/types';
import type { World } from '../shared/world';
import { createAtlas } from './atlas';
import { ATLAS_COLS, buildMesh } from './mesher';
import { createAvatar, createFlag, createRobot } from './models';

const SKY_TOP = '#5fa8ff', SKY_BOTTOM = '#cfe9ff';

function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, SKY_TOP);
  g.addColorStop(1, SKY_BOTTOM);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createScene(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = skyTexture();
  scene.fog = new THREE.Fog(SKY_BOTTOM, 40, 90);
  scene.add(new THREE.HemisphereLight(0xdfefff, 0x5a4a3a, 1.6));
  const sunDir = new THREE.Vector3(0.5, 0.8, 0.3).normalize();
  const light = new THREE.DirectionalLight(0xffffff, 1.6);
  light.position.copy(sunDir);
  scene.add(light);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff2a8, fog: false }));
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
  const atlas = createAtlas();
  const material = new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true });
  let worldMesh: THREE.Mesh | null = null;
  // The small block that drops in while the robot places one: one mesh, its tile picked by offset.
  const dropTex = atlas.texture.clone();
  dropTex.repeat.set(1 / ATLAS_COLS, 1);
  const dropBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshLambertMaterial({ map: dropTex }));
  dropBox.visible = false;
  scene.add(dropBox);
  const robot = createRobot(), avatar = createAvatar(), flag = createFlag();
  scene.add(robot, avatar, flag);
  // Goal preview: see-through boxes, slightly oversized so a finished build does not z-fight with them.
  const ghosts = new THREE.Group();
  scene.add(ghosts);
  // Shared by every ghost, so clearing the goal frees nothing and a new goal allocates nothing new.
  const ghostGeo = new THREE.BoxGeometry(1.02, 1.02, 1.02);
  const ghostMats = new Map<string, THREE.MeshBasicMaterial>();

  /** Camera orbit around the followed object; avatar controls change yaw/pitch/dist. */
  const orbit = { yaw: Math.PI * 0.85, pitch: 0.55, dist: 7 };
  let target: THREE.Object3D = avatar;
  const look = new THREE.Vector3();

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement!;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas.parentElement!);
  resize();

  return {
    scene, renderer, camera, canvas, robot, avatar, flag, orbit, dropBox,
    setDropBlock(b: Block) {
      dropTex.offset.x = atlas.tile(b, 4) / ATLAS_COLS;
    },
    setWorld(w: World) {
      if (worldMesh) {
        worldMesh.geometry.dispose();
        scene.remove(worldMesh);
      }
      const m = buildMesh(w, atlas.tile);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(m.uvs, 2));
      geo.setAttribute('color', new THREE.BufferAttribute(m.colors, 3));
      geo.setIndex(new THREE.BufferAttribute(m.indices, 1));
      worldMesh = new THREE.Mesh(geo, material);
      scene.add(worldMesh);
    },
    /** Shows the blocks a goal wants built, or nothing; the flag is shown only for a reach goal. */
    setGoal(goal: Goal) {
      flag.visible = !!goal.reach;
      if (goal.reach) flag.position.set(goal.reach.x + 0.5, goal.reach.y, goal.reach.z + 0.5);
      ghosts.clear();
      for (const { at, block } of goal.blocks ?? []) {
        const color = BLOCKS[block].color;
        let mat = ghostMats.get(color);
        if (!mat) ghostMats.set(color, (mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false })));
        const m = new THREE.Mesh(ghostGeo, mat);
        m.position.set(at.x + 0.5, at.y + 0.5, at.z + 0.5);
        ghosts.add(m);
      }
    },
    follow(t: THREE.Object3D) {
      target = t;
    },
    /** Jump the camera to its target (no sweep from the old spot). */
    snap() {
      look.copy(target.position).y += 0.8;
    },
    render(dt: number) {
      const want = target.position.clone().add(new THREE.Vector3(0, 0.8, 0));
      look.lerp(want, Math.min(1, dt * 6));
      const c = Math.cos(orbit.pitch);
      camera.position.set(look.x + Math.sin(orbit.yaw) * c * orbit.dist, look.y + Math.sin(orbit.pitch) * orbit.dist, look.z + Math.cos(orbit.yaw) * c * orbit.dist);
      camera.position.y = Math.max(camera.position.y, 1.3); // never inside the floor or the (opaque) water
      camera.lookAt(look);
      sun.position.copy(camera.position).addScaledVector(sunDir, 120);
      renderer.render(scene, camera);
    },
    /** Pixel position inside the canvas, or null when behind the camera. */
    worldToScreen(v: THREE.Vector3): { x: number; y: number } | null {
      const p = v.clone().project(camera);
      if (p.z > 1) return null;
      return { x: ((p.x + 1) / 2) * canvas.clientWidth, y: ((1 - p.y) / 2) * canvas.clientHeight };
    },
  };
}
