const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
// Use one short-lived surface for the radiating foil, plum petals and stars.
// All motion is a function of elapsed time. No work remains after the last flake.
export function celebration(canvas) {
  const ctx = canvas.getContext('2d');
  const tau = Math.PI * 2;
  let id = 0;
  function cancel() {
    if (!id) return;
    playClock.cancelAnimationFrame(id);
    id = 0;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  function start(tier, large, rare) {
    if (!ctx || document.hidden) return;
    cancel();
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      r = Math.min(w, h);
    if (!r) return;
    const dpr = Math.min(1.6, devicePixelRatio);
    const colors = [tier, '#ffe6aa', '#fff2d4', '#ffc751', '#e84d42'];
    const duration = rare ? 1460 : large ? 1050 : 490;
    const amount = rare ? 84 : large ? 53 : 15;
    const start = playClock.performance.now();
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    function frame(now) {
      const t = Math.max(0, (now - start) / duration);
      ctx.clearRect(0, 0, w, h);
      if (t >= 1 || document.hidden) {
        id = 0;
        return;
      }
      ctx.save();
      ctx.translate(w * 0.5, h * 0.48);
      const bloom = 1 - Math.pow(1 - t, 5);
      if (t < 0.57) {
        ctx.globalAlpha = 0.84 * (1 - t / 0.57);
        ctx.beginPath();
        ctx.arc(0, 0, r * (0.15 + 0.43 * bloom), 0, tau);
        ctx.strokeStyle = colors[1];
        ctx.lineWidth = 1 + 4 * (1 - bloom);
        ctx.stroke();
        for (let i = 0; i < 26; i++) {
          ctx.rotate(tau / 26);
          ctx.fillStyle = colors[i % 3];
          ctx.beginPath();
          ctx.moveTo(-r * 0.008, -r * (0.18 + 0.27 * bloom));
          ctx.lineTo(0, -r * (0.28 + 0.41 * bloom));
          ctx.lineTo(r * 0.008, -r * (0.18 + 0.27 * bloom));
          ctx.fill();
        }
      }
      for (let i = 0; i < amount; i++) {
        const a = i * 2.39996;
        const p = Math.max(0, (t - (i % 4) * 0.019) / (1 - (i % 4) * 0.019));
        const d = (0.25 + ((i * 17) % 25) * 0.016) * r * (1 - Math.pow(1 - p, 4));
        const x = Math.sin(a) * d,
          y = Math.cos(a) * d - 0.19 * r * p + 0.45 * r * p * p;
        const s = Math.max(3, r * 0.014) * (1 + (i % 3) * 0.26);
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = Math.min(1, p * 25, (1 - p) * 2.9);
        ctx.rotate(a + p * (i % 2 ? 8 : -6));
        ctx.fillStyle = colors[i % 5];
        if (large && i % 6 === 0) {
          ctx.beginPath();
          for (let j = 0; j < 5; j++) {
            ctx.rotate(tau / 5);
            ctx.moveTo(s, 0.4 * s);
            ctx.arc(s * 0.5, 0, s * 0.52, 0, tau);
          }
          ctx.fill();
          ctx.fillStyle = '#ffb435';
          ctx.beginPath();
          ctx.arc(0, 0, s * 0.3, 0, tau);
          ctx.fill();
        } else if (i % 4 === 1) {
          ctx.beginPath();
          ctx.moveTo(-s, 0);
          ctx.quadraticCurveTo(0, 0, 0, -s * 1.55);
          ctx.quadraticCurveTo(0, 0, s, 0);
          ctx.quadraticCurveTo(0, 0, 0, s * 1.55);
          ctx.quadraticCurveTo(0, 0, -s, 0);
          ctx.fill();
        } else ctx.fillRect(-s * 0.4, -s * 0.6, s * 0.85 * Math.cos(a + p * 9), s * 1.38);
        ctx.restore();
      }
      ctx.restore();
      id = playClock.requestAnimationFrame(frame);
    }
    id = playClock.requestAnimationFrame(frame);
  }
  return { start, cancel };
}
