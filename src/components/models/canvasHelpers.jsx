import { useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";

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

// The canvas lets vertical swipes scroll the page (touch-action: pan-y in index.css), so a
// pinch whose first finger drifted up or down was taken over by the page scroll. Two or more
// fingers on the room always mean pinch-to-zoom.
export const PinchGuard = () => {
  const element = useThree((state) => state.gl.domElement);
  useEffect(() => {
    const keep = (e) => e.touches.length > 1 && e.preventDefault();
    element.addEventListener("touchstart", keep, { passive: false });
    element.addEventListener("touchmove", keep, { passive: false });
    return () => {
      element.removeEventListener("touchstart", keep);
      element.removeEventListener("touchmove", keep);
    };
  }, [element]);
  return null;
};
