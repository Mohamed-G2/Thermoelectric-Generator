/* =====================================================================
   ThermoVolt — Virtual Hardware Lab Physics Engine
   ---------------------------------------------------------------------
   Models:
   - Module types:
       1. TEC1-12706 (Current Prototype): S = 0.021 V/°C, R = 3.0 Ω, max 130°C
       2. SP1848-27145 TEG (Upgrade):     S = 0.027 V/°C, R = 3.0 Ω (~1.65× P_max, max 150°C)
   - Scalable TEG array (1 to 16 modules):
       Series (Ns = n, Np = 1), Parallel (Ns = 1, Np = n), or
       Series-Parallel (e.g. 2S2P, 2S4P, 4S2P, 2S6P, 3S4P, 2S8P, 4S4P).
       V_oc  = Ns * S * ΔT
       R_int = (Ns / Np) * R_single
       P_max = V_oc² / (4 * R_int)
   - Dual Power Path:
       1. 'boost'  — MT3608 DC-DC boost (η = 85%, UVLO = 2.0 V, 22 µF / 4700 µF cap,
                     inductor + SS34 Schottky off-state pass-through, hiccup retry).
       2. 'direct' — Direct copper wire from TEG array to load (no boost, no UVLO,
                     no diode drop — demonstrates why 2× TEC1 spins the DC motor
                     continuously when wired Direct, yet stalls through MT3608!).
   - Loads:
       'led'   — 5 mm Red LED + 220 Ω resistor (~10 mA @ 4 V)
       'motor' — Brushed DC hobby motor with armature resistance, back-EMF,
                 rotor inertia, and breakaway stiction vs kinetic friction
       'phone' — Smartphone USB charging port (5.0 V / 500 mA = 2.5 W target;
                 PMIC rejects charging if V_out < 4.7 V / P < 2.2 W or V_out > 5.6 V)
       'none'  — Open circuit
   ===================================================================== */
(function (root) {
  'use strict';

  const MODULES = {
    tec1: {
      id: 'tec1',
      name: 'TEC1-12706',
      short: 'TEC1',
      S: 0.021,      // V/°C
      R: 3.0,        // Ω
      maxT: 130,     // °C solder limit warning
    },
    sp1848: {
      id: 'sp1848',
      name: 'SP1848 TEG',
      short: 'SP1848',
      S: 0.027,      // V/°C (~1.65× power output at same ΔT)
      R: 3.0,        // Ω
      maxT: 150,     // °C high-temp generator rating
    },
  };

  const K = {
    MODULES,
    MAX_MODULES: 20,
    UVLO: 2.0,         // V   MT3608 minimum input voltage
    UVLO_HYST: 0.05,   // V   restart hysteresis
    ETA: 0.85,         // MT3608 switching efficiency
    V_DIODE: 0.55,     // V   SS34 Schottky forward drop under load
    R_PATH: 0.65,      // Ω   22 µH SMD inductor DCR + diode resistance
    R_WIRE: 0.05,      // Ω   Direct mode hookup wire resistance
    SS_RATE: 5.0,      // V/s soft-start reference slew
    I_SS: 0.022,       // A   soft-start capacitor charge current limit
    LOOP_TAU: 0.008,   // s   regulation loop time-constant
    RETRY_S: 3.4,      // s   hiccup restart interval after overload trip
    STABLE_S: 1.4,     // s   clean regulation before brownout flag clears
    V_FB: 0.6,         // V   MT3608 feedback reference
    R_FB_LOW: 2200,    // Ω   lower feedback divider resistor
    ICE_T: 1.5,        // °C  heatsink temperature with ice pack
    ICE_DURATION: 32,  // s   ice pack melt duration
    CAPS: { '22u': 22e-6, '4700u': 8200e-6 },
    LED: { R: 220, VTH: 1.80, RD: 10, NS: 0.05, I_FULL: 0.015 },
    // Low-current DC exhibition motor + fan rotor:
    //   2× TEC1 Direct (ΔT=70°C): I_stall = 52.5 mA > I_break (48 mA) -> continuous spin!
    //   2× TEC1 + MT3608 (@ 5V+): ramps up, twitches rotor, pulls V_in < 2.0V UVLO,
    //   and V_out decays visibly over ~2–3s as capacitor + rotor coast down to stall.
    MOTOR: { RA: 85.0, K: 0.0065, J: 1.1e-6, TS: 0.000198, TK: 0.000185, B: 4.5e-8 },
    // Smartphone USB 5V / 500mA (2.5W) charging port: 10 Ω nominal load
    PHONE: { R: 10.0, V_MIN: 4.70, V_MAX: 5.65, P_MIN: 2.20, I_OVP: 0.005 },
    V_OUT_MIN: 2.0,
    V_OUT_MAX: 12.0,
  };

  /**
   * Returns valid Series-Parallel (Ns × Np) options for n modules.
   * Always puts the 2S×Np configuration first (ideal V_oc for 5V boost),
   * followed by 3S/4S options like 4S2P, 3S4P, 4S3P, 4S4P.
   */
  function spOptionsFor(n) {
    n = Math.max(1, Math.min(K.MAX_MODULES, Math.round(n)));
    if (n < 2) return [{ Ns: 1, Np: 1 }];
    const opts = [];
    // Prefer 2S, 4S, 3S practical strings
    const candidates = [2, 4, 3];
    for (let i = 0; i < candidates.length; i++) {
      const ns = candidates[i];
      if (n >= ns * 2 && n % ns === 0) {
        opts.push({ Ns: ns, Np: n / ns });
      }
    }
    if (!opts.length) {
      // Fallback for odd/small counts (e.g. 2 -> 2S1P, 3 -> 2S1P, 5 -> 2S2P, 7 -> 2S3P)
      opts.push({ Ns: 2, Np: Math.max(1, Math.floor(n / 2)) });
    }
    return opts;
  }

  /** Ns (modules per series string) × Np (parallel strings) */
  function arrayConfig(n, topo, spNsPref) {
    n = Math.max(1, Math.min(K.MAX_MODULES, Math.round(n)));
    if (topo === 'series') return { Ns: n, Np: 1 };
    if (topo === 'parallel') return { Ns: 1, Np: n };
    const opts = spOptionsFor(n);
    if (spNsPref) {
      const hit = opts.find((o) => o.Ns === spNsPref);
      if (hit) return hit;
    }
    return opts[0];
  }

  function getModSpec(modType) {
    return MODULES[modType] || MODULES.tec1;
  }

  /**
   * Automatic balanced 2-bank Series-Parallel wiring for ANY count n = 1..20:
   * - n = 1: single chip (1S1P, Voc = 1·S·ΔT, Rint = R)
   * - n >= 2: two series banks of k1 = floor(n/2) and k2 = ceil(n/2) parallel chips
   *   so ALL n chips are always active, Voc = 2·S·ΔT, and Rint = R·(1/k1 + 1/k2).
   *   (For all even n, k1 = k2 = n/2 => exact 2S1P, 2S2P, ..., 2S10P.)
   */
  function tegParams(n, topo, dT, modType, spNsPref) {
    n = Math.max(1, Math.min(K.MAX_MODULES, Math.round(n)));
    const spec = getModSpec(modType);
    const cleanDT = Math.max(0, dT);

    if (topo === 'auto' || topo === undefined) {
      if (n === 1) {
        const Voc = spec.S * cleanDT;
        const Rint = spec.R;
        return { Ns: 1, Np: 1, k1: 1, k2: 0, label: '1S1P', active: 1, Voc, Rint, Pmax: (Voc * Voc) / (4 * Rint), spec };
      }
      const k1 = Math.floor(n / 2);
      const k2 = Math.ceil(n / 2);
      const Voc = 2 * spec.S * cleanDT;
      const Rint = spec.R * (1 / k1 + 1 / k2);
      const label = k1 === k2 ? `2S${k1}P` : `2S (${k1}P+${k2}P)`;
      return { Ns: 2, Np: n / 2, k1, k2, label, active: n, Voc, Rint, Pmax: (Voc * Voc) / (4 * Rint), spec };
    }

    const { Ns, Np } = arrayConfig(n, topo, spNsPref);
    const Voc = Ns * spec.S * cleanDT;
    const Rint = (Ns / Np) * spec.R;
    const Pmax = Rint > 0 ? (Voc * Voc) / (4 * Rint) : 0;
    return { Ns, Np, k1: Np, k2: Np, label: `${Ns}S${Np}P`, active: Ns * Np, Voc, Rint, Pmax, spec };
  }

  /** LED + 220 Ω branch current (A) and small-signal conductance (S) */
  function ledIV(V) {
    const L = K.LED, Rt = L.R + L.RD;
    const x = (V - L.VTH) / L.NS;
    const sp = x > 30 ? x * L.NS : L.NS * Math.log1p(Math.exp(x));
    const sig = x > 30 ? 1 : 1 / (1 + Math.exp(-x));
    return { I: sp / Rt, G: sig / Rt };
  }

  /** Smartphone USB 5V/500mA PMIC load model */
  function phoneIV(V) {
    const P = K.PHONE;
    if (V <= 0) return { I: 0, G: 1 / P.R, ovp: false };
    if (V > P.V_MAX) {
      // PMIC over-voltage protection disconnects charging rail
      return { I: P.I_OVP, G: 1e-4, ovp: true };
    }
    const G = 1 / P.R;
    return { I: V * G, G, ovp: false };
  }

  function loadCurrentAt(load, V, w) {
    if (load === 'led') return ledIV(V).I;
    if (load === 'motor') {
      const M = K.MOTOR;
      return Math.max(0, (V - M.K * (w || 0)) / M.RA);
    }
    if (load === 'phone') return phoneIV(V).I;
    return 0;
  }

  function smoothstep(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

  class Sim {
    constructor(inputs) {
      this.inp = Object.assign({
        n: 2,
        topo: 'auto',
        spNs: 0,
        modType: 'tec1',  // 'tec1' | 'sp1848'
        ThSet: 95,
        TcBase: 25,
        soak: false,
        path: 'direct',   // 'direct' | 'boost'
        target: 5.0,
        cap: '4700u',
        load: 'motor',    // 'motor' | 'phone'
      }, inputs || {});
      this.reset(true);
    }

    reset(snapTemps) {
      this.t = 0;
      if (snapTemps) { this.Th = this.inp.ThSet; this.Tc = this.inp.TcBase; }
      this.hotTau = 1.6;
      this.soakS = 0; this.ice = 0;
      this.Vc = 0; this.on = false; this.vref = 0;
      this.retry = 0; this.overload = false; this.stableT = 0; this.tripT = -99; this.trips = 0;
      this.Vin = 0; this.Ipass = 0; this.Iconv = 0; this.IinConv = 0;
      this.Pin = 0; this.Pout = 0; this.Iload = 0; this.Pload = 0;
      this.w = 0; this.theta = 0; this.stuck = true; this.breakT = -99;
      this.phoneCharge = 0.58; // virtual battery SoC for charging animation
      this.lastTripCause = null;
      this._derive();
      if (this.inp.path === 'boost') {
        this.Vc = Math.max(0, this.teg.Voc - K.V_DIODE);
        this.Vin = this.teg.Voc;
      }
    }

    addIce() { this.ice = 1; this.soakS *= 0.15; }
    iceEffect() { return smoothstep(this.ice / 0.45); }

    setCap(key) {
      if (key === this.inp.cap) return;
      const Cold = K.CAPS[this.inp.cap], Cnew = K.CAPS[key];
      if (Cnew > Cold) this.Vc = (this.Vc * Cold) / Cnew;
      this.inp.cap = key;
    }

    step(dt) {
      const p = this.inp, k = K;
      this.t += dt;

      /* ---------------- 1. Thermal ---------------- */
      this.Th += (p.ThSet - this.Th) * (1 - Math.exp(-dt / this.hotTau));
      if (this.ice > 0) this.ice = Math.max(0, this.ice - dt / k.ICE_DURATION);
      const iceEff = this.iceEffect();
      const base = p.TcBase > k.ICE_T ? p.TcBase + (k.ICE_T - p.TcBase) * iceEff : p.TcBase;
      if (p.soak) this.soakS += (0.7 - this.soakS) * (1 - Math.exp(-dt / 40));
      else this.soakS += (0 - this.soakS) * (1 - Math.exp(-dt / 6));
      const TcT = base + this.soakS * Math.max(0, this.Th - base);
      const coldTau = (iceEff > 0.01 && this.Tc > TcT) ? 1.5 : 2.4;
      this.Tc += (TcT - this.Tc) * (1 - Math.exp(-dt / coldTau));
      this.Tc = Math.max(0, Math.min(155, this.Tc));
      const dT = Math.max(0, this.Th - this.Tc);

      /* ---------------- 2. TEG Array Source ---------------- */
      const teg = tegParams(p.n, p.topo, dT, p.modType, p.spNs);
      const Voc = teg.Voc, Rint = teg.Rint;
      const Vc = this.Vc;

      // Linearize active load around Vc: I_load(V) ≈ G_load·V + I0_load
      let Gload = 0, I0load = 0;
      if (p.load === 'led') {
        const l = ledIV(Vc);
        Gload = l.G; I0load = l.I - l.G * Vc;
      } else if (p.load === 'motor') {
        Gload = 1 / k.MOTOR.RA; I0load = (-k.MOTOR.K * this.w) / k.MOTOR.RA;
      } else if (p.load === 'phone') {
        const ph = phoneIV(Vc);
        Gload = ph.G; I0load = ph.I - ph.G * Vc;
      }

      /* ---------------- 3A. DIRECT FROM TEG PATH ---------------- */
      if (p.path === 'direct') {
        this.on = false;
        this.overload = false;
        this.retry = 0;
        const Rtot = Rint + k.R_WIRE;
        const Cdir = 4e-6; // small parasitic bus capacitance for smooth numerics
        const a = Cdir / dt;
        let VcN = (a * Vc - I0load + Voc / Rtot) / (a + Gload + 1 / Rtot);
        if (VcN < 0) VcN = 0;

        this._motorStep(dt, p.load === 'motor' ? VcN : null, p.load === 'motor' ? Math.max(Vc, VcN) : null);

        let Iload = 0;
        if (p.load === 'led') Iload = ledIV(VcN).I;
        else if (p.load === 'motor') Iload = Math.max(0, (VcN - k.MOTOR.K * this.w) / k.MOTOR.RA);
        else if (p.load === 'phone') Iload = phoneIV(VcN).I;

        const Vin = Math.max(0, Voc - Rint * Iload);
        this.Vc = VcN;
        this.Vin = Vin;
        this.Ipass = Iload;
        this.Iconv = 0;
        this.IinConv = 0;
        this.Pin = Vin * Iload;
        this.Pout = VcN * Iload;
        this.Iload = Iload;
        this.Pload = VcN * Iload;
        this.dT = dT;
        this.teg = teg;
        this._stepPhoneBattery(dt);
        return;
      }

      /* ---------------- 3B. THROUGH MT3608 BOOST PATH ---------------- */
      const C = k.CAPS[p.cap];
      const Gfb = k.V_FB / (k.R_FB_LOW * Math.max(p.target, k.V_FB));
      const G = Gfb + Gload;
      const I0 = I0load;

      let Iconv = 0, PinReq = 0, VinSolved = 0;
      if (this.on) {
        if (p.target < this.vref) this.vref = p.target;
        else this.vref = Math.min(p.target, this.vref + Math.min(k.SS_RATE, k.I_SS / C) * dt, Math.max(Vc, 0) + 0.3);
        const Vdes = this.vref + (Vc - this.vref) * Math.exp(-dt / k.LOOP_TAU);
        const Vmid = 0.5 * (Vc + Vdes);
        Iconv = (G * Vmid + I0) + (C * (Vdes - Vc)) / dt;
        if (Iconv < 0) Iconv = 0;
        PinReq = (Iconv * Math.max(Vmid, 0)) / k.ETA;
        const VocE = Voc - Rint * this.Ipass;
        const disc = VocE * VocE - 4 * Rint * PinReq;
        let trip = false;
        if (disc < 0) trip = true;
        else {
          VinSolved = 0.5 * (VocE + Math.sqrt(disc));
          if (VinSolved < k.UVLO) trip = true;
        }
        if (trip) {
          this.on = false; Iconv = 0; PinReq = 0; this.stableT = 0;
          if (Voc >= k.UVLO + k.UVLO_HYST) {
            this.overload = true; this.tripT = this.t; this.trips++;
            this.retry = k.RETRY_S; this.lastTripCause = 'overload';
          } else {
            this.retry = 0.25; this.lastTripCause = 'source';
          }
        }
      }

      /* -------- Output node: implicit Euler + diode pass-through -------- */
      const IinConv = this.on ? PinReq / Math.max(VinSolved, 0.1) : 0;
      const Vs = Voc - Rint * IinConv - k.V_DIODE;
      const Rs = Rint + k.R_PATH;
      const a = C / dt;
      let VcN = (a * Vc + Iconv - I0 + Vs / Rs) / (a + G + 1 / Rs);
      let Ipass = 0;
      if (Vs > 0 && VcN < Vs) Ipass = (Vs - VcN) / Rs;
      else VcN = (a * Vc + Iconv - I0) / (a + G);
      if (VcN < 0) VcN = 0;

      let Vin = Voc - Rint * (IinConv + Ipass);
      if (Vin < 0) Vin = 0;

      /* ---------------- UVLO restart / hiccup ---------------- */
      if (!this.on) {
        this.retry -= dt;
        if (this.retry <= 0 && Vin >= k.UVLO + k.UVLO_HYST) {
          this.on = true; this.vref = VcN; this.stableT = 0;
        }
      } else {
        this.stableT += dt;
        if (this.stableT > k.STABLE_S) this.overload = false;
      }

      /* ---------------- Active Load Currents ---------------- */
      let Iuser = 0;
      this._motorStep(dt, p.load === 'motor' ? VcN : null, p.load === 'motor' ? Math.max(Vc, VcN) : null);
      if (p.load === 'led') Iuser = ledIV(VcN).I;
      else if (p.load === 'motor') Iuser = Math.max(0, (VcN - k.MOTOR.K * this.w) / k.MOTOR.RA);
      else if (p.load === 'phone') Iuser = phoneIV(VcN).I;

      const Iload = Gfb * VcN + Iuser;
      this.Vc = VcN;
      this.Vin = Vin;
      this.Ipass = Ipass;
      this.Iconv = Iconv;
      this.IinConv = IinConv;
      this.Pin = PinReq;
      this.Pout = VcN * Iuser;
      this.Iload = Iuser;
      this.Pload = VcN * Iuser;
      this.dT = dT;
      this.teg = teg;
      this._stepPhoneBattery(dt);
    }

    _stepPhoneBattery(dt) {
      if (this.phoneStatus === 'charging') {
        this.phoneCharge += dt * 0.018;
        if (this.phoneCharge > 0.99) this.phoneCharge = 0.58;
      }
    }

    _motorStep(dt, V, Vpeak) {
      const M = K.MOTOR;
      const Im = V === null ? 0 : (V - M.K * this.w) / M.RA;
      const T = M.K * Im;
      if (this.stuck) {
        const Tpk = Vpeak === null ? 0 : M.K * (Vpeak / M.RA);
        if (Math.abs(T) > M.TS || Tpk > M.TS) { this.stuck = false; this.breakT = this.t; }
        else { this.w = 0; return; }
      }
      const dir = this.w !== 0 ? Math.sign(this.w) : Math.sign(T);
      const acc = (T - M.TK * dir - M.B * this.w) / M.J;
      const wN = this.w + acc * dt;
      if (this.w !== 0 && Math.sign(wN) !== Math.sign(this.w)) {
        this.w = 0;
        if (Math.abs(T) <= M.TS) this.stuck = true;
      } else this.w = wN;
      this.theta += this.w * dt;
    }

    _derive() {
      const dT = this.dT !== undefined ? this.dT : Math.max(0, this.Th - this.Tc);
      this.dT = dT;
      this.teg = tegParams(this.inp.n, this.inp.topo, dT, this.inp.modType, this.inp.spNs);
    }

    /** 'direct' | 'standby' | 'boosting' | 'brownout' */
    get mode() {
      if (this.inp.path === 'direct') return 'direct';
      if (this.on) return this.overload ? 'brownout' : 'boosting';
      if (this.overload) {
        const canRetry = this.Vin >= K.UVLO + K.UVLO_HYST;
        const capAboveFloor = this.Vc - Math.max(0, this.Vin - K.V_DIODE) > 0.25;
        if (canRetry || capAboveFloor) return 'brownout';
        this.overload = false;
      }
      return 'standby';
    }

    get thermalWarn() {
      const spec = getModSpec(this.inp.modType);
      return this.Th > spec.maxT;
    }

    get ledLevel() {
      if (this.inp.load !== 'led') return 0;
      return Math.max(0, Math.min(1, ledIV(this.Vc).I / K.LED.I_FULL));
    }

    get rpm() { return (this.w * 60) / (2 * Math.PI); }

    /** 'idle' | 'charging' | 'ovp' | 'rejected' */
    get phoneStatus() {
      if (this.inp.load !== 'phone') return 'idle';
      const P = K.PHONE;
      if (this.Vc > P.V_MAX) return 'ovp';
      if (this.Vc >= P.V_MIN && this.Pload >= P.P_MIN) return 'charging';
      return 'rejected';
    }
  }

  const api = { K, MODULES, Sim, spOptionsFor, arrayConfig, getModSpec, tegParams, ledIV, phoneIV, loadCurrentAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThermoPhysics = api;
})(typeof window !== 'undefined' ? window : globalThis);
