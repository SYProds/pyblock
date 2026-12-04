import * as THREE from 'three';
import { BLOCKS, type Block } from '../shared/blocks';
import type { Goal } from '../shared/types';
import type { World } from '../shared/world';
import { createAtlas } from './atlas';
import { ATLAS_COLS, buildMesh } from './mesher';
import { createAvatar, createFlag, createRobot } from './models';

const SKY_TOP = '#5fa8ff', SKY_BOTTOM = '#cfe9ff';
const BASE_DIST = 7, MIN_DIST = 6, MAX_DIST = 35, FAR = 38; // orbit.dist at 1× zoom; how close and how far a framing camera goes, before and after the kid's zoom (the fog starts at 40)

/** Pixels of the 3D view that overlays cover at each side; the camera frames the level in the rest. */
export type Insets = { top: number; bottom: number; left: number; right: number };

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

  /** Camera orbit around the followed object; avatar controls change yaw/pitch/dist (dist is a zoom while the camera frames the robot). */
  const orbit = { yaw: Math.PI * 0.85, pitch: 0.8, dist: BASE_DIST }; // steep enough to see over blocks and count cells
  let target: THREE.Object3D = avatar;
  const look = new THREE.Vector3(), want = new THREE.Vector3();
  let dist = orbit.dist, jump = true, faded = false;
  /** Kept in view with the robot while the camera frames it: the flag and every ghost box corner. */
  const goalPts: THREE.Vector3[] = [];
  const box = new THREE.Box3(), v = new THREE.Vector3(), head = new THREE.Vector3(), back = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  const seg = new THREE.Line3(), near = new THREE.Vector3(), robotPts = Array.from({ length: 8 }, () => new THREE.Vector3());

  /** Writes the centre of pts to c and returns how far back from it every point fits in the free part of the view, at this yaw and pitch. */
  function fit(pts: THREE.Vector3[], ins: Insets, c: THREE.Vector3) {
    box.setFromPoints(pts).getCenter(c);
    const cp = Math.cos(orbit.pitch), t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), H = Math.max(1, canvas.clientHeight);
    back.set(Math.sin(orbit.yaw) * cp, Math.sin(orbit.pitch), Math.cos(orbit.yaw) * cp); // from the look point toward the camera
    right.set(Math.cos(orbit.yaw), 0, -Math.sin(orbit.yaw));
    up.crossVectors(back, right);
    const tx = (t * Math.max(1, canvas.clientWidth - ins.left - ins.right)) / H, ty = (t * Math.max(1, H - ins.top - ins.bottom)) / H;
    let d = 0;
    for (const p of pts) {
      const s = v.subVectors(p, c).dot(back); // nearer the camera than the centre by s
      d = Math.max(d, s + Math.abs(v.dot(right)) / tx, s + Math.abs(v.dot(up)) / ty);
    }
    return d;
  }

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
      goalPts.length = 0;
      if (goal.reach) goalPts.push(flag.position.clone(), flag.position.clone().setY(goal.reach.y + 1.4));
      for (const { at } of goal.blocks ?? []) for (let i = 0; i < 8; i++) goalPts.push(new THREE.Vector3(at.x + (i & 1), at.y + ((i >> 1) & 1), at.z + (i >> 2)));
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
    /** The robot: the camera frames it with the flag and the ghost boxes. Anything else (the avatar): the camera follows it. */
    follow(t: THREE.Object3D) {
      target = t;
    },
    /** Jump the camera to its spot on the next frame (no sweep from the old one). */
    snap() {
      jump = true;
    },
    render(dt: number, ins: Insets = { top: 0, bottom: 0, left: 0, right: 0 }) {
      let d = orbit.dist;
      const W = canvas.clientWidth, H = canvas.clientHeight;
      // A free band too thin to frame anything in (a phone with its keyboard open): frame in the whole view on that axis.
      if (H - ins.top - ins.bottom < 0.3 * H) ins = { ...ins, top: 0, bottom: 0 };
      if (W - ins.left - ins.right < 0.3 * W) ins = { ...ins, left: 0, right: 0 };
      if (target === robot) {
        // The robot's whole cell, feet to head, and the goal.
        for (let i = 0; i < 8; i++) robotPts[i].set(robot.position.x + (i & 1) - 0.5, robot.position.y + ((i >> 1) & 1) * 1.2, robot.position.z + (i >> 2) - 0.5);
        d = Math.min(FAR, (Math.min(MAX_DIST, Math.max(MIN_DIST, fit([...robotPts, ...goalPts], ins, want))) * orbit.dist) / BASE_DIST);
      } else want.copy(target.position).y += 0.8;
      const k = jump ? 1 : Math.min(1, dt * 6);
      jump = false;
      look.lerp(want, k);
      dist += (d - dist) * k;
      const c = Math.cos(orbit.pitch);
      camera.position.set(look.x + Math.sin(orbit.yaw) * c * dist, look.y + Math.sin(orbit.pitch) * dist, look.z + Math.cos(orbit.yaw) * c * dist);
      camera.position.y = Math.max(camera.position.y, 1.3); // never inside the floor or the (opaque) water
      camera.lookAt(look);
      // The picture's centre is the centre of the part the overlays leave free.
      if (W && H) camera.setViewOffset(W, H, (ins.right - ins.left) / 2, (ins.bottom - ins.top) / 2, W, H);
      // The avatar fades while it stands between the camera and the robot.
      head.copy(robot.position).y += 0.5;
      v.copy(avatar.position).y += 0.7;
      const hides = seg.set(camera.position, head).closestPointToPoint(v, true, near).distanceTo(v) < 0.9 && camera.position.distanceTo(v) < camera.position.distanceTo(head);
      if (hides !== faded) {
        faded = hides;
        avatar.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          o.material.transparent = hides;
          o.material.opacity = hides ? 0.25 : 1;
          o.material.needsUpdate = true;
        });
      }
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
