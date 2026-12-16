/**
 * DATAFORGE — Motor de Artefacto Visual Dinámico Progresivo ("Artefacto: Mapa del Pipeline")
 * - Generación progresiva capa por capa sincronizada con el chat (0/5 → 01 → 02 → [03 ∥ 04] → 05)
 * - Actualización quirúrgica in-place del SVG sin reconstruir todo el DOM ante ediciones posteriores
 * - Contraste WCAG 2.1 AA (>= 4.5:1) en Modo Oscuro y Claro, fuentes >= 12 px, cero animaciones infinitas
 * - Respeta @media (prefers-reduced-motion: reduce) con actualización instantánea (0 ms)
 */

const ArtifactRenderer = {
  LAYOUT: {
    W: 800,
    H: 870,
    nodeW: 256,
    nodeH: 132,
    pos: {
      '01': { x: 272, y: 68 },
      '02': { x: 272, y: 256 },
      '04': { x: 68,  y: 484 },
      '03': { x: 462, y: 484 },
      '05': { x: 462, y: 664 }
    },
    lanes: {
      rt:    { x: 24,  y: 440, w: 344, h: 196, title: 'Ruta Tiempo Real · trazo continuo', dashed: false },
      batch: { x: 404, y: 440, w: 372, h: 376, title: 'Ruta HDFS + Batch · trazo segmentado', dashed: true }
    }
  },

  STAGE_TECH: {
    '01': 'Python · KafkaProducer',
    '02': 'Apache Kafka',
    '03': 'Hadoop HDFS',
    '04': 'Spark Streaming',
    '05': 'Apache Spark Batch'
  },

  STAGE_DISPLAY_NAME: {
    '01': 'Ingesta de eventos',
    '02': 'Mensajería / Streaming',
    '03': 'Almacenamiento HDFS',
    '04': 'Análisis Tiempo Real',
    '05': 'Análisis Batch'
  },

  _timers: [],
  _pulseTimers: {},
  _genToken: 0,
  _generatingStageId: null,
  _lastEdgeStatus: {},

  prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  },

  isUserPinned() {
    return Boolean(window.isArtifactUserPinned);
  },

  isPeeking() {
    return Boolean(window.isArtifactPanelPeeking && window.isArtifactPanelPeeking());
  },

  syncPinIndicator() {
    const el = document.getElementById('artifact-gen-status');
    if (!el || this._generatingStageId) return;
    if (this.isPeeking()) {
      el.classList.remove('hidden');
      el.setAttribute('data-peek-banner', 'true');
      el.innerHTML = `
        <span class="artifact-gen-pill badge-brand w-full">
          <span class="truncate">Vista rápida del mapa (3.5 s) · Haz clic dentro para dejarlo fijo</span>
        </span>
      `;
    } else if (el.getAttribute('data-peek-banner') === 'true') {
      el.classList.add('hidden');
      el.removeAttribute('data-peek-banner');
      el.innerHTML = '';
    }
  },

  escXml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },

  scheduleTimer(delayMs, fn) {
    const token = this._genToken;
    const id = setTimeout(() => {
      this._timers = this._timers.filter(t => t !== id);
      if (token !== this._genToken) return;
      fn();
    }, delayMs);
    this._timers.push(id);
    return id;
  },

  cancelPendingAnimations() {
    this._genToken += 1;
    this._timers.forEach(id => clearTimeout(id));
    this._timers = [];
    Object.keys(this._pulseTimers).forEach(k => {
      clearTimeout(this._pulseTimers[k]);
      delete this._pulseTimers[k];
    });
    this._generatingStageId = null;
    this.setGeneratingStatus(null);

    const svg = document.getElementById('artifact-pipeline-svg');
    if (svg) {
      svg.dataset.generating = 'false';
      svg.querySelectorAll('.artifact-node-materialize, .artifact-node-pulse, .artifact-node-update-pulse, .artifact-node-verify-pulse, .artifact-node-reforge-pulse, .artifact-complete-finish').forEach(el => {
        el.classList.remove('artifact-node-materialize', 'artifact-node-pulse', 'artifact-node-update-pulse', 'artifact-node-verify-pulse', 'artifact-node-reforge-pulse', 'artifact-complete-finish');
      });
      svg.querySelectorAll('.artifact-edge-draw-path').forEach(el => {
        el.classList.remove('artifact-edge-draw-path');
        el.style.removeProperty('--edge-len');
      });
      svg.querySelectorAll('.artifact-edge-meta-enter').forEach(el => el.classList.remove('artifact-edge-meta-enter'));
      svg.querySelectorAll('.artifact-particle-surge').forEach(el => el.classList.remove('artifact-particle-surge'));
      svg.querySelectorAll('[data-edge-path]').forEach(el => el.removeAttribute('mask'));
    }
  },

  setGeneratingStatus(stageId) {
    const el = document.getElementById('artifact-gen-status');
    if (!el) return;
    if (!stageId) {
      el.classList.add('hidden');
      el.innerHTML = '';
      el.removeAttribute('data-generating-stage');
      return;
    }
    const st = AppState.stages[stageId];
    const pal = AppState.getStagePalette(stageId);
    const label = st ? `Generando bloque ${stageId} (${st.railTitle}) en el mapa...` : `Generando bloque ${stageId} en el mapa...`;
    el.setAttribute('data-generating-stage', stageId);
    el.classList.remove('hidden');
    el.innerHTML = `
      <span class="artifact-gen-pill badge-brand w-full" style="border-color: ${pal.border};">
        <span class="artifact-gen-dot" style="color: ${pal.accent};" aria-hidden="true"></span>
        <span class="truncate">${this.escXml(label)}</span>
      </span>
    `;
  },

  getThemeColors() {
    const isLight = AppState.theme === 'light';
    if (isLight) {
      return {
        bg: '#f8fafc',
        gridStroke: '#cbd5e1',
        gridOpacity: '0.55',
        plateBorder: '#cbd5e1',
        laneRtBg: '#eff6ff',
        laneRtBorder: '#2563eb',
        laneRtText: '#1e3a8a',
        laneBatchBg: '#f0fdfa',
        laneBatchBorder: '#0f766e',
        laneBatchText: '#115e59',
        cardBg: '#ffffff',
        cardBottleneckBg: '#fff1f2',
        cardWarnBg: '#fffbeb',
        cardSubBg: '#f1f5f9',
        cardSubBottleneckBg: '#ffe4e6',
        cardSubWarnBg: '#fef3c7',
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
      gridStroke: '#1e293b',
      gridOpacity: '0.55',
      plateBorder: '#273449',
      laneRtBg: '#0c1936',
      laneRtBorder: '#60a5fa',
      laneRtText: '#bfdbfe',
      laneBatchBg: '#052222',
      laneBatchBorder: '#2dd4bf',
      laneBatchText: '#99f6e4',
      cardBg: '#0f172a',
      cardBottleneckBg: '#240b16',
      cardWarnBg: '#231607',
      cardSubBg: '#162238',
      cardSubBottleneckBg: '#3b1022',
      cardSubWarnBg: '#36210a',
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
      return `
        <circle cx="6" cy="7" r="2.2" fill="none" stroke="${strokeColor}" stroke-width="1.8"/>
        <circle cx="6" cy="15" r="2.2" fill="none" stroke="${strokeColor}" stroke-width="1.8"/>
        <path d="M9 7h7M9 15h7M14 4.5L16.5 7 14 9.5M14 12.5L16.5 15 14 17.5" fill="none" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    }
    if (stageId === '02') {
      return `
        <rect x="3" y="4" width="16" height="4" rx="1.5" fill="none" stroke="${strokeColor}" stroke-width="1.7"/>
        <rect x="3" y="10" width="16" height="4" rx="1.5" fill="none" stroke="${strokeColor}" stroke-width="1.7"/>
        <rect x="3" y="16" width="16" height="4" rx="1.5" fill="none" stroke="${strokeColor}" stroke-width="1.7"/>
      `;
    }
    if (stageId === '03') {
      return `
        <ellipse cx="11" cy="5.5" rx="7" ry="2.6" fill="none" stroke="${strokeColor}" stroke-width="1.8"/>
        <path d="M4 5.5v10c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-10" fill="none" stroke="${strokeColor}" stroke-width="1.8"/>
        <path d="M4 10.5c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6" fill="none" stroke="${strokeColor}" stroke-width="1.5"/>
      `;
    }
    if (stageId === '04') {
      return `
        <path d="M2.5 11.5h3.5l2.2-6 3.6 11 2.3-5h5.4" fill="none" stroke="${strokeColor}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    }
    return `
      <path d="M3.5 18.5h15" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="5" y="11" width="3" height="7.5" rx="0.8" fill="${strokeColor}"/>
      <rect x="9.8" y="6.5" width="3" height="12" rx="0.8" fill="${strokeColor}"/>
      <rect x="14.6" y="4" width="3" height="14.5" rx="0.8" fill="${strokeColor}"/>
    `;
  },

  // Resumen compacto y fiel de parámetros activos para mostrar dentro de cada nodo
  getNodeParamSummary(stage) {
    const p = (stage && stage.params) || {};
    if (stage.id === '01') {
      const prod = parseInt(p.producers, 10) || 2;
      const fmt = (p.format || 'json').toUpperCase();
      if (p.compression && p.compression !== 'none') {
        return `${prod} ftes · ${fmt} · ${p.compression.toUpperCase()}`;
      }
      return `${prod} ${prod === 1 ? 'fuente' : 'fuentes'} · ${fmt}`;
    }
    if (stage.id === '02') {
      const grp = p.consumerGroups === '2_independent' ? '2 grp' : '1 grp';
      return `${p.partitions || 3} part · RF ${p.replication || 1} · ${grp}`;
    }
    if (stage.id === '03') {
      const fmtMap = { parquet: 'Parquet', orc: 'ORC', csv: 'CSV' };
      const fmt = fmtMap[p.fileFormat] || 'Parquet';
      const repl = p.hdfsReplication || 3;
      if (p.compression && p.compression !== 'none') {
        return `${fmt} · ${p.compression} · x${repl}`;
      }
      return `${fmt} · x${repl}`;
    }
    if (stage.id === '04') {
      const winSec = String(p.windowDuration || '5 seconds').replace(/\s*seconds?/i, 's');
      const wm = p.watermark === 'none'
        ? 'sin wm'
        : `wm ${String(p.watermark || '10 seconds').replace(/\s*seconds?/i, 's')}`;
      const sh = p.shufflePartitions || 3;
      return `Ventana ${winSec} · ${wm} · ${sh}t`;
    }
    const aqe = p.aqeEnabled === 'true' ? 'AQE ON' : 'AQE OFF';
    const prune = p.partitionPruning === 'date_range' ? 'Fecha' : 'Full';
    const outMap = { parquet: 'Parquet', json: 'JSON', csv: 'CSV' };
    const outFmt = outMap[p.outputFormat] || 'Parquet';
    return `${aqe} · ${prune} · ${outFmt}`;
  },

  isStageVisuallyUnlocked(stageId) {
    if (!AppState.isStageUnlocked(stageId)) return false;
    if (window.StepwiseWorkbench && typeof StepwiseWorkbench.isStagePendingArtifactReveal === 'function') {
      return !StepwiseWorkbench.isStagePendingArtifactReveal(stageId);
    }
    return true;
  },

  getEdgesDefinition() {
    const st03 = AppState.getEffectiveStage ? AppState.getEffectiveStage('03') : AppState.stages['03'];
    const repl03 = (st03 && st03.params && st03.params.hdfsReplication) || 3;
    return [
      { id: '01-02', source: '01', target: '02', label: 'Eventos',     dashed: false, labelDx: 58,  labelDy: 0 },
      { id: '02-04', source: '02', target: '04', label: 'Tiempo Real', dashed: false, labelDx: -72, labelDy: -6 },
      { id: '02-03', source: '02', target: '03', label: 'Ruta HDFS',   dashed: true,  labelDx: 72,  labelDy: -6 },
      { id: '03-05', source: '03', target: '05', label: `HDFS x${repl03}`, dashed: true, labelDx: 64, labelDy: 0 }
    ];
  },

  getEdgeGeometry(edge) {
    const { pos, nodeW, nodeH } = this.LAYOUT;
    const s = pos[edge.source];
    const t = pos[edge.target];
    const x1 = s.x + nodeW / 2;
    const y1 = s.y + nodeH;
    const x2 = t.x + nodeW / 2;
    const y2 = t.y;
    const dy = Math.max(24, Math.abs(y2 - y1) * 0.48);
    const cx1 = x1;
    const cy1 = y1 + dy;
    const cx2 = x2;
    const cy2 = y2 - dy;
    const d = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
    const midX = (x1 + x2) / 2 + (edge.labelDx || 0);
    const midY = (y1 + y2) / 2 + (edge.labelDy || 0);

    const samplePoint = (u) => {
      const m = 1 - u;
      const x = (m * m * m * x1) + (3 * m * m * u * cx1) + (3 * m * u * u * cx2) + (u * u * u * x2);
      const y = (m * m * m * y1) + (3 * m * m * u * cy1) + (3 * m * u * u * cy2) + (u * u * u * y2);
      return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
    };

    return { x1, y1, cx1, cy1, cx2, cy2, x2, y2, d, midX, midY, samplePoint };
  },

  // Evalúa en vivo el snapshot completo de etapas y conexiones para consistencia 100% nodo ↔ flecha ↔ métricas
  computePipelineSnapshot() {
    const liveUpstream = AppState.getEffectiveUpstreamContext
      ? AppState.getEffectiveUpstreamContext()
      : AppState.getUpstreamContext();
    const evals = {};
    const unlockedIds = [];

    CodeTemplates.STAGE_ORDER.forEach(id => {
      const st = AppState.getEffectiveStage ? AppState.getEffectiveStage(id) : AppState.stages[id];
      const unlocked = this.isStageVisuallyUnlocked(id);
      if (unlocked && st) {
        unlockedIds.push(id);
        evals[id] = PipelineSimulator.evaluateStage(id, st.params, AppState.globalLoadRate, st.customAssumptions, liveUpstream);
      } else {
        evals[id] = null;
      }
    });

    const verifiedCount = AppState.getVerifiedCount();
    const total = AppState.getTotalStages();
    const isComplete = verifiedCount >= total && unlockedIds.length >= total;
    const activeBranch = AppState.getActiveBranch();

    return {
      evals,
      unlockedIds,
      unlockedCount: unlockedIds.length,
      verifiedCount,
      total,
      isComplete,
      activeBranch,
      rtLaneActive: unlockedIds.includes('04'),
      batchLaneActive: unlockedIds.includes('03') || unlockedIds.includes('05')
    };
  },

  setSvgContent(targetEl, innerSvgMarkup) {
    if (!targetEl) return;
    try {
      const doc = new DOMParser().parseFromString(
        `<svg xmlns="http://www.w3.org/2000/svg">${innerSvgMarkup}</svg>`,
        'image/svg+xml'
      );
      const root = doc.documentElement;
      if (root && !root.querySelector('parsererror')) {
        const frag = document.createDocumentFragment();
        Array.from(root.childNodes).forEach(child => {
          frag.appendChild(document.importNode(child, true));
        });
        targetEl.replaceChildren(frag);
        return;
      }
    } catch (_) {}
    targetEl.innerHTML = innerSvgMarkup;
  },

  buildEmptyGuideInnerMarkup() {
    // El Mapa Vertical de Hitos muestra siempre los 5 hitos del conocimiento desde 0/5
    return '';
  },

  buildEdgeInnerMarkup(edge, c, snapshot, { svgId = 'artifact-pipeline-svg', animateDraw = false, animateSurge = false, forExport = false } = {}) {
    const bothUnlocked = snapshot.unlockedIds.includes(edge.source) && snapshot.unlockedIds.includes(edge.target);
    const geom = this.getEdgeGeometry(edge);
    const dashAttr = edge.dashed ? 'stroke-dasharray="7 5"' : '';

    // Mostrar ruta guía tenue incluso antes de desbloquear, para que el grafo espacial siempre comunique el flujo
    if (!bothUnlocked) {
      const sig = `${AppState.theme}|preview|${edge.dashed}`;
      const markup = `
        <path data-edge-path="${edge.id}" d="${geom.d}"
              fill="none" stroke="${c.edgeIdle}" stroke-opacity="0.45" stroke-width="2.0" stroke-linecap="round" stroke-dasharray="5 5"/>
        <polygon points="${geom.x2},${geom.y2} ${geom.x2 - 5},${geom.y2 - 9} ${geom.x2 + 5},${geom.y2 - 9}" fill="${c.edgeIdle}" fill-opacity="0.5"/>
      `;
      return { visible: true, status: 'preview', sig, markup };
    }

    const stS = AppState.stages[edge.source];
    const stT = AppState.stages[edge.target];
    const evS = snapshot.evals[edge.source];
    const evT = snapshot.evals[edge.target];
    const bothVerified = AppState.isStageVerified(edge.source) && AppState.isStageVerified(edge.target);
    const hasCorrection = Boolean((stS && stS.decisionStatus === 'needs_correction') || (stT && stT.decisionStatus === 'needs_correction'));
    const hasBottleneck = Boolean((evS && evS.status === 'bottleneck') || (evT && evT.status === 'bottleneck'));
    const hasDegraded = Boolean((evS && evS.status === 'degraded') || (evT && evT.status === 'degraded'));
    const isStale = Boolean(stT && stT.staleUpstream);

    let status = 'active';
    let stroke = AppState.getStagePalette(edge.source).accent;
    let strokeW = 3.0;
    let pillBg = c.cardBg;
    let pillText = c.textPrimary;
    let displayLabel = edge.label;

    if (hasCorrection || hasBottleneck) {
      status = 'bottleneck';
      stroke = c.edgeBottleneck;
      strokeW = 3.5;
      pillBg = c.pillErrorBg;
      pillText = c.pillErrorText;
      displayLabel = `⚠ ${edge.label}`;
    } else if (isStale || hasDegraded) {
      status = 'degraded';
      stroke = c.edgeWarn;
      strokeW = 3.3;
      pillBg = c.pillWarnBg;
      pillText = c.pillWarnText;
      displayLabel = `▲ ${edge.label}`;
    } else if (bothVerified) {
      status = 'healthy';
      stroke = c.edgeHealthy;
      strokeW = 3.2;
    }

    const maskAttr = (!forExport && animateDraw && edge.dashed) ? `mask="url(#${svgId}-mask-${edge.id})"` : '';
    const pathAnimCls = (!forExport && animateDraw && !edge.dashed) ? 'artifact-edge-draw-path' : '';
    const metaAnimCls = (!forExport && animateDraw) ? 'artifact-edge-meta-enter' : '';
    const pillW = Math.min(118, Math.max(72, Math.round(displayLabel.length * 7.2 + 18)));

    let particlesMarkup = '';
    if (status === 'bottleneck' || status === 'degraded') {
      const pts = [0.22, 0.5, 0.78].map(u => geom.samplePoint(u));
      const surgeCls = (!forExport && animateSurge) ? 'artifact-particle-surge' : '';
      particlesMarkup = `
        <g class="artifact-edge-particles" data-saturation-particles="true" data-edge-saturation="${status}">
          ${pts.map((pt, i) => `
            <g class="${surgeCls} ${i === 1 ? 'p-delay-1' : (i === 2 ? 'p-delay-2' : '')}">
              <circle cx="${pt.x}" cy="${pt.y}" r="6.4" fill="none" stroke="${stroke}" stroke-width="1.3" stroke-opacity="0.5"/>
              <circle cx="${pt.x}" cy="${pt.y}" r="3.8" fill="${stroke}" stroke="${c.cardBg}" stroke-width="1.4"/>
            </g>
          `).join('')}
        </g>
      `;
    }

    const sig = `${AppState.theme}|${status}|${stroke}|${displayLabel}|${edge.dashed}`;
    const markup = `
      <path data-edge-path="${edge.id}" d="${geom.d}"
            class="${pathAnimCls}"
            fill="none" stroke="${stroke}" stroke-width="${strokeW}" stroke-linecap="round" ${dashAttr} ${maskAttr}/>
      ${particlesMarkup}
      <g class="${metaAnimCls}" data-edge-meta="${edge.id}">
        <polygon points="${geom.x2},${geom.y2} ${geom.x2 - 5.5},${geom.y2 - 10} ${geom.x2 + 5.5},${geom.y2 - 10}" fill="${stroke}"/>
        <rect x="${geom.midX - pillW / 2}" y="${geom.midY - 11}" width="${pillW}" height="22" rx="6" fill="${pillBg}" stroke="${stroke}" stroke-width="1.1"/>
        <text x="${geom.midX}" y="${geom.midY + 4}" fill="${pillText}" font-size="12" font-weight="700" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif">${this.escXml(displayLabel)}</text>
      </g>
    `;

    return { visible: true, status, sig, markup };
  },

  buildNodeInnerMarkup(stageId, c, snapshot, { interactive = true } = {}) {
    const { pos, nodeW, nodeH } = this.LAYOUT;
    const p = pos[stageId];
    const st = AppState.getEffectiveStage ? AppState.getEffectiveStage(stageId) : AppState.stages[stageId];
    const pal = AppState.getStagePalette(stageId);
    const unlocked = snapshot.unlockedIds.includes(stageId);
    const availableIds = AppState.getNextAvailableStageIds ? AppState.getNextAvailableStageIds() : ['01'];
    const isNextAvailable = !unlocked && availableIds.includes(stageId);
    const isFocused = AppState.activeStageId === stageId;
    const displayName = this.STAGE_DISPLAY_NAME[stageId] || st.railTitle;
    const techName = this.STAGE_TECH[stageId] || st.langLabel;

    if (!unlocked) {
      const focusRing = isFocused
        ? `<rect x="${p.x - 4}" y="${p.y - 4}" width="${nodeW + 8}" height="${nodeH + 8}" rx="17" fill="none" stroke="${pal.accent}" stroke-width="2" stroke-opacity="0.85"/>`
        : '';

      if (isNextAvailable) {
        const sig = `${AppState.theme}|available|${stageId}|${isFocused}`;
        const markup = `
          ${focusRing}
          <rect x="${p.x}" y="${p.y}" width="${nodeW}" height="${nodeH}" rx="14"
                fill="${c.cardBg}" stroke="${pal.accent}" stroke-width="2.4" stroke-dasharray="7 4"/>
          <rect x="${p.x}" y="${p.y}" width="6" height="${nodeH}" rx="3" fill="${pal.accent}"/>
          <g transform="translate(${p.x + 14}, ${p.y + 12})">
            <rect width="26" height="26" rx="7" fill="${pal.badgeBg}" stroke="${pal.border}" stroke-width="1"/>
            <g transform="translate(2, 2)">
              ${this.getStageIconPaths(stageId, pal.badgeText)}
            </g>
          </g>
          <text x="${p.x + 46}" y="${p.y + 29}" fill="${pal.badgeText}" font-size="12" font-weight="700" font-family="JetBrains Mono, monospace">
            ${this.escXml(`${pal.symbol} Hito ${stageId}`)}
          </text>
          <rect x="${p.x + nodeW - 114}" y="${p.y + 13}" width="104" height="23" rx="6" fill="${c.pillBrandBg}"/>
          <text x="${p.x + nodeW - 62}" y="${p.y + 29}" fill="${c.pillBrandText}" font-size="12" font-weight="700" text-anchor="middle" font-family="JetBrains Mono, monospace">
            Por razonar
          </text>
          <text x="${p.x + 14}" y="${p.y + 58}" fill="${c.textPrimary}" font-size="13" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">
            ${this.escXml(displayName)}
          </text>
          <text x="${p.x + 14}" y="${p.y + 78}" fill="${c.textSecondary}" font-size="12" font-weight="600" font-family="Plus Jakarta Sans, sans-serif">
            ${this.escXml(techName)}
          </text>
          <rect x="${p.x + 12}" y="${p.y + 90}" width="${nodeW - 24}" height="28" rx="7" fill="${c.cardSubBg}"/>
          <text x="${p.x + 20}" y="${p.y + 108}" fill="${c.pillBrandText}" font-size="12" font-weight="600" font-family="Plus Jakarta Sans, sans-serif">
            Clic para analizar y decidir →
          </text>
        `;
        return { unlocked: false, verified: false, status: 'available', sig, markup, accent: pal.accent };
      }

      const sig = `${AppState.theme}|locked|${stageId}|${isFocused}`;
      const markup = `
        ${focusRing}
        <rect x="${p.x}" y="${p.y}" width="${nodeW}" height="${nodeH}" rx="14"
              fill="${c.cardLockedBg}" stroke="${c.cardLockedBorder}" stroke-width="1.6" stroke-dasharray="6 4"/>
        <text x="${p.x + 14}" y="${p.y + 28}" fill="${c.textMuted}" font-size="12" font-weight="700" font-family="JetBrains Mono, monospace">
          ${this.escXml(`${pal.symbol} Hito ${stageId}`)}
        </text>
        <rect x="${p.x + nodeW - 102}" y="${p.y + 13}" width="92" height="22" rx="6" fill="${c.cardSubBg}"/>
        <text x="${p.x + nodeW - 56}" y="${p.y + 28}" fill="${c.textMuted}" font-size="12" font-weight="600" text-anchor="middle" font-family="JetBrains Mono, monospace">
          Bloqueado
        </text>
        <text x="${p.x + 14}" y="${p.y + 56}" fill="${c.textSecondary}" font-size="13" font-weight="700" font-family="Plus Jakarta Sans, sans-serif">
          ${this.escXml(displayName)}
        </text>
        <text x="${p.x + 14}" y="${p.y + 78}" fill="${c.textMuted}" font-size="12" font-weight="600" font-family="Plus Jakarta Sans, sans-serif">
          ${this.escXml(techName)}
        </text>
        <text x="${p.x + 14}" y="${p.y + 108}" fill="${c.textMuted}" font-size="12" font-family="Plus Jakarta Sans, sans-serif">
          Requiere hito previo en flujo
        </text>
      `;
      return { unlocked: false, verified: false, status: 'locked', sig, markup, accent: pal.accent };
    }

    const vState = AppState.getStageVerificationState
      ? AppState.getStageVerificationState(stageId)
      : (AppState.isStageVerified(stageId) ? 'verified' : 'pending');
    const verified = vState === 'verified';
    const hasUnverifiedChanges = vState === 'unverified_changes';
    const isStale = vState === 'stale';
    const needsCorrection = st && st.decisionStatus === 'needs_correction';
    const res = snapshot.evals[stageId];
    const isBottleneck = Boolean(res && res.status === 'bottleneck');
    const isDegraded = Boolean(verified && res && res.status === 'degraded');

    let nodeStatus = verified ? 'healthy' : 'pending';
    let cardFill = c.cardBg;
    let subBg = c.cardSubBg;
    let subText = c.textSecondary;
    let borderColor = pal.border;
    let strokeW = 2.2;
    let pillBg = c.pillBrandBg;
    let pillText = c.pillBrandText;
    let pillLabel = 'Por evaluar';

    if (needsCorrection || isBottleneck) {
      nodeStatus = 'bottleneck';
      cardFill = c.cardBottleneckBg;
      subBg = c.cardSubBottleneckBg;
      subText = c.pillErrorText;
      borderColor = c.edgeBottleneck;
      strokeW = 2.9;
      pillBg = c.pillErrorBg;
      pillText = c.pillErrorText;
      pillLabel = '⚠ Corregir';
    } else if (isStale) {
      nodeStatus = 'stale';
      cardFill = c.cardWarnBg;
      subBg = c.cardSubWarnBg;
      subText = c.pillWarnText;
      borderColor = c.edgeWarn;
      strokeW = 2.6;
      pillBg = c.pillWarnBg;
      pillText = c.pillWarnText;
      pillLabel = '↻ Conflicto';
    } else if (hasUnverifiedChanges) {
      nodeStatus = 'unverified_changes';
      cardFill = c.cardWarnBg;
      subBg = c.cardSubWarnBg;
      subText = c.pillWarnText;
      borderColor = c.edgeWarn;
      strokeW = 2.6;
      pillBg = c.pillWarnBg;
      pillText = c.pillWarnText;
      pillLabel = '↻ Re-evaluar';
    } else if (isDegraded) {
      nodeStatus = 'degraded';
      cardFill = c.cardWarnBg;
      subBg = c.cardSubWarnBg;
      subText = c.pillWarnText;
      borderColor = c.edgeWarn;
      strokeW = 2.6;
      pillBg = c.pillWarnBg;
      pillText = c.pillWarnText;
      pillLabel = `▲ ${res.latencyMs}ms`;
    } else if (verified) {
      nodeStatus = 'healthy';
      pillBg = c.pillHealthyBg;
      pillText = c.pillHealthyText;
      pillLabel = res ? `✓ ${res.latencyMs} ms` : '✓ Lista';
    }

    const focusRing = isFocused
      ? `<rect x="${p.x - 4}" y="${p.y - 4}" width="${nodeW + 8}" height="${nodeH + 8}" rx="17" fill="none" stroke="${borderColor}" stroke-width="2.2" stroke-opacity="0.9"/>`
      : '';

    const paramLine = this.getNodeParamSummary(st);
    const sig = `${AppState.theme}|active|${nodeStatus}|${verified}|${pillLabel}|${paramLine}|${interactive}|${isFocused}`;

    const markup = `
      ${focusRing}
      <rect x="${p.x}" y="${p.y}" width="${nodeW}" height="${nodeH}" rx="14"
            fill="${cardFill}" stroke="${borderColor}" stroke-width="${strokeW}"/>
      <rect x="${p.x}" y="${p.y}" width="6" height="${nodeH}" rx="3" fill="${borderColor}"/>

      <!-- Icono arquitectónico -->
      <g transform="translate(${p.x + 14}, ${p.y + 12})">
        <rect width="26" height="26" rx="7" fill="${pal.badgeBg}" stroke="${pal.border}" stroke-width="1"/>
        <g transform="translate(2, 2)">
          ${this.getStageIconPaths(stageId, pal.badgeText)}
        </g>
      </g>

      <!-- Identificador y estado -->
      <text x="${p.x + 46}" y="${p.y + 29}" fill="${pal.badgeText}" font-size="12" font-weight="700" font-family="JetBrains Mono, monospace">
        ${this.escXml(`${pal.symbol} Hito ${stageId}`)}
      </text>
      <rect x="${p.x + nodeW - 114}" y="${p.y + 13}" width="104" height="23" rx="6" fill="${pillBg}"/>
      <text x="${p.x + nodeW - 62}" y="${p.y + 29}" fill="${pillText}" font-size="12" font-weight="700" text-anchor="middle" font-family="JetBrains Mono, monospace" data-node-pill="${stageId}">
        ${this.escXml(pillLabel)}
      </text>

      <!-- Nombre de etapa y tecnología -->
      <text x="${p.x + 14}" y="${p.y + 57}" fill="${c.textPrimary}" font-size="13" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">
        ${this.escXml(displayName)}
      </text>
      <text x="${p.x + 14}" y="${p.y + 76}" fill="${c.textSecondary}" font-size="12" font-weight="600" font-family="Plus Jakarta Sans, sans-serif">
        ${this.escXml(techName)}
      </text>

      <!-- Parámetros activos en vivo -->
      <rect x="${p.x + 12}" y="${p.y + 89}" width="${nodeW - 24}" height="30" rx="7" fill="${subBg}"/>
      <text x="${p.x + 20}" y="${p.y + 108}" fill="${subText}" font-size="12" font-weight="600" font-family="Plus Jakarta Sans, sans-serif" data-node-params="${stageId}">
        ${this.escXml(paramLine)}
      </text>
    `;

    return { unlocked: true, verified, status: nodeStatus, sig, markup, accent: pal.accent };
  },

  buildLaneInnerMarkup(laneKey, c) {
    const lane = this.LAYOUT.lanes[laneKey];
    const isRt = laneKey === 'rt';
    const fill = isRt ? c.laneRtBg : c.laneBatchBg;
    const stroke = isRt ? c.laneRtBorder : c.laneBatchBorder;
    const textFill = isRt ? c.laneRtText : c.laneBatchText;
    const dashAttr = lane.dashed ? 'stroke-dasharray="7 5"' : '';
    return `
      <rect x="${lane.x}" y="${lane.y}" width="${lane.w}" height="${lane.h}" rx="14"
            fill="${fill}" stroke="${stroke}" stroke-width="1.4" ${dashAttr}/>
      <text x="${lane.x + 16}" y="${lane.y + 23}" fill="${textFill}" font-size="13" font-weight="700" font-family="Plus Jakarta Sans, sans-serif">
        ${this.escXml(lane.title)}
      </text>
    `;
  },

  buildHeaderTexts(snapshot) {
    const configLabel = AppState.getActiveConfigSummaryLabel
      ? AppState.getActiveConfigSummaryLabel()
      : (snapshot.activeBranch ? snapshot.activeBranch.shortName : 'Configuración Base');
    let title = 'Mapa Vertical de Hitos · 0/5 consolidados';
    if (snapshot.isComplete) {
      title = 'Mapa de Hitos Completo · 5/5 consolidados';
    } else if (snapshot.unlockedCount > 0 || snapshot.verifiedCount > 0) {
      title = `Mapa Vertical de Hitos · ${snapshot.verifiedCount}/${snapshot.total} consolidados`;
    }
    const meta = `${configLabel} · ${PipelineSimulator.formatInt(AppState.globalLoadRate)} ev/s`;
    return { title, meta };
  },

  // Construye el SVG completo (usado para montaje inicial, modal zoom y descarga PNG/SVG)
  buildSvgMarkup({ svgId = 'artifact-pipeline-svg', interactive = true, forExport = false } = {}) {
    const c = this.getThemeColors();
    const snapshot = this.computePipelineSnapshot();
    const { W, H, pos } = this.LAYOUT;
    const { title, meta } = this.buildHeaderTexts(snapshot);
    const edges = this.getEdgesDefinition();
    const sizeAttrs = forExport ? `width="${W}" height="${H}"` : '';

    // Máscaras SVG para trazado progresivo stroke-dashoffset en flechas discontinuas (02 ⇢ 03 ⇢ 05)
    const masksMarkup = forExport ? '' : edges.filter(e => e.dashed).map(e => {
      const geom = this.getEdgeGeometry(e);
      return `
        <mask id="${svgId}-mask-${e.id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
          <path data-mask-path="${e.id}" d="${geom.d}" fill="none" stroke="#ffffff" stroke-width="16" stroke-linecap="round"/>
        </mask>
      `;
    }).join('');

    const edgesMarkup = edges.map(edge => {
      const built = this.buildEdgeInnerMarkup(edge, c, snapshot, { svgId, forExport });
      return `
        <g class="artifact-edge ${built.visible ? 'is-drawn' : 'is-hidden'}"
           data-edge="${edge.id}"
           data-edge-dashed="${edge.dashed ? 'true' : 'false'}"
           data-edge-status="${built.status}"
           data-state-sig="${this.escXml(built.sig)}"
           ${built.visible ? '' : 'style="display:none;"'}>
          ${built.markup}
        </g>
      `;
    }).join('');

    const nodesMarkup = CodeTemplates.STAGE_ORDER.map(id => {
      const p = pos[id];
      const st = AppState.stages[id];
      const built = this.buildNodeInnerMarkup(id, c, snapshot, { interactive });
      const cursorStyle = interactive ? `cursor:pointer;--stage-accent:${built.accent};` : `--stage-accent:${built.accent};`;
      const clickAttrs = interactive
        ? `data-action="artifact-node-click" data-stage-id="${id}" tabindex="0" role="button" aria-label="${this.escXml(st.shortTitle)}"`
        : '';
      const cls = `artifact-node ${built.unlocked ? 'is-active' : 'is-locked'} ${built.status === 'bottleneck' ? 'is-bottleneck' : (built.status === 'degraded' ? 'is-degraded' : '')}`;

      return `
        <g class="${cls.trim()}"
           data-artifact-node="${id}"
           data-node-status="${built.status}"
           data-node-verified="${built.verified ? 'true' : 'false'}"
           data-x="${p.x}"
           data-y="${p.y}"
           data-state-sig="${this.escXml(built.sig)}"
           style="${cursorStyle}"
           ${clickAttrs}>
          ${built.markup}
        </g>
      `;
    }).join('');

    const rtLaneStyle = forExport ? `style="opacity:${snapshot.rtLaneActive ? '1' : '0.6'};"` : '';
    const batchLaneStyle = forExport ? `style="opacity:${snapshot.batchLaneActive ? '1' : '0.6'};"` : '';
    const rtLaneCls = `artifact-lane-group ${snapshot.rtLaneActive ? 'is-lane-active' : 'is-lane-idle'}`;
    const batchLaneCls = `artifact-lane-group ${snapshot.batchLaneActive ? 'is-lane-active' : 'is-lane-idle'}`;

    return `
      <svg id="${svgId}" ${sizeAttrs} viewBox="0 0 ${W} ${H}" data-theme="${AppState.theme}" data-unlocked-count="${snapshot.unlockedCount}" data-verified-count="${snapshot.verifiedCount}" data-generating="false" class="w-full h-auto block rounded-xl" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mapa visual vertical de hitos del conocimiento">
        <defs>
          <pattern id="${svgId}-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="${c.gridStroke}" stroke-width="0.7" stroke-opacity="${c.gridOpacity}"/>
          </pattern>
          ${masksMarkup}
        </defs>

        <!-- Lámina base + retícula técnica sutil -->
        <rect data-svg-plate="true" width="${W}" height="${H}" rx="16" fill="${c.bg}" stroke="${snapshot.isComplete ? c.edgeHealthy : c.plateBorder}" stroke-width="${snapshot.isComplete ? '1.8' : '1.2'}"/>
        <rect data-svg-grid-rect="true" x="10" y="48" width="${W - 20}" height="${H - 92}" rx="10" fill="url(#${svgId}-grid)"/>

        <!-- Franja superior sólida -->
        <rect data-svg-header-bg="true" x="2" y="2" width="${W - 4}" height="46" rx="14" fill="${c.bg}"/>
        <text data-svg-header-title="true" x="22" y="32" fill="${c.textPrimary}" font-size="15" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">
          ${this.escXml(title)}
        </text>
        <g data-svg-complete-badge="true" ${snapshot.isComplete ? '' : 'style="display:none;"'}>
          <rect x="372" y="14" width="114" height="24" rx="7" fill="${c.pillHealthyBg}"/>
          <text x="429" y="30" fill="${c.pillHealthyText}" font-size="12" font-weight="700" text-anchor="middle" font-family="JetBrains Mono, monospace">✓ Verificado</text>
        </g>
        <text data-svg-header-meta="true" x="${W - 22}" y="32" fill="${c.textSecondary}" font-size="12" font-weight="600" text-anchor="end" font-family="JetBrains Mono, monospace">
          ${this.escXml(meta)}
        </text>

        <!-- Carriles paralelos Lambda (04 Tiempo Real ∥ 03 HDFS → 05 Batch) -->
        <g data-lane="rt" class="${rtLaneCls}" ${rtLaneStyle}>
          ${this.buildLaneInnerMarkup('rt', c)}
        </g>
        <g data-lane="batch" class="${batchLaneCls}" ${batchLaneStyle}>
          ${this.buildLaneInnerMarkup('batch', c)}
        </g>

        <!-- Conexiones vectoriales progresivas -->
        <g data-svg-edges-layer="true">
          ${edgesMarkup}
        </g>

        <!-- Bloques de hitos del conocimiento -->
        <g data-svg-nodes-layer="true">
          ${nodesMarkup}
        </g>

        <g data-artifact-empty-guide="true" style="display:none;"></g>

        <!-- Franja inferior sólida (Figura/Fondo limpio para pie de lámina) -->
        <rect data-svg-footer-bg="true" x="2" y="${H - 42}" width="${W - 4}" height="40" rx="14" fill="${c.bg}"/>
        <text data-svg-footer-text="true" x="22" y="${H - 18}" fill="${c.textSecondary}" font-size="12" font-family="Plus Jakarta Sans, sans-serif">
          DATAFORGE · Ingesta (01) → Streaming (02) → Tiempo Real (04) ∥ HDFS (03) → Batch (05)
        </text>
      </svg>
    `;
  },

  ensureLiveSvgMounted() {
    const host = document.getElementById('artifact-svg-host');
    if (!host) return null;
    let svg = document.getElementById('artifact-pipeline-svg');
    if (!svg || !host.contains(svg)) {
      host.innerHTML = this.buildSvgMarkup({ svgId: 'artifact-pipeline-svg', interactive: true });
      svg = document.getElementById('artifact-pipeline-svg');
      this._lastEdgeStatus = {};
    }
    return svg;
  },

  // Actualización quirúrgica in-place del SVG montado (sin destruir el nodo <svg>)
  syncLiveSvg({
    pulseStageIds = [],
    verifyStageId = null,
    reforgeStageId = null,
    highlightSaturation = false,
    celebrateComplete = false,
    instant = false,
    skipStageIds = []
  } = {}) {
    const svg = this.ensureLiveSvgMounted();
    if (!svg) return;

    const c = this.getThemeColors();
    const snapshot = this.computePipelineSnapshot();
    const { title, meta } = this.buildHeaderTexts(snapshot);
    const hasAnyUnlocked = snapshot.unlockedCount > 0;
    const reduced = instant || this.prefersReducedMotion();
    const themeChanged = svg.dataset.theme !== AppState.theme;

    svg.dataset.theme = AppState.theme;
    svg.dataset.unlockedCount = String(snapshot.unlockedCount);
    svg.dataset.verifiedCount = String(snapshot.verifiedCount);

    // 1. Placa base, retícula y franjas sólidas de encabezado/pie
    const plate = svg.querySelector('[data-svg-plate]');
    if (plate) {
      plate.setAttribute('fill', c.bg);
      plate.setAttribute('stroke', snapshot.isComplete ? c.edgeHealthy : c.plateBorder);
      plate.setAttribute('stroke-width', snapshot.isComplete ? '1.8' : '1.2');
    }
    const gridPath = svg.querySelector(`#artifact-pipeline-svg-grid path`);
    if (gridPath) {
      gridPath.setAttribute('stroke', c.gridStroke);
      gridPath.setAttribute('stroke-opacity', c.gridOpacity);
    }
    const headerBg = svg.querySelector('[data-svg-header-bg]');
    if (headerBg) headerBg.setAttribute('fill', c.bg);
    const footerBg = svg.querySelector('[data-svg-footer-bg]');
    if (footerBg) footerBg.setAttribute('fill', c.bg);

    const headerTitle = svg.querySelector('[data-svg-header-title]');
    if (headerTitle) {
      headerTitle.setAttribute('fill', c.textPrimary);
      headerTitle.textContent = title;
    }
    const headerMeta = svg.querySelector('[data-svg-header-meta]');
    if (headerMeta) {
      headerMeta.setAttribute('fill', c.textSecondary);
      headerMeta.textContent = meta;
    }
    const footerText = svg.querySelector('[data-svg-footer-text]');
    if (footerText) footerText.setAttribute('fill', c.textSecondary);

    const completeBadge = svg.querySelector('[data-svg-complete-badge]');
    if (completeBadge) {
      completeBadge.style.display = snapshot.isComplete ? '' : 'none';
      const badgeRect = completeBadge.querySelector('rect');
      const badgeText = completeBadge.querySelector('text');
      if (badgeRect) badgeRect.setAttribute('fill', c.pillHealthyBg);
      if (badgeText) badgeText.setAttribute('fill', c.pillHealthyText);
    }

    // 2. Guía de estado inicial (0/5)
    const emptyGuide = svg.querySelector('[data-artifact-empty-guide]');
    if (emptyGuide) {
      emptyGuide.style.display = hasAnyUnlocked ? 'none' : '';
      if (themeChanged || (!hasAnyUnlocked && !emptyGuide.firstElementChild)) {
        this.setSvgContent(emptyGuide, this.buildEmptyGuideInnerMarkup(c));
      }
    }

    // 3. Carriles paralelos (Tiempo Real y HDFS + Batch)
    const rtLane = svg.querySelector('[data-lane="rt"]');
    if (rtLane) {
      rtLane.style.display = hasAnyUnlocked ? '' : 'none';
      rtLane.classList.toggle('is-lane-active', snapshot.rtLaneActive);
      rtLane.classList.toggle('is-lane-idle', !snapshot.rtLaneActive);
      if (themeChanged) this.setSvgContent(rtLane, this.buildLaneInnerMarkup('rt', c));
    }
    const batchLane = svg.querySelector('[data-lane="batch"]');
    if (batchLane) {
      batchLane.style.display = hasAnyUnlocked ? '' : 'none';
      batchLane.classList.toggle('is-lane-active', snapshot.batchLaneActive);
      batchLane.classList.toggle('is-lane-idle', !snapshot.batchLaneActive);
      if (themeChanged) this.setSvgContent(batchLane, this.buildLaneInnerMarkup('batch', c));
    }

    // 4. Conexiones (solo actualiza en sitio las conexiones cuyo estado cambió)
    const skipSet = new Set(skipStageIds || []);
    const edges = this.getEdgesDefinition();
    edges.forEach(edge => {
      if (skipSet.has(edge.target)) return;
      const edgeEl = svg.querySelector(`[data-edge="${edge.id}"]`);
      if (!edgeEl) return;

      const prevStatus = this._lastEdgeStatus[edge.id] || 'hidden';
      const built = this.buildEdgeInnerMarkup(edge, c, snapshot, {
        svgId: 'artifact-pipeline-svg',
        animateDraw: false,
        animateSurge: !reduced && highlightSaturation
      });

      const becameSaturated = (built.status === 'bottleneck' || built.status === 'degraded') && prevStatus !== built.status;
      const needsPatch = edgeEl.dataset.stateSig !== built.sig || (highlightSaturation && (built.status === 'bottleneck' || built.status === 'degraded'));

      edgeEl.style.display = built.visible ? '' : 'none';
      edgeEl.classList.toggle('is-drawn', built.visible);
      edgeEl.classList.toggle('is-hidden', !built.visible);
      edgeEl.dataset.edgeStatus = built.status;
      this._lastEdgeStatus[edge.id] = built.status;

      if (needsPatch) {
        const finalBuilt = (!reduced && (highlightSaturation || becameSaturated))
          ? this.buildEdgeInnerMarkup(edge, c, snapshot, { svgId: 'artifact-pipeline-svg', animateDraw: false, animateSurge: true })
          : built;
        this.setSvgContent(edgeEl, finalBuilt.markup);
        edgeEl.dataset.stateSig = finalBuilt.sig;
      }
    });

    // 5. Bloques de etapa (solo parchea in-place los nodos cuyo estado o parámetros cambiaron)
    CodeTemplates.STAGE_ORDER.forEach(id => {
      if (skipSet.has(id)) return;
      const nodeEl = svg.querySelector(`[data-artifact-node="${id}"]`);
      if (!nodeEl) return;

      const built = this.buildNodeInnerMarkup(id, c, snapshot, { interactive: true });
      nodeEl.style.setProperty('--stage-accent', built.accent);
      nodeEl.dataset.nodeStatus = built.status;
      nodeEl.dataset.nodeVerified = built.verified ? 'true' : 'false';
      nodeEl.classList.toggle('is-active', built.unlocked);
      nodeEl.classList.toggle('is-locked', !built.unlocked);
      nodeEl.classList.toggle('is-bottleneck', built.status === 'bottleneck');
      nodeEl.classList.toggle('is-degraded', built.status === 'degraded');

      if (nodeEl.dataset.stateSig !== built.sig) {
        this.setSvgContent(nodeEl, built.markup);
        nodeEl.dataset.stateSig = built.sig;
      }
    });

    // 6. Pulsos finitos de atención localizada (<= 450 ms, 1 ejecución, omitidos en reduced-motion)
    if (!reduced) {
      if (verifyStageId) {
        this.applySingleShotClass(svg.querySelector(`[data-artifact-node="${verifyStageId}"]`), 'artifact-node-verify-pulse', `verify-${verifyStageId}`, 450);
      }
      if (reforgeStageId) {
        this.applySingleShotClass(svg.querySelector(`[data-artifact-node="${reforgeStageId}"]`), 'artifact-node-reforge-pulse', `reforge-${reforgeStageId}`, 450);
      }
      (pulseStageIds || []).forEach(id => {
        if (!id || id === reforgeStageId || id === verifyStageId) return;
        this.applySingleShotClass(svg.querySelector(`[data-artifact-node="${id}"]`), 'artifact-node-update-pulse', `pulse-${id}`, 420);
      });
      if (celebrateComplete && snapshot.isComplete) {
        this.applySingleShotClass(plate, 'artifact-complete-finish', 'complete-finish', 500);
      }
    }
  },

  applySingleShotClass(el, className, timerKey, durationMs = 440) {
    if (!el) return;
    clearTimeout(this._pulseTimers[timerKey]);
    el.classList.remove(className);
    // Forzar reflow para reiniciar animación de 1 sola ejecución si se vuelve a editar rápido
    void el.getBoundingClientRect();
    el.classList.add(className);
    this._pulseTimers[timerKey] = setTimeout(() => {
      el.classList.remove(className);
      delete this._pulseTimers[timerKey];
    }, durationMs);
  },

  // ============================================================================
  // SECUENCIA DE GENERACIÓN PROGRESIVA DE CAPA (~550 ms) SINCRONIZADA CON EL CHAT
  // ============================================================================
  animateStageGeneration(stageId, { onDone = null, instant = false } = {}) {
    this.cancelPendingAnimations();
    const reduced = instant || this.prefersReducedMotion();

    if (reduced) {
      this.render(null, { instant: true });
      if (typeof onDone === 'function') onDone();
      return;
    }

    const svg = this.ensureLiveSvgMounted();
    if (!svg) {
      this.render(stageId, { instant: true });
      if (typeof onDone === 'function') onDone();
      return;
    }

    this._generatingStageId = stageId;
    svg.dataset.generating = 'true';
    this.setGeneratingStatus(stageId);

    const c = this.getThemeColors();
    const snapshot = this.computePipelineSnapshot();
    const edges = this.getEdgesDefinition();
    const incomingEdges = edges.filter(e => e.target === stageId && snapshot.unlockedIds.includes(e.source));

    // Sincronizar contexto (guía inicial, carriles, otros nodos) manteniendo el nodo nuevo pendiente de materializar
    this.syncLiveSvg({ instant: true, skipStageIds: [stageId] });

    // Paso A (t = 0 ms): Trazado progresivo de flechas SVG entrantes (stroke-dashoffset 380 ms)
    incomingEdges.forEach(edge => {
      const edgeEl = svg.querySelector(`[data-edge="${edge.id}"]`);
      if (!edgeEl) return;

      const built = this.buildEdgeInnerMarkup(edge, c, snapshot, {
        svgId: 'artifact-pipeline-svg',
        animateDraw: true,
        animateSurge: false
      });

      edgeEl.style.display = built.visible ? '' : 'none';
      edgeEl.classList.toggle('is-drawn', built.visible);
      edgeEl.classList.toggle('is-hidden', !built.visible);
      edgeEl.dataset.edgeStatus = built.status;
      edgeEl.dataset.stateSig = built.sig;
      this._lastEdgeStatus[edge.id] = built.status;
      this.setSvgContent(edgeEl, built.markup);

      if (edge.dashed) {
        // En rutas discontinuas (02 ⇢ 03 ⇢ 05) animamos el path sólido de la máscara para conservar stroke-dasharray="7 5"
        const maskPath = svg.querySelector(`[data-mask-path="${edge.id}"]`);
        if (maskPath) {
          let len = 340;
          try { len = Math.max(40, Math.ceil(maskPath.getTotalLength())); } catch (_) {}
          maskPath.classList.remove('artifact-edge-draw-path');
          maskPath.style.setProperty('--edge-len', `${len}`);
          void svg.getBoundingClientRect();
          maskPath.classList.add('artifact-edge-draw-path');
        }
      } else {
        // En rutas continuas (01 → 02, 02 → 04) animamos stroke-dashoffset directo sobre el trazo
        const mainPath = edgeEl.querySelector(`[data-edge-path="${edge.id}"]`);
        if (mainPath) {
          let len = 340;
          try { len = Math.max(40, Math.ceil(mainPath.getTotalLength())); } catch (_) {}
          mainPath.style.setProperty('--edge-len', `${len}`);
        }
      }
    });

    // Paso B (t = 150 ms si hay flecha entrante, 40 ms en Etapa 01): Materialización limpia del bloque (380 ms)
    const nodeDelay = incomingEdges.length > 0 ? 150 : 40;
    this.scheduleTimer(nodeDelay, () => {
      const liveSvg = document.getElementById('artifact-pipeline-svg');
      if (!liveSvg) return;
      const nodeEl = liveSvg.querySelector(`[data-artifact-node="${stageId}"]`);
      if (!nodeEl) return;

      const freshSnap = this.computePipelineSnapshot();
      const freshColors = this.getThemeColors();
      const built = this.buildNodeInnerMarkup(stageId, freshColors, freshSnap, { interactive: true });

      nodeEl.style.setProperty('--stage-accent', built.accent);
      nodeEl.dataset.nodeStatus = built.status;
      nodeEl.dataset.nodeVerified = built.verified ? 'true' : 'false';
      nodeEl.classList.add('is-active');
      nodeEl.classList.remove('is-locked');
      nodeEl.classList.toggle('is-bottleneck', built.status === 'bottleneck');
      nodeEl.classList.toggle('is-degraded', built.status === 'degraded');
      this.setSvgContent(nodeEl, built.markup);
      nodeEl.dataset.stateSig = built.sig;

      nodeEl.classList.remove('artifact-node-materialize');
      void nodeEl.getBoundingClientRect();
      nodeEl.classList.add('artifact-node-materialize');

      this.renderAuxiliaryPanels(freshSnap);
    });

    // Paso C (t = 550 ms): Consolidación limpia, retiro de clases temporales y ocultamiento del indicador
    this.scheduleTimer(550, () => {
      const liveSvg = document.getElementById('artifact-pipeline-svg');
      if (liveSvg) {
        liveSvg.dataset.generating = 'false';
        const nodeEl = liveSvg.querySelector(`[data-artifact-node="${stageId}"]`);
        if (nodeEl) nodeEl.classList.remove('artifact-node-materialize');

        incomingEdges.forEach(edge => {
          const edgeEl = liveSvg.querySelector(`[data-edge="${edge.id}"]`);
          if (edgeEl) {
            const p = edgeEl.querySelector(`[data-edge-path="${edge.id}"]`);
            if (p) {
              p.classList.remove('artifact-edge-draw-path');
              p.style.removeProperty('--edge-len');
              p.removeAttribute('mask');
            }
            const metaG = edgeEl.querySelector(`[data-edge-meta="${edge.id}"]`);
            if (metaG) metaG.classList.remove('artifact-edge-meta-enter');
          }
          const maskPath = liveSvg.querySelector(`[data-mask-path="${edge.id}"]`);
          if (maskPath) {
            maskPath.classList.remove('artifact-edge-draw-path');
            maskPath.style.removeProperty('--edge-len');
          }
        });
      }

      this._generatingStageId = null;
      this.setGeneratingStatus(null);
      this.renderAuxiliaryPanels(this.computePipelineSnapshot());

      if (typeof onDone === 'function') onDone();
    });
  },

  // Resalte de re-forjado tras el golpe de yunque y martillo en "Refinar prompt"
  triggerReforgeHighlight(stageId, affectedDownstream = []) {
    this.render(null, {
      reforgeStageId: stageId,
      pulseStageIds: affectedDownstream || []
    });
  },

  // Renderizado completo del panel lateral (SVG parcheado in-place + selector carga + métricas + banner final)
  render(pulseStageId = null, options = {}) {
    const pulseIds = Array.isArray(options.pulseStageIds)
      ? options.pulseStageIds
      : (pulseStageId ? [pulseStageId] : []);

    this.syncLiveSvg({
      pulseStageIds: pulseIds,
      verifyStageId: options.verifyStageId || null,
      reforgeStageId: options.reforgeStageId || null,
      highlightSaturation: Boolean(options.highlightSaturation),
      celebrateComplete: Boolean(options.celebrateComplete),
      instant: Boolean(options.instant)
    });

    const snapshot = this.computePipelineSnapshot();
    this.renderAuxiliaryPanels(snapshot);
  },

  renderAuxiliaryPanels(snapshot) {
    const branchPill = document.getElementById('artifact-branch-pill');
    const loadSelectorHost = document.getElementById('artifact-load-selector');
    const completeBanner = document.getElementById('artifact-complete-banner');
    const metricsHost = document.getElementById('artifact-live-metrics');
    const collapsedLoadPill = document.getElementById('header-collapsed-load-pill');

    const isComplete = snapshot.isComplete;
    const isAltHyp = Boolean(AppState.isShowingHypothesisInArtifact && AppState.isShowingHypothesisInArtifact());
    const configLabel = AppState.getActiveConfigSummaryLabel ? AppState.getActiveConfigSummaryLabel() : 'Configuración Base';

    if (collapsedLoadPill) {
      const kVal = Math.round((AppState.globalLoadRate || 5000) / 1000);
      collapsedLoadPill.innerText = `Carga: ${kVal}k`;
    }

    if (branchPill) {
      branchPill.innerText = configLabel;
      branchPill.className = isAltHyp
        ? 'text-xs font-mono font-bold px-2 py-0.5 mt-0.5 rounded-md badge-brand inline-block truncate'
        : 'text-xs font-mono theme-text-secondary block truncate';
    }

    // Selector único global de carga (1k – 15k ev/s)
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

    // Métricas agregadas end-to-end
    let maxLatency = 0;
    let latestHdfsGb = 0;
    let anyBottleneck = false;
    let anyDegraded = false;
    let anyStale = false;
    let anyUnverifiedChanges = false;

    snapshot.unlockedIds.forEach(id => {
      const st = AppState.stages[id];
      const ev = snapshot.evals[id];
      if (st && st.staleUpstream) anyStale = true;
      if (st && st.verified && st.unverifiedChanges) anyUnverifiedChanges = true;
      if (ev) {
        if (ev.latencyMs > maxLatency) maxLatency = ev.latencyMs;
        if (id === '03' || latestHdfsGb === 0) latestHdfsGb = ev.hdfsGbPerHour;
        if (AppState.isStageVerified(id)) {
          if (ev.status === 'bottleneck') anyBottleneck = true;
          else if (ev.status === 'degraded') anyDegraded = true;
        }
      }
    });

    const healthHtml = snapshot.unlockedCount === 0
      ? '<span class="px-2 py-0.5 rounded surface-subtle theme-text-secondary font-mono font-bold text-xs">Sin iniciar</span>'
      : (anyBottleneck
        ? '<span class="px-2 py-0.5 rounded badge-error font-mono font-bold text-xs">✕ Cuello de botella</span>'
        : ((anyStale || anyUnverifiedChanges)
          ? '<span class="px-2 py-0.5 rounded badge-warn font-mono font-bold text-xs">↻ Cambios sin verificar</span>'
          : (anyDegraded
            ? '<span class="px-2 py-0.5 rounded badge-warn font-mono font-bold text-xs">▲ Degradado</span>'
            : (snapshot.verifiedCount === 0
              ? '<span class="px-2 py-0.5 rounded badge-brand font-mono font-bold text-xs">○ Pendiente de verificar</span>'
              : '<span class="px-2 py-0.5 rounded badge-success font-mono font-bold text-xs">✓ Saludable</span>'))));

    // Culminación al completar las 5 fases (5/5)
    if (completeBanner) {
      if (isComplete) {
        completeBanner.classList.remove('hidden');
        completeBanner.innerHTML = `
          <div class="p-3.5 rounded-xl badge-success space-y-2.5 animate-attention-once" data-artifact-complete-card="true">
            <div class="flex items-start justify-between gap-2">
              <div class="space-y-0.5">
                <strong class="text-xs font-extrabold block">Artefacto Final Completado · 5/5 Etapas</strong>
                <p class="text-xs leading-snug">Arquitectura Lambda verificada de punta a punta (${PipelineSimulator.formatInt(AppState.globalLoadRate)} ev/s · pico ${maxLatency} ms · ${latestHdfsGb} GB/h HDFS).</p>
              </div>
              <i data-lucide="award" class="w-5 h-5 shrink-0"></i>
            </div>
            <div class="flex items-center gap-2 flex-wrap">
              <button type="button" onclick="openDeliverableModal('master-prompt')" class="btn-brand px-3 py-1.5 text-xs">
                <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
                <span>Prompt Maestro Final</span>
              </button>
              <button id="btn-complete-download-png" type="button" onclick="ArtifactRenderer.downloadImage('png')" class="btn-secondary px-3 py-1.5 text-xs">
                <i data-lucide="image-down" class="w-3.5 h-3.5"></i>
                <span>Descargar PNG</span>
              </button>
              <button id="btn-complete-download-svg" type="button" onclick="ArtifactRenderer.downloadImage('svg')" class="btn-secondary px-3 py-1.5 text-xs">
                <i data-lucide="download" class="w-3.5 h-3.5"></i>
                <span>Descargar SVG</span>
              </button>
              <button id="btn-complete-export-guide" type="button" onclick="openDeliverableModal()" class="btn-primary px-3 py-1.5 text-xs">
                <i data-lucide="package-check" class="w-3.5 h-3.5"></i>
                <span>Exportar Código y Guía</span>
              </button>
              <button type="button" onclick="openArtifactZoomModal()" class="btn-secondary px-2.5 py-1.5 text-xs">
                <i data-lucide="maximize-2" class="w-3.5 h-3.5"></i>
                <span>Ampliar</span>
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
      const s01Ok = AppState.isStageVerified('01');
      const s02Ok = AppState.isStageVerified('02');
      const s03Ok = AppState.isStageVerified('03');
      const s04Ok = AppState.isStageVerified('04');
      const s05Ok = AppState.isStageVerified('05');
      const objChips = [
        { label: '01→02 Streaming tolerante', done: s01Ok && s02Ok },
        { label: '04 Procesamiento tiempo real', done: s04Ok },
        { label: '03 HDFS + 05 Batch histórico', done: s03Ok && s05Ok },
        { label: 'Flujo completo 5/5', done: isComplete }
      ];
      metricsHost.innerHTML = `
        <div class="grid grid-cols-3 gap-2 text-xs">
          <div class="p-2.5 rounded-xl surface-card border theme-border space-y-0.5">
            <span class="theme-text-secondary block">Carga activa</span>
            <strong class="font-mono theme-text-primary block">${PipelineSimulator.formatInt(AppState.globalLoadRate)} ev/s</strong>
          </div>
          <div class="p-2.5 rounded-xl surface-card border theme-border space-y-0.5">
            <span class="theme-text-secondary block">Latencia pico</span>
            <strong class="font-mono theme-text-primary block">${snapshot.unlockedCount > 0 ? `${maxLatency} ms` : '—'}</strong>
          </div>
          <div class="p-2.5 rounded-xl surface-card border theme-border space-y-0.5">
            <span class="theme-text-secondary block">HDFS (x${(AppState.getEffectiveStage ? AppState.getEffectiveStage('03') : AppState.stages['03'])?.params?.hdfsReplication || 3})</span>
            <strong class="font-mono theme-text-primary block">${snapshot.unlockedCount > 0 ? `${latestHdfsGb} GB/h` : '—'}</strong>
          </div>
        </div>
        <div class="p-2.5 rounded-xl surface-1 border theme-border space-y-1.5">
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="font-bold theme-text-primary">Objetivos de la Consigna</span>
            <div>${healthHtml}</div>
          </div>
          <div class="grid grid-cols-2 gap-1.5 text-xs">
            ${objChips.map(o => `
              <span class="px-2 py-1 rounded-lg font-medium truncate ${o.done ? 'badge-success' : 'surface-2 theme-text-secondary border theme-border'}">
                ${o.done ? '✓' : '○'} ${o.label}
              </span>
            `).join('')}
          </div>
        </div>
        <div class="flex items-center justify-between gap-2 flex-wrap pt-0.5 text-xs">
          <div class="flex items-center gap-3 theme-text-secondary">
            <span class="inline-flex items-center gap-1.5"><span class="inline-block w-5 h-0.5 bg-sky-500"></span>Tiempo Real</span>
            <span class="inline-flex items-center gap-1.5"><span class="inline-block w-5 border-t-2 border-dashed border-teal-500"></span>HDFS → Batch</span>
          </div>
          <span class="font-mono theme-text-secondary">${snapshot.verifiedCount}/${snapshot.totalCount} hitos</span>
        </div>
      `;
    }

    // Sincronizar también indicador de peek/fijado y el modal de zoom si está abierto
    this.syncPinIndicator();
    const zoomHost = document.getElementById('artifact-zoom-svg-host');
    const zoomModal = document.getElementById('modal-artifact-zoom');
    if (zoomHost && zoomModal && !zoomModal.classList.contains('hidden')) {
      zoomHost.innerHTML = this.buildSvgMarkup({ svgId: 'artifact-zoom-svg', interactive: false, forExport: true });
    }

    if (window.lucide) lucide.createIcons();
  },

  downloadImage(format = 'png') {
    const svgString = this.buildSvgMarkup({ svgId: 'artifact-export-svg', interactive: false, forExport: true }).trim();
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
    canvas.width = this.LAYOUT.W * 2;
    canvas.height = this.LAYOUT.H * 2;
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
    img.onerror = () => {
      URL.revokeObjectURL(url);
      if (window.showToast) window.showToast('No se pudo renderizar el PNG del artefacto.', 'error');
    };
    img.src = url;
  }
};

window.ArtifactRenderer = ArtifactRenderer;
