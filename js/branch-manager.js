/**
 * DATAFORGE — Gestor de Multiramas / Hipótesis No Destructivas (Máx. 5 ramas)
 * Permite bifurcar desde cualquier etapa con cambios reales de asunciones y código,
 * comparar métricas y código lado a lado frente a Rama A (Base), y eliminar/deshacer.
 */

const BranchManager = {
  selectedPreset: null,
  currentForkStageId: '02',

  // Hipótesis preconfiguradas por etapa con cambios reales en parámetros + código
  STAGE_HYPOTHESES: {
    '01': [
      {
        title: 'Avro binario + LZ4 + 8 productores',
        summary: 'Sustituir JSON por Apache Avro con compresión LZ4 para reducir ancho de banda en picos de 15k ev/s.',
        patch: { producers: '8', format: 'avro', compression: 'lz4', lingerMs: '10', partitionKey: 'device_id' },
        customAssumption: 'Contrato de esquema validado con Schema Registry'
      },
      {
        title: '4 fuentes JSON + Snappy + linger 25 ms',
        summary: 'Mantener JSON legible para depuración académica optimizando lotes de envío en red.',
        patch: { producers: '4', format: 'json', compression: 'snappy', lingerMs: '25', partitionKey: 'user_id' },
        customAssumption: 'Reintentos idempotentes habilitados (enable_idempotence=True)'
      }
    ],
    '02': [
      {
        title: 'Kafka 6 particiones + Replicación x3',
        summary: 'Escalar paralelismo a 6 carriles y 3 réplicas para soportar 15,000 ev/s sin lag ni pérdida de datos.',
        patch: { partitions: '6', replication: '3', consumerGroups: '2_independent', retentionHours: '72' },
        customAssumption: 'min.insync.replicas=2 para escrituras seguras'
      },
      {
        title: 'Alta escala: 12 particiones + retención 6 h',
        summary: 'Maximizar paralelismo horizontal reduciendo ventana de disco para cargas muy intensivas.',
        patch: { partitions: '12', replication: '2', consumerGroups: '2_independent', retentionHours: '6' },
        customAssumption: 'Balanceo cooperativo CooperativeStickyAssignor'
      }
    ],
    '03': [
      {
        title: 'Parquet + Zstandard + compactación 5 min',
        summary: 'Reducir el almacenamiento replicado x3 en DataNodes y evitar archivos pequeños en el NameNode.',
        patch: { hdfsReplication: '3', blockSizeMb: '128', fileFormat: 'parquet', compression: 'zstd', partitionBy: 'fecha', compactionTrigger: '5 minutes' },
        customAssumption: 'Política de compactación nocturna en /data/raw/'
      },
      {
        title: 'Formato ORC + bloques 256 MB + doble partición',
        summary: 'Evaluar Apache ORC particionado por fecha y tipo para consultas analíticas selectivas.',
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

  openBranchModal(stageId = null) {
    if (AppState.branches.length >= AppState.MAX_ACTIVE_BRANCHES) {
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
    this.selectedPreset = null;

    const stage = AppState.stages[targetId];
    const activeCount = AppState.branches.length;

    const countEl = document.getElementById('modal-branch-limit-badge');
    if (countEl) {
      countEl.innerText = `Ramas activas: ${activeCount}/${AppState.MAX_ACTIVE_BRANCHES}`;
      countEl.className = activeCount >= AppState.MAX_ACTIVE_BRANCHES
        ? 'text-xs font-mono font-bold px-2 py-0.5 rounded badge-error'
        : 'text-xs font-mono font-bold px-2 py-0.5 rounded badge-brand';
    }

    const parentEl = document.getElementById('modal-branch-parent-label');
    if (parentEl && stage) {
      parentEl.innerText = stage.shortTitle;
    }

    const suggestionsEl = document.getElementById('branch-suggestions-container');
    if (suggestionsEl) {
      suggestionsEl.innerHTML = '';
      const hyps = this.STAGE_HYPOTHESES[targetId] || this.STAGE_HYPOTHESES['02'];
      hyps.forEach((hyp) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'w-full text-left p-2.5 rounded-xl surface-subtle border theme-border hover:border-brand-500 transition-colors space-y-1 cursor-pointer';
        btn.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold theme-text-primary">${hyp.title}</span>
            <span class="text-xs font-mono px-2 py-0.5 rounded badge-brand shrink-0">Elegir</span>
          </div>
          <p class="text-xs theme-text-secondary leading-snug">${hyp.summary}</p>
        `;
        btn.addEventListener('click', () => {
          const titleIn = document.getElementById('new-branch-title');
          const sumIn = document.getElementById('new-branch-summary');
          const detIn = document.getElementById('new-branch-details');
          if (titleIn) titleIn.value = hyp.title;
          if (sumIn) sumIn.value = hyp.summary;
          if (detIn) detIn.value = hyp.customAssumption || '';
          this.selectedPreset = hyp;
        });
        suggestionsEl.appendChild(btn);
      });
    }

    const titleInput = document.getElementById('new-branch-title');
    const summaryInput = document.getElementById('new-branch-summary');
    const detailsInput = document.getElementById('new-branch-details');
    if (titleInput) titleInput.value = '';
    if (summaryInput) summaryInput.value = '';
    if (detailsInput) detailsInput.value = '';

    if (window.openAccessibleModal) {
      window.openAccessibleModal('modal-branch', 'new-branch-title');
    }
  },

  closeBranchModal() {
    this.selectedPreset = null;
    if (window.closeAccessibleModal) {
      window.closeAccessibleModal('modal-branch');
    }
  },

  submitCreateBranch(title, summary, customAssumption) {
    const cleanTitle = (title || '').trim();
    const cleanSummary = (summary || '').trim();
    if (!cleanTitle || !cleanSummary) {
      if (window.showToast) {
        window.showToast('Completa el título y la descripción de la hipótesis.', 'warning', 'top');
      }
      return false;
    }

    const patch = (this.selectedPreset && this.selectedPreset.title === cleanTitle)
      ? this.selectedPreset.patch
      : AppState.inferParamPatchFromIntent(this.currentForkStageId, `${cleanTitle} ${cleanSummary}`);

    const created = AppState.forkBranch({
      stageId: this.currentForkStageId,
      title: cleanTitle,
      summary: cleanSummary,
      paramPatch: patch,
      customAssumption: (customAssumption || '').trim()
    });

    if (created) {
      this.closeBranchModal();
      return true;
    }
    return false;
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

    // Eliminación fluida no destructiva: activa inmediatamente la notificación efímera de Deshacer (5 s)
    AppState.deleteBranch(target.id);
  },

  // Modal de comparación lado a lado entre Rama A (Base) y la hipótesis activa
  openCompareModal() {
    if (AppState.branches.length < 2) {
      if (window.showToast) {
        window.showToast('Crea al menos una hipótesis alternativa (Bifurcar) para comparar ramas.', 'info', 'top');
      }
      return;
    }

    const comp = AppState.getBranchComparison('branch-a');
    const body = document.getElementById('modal-compare-body');
    const subtitle = document.getElementById('modal-compare-subtitle');
    if (!comp || !body) return;

    if (subtitle) {
      subtitle.innerText = `${comp.base.shortName} vs. ${comp.other.shortName} · Evaluado bajo estrés (${PipelineSimulator.formatInt(comp.evalLoad)} ev/s)`;
    }

    const esc = (s) => String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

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
                <span class="font-semibold theme-text-primary">${esc(cp.label)}:</span>
                <span class="px-1.5 py-0.5 rounded surface-subtle theme-text-secondary line-through">${esc(cp.baseVal)}</span>
                <span class="theme-text-muted">→</span>
                <span class="px-1.5 py-0.5 rounded badge-brand font-semibold">${esc(cp.otherVal)}</span>
              </li>
            `).join('')}
          </ul>`
        : '<p class="text-xs theme-text-secondary">Sin cambios de parámetros en esta etapa.</p>';

      return `
        <article class="p-4 rounded-xl surface-card border theme-border space-y-3">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <h3 class="text-sm font-bold theme-text-primary">${esc(r.title)}</h3>
            <span class="text-xs font-mono px-2 py-0.5 rounded ${r.hasDiff ? 'badge-brand' : 'surface-subtle theme-text-secondary'}">
              ${r.hasDiff ? 'Con diferencias' : 'Idéntica'}
            </span>
          </div>

          ${paramsHtml}

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div class="p-3 rounded-lg surface-subtle border theme-border space-y-2">
              <div class="flex items-center justify-between gap-2">
                <strong class="theme-text-primary">${esc(comp.base.shortName)}</strong>
                ${statusBadge(r.metricsBase.status)}
              </div>
              <div class="grid grid-cols-2 gap-2 font-mono">
                <div><span class="theme-text-secondary block">Latencia RT</span><strong class="theme-text-primary">${r.metricsBase.latencyMs} ms</strong></div>
                <div><span class="theme-text-secondary block">HDFS (x${r.metricsBase.hdfsReplication})</span><strong class="theme-text-primary">${r.metricsBase.hdfsGbPerHour} GB/h</strong></div>
              </div>
              ${r.hasDiff ? `<pre class="code-viewer-mini p-2.5 rounded-lg overflow-x-auto text-xs font-mono">${esc(r.codeBase)}</pre>` : ''}
            </div>

            <div class="p-3 rounded-lg surface-subtle border border-brand-500/60 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <strong class="theme-text-primary">${esc(comp.other.shortName)}</strong>
                ${statusBadge(r.metricsOther.status)}
              </div>
              <div class="grid grid-cols-2 gap-2 font-mono">
                <div><span class="theme-text-secondary block">Latencia RT</span><strong class="theme-text-primary">${r.metricsOther.latencyMs} ms</strong></div>
                <div><span class="theme-text-secondary block">HDFS (x${r.metricsOther.hdfsReplication})</span><strong class="theme-text-primary">${r.metricsOther.hdfsGbPerHour} GB/h</strong></div>
              </div>
              ${r.hasDiff ? `<pre class="code-viewer-mini p-2.5 rounded-lg overflow-x-auto text-xs font-mono">${esc(r.codeOther)}</pre>` : ''}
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
