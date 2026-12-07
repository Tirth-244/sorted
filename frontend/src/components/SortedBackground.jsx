import { useEffect, useRef } from "react";

const COLORS = ["#D7F46E", "#C6BDF2", "#FFFFFF"];

export default function SortedBackground({ shuffleTrigger = 0 }) {
  const canvasRef = useRef(null);
  const itemsRef = useRef([]);
  const pointerRef = useRef({ x: -9999, y: -9999, active: false });
  const rippleRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let animId = 0;

    const buildItems = (width, height) => {
      const cols = width < 640 ? 4 : 7;
      const rows = width < 640 ? 6 : 6;
      const colGap = width / (cols + 1);
      const rowGap = height / (rows + 1);

      const list = [];
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const targetX = colGap * (c + 1);
          const targetY = rowGap * (r + 1);
          const color = COLORS[r % COLORS.length];
          // Ascending pill widths per column so "sorted" state shows clear order
          const barWidth = 28 + ((c + 1) / cols) * 44;
          const chaosOffsetX = (Math.random() - 0.5) * 140;
          const chaosOffsetY = (Math.random() - 0.5) * 120;
          const chaosAngle = (Math.random() - 0.5) * 1.4;

          list.push({
            x: targetX + chaosOffsetX,
            y: targetY + chaosOffsetY,
            angle: chaosAngle,
            targetX,
            targetY,
            chaosX: targetX + chaosOffsetX,
            chaosY: targetY + chaosOffsetY,
            chaosAngle,
            width: barWidth,
            height: 8,
            color,
            phase: c * 0.28 + r * 0.14,
          });
        }
      }
      itemsRef.current = list;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildItems(w, h);
    };

    resize();
    window.addEventListener("resize", resize);

    const handleMove = (e) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    const handleLeave = () => {
      pointerRef.current.active = false;
    };
    const handleClick = (e) => {
      rippleRef.current = { x: e.clientX, y: e.clientY, radius: 0, alpha: 0.7 };
      itemsRef.current.forEach((item) => {
        item.chaosX = item.targetX + (Math.random() - 0.5) * 160;
        item.chaosY = item.targetY + (Math.random() - 0.5) * 130;
        item.chaosAngle = (Math.random() - 0.5) * 1.6;
      });
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerleave", handleLeave);
    window.addEventListener("click", handleClick);

    const drawRoundedPill = (x, y, w, h, angle, color, alpha) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      const r = h / 2;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + r, -h / 2);
      ctx.lineTo(w / 2 - r, -h / 2);
      ctx.arc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(-w / 2 + r, h / 2);
      ctx.arc(-w / 2 + r, 0, r, Math.PI / 2, (Math.PI * 3) / 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const startTime = performance.now();

    const render = (now) => {
      const elapsed = (now - startTime) / 1000;
      const w = window.innerWidth;
      const h = window.innerHeight;

      ctx.clearRect(0, 0, w, h);

      // Subtle radial cursor aura
      const pointer = pointerRef.current;
      if (pointer.active) {
        const grad = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          10,
          pointer.x,
          pointer.y,
          240
        );
        grad.addColorStop(0, "rgba(215, 244, 110, 0.14)");
        grad.addColorStop(0.5, "rgba(198, 189, 242, 0.06)");
        grad.addColorStop(1, "rgba(18, 18, 21, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // Click ripple wave
      if (rippleRef.current) {
        const rip = rippleRef.current;
        rip.radius += 12;
        rip.alpha *= 0.94;
        ctx.save();
        ctx.strokeStyle = `rgba(215, 244, 110, ${rip.alpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rip.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        if (rip.alpha < 0.02) rippleRef.current = null;
      }

      // Continuous ambient wave cycles smoothly between chaotic drift (0) and aligned sorted (1)
      itemsRef.current.forEach((item) => {
        const wave = (Math.sin(elapsed * 0.85 - item.phase) + 1) / 2;
        let sortFactor = Math.min(1, Math.max(0, (wave - 0.2) * 1.45));

        if (pointer.active) {
          const dx = pointer.x - item.targetX;
          const dy = pointer.y - item.targetY;
          const dist = Math.hypot(dx, dy);
          if (dist < 240) {
            const localInfluence = 1 - dist / 240;
            sortFactor = Math.max(sortFactor, localInfluence);
          }
        }

        const driftX = Math.sin(elapsed * 0.7 + item.phase * 2) * 8 * (1 - sortFactor);
        const driftY = Math.cos(elapsed * 0.6 + item.phase * 2) * 8 * (1 - sortFactor);

        const goalX = item.chaosX + (item.targetX - item.chaosX) * sortFactor + driftX;
        const goalY = item.chaosY + (item.targetY - item.chaosY) * sortFactor + driftY;
        const goalAngle = item.chaosAngle * (1 - sortFactor);

        item.x += (goalX - item.x) * 0.08;
        item.y += (goalY - item.y) * 0.08;
        item.angle += (goalAngle - item.angle) * 0.08;

        const alpha = 0.14 + sortFactor * 0.34;
        drawRoundedPill(
          item.x,
          item.y,
          item.width,
          item.height,
          item.angle,
          item.color,
          alpha
        );
      });

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerleave", handleLeave);
      window.removeEventListener("click", handleClick);
    };
  }, [shuffleTrigger]);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#121215] pointer-events-none">
      {/* Soft ambient lime & lavender corner glows */}
      <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-[#D7F46E]/10 blur-3xl" />
      <div className="absolute -bottom-40 -right-40 h-[28rem] w-[28rem] rounded-full bg-[#C6BDF2]/12 blur-3xl" />
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  );
}
