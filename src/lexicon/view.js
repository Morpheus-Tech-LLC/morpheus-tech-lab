// SPDX-License-Identifier: Apache-2.0
//
// A Lexicon entry's own small 3D view (#108), inside the Atlas: a canvas with its own renderer,
// camera and orbit controls, drawn with Explore's view (ExploreView), so an entry looks as it does
// in Explore. It plays a ShipRun (ships.js) at a fixed rate, with play, pause, step and restart of
// its own; the lab's control bar isn't involved. The Atlas disposes of it when it leaves the page,
// which frees the WebGL context.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ExploreView } from '../explore/view.js';
import { frameBox, ease } from '../explore/framing.js';

/** Generations a second while it plays. */
export const RATE = 6;
/** How long an ending stays on screen before the run starts again, while playing. */
const HOLD_MS = 3200;

export class EntryView {
  /**
   * @param {HTMLElement} stage - the element the canvas fills
   * @param {import('./ships.js').ShipRun} run
   * @param {{ onChange?: () => void, playing?: boolean }} [options] - onChange: after every
   *   generation, reset and play or pause, so the page can update its readout
   */
  constructor(stage, run, { onChange = () => {}, playing = true } = {}) {
    this.stage = stage;
    this.run = run;
    this.onChange = onChange;
    this.playing = playing;
    this.renderer = new THREE.WebGLRenderer({ antialias: true }); // throws without WebGL
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x0a0d12, 1);
    this.renderer.domElement.className = 'lexicon-canvas';
    stage.prepend(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 16 / 10, 0.1, 4000);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.view = new ExploreView(this.scene);
    this.view.material.size = 1.2;

    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(stage);
    this.resize();

    this.last = performance.now();
    this.acc = 0;
    this.restartAt = 0;
    this.frameId = requestAnimationFrame((now) => this.loop(now));
    this.restart();
  }

  resize() {
    const w = Math.max(1, this.stage.clientWidth);
    const h = Math.max(1, this.stage.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Starts the run again from its first generation, and frames it. */
  restart() {
    this.run.reset();
    this.view.showArena(this.run.arena, { walls: true });
    this.draw();
    this.aim(true);
    this.onChange();
  }

  /** Switches the run to another mode, from its start. */
  setMode(mode) {
    this.run.mode = mode;
    this.restart();
  }

  setPlaying(on) {
    this.playing = on;
    this.acc = 0;
    if (on && this.run.event) this.restart();
    this.onChange();
  }

  /** One generation, paused; after an ending, back to the start. */
  stepOnce() {
    this.playing = false;
    if (this.run.event) this.restart();
    else this.advance();
    this.onChange();
  }

  advance() {
    const homeBefore = this.run.generation;
    if (this.run.step()) this.restartAt = performance.now() + HOLD_MS;
    this.draw();
    // Open space brought the ship home: jump the camera with it
    if (!this.run.arena && this.run.generation < homeBefore) this.aim(true);
    this.onChange();
  }

  draw() {
    this.view.drawCells(this.run.cells());
  }

  /** What the camera frames: the arena, or the ship with some room round it in open space. */
  target() {
    if (this.run.arena) return this.run.arena;
    const box = this.view.box ?? { min: [0, 0, 0], max: [0, 0, 0] };
    return { min: box.min.map((c) => c - 4), max: box.max.map((c) => c + 4) };
  }

  /**
   * Points the camera at what it frames: at once (jump), or easing toward it.
   * @param {boolean} jump
   * @param {number} [elapsedMs]
   */
  aim(jump, elapsedMs = 0) {
    const { centre, distance } = frameBox(this.target(), this.camera.fov, this.camera.aspect);
    const want = new THREE.Vector3(...centre);
    if (jump) {
      // From above and to one side, so the ship's path reads in depth
      this.controls.target.copy(want);
      this.camera.position.copy(want).add(new THREE.Vector3(0.55, 0.62, 1).normalize().multiplyScalar(distance * 0.8));
      this.camera.far = Math.max(1000, 4 * distance);
      this.camera.updateProjectionMatrix();
      return;
    }
    if (this.run.arena) return; // the arena stays framed where the visitor left it
    const target = this.controls.target;
    const before = target.clone();
    target.set(ease(target.x, want.x, elapsedMs), ease(target.y, want.y, elapsedMs), ease(target.z, want.z, elapsedMs));
    this.camera.position.add(target.clone().sub(before));
  }

  loop(now) {
    const dt = Math.min(now - this.last, 250);
    this.last = now;
    if (this.playing) {
      if (this.run.event) {
        if (now >= this.restartAt) this.restart();
      } else {
        this.acc += dt;
        const every = 1000 / RATE;
        while (this.acc >= every && !this.run.event) {
          this.acc -= every;
          this.advance();
        }
      }
    }
    this.aim(false, dt);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.frameId = requestAnimationFrame((t) => this.loop(t));
  }

  /** Stops the loop and frees the view, its controls and its WebGL context. */
  dispose() {
    cancelAnimationFrame(this.frameId);
    this.resizer.disconnect();
    this.controls.dispose();
    this.view.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
