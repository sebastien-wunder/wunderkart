// Every tunable gameplay number lives here. Units: metres, seconds, radians.
// The tuning overlay (T) edits this object live.
export const config = {
  // speed
  topSpeed: 30,
  reverseSpeed: 9,
  accel: 17,
  brake: 36,
  coastDrag: 0.55, // speed lost per second when off the throttle (fraction)

  // steering
  turnRateLow: 2.3, // rad/s at low speed
  turnRateHigh: 1.3, // rad/s at top speed
  steerResponse: 9, // how fast the wheel follows the keys (1/s)
  minSteerSpeed: 4, // below this, steering fades out

  // grip: how fast sideways speed is killed (1/s)
  grip: 9,
  driftGrip: 5,
  gripRecover: 3.5, // how fast grip comes back after a drift (1/s)

  // drift
  driftMinSpeed: 11,
  driftTurnBase: 1.45, // rad/s with the stick neutral
  driftTurnRange: 0.75, // steer into / out of the slide adds / removes this
  driftMaxSlip: 0.8, // largest angle between where the kart points and where it goes
  driftDrag: 0.1, // speed lost per second while sliding (fraction)
  driftHop: 3.2, // m/s upwards on drift start
  gravity: 24,

  // camera
  camDistance: 6.2,
  camHeight: 2.7,
  camLookAhead: 4,
  camYawLag: 6, // how fast the camera swings behind the kart (1/s)
  fovBase: 62,
  fovMax: 78,

  // surfaces: fractions of top speed and of grip
  grassSpeed: 0.45,
  sandSpeed: 0.38,
  offroadGrip: 0.65,
  offroadDrag: 2.2, // how fast the kart is pulled down to the off-road speed (1/s)

  // barriers and bounds
  barrierBounce: 0.45, // speed kept straight back off a barrier
  barrierScrub: 0.8, // speed kept along a barrier
  resetDistance: 55, // this far from the road, the kart is put back on track
};

export type Config = typeof config;
export const defaults: Readonly<Config> = { ...config };
