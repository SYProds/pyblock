import * as THREE from 'three';
import type { Vec3 } from '../shared/types';
import type { World } from '../shared/world';
import { moveAABB } from './collide';

const SPEED = 4, GRAVITY = 22, JUMP = 7.5, HALF = { x: 0.3, y: 0.75 };

/** WASD + Space move the avatar relative to the camera; drag to look around, wheel to zoom. */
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
  const typing = (e: KeyboardEvent) => (e.target as HTMLElement | null)?.closest?.('#editor, input, textarea, [contenteditable="true"]');
  window.addEventListener('keydown', (e) => {
    if (typing(e)) return;
    keys.add(e.code);
    if (e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  o.canvas.tabIndex = 0;
  let drag: { x: number; y: number } | null = null;
  o.canvas.addEventListener('pointerdown', (e) => {
    o.canvas.focus();
    drag = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('pointerup', () => (drag = null));
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    o.orbit.yaw -= (e.clientX - drag.x) * 0.008;
    o.orbit.pitch = Math.min(1.3, Math.max(0.05, o.orbit.pitch + (e.clientY - drag.y) * 0.006));
    drag = { x: e.clientX, y: e.clientY };
  });
  o.canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    o.orbit.dist = Math.min(20, Math.max(3, o.orbit.dist * (e.deltaY > 0 ? 1.1 : 0.9)));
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
      const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
      const s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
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
