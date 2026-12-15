/**
 * DATAFORGE — Motor Conversacional Stepwise por Secciones Verticales de Fase
 * - Eje vertical de 5 fases en el chat (verificadas colapsables, activa destacada, futuras ligeras)
 * - Preguntas y explicaciones anidadas dentro de cada Sección de Fase (Sensecape, UIST '23)
 * - Avisos de bloqueo/límite efímeros con auto-desaparición (<= 4 s o al actuar)
 * - Bifurcación contextual (Fork It CHI '21 + Variolite CHI '17 + Sensecape UIST '23)
 */

const StepwiseWorkbench = {
  demoTypingEnabled: true,
  demoTypingCursor: 0,
  demoTypingTargetStageId: null,
  _flashTimers: {},
  _seqTimers: [],
  _seqToken: 0,
  _buildingStage: null,
  _refiningAnimStageId: null,
  _pendingArtifactStages: new Set(),
  _noticeFadeTimer: null,
  _noticeClearTimer: null,
  _undoFadeTimer: null,
  _undoClearTimer: null,

  prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  },

  isStagePendingArtifactReveal(stageId) {
    return this._pendingArtifactStages.has(stageId);
  },

  scheduleSeq(delayMs, fn) {
    const token = this._seqToken;
    const id = setTimeout(() => {
      this._seqTimers = this._seqTimers.filter(t => t !== id);
      if (token !== this._seqToken) return;
      fn();
    }, delayMs);
    this._seqTimers.push(id);
    return id;
  },

  cancelAllSequences({ flushPending = true } = {}) {
    this._seqToken += 1;
    this._seqTimers.forEach(id => clearTimeout(id));
    this._seqTimers = [];
    Object.keys(this._flashTimers).forEach(k => {
      if (k.startsWith('forge-rewrite-') || k.startsWith('assump-flash-')) {
        clearTimeout(this._flashTimers[k]);
        delete this._flashTimers[k];
      }
    });
    if (window.ArtifactRenderer && typeof ArtifactRenderer.cancelPendingAnimations === 'function') {
      ArtifactRenderer.cancelPendingAnimations();
    }
    if (flushPending) {
      this._buildingStage = null;
      this._refiningAnimStageId = null;
      this._pendingArtifactStages.clear();
    }
  },

  init() {
    this.bindGlobalDelegation();
    this.bindChatComposerEvents();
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
      if (event === 'stage_unlocked' && payload && payload.stageId) {
        if (window.BranchManager && BranchManager.closeForkPopover) BranchManager.closeForkPopover();
        this.startSequentialStageBuild(payload);
        return;
      }

      if (
        event === 'scenario_changed' ||
        event === 'stage_verified' ||
        event === 'stage_reset' ||
        event === 'branch_changed' ||
        event === 'branch_created' ||
        event === 'branch_adopted' ||
        event === 'branch_deleted' ||
        event === 'branch_restored' ||
        event === 'mode_changed' ||
        event === 'all_verified' ||
        event === 'theme_changed'
      ) {
        this.cancelAllSequences();
        if (event !== 'theme_changed' && window.BranchManager && BranchManager.closeForkPopover) {
          BranchManager.closeForkPopover();
        }
        if (
          event === 'scenario_changed' ||
          event === 'stage_verified' ||
          event === 'branch_changed' ||
          event === 'branch_created' ||
          event === 'branch_adopted'
        ) {
          this.resetGuidedTypingCursor(true);
        }
        if (event === 'scenario_changed' || event === 'branch_created' || event === 'branch_adopted' || event === 'branch_restored') {
          this.hideBranchUndoBanner();
        }
        if ((event === 'stage_verified' || event === 'branch_created' || event === 'all_verified') && payload && payload.autoOpenArtifact && window.openArtifactPanel) {
          window.openArtifactPanel();
        }

        const pulseId = (payload && (payload.stageId || payload.forkedFromStageId)) || null;
        const artifactOpts = {
          verifyStageId: event === 'stage_verified' && payload ? payload.stageId : null,
          celebrateComplete: Boolean((event === 'stage_verified' || event === 'all_verified') && payload && payload.justCompletedPipeline),
          instant: event === 'theme_changed' || event === 'scenario_changed' || event === 'mode_changed'
        };
        this.renderAll(pulseId, artifactOpts);

        if (event === 'branch_deleted' && payload && payload.removed) {
          this.showBranchUndoBanner(payload.removed, payload.undoDurationMs || 5000);
        }

        if ((event === 'stage_verified' || event === 'stage_reset') && payload && payload.stageId) {
          const st = AppState.stages[payload.stageId];
          if (st && st.lastAffectedLines && st.lastAffectedLines.length > 0) {
            this.flashCodeLines(payload.stageId, st.lastAffectedLines);
          }
          if (event === 'stage_verified') {
            const sugg = document.getElementById('chat-composer-suggestions');
            if (sugg && !this.prefersReducedMotion()) {
              sugg.classList.remove('seq-block-enter');
              void sugg.offsetWidth;
              sugg.classList.add('seq-block-enter');
            }
          }
        } else if (event === 'branch_created' && payload && payload.forkedFromStageId) {
          this.scrollToElement(`phase-section-${payload.forkedFromStageId}`);
          const st = AppState.stages[payload.forkedFromStageId];
          if (st && st.lastAffectedLines && st.lastAffectedLines.length > 0) {
            this.flashCodeLines(payload.forkedFromStageId, st.lastAffectedLines);
          }
        }
      } else if (event === 'intent_refined' && payload && payload.stageId) {
        this.handleIntentRefinedVisualSequence(payload);
      } else if (event === 'stage_qa_added' && payload) {
        this.cancelAllSequences();
        this.renderHeaderSync();
        this.renderChatThread();
        this.renderComposerContextBar();
        this.syncChatInputState();
        if (window.lucide) lucide.createIcons();
        this.scrollToElement(payload.qaId ? `qa-item-${payload.qaId}` : `phase-section-${payload.stageId}`);
      } else if (event === 'general_qa_added' && payload) {
        this.renderChatThread();
        if (window.lucide) lucide.createIcons();
        if (payload.qaId) this.scrollToElement(`qa-item-${payload.qaId}`);
      } else if (event === 'ephemeral_notice_changed') {
        this.renderEphemeralNotice(payload);
        this.renderHeaderSync();
      } else if (event === 'assumption_updated' && payload) {
        this.patchCardAfterAssumptionChange(payload);
        this.renderWorkspaceBranchBar();
        if (window.ArtifactRenderer) {
          const pulseIds = [payload.stageId, ...(payload.impactedDownstream || [])];
          ArtifactRenderer.render(null, { pulseStageIds: pulseIds, highlightSaturation: true });
        }
      } else if (event === 'code_edited' && payload && payload.stageId) {
        this.patchStageVerificationUI(payload.stageId);
        const syncPill = document.getElementById(`code-sync-status-${payload.stageId}`);
        if (syncPill) {
          syncPill.innerText = 'Cambios locales';
          syncPill.className = 'text-xs font-mono px-2 py-0.5 rounded badge-warn';
        }
        this.renderHeaderSync();
        this.renderComposerContextBar();
        this.syncChatInputState();
        if (window.ArtifactRenderer) {
          ArtifactRenderer.render(payload.stageId);
        }
        if (window.lucide) lucide.createIcons();
      } else if (event === 'global_load_changed' && payload) {
        this.cancelAllSequences();
        CodeTemplates.STAGE_ORDER.forEach(id => {
          if (AppState.isStageUnlocked(id)) {
            this.rerenderSinglePhaseSection(id);
          }
        });
        this.renderHeaderSync();
        this.renderWorkspaceBranchBar();
        if (window.ArtifactRenderer) {
          const impacted = [
            ...(payload.bottleneckStages || []),
            ...(payload.degradedStages || [])
          ];
          ArtifactRenderer.render(null, { pulseStageIds: impacted, highlightSaturation: true });
        }
      } else if (event === 'dependents_synced' && payload) {
        this.cancelAllSequences();
        this.renderAll(null, { pulseStageIds: payload.stageIds || [] });
        (payload.stageIds || []).forEach(id => {
          const st = AppState.stages[id];
          if (st && st.lastAffectedLines && st.lastAffectedLines.length > 0) {
            this.flashCodeLines(id, st.lastAffectedLines);
          }
        });
      } else if (event === 'load_evaluated' && payload) {
        this.patchCardExecutionOutput(payload.stageId);
        this.renderHeaderSync();
        this.renderWorkspaceBranchBar();
        if (window.ArtifactRenderer) ArtifactRenderer.render(payload.stageId, { highlightSaturation: true });
      } else if (event === 'stage_ui_toggled' && payload && payload.stageId) {
        this.rerenderSinglePhaseSection(payload.stageId);
      } else if (event === 'refine_mode_changed' || event === 'asking_mode_changed') {
        if (payload && payload.stageId) {
          this.rerenderSinglePhaseSection(payload.stageId);
          this.scrollToElement(`phase-section-${payload.stageId}`);
        }
        this.renderComposerContextBar();
        this.syncChatInputState();
        const input = document.getElementById('chat-input');
        if (input && (AppState.refiningStageId || AppState.askingStageId)) {
          input.value = '';
          this.autoResizeTextarea(input);
          input.focus();
        }
        this.renderHeaderSync();
      } else if (event === 'parallel_choice_changed') {
        this.resetGuidedTypingCursor(true);
        this.renderComposerContextBar();
        this.syncChatInputState();
      } else if (event === 'stage_focused' && payload && payload.stageId) {
        this.rerenderSinglePhaseSection(payload.stageId);
        this.scrollToElement(`phase-section-${payload.stageId}`);
      } else if (event === 'composer_updated') {
        this.resetGuidedTypingCursor(true);
        this.renderComposerContextBar();
        this.syncChatInputState();
        const input = document.getElementById('chat-input');
        if (input) input.focus();
      }
    });
  },

  // ============================================================================
  // COREOGRAFÍA SECUENCIAL AL ENVIAR PROMPT DE UNA ETAPA (t = 0 ms → ~1,450 ms)
  // Chat progresivo (0–760 ms) + Generación viva en Artefacto SVG (900–1,450 ms)
  // ============================================================================
  startSequentialStageBuild({ stageId, autoOpenArtifact = false }) {
    this.cancelAllSequences();
    this.resetGuidedTypingCursor(true);
    this.hideBranchUndoBanner();

    if (this.prefersReducedMotion()) {
      if (autoOpenArtifact && window.openArtifactPanel) window.openArtifactPanel();
      this.renderAll(null, { instant: true });
      this.scrollToElement(`phase-section-${stageId}`);
      return;
    }

    // t = 0 ms: burbuja del usuario + indicador compacto de síntesis (< 100 ms)
    // En la primera etapa (01), desplegar automáticamente el panel de Artefacto con transición suave
    this._buildingStage = { stageId, step: 0 };
    this._pendingArtifactStages.add(stageId);

    if (autoOpenArtifact && window.openArtifactPanel) {
      window.openArtifactPanel();
    }

    this.renderHeaderSync();
    this.renderWorkspaceBranchBar();
    this.renderChatThread();
    this.renderEphemeralNotice(AppState.ephemeralNotice);
    this.renderComposerContextBar();
    this.syncChatInputState();
    this.syncDemoTypingUI();
    if (window.ArtifactRenderer) ArtifactRenderer.render(null, { instant: true });
    if (window.lucide) lucide.createIcons();
    this.scrollToElement(`phase-section-${stageId}`);

    // t = 220 ms — Paso 1: Cabecera y Síntesis de la Fase
    this.scheduleSeq(220, () => {
      if (!this._buildingStage || this._buildingStage.stageId !== stageId) return;
      this._buildingStage.step = 1;

      const card = document.getElementById(`stage-card-${stageId}`);
      if (card) {
        card.classList.remove('seq-block-hidden');
        card.classList.add('seq-block-enter');
        const step1 = card.querySelector('[data-seq-step="1"]');
        if (step1) {
          step1.classList.remove('seq-block-hidden');
          step1.classList.add('seq-block-enter');
        }
      }
      const thinkText = document.getElementById(`ai-thinking-text-${stageId}`);
      if (thinkText) thinkText.textContent = 'Definiendo asunciones editables...';
    });

    // t = 500 ms — Paso 2: Asunciones Editables
    this.scheduleSeq(500, () => {
      if (!this._buildingStage || this._buildingStage.stageId !== stageId) return;
      this._buildingStage.step = 2;

      const card = document.getElementById(`stage-card-${stageId}`);
      const step2 = card ? card.querySelector('[data-seq-step="2"]') : null;
      if (step2) {
        step2.classList.remove('seq-block-hidden');
        step2.classList.add('seq-block-enter');
      }
      const thinkText = document.getElementById(`ai-thinking-text-${stageId}`);
      if (thinkText) thinkText.textContent = 'Generando código real reactivo...';
    });

    // t = 760 ms — Paso 3: Código Real Reactivo + Acción protagonista "Verificar código y etapa"
    this.scheduleSeq(760, () => {
      if (!this._buildingStage || this._buildingStage.stageId !== stageId) return;
      this._buildingStage.step = 3;

      const indicator = document.getElementById(`ai-thinking-indicator-${stageId}`);
      if (indicator) indicator.remove();

      const card = document.getElementById(`stage-card-${stageId}`);
      const step3 = card ? card.querySelector('[data-seq-step="3"]') : null;
      if (step3) {
        step3.classList.remove('seq-block-hidden');
        step3.classList.add('seq-block-enter');
        const verifyBtn = step3.querySelector(`#btn-verify-stage-${stageId}`);
        if (verifyBtn && !this.prefersReducedMotion()) {
          verifyBtn.classList.remove('verify-cta-arrive');
          void verifyBtn.offsetWidth;
          verifyBtn.classList.add('verify-cta-arrive');
        }
      }
    });

    // t = 900 ms — Paso 4: Generación progresiva de capa en el Artefacto SVG (~550 ms)
    this.scheduleSeq(900, () => {
      if (!this._buildingStage || this._buildingStage.stageId !== stageId) return;
      this._buildingStage.step = 4;
      this._pendingArtifactStages.delete(stageId);

      const finishBuild = () => {
        if (this._buildingStage && this._buildingStage.stageId !== stageId) return;
        this._buildingStage = null;
        this.renderHeaderSync();
        this.renderComposerContextBar();
        const sugg = document.getElementById('chat-composer-suggestions');
        if (sugg && !this.prefersReducedMotion()) {
          sugg.classList.remove('seq-block-enter');
          void sugg.offsetWidth;
          sugg.classList.add('seq-block-enter');
        }
        this.syncChatInputState();
        if (window.lucide) lucide.createIcons();
      };

      if (window.ArtifactRenderer && typeof ArtifactRenderer.animateStageGeneration === 'function') {
        ArtifactRenderer.animateStageGeneration(stageId, { onDone: finishBuild });
      } else {
        if (window.ArtifactRenderer) ArtifactRenderer.render(stageId);
        finishBuild();
      }
    });
  },

  scrollToElement(elId) {
    setTimeout(() => {
      const scroller = document.getElementById('chat-thread-scroll');
      const el = document.getElementById(elId);
      if (scroller && el) {
        const sRect = scroller.getBoundingClientRect();
        const eRect = el.getBoundingClientRect();
        const targetTop = scroller.scrollTop + (eRect.top - sRect.top) - 18;
        scroller.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
      }
    }, 45);
  },

  // ============================================================================
  // RENDERIZADO INTEGRAL (HEADER + BARRA RAMAS + FASES VERTICALES + COMPOSITOR)
  // ============================================================================
  renderAll(pulseArtifactStageId = null, artifactOptions = {}) {
    this.renderHeaderSync();
    this.renderWorkspaceBranchBar();
    this.renderChatThread();
    this.renderEphemeralNotice(AppState.ephemeralNotice);
    this.renderComposerContextBar();
    this.syncChatInputState();
    this.syncDemoTypingUI();
    if (window.ArtifactRenderer) ArtifactRenderer.render(pulseArtifactStageId, artifactOptions);
    if (window.lucide) lucide.createIcons();
  },

  renderHeaderSync() {
    const verified = AppState.getVerifiedCount();
    const total = AppState.getTotalStages();

    const pill = document.getElementById('header-progress-pill');
    if (pill) {
      pill.innerText = `${verified}/${total}`;
      pill.title = `${verified} de ${total} etapas verificadas`;
      pill.className = verified >= total
        ? 'text-xs font-mono font-bold px-2.5 py-1 rounded-lg badge-success shrink-0'
        : 'text-xs font-mono font-bold px-2.5 py-1 rounded-lg badge-brand shrink-0';
    }

    if (window.updateDeliverableButtonCTA) window.updateDeliverableButtonCTA();
    if (window.updateDesignerRequirementsBar) window.updateDesignerRequirementsBar();
  },

  // ============================================================================
  // TIRA SEGMENTADA CONTEXTUAL DE HIPÓTESIS (VARIOLITE CHI '17 / SENSECAPE)
  // Solo visible cuando existen >= 2 ramas activas (máx. 5)
  // ============================================================================
  renderWorkspaceBranchBar() {
    const bar = document.getElementById('workspace-branch-bar');
    if (!bar) return;

    const branches = AppState.branches || [];
    if (branches.length <= 1) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      return;
    }

    bar.classList.remove('hidden');
    const active = AppState.getActiveBranch();
    const isAlt = Boolean(active && active.id !== 'branch-a');
    const artifactPanel = document.getElementById('artifact-panel');
    const isArtifactCollapsed = Boolean(artifactPanel && artifactPanel.classList.contains('panel-collapsed-right'));
    const impact = (isAlt && isArtifactCollapsed) ? AppState.getBranchImpactSummary(active.id) : null;
    const atLimit = branches.length >= AppState.MAX_ACTIVE_BRANCHES;

    const tabsHtml = branches.map(b => {
      const isSelected = b.id === AppState.activeBranchId;
      const isBase = b.id === 'branch-a';
      return `
        <button
          type="button"
          role="tab"
          aria-selected="${isSelected ? 'true' : 'false'}"
          data-action="switch-branch"
          data-branch-id="${this.esc(b.id)}"
          class="branch-seg-tab px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${isSelected ? 'is-active' : ''}"
          title="${this.esc(b.name)}"
        >
          <i data-lucide="${isBase ? 'layers' : 'git-branch'}" class="w-3.5 h-3.5 shrink-0"></i>
          <span>${this.esc(b.shortName)}</span>
        </button>
      `;
    }).join('');

    // Acciones de cierre en rama alternativa + micro-resumen SOLO si el panel de Artefacto está cerrado
    let altRowHtml = '';
    if (isAlt) {
      const collapsedDeltaHtml = (isArtifactCollapsed && impact)
        ? `
          <div id="branch-bar-collapsed-summary" class="flex items-center gap-2 flex-wrap text-xs">
            <span class="theme-text-secondary font-semibold">vs. Base:</span>
            <span class="font-mono font-bold theme-text-primary">Latencia ${impact.baseLatencyMs}→${impact.otherLatencyMs} ms · HDFS ${impact.baseHdfsGb}→${impact.otherHdfsGb} GB/h</span>
            <button type="button" onclick="openArtifactPanel()" class="btn-secondary px-2 py-0.5 text-xs">Ver mapa</button>
          </div>
        `
        : `<span class="text-xs theme-text-secondary">Comparativa de impacto activa en el panel derecho.</span>`;

      altRowHtml = `
        <div class="pt-2 mt-2 border-t theme-border flex items-center justify-between gap-2.5 flex-wrap">
          ${collapsedDeltaHtml}
          <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
            <button id="btn-adopt-branch" type="button" data-action="adopt-active-branch" class="btn-primary px-3 py-1 text-xs">
              <i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i>
              <span>Adoptar como principal</span>
            </button>
            <button id="btn-delete-branch" type="button" data-action="delete-active-branch" class="btn-danger px-2.5 py-1 text-xs">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              <span>Eliminar rama</span>
            </button>
          </div>
        </div>
      `;
    }

    bar.innerHTML = `
      <div class="max-w-[820px] w-full mx-auto">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="branch-seg-group flex items-center gap-1.5 flex-wrap" role="tablist" aria-label="Ramas e hipótesis activas">
            ${tabsHtml}
            <button
              id="btn-branch-bar-new"
              type="button"
              data-action="open-fork-modal"
              class="btn-secondary px-2.5 py-1.5 text-xs ${atLimit ? 'opacity-75' : ''}"
              title="${atLimit ? 'Límite de 5 ramas alcanzado' : 'Crear nueva hipótesis alternativa'}"
            >
              <i data-lucide="plus" class="w-3.5 h-3.5 text-emerald-500"></i>
              <span>Nueva rama (${branches.length}/${AppState.MAX_ACTIVE_BRANCHES})</span>
            </button>
          </div>
          <button id="btn-branch-bar-compare" type="button" data-action="open-compare-modal" class="btn-secondary px-2.5 py-1.5 text-xs shrink-0">
            <i data-lucide="columns-2" class="w-3.5 h-3.5 text-brand-500"></i>
            <span>Comparar código</span>
          </button>
        </div>
        ${altRowHtml}
      </div>
    `;
    if (window.lucide) lucide.createIcons();
  },

  // ============================================================================
  // AVISO EFÍMERO DE ORIENTACIÓN / LÍMITE (AUTO-DESAPARECE EN 4 S O AL ACTUAR)
  // ============================================================================
  renderEphemeralNotice(notice) {
    const el = document.getElementById('ephemeral-guard-banner');
    if (!el) return;

    clearTimeout(this._noticeFadeTimer);
    clearTimeout(this._noticeClearTimer);

    if (!notice) {
      el.classList.add('hidden');
      el.classList.remove('ephemeral-fading-out');
      el.innerHTML = '';
      return;
    }

    const badgeCls = notice.type === 'error' ? 'badge-error' : (notice.type === 'info' ? 'badge-brand' : 'badge-warn');
    const iconName = notice.type === 'error' ? 'alert-circle' : (notice.type === 'info' ? 'compass' : 'info');

    el.classList.remove('hidden', 'ephemeral-fading-out');
    el.innerHTML = `
      <div class="ephemeral-banner px-3.5 py-2 rounded-xl ${badgeCls} flex items-center justify-between gap-2.5 text-xs animate-attention-once" data-ephemeral-id="${this.esc(notice.id)}">
        <div class="flex items-center gap-2 min-w-0">
          <i data-lucide="${iconName}" class="w-4 h-4 shrink-0" aria-hidden="true"></i>
          <span class="font-semibold leading-snug">${this.esc(notice.message)}</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${notice.actionLabel && notice.actionStageId ? `
            <button type="button" data-action="ephemeral-go-stage" data-stage-id="${this.esc(notice.actionStageId)}" class="btn-secondary px-2.5 py-1 text-xs">
              <span>${this.esc(notice.actionLabel)}</span>
            </button>
          ` : ''}
          <button type="button" data-action="dismiss-ephemeral" aria-label="Cerrar aviso" class="px-1.5 py-0.5 rounded font-bold cursor-pointer">×</button>
        </div>
      </div>
    `;
    if (window.lucide) lucide.createIcons();

    const duration = Math.max(1200, notice.durationMs || 4000);
    const fadeLead = 260;
    this._noticeFadeTimer = setTimeout(() => {
      el.classList.add('ephemeral-fading-out');
    }, Math.max(500, duration - fadeLead));

    this._noticeClearTimer = setTimeout(() => {
      AppState.dismissEphemeralNotice();
    }, duration);
  },

  // ============================================================================
  // NOTIFICACIÓN EFÍMERA DE DESHACER AL ELIMINAR RAMA (5 SEGUNDOS)
  // ============================================================================
  showBranchUndoBanner(removedBranch, durationMs = 5000) {
    const el = document.getElementById('ephemeral-undo-banner');
    if (!el) return;

    clearTimeout(this._undoFadeTimer);
    clearTimeout(this._undoClearTimer);

    el.classList.remove('hidden', 'ephemeral-fading-out');
    el.innerHTML = `
      <div class="ephemeral-banner px-3.5 py-2 rounded-xl surface-1 border border-amber-500/60 flex items-center justify-between gap-2.5 text-xs shadow-sm animate-attention-once">
        <div class="flex items-center gap-2 min-w-0">
          <i data-lucide="undo-2" class="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true"></i>
          <span class="theme-text-primary font-semibold truncate">
            Rama «${this.esc(removedBranch.shortName)}» eliminada.
          </span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button id="btn-ephemeral-undo-branch" type="button" data-action="undo-remove-branch" class="btn-warning px-3 py-1 text-xs">
            <i data-lucide="undo-2" class="w-3.5 h-3.5"></i>
            <span>Deshacer</span>
          </button>
          <button type="button" data-action="dismiss-undo-banner" aria-label="Cerrar aviso" class="theme-text-secondary px-1.5 py-0.5 rounded font-bold cursor-pointer">×</button>
        </div>
      </div>
    `;
    if (window.lucide) lucide.createIcons();

    const fadeLead = 260;
    this._undoFadeTimer = setTimeout(() => {
      el.classList.add('ephemeral-fading-out');
    }, Math.max(1000, durationMs - fadeLead));

    this._undoClearTimer = setTimeout(() => {
      this.hideBranchUndoBanner();
    }, durationMs);
  },

  hideBranchUndoBanner() {
    clearTimeout(this._undoFadeTimer);
    clearTimeout(this._undoClearTimer);
    const el = document.getElementById('ephemeral-undo-banner');
    if (!el) return;
    el.classList.add('hidden');
    el.classList.remove('ephemeral-fading-out');
    el.innerHTML = '';
  },

  // ============================================================================
  // HILO VERTICAL DE 5 SECCIONES DE FASE (CONTINUIDAD + PROXIMIDAD + FIGURA/FONDO)
  // ============================================================================
  renderChatThread() {
    const threadEl = document.getElementById('chat-thread');
    if (!threadEl) return;

    const parts = [this.buildWelcomeSectionHtml()];
    parts.push(this.buildVerticalPhasesFlowHtml());

    if (AppState.getVerifiedCount() >= AppState.getTotalStages()) {
      parts.push(this.buildCompleteSectionHtml());
    }

    threadEl.innerHTML = parts.join('');
  },

  buildWelcomeSectionHtml() {
    const hasStarted = AppState.getUnlockedCount() > 0;
    const s01 = AppState.stages['01'];
    const genQAs = AppState.generalQuestions || [];

    const generalQaHtml = genQAs.length > 0 ? `
      <div class="pt-3 border-t theme-border space-y-2.5" data-general-qa-thread="true">
        <span class="text-xs font-bold theme-text-secondary block">Consultas previas sobre la arquitectura</span>
        ${genQAs.map(qa => this.buildNestedQaItemHtml(qa)).join('')}
      </div>
    ` : '';

    if (hasStarted) {
      return `
        <section class="chat-turn ai-welcome-compact flex items-center justify-between gap-3 flex-wrap px-1" aria-label="Contexto del asistente">
          <div class="flex items-center gap-2.5 min-w-0">
            <img src="icono_sin_texto.jpeg" alt="" class="w-6 h-6 rounded-lg object-cover border border-slate-500/30 shrink-0">
            <span class="text-xs font-extrabold theme-text-primary">Asistente DATAFORGE</span>
            <span class="text-xs theme-text-secondary">· Recorrido vertical de 5 fases con código reactivo y consultas anidadas</span>
          </div>
          ${genQAs.length > 0 ? `<div class="w-full pt-2">${generalQaHtml}</div>` : ''}
        </section>
      `;
    }

    return `
      <section class="chat-turn ai-welcome-turn space-y-3" aria-labelledby="welcome-heading">
        <div class="flex items-center gap-2.5">
          <img src="icono_sin_texto.jpeg" alt="" class="w-7 h-7 rounded-lg object-cover border border-slate-500/30 shrink-0">
          <span class="text-xs font-extrabold theme-text-primary">Asistente DATAFORGE</span>
          <span class="text-xs font-mono px-2 py-0.5 rounded badge-brand">Pipeline Big Data · 5 fases</span>
        </div>

        <div class="p-5 rounded-2xl surface-1 border theme-border space-y-3">
          <h2 id="welcome-heading" class="text-base font-extrabold theme-text-primary leading-snug">
            Construyamos tu pipeline distribuido fase por fase
          </h2>
          <p class="text-xs theme-text-secondary leading-relaxed">
            Envía tu primer requerimiento abajo para iniciar por la <strong>Etapa 01 (Ingesta)</strong>. Cada fase aparecerá de forma progresiva con sus <strong>asunciones editables</strong>, <strong>código real reactivo</strong> y <strong>mapa del pipeline</strong> sincronizado a la derecha.
          </p>

          ${s01 ? `
            <div class="pt-1 flex items-center gap-2 flex-wrap">
              <button
                type="button"
                data-action="ask-quick-question"
                data-question="¿Cómo se dividen las rutas de Tiempo Real y Batch en el pipeline?"
                class="btn-secondary px-3 py-1.5 text-xs"
              >
                <i data-lucide="help-circle" class="w-3.5 h-3.5 text-brand-500"></i>
                <span>¿Cómo funciona la arquitectura?</span>
              </button>
            </div>
          ` : ''}

          ${generalQaHtml}
        </div>
      </section>
    `;
  },

  buildVerticalPhasesFlowHtml() {
    // Arranque limpio (0/5): no pre-renderizar tarjetas ni esqueletos de etapas futuras (02–05)
    const unlockedIds = (AppState.unlockOrder || []).filter(id => AppState.isStageUnlocked(id));
    CodeTemplates.STAGE_ORDER.forEach(id => {
      if (AppState.isStageUnlocked(id) && !unlockedIds.includes(id)) {
        unlockedIds.push(id);
      }
    });
    if (unlockedIds.length === 0) return '';

    const available = AppState.getNextAvailableStageIds();
    const items = [];
    let parallelDividerInserted = false;

    unlockedIds.forEach((stageId, idx) => {
      if ((stageId === '03' || stageId === '04') && !parallelDividerInserted) {
        parallelDividerInserted = true;
        items.push(`
          <div class="phase-parallel-divider flex items-center gap-3" aria-label="Bifurcación en paralelo tras Etapa 02">
            <div class="phase-rail-spacer flex items-center justify-center shrink-0">
              <span class="phase-parallel-dot is-ready" aria-hidden="true">∥</span>
            </div>
            <div class="flex-1 flex items-center gap-2 text-xs">
              <span class="px-2.5 py-0.5 rounded-full font-mono font-bold badge-brand">
                Rutas en paralelo · 03 HDFS ∥ 04 Tiempo Real
              </span>
              <span class="theme-text-secondary hidden sm:inline">
                Ambas rutas consumen desde Kafka en cualquier orden.
              </span>
            </div>
          </div>
        `);
      }

      const isLast = idx === unlockedIds.length - 1;
      items.push(this.buildPhaseSectionHtml(stageId, available, isLast));
    });

    return `
      <div id="phase-vertical-flow" class="phase-vertical-flow space-y-6" role="list" aria-label="Secuencia vertical de fases generadas del pipeline">
        ${items.join('')}
      </div>
    `;
  },

  buildPhaseSectionHtml(stageId, availableIds = null, isLast = false) {
    const st = AppState.stages[stageId];
    const pal = AppState.getStagePalette(stageId);
    const available = availableIds || AppState.getNextAvailableStageIds();
    const unlocked = AppState.isStageUnlocked(stageId);
    const vState = AppState.getStageVerificationState(stageId);
    const verified = vState === 'verified';
    const isAvail = !unlocked && available.includes(stageId);
    const isFocused = unlocked && !st.collapsed && (AppState.activeStageId === stageId || !verified);

    let stateKind = 'pending';
    if (vState === 'stale') stateKind = 'stale';
    else if (vState === 'unverified_changes') stateKind = 'unverified_changes';
    else if (vState === 'verified') stateKind = 'verified';
    else if (unlocked) stateKind = 'active';
    else if (isAvail) stateKind = 'available';

    let markerIcon = stageId;
    let markerStyle = '';
    if (stateKind === 'verified') {
      markerIcon = '✓';
    } else if (stateKind === 'stale' || stateKind === 'unverified_changes') {
      markerIcon = '↻';
    } else if (stateKind === 'active') {
      markerIcon = stageId;
      markerStyle = `border-color: ${pal.accent}; background-color: ${pal.badgeBg}; color: ${pal.badgeText};`;
    } else if (stateKind === 'available') {
      markerIcon = '+';
    }

    const contentHtml = unlocked
      ? this.buildUnlockedPhaseContentHtml(stageId)
      : this.buildPendingPhaseCardHtml(stageId, isAvail);

    return `
      <section
        id="phase-section-${stageId}"
        data-phase-section="${stageId}"
        data-phase-state="${stateKind}"
        role="listitem"
        aria-label="Fase ${stageId}: ${this.esc(st.railTitle)}"
        class="phase-section is-${stateKind} ${isFocused ? 'is-expanded-focus' : ''} flex items-stretch gap-3.5"
      >
        <!-- Línea guía vertical izquierda (Continuidad + Estado) -->
        <div class="phase-rail-col flex flex-col items-center shrink-0" aria-hidden="true">
          <div class="phase-rail-marker state-${stateKind} font-mono text-xs font-extrabold flex items-center justify-center shrink-0" style="${markerStyle}">
            ${markerIcon}
          </div>
          ${isLast ? '' : `<div class="phase-rail-line flex-1 state-${stateKind}"></div>`}
        </div>

        <!-- Contenido de la Fase (eje izquierdo estricto) -->
        <div class="phase-content-col flex-1 min-w-0 space-y-2.5">
          ${contentHtml}
        </div>
      </section>
    `;
  },

  buildPendingPhaseCardHtml(stageId, isAvailable) {
    const st = AppState.stages[stageId];
    const pal = AppState.getStagePalette(stageId);

    const prereqHint = {
      '01': 'Punto de partida del pipeline',
      '02': 'Disponible al verificar Fase 01',
      '03': 'Ruta paralela disponible al verificar Fase 02',
      '04': 'Ruta paralela disponible al verificar Fase 02',
      '05': 'Disponible al verificar Fases 03 y 04'
    }[stageId] || 'Fase siguiente';

    if (isAvailable) {
      return `
        <div class="phase-pending-card is-available p-4 rounded-2xl surface-1 border border-brand-500/60 flex items-center justify-between gap-3 flex-wrap">
          <div class="space-y-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs font-mono font-bold px-2 py-0.5 rounded-lg" style="background-color: ${pal.badgeBg}; color: ${pal.badgeText}; border: 1px solid ${pal.border};">
                ${pal.symbol} Fase ${stageId}
              </span>
              <h3 class="text-sm font-extrabold theme-text-primary">${this.esc(st.label)}</h3>
              <span class="text-xs font-mono px-2 py-0.5 rounded badge-brand">Lista para iniciar</span>
            </div>
            <p class="text-xs theme-text-secondary leading-snug">${this.esc(st.subgoal)}</p>
          </div>
          <button
            type="button"
            data-action="send-suggested-stage"
            data-stage-id="${stageId}"
            class="btn-brand px-3.5 py-2 text-xs shrink-0"
          >
            <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
            <span>Iniciar Fase ${stageId}</span>
          </button>
        </div>
      `;
    }

    return `
      <button
        type="button"
        data-action="pending-stage-click"
        data-stage-id="${stageId}"
        class="phase-pending-card w-full text-left px-4 py-3 rounded-2xl flex items-center justify-between gap-3 flex-wrap cursor-pointer transition-colors"
      >
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="text-xs font-mono font-bold px-2 py-0.5 rounded-md surface-2 theme-text-secondary shrink-0">
            ${pal.symbol} ${stageId}
          </span>
          <div class="min-w-0">
            <span class="text-xs font-bold theme-text-primary block truncate">${this.esc(st.railTitle)}</span>
            <span class="text-xs theme-text-secondary block truncate">${this.esc(prereqHint)}</span>
          </div>
        </div>
        <span class="text-xs font-mono theme-text-secondary shrink-0">${this.esc(st.filename)}</span>
      </button>
    `;
  },

  buildUnlockedPhaseContentHtml(stageId) {
    const st = AppState.stages[stageId];
    const isBuilding = Boolean(this._buildingStage && this._buildingStage.stageId === stageId && this._buildingStage.step < 3);

    const thinkingHtml = isBuilding ? `
      <div id="ai-thinking-indicator-${stageId}" data-ai-thinking="${stageId}" role="status" aria-live="polite" class="ai-thinking-pill px-3.5 py-2.5 rounded-xl inline-flex items-center gap-2.5 text-xs seq-block-enter">
        <span class="inline-flex items-center gap-1" aria-hidden="true">
          <span class="ai-thinking-dot"></span>
          <span class="ai-thinking-dot"></span>
          <span class="ai-thinking-dot"></span>
        </span>
        <span id="ai-thinking-text-${stageId}" class="font-semibold theme-text-primary">Analizando requerimiento y estructurando etapa...</span>
      </div>
    ` : '';

    return `
      ${!st.collapsed ? this.buildStagePromptBlockHtml(stageId) : ''}
      ${thinkingHtml}
      ${this.buildStageCardHtml(stageId)}
    `;
  },

  buildStagePromptBlockHtml(stageId) {
    const st = AppState.stages[stageId];
    const promptTurn = (AppState.chatTurns || []).find(t => t.type === 'stage' && t.stageId === stageId);
    const originalText = (st && st.originalIntentPrompt) || (promptTurn && promptTurn.userText) || '';

    return `
      <div id="stage-prompt-block-${stageId}" data-stage-prompt-block="${stageId}" class="stage-prompt-block">
        <div data-prompt-inner="${stageId}">
          ${st && st.refinedComparison
            ? this.buildForgedPromptInnerHtml(stageId, st.refinedComparison)
            : this.buildUserBubbleHtml(originalText)}
        </div>
      </div>
    `;
  },

  buildForgedPromptInnerHtml(stageId, comparison, initialIdealText = null) {
    const pal = AppState.getStagePalette(stageId);
    const idealDisplay = initialIdealText !== null ? initialIdealText : comparison.after;

    return `
      <div
        class="forged-prompt-card rounded-2xl p-3.5 shadow-sm space-y-2.5"
        style="border-left: 4px solid ${pal.accent};"
        data-comparison-card="${stageId}"
        data-forged-prompt="${stageId}"
      >
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-xs font-extrabold theme-text-primary inline-flex items-center gap-1.5">
            <i data-lucide="hammer" class="w-3.5 h-3.5 text-emerald-500"></i>
            <span>Reescritura del requerimiento · Etapa ${stageId}</span>
          </span>
          <span class="text-xs font-mono font-bold px-2 py-0.5 rounded badge-success">Prompt forjado</span>
        </div>

        <div class="space-y-2">
          <div class="forged-prompt-before p-2.5 rounded-xl space-y-1">
            <span class="text-xs font-bold theme-text-secondary block">Prompt inicial</span>
            <p class="text-xs theme-text-secondary line-through leading-relaxed">"${this.esc(comparison.before)}"</p>
          </div>

          <div class="forged-prompt-after p-3 rounded-xl space-y-1">
            <span class="text-xs font-bold theme-text-primary flex items-center gap-1.5">
              <i data-lucide="sparkles" class="w-3.5 h-3.5 text-emerald-500 shrink-0"></i>
              <span>Cómo debió formularse (Prompt ideal)</span>
            </span>
            <p id="forged-ideal-text-${stageId}" class="text-xs theme-text-primary font-medium leading-relaxed" data-ideal-full="${this.esc(comparison.after)}">"${this.esc(idealDisplay)}"</p>
          </div>
        </div>

        ${comparison.tip ? `<p class="text-xs theme-text-secondary leading-snug"><strong class="theme-text-primary">Por qué mejora:</strong> ${this.esc(comparison.tip)}</p>` : ''}
      </div>
    `;
  },

  handleIntentRefinedVisualSequence({ stageId, beforeText, changedKeys = [], affectedLines = [], impactedDownstream = [], expandedAdvanced = false }) {
    const st = AppState.stages[stageId];
    if (!st) return;

    this.cancelAllSequences();
    const pal = AppState.getStagePalette(stageId);
    const prefersReduced = this.prefersReducedMotion();

    // t = 0 ms: Confirmación visual inmediata (< 100 ms) en compositor/tarjeta
    this._refiningAnimStageId = stageId;
    this.resetGuidedTypingCursor(true);
    this.renderHeaderSync();
    this.renderComposerContextBar();
    this.syncChatInputState();

    // Asegurar que la sección esté desplegada para localizar el prompt inicial
    let promptBlock = document.getElementById(`stage-prompt-block-${stageId}`);
    if (!promptBlock) {
      this.rerenderSinglePhaseSection(stageId);
      promptBlock = document.getElementById(`stage-prompt-block-${stageId}`);
      // Si se acaba de expandir y no es reduced-motion, mostrar brevemente el prompt original antes del golpe
      if (promptBlock && !prefersReduced && beforeText) {
        const innerPre = promptBlock.querySelector(`[data-prompt-inner="${stageId}"]`);
        if (innerPre) innerPre.innerHTML = this.buildUserBubbleHtml(beforeText);
      }
    }

    const applyAssumptionsStep = (flashRows) => {
      const card = document.getElementById(`stage-card-${stageId}`);
      if (!card) return;
      const assumpSec = card.querySelector(`[aria-labelledby="assump-head-${stageId}"]`);
      if (assumpSec) {
        assumpSec.innerHTML = this.buildAssumptionsSectionInnerHtml(st);
        if (window.lucide) lucide.createIcons();
        if (flashRows && !prefersReduced) {
          const keysToFlash = Array.isArray(changedKeys) && changedKeys.length > 0 ? changedKeys : [];
          keysToFlash.forEach(k => {
            const row = k === 'custom' || String(k).startsWith('custom:')
              ? card.querySelector(`[data-custom-assumptions="${stageId}"]`)
              : card.querySelector(`[data-assumption-row="${stageId}-${k}"]`);
            if (row) {
              row.classList.remove('assumption-updated-flash');
              void row.offsetWidth;
              row.classList.add('assumption-updated-flash');
            }
          });
          clearTimeout(this._flashTimers[`assump-flash-${stageId}`]);
          this._flashTimers[`assump-flash-${stageId}`] = setTimeout(() => {
            card.querySelectorAll('.assumption-updated-flash').forEach(el => el.classList.remove('assumption-updated-flash'));
          }, 480);
        }
      }
    };

    const applyCodeStep = (withFlash) => {
      const codeBox = document.getElementById(`code-box-${stageId}`);
      if (codeBox) {
        codeBox.innerHTML = this.buildCodeLinesHtml(stageId);
        if (withFlash && !prefersReduced) {
          this.flashCodeLines(stageId, affectedLines);
        }
      }
      const syncPill = document.getElementById(`code-sync-status-${stageId}`);
      if (syncPill) {
        syncPill.innerText = affectedLines && affectedLines.length > 0
          ? `Líneas actualizadas (${affectedLines.join(', ')})`
          : 'Actualizado';
        syncPill.className = 'text-xs font-mono px-2 py-0.5 rounded badge-brand';
        clearTimeout(this._flashTimers[`pill-${stageId}`]);
        this._flashTimers[`pill-${stageId}`] = setTimeout(() => {
          if (syncPill) {
            syncPill.innerText = 'Sincronizado';
            syncPill.className = 'text-xs font-mono px-2 py-0.5 rounded badge-success';
          }
        }, 1600);
      }
      this.patchCardExecutionOutput(stageId);
      if (Array.isArray(impactedDownstream) && impactedDownstream.length > 0) {
        impactedDownstream.forEach(depId => this.rerenderSinglePhaseSection(depId));
      }
      if (window.lucide) lucide.createIcons();
    };

    const applyArtifactFinishStep = () => {
      this._refiningAnimStageId = null;
      this.renderWorkspaceBranchBar();
      if (window.ArtifactRenderer) {
        if (prefersReduced) {
          ArtifactRenderer.render(null, { instant: true });
        } else if (typeof ArtifactRenderer.triggerReforgeHighlight === 'function') {
          ArtifactRenderer.triggerReforgeHighlight(stageId, impactedDownstream);
        } else {
          ArtifactRenderer.render(stageId);
        }
      }
      this.renderComposerContextBar();
      this.syncChatInputState();
      this.renderHeaderSync();
      if (window.lucide) lucide.createIcons();
    };

    // Modo prefers-reduced-motion: aplicar toda la cadena en 0 ms con resalte estático
    if (prefersReduced) {
      if (promptBlock) {
        this.scrollToElement(`stage-prompt-block-${stageId}`);
        if (window.triggerAnvilForgeEffect) {
          window.triggerAnvilForgeEffect(promptBlock, pal.accent);
        }
        const inner = promptBlock.querySelector(`[data-prompt-inner="${stageId}"]`);
        if (inner && st.refinedComparison) {
          inner.innerHTML = this.buildForgedPromptInnerHtml(stageId, st.refinedComparison, st.refinedComparison.after);
        }
      }
      applyAssumptionsStep(false);
      applyCodeStep(false);
      applyArtifactFinishStep();
      return;
    }

    // t = 160 ms: Desplazamiento suave al prompt original + golpe del yunque y martillo (480 ms)
    this.scheduleSeq(160, () => {
      const liveBlock = document.getElementById(`stage-prompt-block-${stageId}`);
      if (!liveBlock) return;
      this.scrollToElement(`stage-prompt-block-${stageId}`);
      if (window.triggerAnvilForgeEffect) {
        window.triggerAnvilForgeEffect(liveBlock, pal.accent);
      }
    });

    // t = 420 ms: Aparición progresiva de "Cómo debió formularse (Prompt ideal)" bajo Prompt inicial
    this.scheduleSeq(420, () => {
      const liveBlock = document.getElementById(`stage-prompt-block-${stageId}`);
      const liveStage = AppState.stages[stageId];
      if (!liveBlock || !liveStage || !liveStage.refinedComparison) return;
      const inner = liveBlock.querySelector(`[data-prompt-inner="${stageId}"]`);
      if (!inner) return;

      const fullIdeal = liveStage.refinedComparison.after;
      inner.innerHTML = this.buildForgedPromptInnerHtml(stageId, liveStage.refinedComparison, '');
      if (window.lucide) lucide.createIcons();
      const textEl = document.getElementById(`forged-ideal-text-${stageId}`);
      this.animateIdealPromptReveal(textEl, fullIdeal, 300);
    });

    // t = 720 ms: Actualización y resalte de asunciones modificadas
    this.scheduleSeq(720, () => {
      applyAssumptionsStep(true);
    });

    // t = 960 ms: Flash verde (450 ms) en líneas exactas de código afectadas + dependientes
    this.scheduleSeq(960, () => {
      applyCodeStep(true);
    });

    // t = 1,180 ms: Actualización sincronizada en el mapa lateral derecho
    this.scheduleSeq(1180, () => {
      applyArtifactFinishStep();
    });
  },

  animateIdealPromptReveal(textEl, fullText, durationMs = 320) {
    if (!textEl) return;
    const str = String(fullText || '');
    const start = performance.now();

    const step = (now) => {
      if (!textEl.isConnected) return;
      const progress = Math.min(1, (now - start) / durationMs);
      const chars = Math.max(1, Math.ceil(str.length * progress));
      textEl.textContent = `"${str.slice(0, chars)}"`;
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        textEl.textContent = `"${str}"`;
      }
    };
    requestAnimationFrame(step);
  },

  buildUserBubbleHtml(text, label = 'Tú') {
    return `
      <div class="flex justify-end">
        <div class="max-w-[88%] rounded-2xl rounded-tr-sm px-4 py-2.5 user-bubble space-y-0.5">
          <span class="text-xs font-bold block opacity-90">${this.esc(label)}</span>
          <p class="text-xs leading-relaxed">${this.esc(text)}</p>
        </div>
      </div>
    `;
  },

  buildNestedQaItemHtml(qa) {
    return `
      <div id="qa-item-${this.esc(qa.id)}" data-nested-qa-stage="${this.esc(qa.stageId || 'general')}" class="nested-qa-item p-3.5 rounded-xl surface-1 border theme-border space-y-2 animate-attention-once">
        <div class="flex items-start gap-2 text-xs">
          <span class="px-2 py-0.5 rounded-md badge-brand font-bold shrink-0">Tú</span>
          <p class="theme-text-primary font-semibold leading-snug">${this.esc(qa.userText)}</p>
        </div>
        <div class="pl-3 border-l-2 border-brand-500/60 space-y-1.5 text-xs">
          <p class="theme-text-primary leading-relaxed">${this.esc(qa.aiText)}</p>
          ${qa.analogy ? `<p class="theme-text-secondary italic leading-snug">${this.esc(qa.analogy)}</p>` : ''}
          ${qa.connRule ? `<p class="theme-text-secondary leading-snug"><strong class="theme-text-primary">Flujo:</strong> ${this.esc(qa.connRule)}</p>` : ''}
          ${Array.isArray(qa.glossary) && qa.glossary.length > 0 ? `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              ${qa.glossary.map(g => `
                <div class="p-2 rounded-lg surface-2 text-xs space-y-0.5">
                  <strong class="theme-text-primary block">${this.esc(g.term)}</strong>
                  <span class="theme-text-secondary leading-snug block">${this.esc(g.def)}</span>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      </div>
    `;
  },

  buildNestedQaSectionHtml(st) {
    const list = st.nestedQuestions || [];
    if (list.length === 0) return '';

    return `
      <section class="phase-qa-subregion px-5 py-4 surface-2 border-t theme-border space-y-3" data-phase-qa-container="${st.id}" aria-label="Preguntas y explicaciones de la Etapa ${st.id}">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2">
            <span class="w-6 h-6 rounded-lg badge-brand flex items-center justify-center shrink-0">
              <i data-lucide="message-square-text" class="w-3.5 h-3.5"></i>
            </span>
            <h3 class="text-xs font-extrabold theme-text-primary">Preguntas y explicaciones de Etapa ${st.id}</h3>
            <span class="text-xs font-mono font-bold px-2 py-0.5 rounded surface-1 border theme-border theme-text-secondary">${list.length}</span>
          </div>
          <div class="flex items-center gap-1.5">
            <span class="text-xs font-mono px-2 py-0.5 rounded surface-1 theme-text-secondary">Sin cambios en el código</span>
            <button type="button" data-action="ask-stage" data-stage-id="${st.id}" class="btn-secondary px-2.5 py-1 text-xs">
              <i data-lucide="plus" class="w-3.5 h-3.5 text-brand-500"></i>
              <span>Preguntar aquí</span>
            </button>
          </div>
        </div>
        <div class="space-y-2.5">
          ${list.map(qa => this.buildNestedQaItemHtml(qa)).join('')}
        </div>
      </section>
    `;
  },

  buildCompleteSectionHtml() {
    return `
      <section class="chat-turn pl-[48px]" data-complete-turn="true">
        <div class="px-4 py-2.5 rounded-xl surface-1 border border-emerald-500/50 flex items-center justify-between gap-3 flex-wrap text-xs">
          <div class="flex items-center gap-2 min-w-0">
            <i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-500 shrink-0"></i>
            <span class="theme-text-primary font-semibold">Pipeline completo y verificado — revisa el mapa final y las descargas en el panel derecho.</span>
          </div>
          <button type="button" onclick="openArtifactPanel()" class="btn-secondary px-2.5 py-1 text-xs shrink-0">Ver mapa final</button>
        </div>
      </section>
    `;
  },

  // ============================================================================
  // TARJETA DE FASE STEPWISE (3 ESTADOS INEQUÍVOCOS DE VERIFICACIÓN)
  // ============================================================================
  buildStageStatusBadgeHtml(stageId) {
    const st = AppState.stages[stageId];
    const vState = AppState.getStageVerificationState(stageId);
    const hasLoadAlert = Boolean(st && st.executionResult && (st.executionResult.status === 'bottleneck' || st.executionResult.status === 'degraded'));

    if (vState === 'stale') {
      return `<span class="stage-status-badge text-xs font-mono font-bold px-2.5 py-1 rounded-full badge-warn inline-flex items-center gap-1.5" data-stage-status="${stageId}" data-verify-state="stale"><i data-lucide="alert-triangle" class="w-3.5 h-3.5 shrink-0" aria-hidden="true"></i><span>Cambios sin verificar</span></span>`;
    }
    if (vState === 'unverified_changes') {
      return `<span class="stage-status-badge text-xs font-mono font-bold px-2.5 py-1 rounded-full badge-warn inline-flex items-center gap-1.5" data-stage-status="${stageId}" data-verify-state="unverified_changes"><i data-lucide="alert-circle" class="w-3.5 h-3.5 shrink-0" aria-hidden="true"></i><span>Cambios sin verificar</span></span>`;
    }
    if (vState === 'verified') {
      if (hasLoadAlert) {
        return `<span class="stage-status-badge text-xs font-mono font-bold px-2.5 py-1 rounded-full badge-warn inline-flex items-center gap-1.5" data-stage-status="${stageId}" data-verify-state="verified"><i data-lucide="check-circle-2" class="w-3.5 h-3.5 shrink-0" aria-hidden="true"></i><span>Verificada · Ajuste sugerido</span></span>`;
      }
      return `<span class="stage-status-badge text-xs font-mono font-bold px-2.5 py-1 rounded-full badge-success inline-flex items-center gap-1.5" data-stage-status="${stageId}" data-verify-state="verified"><i data-lucide="check-circle-2" class="w-3.5 h-3.5 shrink-0" aria-hidden="true"></i><span>Verificada</span></span>`;
    }
    return `<span class="stage-status-badge text-xs font-mono font-bold px-2.5 py-1 rounded-full badge-brand inline-flex items-center gap-1.5" data-stage-status="${stageId}" data-verify-state="pending"><i data-lucide="clock" class="w-3.5 h-3.5 shrink-0" aria-hidden="true"></i><span>Pendiente de verificación</span></span>`;
  },

  buildStageCardHtml(stageId) {
    const st = AppState.stages[stageId];
    const pal = AppState.getStagePalette(stageId);
    const isDes = window.isDesignerMode && window.isDesignerMode();
    const isStale = Boolean(st.staleUpstream);
    const qaCount = (st.nestedQuestions || []).length;
    const statusBadge = `<span data-stage-status-wrap="${stageId}">${this.buildStageStatusBadgeHtml(stageId)}</span>`;

    // Punto de creación local de ramas: estilo contorno discreto para no competir con Verificar
    const forkButtonHtml = st.verified ? `
      <button type="button" data-action="fork-from-stage" data-stage-id="${stageId}" class="btn-ghost-action px-2.5 py-1 text-xs" title="Explorar una alternativa técnica desde esta etapa sin alterar la rama base">
        <i data-lucide="git-branch" class="w-3.5 h-3.5 text-emerald-500" aria-hidden="true"></i>
        <span>Bifurcar</span>
      </button>
    ` : '';

    const staleIds = AppState.getStaleDependentStageIds ? AppState.getStaleDependentStageIds() : [];
    const staleBannerHtml = isStale ? `
      <div class="px-5 py-3 badge-warn border-x-0 border-t-0 flex items-center justify-between gap-3 flex-wrap animate-attention-once" role="alert" data-stale-banner="${stageId}">
        <div class="flex items-start gap-2 min-w-0">
          <i data-lucide="alert-triangle" class="w-4 h-4 shrink-0 mt-0.5"></i>
          <div class="text-xs leading-snug">
            <strong class="font-bold">Conflicto tras cambio en Etapa ${this.esc(st.staleUpstream.sourceStageId)} — Re-verificar integración</strong>
            <span class="block">${this.esc(st.staleUpstream.conflictReason || st.staleUpstream.changedSummary)}</span>
          </div>
        </div>
        ${staleIds.length > 1 ? `
          <button type="button" data-action="sync-all-dependents" class="btn-brand px-3 py-1.5 text-xs shrink-0">
            <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
            <span>Sincronizar dependientes (${staleIds.length})</span>
          </button>
        ` : `
          <button type="button" data-action="sync-reverify" data-stage-id="${stageId}" class="btn-brand px-3 py-1.5 text-xs shrink-0">
            <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
            <span>Sincronizar y re-verificar</span>
          </button>
        `}
      </div>
    ` : (st.autoSyncNotice ? `
      <div class="px-5 py-2 badge-success border-x-0 border-t-0 flex items-center gap-2 text-xs" data-autosync-banner="${stageId}">
        <i data-lucide="check-circle-2" class="w-3.5 h-3.5 shrink-0"></i>
        <span class="font-medium">${this.esc(st.autoSyncNotice.message)}</span>
      </div>
    ` : '');

    // Vista compacta colapsada para fases ya verificadas (reduce scroll sin perder contexto)
    if (st.collapsed) {
      const paramSummary = window.ArtifactRenderer ? ArtifactRenderer.getNodeParamSummary(st) : '';
      return `
        <article
          id="stage-card-${stageId}"
          data-stage-id="${stageId}"
          class="ai-stepwise-card is-collapsed-phase rounded-2xl surface-1 border theme-border overflow-hidden"
          style="border-left: 5px solid ${pal.accent};"
        >
          <div class="px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
            <div class="flex items-center gap-2.5 min-w-0 flex-wrap">
              <span class="text-xs font-mono font-bold px-2 py-0.5 rounded-lg shrink-0" style="background-color: ${pal.badgeBg}; color: ${pal.badgeText}; border: 1px solid ${pal.border};">
                ${pal.symbol} ${stageId}
              </span>
              <h2 class="text-xs font-extrabold theme-text-primary">${this.esc(st.railTitle)}</h2>
              ${statusBadge}
              ${paramSummary ? `<span class="text-xs font-mono px-2 py-0.5 rounded surface-2 theme-text-secondary">${this.esc(paramSummary)}</span>` : ''}
              ${qaCount > 0 ? `<span class="text-xs font-mono px-2 py-0.5 rounded badge-brand">${qaCount} ${qaCount === 1 ? 'consulta' : 'consultas'}</span>` : ''}
            </div>

            <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
              ${forkButtonHtml}
              <button type="button" data-action="ask-stage" data-stage-id="${stageId}" class="btn-ghost-action px-2.5 py-1 text-xs" title="Hacer una pregunta anidada en esta etapa">
                <i data-lucide="message-circle-question" class="w-3.5 h-3.5 text-brand-500" aria-hidden="true"></i>
                <span>Preguntar</span>
              </button>
              <button type="button" data-action="toggle-collapse" data-stage-id="${stageId}" aria-expanded="false" class="btn-ghost-action px-2.5 py-1 text-xs">
                <span>Expandir</span>
                <i data-lucide="chevron-down" class="w-3.5 h-3.5" aria-hidden="true"></i>
              </button>
            </div>
          </div>
          ${staleBannerHtml}
        </article>
      `;
    }

    const seqStep = (this._buildingStage && this._buildingStage.stageId === stageId)
      ? this._buildingStage.step
      : 4;
    const hideCard = seqStep < 1 ? 'seq-block-hidden' : '';
    const hideStep1 = seqStep < 1 ? 'seq-block-hidden' : '';
    const hideStep2 = seqStep < 2 ? 'seq-block-hidden' : '';
    const hideStep3 = seqStep < 3 ? 'seq-block-hidden' : '';

    return `
      <article
        id="stage-card-${stageId}"
        data-stage-id="${stageId}"
        class="ai-stepwise-card rounded-2xl surface-1 border theme-border shadow-sm overflow-hidden ${AppState.activeStageId === stageId ? 'is-focused-card' : ''} ${hideCard}"
        style="border-left: 5px solid ${pal.accent};"
      >
        <!-- SUB-REGIÓN 1: CABECERA Y SÍNTESIS -->
        <header data-seq-step="1" class="px-5 py-4 space-y-3 ${hideStep1}">
          <div class="flex items-start justify-between gap-3 flex-wrap">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="text-xs font-mono font-bold px-2 py-1 rounded-lg shrink-0" style="background-color: ${pal.badgeBg}; color: ${pal.badgeText}; border: 1px solid ${pal.border};">
                ${pal.symbol} Etapa ${stageId}
              </span>
              <div class="min-w-0">
                <h2 class="text-sm font-extrabold theme-text-primary leading-snug">${this.esc(st.label)}</h2>
                ${isDes ? `<span class="text-xs font-mono theme-text-secondary">HTA ${this.esc(st.htaCode)} · Plan 1.2 · ${this.esc(st.filename)}</span>` : `<span class="text-xs font-mono theme-text-secondary">${this.esc(st.filename)}</span>`}
              </div>
            </div>

            <div class="flex items-center gap-1.5 flex-wrap shrink-0">
              ${statusBadge}
              <button type="button" data-action="start-refine" data-stage-id="${stageId}" class="btn-ghost-action px-2.5 py-1 text-xs" title="Refinar intención desde el compositor del chat">
                <i data-lucide="edit-3" class="w-3.5 h-3.5 text-amber-500" aria-hidden="true"></i>
                <span>Refinar prompt</span>
              </button>
              <button type="button" data-action="ask-stage" data-stage-id="${stageId}" class="btn-ghost-action px-2.5 py-1 text-xs" title="Preguntar o pedir explicación anidada en esta etapa">
                <i data-lucide="message-circle-question" class="w-3.5 h-3.5 text-brand-500" aria-hidden="true"></i>
                <span>Preguntar</span>
              </button>
              ${forkButtonHtml}
              <button type="button" data-action="toggle-collapse" data-stage-id="${stageId}" aria-expanded="true" aria-label="Contraer Etapa ${stageId}" class="btn-ghost-action px-2 py-1 text-xs">
                <i data-lucide="chevron-up" class="w-3.5 h-3.5" aria-hidden="true"></i>
              </button>
            </div>
          </div>

          <p class="text-xs theme-text-secondary leading-snug">${this.esc(st.subgoal)}</p>

          ${isDes && st.rubricBadge ? `
            <div class="flex items-center gap-2 flex-wrap text-xs">
              <span class="px-2.5 py-0.5 rounded-md badge-brand font-mono">${this.esc(st.rubricBadge)}</span>
            </div>
          ` : ''}
        </header>

        ${staleBannerHtml}

        <!-- SUB-REGIÓN 2: ASUNCIONES EDITABLES + CARGA + RESTABLECER -->
        <section data-seq-step="2" class="px-5 py-4 surface-2 border-t theme-border space-y-3 ${hideStep2}" aria-labelledby="assump-head-${stageId}">
          ${this.buildAssumptionsSectionInnerHtml(st)}
        </section>

        <!-- SUB-REGIÓN 3: CÓDIGO REAL REACTIVO + VERIFICACIÓN -->
        <section data-seq-step="3" class="px-5 py-4 border-t theme-border space-y-3 ${hideStep3}" aria-labelledby="code-head-${stageId}">
          ${this.buildCodeSectionInnerHtml(st)}
        </section>

        <!-- SUB-REGIÓN 4: PREGUNTAS Y EXPLICACIONES ANIDADAS EN ESTA FASE -->
        ${this.buildNestedQaSectionHtml(st)}
      </article>
    `;
  },

  buildSingleAssumptionFieldHtml(st, item) {
    const currentVal = st.params[item.key];
    const fieldId = `assump-${st.id}-${item.key}`;
    const helpHtml = item.help ? `<p class="assumption-help">${this.esc(item.help)}</p>` : '';

    if (item.control === 'select') {
      return `
        <div class="space-y-1" data-assumption-row="${st.id}-${item.key}" data-assumption-tier="${item.tier || 'core'}">
          <label for="${fieldId}" class="text-xs font-bold theme-text-primary block">${this.esc(item.label)}</label>
          ${helpHtml}
          <select
            id="${fieldId}"
            data-assumption-select="true"
            data-stage-id="${st.id}"
            data-param-key="${item.key}"
            class="w-full theme-input rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
          >
            ${item.options.map(opt => `<option value="${this.esc(opt.value)}" ${String(currentVal) === String(opt.value) ? 'selected' : ''}>${this.esc(opt.label)}</option>`).join('')}
          </select>
        </div>
      `;
    }

    return `
      <div class="space-y-1" data-assumption-row="${st.id}-${item.key}" data-assumption-tier="${item.tier || 'core'}">
        <span id="${fieldId}-lbl" class="text-xs font-bold theme-text-primary block">${this.esc(item.label)}</span>
        ${helpHtml}
        <div class="flex flex-wrap gap-2 pt-0.5" role="group" aria-labelledby="${fieldId}-lbl">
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
              >${this.esc(opt.label)}</button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  },

  buildAssumptionsSectionInnerHtml(st) {
    const schema = CodeTemplates.ASSUMPTION_SCHEMAS[st.id] || [];
    const coreItems = schema.filter(item => item.tier !== 'advanced');
    const advItems = schema.filter(item => item.tier === 'advanced');
    const totalCount = schema.length + (st.customAssumptions || []).length;
    const isDirty = AppState.isStageDirty(st.id);
    const showAdv = Boolean(st.showAdvancedAssumptions);

    const coreRowsHtml = coreItems.map(item => this.buildSingleAssumptionFieldHtml(st, item)).join('');
    const advRowsHtml = advItems.map(item => this.buildSingleAssumptionFieldHtml(st, item)).join('');

    const customHtml = (st.customAssumptions || []).length > 0 ? `
      <div class="flex flex-wrap gap-2" data-custom-assumptions="${st.id}">
        ${st.customAssumptions.map((txt, idx) => `
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg badge-brand text-xs font-medium">
            <span>+ ${this.esc(txt)}</span>
            <button type="button" data-action="remove-custom-assumption" data-stage-id="${st.id}" data-custom-idx="${idx}" aria-label="Quitar parámetro ${this.esc(txt)}" class="cursor-pointer font-bold px-1">×</button>
          </span>
        `).join('')}
      </div>
    ` : `<div class="hidden" data-custom-assumptions="${st.id}"></div>`;

    return `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2">
          <h3 id="assump-head-${st.id}" class="text-xs font-extrabold theme-text-primary">Asunciones editables</h3>
          <span class="text-xs font-mono font-bold px-2 py-0.5 rounded badge-brand" data-assump-count="${st.id}">${totalCount} activas</span>
        </div>
        <button
          type="button"
          data-action="reset-stage"
          data-stage-id="${st.id}"
          data-reset-stage-btn="${st.id}"
          class="btn-secondary px-2.5 py-1 text-xs ${isDirty ? '' : 'hidden'}"
        >
          <i data-lucide="history" class="w-3.5 h-3.5"></i>
          <span>Restablecer etapa</span>
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5" data-core-assumptions="${st.id}">
        ${coreRowsHtml}
      </div>

      ${customHtml}

      <div class="pt-1">
        <button
          type="button"
          data-action="toggle-advanced-assumptions"
          data-stage-id="${st.id}"
          aria-expanded="${showAdv ? 'true' : 'false'}"
          aria-controls="advanced-assumptions-${st.id}"
          class="btn-secondary px-2.5 py-1 text-xs"
        >
          <i data-lucide="${showAdv ? 'chevron-up' : 'chevron-down'}" class="w-3.5 h-3.5 text-brand-500"></i>
          <span>${showAdv ? 'Ocultar parámetros secundarios' : `Más parámetros (${advItems.length})`}</span>
        </button>
      </div>

      <div id="advanced-assumptions-${st.id}" data-advanced-assumptions="${st.id}" class="${showAdv ? 'space-y-3 pt-2.5 border-t theme-border' : 'hidden'}">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          ${advRowsHtml}
        </div>
        <form data-form="add-custom-assumption" data-stage-id="${st.id}" class="flex items-center gap-2 flex-wrap" novalidate>
          <label for="input-custom-assump-${st.id}" class="sr-only">Agregar parámetro a Etapa ${st.id}</label>
          <input
            id="input-custom-assump-${st.id}"
            type="text"
            placeholder="+ Agregar parámetro (ej. acks='all', max.poll.records=500)..."
            class="flex-1 min-w-[200px] theme-input rounded-lg px-2.5 py-1.5 text-xs"
          >
          <button type="submit" class="btn-secondary px-2.5 py-1.5 text-xs shrink-0">+ Agregar parámetro</button>
        </form>
      </div>
    `;
  },

  buildCodeLinesHtml(stageId) {
    const st = AppState.stages[stageId];
    const gen = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, AppState.getUpstreamContext(), []);

    if (st.codeEditMode) {
      const val = st.manualCode !== null ? st.manualCode : gen.rawCode;
      const lineCount = val.split('\n').length;
      return `
        <textarea
          data-manual-code="${stageId}"
          aria-label="Editor de código ${this.esc(st.filename)}"
          rows="${Math.max(11, lineCount + 1)}"
          class="code-editor-textarea w-full p-3 font-mono text-xs leading-relaxed focus:outline-none"
          spellcheck="false"
        >${this.esc(val)}</textarea>
      `;
    }

    const displayLines = st.manualCode !== null
      ? st.manualCode.split('\n').map(text => ({ text }))
      : gen.lines;

    return `
      <div class="code-lines-container py-2 font-mono text-xs" role="region" aria-label="Código reactivo ${this.esc(st.filename)}">
        ${displayLines.map((lineObj, idx) => {
          const lineNum = idx + 1;
          const highlighted = CodeTemplates.highlightLine(lineObj.text, st.language);
          return `
            <div class="code-line flex items-baseline px-3 py-0.5" data-stage-code-line="${stageId}-${lineNum}">
              <span class="code-line-num select-none w-7 pr-2.5 text-right shrink-0">${lineNum}</span>
              <span class="code-line-content flex-1 whitespace-pre">${highlighted}</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
  },

  buildVerificationPanelHtml(st) {
    const vState = AppState.getStageVerificationState(st.id);

    // ESTADO 1: Pendiente de verificación -> Único foco de acción primaria protagonista
    if (vState === 'pending') {
      return `
        <div class="verify-cta-bar is-pending" data-verify-bar="${st.id}" data-verify-state="pending">
          <button
            id="btn-verify-stage-${st.id}"
            type="button"
            data-action="verify-stage"
            data-stage-id="${st.id}"
            class="btn-verify-primary w-full"
          >
            <i data-lucide="play" class="w-4 h-4 shrink-0" aria-hidden="true"></i>
            <span>Verificar código y etapa</span>
          </button>
        </div>
      `;
    }

    // ESTADO 3: Cambios sin verificar (tras editar asunción o código después de verificar)
    if (vState === 'unverified_changes' || vState === 'stale') {
      const hintText = vState === 'stale'
        ? 'Un cambio en una etapa previa afecta esta configuración. Vuelve a comprobar para sincronizar.'
        : 'Ajustaste una asunción o editaste el código después de verificar. Comprueba nuevamente para validar el resultado.';
      return `
        <div class="verify-cta-bar is-reverify space-y-2" data-verify-bar="${st.id}" data-verify-state="${vState}">
          <div class="verify-recheck-hint flex items-start gap-2 text-xs leading-snug">
            <i data-lucide="alert-circle" class="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true"></i>
            <span>${this.esc(hintText)}</span>
          </div>
          <button
            id="btn-verify-stage-${st.id}"
            type="button"
            data-action="verify-stage"
            data-stage-id="${st.id}"
            class="btn-verify-recheck w-full"
          >
            <i data-lucide="refresh-cw" class="w-4 h-4 shrink-0" aria-hidden="true"></i>
            <span>Re-verificar cambios</span>
          </button>
        </div>
      `;
    }

    // ESTADO 2: Verificada -> Panel de Resultado Pedagógico + Cierre calmado
    const res = st.executionResult || PipelineSimulator.evaluateStage(
      st.id,
      st.params,
      AppState.globalLoadRate,
      st.customAssumptions,
      AppState.getUpstreamContext()
    );
    const isHealthy = res.status === 'healthy';
    const healthLabel = res.healthLabel || (isHealthy
      ? 'Óptimo'
      : (res.loadRate >= 10000 ? 'Requiere ajuste bajo carga alta' : 'Requiere ajuste en configuración'));
    const healthBadgeCls = isHealthy
      ? 'badge-success'
      : (res.status === 'bottleneck' ? 'badge-error' : 'badge-warn');
    const healthIcon = isHealthy
      ? 'shield-check'
      : (res.status === 'bottleneck' ? 'alert-octagon' : 'alert-triangle');

    const checks = Array.isArray(res.checks) && res.checks.length > 0
      ? res.checks.slice(0, 3)
      : [
          {
            status: isHealthy ? 'ok' : 'warn',
            text: `Latencia estimada: ${res.latencyMs} ms bajo ${PipelineSimulator.formatRateShort(res.loadRate)} (objetivo ≤ ${res.slaTargetMs} ms)`
          }
        ];

    const bottleneckHtml = (res.issues && res.issues.length > 0) ? `
      <div class="p-3 rounded-xl ${res.status === 'bottleneck' ? 'badge-error' : 'badge-warn'} space-y-2 animate-attention-once" role="alert">
        <div class="flex items-start gap-2">
          <i data-lucide="${res.status === 'bottleneck' ? 'alert-octagon' : 'alert-triangle'}" class="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true"></i>
          <div class="space-y-1 text-xs">
            <strong class="font-bold block">Diagnóstico en ${PipelineSimulator.formatInt(res.loadRate)} ev/s:</strong>
            <ul class="list-disc pl-4 space-y-0.5 leading-snug">
              ${res.issues.map(msg => `<li>${this.esc(msg)}</li>`).join('')}
            </ul>
          </div>
        </div>
        ${res.optimalFix ? `
          <div class="flex items-center gap-2 flex-wrap pt-1">
            <button type="button" data-action="apply-optimal-fix" data-stage-id="${st.id}" class="btn-primary px-3 py-1.5 text-xs">
              <i data-lucide="zap" class="w-3.5 h-3.5" aria-hidden="true"></i>
              <span>${this.esc(res.optimalFix.label)}</span>
            </button>
            ${AppState.isStageDirty(st.id) ? `
              <button type="button" data-action="reset-stage" data-stage-id="${st.id}" class="btn-ghost-action px-2.5 py-1.5 text-xs">
                <i data-lucide="history" class="w-3.5 h-3.5" aria-hidden="true"></i>
                <span>Restablecer</span>
              </button>
            ` : ''}
          </div>
        ` : ''}
      </div>
    ` : '';

    return `
      <div
        class="verify-result-card ${isHealthy ? 'is-optimal' : 'is-needs-adjust'} verify-result-enter"
        data-verify-bar="${st.id}"
        data-verify-state="verified"
        data-exec-panel="${st.id}"
        role="region"
        aria-label="Resultado de verificación de la Etapa ${st.id}"
      >
        <!-- Encabezado calmado (Cierre Gestalt): reemplaza el CTA primario por estado sereno + enlace discreto -->
        <div class="verify-result-header flex items-center justify-between gap-2.5 flex-wrap">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="verify-result-title inline-flex items-center gap-1.5 text-xs font-extrabold theme-text-primary">
              <span class="verify-check-icon-ok font-mono text-sm leading-none" aria-hidden="true">✓</span>
              <span>Etapa verificada</span>
            </span>
            <span class="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${healthBadgeCls}" data-verify-health="${st.id}">
              <i data-lucide="${healthIcon}" class="w-3.5 h-3.5 shrink-0" aria-hidden="true"></i>
              <span>${this.esc(healthLabel)}</span>
            </span>
          </div>

          <div class="flex items-center gap-2.5 shrink-0 flex-wrap">
            <span class="text-xs font-mono theme-text-secondary">✓ Verificada · ${this.esc(res.executedAt)}</span>
            <button
              id="btn-verify-stage-${st.id}"
              type="button"
              data-action="verify-stage"
              data-stage-id="${st.id}"
              class="btn-verify-rerun text-xs"
            >
              <i data-lucide="rotate-cw" class="w-3.5 h-3.5 shrink-0" aria-hidden="true"></i>
              <span>Volver a ejecutar</span>
            </button>
          </div>
        </div>

        <!-- 2–3 comprobaciones concretas en lenguaje natural derivadas de las asunciones activas -->
        <ul class="verify-checks-list space-y-1.5" data-verify-checks="${st.id}" aria-label="Comprobaciones validadas en Etapa ${st.id}">
          ${checks.map(chk => {
            const iconName = chk.status === 'ok' ? 'check' : (chk.status === 'warn' ? 'alert-triangle' : 'x-circle');
            return `
              <li class="verify-check-item flex items-start gap-2 text-xs leading-snug">
                <i data-lucide="${iconName}" class="w-3.5 h-3.5 shrink-0 mt-0.5 verify-check-icon-${chk.status}" aria-hidden="true"></i>
                <span class="theme-text-primary">${this.esc(chk.text)}</span>
              </li>
            `;
          }).join('')}
        </ul>

        <!-- Métricas técnicas en grilla simétrica -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div class="p-2.5 rounded-xl surface-1 space-y-0.5">
            <span class="theme-text-secondary block">Carga simulada</span>
            <strong class="font-mono theme-text-primary block">${PipelineSimulator.formatInt(res.processedPerSec)} ev/s</strong>
          </div>
          <div class="p-2.5 rounded-xl surface-1 space-y-0.5">
            <span class="theme-text-secondary block">Latencia estimada</span>
            <strong class="font-mono theme-text-primary block">${res.latencyMs} ms <span class="font-normal theme-text-secondary">/ ${res.slaTargetMs}</span></strong>
          </div>
          <div class="p-2.5 rounded-xl surface-1 space-y-0.5">
            <span class="theme-text-secondary block">HDFS (x${res.hdfsReplication})</span>
            <strong class="font-mono theme-text-primary block">${res.hdfsGbPerHour} GB/h</strong>
          </div>
          <div class="p-2.5 rounded-xl surface-1 space-y-0.5">
            <span class="theme-text-secondary block">Salud técnica</span>
            <strong class="font-mono theme-text-primary block">${isHealthy ? 'Óptimo' : (res.status === 'bottleneck' ? 'Saturado' : 'Ajustable')}</strong>
          </div>
        </div>

        ${bottleneckHtml}

        <!-- Muestra de salida ejecutable -->
        <div class="rounded-xl code-surface overflow-hidden">
          <div class="px-3 py-1.5 code-header-surface flex items-center justify-between gap-2 text-xs">
            <span class="font-mono font-bold code-header-text">${this.esc(res.previewTitle)}</span>
            <span class="font-mono code-muted-text">${this.esc(PipelineSimulator.formatRateShort(res.loadRate))}</span>
          </div>
          <pre class="p-3 font-mono text-xs leading-relaxed overflow-x-auto code-output-text">${this.esc(res.previewLines.join('\n'))}</pre>
        </div>
      </div>
    `;
  },

  buildExecutionOutputHtml(st) {
    return this.buildVerificationPanelHtml(st);
  },

  buildCodeSectionInnerHtml(st) {
    const vState = AppState.getStageVerificationState(st.id);
    const syncLabel = st.codeEditMode
      ? 'Edición manual'
      : (vState === 'unverified_changes' ? 'Cambios locales' : 'Sincronizado');
    const syncCls = vState === 'unverified_changes' ? 'badge-warn' : 'badge-success';

    return `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2 flex-wrap">
          <h3 id="code-head-${st.id}" class="text-xs font-extrabold theme-text-primary">Código reactivo</h3>
          <span class="text-xs font-mono px-2 py-0.5 rounded surface-2 theme-text-primary">${this.esc(st.filename)}</span>
          <span id="code-sync-status-${st.id}" class="text-xs font-mono px-2 py-0.5 rounded ${syncCls}" aria-live="polite">
            ${syncLabel}
          </span>
        </div>

        <div class="flex items-center gap-1.5">
          <button type="button" data-action="toggle-code-edit" data-stage-id="${st.id}" class="btn-ghost-action px-2.5 py-1 text-xs">
            <i data-lucide="${st.codeEditMode ? 'eye' : 'code-2'}" class="w-3.5 h-3.5" aria-hidden="true"></i>
            <span>${st.codeEditMode ? 'Ver resaltado' : 'Editar código'}</span>
          </button>
          <button type="button" data-action="copy-stage-code" data-stage-id="${st.id}" class="btn-ghost-action px-2.5 py-1 text-xs">
            <i data-lucide="copy" class="w-3.5 h-3.5" aria-hidden="true"></i>
            <span>Copiar</span>
          </button>
        </div>
      </div>

      <div id="code-box-${st.id}" class="code-surface rounded-xl border theme-border overflow-x-auto">
        ${this.buildCodeLinesHtml(st.id)}
      </div>

      <div id="verify-panel-${st.id}" data-verify-panel="${st.id}">
        ${this.buildVerificationPanelHtml(st)}
      </div>
    `;
  },

  // ============================================================================
  // ACTUALIZACIÓN REACTIVA IN-PLACE (PRESERVA FOCO + FLASH 450 MS)
  // ============================================================================
  patchCardAfterAssumptionChange({ stageId, affectedLines, impactedDownstream, expandedAdvanced }) {
    const st = AppState.stages[stageId];
    if (!st) return;

    const card = document.getElementById(`stage-card-${stageId}`);
    if (card) {
      if (expandedAdvanced) {
        const assumpSec = card.querySelector(`[aria-labelledby="assump-head-${stageId}"]`);
        if (assumpSec) assumpSec.innerHTML = this.buildAssumptionsSectionInnerHtml(st);
      } else {
        card.querySelectorAll('[data-action="set-assumption-chip"]').forEach(btn => {
          const key = btn.getAttribute('data-param-key');
          const val = btn.getAttribute('data-param-value');
          const active = String(st.params[key]) === String(val);
          btn.classList.toggle('is-selected', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        card.querySelectorAll('[data-assumption-select="true"]').forEach(sel => {
          const key = sel.getAttribute('data-param-key');
          if (sel.value !== String(st.params[key])) sel.value = String(st.params[key]);
        });

        const schema = CodeTemplates.ASSUMPTION_SCHEMAS[stageId] || [];
        const countBadge = card.querySelector(`[data-assump-count="${stageId}"]`);
        if (countBadge) countBadge.innerText = `${schema.length + st.customAssumptions.length} activas`;

        const resetBtn = card.querySelector(`[data-reset-stage-btn="${stageId}"]`);
        if (resetBtn) {
          resetBtn.classList.toggle('hidden', !AppState.isStageDirty(stageId));
        }

        const customWrap = card.querySelector(`[data-custom-assumptions="${stageId}"]`);
        if (customWrap) {
          if (st.customAssumptions.length > 0) {
            customWrap.className = 'flex flex-wrap gap-2';
            customWrap.innerHTML = st.customAssumptions.map((txt, idx) => `
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg badge-brand text-xs font-medium">
                <span>+ ${this.esc(txt)}</span>
                <button type="button" data-action="remove-custom-assumption" data-stage-id="${stageId}" data-custom-idx="${idx}" aria-label="Quitar parámetro ${this.esc(txt)}" class="cursor-pointer font-bold px-1">×</button>
              </span>
            `).join('');
          } else {
            customWrap.className = 'hidden';
            customWrap.innerHTML = '';
          }
        }
      }
    }

    const codeBox = document.getElementById(`code-box-${stageId}`);
    if (codeBox) {
      codeBox.innerHTML = this.buildCodeLinesHtml(stageId);
      this.flashCodeLines(stageId, affectedLines);
    }

    const syncPill = document.getElementById(`code-sync-status-${stageId}`);
    if (syncPill) {
      syncPill.innerText = affectedLines && affectedLines.length > 0
        ? `Líneas actualizadas (${affectedLines.join(', ')})`
        : 'Actualizado';
      syncPill.className = 'text-xs font-mono px-2 py-0.5 rounded badge-brand';
      clearTimeout(this._flashTimers[`pill-${stageId}`]);
      this._flashTimers[`pill-${stageId}`] = setTimeout(() => {
        if (syncPill) {
          const isUnverified = AppState.getStageVerificationState(stageId) === 'unverified_changes';
          syncPill.innerText = isUnverified ? 'Cambios locales' : 'Sincronizado';
          syncPill.className = `text-xs font-mono px-2 py-0.5 rounded ${isUnverified ? 'badge-warn' : 'badge-success'}`;
        }
      }, 1700);
    }

    this.patchStageVerificationUI(stageId);

    if (Array.isArray(impactedDownstream) && impactedDownstream.length > 0) {
      impactedDownstream.forEach(depId => this.rerenderSinglePhaseSection(depId));
    }

    this.renderHeaderSync();
    this.renderComposerContextBar();
    this.syncChatInputState();
    if (window.lucide) lucide.createIcons();
  },

  patchStageVerificationUI(stageId) {
    const st = AppState.stages[stageId];
    if (!st) return;

    const statusWrap = document.querySelector(`[data-stage-status-wrap="${stageId}"]`);
    if (statusWrap) {
      statusWrap.innerHTML = this.buildStageStatusBadgeHtml(stageId);
    }

    const panelEl = document.getElementById(`verify-panel-${stageId}`);
    if (panelEl) {
      panelEl.innerHTML = this.buildVerificationPanelHtml(st);
    }

    const sectionEl = document.getElementById(`phase-section-${stageId}`);
    if (sectionEl) {
      const vState = AppState.getStageVerificationState(stageId);
      const pal = AppState.getStagePalette(stageId);
      const stateKind = vState === 'pending' ? 'active' : vState;
      sectionEl.dataset.phaseState = stateKind;
      sectionEl.classList.remove('is-pending', 'is-active', 'is-verified', 'is-stale', 'is-unverified_changes', 'is-available');
      sectionEl.classList.add(`is-${stateKind}`);

      const marker = sectionEl.querySelector('.phase-rail-marker');
      if (marker) {
        marker.classList.remove('state-pending', 'state-active', 'state-verified', 'state-stale', 'state-unverified_changes', 'state-available');
        marker.classList.add(`state-${stateKind}`);
        if (stateKind === 'verified') {
          marker.textContent = '✓';
          marker.removeAttribute('style');
        } else if (stateKind === 'stale' || stateKind === 'unverified_changes') {
          marker.textContent = '↻';
          marker.removeAttribute('style');
        } else if (stateKind === 'active') {
          marker.textContent = stageId;
          marker.setAttribute('style', `border-color: ${pal.accent}; background-color: ${pal.badgeBg}; color: ${pal.badgeText};`);
        }
      }

      const line = sectionEl.querySelector('.phase-rail-line');
      if (line) {
        line.classList.remove('state-pending', 'state-active', 'state-verified', 'state-stale', 'state-unverified_changes', 'state-available');
        line.classList.add(`state-${stateKind}`);
      }
    }

    if (window.lucide) lucide.createIcons();
  },

  patchCardExecutionOutput(stageId) {
    this.patchStageVerificationUI(stageId);
  },

  rerenderSinglePhaseSection(stageId) {
    const existing = document.getElementById(`phase-section-${stageId}`);
    if (!existing) return;
    const unlockedIds = (AppState.unlockOrder || []).filter(id => AppState.isStageUnlocked(id));
    CodeTemplates.STAGE_ORDER.forEach(id => {
      if (AppState.isStageUnlocked(id) && !unlockedIds.includes(id)) unlockedIds.push(id);
    });
    const isLast = unlockedIds.length > 0 && unlockedIds[unlockedIds.length - 1] === stageId;
    const tmp = document.createElement('div');
    tmp.innerHTML = this.buildPhaseSectionHtml(stageId, null, isLast).trim();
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
  // COMPOSITOR ANCLADO EN LA PARTE INFERIOR (REFINAR / PREGUNTAR / AVANZAR)
  // ============================================================================
  getGuidedPromptInfo() {
    if (AppState.refiningStageId) {
      const st = AppState.stages[AppState.refiningStageId];
      const preset = st && st.redefinePresets && st.redefinePresets[0];
      return {
        mode: 'refine',
        targetId: AppState.refiningStageId,
        prompt: preset ? preset.expectation : `Mejorar configuración de Etapa ${AppState.refiningStageId}`
      };
    }

    if (AppState.askingStageId) {
      return {
        mode: 'ask',
        targetId: AppState.askingStageId,
        prompt: ''
      };
    }

    const available = AppState.getNextAvailableStageIds();
    const pendingVal = AppState.getPendingVerificationStageIds();
    if (available.length === 0 && pendingVal.length > 0) {
      const preferredWait = (AppState.activeStageId && pendingVal.includes(AppState.activeStageId))
        ? AppState.activeStageId
        : pendingVal[0];
      return { mode: 'waiting', waitingId: preferredWait, targetId: null, prompt: '' };
    }
    if (available.length === 0) {
      return { mode: 'complete', targetId: null, prompt: '' };
    }

    const targetId = (available.length > 1 && available.includes(AppState.preferredParallelStageId))
      ? AppState.preferredParallelStageId
      : available[0];
    const st = AppState.stages[targetId];
    return {
      mode: 'next_stage',
      available,
      targetId,
      stage: st,
      prompt: st ? st.defaultPrompt : ''
    };
  },

  renderComposerContextBar() {
    const bar = document.getElementById('chat-composer-suggestions');
    if (!bar) return;

    // 0a. Mientras la IA construye progresivamente los bloques de una etapa (t = 0 → 1,050 ms)
    if (this._buildingStage) {
      const bSt = AppState.stages[this._buildingStage.stageId];
      bar.innerHTML = `
        <div class="flex items-center gap-2 text-xs" data-composer-sequencing="build" role="status" aria-live="polite">
          <span class="inline-flex items-center gap-1" aria-hidden="true">
            <span class="ai-thinking-dot"></span>
            <span class="ai-thinking-dot"></span>
            <span class="ai-thinking-dot"></span>
          </span>
          <span class="font-semibold theme-text-secondary">
            Construyendo Etapa ${this.esc(this._buildingStage.stageId)} (${this.esc(bSt ? bSt.railTitle : '')}) paso a paso...
          </span>
        </div>
      `;
      return;
    }

    // 0b. Mientras se ejecuta la coreografía secuencial de refinamiento (t = 0 → 1,180 ms)
    if (this._refiningAnimStageId) {
      const rSt = AppState.stages[this._refiningAnimStageId];
      bar.innerHTML = `
        <div class="flex items-center gap-2 text-xs" data-composer-sequencing="refine" role="status" aria-live="polite">
          <span class="text-xs font-mono font-bold px-2.5 py-0.5 rounded-lg badge-warn inline-flex items-center gap-1.5">
            <i data-lucide="hammer" class="w-3.5 h-3.5"></i>
            <span>Forjando refinamiento en Etapa ${this.esc(this._refiningAnimStageId)} (${this.esc(rSt ? rSt.railTitle : '')})...</span>
          </span>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    // 1. Modo refinamiento contextual de una etapa previa
    if (AppState.refiningStageId) {
      const st = AppState.stages[AppState.refiningStageId];
      const presets = (st && st.redefinePresets) || [];
      bar.innerHTML = `
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2 flex-wrap">
            <span id="pill-refining-stage" class="text-xs font-mono font-bold px-2.5 py-1 rounded-lg badge-warn inline-flex items-center gap-1.5">
              <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
              <span>Refinando Etapa ${this.esc(st.id)} (${this.esc(st.railTitle)})</span>
            </span>
            ${presets.map((pr, idx) => `
              <button type="button" data-action="apply-refine-preset" data-stage-id="${st.id}" data-preset-idx="${idx}" class="btn-secondary px-2.5 py-1 text-xs">
                <i data-lucide="wand-2" class="w-3.5 h-3.5 text-amber-500"></i>
                <span>${this.esc(pr.label)}</span>
              </button>
            `).join('')}
          </div>
          <button type="button" data-action="cancel-refine" class="btn-secondary px-2.5 py-1 text-xs shrink-0">
            <i data-lucide="x" class="w-3.5 h-3.5"></i>
            <span>Cancelar (Esc)</span>
          </button>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    // 2. Modo consulta anidada dirigida a una fase específica (+ chip rápido 1-clic de explicación)
    if (AppState.askingStageId) {
      const st = AppState.stages[AppState.askingStageId];
      const pal = AppState.getStagePalette(st.id);
      bar.innerHTML = `
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2 flex-wrap">
            <span id="pill-asking-stage" class="text-xs font-mono font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5" style="background-color: ${pal.badgeBg}; color: ${pal.badgeText}; border: 1px solid ${pal.border};">
              <i data-lucide="message-circle-question" class="w-3.5 h-3.5"></i>
              <span>Preguntando en Fase ${this.esc(st.id)} (${this.esc(st.railTitle)})</span>
            </span>
            <button id="btn-ask-quick-explain" type="button" data-action="explain-stage" data-stage-id="${st.id}" class="btn-secondary px-2.5 py-1 text-xs">
              <i data-lucide="help-circle" class="w-3.5 h-3.5 text-brand-500"></i>
              <span>¿Cómo funciona esta etapa?</span>
            </button>
          </div>
          <button type="button" data-action="cancel-ask" class="btn-secondary px-2.5 py-1 text-xs shrink-0">
            <i data-lucide="x" class="w-3.5 h-3.5"></i>
            <span>Cancelar (Esc)</span>
          </button>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    const info = this.getGuidedPromptInfo();

    if (info.mode === 'waiting') {
      const waitId = info.waitingId;
      const vState = AppState.getStageVerificationState(waitId);
      const isReverify = vState === 'unverified_changes' || vState === 'stale';
      const guideText = isReverify
        ? `Re-verifica los cambios de la Etapa ${waitId} en la tarjeta superior para continuar`
        : (waitId === '05'
          ? `Verifica la Etapa ${waitId} en la tarjeta superior para completar el pipeline`
          : `Verifica la Etapa ${waitId} en la tarjeta superior para desbloquear el siguiente paso`);
      bar.innerHTML = `
        <div
          class="composer-verify-guide ${isReverify ? 'is-reverify' : 'is-pending'} flex items-center justify-between gap-2 text-xs"
          data-composer-verify-guide="${this.esc(waitId)}"
          data-verify-state="${this.esc(vState)}"
          role="status"
          aria-live="polite"
        >
          <div class="flex items-center gap-2 min-w-0">
            <i data-lucide="${isReverify ? 'refresh-cw' : 'arrow-up-circle'}" class="w-4 h-4 shrink-0 ${isReverify ? 'verify-guide-icon-warn' : 'verify-guide-icon-pending'}" aria-hidden="true"></i>
            <span class="theme-text-primary font-medium truncate">${this.esc(guideText)}</span>
          </div>
          <button type="button" data-action="focus-verify-stage" data-stage-id="${this.esc(waitId)}" class="btn-ghost-link text-xs shrink-0">
            <span>Ir a Etapa ${this.esc(waitId)}</span>
          </button>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    if (info.mode === 'complete') {
      bar.innerHTML = `
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-xs font-bold theme-text-secondary">Sugerencias:</span>
          <button type="button" data-action="ask-quick-question" data-question="¿Cómo escala Kafka con 6 particiones bajo 15k ev/s?" class="btn-secondary px-2.5 py-1 text-xs">
            ¿Cómo escala Kafka a 15k ev/s?
          </button>
          <button type="button" data-action="ask-quick-question" data-question="¿Por qué usar Avro en la etapa 01?" class="btn-secondary px-2.5 py-1 text-xs">
            ¿Por qué Avro en etapa 01?
          </button>
          <button type="button" onclick="openDeliverableModal()" class="btn-primary px-3 py-1 text-xs">
            <i data-lucide="download" class="w-3.5 h-3.5"></i>
            <span>Exportar Código + Guía</span>
          </button>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    const isParallel = info.available && info.available.length > 1;
    if (isParallel) {
      bar.innerHTML = `
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-xs font-bold theme-text-secondary">Elige siguiente ruta (en cualquier orden):</span>
          ${info.available.map(id => {
            const optSt = AppState.stages[id];
            const optPal = AppState.getStagePalette(id);
            return `
              <button
                type="button"
                data-action="send-suggested-stage"
                data-stage-id="${id}"
                class="btn-brand px-3 py-1.5 text-xs"
              >
                <span>${optPal.symbol} Iniciar Etapa ${id}: ${this.esc(optSt.railTitle)}</span>
              </button>
            `;
          }).join('')}
        </div>
      `;
    } else {
      const st = info.stage;
      const pal = AppState.getStagePalette(info.targetId);
      const isInitialStart = AppState.getUnlockedCount() === 0;
      bar.innerHTML = `
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-xs font-bold theme-text-secondary">${isInitialStart ? 'Primer paso sugerido:' : 'Siguiente sugerido:'}</span>
          <button
            id="btn-composer-quick-stage"
            type="button"
            data-action="send-suggested-stage"
            data-stage-id="${info.targetId}"
            class="${isInitialStart ? 'btn-brand' : 'btn-secondary'} px-3 py-1.5 text-xs"
          >
            <span>${pal.symbol} Enviar Etapa ${info.targetId}: ${this.esc(st.railTitle)}</span>
          </button>
        </div>
      `;
    }
    if (window.lucide) lucide.createIcons();
  },

  syncChatInputState() {
    const input = document.getElementById('chat-input');
    const sendBtn = document.getElementById('btn-chat-send');
    const footer = document.getElementById('chat-composer-footer');
    if (!input) return;

    if (footer) {
      footer.dataset.composerMode = AppState.refiningStageId
        ? 'refine'
        : (AppState.askingStageId ? 'ask' : 'normal');
    }

    const isDes = window.isDesignerMode && window.isDesignerMode();
    if (this._buildingStage) {
      input.placeholder = `Estructurando Etapa ${this._buildingStage.stageId}...`;
    } else if (this._refiningAnimStageId) {
      input.placeholder = `Forjando refinamiento en Etapa ${this._refiningAnimStageId}...`;
    } else if (AppState.refiningStageId) {
      input.placeholder = `Escribe el ajuste para refinar la Etapa ${AppState.refiningStageId}...`;
    } else if (AppState.askingStageId) {
      input.placeholder = `Escribe tu pregunta sobre la Etapa ${AppState.askingStageId} (se anidará en su sección)...`;
    } else {
      const info = this.getGuidedPromptInfo();
      if (info.mode === 'next_stage' && info.stage) {
        input.placeholder = (isDes && this.demoTypingEnabled)
          ? `Escribe o presiona teclas para redactar Etapa ${info.targetId} (Alt+T alterna demo)...`
          : `Describe la Etapa ${info.targetId} (${info.stage.railTitle}) o haz una pregunta...`;
      } else if (info.mode === 'waiting') {
        input.placeholder = `Haz una pregunta sobre la Etapa ${info.waitingId} o verifica su código arriba...`;
      } else {
        input.placeholder = 'Haz una pregunta sobre cualquier etapa (ej. ¿Por qué Avro en etapa 01?)...';
      }
    }

    if (sendBtn) {
      const hasVal = input.value.trim().length > 0;
      sendBtn.className = `${hasVal ? 'btn-brand' : 'btn-secondary'} px-3.5 py-2 text-xs shrink-0`;
    }
  },

  autoResizeTextarea(ta) {
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(132, Math.max(42, ta.scrollHeight))}px`;
  },

  resetGuidedTypingCursor(clearInput = false) {
    this.demoTypingCursor = 0;
    this.demoTypingTargetStageId = null;
    if (clearInput) {
      const ta = document.getElementById('chat-input');
      if (ta) {
        ta.value = '';
        this.autoResizeTextarea(ta);
      }
    }
  },

  toggleDemoTyping() {
    const isDes = window.isDesignerMode && window.isDesignerMode();
    this.demoTypingEnabled = !this.demoTypingEnabled;
    this.resetGuidedTypingCursor(false);
    this.syncDemoTypingUI();
    this.syncChatInputState();
    if (window.showToast) {
      window.showToast(
        isDes
          ? (this.demoTypingEnabled ? 'Tipeo demo ON (Alt+T): presiona teclas en el chat para escribir el paso.' : 'Tipeo demo OFF: escritura libre activada.')
          : (this.demoTypingEnabled ? 'Escritura asistida activada.' : 'Escritura libre activada.'),
        'info'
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
    if (lbl) lbl.innerText = this.demoTypingEnabled ? 'Tipeo demo: ON' : 'Tipeo demo: OFF';
  },

  bindChatComposerEvents() {
    const form = document.getElementById('form-chat-composer');
    const ta = document.getElementById('chat-input');
    if (!form || !ta) return;

    ta.addEventListener('input', () => {
      ta.classList.remove('input-error-active');
      AppState.dismissEphemeralNotice();
      this.autoResizeTextarea(ta);
      const info = this.getGuidedPromptInfo();
      if (info.prompt && info.prompt.startsWith(ta.value)) {
        this.demoTypingTargetStageId = info.targetId;
        this.demoTypingCursor = ta.value.length;
      } else {
        this.demoTypingCursor = ta.value.length;
      }
      this.syncChatInputState();
    });

    ta.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Escape') {
        if (AppState.refiningStageId) {
          e.preventDefault();
          AppState.cancelRefineStage();
          return;
        }
        if (AppState.askingStageId) {
          e.preventDefault();
          AppState.cancelAskStage();
          return;
        }
      }

      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const info = this.getGuidedPromptInfo();
        if (this.demoTypingEnabled && info.prompt && info.prompt.startsWith(ta.value) && ta.value.length > 0 && ta.value.length < info.prompt.length) {
          ta.value = info.prompt;
        }
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        return;
      }

      if (!this.demoTypingEnabled) return;
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Tab' || e.key === 'Escape' || e.key.startsWith('Arrow')) return;

      const info = this.getGuidedPromptInfo();
      if (info.mode === 'next_stage' && info.prompt && e.key.length === 1) {
        e.preventDefault();
        ta.classList.remove('input-error-active');
        AppState.dismissEphemeralNotice();
        if (this.demoTypingTargetStageId !== info.targetId) {
          this.demoTypingTargetStageId = info.targetId;
          this.demoTypingCursor = 0;
          ta.value = '';
        }
        this.demoTypingCursor = Math.min(info.prompt.length, this.demoTypingCursor + 4);
        ta.value = info.prompt.slice(0, this.demoTypingCursor);
        this.autoResizeTextarea(ta);
        this.syncChatInputState();
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = ta.value.trim();
      if (!val) {
        ta.classList.add('input-error-active');
        AppState.showEphemeralNotice({
          message: 'Escribe tu requerimiento o elige una sugerencia para continuar.',
          type: 'info',
          durationMs: 4000
        });
        ta.focus();
        return;
      }
      ta.classList.remove('input-error-active');
      ta.value = '';
      this.autoResizeTextarea(ta);
      this.resetGuidedTypingCursor(false);
      AppState.handleUserChatSubmit(val);
      this.syncChatInputState();
    });
  },

  // ============================================================================
  // DELEGACIÓN GLOBAL DE CLICS, SELECTS Y FORMULARIOS
  // ============================================================================
  bindGlobalDelegation() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;

      const action = btn.getAttribute('data-action');
      const stageId = btn.getAttribute('data-stage-id');

      if (action === 'dismiss-ephemeral') {
        AppState.dismissEphemeralNotice();
        return;
      }
      if (action === 'dismiss-undo-banner') {
        this.hideBranchUndoBanner();
        return;
      }
      if (action === 'ephemeral-go-stage') {
        AppState.dismissEphemeralNotice();
        if (stageId) AppState.attemptOpenStage(stageId);
        return;
      }

      if (action === 'pending-stage-click' || action === 'artifact-node-click') {
        AppState.attemptOpenStage(stageId);
      } else if (action === 'send-suggested-stage') {
        const st = AppState.stages[stageId];
        AppState.unlockStageWithPrompt(stageId, st ? st.defaultPrompt : '');
      } else if (action === 'ask-quick-question') {
        const q = btn.getAttribute('data-question');
        if (q) AppState.postStageExplanationTurn(null, q);
      } else if (action === 'explain-stage') {
        AppState.postStageExplanationTurn(stageId);
      } else if (action === 'ask-stage') {
        AppState.startAskStage(stageId);
      } else if (action === 'cancel-ask') {
        AppState.cancelAskStage();
      } else if (action === 'start-refine') {
        AppState.startRefineStage(stageId);
      } else if (action === 'cancel-refine') {
        AppState.cancelRefineStage();
      } else if (action === 'apply-refine-preset') {
        const idx = parseInt(btn.getAttribute('data-preset-idx'), 10);
        const st = AppState.stages[stageId];
        const preset = st && st.redefinePresets ? st.redefinePresets[idx] : null;
        if (preset) AppState.applyIntentRefinement(stageId, preset.expectation, preset.idealPrompt);
      } else if (action === 'set-assumption-chip') {
        AppState.dismissEphemeralNotice();
        AppState.updateStageAssumption(stageId, btn.getAttribute('data-param-key'), btn.getAttribute('data-param-value'));
      } else if (action === 'toggle-advanced-assumptions') {
        AppState.toggleAdvancedAssumptions(stageId);
      } else if (action === 'remove-custom-assumption') {
        AppState.removeCustomAssumption(stageId, parseInt(btn.getAttribute('data-custom-idx'), 10));
      } else if (action === 'set-global-load-rate' || action === 'set-load-rate') {
        AppState.dismissEphemeralNotice();
        AppState.setGlobalLoadRate(parseInt(btn.getAttribute('data-rate'), 10));
      } else if (action === 'verify-stage') {
        AppState.verifyAndExecuteStage(stageId);
      } else if (action === 'focus-verify-stage') {
        if (stageId && AppState.stages[stageId]) {
          AppState.stages[stageId].collapsed = false;
          AppState.activeStageId = stageId;
          this.rerenderSinglePhaseSection(stageId);
          this.scrollToElement(`verify-panel-${stageId}`);
          setTimeout(() => {
            const btnFocus = document.getElementById(`btn-verify-stage-${stageId}`);
            if (btnFocus) btnFocus.focus();
          }, 120);
        }
      } else if (action === 'apply-optimal-fix') {
        AppState.applyOptimalBottleneckFix(stageId);
      } else if (action === 'sync-reverify') {
        AppState.syncAndReverifyStage(stageId);
      } else if (action === 'sync-all-dependents') {
        AppState.syncAllDependentStages();
      } else if (action === 'reset-stage') {
        AppState.resetStage(stageId);
      } else if (action === 'toggle-collapse') {
        AppState.dismissEphemeralNotice();
        AppState.toggleStageCollapse(stageId);
      } else if (action === 'toggle-code-edit') {
        AppState.toggleCodeEditMode(stageId);
      } else if (action === 'copy-stage-code') {
        const code = AppState.getStageCodeText(stageId);
        if (navigator.clipboard && code) {
          navigator.clipboard.writeText(code).then(() => {
            if (window.showToast) window.showToast(`Código ${AppState.stages[stageId].filename} copiado.`, 'success');
          }).catch(() => {});
        }
      } else if (action === 'fork-from-stage') {
        if (window.BranchManager) BranchManager.openBranchPopover(stageId, btn);
      } else if (action === 'open-fork-modal') {
        if (window.BranchManager) BranchManager.openBranchPopover(null, btn);
      } else if (action === 'switch-branch') {
        const branchId = btn.getAttribute('data-branch-id');
        if (branchId) AppState.setActiveBranch(branchId);
      } else if (action === 'adopt-active-branch') {
        AppState.adoptBranchAsPrimary();
      } else if (action === 'open-compare-modal') {
        if (window.BranchManager) BranchManager.openCompareModal();
      } else if (action === 'delete-active-branch') {
        if (window.BranchManager) BranchManager.confirmDeleteActiveBranch();
      } else if (action === 'undo-remove-branch') {
        this.hideBranchUndoBanner();
        AppState.undoRemoveBranch();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const svgBtn = e.target.closest('[data-action="artifact-node-click"]');
      if (svgBtn) {
        e.preventDefault();
        AppState.attemptOpenStage(svgBtn.getAttribute('data-stage-id'));
      }
    });

    document.addEventListener('change', (e) => {
      const sel = e.target.closest('[data-assumption-select="true"]');
      if (sel) {
        AppState.dismissEphemeralNotice();
        AppState.updateStageAssumption(sel.getAttribute('data-stage-id'), sel.getAttribute('data-param-key'), sel.value);
      }
    });

    document.addEventListener('input', (e) => {
      const ta = e.target.closest('[data-manual-code]');
      if (ta) AppState.setManualCode(ta.getAttribute('data-manual-code'), ta.value);
    });

    document.addEventListener('submit', (e) => {
      const form = e.target.closest('[data-form="add-custom-assumption"]');
      if (!form) return;
      e.preventDefault();
      const stageId = form.getAttribute('data-stage-id');
      const inp = document.getElementById(`input-custom-assump-${stageId}`);
      const val = inp ? inp.value.trim() : '';
      if (!val) {
        if (inp) {
          inp.classList.add('input-error-active');
          inp.focus();
        }
        AppState.showEphemeralNotice({
          message: `Escribe un parámetro antes de añadirlo a la Etapa ${stageId}.`,
          type: 'info',
          durationMs: 4000
        });
        return;
      }
      if (inp) {
        inp.classList.remove('input-error-active');
        inp.value = '';
      }
      AppState.addCustomAssumption(stageId, val);
    });
  }
};

window.StepwiseWorkbench = StepwiseWorkbench;
