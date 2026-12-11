/* =====================================================================
   ThermoVolt — Continuous Background 30s Telemetry Chart
   ---------------------------------------------------------------------
   Records V_in, V_out, and UVLO brownout states continuously at ~30 Hz
   even while the "Show More" drawer is collapsed, and supports freezing
   the displayed waveform via "Pause Chart" during judge explanations.
   ===================================================================== */
(function (root) {
  'use strict';

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function sizeCanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(10, Math.round(canvas.clientWidth));
    const h = Math.max(10, Math.round(canvas.clientHeight));
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function createChart(canvas) {
    const WINDOW_S = 30;
    const MAX_PTS = 960;
    let pts = [];
    let frozenPts = null;
    let lastSampleT = -1;

    function clear() {
      pts = [];
      frozenPts = null;
      lastSampleT = -1;
    }

    function setPaused(flag) {
      if (flag) {
        if (!frozenPts) frozenPts = pts.slice();
      } else {
        frozenPts = null;
      }
    }

    function isPaused() {
      return frozenPts !== null;
    }

    function push(sim) {
      if (lastSampleT >= 0 && sim.t - lastSampleT < 0.032) return;
      lastSampleT = sim.t;
      pts.push({
        t: sim.t,
        vin: sim.Vin,
        vout: sim.Vc,
        brown: sim.mode === 'brownout',
      });
      const cutoff = sim.t - WINDOW_S - 0.5;
      while (pts.length > 2 && pts[0].t < cutoff) pts.shift();
      if (pts.length > MAX_PTS) pts.splice(0, pts.length - MAX_PTS);
    }

    function render(sim) {
      if (!canvas || canvas.clientWidth < 4 || canvas.clientHeight < 4) return;
      const { ctx, w, h } = sizeCanvas(canvas);
      const padL = 48, padR = 18, padT = 14, padB = 28;
      const pw = Math.max(10, w - padL - padR);
      const ph = Math.max(10, h - padT - padB);
      const isDirect = sim && sim.inp.path === 'direct';

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#09101E';
      ctx.fillRect(padL, padT, pw, ph);

      const V_MAX = 12;
      const yV = (v) => padT + ph * (1 - clamp(v, 0, V_MAX) / V_MAX);
      const yUvlo = yV(2.0);

      // UVLO lockout danger zone (< 2.0 V)
      if (!isDirect) {
        ctx.fillStyle = 'rgba(244, 63, 94, 0.085)';
        ctx.fillRect(padL, yUvlo, pw, padT + ph - yUvlo);
      }

      // Horizontal voltage grid (0V .. 12V)
      ctx.font = '700 12px "JetBrains Mono", Consolas, monospace';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      for (let v = 0; v <= 12; v += 2) {
        const y = Math.round(yV(v)) + 0.5;
        ctx.strokeStyle = v === 0 ? 'rgba(148, 163, 184, 0.24)' : 'rgba(148, 163, 184, 0.11)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + pw, y);
        ctx.stroke();

        ctx.fillStyle = (v === 2 && !isDirect) ? '#fda4af' : '#94a3b8';
        ctx.fillText(`${v}V`, padL - 9, y);
      }

      // Vertical time grid (-30s .. now)
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let s = 0; s <= WINDOW_S; s += 5) {
        const x = Math.round(padL + pw * (1 - s / WINDOW_S)) + 0.5;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + ph);
        ctx.stroke();

        ctx.fillStyle = '#94a3b8';
        ctx.fillText(s === 0 ? 'now' : `-${s}s`, x, padT + ph + 7);
      }

      // Dashed 2.0 V UVLO threshold line
      ctx.save();
      ctx.strokeStyle = isDirect ? 'rgba(244, 63, 94, 0.3)' : 'rgba(244, 63, 94, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(padL, yUvlo);
      ctx.lineTo(padL + pw, yUvlo);
      ctx.stroke();
      ctx.restore();

      if (!isDirect) {
        ctx.fillStyle = '#fda4af';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('2.0V UVLO', padL + 8, yUvlo - 4);
      }

      // Plot frame
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = 1;
      ctx.strokeRect(padL + 0.5, padT + 0.5, pw - 1, ph - 1);

      const data = frozenPts || pts;
      if (data.length < 2) return;

      const tNow = data[data.length - 1].t;
      const tStart = tNow - WINDOW_S;
      const xT = (t) => padL + ((t - tStart) / WINDOW_S) * pw;

      ctx.save();
      ctx.beginPath();
      ctx.rect(padL + 1, padT + 1, pw - 2, ph - 2);
      ctx.clip();

      // Amber vertical bands during UVLO brownout / capacitor discharge
      let inSpan = false, spanX0 = 0;
      ctx.fillStyle = 'rgba(251, 191, 36, 0.11)';
      for (let i = 0; i < data.length; i++) {
        const p = data[i];
        const x = xT(p.t);
        if (p.brown && !inSpan) { inSpan = true; spanX0 = x; }
        else if (!p.brown && inSpan) {
          ctx.fillRect(spanX0, padT, Math.max(1.5, x - spanX0), ph);
          inSpan = false;
        }
      }
      if (inSpan) ctx.fillRect(spanX0, padT, Math.max(1.5, padL + pw - spanX0), ph);

      function drawTrace(getY, color, width, fillRgb) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        ctx.beginPath();
        let firstX = 0, lastX = 0;
        for (let i = 0; i < data.length; i++) {
          const x = xT(data[i].t);
          const y = getY(data[i]);
          if (i === 0) { ctx.moveTo(x, y); firstX = x; }
          else ctx.lineTo(x, y);
          lastX = x;
        }
        ctx.stroke();

        if (fillRgb) {
          ctx.lineTo(lastX, padT + ph);
          ctx.lineTo(firstX, padT + ph);
          ctx.closePath();
          const g = ctx.createLinearGradient(0, padT, 0, padT + ph);
          g.addColorStop(0, `rgba(${fillRgb}, 0.18)`);
          g.addColorStop(1, `rgba(${fillRgb}, 0)`);
          ctx.fillStyle = g;
          ctx.fill();
        }
        ctx.restore();
      }

      // V_in (sky blue) & V_out (emerald green)
      drawTrace((p) => yV(p.vin), '#38BDF8', 2.6, null);
      drawTrace((p) => yV(p.vout), '#4ADE80', 3.2, '74, 222, 128');

      // Live endpoint dots
      const last = data[data.length - 1];
      const lx = xT(last.t);
      [
        [yV(last.vin), '#38BDF8'],
        [yV(last.vout), '#4ADE80'],
      ].forEach(([ly, col]) => {
        ctx.beginPath();
        ctx.arc(lx - 1, ly, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = '#060B16';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      });

      ctx.restore();
    }

    return { push, clear, render, setPaused, isPaused };
  }

  root.ThermoCharts = { createChart };
})(typeof window !== 'undefined' ? window : globalThis);
