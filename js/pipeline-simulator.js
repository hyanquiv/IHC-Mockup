/**
 * DATAFORGE — Simulador de Carga (Tiempo Real + Volumen HDFS con Replicación x3)
 * Fuentes >= 12px, sin recortes arbitrarios y 2 métricas coherentes
 */

const PipelineSimulator = {
  canvas: null,
  ctx: null,

  init(canvasElement) {
    this.canvas = canvasElement;
    if (this.canvas) {
      this.ctx = this.canvas.getContext('2d');
    }
  },

  renderPipeline(benchmarkData, loadRate = 2500) {
    if (!this.canvas || !this.ctx) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const isLight = AppState.theme === 'light';
    const textMain = isLight ? '#0f172a' : '#f8fafc';
    const boxFill = isLight ? '#ffffff' : '#0f172a';
    const boxStroke = isLight ? '#64748b' : '#475569';
    const pipeBase = isLight ? '#cbd5e1' : '#334155';

    const stages = (benchmarkData && benchmarkData.pipeline && benchmarkData.pipeline.length > 0)
      ? benchmarkData.pipeline
      : ['Entrada', 'Proceso', 'Salida'];

    const numStages = stages.length;
    const stageWidth = 96;
    const stageHeight = 46;
    const gap = (w - (numStages * stageWidth) - 24) / Math.max(1, numStages - 1);
    const startX = 12;
    const centerY = h / 2 - 6;

    const isBottleneck = AppState.simulator.status === 'bottleneck';
    const isDegraded = AppState.simulator.status === 'degraded';
    const activeColor = isBottleneck ? '#e11d48' : (isDegraded ? '#b45309' : '#047857');

    // 1. Tuberías de conexión
    for (let i = 0; i < numStages - 1; i++) {
      const x1 = startX + i * (stageWidth + gap) + stageWidth;
      const x2 = startX + (i + 1) * (stageWidth + gap);

      ctx.strokeStyle = pipeBase;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x1, centerY);
      ctx.lineTo(x2, centerY);
      ctx.stroke();

      ctx.strokeStyle = activeColor;
      ctx.lineWidth = 2.4;
      if (isBottleneck) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(x1, centerY);
      ctx.lineTo(x2, centerY);
      ctx.stroke();
      ctx.setLineDash([]);

      const midX = (x1 + x2) / 2;
      ctx.fillStyle = activeColor;
      ctx.beginPath();
      ctx.moveTo(midX + 4, centerY);
      ctx.lineTo(midX - 4, centerY - 3.5);
      ctx.lineTo(midX - 4, centerY + 3.5);
      ctx.fill();
    }

    // 2. Cajas de etapas (fuente 12px legible sin cortes arbitrarios)
    stages.forEach((st, i) => {
      const x = startX + i * (stageWidth + gap);
      const y = centerY - stageHeight / 2;
      const isCrit = isBottleneck && i === Math.floor(numStages / 2);

      ctx.fillStyle = isCrit ? (isLight ? '#ffe4e6' : 'rgba(225, 29, 72, 0.25)') : boxFill;
      ctx.strokeStyle = isCrit ? '#e11d48' : (i === numStages - 1 ? activeColor : boxStroke);
      ctx.lineWidth = isCrit ? 2 : 1.5;
      if (isCrit) ctx.setLineDash([4, 2]);

      this.drawRoundedRect(ctx, x, y, stageWidth, stageHeight, 8);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = textMain;
      ctx.font = 'bold 12px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const words = st.split(' ');
      if (words.length > 1) {
        const line1 = words.slice(0, Math.ceil(words.length / 2)).join(' ');
        const line2 = words.slice(Math.ceil(words.length / 2)).join(' ');
        ctx.fillText(line1, x + stageWidth / 2, y + stageHeight / 2 - 7, stageWidth - 10);
        ctx.fillText(line2, x + stageWidth / 2, y + stageHeight / 2 + 8, stageWidth - 10);
      } else {
        ctx.fillText(st, x + stageWidth / 2, y + stageHeight / 2, stageWidth - 10);
      }
    });

    // 3. Aviso de saturación (>= 12px)
    if (isBottleneck) {
      ctx.fillStyle = isLight ? '#9f1239' : '#fecdd3';
      ctx.font = 'bold 12px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ Latencia supera el Límite Tiempo Real', w / 2, h - 10);
    }
  },

  drawRoundedRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  },

  updateLoadRate(newRate) {
    const sim = AppState.simulator;
    sim.loadRate = parseInt(newRate, 10) || 2500;

    if (sim.benchmark) {
      const activeNode = AppState.currentNodes
        ? AppState.currentNodes.find(n => n.id === AppState.selectedNodeId)
        : null;
      const boostFactor = (activeNode && activeNode._optimizedBoost) ? activeNode._optimizedBoost : 1;
      const targetSla = sim.benchmark.sla_target_ms || 180;
      const baseThroughput = (sim.benchmark.throughput_eps || 2500) * boostFactor;
      const baseLatency = sim.benchmark.latency_p99_ms || 60;
      const avgBytes = sim.benchmark.avg_event_bytes || 512;
      const compFactor = boostFactor > 1 ? 0.68 : 1;
      const ratio = sim.loadRate / baseThroughput;
      const effectiveFactor = ratio > 2.0 ? Math.pow(ratio, 1.65) : Math.max(0.45, ratio);

      sim.currentLatency = Math.round(baseLatency * effectiveFactor);
      sim.hdfsVolumeMbPerMin = Math.round(((sim.loadRate * avgBytes * compFactor * 60 * 3) / (1024 * 1024)) * 10) / 10;

      if (sim.currentLatency > targetSla) {
        sim.status = 'bottleneck';
      } else if (sim.currentLatency > targetSla * 0.8) {
        sim.status = 'degraded';
      } else {
        sim.status = 'healthy';
      }
    }
    AppState.notify('simulation_updated', sim);
  }
};

window.PipelineSimulator = PipelineSimulator;
