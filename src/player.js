import * as THREE from 'three';
import { WATER_LEVEL, PLAY_LIMIT } from './terrain.js';

export class Player {
  constructor(terrain, world) {
    this.terrain = terrain;
    this.world = world;
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.crouch = false;
    this.eye = 1.7;
    this.noise = 0;
    this.visibility = 1;
    this.moving = false;
    this.running = false;
    this.bob = 0;
    this.bobPhase = 0;
    this.tmp = new THREE.Vector3();
  }

  spawn(x, z, yaw) {
    this.pos.set(x, this.terrain.getHeight(x, z), z);
    this.yaw = yaw;
    this.pitch = 0;
    this.crouch = false;
    this.eye = 1.7;
  }

  // move: {x, y} from the joystick / WASD, each -1..1 (y = forward)
  update(dt, move, aiming, gear) {
    let mx = move.x;
    let my = move.y;
    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }
    this.running = mag > 0.9 && !this.crouch && !aiming;
    let speed = this.crouch ? 1.7 : this.running ? 5.5 : 3.0;
    if (aiming) speed *= 0.55;
    const inWater = this.pos.y < WATER_LEVEL - 0.15;
    if (inWater) speed *= 0.55;

    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const vx = (-sin * my + cos * mx) * speed;
    const vz = (-cos * my - sin * mx) * speed;

    const old = this.tmp.copy(this.pos);
    const tooDeep = (x, z) => WATER_LEVEL - this.terrain.getHeight(x, z) > 1.2;
    // move each axis on its own so you slide along shorelines
    if (!tooDeep(this.pos.x + vx * dt, this.pos.z)) this.pos.x += vx * dt;
    if (!tooDeep(this.pos.x, this.pos.z + vz * dt)) this.pos.z += vz * dt;
    this.pos.x = Math.max(-PLAY_LIMIT, Math.min(PLAY_LIMIT, this.pos.x));
    this.pos.z = Math.max(-PLAY_LIMIT, Math.min(PLAY_LIMIT, this.pos.z));
    this.world.collide(this.pos, 0.35);
    this.pos.y = this.terrain.getHeight(this.pos.x, this.pos.z);

    const moved = Math.hypot(this.pos.x - old.x, this.pos.z - old.z) / Math.max(dt, 1e-4);
    this.moving = moved > 0.3;

    this.eye += ((this.crouch ? 1.0 : 1.7) - this.eye) * Math.min(1, dt * 8);
    if (this.moving) this.bobPhase += dt * moved * 2.2;
    this.bob = this.moving ? Math.sin(this.bobPhase) * 0.035 * Math.min(1, moved / 3) : this.bob * 0.9;

    // How loud and how visible you are, used by the animals' senses.
    let noise = !this.moving ? 0 : this.running ? 1 : this.crouch ? 0.18 : 0.5;
    if (inWater && this.moving) noise *= 1.5;
    if (gear.boots) noise *= 0.6;
    this.noise = noise;
    let vis = this.crouch ? 0.5 : 1;
    if (gear.camo) vis *= 0.6;
    if (!this.moving) vis *= 0.8;
    this.visibility = vis;
  }
}
