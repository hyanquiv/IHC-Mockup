/**
 * TheoComp Workspace — Interactive Automata & String Simulation Engine
 * Principio IHC: Inspección de Estados Intermedios (CHI '24) y Manipulación Directa (Shneiderman)
 */

const AutomataSimulator = {
  canvas: null,
  ctx: null,

  init(canvasElement) {
    this.canvas = canvasElement;
    if (this.canvas) {
      this.ctx = this.canvas.getContext('2d');
    }
  },

  renderAutomaton(automaton, activeStateName = null) {
    if (!this.canvas || !this.ctx) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (!automaton || !automaton.states || automaton.states.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = '12px JetBrains Mono';
      ctx.textAlign = 'center';
      ctx.fillText('Este nodo contiene una demostración o deducción formal.', w / 2, h / 2);
      return;
    }

    const states = automaton.states;
    const statePositions = {};

    // Auto-layout states in an aesthetic circle or square
    const radius = Math.min(w, h) * 0.35;
    const centerX = w / 2;
    const centerY = h / 2;

    states.forEach((st, idx) => {
      let x, y;
      if (states.length === 4) {
        // Square layout for 4 states (canonical for parities q00, q01, q10, q11)
        const offset = radius * 0.85;
        if (idx === 0) { x = centerX - offset; y = centerY - offset; }
        else if (idx === 1) { x = centerX + offset; y = centerY - offset; }
        else if (idx === 2) { x = centerX - offset; y = centerY + offset; }
        else { x = centerX + offset; y = centerY + offset; }
      } else if (states.length === 3) {
        // Triangle layout
        const angle = (idx * (2 * Math.PI / 3)) - Math.PI / 2;
        x = centerX + radius * Math.cos(angle);
        y = centerY + radius * Math.sin(angle);
      } else {
        const angle = (idx * (2 * Math.PI / states.length)) - Math.PI / 2;
        x = centerX + radius * Math.cos(angle);
        y = centerY + radius * Math.sin(angle);
      }
      statePositions[st] = { x, y };
    });

    // 1. Draw Transitions (curved arrows)
    ctx.lineWidth = 1.5;
    ctx.font = '11px JetBrains Mono';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const [fromState, transMap] of Object.entries(automaton.transitions || {})) {
      const fromPos = statePositions[fromState];
      if (!fromPos) continue;

      for (const [symbol, target] of Object.entries(transMap)) {
        // Target can be a single state string or array (for NFA)
        const targets = Array.isArray(target) ? target : [target];
        targets.forEach(toState => {
          const toPos = statePositions[toState];
          if (!toPos) return;

          if (fromState === toState) {
            // Self-loop
            this.drawSelfLoop(ctx, fromPos.x, fromPos.y, symbol);
          } else {
            this.drawCurvedArrow(ctx, fromPos.x, fromPos.y, toPos.x, toPos.y, symbol);
          }
        });
      }
    }

    // 2. Draw Start Arrow
    const startPos = statePositions[automaton.startState];
    if (startPos) {
      ctx.strokeStyle = '#6366f1';
      ctx.fillStyle = '#6366f1';
      ctx.beginPath();
      ctx.moveTo(startPos.x - 45, startPos.y);
      ctx.lineTo(startPos.x - 22, startPos.y);
      ctx.stroke();
      // Arrowhead
      ctx.beginPath();
      ctx.moveTo(startPos.x - 22, startPos.y);
      ctx.lineTo(startPos.x - 28, startPos.y - 4);
      ctx.lineTo(startPos.x - 28, startPos.y + 4);
      ctx.fill();
    }

    // 3. Draw State Circles
    states.forEach(st => {
      const pos = statePositions[st];
      const isAccept = automaton.acceptStates.includes(st);
      const isActive = activeStateName === st;

      // Outer glow for active state
      if (isActive) {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 28, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(99, 102, 241, 0.25)';
        ctx.fill();
      }

      // Base circle
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 20, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? '#4f46e5' : '#111a28';
      ctx.fill();
      ctx.strokeStyle = isActive ? '#818cf8' : '#334155';
      ctx.lineWidth = isActive ? 2.5 : 1.5;
      ctx.stroke();

      // Double circle for accepting states
      if (isAccept) {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 16, 0, Math.PI * 2);
        ctx.strokeStyle = isActive ? '#a5b4fc' : '#10b981';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // State label
      ctx.fillStyle = isActive ? '#ffffff' : '#cbd5e1';
      ctx.font = 'bold 11px JetBrains Mono';
      ctx.fillText(st, pos.x, pos.y);
    });
  },

  drawCurvedArrow(ctx, x1, y1, x2, y2, label) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist === 0) return;

    // Normal vector for curve curvature
    const nx = -dy / dist;
    const ny = dx / dist;
    const curvature = 16;
    const cx = (x1 + x2) / 2 + nx * curvature;
    const cy = (y1 + y2) / 2 + ny * curvature;

    // Trim edge at boundary of 20px radius state circle
    const t = 20 / dist;
    const startX = x1 + dx * t;
    const startY = y1 + dy * t;
    const endX = x2 - dx * t;
    const endY = y2 - dy * t;

    ctx.strokeStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(cx, cy, endX, endY);
    ctx.stroke();

    // Arrowhead
    const angle = Math.atan2(endY - cy, endX - cx);
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    ctx.lineTo(endX - 8 * Math.cos(angle - Math.PI / 6), endY - 8 * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(endX - 8 * Math.cos(angle + Math.PI / 6), endY - 8 * Math.sin(angle + Math.PI / 6));
    ctx.fill();

    // Label on curve
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(label, cx + nx * 4, cy + ny * 4);
  },

  drawSelfLoop(ctx, x, y, label) {
    ctx.strokeStyle = '#475569';
    ctx.beginPath();
    ctx.arc(x, y - 26, 12, 0, Math.PI * 2);
    ctx.stroke();

    // Arrowhead on loop
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(x + 12, y - 24);
    ctx.lineTo(x + 18, y - 28);
    ctx.lineTo(x + 10, y - 32);
    ctx.fill();

    // Label
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(label, x, y - 44);
  },

  // Execution Step on String
  step() {
    const sim = AppState.simulator;
    if (!sim.automaton) return;

    if (sim.currentIndex >= sim.inputString.length) {
      // Completed string, check acceptance
      const isAccepted = sim.automaton.acceptStates.includes(sim.currentState);
      sim.status = isAccepted ? 'accepted' : 'rejected';
      AppState.notify('simulation_updated', sim);
      return;
    }

    const symbol = sim.inputString[sim.currentIndex];
    const transMap = sim.automaton.transitions[sim.currentState];
    const nextState = transMap ? transMap[symbol] : null;

    if (!nextState) {
      sim.status = 'rejected';
      AppState.notify('simulation_updated', sim);
      return;
    }

    // Advance
    sim.currentState = Array.isArray(nextState) ? nextState[0] : nextState;
    sim.currentIndex++;
    sim.history.push({ state: sim.currentState, symbol });
    sim.status = 'running';

    if (sim.currentIndex === sim.inputString.length) {
      const isAccepted = sim.automaton.acceptStates.includes(sim.currentState);
      sim.status = isAccepted ? 'accepted' : 'rejected';
    }

    AppState.notify('simulation_updated', sim);
  },

  runAll() {
    if (AppState.simulator.timer) clearInterval(AppState.simulator.timer);
    AppState.simulator.timer = setInterval(() => {
      if (AppState.simulator.status === 'accepted' || AppState.simulator.status === 'rejected') {
        clearInterval(AppState.simulator.timer);
        AppState.simulator.timer = null;
      } else {
        this.step();
      }
    }, 450);
  },

  setInputString(str) {
    const sim = AppState.simulator;
    sim.inputString = str;
    sim.currentIndex = 0;
    sim.currentState = sim.automaton ? sim.automaton.startState : null;
    sim.history = [sim.currentState];
    sim.status = 'idle';
    if (sim.timer) clearInterval(sim.timer);
    AppState.notify('simulation_updated', sim);
  }
};

window.AutomataSimulator = AutomataSimulator;
