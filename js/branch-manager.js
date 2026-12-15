/**
 * DATAFORGE — Gestor de Bifurcación Local 1-Clic (Split Card de 1 sola hipótesis)
 * - Popover contextual anclado al botón "Bifurcar etapa" (2 hipótesis listas en 1 clic + Personalizada)
 * - Abre o reemplaza localmente la columna derecha del Split Card (Base vs. 1 Hipótesis)
 * - Cero barras globales de ramas y cero modales de "Comparar"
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
      if (e.target.closest('[data-action="fork-from-stage"]')) return;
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
    const isReplacing = Boolean(AppState.isHypothesisActiveForStage && AppState.isHypothesisActiveForStage(targetId));
    const activeHypTitle = isReplacing && AppState.localHypothesis ? AppState.localHypothesis.title : '';
    const ctaWord = isReplacing ? 'Reemplazar' : 'Abrir';

    pop.innerHTML = `
      <div class="p-3.5 space-y-3 text-xs">
        <div class="flex items-center justify-between gap-2 pb-2 border-b theme-border">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-6 h-6 rounded-md badge-success flex items-center justify-center shrink-0">
              <i data-lucide="git-branch" class="w-3.5 h-3.5"></i>
            </span>
            <div class="min-w-0">
              <strong class="theme-text-primary block truncate">Bifurcar ${this.esc(stage ? stage.shortTitle : `Etapa ${targetId}`)}</strong>
              <span class="theme-text-secondary font-mono">${isReplacing ? '1 hipótesis activa · elegir otra reemplaza la derecha' : 'Vista lado a lado (Base vs. 1 Hipótesis)'}</span>
            </div>
          </div>
          <button type="button" onclick="BranchManager.closeForkPopover()" aria-label="Cerrar opciones de bifurcación" class="modal-close-btn w-7 h-7">
            <i data-lucide="x" class="w-3.5 h-3.5"></i>
          </button>
        </div>

        <div class="space-y-2" data-fork-presets="${targetId}">
          ${presets.map((hyp, idx) => {
            const isCurrent = isReplacing && activeHypTitle === hyp.title;
            return `
              <button
                type="button"
                data-fork-preset-idx="${idx}"
                class="w-full text-left p-2.5 rounded-xl surface-2 border ${isCurrent ? 'border-brand-500' : 'theme-border'} hover:border-brand-500 transition-colors space-y-1 cursor-pointer"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="font-bold theme-text-primary leading-snug">${this.esc(hyp.title)}</span>
                  <span class="px-2 py-0.5 rounded ${isCurrent ? 'badge-success' : 'badge-brand'} font-mono font-bold shrink-0">${isCurrent ? 'Activa' : ctaWord}</span>
                </div>
                <p class="theme-text-secondary leading-snug">${this.esc(hyp.summary)}</p>
              </button>
            `;
          }).join('')}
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
              <button type="submit" class="btn-brand px-3 py-1 text-xs">${isReplacing ? 'Reemplazar hipótesis' : 'Abrir hipótesis'}</button>
            </div>
          </form>
        </div>
      </div>
    `;

    pop.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
    this.positionPopover(pop, this._activeAnchorEl);

    // 1-clic en hipótesis sugerida (abre o reemplaza la hipótesis derecha del Split Card)
    pop.querySelectorAll('[data-fork-preset-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-fork-preset-idx'), 10);
        const hyp = presets[idx];
        if (!hyp) return;
        const created = AppState.forkStageHypothesis({
          stageId: targetId,
          title: hyp.title,
          summary: hyp.summary,
          paramPatch: hyp.patch,
          customAssumption: hyp.customAssumption || ''
        });
        if (created) {
          this.closeForkPopover();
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
        const created = AppState.forkStageHypothesis({
          stageId: targetId,
          title,
          summary: change,
          paramPatch: patch,
          customAssumption: change
        });
        if (created) {
          this.closeForkPopover();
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
  }
};

window.BranchManager = BranchManager;
