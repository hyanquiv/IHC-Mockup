/**
 * DATAFORGE — Interactive Stepwise Code & Assumptions Workbench
 * Basado en Kazemitabaar et al. (ACM UIST 2024): descomposición paso a paso en
 * Tarjetas de Sub-objetivo con 3 bloques sincronizados (Intención · Asunciones · Código Reactivo)
 * y cumplimiento estricto de reglas UX/WCAG 2.1 AA en Modo Oscuro y Modo Claro.
 */

const StepwiseWorkbench = {
  demoTypingEnabled: true,
  demoTypingCursor: 0,
  demoTypingTargetStageId: null,
  _flashTimers: {},

  init() {
    this.bindGlobalDelegation();
    this.subscribeToState();
    this.renderAll();
  },

  esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },

  cleanText(str) {
    return AppState.cleanTextForUser ? AppState.cleanTextForUser(str) : String(str || '');
  },

  subscribeToState() {
    AppState.subscribe((event, payload) => {
      if (
        event === 'scenario_changed' ||
        event === 'stage_unlocked' ||
        event === 'stage_verified' ||
        event === 'stage_reset' ||
        event === 'intent_refined' ||
        event === 'branch_changed' ||
        event === 'branch_created' ||
        event === 'branch_deleted' ||
        event === 'branch_restored' ||
        event === 'mode_changed' ||
        event === 'all_verified' ||
        event === 'theme_changed'
      ) {
        if (event === 'scenario_changed' || event === 'stage_unlocked' || event === 'stage_verified' || event === 'branch_changed' || event === 'branch_created') {
          this.resetGuidedTypingCursor();
        }
        this.renderAll();
        if (event === 'stage_unlocked' && payload && payload.stageId) {
          this.scrollToStageCard(payload.stageId);
        }
        if (event === 'stage_verified' && payload && payload.affectedLines && payload.affectedLines.length > 0) {
          this.flashCodeLines(payload.stageId, payload.affectedLines);
        }
        if (event === 'branch_created' && payload && payload.forkedFromStageId) {
          const st = AppState.stages[payload.forkedFromStageId];
          if (st && st.lastAffectedLines && st.lastAffectedLines.length > 0) {
            this.flashCodeLines(payload.forkedFromStageId, st.lastAffectedLines);
          }
        }
        if (event === 'stage_reset' && payload && payload.stageId) {
          const st = AppState.stages[payload.stageId];
          if (st && st.lastAffectedLines) {
            this.flashCodeLines(payload.stageId, st.lastAffectedLines);
          }
        }
      } else if (event === 'assumption_updated' && payload) {
        this.patchCardAfterAssumptionChange(payload);
      } else if (event === 'load_evaluated' && payload) {
        this.patchCardExecutionOutput(payload.stageId);
        this.renderHeaderAndRailSync();
      } else if (event === 'stage_ui_toggled' || event === 'side_explain_updated') {
        if (payload && payload.stageId) {
          this.rerenderSingleCard(payload.stageId);
        } else {
          this.renderAll();
        }
      } else if (event === 'parallel_choice_changed') {
        this.resetGuidedTypingCursor(true);
        this.renderComposer();
        this.renderLeftRail();
      } else if (event === 'dependency_blocked') {
        this.renderBlockedBanner();
      } else if (event === 'stage_focused' && payload && payload.stageId) {
        this.rerenderSingleCard(payload.stageId);
        this.renderLeftRail();
        this.renderSubbar();
        this.scrollToStageCard(payload.stageId);
      } else if (event === 'composer_updated') {
        this.resetGuidedTypingCursor(true);
        this.renderComposer();
        this.renderLeftRail();
        const input = document.getElementById('input-step-composer');
        if (input) {
          input.scrollIntoView({ behavior: 'smooth', block: 'center' });
          input.focus();
        }
      }
    });
  },

  scrollToStageCard(stageId) {
    setTimeout(() => {
      const card = document.getElementById(`stage-card-${stageId}`);
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, 40);
  },

  // ============================================================================
  // RENDERIZADO GENERAL
  // ============================================================================
  renderAll() {
    this.renderHeaderAndRailSync();
    this.renderSubbar();
    this.renderBlockedBanner();
    this.renderCardsStack();
    this.renderComposer();
    this.syncDemoTypingUI();
    if (window.lucide) lucide.createIcons();
  },

  renderHeaderAndRailSync() {
    const verified = AppState.getVerifiedCount();
    const total = AppState.getTotalStages();

    const pill = document.getElementById('header-progress-pill');
    if (pill) {
      pill.innerText = `${verified}/${total} etapas verificadas`;
      pill.className = verified >= total
        ? 'text-xs font-mono font-bold px-2.5 py-1 rounded-lg badge-success shrink-0'
        : 'text-xs font-mono font-bold px-2.5 py-1 rounded-lg badge-brand shrink-0';
    }

    const railCount = document.getElementById('rail-progress-pill');
    if (railCount) {
      railCount.innerText = `${verified}/${total}`;
      railCount.className = verified >= total
        ? 'text-xs font-mono font-bold px-2 py-0.5 rounded-full badge-success shrink-0'
        : 'text-xs font-mono font-bold px-2 py-0.5 rounded-full badge-brand shrink-0';
    }

    if (window.updateDeliverableButtonCTA) window.updateDeliverableButtonCTA();
    if (window.updateBranchSelectorUI) window.updateBranchSelectorUI();
    if (window.updateDesignerRequirementsBar) window.updateDesignerRequirementsBar();
    this.renderLeftRail();
  },

  // ============================================================================
  // RIEL LATERAL IZQUIERDO COLAPSABLE: MAPA DE SUB-OBJETIVOS + CONTEXTO
  // ============================================================================
  renderLeftRail() {
    const mapEl = document.getElementById('rail-subgoal-map');
    const depEl = document.getElementById('rail-dependency-list');
    const ctxEl = document.getElementById('rail-problem-context-body');
    if (!mapEl) return;

    const available = AppState.getNextAvailableStageIds();

    const renderItem = (id) => {
      const st = AppState.stages[id];
      const pal = AppState.getStagePalette(id);
      const isUnlocked = AppState.isStageUnlocked(id);
      const isVerified = AppState.isStageVerified(id);
      const isStale = Boolean(st && st.staleUpstream);
      const isAvail = !isUnlocked && available.includes(id);
      const isActive = AppState.activeStageId === id && isUnlocked;

      let statusText = 'Bloqueada';
      let statusCls = 'rail-status-locked';
      let statusIcon = 'lock';

      if (isStale) {
        statusText = 'Re-verificar';
        statusCls = 'badge-warn';
        statusIcon = 'refresh-cw';
      } else if (isVerified) {
        statusText = 'Verificada';
        statusCls = 'badge-success';
        statusIcon = 'check';
      } else if (isUnlocked) {
        statusText = 'En edición';
        statusCls = 'badge-brand';
        statusIcon = 'edit-3';
      } else if (isAvail) {
        statusText = 'Lista';
        statusCls = 'badge-brand';
        statusIcon = 'arrow-right';
      }

      return `
        <button
          type="button"
          data-action="rail-open-stage"
          data-stage-id="${id}"
          class="rail-stage-btn w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${isActive ? 'is-active' : ''} ${!isUnlocked && !isAvail ? 'is-locked' : ''}"
          style="border-left: 4px solid ${isUnlocked || isAvail ? pal.accent : 'var(--border-strong)'};"
          aria-current="${isActive ? 'step' : 'false'}"
        >
          <div class="flex items-center gap-2 min-w-0">
            <span class="text-xs font-mono font-bold px-1.5 py-0.5 rounded shrink-0" style="background-color: ${pal.badgeBg}; color: ${pal.badgeText}; border: 1px solid ${pal.border};">
              ${pal.symbol} ${id}
            </span>
            <div class="min-w-0">
              <span class="text-xs font-bold theme-text-primary block truncate">${this.esc(st.railTitle)}</span>
              <span class="text-xs theme-text-secondary block truncate font-mono">${this.esc(st.filename)}</span>
            </div>
          </div>
          <span class="text-xs font-semibold px-2 py-0.5 rounded-md shrink-0 inline-flex items-center gap-1 ${statusCls}">
            <i data-lucide="${statusIcon}" class="w-3 h-3 shrink-0" aria-hidden="true"></i>
            <span>${statusText}</span>
          </span>
        </button>
      `;
    };

    mapEl.innerHTML = `
      <div class="space-y-2">
        ${renderItem('01')}
        <div class="flex justify-center theme-text-muted" aria-hidden="true"><i data-lucide="arrow-down" class="w-3.5 h-3.5"></i></div>
        ${renderItem('02')}
        <div class="flex justify-center theme-text-muted" aria-hidden="true"><i data-lucide="git-fork" class="w-3.5 h-3.5"></i></div>
        <div class="p-2 rounded-xl surface-subtle border theme-border space-y-2">
          <div class="flex items-center justify-between gap-1 px-1">
            <span class="text-xs font-bold theme-text-primary">03 ∥ 04 · En cualquier orden</span>
            <span class="text-xs font-mono theme-text-secondary">Paralelas</span>
          </div>
          ${renderItem('03')}
          ${renderItem('04')}
        </div>
        <div class="flex justify-center theme-text-muted" aria-hidden="true"><i data-lucide="arrow-down" class="w-3.5 h-3.5"></i></div>
        ${renderItem('05')}
      </div>
    `;

    if (depEl) {
      const flows = [
        { from: '01', to: '02', label: '01 → 02 · Ingesta a Kafka', ok: AppState.isStageVerified('01') && AppState.isStageVerified('02') },
        { from: '02', to: '03', label: '02 → 03 · Ruta HDFS', ok: AppState.isStageVerified('02') && AppState.isStageVerified('03') },
        { from: '02', to: '04', label: '02 → 04 · Ruta Tiempo Real', ok: AppState.isStageVerified('02') && AppState.isStageVerified('04') },
        { from: '03', to: '05', label: '03 → 05 · HDFS a Batch', ok: AppState.isStageVerified('03') && AppState.isStageVerified('05') }
      ];
      depEl.innerHTML = flows.map(f => `
        <li class="flex items-center justify-between gap-2 text-xs">
          <span class="theme-text-secondary font-mono">${f.label}</span>
          <span class="px-1.5 py-0.5 rounded font-mono font-bold ${f.ok ? 'badge-success' : 'surface-subtle theme-text-secondary'}">${f.ok ? '✓' : '○'}</span>
        </li>
      `).join('');
    }

    if (ctxEl && AppState.activeScenario) {
      const reqs = AppState.getMandatoryRequirementsStatus();
      ctxEl.innerHTML = `
        <p class="text-xs theme-text-secondary leading-relaxed">${this.esc(AppState.activeScenario.problem_statement || '')}</p>
        <ul class="space-y-1.5 pt-2 border-t theme-border">
          ${reqs.map(r => `
            <li class="flex items-start justify-between gap-2 text-xs">
              <span class="theme-text-primary leading-snug">${this.esc(r.shortLabel)}</span>
              <span class="px-1.5 py-0.5 rounded font-mono font-bold shrink-0 ${r.done ? 'badge-success' : 'surface-subtle theme-text-secondary'}">${r.done ? '✓' : '○'}</span>
            </li>
          `).join('')}
        </ul>
      `;
    }
  },

  // ============================================================================
  // SUB-BARRA CONTEXTUAL DEL WORKBENCH (MIGAS DE PAN + MULTIRAMAS + DESHACER)
  // ============================================================================
  renderSubbar() {
    const crumbsEl = document.getElementById('workbench-step-breadcrumbs');
    const branchActionsEl = document.getElementById('workbench-branch-actions');
    const available = AppState.getNextAvailableStageIds();

    if (crumbsEl) {
      const chip = (id, shortName) => {
        const st = AppState.stages[id];
        const pal = AppState.getStagePalette(id);
        const isUnlocked = AppState.isStageUnlocked(id);
        const isVerified = AppState.isStageVerified(id);
        const isStale = Boolean(st && st.staleUpstream);
        const isAvail = !isUnlocked && available.includes(id);

        let cls = 'step-crumb-locked';
        let mark = '🔒';
        if (isStale) { cls = 'badge-warn'; mark = '↻'; }
        else if (isVerified) { cls = 'badge-success'; mark = '✓'; }
        else if (isUnlocked) { cls = 'badge-brand'; mark = pal.symbol; }
        else if (isAvail) { cls = 'btn-secondary'; mark = '+'; }

        return `
          <button
            type="button"
            data-action="rail-open-stage"
            data-stage-id="${id}"
            class="px-2.5 py-1 rounded-lg text-xs font-mono font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${cls}"
            title="${this.esc(st.shortTitle)}"
          >
            <span aria-hidden="true">${mark}</span>
            <span>${id} ${shortName}</span>
          </button>
        `;
      };

      crumbsEl.innerHTML = `
        <div class="flex items-center gap-1.5 flex-wrap" role="navigation" aria-label="Progreso de etapas del pipeline">
          ${chip('01', 'Ingesta')}
          <span class="theme-text-muted text-xs" aria-hidden="true">→</span>
          ${chip('02', 'Kafka')}
          <span class="theme-text-muted text-xs" aria-hidden="true">→</span>
          <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg surface-subtle border theme-border">
            ${chip('03', 'HDFS')}
            <span class="theme-text-muted text-xs font-mono" aria-hidden="true">∥</span>
            ${chip('04', 'Tiempo Real')}
          </span>
          <span class="theme-text-muted text-xs" aria-hidden="true">→</span>
          ${chip('05', 'Batch')}
        </div>
      `;
    }

    if (branchActionsEl) {
      const activeBranch = AppState.getActiveBranch();
      const canFork = AppState.getUnlockedCount() > 0 && AppState.branches.length < AppState.MAX_ACTIVE_BRANCHES;
      const canCompare = AppState.branches.length >= 2;
      const canDelete = activeBranch && activeBranch.id !== 'branch-a';
      const hasUndo = Boolean(AppState.lastRemovedBranchSnapshot);

      branchActionsEl.innerHTML = `
        <div class="flex items-center gap-1.5 flex-wrap">
          <button
            id="btn-workbench-fork"
            type="button"
            data-action="open-fork-modal"
            class="btn-secondary px-2.5 py-1 text-xs"
            ${!canFork && AppState.branches.length >= AppState.MAX_ACTIVE_BRANCHES ? 'title="Límite de 5 ramas alcanzado"' : 'title="Crear hipótesis alternativa sin alterar Rama A (Base)"'}
          >
            <i data-lucide="git-branch" class="w-3.5 h-3.5 text-emerald-500"></i>
            <span>Bifurcar (${AppState.branches.length}/${AppState.MAX_ACTIVE_BRANCHES})</span>
          </button>

          ${canCompare ? `
            <button
              id="btn-workbench-compare"
              type="button"
              data-action="open-compare-modal"
              class="btn-secondary px-2.5 py-1 text-xs"
              title="Comparar código y métricas contra Rama A (Base)"
            >
              <i data-lucide="columns-2" class="w-3.5 h-3.5 text-brand-500"></i>
              <span>Comparar ramas</span>
            </button>
          ` : ''}

          ${canDelete ? `
            <button
              id="btn-workbench-delete-branch"
              type="button"
              data-action="delete-active-branch"
              class="btn-danger px-2.5 py-1 text-xs"
              title="Podar o eliminar la hipótesis activa"
            >
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              <span>Eliminar rama</span>
            </button>
          ` : ''}

          ${hasUndo ? `
            <button
              id="btn-workbench-undo-branch"
              type="button"
              data-action="undo-remove-branch"
              class="btn-warning px-2.5 py-1 text-xs"
              title="Restaurar la última rama eliminada"
            >
              <i data-lucide="undo-2" class="w-3.5 h-3.5"></i>
              <span>Deshacer (${this.esc(AppState.lastRemovedBranchSnapshot.branch.shortName)})</span>
            </button>
          ` : ''}

          ${AppState.getUnlockedCount() > 0 ? `
            <button
              id="btn-workbench-reset-all"
              type="button"
              onclick="openConfirmResetPipelineModal()"
              class="btn-secondary px-2.5 py-1 text-xs"
              title="Reiniciar todo el diseño a 0/5"
            >
              <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
              <span>Reiniciar</span>
            </button>
          ` : ''}
        </div>
      `;
    }
  },

  renderBlockedBanner() {
    const el = document.getElementById('workbench-blocked-banner');
    if (!el) return;

    if (!AppState.blockedAlert) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }

    el.classList.remove('hidden');
    el.innerHTML = `
      <div class="p-3.5 rounded-xl badge-error flex items-start justify-between gap-3 animate-attention-once" role="alert">
        <div class="flex items-start gap-2.5 min-w-0">
          <i data-lucide="shield-alert" class="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true"></i>
          <div class="space-y-0.5 min-w-0">
            <strong class="text-xs font-bold block">Dependencia requerida antes de la Etapa ${this.esc(AppState.blockedAlert.stageId)}</strong>
            <p class="text-xs leading-relaxed">${this.esc(AppState.blockedAlert.message)}</p>
          </div>
        </div>
        <button type="button" data-action="dismiss-blocked" aria-label="Cerrar aviso" class="btn-secondary px-2 py-1 text-xs shrink-0">
          Entendido
        </button>
      </div>
    `;
    if (window.lucide) lucide.createIcons();
  },

  // ============================================================================
  // PILA VERTICAL DE TARJETAS STEPWISE (BLOQUES A, B y C)
  // ============================================================================
  renderCardsStack() {
    const stackEl = document.getElementById('workbench-cards-stack');
    if (!stackEl) return;

    const unlockedIds = AppState.unlockOrder.filter(id => AppState.isStageUnlocked(id));
    if (unlockedIds.length === 0) {
      stackEl.innerHTML = this.renderStarterWelcomeCard();
      return;
    }

    stackEl.innerHTML = unlockedIds.map(id => this.buildStageCardHtml(id)).join('');
  },

  renderStarterWelcomeCard() {
    const isDes = window.isDesignerMode && window.isDesignerMode();
    return `
      <section class="p-6 rounded-2xl surface-card border theme-border shadow-sm space-y-4" aria-labelledby="starter-heading">
        <div class="flex items-start justify-between gap-4 flex-wrap">
          <div class="space-y-1.5 max-w-2xl">
            <span class="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-2.5 py-0.5 rounded-full badge-brand">
              <i data-lucide="layers" class="w-3.5 h-3.5"></i>
              <span>Flujo paso a paso · 0/5 etapas verificadas</span>
            </span>
            <h2 id="starter-heading" class="text-lg font-extrabold theme-text-primary leading-snug">
              Construye y verifica tu pipeline de Big Data etapa por etapa
            </h2>
            <p class="text-xs theme-text-secondary leading-relaxed">
              En cada etapa revisarás tres bloques sincronizados: tu <strong>intención</strong>, las <strong>asunciones técnicas editables</strong> y el <strong>código real reactivo</strong> con prueba de carga.
            </p>
          </div>
          ${isDes ? `
            <span class="text-xs font-mono px-2.5 py-1 rounded-lg badge-warn shrink-0">
              Vista Evaluador · Alt+T alterna tipeo demo
            </span>
          ` : ''}
        </div>

        <ul class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <li class="p-3 rounded-xl surface-subtle border theme-border space-y-1">
            <strong class="theme-text-primary flex items-center gap-1.5">
              <span class="font-mono badge-brand px-1.5 py-0.5 rounded">1</span>
              <span>Formula el sub-objetivo</span>
            </strong>
            <p class="theme-text-secondary leading-relaxed">Inicia con la Etapa 01 (Ingesta) y continúa con Kafka (02), luego HDFS (03) y Tiempo Real (04) en cualquier orden, y cierra con Batch (05).</p>
          </li>
          <li class="p-3 rounded-xl surface-subtle border theme-border space-y-1">
            <strong class="theme-text-primary flex items-center gap-1.5">
              <span class="font-mono badge-brand px-1.5 py-0.5 rounded">2</span>
              <span>Edita asunciones y mira el código</span>
            </strong>
            <p class="theme-text-secondary leading-relaxed">Cambiar particiones, compresión, replicación o watermark actualiza y resalta al instante las líneas afectadas en Python, Kafka o PySpark.</p>
          </li>
          <li class="p-3 rounded-xl surface-subtle border theme-border space-y-1">
            <strong class="theme-text-primary flex items-center gap-1.5">
              <span class="font-mono badge-brand px-1.5 py-0.5 rounded">3</span>
              <span>Verifica bajo carga real</span>
            </strong>
            <p class="theme-text-secondary leading-relaxed">Prueba escenarios desde 1k hasta 15k ev/s, corrige cuellos de botella en 1 clic o bifurca una hipótesis alternativa sin perder la base.</p>
          </li>
        </ul>
      </section>
    `;
  },

  buildStageCardHtml(stageId) {
    const st = AppState.stages[stageId];
    const pal = AppState.getStagePalette(stageId);
    const isDes = window.isDesignerMode && window.isDesignerMode();
    const isVerified = AppState.isStageVerified(stageId);
    const isStale = Boolean(st.staleUpstream);
    const hasBottleneck = Boolean(st.executionResult && st.executionResult.status === 'bottleneck');

    let statusBadge = `<span class="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full badge-brand inline-flex items-center gap-1"><i data-lucide="edit-3" class="w-3 h-3"></i><span>En edición</span></span>`;
    if (isStale) {
      statusBadge = `<span class="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full badge-warn inline-flex items-center gap-1"><i data-lucide="refresh-cw" class="w-3 h-3"></i><span>Re-verificar</span></span>`;
    } else if (hasBottleneck) {
      statusBadge = `<span class="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full badge-error inline-flex items-center gap-1"><i data-lucide="alert-octagon" class="w-3 h-3"></i><span>Cuello de botella</span></span>`;
    } else if (isVerified) {
      statusBadge = `<span class="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full badge-success inline-flex items-center gap-1"><i data-lucide="check-circle-2" class="w-3 h-3"></i><span>Verificada</span></span>`;
    }

    const staleBannerHtml = isStale ? `
      <div class="px-5 py-3 badge-warn border-x-0 border-t-0 flex items-center justify-between gap-3 flex-wrap animate-attention-once" role="alert" data-stale-banner="${stageId}">
        <div class="flex items-start gap-2 min-w-0">
          <i data-lucide="alert-triangle" class="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true"></i>
          <div class="text-xs leading-snug">
            <strong class="font-bold">Asunción previa modificada — Re-verificar código</strong>
            <span class="block">Cambio en Etapa ${this.esc(st.staleUpstream.sourceStageId)}: ${this.esc(st.staleUpstream.changedSummary)}.</span>
          </div>
        </div>
        <button
          type="button"
          data-action="sync-reverify"
          data-stage-id="${stageId}"
          class="btn-brand px-3 py-1.5 text-xs shrink-0"
        >
          <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
          <span>Sincronizar y re-verificar</span>
        </button>
      </div>
    ` : '';

    return `
      <article
        id="stage-card-${stageId}"
        data-stage-id="${stageId}"
        class="stepwise-card rounded-2xl surface-card border theme-border shadow-sm overflow-hidden ${AppState.activeStageId === stageId ? 'is-focused-card' : ''}"
        style="border-left: 5px solid ${pal.accent};"
      >
        <!-- CABECERA DE TARJETA -->
        <header class="px-5 py-3.5 surface-header border-b theme-border flex items-center justify-between gap-3 flex-wrap">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="text-xs font-mono font-bold px-2 py-1 rounded-lg shrink-0" style="background-color: ${pal.badgeBg}; color: ${pal.badgeText}; border: 1px solid ${pal.border};">
              ${pal.symbol} Etapa ${stageId}
            </span>
            <div class="min-w-0">
              <h2 class="text-sm font-extrabold theme-text-primary leading-snug">${this.esc(st.label)}</h2>
              <p class="text-xs theme-text-secondary truncate">${this.esc(st.roleLabel)} · <span class="font-mono">${this.esc(st.filename)}</span></p>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0 flex-wrap">
            ${statusBadge}
            <button
              type="button"
              data-action="fork-from-stage"
              data-stage-id="${stageId}"
              class="btn-secondary px-2.5 py-1 text-xs"
              title="Crear una hipótesis alternativa partiendo desde la Etapa ${stageId}"
            >
              <i data-lucide="git-branch" class="w-3.5 h-3.5 text-emerald-500"></i>
              <span>Bifurcar</span>
            </button>
            <button
              type="button"
              data-action="reset-stage"
              data-stage-id="${stageId}"
              class="btn-secondary px-2.5 py-1 text-xs"
              title="Restablecer esta etapa a sus asunciones y código originales"
            >
              <i data-lucide="history" class="w-3.5 h-3.5"></i>
              <span>Restablecer etapa</span>
            </button>
            <button
              type="button"
              data-action="toggle-collapse"
              data-stage-id="${stageId}"
              aria-expanded="${st.collapsed ? 'false' : 'true'}"
              aria-label="${st.collapsed ? `Expandir Etapa ${stageId}` : `Contraer Etapa ${stageId}`}"
              class="btn-secondary px-2 py-1 text-xs"
            >
              <i data-lucide="${st.collapsed ? 'chevron-down' : 'chevron-up'}" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </header>

        ${staleBannerHtml}

        ${st.collapsed ? `
          <div class="px-5 py-3 flex items-center justify-between gap-3 flex-wrap text-xs">
            <span class="theme-text-secondary truncate">${this.esc(st.subgoal)}</span>
            ${st.executionResult ? `
              <span class="font-mono theme-text-primary shrink-0">
                ${PipelineSimulator.formatInt(st.executionResult.loadRate)} ev/s · ${st.executionResult.latencyMs} ms · ${st.executionResult.hdfsGbPerHour} GB/h
              </span>
            ` : ''}
          </div>
        ` : `
          <div class="divide-y theme-divide">
            ${this.buildBlockAHtml(st, isDes)}
            ${this.buildBlockBHtml(st)}
            ${this.buildBlockCHtml(st)}
          </div>
        `}
      </article>
    `;
  },

  // ============================================================================
  // BLOQUE A — INTENCIÓN Y SUB-OBJETIVO + REFINAR + SOLO EXPLICAR
  // ============================================================================
  buildBlockAHtml(st, isDes) {
    const guide = st.studentGuide || {};
    const comp = st.refinedComparison;

    const comparisonHtml = comp ? `
      <div class="p-3.5 rounded-xl surface-subtle border border-emerald-500/50 space-y-2.5 animate-attention-once" data-comparison-card="${st.id}">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-xs font-bold theme-text-primary inline-flex items-center gap-1.5">
            <i data-lucide="sparkles" class="w-3.5 h-3.5 text-emerald-500"></i>
            <span>Comparación: Antes vs. Descripción ideal</span>
          </span>
          <span class="text-xs font-mono font-bold px-2 py-0.5 rounded badge-success">Intención refinada</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
          <div class="p-2.5 rounded-lg surface-card border theme-border space-y-1">
            <span class="text-xs font-bold theme-text-secondary block">Antes (ambigua):</span>
            <p class="theme-text-secondary line-through leading-relaxed">"${this.esc(comp.before)}"</p>
          </div>
          <div class="p-2.5 rounded-lg surface-card border border-emerald-500/60 space-y-1">
            <span class="text-xs font-bold theme-text-primary block">Descripción ideal (precisa):</span>
            <p class="theme-text-primary font-medium leading-relaxed">"${this.esc(comp.after)}"</p>
          </div>
        </div>
        <p class="text-xs theme-text-secondary leading-snug">
          <strong class="theme-text-primary">Por qué mejora el código:</strong> ${this.esc(comp.tip)}
        </p>
      </div>
    ` : '';

    const refinePanelHtml = st.refinePanelOpen ? `
      <div class="p-3.5 rounded-xl surface-subtle border border-amber-500/50 space-y-3" data-refine-panel="${st.id}">
        <div class="flex items-center justify-between gap-2">
          <h4 class="text-xs font-bold theme-text-primary">Refinar intención de la Etapa ${st.id}</h4>
          <button type="button" data-action="toggle-refine" data-stage-id="${st.id}" class="btn-secondary px-2 py-0.5 text-xs">Cerrar</button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
          ${(st.redefinePresets || []).map((preset, idx) => `
            <button
              type="button"
              data-action="apply-refine-preset"
              data-stage-id="${st.id}"
              data-preset-idx="${idx}"
              class="btn-secondary btn-multiline p-2.5 text-xs w-full"
            >
              <i data-lucide="wand-2" class="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5"></i>
              <span>${this.esc(preset.label)}</span>
            </button>
          `).join('')}
        </div>
        <form data-form="refine-intent" data-stage-id="${st.id}" class="space-y-1.5" novalidate>
          <label for="input-refine-${st.id}" class="text-xs font-semibold theme-text-primary block">O escribe tu ajuste técnico concreto:</label>
          <div class="flex items-center gap-2">
            <input
              id="input-refine-${st.id}"
              type="text"
              placeholder="Ej. Usar formato Avro con compresión LZ4 y 4 productores..."
              class="flex-1 theme-input rounded-lg px-3 py-2 text-xs"
            >
            <button type="submit" class="btn-warning px-3 py-2 text-xs shrink-0">Aplicar refinamiento</button>
          </div>
          <p id="error-refine-${st.id}" class="hidden text-xs badge-error px-2.5 py-1.5 rounded-lg font-medium" role="alert"></p>
        </form>
      </div>
    ` : '';

    const sideExplainHtml = st.sideExplainOpen ? `
      <div class="p-4 rounded-xl surface-subtle border border-brand-500/50 space-y-3" data-explain-panel="${st.id}">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2">
            <i data-lucide="book-open" class="w-4 h-4 text-brand-500"></i>
            <h4 class="text-xs font-bold theme-text-primary">Explicación conceptual (no modifica tu código ni asunciones)</h4>
          </div>
          <button type="button" data-action="toggle-explain" data-stage-id="${st.id}" class="btn-secondary px-2 py-0.5 text-xs">Cerrar</button>
        </div>

        <div class="space-y-2 text-xs">
          <p class="theme-text-primary leading-relaxed">${this.esc(this.cleanText(guide.what || st.summary))}</p>
          ${guide.analogy ? `<p class="theme-text-secondary italic pl-3 border-l-2 theme-border leading-relaxed">${this.esc(guide.analogy)}</p>` : ''}
          ${guide.connRule ? `<p class="theme-text-secondary leading-relaxed"><strong class="theme-text-primary">Relación en el pipeline:</strong> ${this.esc(this.cleanText(guide.connRule))}</p>` : ''}
        </div>

        ${Array.isArray(guide.glossary) && guide.glossary.length > 0 ? `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
            ${guide.glossary.map(g => `
              <div class="p-2.5 rounded-lg surface-card border theme-border text-xs space-y-0.5">
                <strong class="theme-text-primary block">${this.esc(g.term)}</strong>
                <span class="theme-text-secondary leading-snug block">${this.esc(g.def)}</span>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${st.sideChat.length > 0 ? `
          <div class="space-y-2 pt-2 border-t theme-border" role="log" aria-live="polite">
            ${st.sideChat.map(m => `
              <div class="p-2.5 rounded-lg text-xs leading-relaxed ${m.sender === 'user' ? 'badge-brand' : 'surface-card border theme-border theme-text-primary'}">
                <strong class="block mb-0.5">${m.sender === 'user' ? 'Tu pregunta:' : 'Explicación:'}</strong>
                <span>${this.esc(m.text)}</span>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <form data-form="side-explain" data-stage-id="${st.id}" class="space-y-1.5 pt-1" novalidate>
          <label for="input-explain-${st.id}" class="text-xs font-semibold theme-text-primary block">Haz una consulta conceptual sobre esta etapa:</label>
          <div class="flex items-center gap-2">
            <input
              id="input-explain-${st.id}"
              type="text"
              placeholder="Ej. ¿Por qué conviene usar este parámetro?"
              class="flex-1 theme-input rounded-lg px-3 py-2 text-xs"
            >
            <button type="submit" class="btn-secondary px-3 py-2 text-xs shrink-0">Consultar</button>
          </div>
        </form>
      </div>
    ` : '';

    return `
      <section class="p-5 space-y-3" aria-labelledby="block-a-title-${st.id}">
        <div class="flex items-start justify-between gap-3 flex-wrap">
          <div class="space-y-1 min-w-0 flex-1">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 id="block-a-title-${st.id}" class="text-xs font-bold theme-text-secondary">
                Bloque A · Intención y sub-objetivo
              </h3>
              ${isDes && st.rubricBadge ? `<span class="text-xs font-mono px-2 py-0.5 rounded badge-brand">${this.esc(st.rubricBadge)}</span>` : ''}
            </div>
            <p class="text-sm font-semibold theme-text-primary leading-snug">${this.esc(st.subgoal)}</p>
          </div>

          <div class="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              data-action="toggle-refine"
              data-stage-id="${st.id}"
              aria-expanded="${st.refinePanelOpen ? 'true' : 'false'}"
              class="btn-warning px-3 py-1.5 text-xs"
            >
              <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
              <span>Refinar intención</span>
            </button>
            <button
              type="button"
              data-action="toggle-explain"
              data-stage-id="${st.id}"
              aria-expanded="${st.sideExplainOpen ? 'true' : 'false'}"
              class="btn-secondary px-3 py-1.5 text-xs"
            >
              <i data-lucide="help-circle" class="w-3.5 h-3.5 text-brand-500"></i>
              <span>Solo Explicar</span>
            </button>
          </div>
        </div>

        <!-- Intención actual del estudiante + Entrada/Proceso/Salida escaneable -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
          <div class="lg:col-span-6 p-3 rounded-xl surface-subtle border theme-border space-y-1">
            <span class="font-bold theme-text-secondary block">Tu intención formulada:</span>
            <p class="theme-text-primary leading-relaxed">"${this.esc(st.intentPrompt)}"</p>
          </div>
          <div class="lg:col-span-6 grid grid-cols-3 gap-2">
            <div class="p-2.5 rounded-xl surface-subtle border theme-border space-y-0.5">
              <span class="font-bold theme-text-secondary block">Entrada</span>
              <span class="theme-text-primary leading-snug block">${this.esc(guide.input || 'Flujo previo')}</span>
            </div>
            <div class="p-2.5 rounded-xl surface-subtle border theme-border space-y-0.5">
              <span class="font-bold theme-text-secondary block">Proceso</span>
              <span class="theme-text-primary leading-snug block">${this.esc(guide.process || st.roleLabel)}</span>
            </div>
            <div class="p-2.5 rounded-xl surface-subtle border theme-border space-y-0.5">
              <span class="font-bold theme-text-secondary block">Salida</span>
              <span class="theme-text-primary leading-snug block">${this.esc(guide.output || 'Siguiente etapa')}</span>
            </div>
          </div>
        </div>

        ${isDes && Array.isArray(st.htaVerifications) && st.htaVerifications.length > 0 ? `
          <ul class="flex flex-wrap gap-2 text-xs">
            ${st.htaVerifications.map(v => `<li class="px-2.5 py-1 rounded-lg surface-subtle border theme-border theme-text-secondary font-mono">✓ ${this.esc(v)}</li>`).join('')}
          </ul>
        ` : ''}

        ${comparisonHtml}
        ${refinePanelHtml}
        ${sideExplainHtml}
      </section>
    `;
  },

  // ============================================================================
  // BLOQUE B — ASUNCIONES EDITABLES (CONTROLES DIRECTOS + AGREGAR ASUNCIÓN)
  // ============================================================================
  buildBlockBHtml(st) {
    const schema = CodeTemplates.ASSUMPTION_SCHEMAS[st.id] || [];
    const totalCount = schema.length + (st.customAssumptions || []).length;

    const controlsHtml = schema.map(item => {
      const currentVal = st.params[item.key];
      const fieldId = `assump-${st.id}-${item.key}`;

      if (item.control === 'select') {
        return `
          <div class="p-3 rounded-xl surface-subtle border theme-border space-y-1.5" data-assumption-row="${st.id}-${item.key}">
            <label for="${fieldId}" class="text-xs font-bold theme-text-primary block">${this.esc(item.label)}</label>
            <select
              id="${fieldId}"
              data-assumption-select="true"
              data-stage-id="${st.id}"
              data-param-key="${item.key}"
              class="w-full theme-input rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              ${item.options.map(opt => `
                <option value="${this.esc(opt.value)}" ${String(currentVal) === String(opt.value) ? 'selected' : ''}>${this.esc(opt.label)}</option>
              `).join('')}
            </select>
            <p class="text-xs theme-text-secondary leading-snug">${this.esc(item.help)}</p>
          </div>
        `;
      }

      // Chips directos (selección en 1 clic sin errores de formato)
      return `
        <div class="p-3 rounded-xl surface-subtle border theme-border space-y-2" data-assumption-row="${st.id}-${item.key}">
          <span id="${fieldId}-lbl" class="text-xs font-bold theme-text-primary block">${this.esc(item.label)}</span>
          <div class="flex flex-wrap gap-1.5" role="group" aria-labelledby="${fieldId}-lbl">
            ${item.options.map(opt => {
              const active = String(currentVal) === String(opt.value);
              return `
                <button
                  type="button"
                  data-action="set-assumption-chip"
                  data-stage-id="${st.id}"
                  data-param-key="${item.key}"
                  data-param-value="${this.esc(opt.value)}"
                  aria-pressed="${active ? 'true' : 'false'}"
                  class="assumption-chip px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${active ? 'is-selected' : ''}"
                >
                  ${this.esc(opt.label)}
                </button>
              `;
            }).join('')}
          </div>
          <p class="text-xs theme-text-secondary leading-snug">${this.esc(item.help)}</p>
        </div>
      `;
    }).join('');

    const customListHtml = (st.customAssumptions || []).length > 0 ? `
      <div class="flex flex-wrap gap-2 pt-1" data-custom-assumptions="${st.id}">
        ${st.customAssumptions.map((txt, idx) => `
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg badge-brand text-xs font-medium">
            <span>+ ${this.esc(txt)}</span>
            <button
              type="button"
              data-action="remove-custom-assumption"
              data-stage-id="${st.id}"
              data-custom-idx="${idx}"
              aria-label="Quitar asunción ${this.esc(txt)}"
              class="hover:opacity-75 cursor-pointer font-bold px-1"
            >×</button>
          </span>
        `).join('')}
      </div>
    ` : `<div class="hidden" data-custom-assumptions="${st.id}"></div>`;

    return `
      <section class="p-5 space-y-3" aria-labelledby="block-b-title-${st.id}">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2">
            <h3 id="block-b-title-${st.id}" class="text-xs font-bold theme-text-secondary">
              Bloque B · Asunciones editables (actualizan el código al instante)
            </h3>
            <span class="text-xs font-mono font-bold px-2 py-0.5 rounded badge-brand" data-assump-count="${st.id}">${totalCount} activas</span>
          </div>
          <span class="text-xs theme-text-secondary">Edita cualquier parámetro y observa las líneas resaltadas abajo</span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          ${controlsHtml}
        </div>

        ${customListHtml}

        <form data-form="add-custom-assumption" data-stage-id="${st.id}" class="pt-1 space-y-1.5" novalidate>
          <div class="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <label for="input-custom-assump-${st.id}" class="sr-only">Agregar asunción o parámetro a Etapa ${st.id}</label>
            <input
              id="input-custom-assump-${st.id}"
              type="text"
              placeholder="+ Agregar asunción/parámetro (ej. acks='all', max.poll.records=500)..."
              class="flex-1 min-w-[220px] theme-input rounded-lg px-3 py-1.5 text-xs"
            >
            <button type="submit" class="btn-secondary px-3 py-1.5 text-xs shrink-0">
              <i data-lucide="plus" class="w-3.5 h-3.5"></i>
              <span>Agregar asunción/parámetro</span>
            </button>
          </div>
          <p id="error-custom-assump-${st.id}" class="hidden text-xs badge-error px-2.5 py-1.5 rounded-lg font-medium" role="alert"></p>
        </form>
      </section>
    `;
  },

  // ============================================================================
  // BLOQUE C — CÓDIGO REAL REACTIVO + ESCENARIO DE CARGA + SALIDA VERIFICACIÓN
  // ============================================================================
  buildCodeLinesHtml(stageId) {
    const st = AppState.stages[stageId];
    const upstream = AppState.getUpstreamContext(stageId);
    const gen = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, upstream, []);

    if (st.codeEditMode) {
      const val = st.manualCode !== null ? st.manualCode : gen.rawCode;
      return `
        <textarea
          data-manual-code="${stageId}"
          aria-label="Editor de código de ${this.esc(st.filename)}"
          rows="${Math.max(12, gen.lines.length + 1)}"
          class="code-editor-textarea w-full p-3.5 font-mono text-xs leading-relaxed focus:outline-none"
          spellcheck="false"
        >${this.esc(val)}</textarea>
      `;
    }

    return `
      <div class="code-lines-container py-2.5 font-mono text-xs" role="region" aria-label="Código reactivo ${this.esc(st.filename)}">
        ${gen.lines.map((lineObj, idx) => {
          const lineNum = idx + 1;
          const highlighted = CodeTemplates.highlightLine(lineObj.text, st.language);
          return `
            <div class="code-line flex items-baseline px-3.5 py-0.5" data-stage-code-line="${stageId}-${lineNum}">
              <span class="code-line-num select-none w-8 pr-3 text-right shrink-0">${lineNum}</span>
              <span class="code-line-content flex-1 whitespace-pre">${highlighted}</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
  },

  buildExecutionOutputHtml(st) {
    const res = st.executionResult;
    if (!res) {
      return `
        <div class="p-3.5 rounded-xl surface-subtle border theme-border text-xs theme-text-secondary flex items-center gap-2">
          <i data-lucide="terminal" class="w-4 h-4 text-brand-500 shrink-0"></i>
          <span>Pulsa <strong class="theme-text-primary">Verificar y Ejecutar Etapa</strong> para simular la ejecución de este código y desbloquear la siguiente etapa.</span>
        </div>
      `;
    }

    let statusPill = `<span class="px-2.5 py-0.5 rounded-md badge-success font-mono font-bold text-xs inline-flex items-center gap-1"><i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i><span>✓ Saludable</span></span>`;
    if (res.status === 'bottleneck') {
      statusPill = `<span class="px-2.5 py-0.5 rounded-md badge-error font-mono font-bold text-xs inline-flex items-center gap-1"><i data-lucide="alert-octagon" class="w-3.5 h-3.5"></i><span>✕ Cuello de botella</span></span>`;
    } else if (res.status === 'degraded') {
      statusPill = `<span class="px-2.5 py-0.5 rounded-md badge-warn font-mono font-bold text-xs inline-flex items-center gap-1"><i data-lucide="alert-triangle" class="w-3.5 h-3.5"></i><span>▲ Degradado</span></span>`;
    }

    const bottleneckHtml = (res.issues && res.issues.length > 0) ? `
      <div class="p-3.5 rounded-xl ${res.status === 'bottleneck' ? 'badge-error' : 'badge-warn'} space-y-2.5 animate-attention-once" role="alert">
        <div class="flex items-start gap-2">
          <i data-lucide="${res.status === 'bottleneck' ? 'alert-octagon' : 'alert-triangle'}" class="w-4 h-4 shrink-0 mt-0.5"></i>
          <div class="space-y-1 text-xs">
            <strong class="font-bold block">Diagnóstico en ${PipelineSimulator.formatInt(res.loadRate)} ev/s:</strong>
            <ul class="list-disc pl-4 space-y-0.5 leading-snug">
              ${res.issues.map(msg => `<li>${this.esc(msg)}</li>`).join('')}
            </ul>
          </div>
        </div>
        ${res.optimalFix ? `
          <div class="flex items-center gap-2 flex-wrap pt-1">
            <button
              type="button"
              data-action="apply-optimal-fix"
              data-stage-id="${st.id}"
              class="btn-primary px-3 py-1.5 text-xs"
            >
              <i data-lucide="zap" class="w-3.5 h-3.5"></i>
              <span>${this.esc(res.optimalFix.label)}</span>
            </button>
            <button
              type="button"
              data-action="reset-stage"
              data-stage-id="${st.id}"
              class="btn-secondary px-3 py-1.5 text-xs"
            >
              <i data-lucide="history" class="w-3.5 h-3.5"></i>
              <span>Restablecer etapa</span>
            </button>
          </div>
        ` : ''}
      </div>
    ` : '';

    return `
      <div class="space-y-3" data-exec-panel="${st.id}">
        <!-- Métricas simétricas (etiqueta arriba, valor debajo — Cap. 2 y 3) -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <div class="p-3 rounded-xl surface-subtle border theme-border space-y-0.5">
            <span class="theme-text-secondary block">Registros procesados</span>
            <strong class="text-sm font-mono theme-text-primary block">${PipelineSimulator.formatInt(res.processedPerSec)} ev/s</strong>
            <span class="font-mono theme-text-secondary block">${PipelineSimulator.formatInt(res.processedPerMin)}/min</span>
          </div>
          <div class="p-3 rounded-xl surface-subtle border theme-border space-y-0.5">
            <span class="theme-text-secondary block">Latencia Tiempo Real</span>
            <strong class="text-sm font-mono theme-text-primary block">${res.latencyMs} ms</strong>
            <span class="font-mono theme-text-secondary block">Límite: ${res.slaTargetMs} ms</span>
          </div>
          <div class="p-3 rounded-xl surface-subtle border theme-border space-y-0.5">
            <span class="theme-text-secondary block">HDFS replicado (x${res.hdfsReplication})</span>
            <strong class="text-sm font-mono theme-text-primary block">${res.hdfsGbPerHour} GB/h</strong>
            <span class="font-mono theme-text-secondary block">${res.hdfsMbPerMin} MB/min</span>
          </div>
          <div class="p-3 rounded-xl surface-subtle border theme-border space-y-1.5 flex flex-col justify-between">
            <span class="theme-text-secondary block">Estado operativo</span>
            <div>${statusPill}</div>
          </div>
        </div>

        ${bottleneckHtml}

        <!-- Salida / Vista previa de ejecución -->
        <div class="rounded-xl code-surface border theme-border overflow-hidden">
          <div class="px-3.5 py-2 code-header-surface border-b theme-border flex items-center justify-between gap-2 text-xs">
            <span class="font-mono font-bold code-header-text">${this.esc(res.previewTitle)}</span>
            <span class="font-mono code-muted-text">Ejecutado ${this.esc(res.executedAt)}</span>
          </div>
          <pre class="p-3 font-mono text-xs leading-relaxed overflow-x-auto code-output-text">${this.esc(res.previewLines.join('\n'))}</pre>
        </div>
      </div>
    `;
  },

  buildBlockCHtml(st) {
    const isVerified = AppState.isStageVerified(st.id);

    return `
      <section class="p-5 space-y-3.5" aria-labelledby="block-c-title-${st.id}">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2 flex-wrap">
            <h3 id="block-c-title-${st.id}" class="text-xs font-bold theme-text-secondary">
              Bloque C · Código reactivo y verificación
            </h3>
            <span class="text-xs font-mono font-bold px-2 py-0.5 rounded surface-subtle border theme-border theme-text-primary">
              ${this.esc(st.filename)}
            </span>
            <span class="text-xs font-mono theme-text-secondary">${this.esc(st.langLabel)}</span>
            <span id="code-sync-status-${st.id}" class="text-xs font-mono px-2 py-0.5 rounded badge-success" aria-live="polite">
              ${st.codeEditMode ? 'Edición manual' : 'Sincronizado'}
            </span>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              type="button"
              data-action="toggle-code-edit"
              data-stage-id="${st.id}"
              class="btn-secondary px-2.5 py-1 text-xs"
            >
              <i data-lucide="${st.codeEditMode ? 'eye' : 'code-2'}" class="w-3.5 h-3.5"></i>
              <span>${st.codeEditMode ? 'Ver resaltado' : 'Editar código'}</span>
            </button>
            <button
              type="button"
              data-action="copy-stage-code"
              data-stage-id="${st.id}"
              class="btn-secondary px-2.5 py-1 text-xs"
            >
              <i data-lucide="copy" class="w-3.5 h-3.5"></i>
              <span>Copiar</span>
            </button>
          </div>
        </div>

        <!-- Visor/Editor de código real -->
        <div id="code-box-${st.id}" class="code-surface rounded-xl border theme-border overflow-x-auto">
          ${this.buildCodeLinesHtml(st.id)}
        </div>

        <!-- Barra de Escenario de Carga + CTA Único de Verificación -->
        <div class="p-3 rounded-xl surface-subtle border theme-border flex items-center justify-between gap-3 flex-wrap">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-xs font-bold theme-text-primary inline-flex items-center gap-1.5">
              <i data-lucide="gauge" class="w-4 h-4 text-brand-500"></i>
              <span>Escenario de carga:</span>
            </span>
            <div class="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Escenario de carga para Etapa ${st.id}">
              ${PipelineSimulator.LOAD_PRESETS.map(pr => {
                const active = st.loadRate === pr.rate;
                return `
                  <button
                    type="button"
                    data-action="set-load-rate"
                    data-stage-id="${st.id}"
                    data-rate="${pr.rate}"
                    aria-pressed="${active ? 'true' : 'false'}"
                    class="load-preset-btn px-2.5 py-1 rounded-lg text-xs font-mono font-bold cursor-pointer transition-colors ${active ? 'is-selected' : ''}"
                  >
                    ${pr.shortLabel}
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <button
            type="button"
            data-action="verify-stage"
            data-stage-id="${st.id}"
            class="${isVerified ? 'btn-secondary' : 'btn-brand'} px-4 py-2 text-xs shadow-sm shrink-0"
          >
            <i data-lucide="${isVerified ? 'refresh-cw' : 'play'}" class="w-3.5 h-3.5"></i>
            <span>${isVerified ? 'Re-verificar y Ejecutar Etapa' : 'Verificar y Ejecutar Etapa'}</span>
          </button>
        </div>

        <!-- Panel de Salida / Vista previa de verificación -->
        <div id="exec-output-${st.id}">
          ${this.buildExecutionOutputHtml(st)}
        </div>
      </section>
    `;
  },

  // ============================================================================
  // ACTUALIZACIÓN REACTIVA IN-PLACE (PRESERVA FOCO + FLASH 450 MS EN LÍNEAS)
  // ============================================================================
  patchCardAfterAssumptionChange({ stageId, affectedLines, impactedDownstream }) {
    const st = AppState.stages[stageId];
    if (!st) return;

    // 1. Actualizar estados visuales de chips en Bloque B sin destruir el control enfocado
    const card = document.getElementById(`stage-card-${stageId}`);
    if (card) {
      card.querySelectorAll('[data-action="set-assumption-chip"]').forEach(btn => {
        const key = btn.getAttribute('data-param-key');
        const val = btn.getAttribute('data-param-value');
        const active = String(st.params[key]) === String(val);
        btn.classList.toggle('is-selected', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      card.querySelectorAll('[data-assumption-select="true"]').forEach(sel => {
        const key = sel.getAttribute('data-param-key');
        if (sel.value !== String(st.params[key])) {
          sel.value = String(st.params[key]);
        }
      });

      // Actualizar contador y lista de asunciones personalizadas
      const schema = CodeTemplates.ASSUMPTION_SCHEMAS[stageId] || [];
      const countBadge = card.querySelector(`[data-assump-count="${stageId}"]`);
      if (countBadge) {
        countBadge.innerText = `${schema.length + st.customAssumptions.length} activas`;
      }
      const customWrap = card.querySelector(`[data-custom-assumptions="${stageId}"]`);
      if (customWrap) {
        if (st.customAssumptions.length > 0) {
          customWrap.classList.remove('hidden');
          customWrap.className = 'flex flex-wrap gap-2 pt-1';
          customWrap.innerHTML = st.customAssumptions.map((txt, idx) => `
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg badge-brand text-xs font-medium">
              <span>+ ${this.esc(txt)}</span>
              <button
                type="button"
                data-action="remove-custom-assumption"
                data-stage-id="${stageId}"
                data-custom-idx="${idx}"
                aria-label="Quitar asunción ${this.esc(txt)}"
                class="hover:opacity-75 cursor-pointer font-bold px-1"
              >×</button>
            </span>
          `).join('');
        } else {
          customWrap.classList.add('hidden');
          customWrap.innerHTML = '';
        }
      }
    }

    // 2. Actualizar código real en Bloque C y resaltar líneas afectadas (~450 ms)
    const codeBox = document.getElementById(`code-box-${stageId}`);
    if (codeBox) {
      codeBox.innerHTML = this.buildCodeLinesHtml(stageId);
      this.flashCodeLines(stageId, affectedLines);
    }

    const syncPill = document.getElementById(`code-sync-status-${stageId}`);
    if (syncPill) {
      syncPill.innerText = affectedLines && affectedLines.length > 0
        ? `Líneas actualizadas (${affectedLines.join(', ')})`
        : 'Código actualizado';
      syncPill.className = 'text-xs font-mono px-2 py-0.5 rounded badge-brand';
      clearTimeout(this._flashTimers[`pill-${stageId}`]);
      this._flashTimers[`pill-${stageId}`] = setTimeout(() => {
        if (syncPill) {
          syncPill.innerText = 'Sincronizado';
          syncPill.className = 'text-xs font-mono px-2 py-0.5 rounded badge-success';
        }
      }, 1800);
    }

    // 3. Actualizar métricas si la etapa ya había sido ejecutada
    this.patchCardExecutionOutput(stageId);

    // 4. Si se afectaron etapas posteriores ya verificadas, re-renderizar sus tarjetas con aviso de propagación
    if (Array.isArray(impactedDownstream) && impactedDownstream.length > 0) {
      impactedDownstream.forEach(depId => this.rerenderSingleCard(depId));
    }

    this.renderHeaderAndRailSync();
    this.renderSubbar();
    if (window.lucide) lucide.createIcons();
  },

  patchCardExecutionOutput(stageId) {
    const st = AppState.stages[stageId];
    if (!st) return;

    const card = document.getElementById(`stage-card-${stageId}`);
    if (card) {
      card.querySelectorAll('[data-action="set-load-rate"]').forEach(btn => {
        const rate = parseInt(btn.getAttribute('data-rate'), 10);
        const active = rate === st.loadRate;
        btn.classList.toggle('is-selected', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }

    const outEl = document.getElementById(`exec-output-${stageId}`);
    if (outEl) {
      outEl.innerHTML = this.buildExecutionOutputHtml(st);
      if (window.lucide) lucide.createIcons();
    }
  },

  rerenderSingleCard(stageId) {
    const existing = document.getElementById(`stage-card-${stageId}`);
    if (!existing) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = this.buildStageCardHtml(stageId).trim();
    const fresh = tmp.firstElementChild;
    if (fresh) {
      existing.replaceWith(fresh);
      if (window.lucide) lucide.createIcons();
    }
  },

  flashCodeLines(stageId, lineNumbers) {
    if (!Array.isArray(lineNumbers) || lineNumbers.length === 0) return;
    const key = `lines-${stageId}`;
    clearTimeout(this._flashTimers[key]);

    lineNumbers.forEach(num => {
      const lineEl = document.querySelector(`[data-stage-code-line="${stageId}-${num}"]`);
      if (lineEl) {
        lineEl.classList.remove('code-line-flash');
        void lineEl.offsetWidth;
        lineEl.classList.add('code-line-flash');
      }
    });

    this._flashTimers[key] = setTimeout(() => {
      lineNumbers.forEach(num => {
        const lineEl = document.querySelector(`[data-stage-code-line="${stageId}-${num}"]`);
        if (lineEl) lineEl.classList.remove('code-line-flash');
      });
    }, 480);
  },

  // ============================================================================
  // COMPOSITOR DEL SIGUIENTE PASO (CON 03 ∥ 04 LIBRE + TIPEO GUIADO ALT+T)
  // ============================================================================
  getGuidedComposerInfo() {
    const available = AppState.getNextAvailableStageIds();
    const pendingVal = AppState.getPendingVerificationStageIds();

    if (AppState.getVerifiedCount() >= AppState.getTotalStages()) {
      return { state: 'complete', available: [], targetId: null, prompt: '' };
    }
    if (available.length === 0 && pendingVal.length > 0) {
      return { state: 'awaiting_verification', available: [], waitingStageId: pendingVal[0], targetId: null, prompt: '' };
    }
    if (available.length === 0) {
      return { state: 'all_unlocked', available: [], targetId: null, prompt: '' };
    }

    const targetId = (available.length > 1 && available.includes(AppState.preferredParallelStageId))
      ? AppState.preferredParallelStageId
      : available[0];
    const st = AppState.stages[targetId];
    return {
      state: 'ready',
      available,
      targetId,
      stage: st,
      prompt: st ? st.defaultPrompt : ''
    };
  },

  renderComposer() {
    const section = document.getElementById('workbench-composer-section');
    if (!section) return;

    const info = this.getGuidedComposerInfo();
    const isDes = window.isDesignerMode && window.isDesignerMode();
    const lockedIds = CodeTemplates.STAGE_ORDER.filter(id => !AppState.isStageUnlocked(id) && !info.available.includes(id));

    const lockedPreviewHtml = lockedIds.length > 0 ? `
      <div class="pt-3 border-t theme-border flex items-center justify-between gap-2 flex-wrap">
        <span class="text-xs theme-text-secondary">Próximas etapas (requieren completar dependencias):</span>
        <div class="flex items-center gap-1.5 flex-wrap">
          ${lockedIds.map(id => `
            <button
              type="button"
              data-action="rail-open-stage"
              data-stage-id="${id}"
              class="step-crumb-locked px-2.5 py-1 rounded-lg text-xs font-mono font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              title="Etapa ${id} bloqueada hasta verificar etapas previas"
            >
              <i data-lucide="lock" class="w-3 h-3"></i>
              <span>${id} ${this.esc(AppState.stages[id].railTitle)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    ` : '';

    if (info.state === 'complete') {
      section.innerHTML = `
        <section class="p-5 rounded-2xl surface-card border border-emerald-500/60 shadow-sm flex items-center justify-between gap-4 flex-wrap">
          <div class="flex items-start gap-3">
            <div class="w-10 h-10 rounded-xl badge-success flex items-center justify-center shrink-0">
              <i data-lucide="check-circle-2" class="w-5 h-5"></i>
            </div>
            <div class="space-y-0.5">
              <h2 class="text-sm font-extrabold theme-text-primary">¡Pipeline completo y verificado (5/5)!</h2>
              <p class="text-xs theme-text-secondary leading-relaxed">
                Todas las etapas están verificadas con código real. Puedes exportar el paquete completo, probar carga crítica (15k ev/s) o bifurcar una nueva hipótesis.
              </p>
            </div>
          </div>
          <button type="button" onclick="openDeliverableModal()" class="btn-primary px-4 py-2 text-xs shadow-sm shrink-0">
            <i data-lucide="download" class="w-4 h-4"></i>
            <span>Exportar Código y Guía</span>
          </button>
        </section>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    if (info.state === 'awaiting_verification') {
      const waitSt = AppState.stages[info.waitingStageId];
      section.innerHTML = `
        <section class="p-4 rounded-2xl surface-card border theme-border space-y-3">
          <div class="flex items-center justify-between gap-3 flex-wrap">
            <div class="flex items-center gap-2.5">
              <span class="w-8 h-8 rounded-lg badge-warn flex items-center justify-center shrink-0">
                <i data-lucide="play-circle" class="w-4 h-4"></i>
              </span>
              <div class="text-xs">
                <strong class="theme-text-primary block">Paso pendiente: verifica la Etapa ${this.esc(info.waitingStageId)} (${this.esc(waitSt.railTitle)})</strong>
                <span class="theme-text-secondary">Ejecuta y verifica el código en la tarjeta superior para desbloquear la siguiente etapa.</span>
              </div>
            </div>
            <button type="button" data-action="rail-open-stage" data-stage-id="${info.waitingStageId}" class="btn-secondary px-3 py-1.5 text-xs shrink-0">
              Ir a Etapa ${info.waitingStageId}
            </button>
          </div>
          ${lockedPreviewHtml}
        </section>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    // Estado 'ready': mostrar compositor para la siguiente etapa (con selector 03 ∥ 04 si ambas están disponibles)
    const st = info.stage;
    const pal = AppState.getStagePalette(info.targetId);
    const isParallel = info.available.length > 1;

    const parallelSelectorHtml = isParallel ? `
      <div class="p-3 rounded-xl surface-subtle border theme-border space-y-2">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-xs font-bold theme-text-primary">Bifurcación habilitada: elige el orden entre 03 (HDFS) y 04 (Tiempo Real)</span>
          <span class="text-xs font-mono theme-text-secondary">En cualquier orden</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2" role="group" aria-label="Elegir etapa paralela 03 o 04">
          ${info.available.map(id => {
            const optSt = AppState.stages[id];
            const optPal = AppState.getStagePalette(id);
            const active = info.targetId === id;
            return `
              <button
                type="button"
                data-action="choose-parallel-stage"
                data-stage-id="${id}"
                aria-pressed="${active ? 'true' : 'false'}"
                class="parallel-choice-btn p-2.5 rounded-xl text-left text-xs cursor-pointer transition-colors flex items-center justify-between gap-2 ${active ? 'is-active' : ''}"
              >
                <span class="font-bold">${optPal.symbol} ${this.esc(optSt.shortTitle)}</span>
                <span class="font-mono text-xs">${active ? 'Seleccionada' : 'Elegir'}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    ` : '';

    const placeholderText = isDes && this.demoTypingEnabled
      ? `Presiona cualquier tecla para redactar la intención de Etapa ${info.targetId} (Alt+T alterna)...`
      : `Describe tu intención para la Etapa ${info.targetId} (${st.railTitle})...`;

    section.innerHTML = `
      <section class="p-5 rounded-2xl surface-card border theme-border shadow-sm space-y-3.5" aria-labelledby="composer-heading">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2">
            <span class="text-xs font-mono font-bold px-2 py-0.5 rounded-lg" style="background-color: ${pal.badgeBg}; color: ${pal.badgeText}; border: 1px solid ${pal.border};">
              ${pal.symbol} Siguiente: Etapa ${info.targetId}
            </span>
            <h2 id="composer-heading" class="text-sm font-extrabold theme-text-primary">${this.esc(st.label)}</h2>
          </div>
          <span class="text-xs font-mono theme-text-secondary">${this.esc(st.filename)}</span>
        </div>

        ${parallelSelectorHtml}

        <div class="p-3 rounded-xl surface-subtle border theme-border flex items-center justify-between gap-3 flex-wrap">
          <div class="space-y-0.5 min-w-0 flex-1">
            <span class="text-xs font-bold theme-text-secondary block">Propuesta inicial sugerida:</span>
            <p class="text-xs theme-text-primary italic leading-relaxed">"${this.esc(info.prompt)}"</p>
          </div>
          <button
            id="btn-quick-create-stage"
            type="button"
            data-action="quick-unlock-stage"
            data-stage-id="${info.targetId}"
            class="btn-brand px-4 py-2 text-xs shadow-sm shrink-0"
          >
            <i data-lucide="plus-circle" class="w-4 h-4"></i>
            <span>Crear Etapa ${info.targetId}</span>
          </button>
        </div>

        <form id="form-step-composer" data-stage-id="${info.targetId}" class="space-y-1.5" novalidate>
          <label for="input-step-composer" class="text-xs font-semibold theme-text-secondary block">
            O formula tu propia intención para esta etapa:
          </label>
          <div id="composer-input-wrapper" class="flex items-center gap-2 theme-input rounded-xl p-1.5">
            <input
              id="input-step-composer"
              type="text"
              autocomplete="off"
              placeholder="${this.esc(placeholderText)}"
              class="flex-1 bg-transparent text-xs px-2 py-1 focus:outline-none"
            >
            <button
              id="btn-submit-step-composer"
              type="submit"
              class="btn-secondary px-3 py-1.5 text-xs shrink-0"
            >
              <i data-lucide="send" class="w-3.5 h-3.5"></i>
              <span>Generar etapa</span>
            </button>
          </div>
          <p id="error-step-composer" class="hidden text-xs badge-error px-2.5 py-1.5 rounded-lg font-medium" role="alert"></p>
        </form>

        ${lockedPreviewHtml}
      </section>
    `;

    this.bindComposerInputEvents();
    if (window.lucide) lucide.createIcons();
  },

  // ============================================================================
  // TIPEO GUIADO SILENCIOSO EN INDEX.HTML / DEMO TOGGLE EN DESIGNER.HTML (ALT+T)
  // ============================================================================
  resetGuidedTypingCursor(clearInput = false) {
    this.demoTypingCursor = 0;
    this.demoTypingTargetStageId = null;
    if (clearInput) {
      const inp = document.getElementById('input-step-composer');
      if (inp) inp.value = '';
    }
  },

  toggleDemoTyping() {
    const isDes = window.isDesignerMode && window.isDesignerMode();
    this.demoTypingEnabled = !this.demoTypingEnabled;
    this.resetGuidedTypingCursor(false);
    this.syncDemoTypingUI();
    if (window.showToast) {
      window.showToast(
        isDes
          ? (this.demoTypingEnabled ? 'Tipeo demo ON (Alt+T): presiona teclas para redactar el paso.' : 'Tipeo demo OFF: escritura libre activada.')
          : (this.demoTypingEnabled ? 'Escritura asistida activada.' : 'Escritura libre activada.'),
        'info',
        'top'
      );
    }
  },

  syncDemoTypingUI() {
    const btn = document.getElementById('btn-toggle-demo-typing');
    const lbl = document.getElementById('label-demo-typing');
    if (btn) {
      btn.setAttribute('aria-pressed', this.demoTypingEnabled ? 'true' : 'false');
      btn.classList.toggle('is-on', this.demoTypingEnabled);
    }
    if (lbl) {
      lbl.innerText = this.demoTypingEnabled ? 'Tipeo demo: ON' : 'Tipeo demo: OFF';
    }
  },

  bindComposerInputEvents() {
    const input = document.getElementById('input-step-composer');
    const form = document.getElementById('form-step-composer');
    const errorEl = document.getElementById('error-step-composer');
    const wrapper = document.getElementById('composer-input-wrapper');
    const submitBtn = document.getElementById('btn-submit-step-composer');
    if (!input || !form) return;

    const syncBtn = () => {
      if (!submitBtn) return;
      const hasVal = input.value.trim().length > 0;
      submitBtn.className = `${hasVal ? 'btn-brand' : 'btn-secondary'} px-3 py-1.5 text-xs shrink-0`;
    };

    input.addEventListener('input', () => {
      if (wrapper) wrapper.classList.remove('input-error-active');
      if (errorEl) errorEl.classList.add('hidden');
      const info = this.getGuidedComposerInfo();
      if (info.state === 'ready' && info.prompt.startsWith(input.value)) {
        this.demoTypingTargetStageId = info.targetId;
        this.demoTypingCursor = input.value.length;
      } else {
        this.demoTypingCursor = input.value.length;
      }
      syncBtn();
    });

    input.addEventListener('keydown', (e) => {
      if (!this.demoTypingEnabled) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const info = this.getGuidedComposerInfo();
      if (info.state !== 'ready' || !info.prompt) return;

      if (e.key === 'Enter') {
        e.preventDefault();
        const cur = input.value;
        const isPartial = info.prompt.startsWith(cur) && cur.length < info.prompt.length;
        if (cur.trim().length === 0 || isPartial) {
          input.value = info.prompt;
          this.demoTypingTargetStageId = info.targetId;
          this.demoTypingCursor = info.prompt.length;
          syncBtn();
        }
        AppState.unlockStageWithPrompt(info.targetId, input.value);
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Tab' || e.key === 'Escape' || e.key.startsWith('Arrow')) {
        return;
      }

      if (e.key.length === 1) {
        e.preventDefault();
        if (this.demoTypingTargetStageId !== info.targetId) {
          this.demoTypingTargetStageId = info.targetId;
          this.demoTypingCursor = 0;
          input.value = '';
        }
        const chunk = 4;
        this.demoTypingCursor = Math.min(info.prompt.length, this.demoTypingCursor + chunk);
        input.value = info.prompt.slice(0, this.demoTypingCursor);
        syncBtn();
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const stageId = form.getAttribute('data-stage-id');
      const text = input.value.trim();
      if (!text) {
        if (wrapper) {
          wrapper.classList.remove('input-error-active');
          void wrapper.offsetWidth;
          wrapper.classList.add('input-error-active');
        }
        if (errorEl) {
          errorEl.innerText = 'Escribe una breve intención o pulsa "Crear Etapa" arriba.';
          errorEl.classList.remove('hidden');
        }
        input.focus();
        return;
      }
      AppState.unlockStageWithPrompt(stageId, text);
    });
  },

  // ============================================================================
  // DELEGACIÓN GLOBAL DE EVENTOS DEL WORKBENCH (CLICS, SELECTS, FORMULARIOS)
  // ============================================================================
  bindGlobalDelegation() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;

      const action = btn.getAttribute('data-action');
      const stageId = btn.getAttribute('data-stage-id');

      if (action === 'rail-open-stage') {
        AppState.attemptOpenStage(stageId);
      } else if (action === 'dismiss-blocked') {
        AppState.blockedAlert = null;
        this.renderBlockedBanner();
      } else if (action === 'choose-parallel-stage') {
        AppState.setPreferredParallelStage(stageId);
      } else if (action === 'quick-unlock-stage') {
        const st = AppState.stages[stageId];
        AppState.unlockStageWithPrompt(stageId, st ? st.defaultPrompt : '');
      } else if (action === 'set-assumption-chip') {
        const key = btn.getAttribute('data-param-key');
        const val = btn.getAttribute('data-param-value');
        AppState.updateStageAssumption(stageId, key, val);
      } else if (action === 'remove-custom-assumption') {
        const idx = parseInt(btn.getAttribute('data-custom-idx'), 10);
        AppState.removeCustomAssumption(stageId, idx);
      } else if (action === 'set-load-rate') {
        const rate = parseInt(btn.getAttribute('data-rate'), 10);
        AppState.setStageLoadRate(stageId, rate);
      } else if (action === 'verify-stage') {
        AppState.verifyAndExecuteStage(stageId);
      } else if (action === 'apply-optimal-fix') {
        AppState.applyOptimalBottleneckFix(stageId);
      } else if (action === 'sync-reverify') {
        AppState.syncAndReverifyStage(stageId);
      } else if (action === 'toggle-refine') {
        AppState.toggleRefinePanel(stageId);
      } else if (action === 'apply-refine-preset') {
        const idx = parseInt(btn.getAttribute('data-preset-idx'), 10);
        const st = AppState.stages[stageId];
        const preset = st && st.redefinePresets ? st.redefinePresets[idx] : null;
        if (preset) {
          AppState.applyIntentRefinement(stageId, preset.expectation, preset.idealPrompt);
        }
      } else if (action === 'toggle-explain') {
        AppState.toggleSideExplain(stageId);
      } else if (action === 'reset-stage') {
        AppState.resetStage(stageId);
      } else if (action === 'toggle-collapse') {
        AppState.toggleStageCollapse(stageId);
      } else if (action === 'toggle-code-edit') {
        AppState.toggleCodeEditMode(stageId);
      } else if (action === 'copy-stage-code') {
        const code = AppState.getStageCodeText(stageId);
        if (navigator.clipboard && code) {
          navigator.clipboard.writeText(code).then(() => {
            if (window.showToast) window.showToast(`Código ${AppState.stages[stageId].filename} copiado.`, 'success', 'top');
          }).catch(() => {});
        }
      } else if (action === 'fork-from-stage') {
        if (window.BranchManager) BranchManager.openBranchModal(stageId);
      } else if (action === 'open-fork-modal') {
        if (window.BranchManager) BranchManager.openBranchModal();
      } else if (action === 'open-compare-modal') {
        if (window.BranchManager) BranchManager.openCompareModal();
      } else if (action === 'delete-active-branch') {
        if (window.BranchManager) BranchManager.confirmDeleteActiveBranch();
      } else if (action === 'undo-remove-branch') {
        AppState.undoRemoveBranch();
      }
    });

    document.addEventListener('change', (e) => {
      const sel = e.target.closest('[data-assumption-select="true"]');
      if (sel) {
        const stageId = sel.getAttribute('data-stage-id');
        const key = sel.getAttribute('data-param-key');
        AppState.updateStageAssumption(stageId, key, sel.value);
      }
    });

    document.addEventListener('input', (e) => {
      const ta = e.target.closest('[data-manual-code]');
      if (ta) {
        const stageId = ta.getAttribute('data-manual-code');
        AppState.setManualCode(stageId, ta.value);
      }
    });

    document.addEventListener('submit', (e) => {
      const form = e.target.closest('[data-form]');
      if (!form) return;
      e.preventDefault();

      const kind = form.getAttribute('data-form');
      const stageId = form.getAttribute('data-stage-id');

      if (kind === 'add-custom-assumption') {
        const inp = document.getElementById(`input-custom-assump-${stageId}`);
        const err = document.getElementById(`error-custom-assump-${stageId}`);
        const val = inp ? inp.value.trim() : '';
        if (!val) {
          if (err) {
            err.innerText = 'Escribe un parámetro o asunción antes de agregar.';
            err.classList.remove('hidden');
          }
          if (inp) {
            inp.classList.add('input-error-active');
            inp.focus();
          }
          return;
        }
        if (err) err.classList.add('hidden');
        if (inp) {
          inp.classList.remove('input-error-active');
          inp.value = '';
        }
        AppState.addCustomAssumption(stageId, val);
      } else if (kind === 'refine-intent') {
        const inp = document.getElementById(`input-refine-${stageId}`);
        const err = document.getElementById(`error-refine-${stageId}`);
        const val = inp ? inp.value.trim() : '';
        if (!val) {
          if (err) {
            err.innerText = 'Escribe el ajuste técnico o elige una opción rápida arriba.';
            err.classList.remove('hidden');
          }
          if (inp) inp.focus();
          return;
        }
        AppState.applyIntentRefinement(stageId, val);
      } else if (kind === 'side-explain') {
        const inp = document.getElementById(`input-explain-${stageId}`);
        const val = inp ? inp.value.trim() : '';
        if (!val) return;
        inp.value = '';
        AppState.askSideQuestion(stageId, val);
      }
    });
  }
};

window.StepwiseWorkbench = StepwiseWorkbench;
