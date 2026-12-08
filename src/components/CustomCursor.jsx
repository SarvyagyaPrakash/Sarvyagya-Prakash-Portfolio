import React, { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

const BASE_SIZE = 24;
const MAX_SCALE = 5;
const SPEED_THRESHOLD = 1.1; // px/ms before cursor starts scaling up
const STOP_DELAY_MS = 90;

export default function CustomCursor() {
  const [isVisible, setIsVisible] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const cursorX = useMotionValue(-100);
  const cursorY = useMotionValue(-100);
  const targetScale = useMotionValue(1);
  const cursorScale = useSpring(targetScale, {
    stiffness: 380,
    damping: 26,
    mass: 0.35,
  });

  const lastPosRef = useRef({ x: 0, y: 0, time: 0, initialized: false });
  const stopTimerRef = useRef(null);

  useEffect(() => {
    const touchCheck = window.matchMedia("(pointer: coarse)");
    setIsTouchDevice(touchCheck.matches);
    if (touchCheck.matches) return;

    const moveMouse = (e) => {
      const now = performance.now();
      cursorX.set(e.clientX);
      cursorY.set(e.clientY);
      setIsVisible(true);

      const prev = lastPosRef.current;
      if (prev.initialized) {
        const dt = Math.max(now - prev.time, 8);
        const dist = Math.hypot(e.clientX - prev.x, e.clientY - prev.y);
        const speed = dist / dt; // px per ms

        if (speed > SPEED_THRESHOLD) {
          const nextScale = Math.min(MAX_SCALE, 1 + (speed - SPEED_THRESHOLD) * 0.9);
          targetScale.set(nextScale);
        } else {
          targetScale.set(1);
        }
      }

      lastPosRef.current = { x: e.clientX, y: e.clientY, time: now, initialized: true };

      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
      stopTimerRef.current = setTimeout(() => {
        targetScale.set(1);
      }, STOP_DELAY_MS);
    };

    const handleMouseLeaveWindow = () => {
      setIsVisible(false);
      targetScale.set(1);
    };
    const handleMouseEnterWindow = () => setIsVisible(true);

    window.addEventListener("mousemove", moveMouse);
    document.addEventListener("mouseleave", handleMouseLeaveWindow);
    document.addEventListener("mouseenter", handleMouseEnterWindow);
    document.body.classList.add("custom-cursor-enabled");

    return () => {
      window.removeEventListener("mousemove", moveMouse);
      document.removeEventListener("mouseleave", handleMouseLeaveWindow);
      document.removeEventListener("mouseenter", handleMouseEnterWindow);
      document.body.classList.remove("custom-cursor-enabled");
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    };
  }, [cursorX, cursorY, targetScale]);

  if (isTouchDevice || !isVisible) return null;

  return (
    <motion.div
      aria-hidden="true"
      className="custom-pen-cursor pointer-events-none fixed top-0 left-0 z-[10000]"
      style={{
        x: cursorX,
        y: cursorY,
        marginLeft: -3,
        marginTop: -1.5,
        scale: cursorScale,
        transformOrigin: "3px 1.5px",
      }}
    >
      <svg
        width={BASE_SIZE}
        height={BASE_SIZE}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)]"
      >
        <defs>
          <mask id="pen-cursor-cutout">
            <rect width="32" height="32" fill="white" />
            {/* Slit from tip down to the center circle */}
            <line
              x1="4.2"
              y1="2.2"
              x2="12.6"
              y2="15.2"
              stroke="black"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            {/* Circular hole */}
            <circle cx="13.2" cy="16.2" r="2.7" fill="black" />
          </mask>
        </defs>

        {/* Outer contrast outline for visibility on any background */}
        <path
          d="M4 2 L4 24.5 L10.2 19.8 L14.2 28.5 L18.4 26.6 L14.5 18 L22.8 18.4 Z"
          fill="var(--bg)"
          stroke="var(--bg)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {/* Main themed pen-nib arrow with slit + circle cutout */}
        <path
          d="M4 2 L4 24.5 L10.2 19.8 L14.2 28.5 L18.4 26.6 L14.5 18 L22.8 18.4 Z"
          fill="var(--accent)"
          mask="url(#pen-cursor-cutout)"
        />
      </svg>
    </motion.div>
  );
}
