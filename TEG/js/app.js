/* =====================================================================
   ThermoVolt — Clean Minimal Dashboard Controller + Expandable Drawer
   ---------------------------------------------------------------------
   Wires the 4 core control groups (1–20 Free Chip Builder, Temperature,
   Power Path, 2-Load Toggle) to the 4 Top KPI Cards, Expanded Hardware
   Schematic SVG, 1-Line Verdict Bar, and the collapsible "Show More"
   Telemetry & Engineering Details drawer.
   ===================================================================== */
(function (root) {
  'use strict';

  const { K, Sim, getModSpec } = root.ThermoPhysics;

  const $ = (id) => document.getElementById(id);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // ---------------- Uniform 1600×900 Auto-Scale (Desktop > 900px Only) ----------------
  const viewport = $('viewport');
  const stage = $('stage');
  const isMobileViewport = () => window.innerWidth <= 900;
  let drawerOpen = false;
  let chart = null;

  function fitStage() {
    if (isMobileViewport()) {
      stage.style.transform = 'none';
      document.documentElement.style.setProperty('--stage-scale', '1');
      if (drawerOpen && chart) chart.render(sim);
      return;
    }
    const vw = viewport.clientWidth || window.innerWidth;
    const vh = viewport.clientHeight || window.innerHeight;
    const s = Math.min(vw / 1600, vh / 900);
    stage.style.transform = `scale(${s.toFixed(5)})`;
    document.documentElement.style.setProperty('--stage-scale', s.toFixed(5));
    if (drawerOpen && chart) chart.render(sim);
  }
  window.addEventListener('resize', fitStage);
  fitStage();

  // ---------------- Simulation, Schematic & Background Chart ----------------
  const sim = new Sim({
    n: 2,
    topo: 'auto',
    modType: 'tec1',
    ThSet: 95,
    TcBase: 25,
    path: 'direct',
    target: 5.0,
    cap: '4700u',
    load: 'motor',
  });

  const circuit = root.ThermoCircuit.create($('circuit'));
  chart = root.ThermoCharts.createChart($('telemetryChart'));

  // ---------------- DOM References ----------------
  const elThermalBadge = $('thermalBadge');
  const btnReset = $('btnReset');

  // 1. TEG Modules
  const btnMinus = $('btnMinus');
  const btnPlus = $('btnPlus');
  const elNVal = $('nVal');
  const elNLabel = $('nLabel');
  const rngN = $('rngN');
  const segMod = $('segMod');

  // 2. Temperature
  const elThVal = $('thVal');
  const rngTh = $('rngTh');
  const elTcVal = $('tcVal');
  const rngTc = $('rngTc');
  const btnIce = $('btnIce');
  const elIceFill = $('iceFill');

  // 3. Power Path
  const segPath = $('segPath');
  const elBoostTargetWrap = $('boostTargetWrap');
  const elVtVal = $('vtVal');
  const rngVt = $('rngVt');

  // 4. Load
  const segLoad = $('segLoad');

  // Top KPIs & Verdict
  const elKpiCardVin = $('kpiCardVin');
  const elKpiCardVout = $('kpiCardVout');
  const elKpiCardStatus = $('kpiCardStatus');
  const elKpiDT = $('kpiDT');
  const elKpiVin = $('kpiVin');
  const elKpiVout = $('kpiVout');
  const elKpiPout = $('kpiPout');
  const elKpiStatus = $('kpiStatus');
  const elVerdictBar = $('verdictBar');
  const elVerdictText = $('verdictText');

  // Expandable "Show More" Drawer
  const btnToggleMore = $('btnToggleMore');
  const elMoreDrawer = $('moreDrawer');
  const btnPauseChart = $('btnPauseChart');
  const elChartFrozenTag = $('chartFrozenTag');
  const elLgVinVal = $('lgVinVal');
  const elLgVoutVal = $('lgVoutVal');
  const elLgUvloItem = $('lgUvloItem');

  const elDetTopo = $('detTopo');
  const elDetWiring = $('detWiring');
  const elDetVoc = $('detVoc');
  const elDetRint = $('detRint');
  const elDetIin = $('detIin');
  const elDetIload = $('detIload');
  const elDetPmax = $('detPmax');
  const elDetEta = $('detEta');
  const segCap = $('segCap');

  let collapseTimer = null;

  // ---------------- "Show More" Expand / Collapse Behavior ----------------
  function setDrawerOpen(open, instant) {
    if (collapseTimer) {
      clearTimeout(collapseTimer);
      collapseTimer = null;
    }
    drawerOpen = open;

    if (open) {
      if (!isMobileViewport()) {
        document.documentElement.classList.add('drawer-open');
      }
      elMoreDrawer.classList.add('open');
      elMoreDrawer.setAttribute('aria-hidden', 'false');
      btnToggleMore.classList.add('open');
      btnToggleMore.setAttribute('aria-expanded', 'true');
      btnToggleMore.textContent = 'Show Less ▲';
      fitStage();
      updateDrawerReadouts();
      chart.render(sim);

      const scrollBlock = isMobileViewport() ? 'start' : 'end';
      if (instant) {
        elMoreDrawer.scrollIntoView({ behavior: 'auto', block: scrollBlock });
      } else {
        requestAnimationFrame(() => {
          elMoreDrawer.scrollIntoView({ behavior: 'smooth', block: scrollBlock });
        });
      }
    } else {
      btnToggleMore.classList.remove('open');
      btnToggleMore.setAttribute('aria-expanded', 'false');
      btnToggleMore.textContent = 'Show More • Charts & Telemetry ▼';

      const finishCollapse = () => {
        elMoreDrawer.classList.remove('open');
        elMoreDrawer.setAttribute('aria-hidden', 'true');
        if (!isMobileViewport()) {
          document.documentElement.classList.remove('drawer-open');
          window.scrollTo(0, 0);
        }
        fitStage();
      };

      if (isMobileViewport()) {
        finishCollapse();
      } else if (instant || window.scrollY <= 4) {
        finishCollapse();
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        collapseTimer = setTimeout(finishCollapse, 340);
      }
    }
  }

  btnToggleMore.addEventListener('click', () => setDrawerOpen(!drawerOpen, false));

  function syncPauseChartUI() {
    const frozen = chart.isPaused();
    btnPauseChart.classList.toggle('paused', frozen);
    btnPauseChart.textContent = frozen ? '▶ Resume Chart' : '❚❚ Pause Chart';
    elChartFrozenTag.classList.toggle('hidden', !frozen);
  }

  btnPauseChart.addEventListener('click', () => {
    chart.setPaused(!chart.isPaused());
    syncPauseChartUI();
    if (drawerOpen) chart.render(sim);
  });

  segCap.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      sim.setCap(btn.dataset.v);
      syncControls();
    });
  });

  // ---------------- Core Control Event Listeners ----------------
  function setModuleCount(n) {
    sim.inp.n = clamp(Math.round(n), 1, K.MAX_MODULES);
    if (sim.inp.path === 'boost') sim.retry = Math.min(sim.retry, 0.08);
    syncControls();
  }

  btnMinus.addEventListener('click', () => setModuleCount(sim.inp.n - 1));
  btnPlus.addEventListener('click', () => setModuleCount(sim.inp.n + 1));
  rngN.addEventListener('input', () => setModuleCount(Number(rngN.value)));

  segMod.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      sim.inp.modType = btn.dataset.v;
      if (sim.inp.path === 'boost') sim.retry = Math.min(sim.retry, 0.08);
      syncControls();
    });
  });

  rngTh.addEventListener('input', () => {
    sim.inp.ThSet = Number(rngTh.value);
    syncControls();
  });

  rngTc.addEventListener('input', () => {
    sim.inp.TcBase = Number(rngTc.value);
    syncControls();
  });

  btnIce.addEventListener('click', () => {
    sim.addIce();
    syncControls();
  });

  segPath.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      sim.inp.path = btn.dataset.v;
      if (sim.inp.path === 'boost') {
        sim.retry = 0;
        sim.overload = false;
      }
      syncControls();
    });
  });

  rngVt.addEventListener('input', () => {
    sim.inp.target = Number(rngVt.value);
    syncControls();
  });

  segLoad.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextLoad = btn.dataset.v;
      sim.inp.load = nextLoad;
      if (nextLoad === 'phone' && sim.inp.path === 'direct') {
        sim.inp.path = 'boost';
        sim.inp.target = 5.0;
      } else if (nextLoad === 'phone') {
        sim.inp.target = 5.0;
      }
      sim.retry = 0;
      syncControls();
    });
  });

  function resetAll() {
    Object.assign(sim.inp, {
      n: 2,
      topo: 'auto',
      modType: 'tec1',
      ThSet: 95,
      TcBase: 25,
      path: 'direct',
      target: 5.0,
      cap: '4700u',
      load: 'motor',
    });
    sim.reset(true);
    chart.clear();
    syncPauseChartUI();
    // Pre-warm ~6 s of live steady history so the 30s chart is populated immediately
    for (let i = 0; i < 12000; i++) {
      sim.step(0.0005);
      if (i % 64 === 0) chart.push(sim);
    }
    chart.push(sim);
    syncControls();
    if (drawerOpen) chart.render(sim);
  }
  btnReset.addEventListener('click', resetAll);

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.key === 'r' || e.key === 'R') resetAll();
    else if (e.key === '+' || e.key === '=') setModuleCount(sim.inp.n + 1);
    else if (e.key === '-' || e.key === '_') setModuleCount(sim.inp.n - 1);
  });

  // ---------------- Control UI Sync ----------------
  function setSliderTrack(rng, color) {
    const min = Number(rng.min), max = Number(rng.max), val = Number(rng.value);
    const pct = ((val - min) / (max - min)) * 100;
    rng.style.setProperty('--trk', `linear-gradient(90deg, ${color} ${pct.toFixed(1)}%, #1E293B ${pct.toFixed(1)}%)`);
  }

  function syncControls() {
    const p = sim.inp;
    const spec = getModSpec(p.modType);

    elNVal.textContent = String(p.n);
    elNLabel.textContent = p.n === 1 ? 'Chip' : 'Chips';
    btnMinus.disabled = p.n <= 1;
    btnPlus.disabled = p.n >= K.MAX_MODULES;
    rngN.value = String(p.n);
    setSliderTrack(rngN, '#22D3EE');

    segMod.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('on', b.dataset.v === p.modType);
    });

    rngTh.value = String(p.ThSet);
    setSliderTrack(rngTh, p.ThSet > spec.maxT ? '#F43F5E' : '#F97316');

    rngTc.value = String(p.TcBase);
    setSliderTrack(rngTc, '#38BDF8');

    const isBoost = p.path === 'boost';
    segPath.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('on', b.dataset.v === p.path);
    });
    elBoostTargetWrap.classList.toggle('hidden', !isBoost);
    elLgUvloItem.classList.toggle('dim', !isBoost);

    rngVt.value = p.target.toFixed(1);
    elVtVal.textContent = p.target.toFixed(1);
    setSliderTrack(rngVt, p.target >= 8.5 ? '#FBBF24' : '#22D3EE');

    segLoad.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('on', b.dataset.v === p.load);
    });

    segCap.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('on', b.dataset.v === p.cap);
    });
  }

  // ---------------- Top KPIs, Verdict & Drawer Details Updater ----------------
  function fmtPower(w) {
    return w >= 1 ? `${w.toFixed(2)} W` : `${Math.round(w * 1000)} mW`;
  }

  function fmtCurrent(a) {
    return a >= 1 ? `${a.toFixed(2)} A` : `${(a * 1000).toFixed(1)} mA`;
  }

  function updateDrawerReadouts() {
    const p = sim.inp;
    const teg = sim.teg;
    const isDirect = p.path === 'direct';
    const Iin = sim.IinConv + sim.Ipass;

    elLgVinVal.textContent = `${sim.Vin.toFixed(2)} V`;
    elLgVoutVal.textContent = `${sim.Vc.toFixed(2)} V`;

    if (p.n === 1) {
      elDetTopo.textContent = '1S1P';
      elDetWiring.textContent = '1S1P (Single Module)';
    } else if (teg.k1 === teg.k2) {
      const code = `2S${teg.k1}P`;
      elDetTopo.textContent = code;
      elDetWiring.textContent = `${code} (2 Series × ${teg.k1} Parallel)`;
    } else {
      elDetTopo.textContent = `2S·${teg.k1}/${teg.k2}P`;
      elDetWiring.textContent = `2S (${teg.k1}P + ${teg.k2}P Balanced)`;
    }

    elDetVoc.textContent = `${teg.Voc.toFixed(2)} V`;
    elDetRint.textContent = `${teg.Rint.toFixed(2)} Ω`;
    elDetIin.textContent = fmtCurrent(Iin);
    elDetIload.textContent = fmtCurrent(sim.Iload);
    elDetPmax.textContent = fmtPower(teg.Pmax);

    let etaStr = '0%';
    if (isDirect) {
      const pct = Iin > 1e-4 ? Math.round(clamp((sim.Pload / Math.max(sim.Pin, 1e-6)) * 100, 0, 100)) : 100;
      etaStr = `${pct}% (Direct)`;
    } else if (sim.on) {
      etaStr = `${Math.round(K.ETA * 100)}% (MT3608)`;
    } else if (sim.mode === 'brownout') {
      etaStr = '0% (UVLO Off)';
    } else {
      etaStr = '0% (Standby)';
    }
    elDetEta.textContent = etaStr;
  }

  function updateStageReadouts() {
    const p = sim.inp;
    const teg = sim.teg;
    const mode = sim.mode;
    const isDirect = p.path === 'direct';

    elThermalBadge.classList.toggle('hidden', !sim.thermalWarn);
    if (sim.thermalWarn) {
      elThermalBadge.textContent = `⚠ OVERHEAT (>${teg.spec.maxT}°C)`;
    }

    elThVal.textContent = String(Math.round(sim.Th));
    elTcVal.textContent = String(Math.round(sim.Tc));
    btnIce.classList.toggle('active', sim.ice > 0.01);
    elIceFill.style.width = `${Math.round(sim.ice * 100)}%`;

    // KPI 1: ΔT
    elKpiDT.textContent = `${Math.round(sim.dT)} °C`;

    // KPI 2: Input V_in
    const uvloAlert = !isDirect && (sim.Vin < K.UVLO || mode === 'brownout');
    elKpiVin.textContent = `${sim.Vin.toFixed(2)} V`;
    elKpiCardVin.classList.toggle('uvlo-alert', uvloAlert);

    // KPI 3: Output V_out & Power
    const capDraining = !isDirect && !sim.on && (sim.Vc - Math.max(0, sim.Vin - K.V_DIODE) > 0.15);
    elKpiVout.textContent = `${sim.Vc.toFixed(2)} V`;
    elKpiPout.textContent = `· ${fmtPower(sim.Pload)}`;
    elKpiCardVout.classList.toggle('decay-alert', capDraining);

    // KPI 4: Status + 1-Line Verdict
    let statusClass = 'kpi-card kpi-status';
    let statusTxt = '';
    let vdClass = 'verdict-bar';
    let vdHtml = '';

    if (p.load === 'motor') {
      const rpm = Math.round(sim.rpm);
      if (rpm > 120 && (sim.on || isDirect)) {
        statusClass += ' st-good';
        statusTxt = 'MOTOR SPINNING';
        vdHtml = isDirect
          ? `<b>${p.n}× ${teg.spec.short} Direct:</b> Delivers <b>${sim.Vc.toFixed(2)} V</b> straight to the motor with zero boost losses — spinning smoothly at <b>${rpm} RPM</b>.`
          : `<b>${p.n}× ${teg.spec.short} Boosted:</b> Array capacity (<b>${fmtPower(teg.Pmax)}</b>) sustains <b>${sim.Vc.toFixed(2)} V</b> cleanly — motor running at <b>${rpm} RPM</b>.`;
      } else if (capDraining || rpm > 15) {
        statusClass += ' st-warn';
        statusTxt = 'CAP DRAINING';
        vdClass += ' vd-warn';
        vdHtml = `<b>UVLO Dropout (&lt; 2.0 V):</b> Target <b>${p.target.toFixed(1)} V</b> exceeds <b>${p.n}× ${teg.spec.short}</b> capacity (${fmtPower(teg.Pmax)}) — converter shut off while capacitor drains.`;
      } else {
        statusClass += ' st-bad';
        statusTxt = 'MOTOR STALLED';
        vdClass += ' vd-bad';
        vdHtml = !isDirect && p.n === 2
          ? `<b>2× ${teg.spec.short} + MT3608 Stalls:</b> Boost current draw pulls V<sub>in</sub> below <b>2.0 V UVLO</b> — switch to <b>Direct from TEG</b> or add more chips!`
          : `<b>Motor Stalled:</b> <b>${p.n}× ${teg.spec.short}</b> at ΔT = ${Math.round(sim.dT)}°C (${fmtPower(teg.Pmax)} max) cannot overcome motor startup friction.`;
      }
    } else {
      const st = sim.phoneStatus;
      if (st === 'charging') {
        statusClass += ' st-good';
        statusTxt = 'CHARGING 5.0V';
        vdHtml = `<b>Smartphone Charging:</b> <b>${p.n}× ${teg.spec.name}</b> supplies <b>${sim.Pload.toFixed(2)} W</b> at <b>${sim.Vc.toFixed(2)} V / ${Math.round(sim.Iload * 1000)} mA</b> (array capacity ${teg.Pmax.toFixed(2)} W ≥ 2.5 W).`;
      } else if (st === 'ovp') {
        statusClass += ' st-bad';
        statusTxt = 'CHARGING REJECTED';
        vdClass += ' vd-bad';
        vdHtml = `<b>Over-Voltage Protection:</b> Output <b>${sim.Vc.toFixed(2)} V</b> exceeds 5.6 V USB limit — lower <b>Target V<sub>out</sub></b> to <b>5.0 V</b>.`;
      } else {
        statusClass += ' st-bad';
        statusTxt = 'CHARGING REJECTED';
        vdClass += ' vd-bad';
        vdHtml = `<b>Charging Rejected:</b> <b>${p.n}× ${teg.spec.short}</b> delivers only <b>${sim.Pload.toFixed(2)} W @ ${sim.Vc.toFixed(2)} V</b> (needs ≥ <b>2.50 W at 5.0 V</b>) — click <b>+</b> to add chips or upgrade to <b>SP1848</b>.`;
      }
    }

    elKpiCardStatus.className = statusClass;
    elKpiStatus.textContent = statusTxt;
    elVerdictBar.className = vdClass;
    elVerdictText.innerHTML = vdHtml;

    if (drawerOpen) {
      updateDrawerReadouts();
    }
  }

  // ---------------- Animation Loop & Deterministic Stepper ----------------
  const SUB_DT = 0.0005;
  let lastTs = 0;
  let accum = 0;
  let paused = false;

  function advance(sec) {
    const chunk = 1 / 60;
    let rem = sec;
    while (rem > 1e-6) {
      const dt = Math.min(chunk, rem);
      let sub = dt;
      while (sub >= SUB_DT) {
        sim.step(SUB_DT);
        sub -= SUB_DT;
      }
      if (sub > 1e-7) sim.step(sub);
      chart.push(sim); // always record 30s history even while collapsed!
      circuit.update(sim, dt);
      rem -= dt;
    }
    updateStageReadouts();
    if (drawerOpen) chart.render(sim);
  }

  function frame(ts) {
    if (!lastTs) lastTs = ts;
    const rawDt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;

    if (!paused && rawDt > 0) {
      accum += rawDt;
      while (accum >= SUB_DT) {
        sim.step(SUB_DT);
        accum -= SUB_DT;
      }
      // Keep recording 30-second voltage history continuously in background
      chart.push(sim);
    }

    circuit.update(sim, paused ? 0 : rawDt);
    updateStageReadouts();
    if (drawerOpen) chart.render(sim);
    requestAnimationFrame(frame);
  }

  resetAll();
  requestAnimationFrame(frame);

  root.ThermoApp = {
    sim,
    chart,
    resetAll,
    advance,
    setDrawerOpen,
    setPaused: (p) => { paused = p; },
  };
})(window);
