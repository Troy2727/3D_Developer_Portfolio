import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const offset = new THREE.Vector3();

// Reports whether the canvas is in view, so the Canvas can stop drawing while it's scrolled
// away (the screens, board and RGB all animate every frame). It drives the Canvas's
// frameloop prop: setting the store directly gets undone on the Canvas's next render.
export const WatchOnScreen = ({ onChange }) => {
  const element = useThree((state) => state.gl.domElement);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => onChange(entry.isIntersecting));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, onChange]);
  return null;
};

// OrbitControls eases out by a fixed share per frame, so on a phone drawing 20 fps the room
// lagged behind the finger and kept sliding for seconds. Scaling the share by frame time
// gives the same glide at any frame rate (`damping` is the share per 1/60 s). Runs before
// drei's controls.update(), which uses priority -1.
export const FrameRateDamping = ({ damping }) => {
  const controls = useThree((state) => state.controls);
  useFrame((_, delta) => {
    if (controls) controls.dampingFactor = 1 - Math.pow(1 - damping, Math.min(delta, 0.1) * 60);
  }, -2);
  return null;
};

// OrbitControls applies a pinch in jumps, one per touch event, with no easing, so pinch-zoom
// felt steppy on phones while swipes glided. This glides the camera toward the distance the
// fingers ask for instead. Give the OrbitControls zoomSpeed={0} on touch screens alongside it:
// that mutes their own pinch while keeping them in pinch mode, so two fingers don't also turn
// the room. Stays within the controls' min/max distance and steps aside while they're disabled
// (zoomed onto a screen, dragging the chair). Runs before drei's controls.update().
export const SmoothPinch = () => {
  const controls = useThree((state) => state.controls);
  const camera = useThree((state) => state.camera);
  const element = useThree((state) => state.gl.domElement);
  const goal = useRef(null);

  useEffect(() => {
    if (!controls) return;
    let spread = 0;
    const measure = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const onStart = (e) => {
      if (e.touches.length === 2) spread = measure(e);
    };
    const onMove = (e) => {
      if (e.touches.length !== 2 || !spread || !controls.enabled) return;
      const now = measure(e);
      const from = goal.current ?? camera.position.distanceTo(controls.target);
      goal.current = THREE.MathUtils.clamp((from * spread) / now, controls.minDistance, controls.maxDistance);
      spread = now;
    };
    const onEnd = (e) => {
      if (e.touches.length < 2) spread = 0;
    };
    element.addEventListener("touchstart", onStart, { passive: true });
    element.addEventListener("touchmove", onMove, { passive: true });
    element.addEventListener("touchend", onEnd, { passive: true });
    element.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      element.removeEventListener("touchstart", onStart);
      element.removeEventListener("touchmove", onMove);
      element.removeEventListener("touchend", onEnd);
      element.removeEventListener("touchcancel", onEnd);
    };
  }, [controls, camera, element]);

  useFrame((_, delta) => {
    if (goal.current === null || !controls) return;
    if (!controls.enabled) {
      goal.current = null;
      return;
    }
    offset.subVectors(camera.position, controls.target);
    const distance = offset.length();
    const next = distance + (goal.current - distance) * (1 - Math.exp(-Math.min(delta, 0.1) * 12));
    camera.position.copy(controls.target).addScaledVector(offset.normalize(), next);
    if (Math.abs(goal.current - next) < 0.001) goal.current = null;
  }, -2);

  return null;
};
