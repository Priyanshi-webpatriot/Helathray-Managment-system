import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

const CUSTOM_CURSOR_PATHS = new Set(["/", "/dashboard", "/login", "/register"]);

/**
 * 🩺 CareScribe Vitality Cross & Micro-Pulse Cursor
 * 
 * Unique, Compact & Medical Design:
 * 1. Compact Luminous Medical Cross: 14px 3D gradient healthcare cross with crisp white core
 * 2. Breathing Cardiac Vital Aura: 22px soft concentric pulse that breathes at a calm 72 BPM
 * 3. Micro Vitality Droplet Trail: 3-4 micro fluid vital beads trailing closely behind movement
 * 4. Small Footprint: Total size ~22px (neat, sharp, never blocks buttons, text, or forms)
 * 5. Interactive Clinical Lock on Hover: Rotates 45° with a brilliant medical teal glow
 * 6. Micro Cardiac Echo on Click: Crisp concentric vital pulse
 * 7. 100% Non-intrusive: pointer-events: none (zero obstruction to clicks, selections, or inputs)
 */
export default function CustomCursor() {
  const { pathname } = useLocation();
  const isAllowedPage = CUSTOM_CURSOR_PATHS.has(pathname);

  const canvasRef = useRef(null);
  const headRef = useRef(null);
  const auraRef = useRef(null);
  const crossRef = useRef(null);
  const innerRef = useRef(null);

  const mouse = useRef({ x: -100, y: -100 });
  const droplets = useRef([]);
  const ripples = useRef([]);
  const isHovered = useRef(false);
  const isVisible = useRef(false);

  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    if (!isAllowedPage) return;
    isVisible.current = false;
    droplets.current = [];
    ripples.current = [];

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const head = headRef.current;
    if (!canvas || !ctx || !head) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    let animId;
    let prev = { x: -100, y: -100 };

    const onMouseMove = (e) => {
      const x = e.clientX;
      const y = e.clientY;
      mouse.current = { x, y };

      if (!isVisible.current) {
        isVisible.current = true;
        head.classList.replace("opacity-0", "opacity-100");
        canvas.classList.replace("opacity-0", "opacity-100");
      }

      // Fast hardware-accelerated movement for head
      head.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;

      // Spawn micro vital droplets behind movement
      const dx = x - prev.x;
      const dy = y - prev.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > 3) {
        droplets.current.push({
          x: x + (Math.random() - 0.5) * 2,
          y: y + (Math.random() - 0.5) * 2,
          size: Math.min(dist * 0.22 + 1.2, 3),
          alpha: 0.7,
        });
      }
      prev = { x, y };

      // Interactive element detection
      const target = e.target;
      const isInteractive = Boolean(
        target.closest(
          'a, button, input, select, textarea, label, [role="button"], .cursor-pointer, .btn, .interactive, [tabindex]:not([tabindex="-1"])'
        )
      );

      if (isInteractive !== isHovered.current) {
        isHovered.current = isInteractive;
        if (isInteractive) {
          auraRef.current?.classList.add(
            "w-[26px]", "h-[26px]", "border-[#0284c7]",
            "bg-[radial-gradient(circle,rgba(2,132,199,0.25)_0%,transparent_75%)]",
            "[animation:none]", "[box-shadow:0_0_8px_rgba(2,132,199,0.5)]"
          );
          crossRef.current?.classList.add(
            "[transform:scale(1.15)_rotate(45deg)]",
            "[filter:drop-shadow(0_0_6px_#38bdf8)_drop-shadow(0_0_10px_rgba(2,132,199,0.8))]"
          );
        } else {
          auraRef.current?.classList.remove(
            "w-[26px]", "h-[26px]", "border-[#0284c7]",
            "bg-[radial-gradient(circle,rgba(2,132,199,0.25)_0%,transparent_75%)]",
            "[animation:none]", "[box-shadow:0_0_8px_rgba(2,132,199,0.5)]"
          );
          crossRef.current?.classList.remove(
            "[transform:scale(1.15)_rotate(45deg)]",
            "[filter:drop-shadow(0_0_6px_#38bdf8)_drop-shadow(0_0_10px_rgba(2,132,199,0.8))]"
          );
        }
      }
    };

    // Micro Cardiac Echo on Click
    const onMouseDown = (e) => {
      innerRef.current?.classList.add("[transform:scale(0.82)]");
      ripples.current.push({
        x: e.clientX,
        y: e.clientY,
        radius: 4,
        maxRadius: 22,
        alpha: 0.85,
      });
    };

    const onMouseUp = () => {
      innerRef.current?.classList.remove("[transform:scale(0.82)]");
    };

    const onMouseLeave = () => {
      isVisible.current = false;
      head.classList.replace("opacity-100", "opacity-0");
      canvas.classList.replace("opacity-100", "opacity-0");
    };

    const onMouseEnter = () => {
      isVisible.current = true;
      head.classList.replace("opacity-0", "opacity-100");
      canvas.classList.replace("opacity-0", "opacity-100");
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    document.addEventListener("mouseleave", onMouseLeave);
    document.addEventListener("mouseenter", onMouseEnter);

    // 60FPS Micro-vital beads & cardiac ripples
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // 1. Render Micro Vital Droplets (Smooth & Short Trail)
      for (let i = droplets.current.length - 1; i >= 0; i--) {
        const d = droplets.current[i];
        d.size *= 0.88;
        d.alpha *= 0.86;

        if (d.alpha < 0.05 || d.size < 0.4) {
          droplets.current.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
        ctx.fillStyle = isHovered.current
          ? `rgba(13, 148, 136, ${d.alpha})`
          : `rgba(14, 165, 233, ${d.alpha})`;
        ctx.shadowBlur = 4;
        ctx.shadowColor = "#38bdf8";
        ctx.fill();
        ctx.restore();
      }

      // 2. Render Micro Cardiac Echo Ripples on Click
      for (let i = ripples.current.length - 1; i >= 0; i--) {
        const r = ripples.current[i];
        r.radius += (r.maxRadius - r.radius) * 0.18 + 0.6;
        r.alpha *= 0.88;

        if (r.alpha < 0.04) {
          ripples.current.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(14, 165, 233, ${r.alpha})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("mouseleave", onMouseLeave);
      document.removeEventListener("mouseenter", onMouseEnter);
    };
  }, [isAllowedPage]);

  useEffect(() => {
    if (!isAllowedPage || !enabled) return undefined;
    const markCursorless = (node) => {
      if (node instanceof HTMLElement) node.classList.add("!cursor-none");
      node.querySelectorAll?.("*").forEach((child) => child.classList.add("!cursor-none"));
    };
    markCursorless(document.documentElement);
    const observer = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach(markCursorless));
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      document.querySelectorAll("*").forEach((node) => node.classList.remove("!cursor-none"));
    };
  }, [enabled, isAllowedPage]);

  if (!enabled || !isAllowedPage) return null;

  return (
    <>
      {/* Canvas for micro-vital droplets trail & click ripple */}
      <canvas ref={canvasRef} className="fixed inset-0 h-screen w-screen pointer-events-none z-[999998] opacity-0 transition-opacity duration-200" />

      {/* Compact 22px Vitality Cross Head */}
      <div ref={headRef} className="fixed top-0 left-0 w-[22px] h-[22px] pointer-events-none z-[999999] opacity-0 flex items-center justify-center [transition:opacity_0.15s_ease,transform_0.04s_ease-out] [will-change:transform]">
        <div ref={innerRef} className="flex items-center justify-center w-full h-full [transition:transform_0.15s_cubic-bezier(0.16,1,0.3,1)]">
          {/* Breathing Cardiac Vital Ring */}
          <div ref={auraRef} className="absolute w-5 h-5 rounded-full border border-[rgba(14,165,233,0.4)] bg-[radial-gradient(circle,rgba(14,165,233,0.12)_0%,transparent_70%)] animate-vital-breathing [transition:all_0.22s_ease]" />

          {/* 14px Hospital Cross with Heart Pulse Center */}
          <svg
            ref={crossRef}
            className="relative z-[2] w-[14px] h-[14px] [filter:drop-shadow(0_1px_3px_rgba(0,0,0,0.25))_drop-shadow(0_0_4px_rgba(14,165,233,0.6))] [transition:transform_0.22s_cubic-bezier(0.16,1,0.3,1)]"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="crossGrad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#0ea5e9" />
                <stop offset="100%" stopColor="#0284c7" />
              </linearGradient>
            </defs>

            {/* Precision Medical Cross */}
            <path
              className="[fill:url(#crossGrad)] stroke-white [stroke-width:1.2] [stroke-linejoin:round]"
              d="M8.5 2.5H15.5V8.5H21.5V15.5H15.5V21.5H8.5V15.5H2.5V8.5H8.5V2.5Z"
            />

            {/* Micro Heartbeat Core Dot */}
            <circle className="fill-white" cx="12" cy="12" r="1.8" />
          </svg>
        </div>
      </div>
    </>
  );
}
