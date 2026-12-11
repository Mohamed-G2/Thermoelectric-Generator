/* =====================================================================
   ThermoVolt — Clean, Expanded Hardware SVG Schematic (1100 × 580)
   ---------------------------------------------------------------------
   Large, spacious, 2-meter-readable hardware visuals:
     1. Thermal Stack & Free 1–20 TEG Chip Builder (TEC1-12706 / SP1848)
     2. Power Path (Direct from TEG  vs  MT3608 Boost + Reservoir Cap)
     3. Active Load (Large Spinning/Stalling DC Motor  OR  Smartphone)
   ===================================================================== */
(function (root) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs, parent) {
    const node = document.createElementNS(NS, tag);
    if (attrs) {
      for (const k in attrs) node.setAttribute(k, attrs[k]);
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);

  function rgbLerp(c1, c2, t) {
    t = clamp(t, 0, 1);
    return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`;
  }

  function tempToHotColor(T) {
    const t = clamp((T - 25) / 120, 0, 1);
    if (t < 0.45) return rgbLerp([68, 82, 104], [217, 119, 6], t / 0.45);
    if (t < 0.82) return rgbLerp([217, 119, 6], [249, 115, 22], (t - 0.45) / 0.37);
    return rgbLerp([249, 115, 22], [244, 63, 94], (t - 0.82) / 0.18);
  }

  function tempToColdColor(T) {
    const t = clamp(T / 75, 0, 1);
    if (t < 0.35) return rgbLerp([56, 189, 248], [100, 148, 186], t / 0.35);
    return rgbLerp([100, 148, 186], [217, 130, 62], (t - 0.35) / 0.65);
  }

  function create(svg) {
    svg.innerHTML = '';

    // ---------------- Gradients ----------------
    const defs = el('defs', null, svg);

    const gPhoneOk = el('radialGradient', { id: 'phoneOkGlow', cx: '50%', cy: '50%', r: '55%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#22c55e', 'stop-opacity': '0.32' }, gPhoneOk);
    el('stop', { offset: '100%', 'stop-color': '#22c55e', 'stop-opacity': '0' }, gPhoneOk);

    const gFlame = el('linearGradient', { id: 'flameGrad', x1: '0', y1: '1', x2: '0', y2: '0' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#38bdf8' }, gFlame);
    el('stop', { offset: '28%', 'stop-color': '#f97316' }, gFlame);
    el('stop', { offset: '75%', 'stop-color': '#fbbf24' }, gFlame);
    el('stop', { offset: '100%', 'stop-color': '#fef9c3' }, gFlame);

    const gHeatAura = el('linearGradient', { id: 'heatAuraGrad', x1: '0', y1: '1', x2: '0', y2: '0' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#f97316', 'stop-opacity': '0.3' }, gHeatAura);
    el('stop', { offset: '100%', 'stop-color': '#f97316', 'stop-opacity': '0' }, gHeatAura);

    const gIce = el('linearGradient', { id: 'iceGrad', x1: '0', y1: '0', x2: '1', y2: '1' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#e0f7ff', 'stop-opacity': '0.96' }, gIce);
    el('stop', { offset: '100%', 'stop-color': '#38bdf8', 'stop-opacity': '0.86' }, gIce);

    const gPcb = el('linearGradient', { id: 'pcbGrad', x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#133354' }, gPcb);
    el('stop', { offset: '100%', 'stop-color': '#091b2e' }, gPcb);

    const gCapGrad = el('linearGradient', { id: 'capBodyGrad', x1: '0', y1: '0', x2: '1', y2: '0' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#0c1c30' }, gCapGrad);
    el('stop', { offset: '35%', 'stop-color': '#1e4169' }, gCapGrad);
    el('stop', { offset: '100%', 'stop-color': '#0a1626' }, gCapGrad);

    const gMotor = el('linearGradient', { id: 'motorBodyGrad', x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#495f7a' }, gMotor);
    el('stop', { offset: '40%', 'stop-color': '#27364b' }, gMotor);
    el('stop', { offset: '100%', 'stop-color': '#121b28' }, gMotor);

    const gThermal = el('g', null, svg);
    const gArray = el('g', null, svg);
    const gBuses = el('g', null, svg);
    const gBoost = el('g', null, svg);
    const gDirect = el('g', null, svg);
    const gLoad = el('g', null, svg);

    const BUS_TOP = 202;
    const BUS_BOT = 378;

    // ================================================================
    // 1. THERMAL STACK & DYNAMIC 1–20 CHIP BUILDER (x: 42..394)
    // ================================================================
    const heatAura = el('rect', { x: 46, y: 374, width: 344, height: 60, fill: 'url(#heatAuraGrad)', opacity: '0.5' }, gThermal);

    // Finned Cold Heatsink (x: 46..390, y: 78..128)
    const hsFins = [];
    for (let i = 0; i < 17; i++) {
      hsFins.push(el('rect', { x: 50 + i * 20.4, y: 76, width: 10, height: 36, rx: 2, fill: '#5b81a4', stroke: '#182b40', 'stroke-width': 0.9 }, gThermal));
    }
    const hsBase = el('rect', { x: 46, y: 110, width: 344, height: 18, rx: 4, fill: '#698fb2', stroke: '#93c5fd', 'stroke-width': 1.2 }, gThermal);

    // Cold Temp Tag
    el('rect', { x: 274, y: 36, width: 116, height: 30, rx: 8, fill: '#0b192c', stroke: '#23476e', 'stroke-width': 1.2 }, gThermal);
    const txtTc = el('text', { x: 332, y: 56, 'text-anchor': 'middle', fill: '#38bdf8', 'font-size': 14.5, 'font-weight': 800, 'font-family': 'var(--mono)' }, gThermal);

    // Melting Ice Pack Overlay
    const iceGroup = el('g', { opacity: '0' }, gThermal);
    const iceBlock = el('rect', { x: 138, y: 38, width: 122, height: 30, rx: 8, fill: 'url(#iceGrad)', stroke: '#e0f7ff', 'stroke-width': 1.5 }, iceGroup);
    el('text', { x: 199, y: 58, 'text-anchor': 'middle', fill: '#06283d', 'font-size': 13.5, 'font-weight': 900, 'font-family': 'var(--mono)' }, iceGroup).textContent = '🧊 ICE';
    const frostDots = [];
    for (let i = 0; i < 6; i++) {
      frostDots.push(el('circle', { cx: 148 + i * 20, cy: 76, r: 2.6, fill: '#bae6fd', opacity: '0.8' }, iceGroup));
    }

    // Hot Plate (x: 46..390, y: 432..456)
    const hotPlate = el('rect', { x: 46, y: 432, width: 344, height: 24, rx: 4.5, fill: '#ea580c', stroke: '#fdba74', 'stroke-width': 1.2 }, gThermal);
    const hotWarnBar = el('rect', { x: 46, y: 432, width: 344, height: 24, rx: 4.5, fill: 'none', stroke: '#f43f5e', 'stroke-width': 3.5, opacity: '0' }, gThermal);

    // 3 Lab Burners / Flames underneath Hot Plate
    const flames = [];
    [118, 218, 318].forEach((cx) => {
      el('rect', { x: cx - 26, y: 500, width: 52, height: 15, rx: 4, fill: '#263447', stroke: '#4c607a', 'stroke-width': 1 }, gThermal);
      el('line', { x1: cx, y1: 500, x2: cx, y2: 492, stroke: '#1e1b18', 'stroke-width': 2.5 }, gThermal);
      const fg = el('g', { transform: `translate(${cx},494)` }, gThermal);
      el('path', { d: 'M0,0 C-12,-10 -11,-27 0,-39 C11,-27 12,-10 0,0 Z', fill: 'url(#flameGrad)', opacity: '0.96' }, fg);
      el('path', { d: 'M0,-2 C-5,-8 -5,-17 0,-24 C5,-17 5,-8 0,-2 Z', fill: '#fefce8', opacity: '0.9' }, fg);
      flames.push({ fg, cx });
    });

    // Hot Temp Tag
    el('rect', { x: 274, y: 524, width: 116, height: 30, rx: 8, fill: '#1f120c', stroke: '#693318', 'stroke-width': 1.2 }, gThermal);
    const txtTh = el('text', { x: 332, y: 544, 'text-anchor': 'middle', fill: '#fb923c', 'font-size': 14.5, 'font-weight': 800, 'font-family': 'var(--mono)' }, gThermal);

    // ================================================================
    // 2. POWER PATH BUSES (x: 394..780)
    // ================================================================
    const wireTrack = { fill: 'none', stroke: '#1e3048', 'stroke-width': 5.5, 'stroke-linecap': 'round' };

    el('path', Object.assign({ d: `M 394 ${BUS_TOP} L 508 ${BUS_TOP}` }, wireTrack), gBuses);
    el('path', Object.assign({ d: `M 394 ${BUS_BOT} L 508 ${BUS_BOT}` }, wireTrack), gBuses);
    el('path', Object.assign({ d: `M 656 ${BUS_TOP} L 780 ${BUS_TOP}` }, wireTrack), gBuses);
    el('path', Object.assign({ d: `M 656 ${BUS_BOT} L 780 ${BUS_BOT}` }, wireTrack), gBuses);

    const flowInPos = el('path', { d: `M 394 ${BUS_TOP} L 508 ${BUS_TOP}`, fill: 'none', stroke: '#fb923c', 'stroke-width': 3.5, 'stroke-dasharray': '9 11', 'stroke-linecap': 'round' }, gBuses);
    const flowInNeg = el('path', { d: `M 508 ${BUS_BOT} L 394 ${BUS_BOT}`, fill: 'none', stroke: '#fb923c', 'stroke-width': 2.8, 'stroke-dasharray': '9 11', 'stroke-linecap': 'round', opacity: '0.55' }, gBuses);
    const flowOutPos = el('path', { d: `M 656 ${BUS_TOP} L 780 ${BUS_TOP}`, fill: 'none', stroke: '#22d3ee', 'stroke-width': 3.5, 'stroke-dasharray': '9 11', 'stroke-linecap': 'round' }, gBuses);
    const flowOutNeg = el('path', { d: `M 780 ${BUS_BOT} L 656 ${BUS_BOT}`, fill: 'none', stroke: '#22d3ee', 'stroke-width': 2.8, 'stroke-dasharray': '9 11', 'stroke-linecap': 'round', opacity: '0.55' }, gBuses);

    // Clean V_in & V_out Probe Pills
    const vinBox = el('rect', { x: 406, y: 132, width: 92, height: 52, rx: 10, fill: '#0a1425', stroke: '#283f5e', 'stroke-width': 1.5 }, gBuses);
    el('text', { x: 452, y: 151, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 12, 'font-weight': 700, 'font-family': 'var(--sans)' }, gBuses).textContent = 'V_in';
    const txtVin = el('text', { x: 452, y: 174, 'text-anchor': 'middle', fill: '#38bdf8', 'font-size': 18, 'font-weight': 800, 'font-family': 'var(--mono)' }, gBuses);

    const voutBox = el('rect', { x: 672, y: 132, width: 92, height: 52, rx: 10, fill: '#0a1425', stroke: '#283f5e', 'stroke-width': 1.5 }, gBuses);
    el('text', { x: 718, y: 151, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 12, 'font-weight': 700, 'font-family': 'var(--sans)' }, gBuses).textContent = 'V_out';
    const txtVout = el('text', { x: 718, y: 174, 'text-anchor': 'middle', fill: '#4ade80', 'font-size': 18, 'font-weight': 800, 'font-family': 'var(--mono)' }, gBuses);

    // ---- 2A. DIRECT FROM TEG ----
    el('path', { d: `M 508 ${BUS_TOP} L 656 ${BUS_TOP}`, fill: 'none', stroke: '#334e6f', 'stroke-width': 6, 'stroke-linecap': 'round' }, gDirect);
    el('path', { d: `M 508 ${BUS_BOT} L 656 ${BUS_BOT}`, fill: 'none', stroke: '#334e6f', 'stroke-width': 6, 'stroke-linecap': 'round' }, gDirect);
    const flowDirPos = el('path', { d: `M 508 ${BUS_TOP} L 656 ${BUS_TOP}`, fill: 'none', stroke: '#fbbf24', 'stroke-width': 3.8, 'stroke-dasharray': '9 11', 'stroke-linecap': 'round' }, gDirect);
    const flowDirNeg = el('path', { d: `M 656 ${BUS_BOT} L 508 ${BUS_BOT}`, fill: 'none', stroke: '#fbbf24', 'stroke-width': 3, 'stroke-dasharray': '9 11', 'stroke-linecap': 'round', opacity: '0.6' }, gDirect);

    el('rect', { x: 488, y: 256, width: 188, height: 68, rx: 14, fill: '#112036', stroke: '#fbbf24', 'stroke-width': 1.8 }, gDirect);
    el('text', { x: 582, y: 296, 'text-anchor': 'middle', fill: '#fde68a', 'font-size': 15.5, 'font-weight': 900, 'font-family': 'var(--mono)' }, gDirect).textContent = 'DIRECT FROM TEG';

    // ---- 2B. MT3608 BOOST + CAPACITOR ----
    const pcbFrame = el('rect', { x: 508, y: 172, width: 148, height: 236, rx: 14, fill: 'url(#pcbGrad)', stroke: '#2b547e', 'stroke-width': 2 }, gBoost);
    [[508, BUS_TOP], [508, BUS_BOT], [656, BUS_TOP], [656, BUS_BOT]].forEach(([px, py]) => {
      el('circle', { cx: px, cy: py, r: 6.5, fill: '#eab308', stroke: '#713f12', 'stroke-width': 1.4 }, gBoost);
    });

    el('text', { x: 582, y: 204, 'text-anchor': 'middle', fill: '#f8fafc', 'font-size': 17, 'font-weight': 900, 'letter-spacing': 0.8, 'font-family': 'var(--mono)' }, gBoost).textContent = 'MT3608';

    // Inductor + SS34 + Status LED + Blue Trim-pot
    el('rect', { x: 526, y: 228, width: 50, height: 46, rx: 8, fill: '#1a2332', stroke: '#526782', 'stroke-width': 1.4 }, gBoost);
    el('text', { x: 551, y: 256, 'text-anchor': 'middle', fill: '#e2e8f0', 'font-size': 13, 'font-weight': 800, 'font-family': 'var(--mono)' }, gBoost).textContent = '220';

    const diodeBody = el('rect', { x: 588, y: 234, width: 42, height: 22, rx: 4, fill: '#18202c', stroke: '#526782', 'stroke-width': 1.2 }, gBoost);
    el('rect', { x: 621, y: 235, width: 5, height: 20, fill: '#cbd5e1' }, gBoost);
    el('text', { x: 606, y: 249, 'text-anchor': 'middle', fill: '#e2e8f0', 'font-size': 10, 'font-weight': 800, 'font-family': 'var(--mono)' }, gBoost).textContent = 'SS34';

    const pcbLed = el('circle', { cx: 551, cy: 318, r: 8, fill: '#334155', stroke: '#64748b', 'stroke-width': 1.4 }, gBoost);

    el('rect', { x: 584, y: 288, width: 54, height: 54, rx: 7, fill: '#1d4ed8', stroke: '#60a5fa', 'stroke-width': 1.5 }, gBoost);
    const potScrew = el('g', { transform: 'translate(611,315)' }, gBoost);
    el('circle', { cx: 0, cy: 0, r: 11, fill: '#eab308', stroke: '#854d0e', 'stroke-width': 1.2 }, potScrew);
    el('line', { x1: -7.5, y1: 0, x2: 7.5, y2: 0, stroke: '#422006', 'stroke-width': 2.6, 'stroke-linecap': 'round' }, potScrew);

    const pcbStatusBg = el('rect', { x: 504, y: 424, width: 156, height: 36, rx: 9, fill: '#091525', stroke: '#243c5a', 'stroke-width': 1.5 }, gBoost);
    const txtBoostMode = el('text', { x: 582, y: 447, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 13.5, 'font-weight': 800, 'font-family': 'var(--mono)' }, gBoost);

    // Output Reservoir Capacitor at x = 718
    el('circle', { cx: 718, cy: BUS_TOP, r: 5, fill: '#22d3ee' }, gBoost);
    el('circle', { cx: 718, cy: BUS_BOT, r: 5, fill: '#64748b' }, gBoost);
    el('line', { x1: 718, y1: BUS_TOP, x2: 718, y2: BUS_BOT, stroke: '#1e3048', 'stroke-width': 3.5 }, gBoost);

    el('ellipse', { cx: 718, cy: 246, rx: 27, ry: 7, fill: '#94a3b8', stroke: '#e2e8f0', 'stroke-width': 1 }, gBoost);
    el('rect', { x: 691, y: 246, width: 54, height: 86, rx: 5, fill: 'url(#capBodyGrad)', stroke: '#38bdf8', 'stroke-width': 1.6 }, gBoost);
    el('rect', { x: 699, y: 256, width: 12, height: 66, rx: 3, fill: '#07101d', stroke: '#224063', 'stroke-width': 1 }, gBoost);
    const capFill = el('rect', { x: 700, y: 288, width: 10, height: 33, rx: 2.5, fill: '#22d3ee' }, gBoost);
    el('text', { x: 727, y: 294, 'text-anchor': 'middle', fill: '#e0f2fe', 'font-size': 12.5, 'font-weight': 800, 'font-family': 'var(--mono)' }, gBoost).textContent = 'CAP';

    // ================================================================
    // 3. ACTIVE LOAD SHOWCASE (x: 780..1074) — MOTOR OR SMARTPHONE
    // ================================================================
    el('circle', { cx: 780, cy: BUS_TOP, r: 6, fill: '#22d3ee', stroke: '#083344', 'stroke-width': 1.6 }, gLoad);
    el('circle', { cx: 780, cy: BUS_BOT, r: 6, fill: '#64748b', stroke: '#1e293b', 'stroke-width': 1.6 }, gLoad);

    // ---- 3A. Large Brushed DC Motor ----
    const loadMotorGrp = el('g', null, gLoad);
    el('path', { d: `M 780 ${BUS_TOP} L 854 ${BUS_TOP} L 854 242 M 780 ${BUS_BOT} L 854 ${BUS_BOT} L 854 316`, fill: 'none', stroke: '#355070', 'stroke-width': 3.5 }, loadMotorGrp);

    el('circle', { cx: 936, cy: 278, r: 92, fill: 'url(#motorBodyGrad)', stroke: '#64748b', 'stroke-width': 2.8 }, loadMotorGrp);
    el('circle', { cx: 936, cy: 278, r: 78, fill: '#0a1220', stroke: '#2e4159', 'stroke-width': 1.6 }, loadMotorGrp);
    const motorBlurRing = el('circle', { cx: 936, cy: 278, r: 58, fill: 'none', stroke: '#22d3ee', 'stroke-width': 16, 'stroke-dasharray': '24 18', opacity: '0' }, loadMotorGrp);

    const rotorGrp = el('g', { transform: 'translate(936,278) rotate(0)' }, loadMotorGrp);
    for (let i = 0; i < 3; i++) {
      const blade = el('g', { transform: `rotate(${i * 120})` }, rotorGrp);
      el('path', {
        d: 'M -8 -9 C -20 -36 -14 -66 0 -70 C 14 -66 20 -36 8 -9 Z',
        fill: i === 0 ? '#22d3ee' : '#38bdf8',
        stroke: '#e0f7ff',
        'stroke-width': 1.3,
      }, blade);
    }
    el('circle', { cx: 0, cy: 0, r: 14, fill: '#e2e8f0', stroke: '#475569', 'stroke-width': 2.2 }, rotorGrp);
    el('circle', { cx: 0, cy: 0, r: 5, fill: '#0f172a' }, rotorGrp);

    const motorStatusBox = el('rect', { x: 812, y: 404, width: 248, height: 44, rx: 11, fill: '#0d192b', stroke: '#2c4263', 'stroke-width': 1.8 }, loadMotorGrp);
    const txtMotorStatus = el('text', { x: 936, y: 432, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 16.5, 'font-weight': 900, 'font-family': 'var(--mono)' }, loadMotorGrp);

    // ---- 3B. Large Smartphone USB ----
    const loadPhoneGrp = el('g', { display: 'none' }, gLoad);
    el('path', { d: `M 780 ${BUS_TOP} L 806 ${BUS_TOP} L 806 474 L 920 474`, fill: 'none', stroke: '#22d3ee', 'stroke-width': 3.5, 'stroke-linejoin': 'round' }, loadPhoneGrp);
    el('path', { d: `M 780 ${BUS_BOT} L 792 ${BUS_BOT} L 792 486 L 920 486`, fill: 'none', stroke: '#475569', 'stroke-width': 3.5, 'stroke-linejoin': 'round' }, loadPhoneGrp);

    const phoneAura = el('circle', { cx: 936, cy: 274, r: 165, fill: 'url(#phoneOkGlow)', opacity: '0' }, loadPhoneGrp);

    // USB-C Plug
    el('rect', { x: 918, y: 458, width: 36, height: 34, rx: 6, fill: '#334155', stroke: '#94a3b8', 'stroke-width': 1.4 }, loadPhoneGrp);

    // Smartphone Chassis (x: 822..1050, y: 92..460 -> 228 × 368!)
    const phoneBody = el('rect', { x: 822, y: 92, width: 228, height: 368, rx: 28, fill: '#0b1322', stroke: '#475569', 'stroke-width': 3 }, loadPhoneGrp);
    const phoneScreen = el('rect', { x: 834, y: 108, width: 204, height: 336, rx: 18, fill: '#220a13', stroke: '#f43f5e', 'stroke-width': 2 }, loadPhoneGrp);
    el('rect', { x: 908, y: 99, width: 56, height: 4.5, rx: 2.2, fill: '#334155' }, loadPhoneGrp);

    // Large Battery Graphic inside Smartphone (x: 870..994, y: 150..212)
    const batOutline = el('rect', { x: 868, y: 150, width: 128, height: 62, rx: 11, fill: '#090f1c', stroke: '#f43f5e', 'stroke-width': 2.6 }, loadPhoneGrp);
    const batTip = el('rect', { x: 996, y: 169, width: 9, height: 24, rx: 3, fill: '#f43f5e' }, loadPhoneGrp);
    const batFill = el('rect', { x: 874, y: 156, width: 26, height: 50, rx: 7, fill: '#f43f5e' }, loadPhoneGrp);
    const txtBatPct = el('text', { x: 932, y: 188, 'text-anchor': 'middle', fill: '#ffffff', 'font-size': 21, 'font-weight': 900, 'font-family': 'var(--mono)', stroke: '#090f1c', 'stroke-width': 3.5, 'paint-order': 'stroke' }, loadPhoneGrp);

    const phoneBannerBg = el('rect', { x: 846, y: 244, width: 180, height: 44, rx: 10, fill: 'rgba(244,63,94,0.25)', stroke: '#f43f5e', 'stroke-width': 1.6 }, loadPhoneGrp);
    const txtPhoneState = el('text', { x: 936, y: 272, 'text-anchor': 'middle', fill: '#fecdd3', 'font-size': 15.5, 'font-weight': 900, 'font-family': 'var(--mono)' }, loadPhoneGrp);
    const txtPhoneVolts = el('text', { x: 936, y: 334, 'text-anchor': 'middle', fill: '#f8fafc', 'font-size': 21, 'font-weight': 900, 'font-family': 'var(--mono)' }, loadPhoneGrp);
    const txtPhoneWatts = el('text', { x: 936, y: 372, 'text-anchor': 'middle', fill: '#fda4af', 'font-size': 16.5, 'font-weight': 800, 'font-family': 'var(--mono)' }, loadPhoneGrp);
    const txtPhoneHint = el('text', { x: 936, y: 414, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 13.5, 'font-weight': 700, 'font-family': 'var(--sans)' }, loadPhoneGrp);

    // ================================================================
    // DYNAMIC 1–20 TEG CHIP MATRIX BUILDER
    // ================================================================
    let arrayKey = '';
    let arrayHotStrips = [];
    let arrayColdStrips = [];
    let arrayFlowLines = [];

    function buildArray(sim) {
      const p = sim.inp;
      const teg = sim.teg;
      const key = `${p.n}:${p.modType}`;
      if (key === arrayKey) return;
      arrayKey = key;

      gArray.innerHTML = '';
      arrayHotStrips = [];
      arrayColdStrips = [];
      arrayFlowLines = [];

      const n = p.n;
      const isUpgrade = p.modType === 'sp1848';

      // Clean Chip Count Header under Heatsink
      el('text', {
        x: 218, y: 156, 'text-anchor': 'middle',
        fill: isUpgrade ? '#ddd6fe' : '#bae6fd',
        'font-size': 16.5, 'font-weight': 900, 'font-family': 'var(--mono)',
      }, gArray).textContent = `${n} × ${teg.spec.name}`;

      // Split n chips into balanced centered rows (1..4 rows, max 5 chips per row)
      const numRows = n <= 4 ? 1 : n <= 10 ? 2 : n <= 15 ? 3 : 4;
      const rowCounts = [];
      let rem = n;
      for (let r = 0; r < numRows; r++) {
        const cnt = Math.ceil(rem / (numRows - r));
        rowCounts.push(cnt);
        rem -= cnt;
      }

      const maxCols = Math.max.apply(null, rowCounts);
      const areaX = 50, areaW = 316;
      const zoneY = 172, zoneH = 246;
      const gapX = maxCols >= 5 ? 7 : 12;
      const gapY = numRows >= 4 ? 8 : numRows === 3 ? 10 : 14;

      const tileW = Math.min(72, (areaW - gapX * (maxCols - 1)) / maxCols);
      const tileH = Math.min(112, (zoneH - gapY * (numRows - 1)) / numRows);
      const totalH = tileH * numRows + gapY * (numRows - 1);
      const startY = zoneY + (zoneH - totalH) / 2;

      let chipIdx = 0;
      let maxRightEdge = 0;

      for (let r = 0; r < numRows; r++) {
        const cnt = rowCounts[r];
        const rowW = tileW * cnt + gapX * (cnt - 1);
        const startX = areaX + (areaW - rowW) / 2;
        const y = startY + r * (tileH + gapY);
        maxRightEdge = Math.max(maxRightEdge, startX + rowW);

        for (let c = 0; c < cnt; c++) {
          chipIdx++;
          const x = startX + c * (tileW + gapX);
          const grp = el('g', null, gArray);

          el('rect', {
            x, y, width: tileW, height: tileH, rx: 5,
            fill: isUpgrade ? '#17132b' : '#111d2f',
            stroke: isUpgrade ? '#a78bfa' : '#537396',
            'stroke-width': 1.5,
          }, grp);

          const stripH = clamp(Math.round(tileH * 0.14), 6, 12);
          const cw = el('rect', { x: x + 2.5, y: y + 2.5, width: tileW - 5, height: stripH, rx: 2, fill: '#7dd3fc' }, grp);
          const hw = el('rect', { x: x + 2.5, y: y + tileH - stripH - 2.5, width: tileW - 5, height: stripH, rx: 2, fill: '#fb923c' }, grp);
          arrayColdStrips.push(cw);
          arrayHotStrips.push(hw);

          const legs = Math.max(3, Math.min(5, Math.floor((tileW - 8) / 11)));
          const legSpan = (tileW - 10) / legs;
          for (let j = 0; j < legs; j++) {
            el('rect', {
              x: x + 5 + j * legSpan + 1,
              y: y + stripH + 5,
              width: Math.max(3, legSpan - 2.5),
              height: Math.max(8, tileH - 2 * stripH - 10),
              rx: 1.5,
              fill: j % 2 === 0 ? (isUpgrade ? '#c084fc' : '#f97316') : '#38bdf8',
              opacity: '0.8',
            }, grp);
          }

          el('text', {
            x: x + tileW / 2,
            y: y + tileH / 2 + 5,
            'text-anchor': 'middle',
            fill: '#ffffff',
            'font-size': numRows >= 4 ? 12.5 : 14,
            'font-weight': 900,
            'font-family': 'var(--mono)',
            stroke: '#060b16',
            'stroke-width': 3.2,
            'paint-order': 'stroke',
          }, grp).textContent = String(chipIdx);
        }
      }

      // Collector leads from chip array to BUS_TOP (202) & BUS_BOT (378) at x = 394
      const tapTopY = startY + Math.min(18, tileH * 0.35);
      const tapBotY = startY + totalH - Math.min(18, tileH * 0.35);
      const bendX = Math.min(384, Math.max(374, maxRightEdge + 12));
      const dTop = `M ${maxRightEdge + 3} ${tapTopY} L ${bendX} ${BUS_TOP} L 394 ${BUS_TOP}`;
      const dBot = `M 394 ${BUS_BOT} L ${bendX} ${BUS_BOT} L ${maxRightEdge + 3} ${tapBotY}`;
      el('path', { d: dTop, fill: 'none', stroke: '#253b59', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, gArray);
      el('path', { d: dBot, fill: 'none', stroke: '#253b59', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, gArray);
      arrayFlowLines.push(el('path', { d: dTop, fill: 'none', stroke: '#fb923c', 'stroke-width': 2.8, 'stroke-dasharray': '8 10', 'stroke-linecap': 'round' }, gArray));
      arrayFlowLines.push(el('path', { d: dBot, fill: 'none', stroke: '#fb923c', 'stroke-width': 2.4, 'stroke-dasharray': '8 10', 'stroke-linecap': 'round', opacity: '0.55' }, gArray));
    }

    // ================================================================
    // PER-FRAME VISUAL UPDATE
    // ================================================================
    let phaseIn = 0;
    let phaseOut = 0;
    let visT = 0;

    function update(sim, dt) {
      const p = sim.inp;
      const mode = sim.mode;
      visT += dt;

      buildArray(sim);

      // 1. Thermal colors & flames
      const hotCol = tempToHotColor(sim.Th);
      const coldCol = tempToColdColor(sim.Tc);
      hotPlate.setAttribute('fill', hotCol);
      hsBase.setAttribute('fill', coldCol);
      for (let i = 0; i < hsFins.length; i++) hsFins[i].setAttribute('fill', coldCol);
      for (let i = 0; i < arrayHotStrips.length; i++) arrayHotStrips[i].setAttribute('fill', hotCol);
      for (let i = 0; i < arrayColdStrips.length; i++) arrayColdStrips[i].setAttribute('fill', coldCol);

      const heatNorm = clamp((sim.Th - 25) / 120, 0, 1);
      heatAura.setAttribute('opacity', (heatNorm * 0.72).toFixed(2));
      hotWarnBar.setAttribute('opacity', sim.thermalWarn ? (0.45 + 0.55 * Math.abs(Math.sin(visT * 8))).toFixed(2) : '0');

      txtTc.textContent = `Cold ${sim.Tc.toFixed(0)}°C`;
      txtTh.textContent = `Hot ${sim.Th.toFixed(0)}°C`;

      flames.forEach((f, idx) => {
        if (heatNorm < 0.03) { f.fg.setAttribute('opacity', '0'); return; }
        const flick = Math.sin(visT * 13 + idx * 2.1) * 0.08 + Math.cos(visT * 21 + idx * 1.3) * 0.05;
        const sx = (0.52 + heatNorm * 0.65) * (1 + flick * 0.5);
        const sy = (0.38 + heatNorm * 0.85) * (1 + flick);
        const skew = Math.sin(visT * 9 + idx * 1.7) * 4.5;
        f.fg.setAttribute('opacity', clamp(0.32 + heatNorm * 0.85, 0, 1).toFixed(2));
        f.fg.setAttribute('transform', `translate(${f.cx},494) skewX(${skew.toFixed(1)}) scale(${sx.toFixed(3)},${sy.toFixed(3)})`);
      });

      if (sim.ice > 0.01) {
        iceGroup.setAttribute('opacity', clamp(sim.iceEffect() * 1.1, 0, 1).toFixed(2));
        const h = 16 + 14 * sim.ice;
        iceBlock.setAttribute('y', (68 - h).toFixed(1));
        iceBlock.setAttribute('height', h.toFixed(1));
        frostDots.forEach((d, i) => {
          const drop = (visT * 24 + i * 6) % 20;
          d.setAttribute('cy', (70 + drop).toFixed(1));
          d.setAttribute('opacity', ((1 - drop / 20) * 0.85).toFixed(2));
        });
      } else {
        iceGroup.setAttribute('opacity', '0');
      }

      // 2. Power Path & Current Animation
      const isDirect = p.path === 'direct';
      gBoost.setAttribute('display', isDirect ? 'none' : 'inline');
      gDirect.setAttribute('display', isDirect ? 'inline' : 'none');

      const Iin = sim.IinConv + sim.Ipass;
      const Iout = sim.Iload;
      phaseIn = (phaseIn + clamp(Iin * 240, 0, 130) * dt) % 200;
      phaseOut = (phaseOut + clamp(Iout * 260, 0, 130) * dt) % 200;

      const inOp = Iin > 0.002 ? clamp(0.38 + Iin * 4, 0.38, 1) : 0.12;
      const outOp = Iout > 0.002 ? clamp(0.38 + Iout * 5, 0.38, 1) : 0.12;

      flowInPos.setAttribute('stroke-dashoffset', (-phaseIn).toFixed(1));
      flowInNeg.setAttribute('stroke-dashoffset', (-phaseIn).toFixed(1));
      flowInPos.setAttribute('opacity', inOp.toFixed(2));
      flowInNeg.setAttribute('opacity', (inOp * 0.55).toFixed(2));
      for (let i = 0; i < arrayFlowLines.length; i++) {
        arrayFlowLines[i].setAttribute('stroke-dashoffset', (-phaseIn).toFixed(1));
        arrayFlowLines[i].setAttribute('opacity', (inOp * 0.85).toFixed(2));
      }

      const capDischarging = !isDirect && !sim.on && (sim.Vc - Math.max(0, sim.Vin - root.ThermoPhysics.K.V_DIODE) > 0.15);
      flowOutPos.setAttribute('stroke-dashoffset', (-phaseOut).toFixed(1));
      flowOutNeg.setAttribute('stroke-dashoffset', (-phaseOut).toFixed(1));
      flowOutPos.setAttribute('opacity', outOp.toFixed(2));
      flowOutNeg.setAttribute('opacity', (outOp * 0.55).toFixed(2));
      flowOutPos.setAttribute('stroke', isDirect ? '#fbbf24' : (capDischarging ? '#fbbf24' : '#22d3ee'));

      if (isDirect) {
        flowDirPos.setAttribute('stroke-dashoffset', (-phaseOut).toFixed(1));
        flowDirNeg.setAttribute('stroke-dashoffset', (-phaseOut).toFixed(1));
        flowDirPos.setAttribute('opacity', outOp.toFixed(2));
        flowDirNeg.setAttribute('opacity', (outOp * 0.55).toFixed(2));
      }

      const uvloWarn = !isDirect && (sim.Vin < 2.0 || mode === 'brownout');
      txtVin.textContent = `${sim.Vin.toFixed(2)}V`;
      txtVin.setAttribute('fill', uvloWarn ? '#f43f5e' : '#38bdf8');
      vinBox.setAttribute('stroke', uvloWarn ? '#f43f5e' : '#283f5e');

      txtVout.textContent = `${sim.Vc.toFixed(2)}V`;
      txtVout.setAttribute('fill', capDischarging ? '#fbbf24' : '#4ade80');
      voutBox.setAttribute('stroke', capDischarging ? '#fbbf24' : '#283f5e');

      if (!isDirect) {
        const potAng = ((p.target - 2) / 10) * 270 - 135;
        potScrew.setAttribute('transform', `translate(611,315) rotate(${potAng.toFixed(1)})`);
        diodeBody.setAttribute('stroke', sim.Ipass > 0.005 ? '#fbbf24' : '#526782');

        if (mode === 'boosting') {
          pcbLed.setAttribute('fill', '#22c55e');
          pcbFrame.setAttribute('stroke', '#22c55e');
          pcbStatusBg.setAttribute('stroke', '#22c55e');
          txtBoostMode.setAttribute('fill', '#86efac');
          txtBoostMode.textContent = `BOOST ${p.target.toFixed(1)}V`;
        } else if (mode === 'brownout') {
          const blink = Math.sin(visT * 10) > 0;
          pcbLed.setAttribute('fill', blink ? '#fbbf24' : '#78350f');
          pcbFrame.setAttribute('stroke', '#f59e0b');
          pcbStatusBg.setAttribute('stroke', '#f59e0b');
          txtBoostMode.setAttribute('fill', '#fde68a');
          txtBoostMode.textContent = capDischarging ? 'CAP DRAINING' : 'UVLO < 2.0V';
        } else {
          pcbLed.setAttribute('fill', '#334155');
          pcbFrame.setAttribute('stroke', '#2b547e');
          pcbStatusBg.setAttribute('stroke', '#243c5a');
          txtBoostMode.setAttribute('fill', '#94a3b8');
          txtBoostMode.textContent = 'UVLO < 2.0V';
        }

        const fh = Math.max(3, clamp(sim.Vc / 12, 0, 1) * 64);
        capFill.setAttribute('y', (321 - fh).toFixed(1));
        capFill.setAttribute('height', fh.toFixed(1));
        capFill.setAttribute('fill', capDischarging ? '#fbbf24' : '#22d3ee');
      }

      // 3. Active Load: DC Motor OR Smartphone
      const isMotor = p.load === 'motor';
      loadMotorGrp.setAttribute('display', isMotor ? 'inline' : 'none');
      loadPhoneGrp.setAttribute('display', isMotor ? 'none' : 'inline');

      if (isMotor) {
        const rpm = sim.rpm;
        const sinceBreak = sim.t - sim.breakT;
        let twitchDeg = 0;
        if (rpm < 15 && sinceBreak >= 0 && sinceBreak < 0.32) {
          twitchDeg = Math.sin((sinceBreak * Math.PI) / 0.32) * 26 * Math.exp(-sinceBreak * 5);
        }
        const deg = ((sim.theta * 180) / Math.PI + twitchDeg) % 360;
        rotorGrp.setAttribute('transform', `translate(936,278) rotate(${deg.toFixed(1)})`);
        const blurOp = clamp((rpm - 180) / 1100, 0, 0.72);
        motorBlurRing.setAttribute('opacity', blurOp.toFixed(2));
        motorBlurRing.setAttribute('transform', `rotate(${(deg * 0.5).toFixed(1)} 936 278)`);

        if (rpm > 120 && (sim.on || isDirect)) {
          txtMotorStatus.textContent = `SPINNING · ${Math.round(rpm)} RPM`;
          txtMotorStatus.setAttribute('fill', '#86efac');
          motorStatusBox.setAttribute('stroke', '#22c55e');
        } else if (rpm > 15) {
          txtMotorStatus.textContent = `TWITCH / DRAIN · ${Math.round(rpm)} RPM`;
          txtMotorStatus.setAttribute('fill', '#fde68a');
          motorStatusBox.setAttribute('stroke', '#fbbf24');
        } else {
          txtMotorStatus.textContent = 'MOTOR STALLED';
          txtMotorStatus.setAttribute('fill', '#fecdd3');
          motorStatusBox.setAttribute('stroke', '#f43f5e');
        }
      } else {
        const st = sim.phoneStatus;
        if (st === 'charging') {
          phoneAura.setAttribute('opacity', '1');
          phoneBody.setAttribute('stroke', '#22c55e');
          phoneScreen.setAttribute('fill', '#05291a');
          phoneScreen.setAttribute('stroke', '#22c55e');
          batOutline.setAttribute('stroke', '#4ade80');
          batTip.setAttribute('fill', '#4ade80');
          const pct = Math.round(sim.phoneCharge * 100);
          batFill.setAttribute('width', Math.round(116 * sim.phoneCharge));
          batFill.setAttribute('fill', '#22c55e');
          txtBatPct.textContent = `⚡ ${pct}%`;

          phoneBannerBg.setAttribute('fill', 'rgba(34,197,94,0.26)');
          phoneBannerBg.setAttribute('stroke', '#22c55e');
          txtPhoneState.setAttribute('fill', '#86efac');
          txtPhoneState.textContent = 'CHARGING 5.0V';
          txtPhoneVolts.textContent = `${sim.Vc.toFixed(2)}V · ${Math.round(sim.Iload * 1000)}mA`;
          txtPhoneWatts.setAttribute('fill', '#4ade80');
          txtPhoneWatts.textContent = `${sim.Pload.toFixed(2)} W USB POWER`;
          txtPhoneHint.textContent = '≥ 2.5 W Delivered ✓';
        } else {
          phoneAura.setAttribute('opacity', '0');
          phoneBody.setAttribute('stroke', '#64748b');
          phoneScreen.setAttribute('fill', '#240a13');
          phoneScreen.setAttribute('stroke', '#f43f5e');
          batOutline.setAttribute('stroke', '#f43f5e');
          batTip.setAttribute('fill', '#f43f5e');
          batFill.setAttribute('width', '22');
          batFill.setAttribute('fill', '#f43f5e');
          txtBatPct.textContent = '18%';

          phoneBannerBg.setAttribute('fill', 'rgba(244,63,94,0.26)');
          phoneBannerBg.setAttribute('stroke', '#f43f5e');
          txtPhoneState.setAttribute('fill', '#fecdd3');
          txtPhoneState.textContent = st === 'ovp' ? 'OVERVOLTAGE >5.6V' : 'CHARGING REJECTED';
          txtPhoneVolts.textContent = `${sim.Vc.toFixed(2)} V · ${sim.Pload.toFixed(2)} W`;
          txtPhoneWatts.setAttribute('fill', '#fda4af');
          txtPhoneWatts.textContent = st === 'ovp' ? 'Set Target to 5.0 V' : 'Needs 5.0 V / 2.5 W';
          txtPhoneHint.textContent = 'Click + to add more chips';
        }
      }
    }

    return { update };
  }

  root.ThermoCircuit = { create };
})(typeof window !== 'undefined' ? window : globalThis);
