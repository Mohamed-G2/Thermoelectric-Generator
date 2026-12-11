================================================================================
                                  THERMOVOLT
   Solid-State Thermoelectric Generator (TEG) & Interactive Virtual Hardware Lab
================================================================================

Event:        AXIS Projects Exhibition
Institution:  Faculty of Artificial Intelligence, Horus University
Team Lead:    Mohamed Ahmed Esmaeil Gabr
Team Members: Abdolrahman AboBaraka, Kareem Sameh
Live Demo:    https://thermo-volt.vercel.app

--------------------------------------------------------------------------------
1. PROJECT OVERVIEW
--------------------------------------------------------------------------------
ThermoVolt is a low-cost, zero-moving-parts thermoelectric power generator built
around the Seebeck Effect, paired with a real-time browser-based Digital Twin
simulator.

While the physical prototype demonstrates real waste-heat-to-electricity
conversion using 2x TEC1-12706 modules, the interactive web simulator allows
rapid virtual prototyping of hardware upgrades (scaling up to 20 modules,
comparing TEC1-12706 vs. SP1848 TEGs, and evaluating smartphone USB charging
feasibility) without disassembling heatsinks or wasting thermal paste.

--------------------------------------------------------------------------------
2. PHYSICAL PROTOTYPE & KEY ENGINEERING FINDINGS
--------------------------------------------------------------------------------
Hardware Specifications:
  - TEG Array:      2x TEC1-12706 Peltier modules wired in Series
  - Cold Resistance: ~2.5 - 3.0 Ohms per module (~6.0 Ohms total internal R)
  - Thermal Stack:  Tea-light candles -> Metal Hot Plate -> TEGs -> Aluminum
                    Heatsinks with thermal paste (+ optional ice cooling)
  - Measured Output: ~2.0V - 3.0V open-circuit (~150 - 200 mW max power)

Dual-Path Power Architecture (Real Lab Discovery):
  - Path A (Direct Drive -> DC Fan Motor):
    Connecting the DC motor directly to the 2 series TEG modules allows it to
    spin continuously. In direct drive, there is no UVLO cutoff or diode drop,
    so the modules sustain current until the fan overcomes static friction.
  - Path B (MT3608 Boost Converter -> 5mm LED + 220 Ohm Resistor):
    Regulates output to 3.5V - 4.5V for steady low-current electronic loads.
    Attempting to drive the DC motor through the MT3608 causes high startup
    inrush current to pull V_in below the 2.0V UVLO threshold, triggering
    voltage collapse / boost latch-up (brief twitch, then stall).

Scientific Benchmark (NASA Voyager RTG):
  - Even NASA's deep-space MHW-RTG generators (Voyager 1 & 2, running ~50 years)
    achieve only ~6.5% - 7% Seebeck efficiency. The core value of TEGs is
    solid-state reliability and waste-heat harvesting with zero maintenance.

--------------------------------------------------------------------------------
3. INTERACTIVE WEB SIMULATOR (DIGITAL TWIN)
--------------------------------------------------------------------------------
How to Access:
  - Online (Vercel): Visit https://thermo-volt.vercel.app on any browser.
  - Offline (Local): Open `index.html` directly in Chrome or Edge (no server
    or internet connection required).
  - Exhibition Tip:  Press `F11` for full-screen mode (optimized for 1920x1080).

Key Features:
  - Free TEG Module Builder (1 to 20 Chips):
    Dynamically add/remove modules and toggle between `TEC1-12706` (prototype)
    and `SP1848 TEG` (high-output upgrade) with automatic balanced wiring.
  - Thermal Controls:
    Adjust Hot/Cold side temperatures and trigger `+ Add Ice` cooling boosts.
  - Power Path Toggle:
    Compare `Direct from TEG` vs. `MT3608 Boost` (2V - 12V target voltage) to
    observe realistic UVLO brownout and output capacitor discharge decay.
  - Selectable Loads:
    * DC Motor (demonstrates Direct continuous spin vs. MT3608 stall)
    * Smartphone USB (5V / 500mA = 2.5W): Shows `CHARGING REJECTED` on 2 chips
      and turns green `CHARGING` once scaled to sufficient modules/power.
  - Expandable "Show More" Drawer:
    Click `Show More` at the bottom to reveal the live 30-second voltage chart
    (V_in, V_out, 2.0V UVLO line), engineering telemetry, and output capacitor
    toggle (22 uF stock vs. 4700 uF burst).

--------------------------------------------------------------------------------
4. PROJECT FOLDER STRUCTURE
--------------------------------------------------------------------------------
TEG/
  |-- index.html        Main application entry point
  |-- README.txt        Project documentation (this file)
  |-- css/
  |     |-- style.css   Dark laboratory dashboard styling
  |-- js/
        |-- physics.js  Seebeck, internal resistance, UVLO & thermal physics
        |-- circuit.js  Dynamic SVG hardware & load animations
        |-- charts.js   30-second rolling telemetry chart
        |-- app.js      UI controls, state management & expandable drawer

================================================================================
