// Every moving part of the leash is driven by a plain number between 0 and 1.
// Scroll timelines, buttons and the packing animation all write to these
// objects; the 3D components read them on every frame. Nothing here causes a
// React render, which keeps scrubbing smooth.

export type LeashChannels = {
  /** Retractable cord: 0 = hook parked at the exit, 1 = pulled out. */
  cord: number;
  /** Lock button: 0 = free, 0.5 = temporary lock (pushed forward), 1 = full lock (pulled down). */
  lock: number;
  /** LED flashlight brightness. */
  light: number;
  /** Bowl lid twist, counter-clockwise to release. */
  bowlTwist: number;
  /** Bowl travel away from the drum. */
  bowlOut: number;
  /** Bowl turns logo-down, ready to stand on the floor. */
  bowlFlip: number;
  /** Silicone walls extend. */
  bowlUnfold: number;
  /** Kibble flip lid opens. */
  kibbleLid: number;
  /** A few pieces of kibble hop out. */
  kibbleSpill: number;
  /** Bottom cover of the grip twists. */
  capTwist: number;
  /** Waste bag pulled out of the grip. */
  bag: number;
  /** Glow on the grip, for the ergonomic-handle beat. */
  grip: number;
};

export const restChannels = (): LeashChannels => ({
  cord: 0,
  lock: 0,
  light: 0,
  bowlTwist: 0,
  bowlOut: 0,
  bowlFlip: 0,
  bowlUnfold: 0,
  kibbleLid: 0,
  kibbleSpill: 0,
  capTwist: 0,
  bag: 0,
  grip: 0,
});

export type Pose = {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  s: number;
};

export const pose = (p: Partial<Pose> = {}): Pose => ({
  x: 0,
  y: 0,
  z: 0,
  rx: 0,
  ry: 0,
  rz: 0,
  s: 1,
  ...p,
});

export type CameraPose = {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  fov: number;
};

export const cam = (p: Partial<CameraPose> = {}): CameraPose => ({
  x: 0,
  y: 0.4,
  z: 22,
  tx: 0,
  ty: 0,
  tz: 0,
  fov: 24,
  ...p,
});

export type World = {
  /** 0 = lit studio, 1 = night walk (only the LED lights the scene). */
  night: number;
};
