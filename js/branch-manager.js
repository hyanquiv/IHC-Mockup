/**
 * DATAFORGE — Gestor de Bifurcación 1-Clic (Popover Inline) y Comparación de Ramas
 * - Popover contextual anclado al botón "Bifurcar etapa" (2 hipótesis listas en 1 clic + Personalizada)
 * - Auto-abre el Artefacto lateral al bifurcar para ver impacto inmediato en mapa y métricas
 * - Comparación lado a lado + eliminación fluida con notificación efímera Deshacer (5 s)
 */

const BranchManager = {
  currentForkStageId: '02',
  _activeAnchorEl: null,
  _boundOutsideListeners: false,

  STAGE_HYPOTHESES: {
    '01': [
      {
        title: 'Avro binario + LZ4 + 8 productores',
        summary: 'Sustituir JSON por Apache Avro con LZ4 para reducir ancho de banda en picos de 15k ev/s.',
        patch: { producers: '8', format: 'avro', compression: 'lz4', lingerMs: '10', partitionKey: 'device_id' },
        customAssumption: 'Contrato de esquema validado con Schema Registry'
      },
      {
        title: '4 fuentes JSON + Snappy + linger 25 ms',
        summary: 'Mantener JSON legible optimizando micro-lotes de red para ráfagas.',
        patch: { producers: '4', format: 'json', compression: 'snappy', lingerMs: '25', partitionKey: 'user_id' },
        customAssumption: 'Reintentos idempotentes habilitados (enable_idempotence=True)'
      }
    ],
    '02': [
      {
        title: 'Kafka 6 particiones + Replicación x3',
        summary: 'Escalar paralelismo a 6 carriles y 3 réplicas para soportar 15,000 ev/s sin lag.',
        patch: { partitions: '6', replication: '3', consumerGroups: '2_independent', retentionHours: '72' },
        customAssumption: 'min.insync.replicas=2 para escrituras seguras'
      },
      {
        title: 'Alta escala: 12 particiones + retención 6 h',
        summary: 'Maximizar paralelismo horizontal reduciendo ventana de disco.',
        patch: { partitions: '12', replication: '2', consumerGroups: '2_independent', retentionHours: '6' },
        customAssumption: 'Balanceo cooperativo CooperativeStickyAssignor'
      }
    ],
    '03': [
      {
        title: 'Parquet + Zstandard + compactación 5 min',
        summary: 'Reducir almacenamiento replicado x3 en DataNodes y evitar archivos pequeños.',
        patch: { hdfsReplication: '3', blockSizeMb: '128', fileFormat: 'parquet', compression: 'zstd', partitionBy: 'fecha', compactionTrigger: '5 minutes' },
        customAssumption: 'Política de compactación nocturna en /data/raw/'
      },
      {
        title: 'Formato ORC + bloques 256 MB + doble partición',
        summary: 'Evaluar Apache ORC particionado por fecha y tipo para consultas selectivas.',
        patch: { hdfsReplication: '3', blockSizeMb: '256', fileFormat: 'orc', compression: 'snappy', partitionBy: 'fecha_tipo', compactionTrigger: '5 minutes' },
        customAssumption: 'Índices Bloom filter habilitados por columna tipo'
      }
    ],
    '04': [
      {
        title: 'Ventana 10 s + Watermark 30 s + 6 tareas',
        summary: 'Mayor tolerancia a eventos retrasados manteniendo latencia estable bajo carga crítica.',
        patch: { windowDuration: '10 seconds', watermark: '30 seconds', outputMode: 'update', shufflePartitions: '6', checkpoint: 'enabled' },
        customAssumption: 'Estado gestionado con RocksDBStateStoreProvider'
      },
      {
        title: 'Alertas rápidas 5 s + modo append + 12 tareas',
        summary: 'Emitir alertas inmutables una sola vez por ventana cerrada con máximo paralelismo.',
        patch: { windowDuration: '5 seconds', watermark: '10 seconds', outputMode: 'append', shufflePartitions: '12', checkpoint: 'enabled' },
        customAssumption: 'Salida secundaria hacia tópico kafka-alertas-criticas'
      }
    ],
    '05': [
      {
        title: 'Spark Batch con AQE + Parquet optimizado',
        summary: 'Activar Adaptive Query Execution para equilibrar particiones sesgadas en reportes históricos.',
        patch: { aqeEnabled: 'true', partitionPruning: 'date_range', writeMode: 'overwrite', outputFormat: 'parquet' },
        customAssumption: 'spark.sql.adaptive.skewJoin.enabled=true'
      },
      {
        title: 'Salida incremental JSON para API de reportes',
        summary: 'Acumular reportes diarios en formato JSON directamente consumible por un panel web.',
        patch: { aqeEnabled: 'true', partitionPruning: 'date_range', writeMode: 'append', outputFormat: 'json' },
        customAssumption: 'Validación automática de nulos antes de publicar /data/gold/'
      }
    ]
  },

  esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },

  ensureOutsideListeners() {
    if (this._boundOutsideListeners) return;
    this._boundOutsideListeners = true;

    document.addEventListener('click', (e) => {
      const pop = document.getElementById('fork-contextual-popover');
      if (!pop || pop.classList.contains('hidden')) return;
      if (pop.contains(e.target)) return;
      if (e.target.closest('[data-action="fork-from-stage"], [data-action="open-fork-modal"]')) return;
      this.closeForkPopover();
    });

    const scroller = document.getElementById('chat-thread-scroll');
    if (scroller) {
      scroller.addEventListener('scroll', () => {
        const pop = document.getElementById('fork-contextual-popover');
        if (pop && !pop.classList.contains('hidden') && this._activeAnchorEl) {
          this.positionPopover(pop, this._activeAnchorEl);
        }
      }, { passive: true });
    }

    window.addEventListener('resize', () => {
      const pop = document.getElementById('fork-contextual-popover');
      if (pop && !pop.classList.contains('hidden') && this._activeAnchorEl) {
        this.positionPopover(pop, this._activeAnchorEl);
      }
    });
  },

  isPopoverOpen() {
    const pop = document.getElementById('fork-contextual-popover');
    return Boolean(pop && !pop.classList.contains('hidden'));
  },

  positionPopover(pop, anchorEl) {
    const margin = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popRect = pop.getBoundingClientRect();
    const popW = Math.min(360, vw - margin * 2);
    const popH = popRect.height || 270;

    let left = Math.round((vw - popW) / 2);
    let top = 80;

    if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
      const a = anchorEl.getBoundingClientRect();
      // Alinear al borde derecho del botón si cabe, si no al borde izquierdo, siempre dentro de viewport
      left = a.right - popW;
      if (left < margin) left = a.left;
      if (left + popW > vw - margin) left = vw - popW - margin;
      if (left < margin) left = margin;

      const spaceBelow = vh - a.bottom - margin;
      const spaceAbove = a.top - margin;
      if (spaceBelow >= popH + 8 || spaceBelow >= spaceAbove) {
        top = Math.min(a.bottom + 8, vh - popH - margin);
      } else {
        top = Math.max(margin, a.top - popH - 8);
      }
    }

    pop.style.width = `${popW}px`;
    pop.style.left = `${Math.round(Math.max(margin, left))}px`;
    pop.style.top = `${Math.round(Math.max(margin, top))}px`;
  },

  openBranchPopover(stageId = null, anchorEl = null) {
    this.ensureOutsideListeners();
    const pop = document.getElementById('fork-contextual-popover');
    if (!pop) return;

    // Si se vuelve a pulsar el mismo botón estando abierto, cerrar (toggle limpio)
    if (!pop.classList.contains('hidden') && anchorEl && this._activeAnchorEl === anchorEl) {
      this.closeForkPopover();
      return;
    }

    if (AppState.branches.length >= AppState.MAX_ACTIVE_BRANCHES) {
      this.closeForkPopover();
      AppState.showEphemeralNotice({
        message: `Alcanzaste el límite de ${AppState.MAX_ACTIVE_BRANCHES} ramas activas; elimina una alternativa para explorar otra.`,
        type: 'warning',
        durationMs: 4000
      });
      return;
    }

    const unlockedIds = AppState.unlockOrder || [];
    const verifiedIds = unlockedIds.filter(id => AppState.isStageVerified(id));
    const targetId = (stageId && AppState.isStageUnlocked(stageId))
      ? stageId
      : (AppState.activeStageId && AppState.isStageUnlocked(AppState.activeStageId)
        ? AppState.activeStageId
        : (verifiedIds[verifiedIds.length - 1] || unlockedIds[unlockedIds.length - 1]));

    if (!targetId) {
      AppState.showEphemeralNotice({
        message: 'Completa y verifica al menos la Etapa 01 antes de bifurcar una hipótesis alternativa.',
        type: 'info',
        durationMs: 4000
      });
      return;
    }

    this.currentForkStageId = targetId;
    this._activeAnchorEl = anchorEl || null;

    const stage = AppState.stages[targetId];
    const presets = this.STAGE_HYPOTHESES[targetId] || this.STAGE_HYPOTHESES['02'];
    const activeCount = AppState.branches.length;

    pop.innerHTML = `
      <div class="p-3.5 space-y-3 text-xs">
        <div class="flex items-center justify-between gap-2 pb-2 border-b theme-border">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-6 h-6 rounded-md badge-success flex items-center justify-center shrink-0">
              <i data-lucide="git-branch" class="w-3.5 h-3.5"></i>
            </span>
            <div class="min-w-0">
              <strong class="theme-text-primary block truncate">Bifurcar ${this.esc(stage ? stage.shortTitle : `Etapa ${targetId}`)}</strong>
              <span class="theme-text-secondary font-mono">${activeCount}/${AppState.MAX_ACTIVE_BRANCHES} ramas · 1 clic sin alterar la base</span>
            </div>
          </div>
          <button type="button" onclick="BranchManager.closeForkPopover()" aria-label="Cerrar opciones de bifurcación" class="modal-close-btn w-7 h-7">
            <i data-lucide="x" class="w-3.5 h-3.5"></i>
          </button>
        </div>

        <div class="space-y-2" data-fork-presets="${targetId}">
          ${presets.map((hyp, idx) => `
            <button
              type="button"
              data-fork-preset-idx="${idx}"
              class="w-full text-left p-2.5 rounded-xl surface-2 border theme-border hover:border-brand-500 transition-colors space-y-1 cursor-pointer"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold theme-text-primary leading-snug">${this.esc(hyp.title)}</span>
                <span class="px-2 py-0.5 rounded badge-brand font-mono font-bold shrink-0">Crear</span>
              </div>
              <p class="theme-text-secondary leading-snug">${this.esc(hyp.summary)}</p>
            </button>
          `).join('')}
        </div>

        <div class="pt-1 border-t theme-border">
          <button
            id="btn-fork-custom-toggle"
            type="button"
            aria-expanded="false"
            class="w-full btn-secondary px-3 py-1.5 text-xs justify-between"
          >
            <span class="inline-flex items-center gap-1.5">
              <i data-lucide="sliders-horizontal" class="w-3.5 h-3.5 text-brand-500"></i>
              <span>Personalizada...</span>
            </span>
            <i data-lucide="chevron-down" id="icon-fork-custom-chevron" class="w-3.5 h-3.5"></i>
          </button>

          <form id="form-fork-custom-inline" class="hidden pt-2.5 space-y-2" novalidate>
            <div class="space-y-1">
              <label for="fork-custom-title" class="font-bold theme-text-primary block">Nombre de la hipótesis *</label>
              <input id="fork-custom-title" type="text" required placeholder="Ej. Zstd + bloques 256 MB" class="w-full theme-input rounded-lg px-2.5 py-1.5 text-xs">
            </div>
            <div class="space-y-1">
              <label for="fork-custom-change" class="font-bold theme-text-primary block">Cambio o parámetro técnico *</label>
              <input id="fork-custom-change" type="text" required placeholder="Ej. 6 particiones y replicación x3" class="w-full theme-input rounded-lg px-2.5 py-1.5 text-xs">
            </div>
            <div class="flex items-center justify-end gap-1.5 pt-1">
              <button type="button" onclick="BranchManager.closeForkPopover()" class="btn-secondary px-2.5 py-1 text-xs">Cancelar</button>
              <button type="submit" class="btn-brand px-3 py-1 text-xs">Crear hipótesis</button>
            </div>
          </form>
        </div>
      </div>
    `;

    pop.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
    this.positionPopover(pop, this._activeAnchorEl);

    // 1-clic en hipótesis sugerida
    pop.querySelectorAll('[data-fork-preset-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-fork-preset-idx'), 10);
        const hyp = presets[idx];
        if (!hyp) return;
        const created = AppState.forkBranch({
          stageId: targetId,
          title: hyp.title,
          summary: hyp.summary,
          paramPatch: hyp.patch,
          customAssumption: hyp.customAssumption || ''
        });
        if (created) {
          this.closeForkPopover();
          if (window.openArtifactPanel) window.openArtifactPanel();
        }
      });
    });

    // Toggle "Personalizada..."
    const toggleBtn = pop.querySelector('#btn-fork-custom-toggle');
    const customForm = pop.querySelector('#form-fork-custom-inline');
    if (toggleBtn && customForm) {
      toggleBtn.addEventListener('click', () => {
        const willOpen = customForm.classList.contains('hidden');
        customForm.classList.toggle('hidden', !willOpen);
        toggleBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        const chev = pop.querySelector('#icon-fork-custom-chevron');
        if (chev) chev.style.transform = willOpen ? 'rotate(180deg)' : 'rotate(0deg)';
        this.positionPopover(pop, this._activeAnchorEl);
        if (willOpen) {
          const inp = pop.querySelector('#fork-custom-title');
          if (inp) inp.focus();
        }
      });

      customForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = (pop.querySelector('#fork-custom-title')?.value || '').trim();
        const change = (pop.querySelector('#fork-custom-change')?.value || '').trim();
        if (!title || !change) {
          AppState.showEphemeralNotice({
            message: 'Indica un nombre y el cambio técnico para crear la hipótesis personalizada.',
            type: 'info',
            durationMs: 4000
          });
          return;
        }
        const patch = AppState.inferParamPatchFromIntent(targetId, `${title} ${change}`);
        const created = AppState.forkBranch({
          stageId: targetId,
          title,
          summary: change,
          paramPatch: patch,
          customAssumption: change
        });
        if (created) {
          this.closeForkPopover();
          if (window.openArtifactPanel) window.openArtifactPanel();
        }
      });
    }
  },

  // Alias retrocompatible
  openBranchModal(stageId = null, anchorEl = null) {
    this.openBranchPopover(stageId, anchorEl);
  },

  closeForkPopover() {
    const pop = document.getElementById('fork-contextual-popover');
    if (pop) {
      pop.classList.add('hidden');
      pop.innerHTML = '';
    }
    this._activeAnchorEl = null;
  },

  closeBranchModal() {
    this.closeForkPopover();
  },

  confirmDeleteActiveBranch(branchId = null) {
    const target = branchId ? AppState.branches.find(b => b.id === branchId) : AppState.getActiveBranch();
    if (!target) return;
    if (target.id === 'branch-a' || AppState.branches.length <= 1) {
      AppState.showEphemeralNotice({
        message: 'La Rama A · Base se conserva como referencia; selecciona una hipótesis alternativa para eliminarla.',
        type: 'info',
        durationMs: 4000
      });
      return;
    }

    AppState.deleteBranch(target.id);
  },

  openCompareModal() {
    if (AppState.branches.length < 2) {
      AppState.showEphemeralNotice({
        message: 'Crea al menos una hipótesis alternativa desde una etapa verificada para comparar código.',
        type: 'info',
        durationMs: 4000
      });
      return;
    }

    const comp = AppState.getBranchComparison('branch-a');
    const body = document.getElementById('modal-compare-body');
    const subtitle = document.getElementById('modal-compare-subtitle');
    if (!comp || !body) return;

    if (subtitle) {
      subtitle.innerText = `${comp.base.shortName} vs. ${comp.other.shortName} · Evaluado bajo estrés (${PipelineSimulator.formatInt(comp.evalLoad)} ev/s)`;
    }

    const statusBadge = (st) => {
      if (st === 'healthy') return '<span class="px-2 py-0.5 rounded badge-success font-mono font-bold text-xs">✓ Saludable</span>';
      if (st === 'degraded') return '<span class="px-2 py-0.5 rounded badge-warn font-mono font-bold text-xs">▲ Degradado</span>';
      return '<span class="px-2 py-0.5 rounded badge-error font-mono font-bold text-xs">✕ Cuello de botella</span>';
    };

    const diffRows = comp.rows.filter(r => r.unlocked || r.hasDiff);
    const html = diffRows.map(r => {
      const paramsHtml = r.changedParams.length > 0
        ? `<ul class="space-y-1 text-xs">
            ${r.changedParams.map(cp => `
              <li class="flex flex-wrap items-center gap-1.5">
                <span class="font-semibold theme-text-primary">${this.esc(cp.label)}:</span>
                <span class="px-1.5 py-0.5 rounded surface-subtle theme-text-secondary line-through">${this.esc(cp.baseVal)}</span>
                <span class="theme-text-muted">→</span>
                <span class="px-1.5 py-0.5 rounded badge-brand font-semibold">${this.esc(cp.otherVal)}</span>
              </li>
            `).join('')}
          </ul>`
        : '<p class="text-xs theme-text-secondary">Sin cambios de parámetros en esta etapa.</p>';

      return `
        <article class="p-4 rounded-xl surface-card border theme-border space-y-3">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <h3 class="text-sm font-bold theme-text-primary">${this.esc(r.title)}</h3>
            <span class="text-xs font-mono px-2 py-0.5 rounded ${r.hasDiff ? 'badge-brand' : 'surface-subtle theme-text-secondary'}">
              ${r.hasDiff ? 'Con diferencias' : 'Idéntica'}
            </span>
          </div>

          ${paramsHtml}

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div class="p-3 rounded-lg surface-subtle border theme-border space-y-2">
              <div class="flex items-center justify-between gap-2">
                <strong class="theme-text-primary">${this.esc(comp.base.shortName)}</strong>
                ${statusBadge(r.metricsBase.status)}
              </div>
              <div class="grid grid-cols-2 gap-2 font-mono">
                <div><span class="theme-text-secondary block">Latencia RT</span><strong class="theme-text-primary">${r.metricsBase.latencyMs} ms</strong></div>
                <div><span class="theme-text-secondary block">HDFS (x${r.metricsBase.hdfsReplication})</span><strong class="theme-text-primary">${r.metricsBase.hdfsGbPerHour} GB/h</strong></div>
              </div>
              ${r.hasDiff ? `<pre class="code-viewer-mini p-2.5 rounded-lg overflow-x-auto text-xs font-mono">${this.esc(r.codeBase)}</pre>` : ''}
            </div>

            <div class="p-3 rounded-lg surface-subtle border border-brand-500/60 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <strong class="theme-text-primary">${this.esc(comp.other.shortName)}</strong>
                ${statusBadge(r.metricsOther.status)}
              </div>
              <div class="grid grid-cols-2 gap-2 font-mono">
                <div><span class="theme-text-secondary block">Latencia RT</span><strong class="theme-text-primary">${r.metricsOther.latencyMs} ms</strong></div>
                <div><span class="theme-text-secondary block">HDFS (x${r.metricsOther.hdfsReplication})</span><strong class="theme-text-primary">${r.metricsOther.hdfsGbPerHour} GB/h</strong></div>
              </div>
              ${r.hasDiff ? `<pre class="code-viewer-mini p-2.5 rounded-lg overflow-x-auto text-xs font-mono">${this.esc(r.codeOther)}</pre>` : ''}
            </div>
          </div>
        </article>
      `;
    }).join('');

    body.innerHTML = html || '<p class="text-xs theme-text-secondary">Aún no hay etapas desbloqueadas para comparar.</p>';
    if (window.openAccessibleModal) {
      window.openAccessibleModal('modal-compare-branches');
    }
  },

  closeCompareModal() {
    if (window.closeAccessibleModal) {
      window.closeAccessibleModal('modal-compare-branches');
    }
  }
};

window.BranchManager = BranchManager;
