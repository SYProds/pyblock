import * as THREE from 'three';

/** All models face -z (north) at rotation.y = 0 and stand with their feet at y = 0. */
function part(w: number, h: number, d: number, color: number, x: number, y: number, z: number, parent: THREE.Object3D, emissive = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color, emissive }));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** Our mascot: a small tracked robot with a screen face and an antenna. */
export function createRobot(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  part(0.22, 0.16, 0.7, 0x2b2f3a, -0.27, 0.08, 0, g); // tracks
  part(0.22, 0.16, 0.7, 0x2b2f3a, 0.27, 0.08, 0, g);
  part(0.6, 0.36, 0.56, 0x2fb5a8, 0, 0.34, 0, body); // torso
  part(0.4, 0.08, 0.04, 0xffc94a, 0, 0.38, -0.29, body); // chest light
  const head = new THREE.Group();
  head.position.set(0, 0.66, 0);
  body.add(head);
  part(0.56, 0.36, 0.46, 0xe8edf2, 0, 0, 0, head);
  part(0.44, 0.24, 0.02, 0x1a2230, 0, 0, -0.24, head); // screen
  part(0.08, 0.1, 0.02, 0x6ff7ff, -0.1, 0.02, -0.255, head, 0x3aa9b5); // eyes
  part(0.08, 0.1, 0.02, 0x6ff7ff, 0.1, 0.02, -0.255, head, 0x3aa9b5);
  part(0.03, 0.18, 0.03, 0x9aa3ad, 0, 0.27, 0, head); // antenna
  part(0.08, 0.08, 0.08, 0xff6b5a, 0, 0.38, 0, head, 0x7a1d10);
  const armL = part(0.1, 0.3, 0.12, 0x2fb5a8, -0.36, 0.34, 0, body); // arms
  const armR = part(0.1, 0.3, 0.12, 0x2fb5a8, 0.36, 0.34, 0, body);
  // A flat arrow on the ground ahead, so forward, left and right read from any side.
  const tip = [[0, 0.95], [0.34, 0.48], [0, 0.6], [-0.34, 0.48]].map(([x, y]) => new THREE.Vector2(x, y));
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(tip)), new THREE.MeshBasicMaterial({ color: 0xff3db4, side: THREE.DoubleSide }));
  arrow.rotation.x = -Math.PI / 2; // the shape's +y becomes the robot's forward (-z)
  arrow.position.y = 0.03;
  g.add(arrow);
  g.userData.body = body;
  g.userData.head = head;
  g.userData.arms = [armL, armR];
  return g;
}

/** Player avatar: big head, short legs, hoodie — deliberately unlike blocky-game defaults. */
export function createAvatar(): THREE.Group {
  const g = new THREE.Group();
  const legL = part(0.16, 0.34, 0.18, 0x3a4a7a, -0.1, 0.17, 0, g);
  const legR = part(0.16, 0.34, 0.18, 0x3a4a7a, 0.1, 0.17, 0, g);
  part(0.42, 0.44, 0.28, 0xf28c38, 0, 0.56, 0, g); // hoodie
  part(0.1, 0.36, 0.12, 0xf28c38, -0.27, 0.58, 0, g);
  part(0.1, 0.36, 0.12, 0xf28c38, 0.27, 0.58, 0, g);
  part(0.62, 0.56, 0.56, 0xf28c38, 0, 1.08, 0.04, g); // hood
  part(0.5, 0.44, 0.04, 0xf6d2b0, 0, 1.06, -0.24, g); // face
  part(0.07, 0.09, 0.02, 0x222222, -0.11, 1.08, -0.265, g);
  part(0.07, 0.09, 0.02, 0x222222, 0.11, 1.08, -0.265, g);
  g.userData.legs = [legL, legR];
  return g;
}

export function createFlag(): THREE.Group {
  const g = new THREE.Group();
  part(0.06, 1.4, 0.06, 0xdddddd, 0, 0.7, 0, g);
  part(0.5, 0.32, 0.03, 0xff5a5f, 0.28, 1.22, 0, g, 0x40100f);
  return g;
}
