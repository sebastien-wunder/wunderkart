// Chase camera: follows behind the kart with a little lag, widens with speed.
import * as THREE from 'three';
import { config } from './config';
import { speedOf, type KartState } from './physics';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export interface ChaseCamera {
  camera: THREE.PerspectiveCamera;
  update(k: KartState, dt: number): void;
  snap(k: KartState): void;
}

export function buildCamera(): ChaseCamera {
  const camera = new THREE.PerspectiveCamera(config.fovBase, 1, 0.3, 900);
  let yaw = 0;
  let fov = config.fovBase;
  const look = new THREE.Vector3();

  const place = (k: KartState) => {
    const cfg = config;
    camera.position.set(k.x - Math.sin(yaw) * cfg.camDistance, cfg.camHeight + k.y * 0.4, k.z - Math.cos(yaw) * cfg.camDistance);
    look.set(k.x + Math.sin(k.heading) * cfg.camLookAhead, 0.9, k.z + Math.cos(k.heading) * cfg.camLookAhead);
    camera.lookAt(look);
  };

  return {
    camera,
    update(k, dt) {
      const cfg = config;
      // swing behind the kart; the lag is what makes turns and drifts readable
      yaw += wrap(k.heading - yaw) * (1 - Math.exp(-cfg.camYawLag * dt));
      const t = Math.min(1, speedOf(k) / cfg.topSpeed);
      const target = cfg.fovBase + (cfg.fovMax - cfg.fovBase) * t * t;
      fov += (target - fov) * (1 - Math.exp(-4 * dt));
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      place(k);
    },
    snap(k) {
      yaw = k.heading;
      place(k);
    },
  };
}
