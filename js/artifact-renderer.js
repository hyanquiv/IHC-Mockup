/**
 * DATAFORGE — Motor de Artefacto Visual Dinámico ("Artefacto: Mapa del Pipeline")
 * Genera una lámina arquitectónica vectorial SVG dual-theme (WCAG AA >= 4.5:1, fuentes >= 12px)
 * sincronizada en vivo con las etapas, asunciones, cuellos de botella y ramas del chat.
 */

const ArtifactRenderer = {
  _pulseTimer: null,

  escXml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },

  getThemeColors() {
    const isLight = AppState.theme === 'light';
    if (isLight) {
      return {
        bg: '#f8fafc',
        plateBorder: '#cbd5e1',
        laneRtBg: '#eff6ff',
        laneRtBorder: '#2563eb',
        laneRtText: '#1e3a8a',
        laneBatchBg: '#f0fdfa',
        laneBatchBorder: '#0f766e',
        laneBatchText: '#115e59',
        cardBg: '#ffffff',
        cardSubBg: '#f1f5f9',
        cardLockedBg: '#f1f5f9',
        cardLockedBorder: '#94a3b8',
        textPrimary: '#0f172a',
        textSecondary: '#334155',
        textMuted: '#475569',
        edgeIdle: '#94a3b8',
        edgeHealthy: '#047857',
        edgeBottleneck: '#be123c',
        edgeWarn: '#b45309',
        pillHealthyBg: '#dcfce7',
        pillHealthyText: '#14532d',
        pillErrorBg: '#ffe4e6',
        pillErrorText: '#9f1239',
        pillWarnBg: '#fef3c7',
        pillWarnText: '#78350f',
        pillBrandBg: '#e0e7ff',
        pillBrandText: '#312e81'
      };
    }
    return {
      bg: '#060a13',
      plateBorder: '#273449',
      laneRtBg: '#0c1936',
      laneRtBorder: '#60a5fa',
      laneRtText: '#bfdbfe',
      laneBatchBg: '#052222',
      laneBatchBorder: '#2dd4bf',
      laneBatchText: '#99f6e4',
      cardBg: '#0f172a',
      cardSubBg: '#162238',
      cardLockedBg: '#0b1220',
      cardLockedBorder: '#475569',
      textPrimary: '#f8fafc',
      textSecondary: '#cbd5e1',
      textMuted: '#94a3b8',
      edgeIdle: '#475569',
      edgeHealthy: '#34d399',
      edgeBottleneck: '#fb7185',
      edgeWarn: '#fbbf24',
      pillHealthyBg: '#052e16',
      pillHealthyText: '#bbf7d0',
      pillErrorBg: '#4c0519',
      pillErrorText: '#fecdd3',
      pillWarnBg: '#422006',
      pillWarnText: '#fef08a',
      pillBrandBg: '#1e1b4b',
      pillBrandText: '#e0e7ff'
    };
  },

  // Iconografía arquitectónica SVG limpia por capa (trazo uniforme, silueta diferenciada)
  getStageIconPaths(stageId, strokeColor) {
    if (stageId === '01') {
      // Múltiples sensores / productores
      return `
        <circle cx="6" cy="7" r="2.2" fill="none" stroke="${strokeColor}" stroke-width="1.8"/>
        <circle cx="6" cy="15" r="2.2" fill="none" stroke="${strokeColor}" stroke-width="1.8"/>
        <path d="M9 7h7M9 15h7M14 4.5L16.5 7 14 9.5M14 12.5L16.5 15 14 17.5" fill="none" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    }
    if (stageId === '02') {
      // Apache Kafka: carriles / particiones paralelas
      return `
        <rect x="3" y="4" width="16" height="4" rx="1.5" fill="none" stroke="${strokeColor}" stroke-width="1.7"/>
        <rect x="3" y="10" width="16" height="4" rx="1.5" fill="none" stroke="${strokeColor}" stroke-width="1.7"/>
        <rect x="3" y="16" width="16" height="4" rx="1.5" fill="none" stroke="${strokeColor}" stroke-width="1.7"/>
      `;
    }
    if (stageId === '03') {
      // HDFS: bloques distribuidos en cilindro
      return `
        <ellipse cx="11" cy="5.5" rx="7" ry="2.6" fill="none" stroke="${strokeColor}" stroke-width="1.8"/>
        <path d="M4 5.5v10c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-10" fill="none" stroke="${strokeColor}" stroke-width="1.8"/>
        <path d="M4 10.5c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6" fill="none" stroke="${strokeColor}" stroke-width="1.5"/>
      `;
    }
    if (stageId === '04') {
      // Tiempo Real: pulso / ventana activa
      return `
        <path d="M2.5 11.5h3.5l2.2-6 3.6 11 2.3-5h5.4" fill="none" stroke="${strokeColor}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    }
    // Batch: barras agregadas históricas
    return `
      <path d="M3.5 18.5h15" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="5" y="11" width="3" height="7.5" rx="0.8" fill="${strokeColor}"/>
      <rect x="9.8" y="6.5" width="3" height="12" rx="0.8" fill="${strokeColor}"/>
      <rect x="14.6" y="4" width="3" height="14.5" rx="0.8" fill="${strokeColor}"/>
    `;
  },

  // Resumen compacto de parámetros vigentes de cada etapa para mostrar dentro del nodo
  getNodeParamSummary(stage) {
    const p = stage.params || {};
    if (stage.id === '01') {
      const fmt = (p.format || 'json').toUpperCase();
      const comp = p.compression && p.compression !== 'none' ? ` · ${p.compression.toUpperCase()}` : '';
      return `${p.producers || 2} prod · ${fmt}${comp}`;
    }
    if (stage.id === '02') {
      const grp = p.consumerGroups === '2_independent' ? '2 grp' : '1 grp';
      return `${p.partitions || 3} part · x${p.replication || 1} · ${grp}`;
    }
    if (stage.id === '03') {
      const fmt = (p.fileFormat || 'parquet').toUpperCase();
      return `${fmt} · ${p.compression || 'snappy'} · x${p.hdfsReplication || 3}`;
    }
    if (stage.id === '04') {
      const wm = p.watermark === 'none' ? 'sin wm' : `wm ${p.watermark.replace(' seconds', 's')}`;
      return `win ${(p.windowDuration || '5s').replace(' seconds', 's')} · ${wm}`;
    }
    const aqe = p.aqeEnabled === 'true' ? 'AQE ON' : 'AQE OFF';
    return `${aqe} · ${(p.outputFormat || 'parquet').toUpperCase()}`;
  },

  isStageVisuallyUnlocked(stageId) {
    if (!AppState.isStageUnlocked(stageId)) return false;
    if (window.StepwiseWorkbench && typeof StepwiseWorkbench.isStagePendingArtifactReveal === 'function') {
      return !StepwiseWorkbench.isStagePendingArtifactReveal(stageId);
    }
    return true;
  },

  // Construye el SVG completo (reutilizable en el panel lateral, modal ampliado y descarga PNG/SVG)
  buildSvgMarkup({ svgId = 'artifact-pipeline-svg', interactive = true, pulseStageId = null } = {}) {
    const c = this.getThemeColors();
    const verifiedCount = AppState.getVerifiedCount();
    const total = AppState.getTotalStages();
    const activeBranch = AppState.getActiveBranch();
    const isComplete = verifiedCount >= total;

    // Geometría simétrica izquierda → derecha con márgenes holgados (cero colisiones de etiquetas)
    const W = 1080;
    const H = 540;
    const nodeW = 206;
    const nodeH = 118;

    const pos = {
      '01': { x: 20,  y: 212 },
      '02': { x: 290, y: 212 },
      '04': { x: 586, y: 94 },
      '03': { x: 586, y: 334 },
      '05': { x: 854, y: 334 }
    };

    const edges = [
      { source: '01', target: '02', label: 'Eventos', dashed: false, labelDy: -18 },
      { source: '02', target: '04', label: 'Tiempo Real', dashed: false, labelDy: -22 },
      { source: '02', target: '03', label: 'Ruta HDFS', dashed: true, labelDy: 24 },
      { source: '03', target: '05', label: 'HDFS x3', dashed: true, labelDy: -18 }
    ];

    const edgeSvg = edges.map(e => {
      const s = pos[e.source];
      const t = pos[e.target];
      const stS = AppState.stages[e.source];
      const stT = AppState.stages[e.target];
      const bothUnlocked = this.isStageVisuallyUnlocked(e.source) && this.isStageVisuallyUnlocked(e.target);
      const bothVerified = this.isStageVisuallyUnlocked(e.source) && this.isStageVisuallyUnlocked(e.target) && AppState.isStageVerified(e.source) && AppState.isStageVerified(e.target);
      const hasBottleneck = Boolean(
        (stS && stS.executionResult && stS.executionResult.status === 'bottleneck') ||
        (stT && stT.executionResult && stT.executionResult.status === 'bottleneck')
      );
      const isStale = Boolean(stT && stT.staleUpstream);

      let stroke = c.edgeIdle;
      let strokeW = 2.4;
      if (bothUnlocked) {
        stroke = hasBottleneck
          ? c.edgeBottleneck
          : (isStale ? c.edgeWarn : (bothVerified ? c.edgeHealthy : AppState.getStagePalette(e.source).accent));
        strokeW = 3.2;
      }

      const x1 = s.x + nodeW;
      const y1 = s.y + nodeH / 2;
      const x2 = t.x;
      const y2 = t.y + nodeH / 2;
      const dx = Math.max(30, Math.abs(x2 - x1) * 0.46);

      const dashAttr = e.dashed ? 'stroke-dasharray="7 5"' : (bothUnlocked ? '' : 'stroke-dasharray="4 4"');
      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2 + (e.labelDy || -16);
      const pillW = Math.max(66, e.label.length * 7.6 + 14);

      return `
        <g class="artifact-edge" data-edge="${e.source}-${e.target}">
          <path d="M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}"
                fill="none" stroke="${stroke}" stroke-width="${strokeW}" stroke-linecap="round" ${dashAttr}/>
          <polygon points="${x2},${y2} ${x2 - 10},${y2 - 5.5} ${x2 - 10},${y2 + 5.5}" fill="${stroke}"/>
          <rect x="${midX - pillW / 2}" y="${midY - 12}" width="${pillW}" height="21" rx="6" fill="${c.cardBg}" stroke="${stroke}" stroke-width="1"/>
          <text x="${midX}" y="${midY + 2}" fill="${c.textPrimary}" font-size="12" font-weight="600" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif">${this.escXml(e.label)}</text>
        </g>
      `;
    }).join('');

    const nodesSvg = CodeTemplates.STAGE_ORDER.map(id => {
      const p = pos[id];
      const st = AppState.stages[id];
      const pal = AppState.getStagePalette(id);
      const unlocked = this.isStageVisuallyUnlocked(id);
      const verified = unlocked && AppState.isStageVerified(id);
      const isStale = Boolean(st.staleUpstream);
      const res = unlocked
        ? PipelineSimulator.evaluateStage(id, st.params, AppState.globalLoadRate, st.customAssumptions, AppState.getUpstreamContext())
        : null;
      const isBottleneck = Boolean(res && res.status === 'bottleneck');
      const isDegraded = Boolean(res && res.status === 'degraded');
      const isPulsing = pulseStageId === id;

      const cursorAttr = interactive ? 'style="cursor:pointer;"' : '';
      const clickAttr = interactive ? `data-action="artifact-node-click" data-stage-id="${id}" tabindex="0" role="button" aria-label="${this.escXml(st.shortTitle)}"` : '';

      if (!unlocked) {
        // Silueta de Cierre (Gestalt Closure): muestra estructura futura sin ruido visual
        return `
          <g class="artifact-node is-locked" data-artifact-node="${id}" data-x="${p.x}" data-y="${p.y}" ${clickAttr} ${cursorAttr}>
            <rect x="${p.x}" y="${p.y}" width="${nodeW}" height="${nodeH}" rx="14"
                  fill="${c.cardLockedBg}" stroke="${c.cardLockedBorder}" stroke-width="1.8" stroke-dasharray="6 4"/>
            <text x="${p.x + 14}" y="${p.y + 28}" fill="${c.textMuted}" font-size="12" font-weight="700" font-family="JetBrains Mono, monospace">
              ${this.escXml(`${pal.symbol} Etapa ${id}`)}
            </text>
            <text x="${p.x + 14}" y="${p.y + 54}" fill="${c.textSecondary}" font-size="13" font-weight="700" font-family="Plus Jakarta Sans, sans-serif">
              ${this.escXml(st.railTitle)}
            </text>
            <text x="${p.x + 14}" y="${p.y + 78}" fill="${c.textMuted}" font-size="12" font-family="JetBrains Mono, monospace">
              ${this.escXml(st.filename)}
            </text>
            <text x="${p.x + 14}" y="${p.y + 98}" fill="${c.textMuted}" font-size="12" font-family="Plus Jakarta Sans, sans-serif">
              Pendiente en el chat
            </text>
          </g>
        `;
      }

      const borderColor = isBottleneck ? c.edgeBottleneck : ((isStale || isDegraded) ? c.edgeWarn : pal.border);
      let pillBg = c.pillBrandBg;
      let pillText = c.pillBrandText;
      let pillLabel = 'En curso';

      if (isStale) {
        pillBg = c.pillWarnBg;
        pillText = c.pillWarnText;
        pillLabel = '↻ Conflicto';
      } else if (isBottleneck) {
        pillBg = c.pillErrorBg;
        pillText = c.pillErrorText;
        pillLabel = `✕ ${res.latencyMs} ms`;
      } else if (isDegraded) {
        pillBg = c.pillWarnBg;
        pillText = c.pillWarnText;
        pillLabel = `▲ ${res.latencyMs} ms`;
      } else if (verified) {
        pillBg = c.pillHealthyBg;
        pillText = c.pillHealthyText;
        pillLabel = res ? `✓ ${res.latencyMs} ms` : '✓ Lista';
      }

      const paramLine = this.getNodeParamSummary(st);

      return `
        <g class="artifact-node is-active ${isPulsing ? 'artifact-node-pulse' : ''}" data-artifact-node="${id}" data-x="${p.x}" data-y="${p.y}" ${clickAttr} ${cursorAttr}>
          <rect x="${p.x}" y="${p.y}" width="${nodeW}" height="${nodeH}" rx="14"
                fill="${c.cardBg}" stroke="${borderColor}" stroke-width="${isBottleneck ? 2.8 : 2.2}"/>
          <rect x="${p.x}" y="${p.y}" width="6" height="${nodeH}" rx="3" fill="${borderColor}"/>

          <!-- Icono arquitectónico -->
          <g transform="translate(${p.x + 14}, ${p.y + 13})">
            <rect width="26" height="26" rx="7" fill="${pal.badgeBg}" stroke="${pal.border}" stroke-width="1"/>
            <g transform="translate(2, 2)">
              ${this.getStageIconPaths(id, pal.badgeText)}
            </g>
          </g>

          <!-- Identificador y estado -->
          <text x="${p.x + 48}" y="${p.y + 30}" fill="${pal.badgeText}" font-size="12" font-weight="700" font-family="JetBrains Mono, monospace">
            ${this.escXml(`${pal.symbol} ${id}`)}
          </text>
          <rect x="${p.x + nodeW - 96}" y="${p.y + 14}" width="84" height="23" rx="6" fill="${pillBg}"/>
          <text x="${p.x + nodeW - 54}" y="${p.y + 29}" fill="${pillText}" font-size="12" font-weight="700" text-anchor="middle" font-family="JetBrains Mono, monospace">
            ${this.escXml(pillLabel)}
          </text>

          <!-- Título de capa -->
          <text x="${p.x + 14}" y="${p.y + 64}" fill="${c.textPrimary}" font-size="13" font-weight="700" font-family="Plus Jakarta Sans, sans-serif">
            ${this.escXml(st.railTitle)}
          </text>

          <!-- Parámetros activos en vivo -->
          <rect x="${p.x + 14}" y="${p.y + 76}" width="${nodeW - 26}" height="29" rx="7" fill="${c.cardSubBg}"/>
          <text x="${p.x + 22}" y="${p.y + 95}" fill="${c.textSecondary}" font-size="12" font-weight="600" font-family="JetBrains Mono, monospace">
            ${this.escXml(paramLine)}
          </text>
        </g>
      `;
    }).join('');

    const branchLabel = activeBranch ? activeBranch.shortName : 'Rama A · Base';
    const headerStatus = isComplete ? 'Arquitectura Lambda Completa' : 'Arquitectura Lambda en evolución';

    return `
      <svg id="${svgId}" viewBox="0 0 ${W} ${H}" class="w-full h-auto block rounded-xl" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mapa visual del pipeline de datos">
        <rect width="${W}" height="${H}" rx="16" fill="${c.bg}" stroke="${c.plateBorder}" stroke-width="1.2"/>

        <!-- Encabezado de lámina -->
        <text x="24" y="34" fill="${c.textPrimary}" font-size="15" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">
          ${this.escXml(headerStatus)}
        </text>
        <text x="${W - 24}" y="34" fill="${c.textSecondary}" font-size="12" font-weight="600" text-anchor="end" font-family="JetBrains Mono, monospace">
          ${this.escXml(`${branchLabel} · ${PipelineSimulator.formatInt(AppState.globalLoadRate)} ev/s`)}
        </text>

        <!-- Carril superior: Tiempo Real (trazo continuo) -->
        <rect x="568" y="56" width="496" height="176" rx="14" fill="${c.laneRtBg}" stroke="${c.laneRtBorder}" stroke-width="1.4"/>
        <text x="586" y="79" fill="${c.laneRtText}" font-size="13" font-weight="700" font-family="Plus Jakarta Sans, sans-serif">
          Ruta Tiempo Real · trazo continuo (grupo-tiempo-real)
        </text>

        <!-- Carril inferior: Almacenamiento HDFS + Batch (trazo segmentado) -->
        <rect x="568" y="294" width="500" height="180" rx="14" fill="${c.laneBatchBg}" stroke="${c.laneBatchBorder}" stroke-width="1.4" stroke-dasharray="7 5"/>
        <text x="586" y="317" fill="${c.laneBatchText}" font-size="13" font-weight="700" font-family="Plus Jakarta Sans, sans-serif">
          Ruta HDFS + Batch · trazo segmentado (grupo-hdfs → Spark Batch)
        </text>

        ${edgeSvg}
        ${nodesSvg}

        <!-- Pie de lámina -->
        <text x="24" y="${H - 20}" fill="${c.textSecondary}" font-size="12" font-family="Plus Jakarta Sans, sans-serif">
          DATAFORGE · Ingesta (01) → Streaming (02) → Tiempo Real (04) ∥ HDFS (03) → Batch (05)
        </text>
      </svg>
    `;
  },

  render(pulseStageId = null) {
    const host = document.getElementById('artifact-svg-host');
    const branchPill = document.getElementById('artifact-branch-pill');
    const branchDeltaHost = document.getElementById('artifact-branch-delta');
    const loadSelectorHost = document.getElementById('artifact-load-selector');
    const completeBanner = document.getElementById('artifact-complete-banner');
    const metricsHost = document.getElementById('artifact-live-metrics');
    const collapsedLoadPill = document.getElementById('header-collapsed-load-pill');

    const verified = AppState.getVerifiedCount();
    const total = AppState.getTotalStages();
    const isComplete = verified >= total;
    const activeBranch = AppState.getActiveBranch();
    const isAltBranch = Boolean(activeBranch && activeBranch.id !== 'branch-a' && AppState.branches.length >= 2);

    if (collapsedLoadPill) {
      const kVal = Math.round((AppState.globalLoadRate || 5000) / 1000);
      collapsedLoadPill.innerText = `Carga: ${kVal}k`;
    }

    if (branchPill && activeBranch) {
      branchPill.innerText = activeBranch.shortName;
      branchPill.className = isAltBranch
        ? 'text-xs font-mono font-bold px-2 py-0.5 mt-0.5 rounded-md badge-brand inline-block truncate'
        : 'text-xs font-mono theme-text-secondary block truncate';
    }

    // Selector único global de carga (Propuesta 4)
    if (loadSelectorHost) {
      loadSelectorHost.innerHTML = `
        <div class="px-3 py-2 rounded-xl surface-1 border theme-border flex items-center justify-between gap-2 flex-wrap">
          <span class="text-xs font-bold theme-text-secondary inline-flex items-center gap-1.5">
            <i data-lucide="gauge" class="w-3.5 h-3.5 text-brand-500"></i>
            <span>Carga global:</span>
          </span>
          <div class="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Selector global de carga del pipeline">
            ${PipelineSimulator.LOAD_PRESETS.map(pr => {
              const active = AppState.globalLoadRate === pr.rate;
              return `
                <button
                  type="button"
                  data-action="set-global-load-rate"
                  data-rate="${pr.rate}"
                  aria-pressed="${active ? 'true' : 'false'}"
                  class="load-preset-btn px-2 py-1 rounded-lg text-xs font-mono font-bold cursor-pointer transition-colors ${active ? 'is-selected' : ''}"
                >${pr.shortLabel}</button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    if (branchDeltaHost) {
      const impact = isAltBranch ? AppState.getBranchImpactSummary(activeBranch.id) : null;
      if (isAltBranch && impact) {
        const latCls = impact.latencyChanged
          ? (impact.latencyImproved ? 'badge-success' : 'badge-error')
          : 'surface-2 theme-text-secondary';
        const hdfsCls = impact.hdfsChanged
          ? (impact.hdfsImproved ? 'badge-success' : 'badge-warn')
          : 'surface-2 theme-text-secondary';
        branchDeltaHost.classList.remove('hidden');
        branchDeltaHost.innerHTML = `
          <div class="p-3 rounded-xl surface-1 border border-brand-500/60 space-y-2 text-xs">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <strong class="theme-text-primary font-bold">Comparativa vs. Rama A · Base (${PipelineSimulator.formatInt(impact.evalLoad)} ev/s)</strong>
              <button type="button" data-action="switch-branch" data-branch-id="branch-a" class="btn-secondary px-2 py-0.5 text-xs">
                Ver Rama Base
              </button>
            </div>
            <div class="flex items-center gap-2 flex-wrap font-mono">
              <span class="px-2 py-0.5 rounded-md font-bold ${latCls}">Latencia RT: ${impact.baseLatencyMs} ms → ${impact.otherLatencyMs} ms</span>
              <span class="px-2 py-0.5 rounded-md font-bold ${hdfsCls}">HDFS: ${impact.baseHdfsGb} → ${impact.otherHdfsGb} GB/h</span>
            </div>
          </div>
        `;
      } else {
        branchDeltaHost.classList.add('hidden');
        branchDeltaHost.innerHTML = '';
      }
    }

    if (host) {
      host.innerHTML = this.buildSvgMarkup({ svgId: 'artifact-pipeline-svg', interactive: true, pulseStageId });
      if (pulseStageId) {
        clearTimeout(this._pulseTimer);
        this._pulseTimer = setTimeout(() => {
          host.querySelectorAll('.artifact-node-pulse').forEach(el => el.classList.remove('artifact-node-pulse'));
        }, 480);
      }
    }

    // Calcular métricas agregadas end-to-end para el pie del artefacto
    const unlockedStages = CodeTemplates.STAGE_ORDER
      .map(id => AppState.stages[id])
      .filter(s => s && this.isStageVisuallyUnlocked(s.id));

    let maxLatency = 0;
    let latestHdfsGb = 0;
    let anyBottleneck = false;
    let anyStale = false;
    const liveUpstream = AppState.getUpstreamContext();

    unlockedStages.forEach(s => {
      if (s.staleUpstream) anyStale = true;
      const ev = PipelineSimulator.evaluateStage(s.id, s.params, AppState.globalLoadRate, s.customAssumptions, liveUpstream);
      if (ev.latencyMs > maxLatency) maxLatency = ev.latencyMs;
      if (s.id === '03' || latestHdfsGb === 0) latestHdfsGb = ev.hdfsGbPerHour;
      if (ev.status === 'bottleneck') anyBottleneck = true;
    });

    const healthHtml = unlockedStages.length === 0
      ? '<span class="px-2 py-0.5 rounded surface-subtle theme-text-secondary font-mono font-bold text-xs">Sin iniciar</span>'
      : (anyBottleneck
        ? '<span class="px-2 py-0.5 rounded badge-error font-mono font-bold text-xs">✕ Cuello de botella</span>'
        : (anyStale
          ? '<span class="px-2 py-0.5 rounded badge-warn font-mono font-bold text-xs">↻ Re-verificar</span>'
          : '<span class="px-2 py-0.5 rounded badge-success font-mono font-bold text-xs">✓ Saludable</span>'));

    if (completeBanner) {
      if (isComplete) {
        completeBanner.classList.remove('hidden');
        completeBanner.innerHTML = `
          <div class="p-3.5 rounded-xl badge-success space-y-2.5 animate-attention-once">
            <div class="flex items-start justify-between gap-2">
              <div class="space-y-0.5">
                <strong class="text-xs font-extrabold block">Artefacto Final Completado</strong>
                <p class="text-xs leading-snug">Arquitectura Lambda verificada de punta a punta (${PipelineSimulator.formatInt(AppState.globalLoadRate)} ev/s · pico ${maxLatency} ms · ${latestHdfsGb} GB/h HDFS).</p>
              </div>
              <i data-lucide="award" class="w-5 h-5 shrink-0"></i>
            </div>
            <div class="flex items-center gap-2 flex-wrap">
              <button type="button" onclick="openArtifactZoomModal()" class="btn-secondary px-2.5 py-1.5 text-xs">
                <i data-lucide="maximize-2" class="w-3.5 h-3.5"></i>
                <span>Ampliar vista</span>
              </button>
              <button type="button" onclick="ArtifactRenderer.downloadImage('png')" class="btn-secondary px-2.5 py-1.5 text-xs">
                <i data-lucide="image-down" class="w-3.5 h-3.5"></i>
                <span>PNG</span>
              </button>
              <button type="button" onclick="ArtifactRenderer.downloadImage('svg')" class="btn-secondary px-2.5 py-1.5 text-xs">
                <i data-lucide="download" class="w-3.5 h-3.5"></i>
                <span>SVG</span>
              </button>
              <button type="button" onclick="openDeliverableModal()" class="btn-primary px-3 py-1.5 text-xs">
                <i data-lucide="package-check" class="w-3.5 h-3.5"></i>
                <span>Exportar Código + Guía</span>
              </button>
            </div>
          </div>
        `;
      } else {
        completeBanner.classList.add('hidden');
        completeBanner.innerHTML = '';
      }
    }

    if (metricsHost) {
      metricsHost.innerHTML = `
        <div class="grid grid-cols-3 gap-2 text-xs">
          <div class="p-2.5 rounded-xl surface-card border theme-border space-y-0.5">
            <span class="theme-text-secondary block">Carga activa</span>
            <strong class="font-mono theme-text-primary block">${PipelineSimulator.formatInt(AppState.globalLoadRate)} ev/s</strong>
          </div>
          <div class="p-2.5 rounded-xl surface-card border theme-border space-y-0.5">
            <span class="theme-text-secondary block">Latencia pico</span>
            <strong class="font-mono theme-text-primary block">${unlockedStages.length > 0 ? `${maxLatency} ms` : '—'}</strong>
          </div>
          <div class="p-2.5 rounded-xl surface-card border theme-border space-y-0.5">
            <span class="theme-text-secondary block">HDFS (x${AppState.stages['03']?.params?.hdfsReplication || 3})</span>
            <strong class="font-mono theme-text-primary block">${unlockedStages.length > 0 ? `${latestHdfsGb} GB/h` : '—'}</strong>
          </div>
        </div>
        <div class="flex items-center justify-between gap-2 flex-wrap pt-1 text-xs">
          <div class="flex items-center gap-3 theme-text-secondary">
            <span class="inline-flex items-center gap-1.5"><span class="inline-block w-5 h-0.5 bg-sky-500"></span>Tiempo Real</span>
            <span class="inline-flex items-center gap-1.5"><span class="inline-block w-5 border-t-2 border-dashed border-teal-500"></span>HDFS → Batch</span>
          </div>
          <div>${healthHtml}</div>
        </div>
      `;
    }

    // Si el modal de zoom está abierto, actualizarlo también en vivo
    const zoomHost = document.getElementById('artifact-zoom-svg-host');
    const zoomModal = document.getElementById('modal-artifact-zoom');
    if (zoomHost && zoomModal && !zoomModal.classList.contains('hidden')) {
      zoomHost.innerHTML = this.buildSvgMarkup({ svgId: 'artifact-zoom-svg', interactive: false });
    }

    if (window.lucide) lucide.createIcons();
  },

  downloadImage(format = 'png') {
    const svgString = this.buildSvgMarkup({ svgId: 'artifact-export-svg', interactive: false }).trim();
    const filename = `dataforge_mapa_pipeline.${format}`;

    if (format === 'svg') {
      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      if (window.showToast) window.showToast(`Artefacto SVG descargado (${filename}).`, 'success');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1640;
    canvas.height = 1000;
    const ctx = canvas.getContext('2d');
    const img = new Image();
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    img.onload = () => {
      ctx.fillStyle = AppState.theme === 'light' ? '#f8fafc' : '#060a13';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const pngUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (window.showToast) window.showToast(`Artefacto PNG descargado (${filename}).`, 'success');
    };
    img.src = url;
  }
};

window.ArtifactRenderer = ArtifactRenderer;
