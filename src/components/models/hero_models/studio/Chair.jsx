import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

import ChairModel from "./ChairModel";

// Drag the chair across the floor. It stays in front of the desk, inside the room,
// and turns to face the keyboard wherever it is put.
const FLOOR = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const FACE = { x: -0.05, z: -0.1 };
const BOUNDS = { x: [-1.2, 0.6], z: [0.48, 1.0] }; // clear of the shelf, desk and fig
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

// face, bounds and the model (children) default to the hero studio's; the Contact
// setup passes its own.
const Chair = ({ position, visible = true, face = FACE, bounds = BOUNDS, children }) => {
  const chair = useRef();
  const grab = useRef(null);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const get = useThree((state) => state.get);
  const element = useThree((state) => state.gl.domElement);

  const place = (x, z) => {
    x = clamp(x, bounds.x);
    z = clamp(z, bounds.z);
    chair.current.position.set(x, 0, z);
    // The seat faces -z at rotation 0; turn it toward the keyboard
    chair.current.rotation.y = Math.atan2(x - face.x, z - face.z);
  };

  useLayoutEffect(() => {
    place(position[0], position[2]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Only turning is paused while dragging: the controls still track the finger, so a second
  // finger landing anywhere makes it a pinch-zoom (and the chair lets go) instead of the
  // whole gesture being stuck on the chair
  const setControls = (enabled) => {
    const { controls } = get();
    if (controls) controls.enableRotate = enabled;
  };

  useEffect(() => {
    const letGo = (e) => {
      if (!grab.current || e.pointerId === grab.current.pointerId) return;
      grab.current = null;
      setControls(true);
      document.body.style.cursor = "";
    };
    element.addEventListener("pointerdown", letGo);
    return () => element.removeEventListener("pointerdown", letGo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [element]);

  return (
    <group
      ref={chair}
      visible={visible}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (grab.current || !e.ray.intersectPlane(FLOOR, hit)) return; // a second finger: letGo handles it
        e.target.setPointerCapture(e.pointerId);
        grab.current = { pointerId: e.pointerId, dx: chair.current.position.x - hit.x, dz: chair.current.position.z - hit.z };
        setControls(false);
        document.body.style.cursor = "grabbing";
      }}
      onPointerMove={(e) => {
        if (!grab.current || !e.ray.intersectPlane(FLOOR, hit)) return;
        place(hit.x + grab.current.dx, hit.z + grab.current.dz);
      }}
      onPointerUp={(e) => {
        if (!grab.current) return;
        e.target.releasePointerCapture(e.pointerId);
        grab.current = null;
        setControls(true);
        document.body.style.cursor = "grab";
      }}
      onPointerOver={() => (document.body.style.cursor = "grab")}
      onPointerOut={() => !grab.current && (document.body.style.cursor = "")}
    >
      {children ?? <ChairModel />}
    </group>
  );
};

export default Chair;
