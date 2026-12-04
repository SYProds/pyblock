import * as THREE from 'three';
import type { Vec3 } from '../shared/types';
import type { World } from '../shared/world';
import { moveAABB } from './collide';

const SPEED = 4, GRAVITY = 22, JUMP = 7.5, HALF = { x: 0.3, y: 0.75 };

/** WASD (or the arrow keys) + Space move the avatar relative to the camera; drag to look around, wheel to zoom. */
export function createAvatarControls(o: {
  avatar: THREE.Group;
  orbit: { yaw: number; pitch: number; dist: number };
  canvas: HTMLCanvasElement;
  getWorld: () => World;
  getSpawn: () => Vec3;
}) {
  const keys = new Set<string>();
  let vy = 0, grounded = false, walk = 0, moving = false;
  // Typing in the editor (or any text field) must never move the avatar.
  const typing = (e: KeyboardEvent) => (e.target as HTMLElement | null)?.closest?.('#editor, input, textarea, select, [contenteditable="true"]');
  // Space/Enter on a focused button must press the button, not jump.
  const pressing = (e: KeyboardEvent) => (e.code === 'Space' || e.code === 'Enter') && (e.target as HTMLElement | null)?.closest?.('button');
  window.addEventListener('keydown', (e) => {
    if (typing(e) || pressing(e)) return;
    keys.add(e.code);
    if (e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  o.canvas.tabIndex = 0;
  // One pointer orbits, two pointers pinch-zoom. Pointers are captured, so a release outside the canvas still ends them.
  const pts = new Map<number, { x: number; y: number }>();
  const zoom = (factor: number) => (o.orbit.dist = Math.min(20, Math.max(3, o.orbit.dist * factor)));
  const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  o.canvas.addEventListener('pointerdown', (e) => {
    o.canvas.focus();
    o.canvas.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  o.canvas.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) return void pts.delete(e.pointerId); // missed the release
    if (pts.size === 2) {
      const before = spread();
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (before > 0) zoom(before / spread());
      return;
    }
    o.orbit.yaw -= (e.clientX - p.x) * 0.008;
    o.orbit.pitch = Math.min(1.3, Math.max(0.05, o.orbit.pitch + (e.clientY - p.y) * 0.006));
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) o.canvas.addEventListener(t, (e) => pts.delete(e.pointerId));
  o.canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // sideways trackpad swipe
    zoom(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.002))); // ctrlKey = trackpad pinch
  }, { passive: false });

  const place = (p: Vec3) => {
    o.avatar.position.set(p.x + 0.5, p.y, p.z + 0.5);
    vy = 0;
  };

  return {
    place,
    /** True while the player is pressing a movement key. */
    get moving() {
      return moving;
    },
    update(dt: number) {
      if (document.activeElement?.closest('#editor')) keys.clear();
      const held = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0);
      const f = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown'), s = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
      // Camera looks toward -(sin yaw, cos yaw); right is (-cos yaw, sin yaw) — matches scene.render's orbit.
      const fx = -Math.sin(o.orbit.yaw), fz = -Math.cos(o.orbit.yaw);
      let dx = fx * f - fz * s, dz = fz * f + fx * s;
      const len = Math.hypot(dx, dz);
      if (len) { dx = (dx / len) * SPEED * dt; dz = (dz / len) * SPEED * dt; o.avatar.rotation.y = Math.atan2(-dx, -dz); }
      if (grounded && keys.has('Space')) vy = JUMP;
      vy -= GRAVITY * dt;
      const p = o.avatar.position;
      const r = moveAABB(o.getWorld(), { x: p.x, y: p.y, z: p.z }, HALF, { x: dx, y: vy * dt, z: dz });
      if (Math.abs(r.pos.y - (p.y + vy * dt)) > 1e-6) vy = 0; // landed or bumped a ceiling
      grounded = r.onGround;
      p.set(r.pos.x, r.pos.y, r.pos.z);
      if (p.y < -10) place(o.getSpawn());
      moving = len > 0;
      walk = len ? walk + dt * 10 : 0;
      const [l, rr] = o.avatar.userData.legs as THREE.Mesh[];
      l.rotation.x = Math.sin(walk) * 0.6;
      rr.rotation.x = -Math.sin(walk) * 0.6;
    },
  };
}
