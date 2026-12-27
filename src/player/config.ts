export const speeds = {Idle:0,Walk:1.8,Jog:3.5,Run:5.5,Sprint:7} as const

export const settings = {
  cameraDistance: 3.35,
  acceleration: 12, braking: 19,
  walk: speeds.Jog, run: speeds.Sprint, eye: 1.70, gravity: 9.81,
  sensitivity: 0.002, radius: 0.23, step: 0.10,
  // Nodo de la vía peatonal OSM 1175111770, mirando al nodo siguiente.
  spawn: { x: 556.3183, z: 319.2026, yaw: Math.atan2(12.1025, 8.9652) }
}
