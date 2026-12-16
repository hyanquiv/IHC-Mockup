/**
 * DATAFORGE — Motor Conversacional Stepwise por Secciones Verticales de Fase
 * - Eje vertical de 5 fases en el chat (verificadas colapsables, activa destacada, futuras ligeras)
 * - Preguntas y explicaciones anidadas dentro de cada Sección de Fase (Sensecape, UIST '23)
 * - Avisos de bloqueo/límite efímeros con auto-desaparición (<= 4 s o al actuar)
 * - Bifurcación contextual (Fork It CHI '21 + Variolite CHI '17 + Sensecape UIST '23)
 */

const StepwiseWorkbench = {
  CONSIGNA_IMAGE_PATH: 'docs/tarea_alvaro.png',
  AUTO_TYPE_CURSOR: '▍',
  demoTypingEnabled: true,
  demoTypingCursor: 0,
  demoTypingTargetStageId: null,
  _introPhase: 'ready_to_start', // 'frozen' | 'ready_to_start' | 'user_sent' | 'plan_shown'
  _frozenForEval: false,
  _prefilledStageId: null,
  _introTimers: [],
  _introToken: 0,
  _autoTyping: null, // { stageId, fullText, index, phase: 'typing'|'pause', timerId }
  _nextAutoTypeTimer: null,
  _scheduledNextStageId: null,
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

  isBlockedByEvalGate() {
    if (typeof window.isEvalWaitingStart === 'function' && window.isEvalWaitingStart()) {
      return true;
    }
    if (window.UXTelemetry && window.UXTelemetry.isEvalEnabled && !window.UXTelemetry.sessionStarted) {
      return true;
    }
    return false;
  },

  freezeForEvalGate() {
    this._frozenForEval = true;
    this._introPhase = 'frozen';
    this._prefilledStageId = null;
    this.cancelAllSequences({ cancelIntro: true, cancelAutoType: true, clearInput: true });

    if (document.body) {
      document.body.dataset.evalWaiting = 'true';
    }

    const threadEl = document.getElementById('chat-thread');
    if (threadEl) threadEl.innerHTML = '';

    const suggEl = document.getElementById('chat-composer-suggestions');
    if (suggEl) suggEl.innerHTML = '';

    const ta = document.getElementById('chat-input');
    if (ta) {
      ta.value = '';
      ta.disabled = true;
      this.autoResizeTextarea(ta);
    }

    const sendBtn = document.getElementById('btn-chat-send');
    if (sendBtn) sendBtn.disabled = true;

    const hud = document.getElementById('ux-telemetry-hud');
    if (hud) {
      hud.classList.remove('is-active');
      hud.style.display = 'none';
    }

    if (window.AppState && window.AppState.activeScenario) {
      this.renderHeaderSync();
      this.syncChatInputState();
      this.syncDemoTypingUI();
      if (window.ArtifactRenderer) ArtifactRenderer.render(null, { instant: true });
    }
    if (window.collapseArtifactPanel) window.collapseArtifactPanel();
    if (window.lucide) lucide.createIcons();
  },

  startAfterEvalGate() {
    this._frozenForEval = false;
    if (document.body) {
      delete document.body.dataset.evalWaiting;
    }
    const ta = document.getElementById('chat-input');
    if (ta) ta.disabled = false;
    const sendBtn = document.getElementById('btn-chat-send');
    if (sendBtn) sendBtn.disabled = false;
    this.startOpeningSequence({ focusPrompt: true });
  },

  prefillPromptForStage(stageId, { focus = true, isInitial = false } = {}) {
    if (this.isBlockedByEvalGate()) return false;
    const st = AppState.stages[stageId];
    const ta = document.getElementById('chat-input');
    if (!st || !ta || st.unlocked) return false;

    const promptText = (st.defaultPrompt || `Configurar ${st.shortTitle}`).trim();
    this._prefilledStageId = stageId;
    ta.classList.remove('input-error-active');
    ta.value = promptText;
    this.autoResizeTextarea(ta);
    this.renderComposerContextBar();
    this.syncChatInputState();

    if (focus) {
      setTimeout(() => {
        if (this.isBlockedByEvalGate()) return;
        ta.focus();
        try {
          ta.setSelectionRange(ta.value.length, ta.value.length);
        } catch (_) {}
      }, isInitial ? 40 : 80);
    }
    return true;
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

  scheduleIntro(delayMs, fn) {
    const token = this._introToken;
    const id = setTimeout(() => {
      this._introTimers = this._introTimers.filter(t => t !== id);
      if (token !== this._introToken) return;
      fn();
    }, delayMs);
    this._introTimers.push(id);
    return id;
  },

  cancelIntroSequence({ markShown = false } = {}) {
    this._introToken += 1;
    this._introTimers.forEach(id => clearTimeout(id));
    this._introTimers = [];
    if (markShown) {
      this._introPhase = 'plan_shown';
    }
  },

  cancelScheduledNextAutoType() {
    if (this._nextAutoTypeTimer) {
      clearTimeout(this._nextAutoTypeTimer);
      this._nextAutoTypeTimer = null;
    }
    this._scheduledNextStageId = null;
  },

  stripAutoTypeCursor(str) {
    return String(str || '').replace(/▍+$/g, '');
  },

  cancelAutoTyping({ clearInput = false, keepTextWithoutCursor = false, rerenderBar = false } = {}) {
    this.cancelScheduledNextAutoType();
    if (this._autoTyping) {
      if (this._autoTyping.timerId) clearTimeout(this._autoTyping.timerId);
      this._autoTyping = null;
    }
    const ta = document.getElementById('chat-input');
    if (ta) {
      if (clearInput) {
        ta.value = '';
        this.autoResizeTextarea(ta);
      } else if (keepTextWithoutCursor && ta.value.includes(this.AUTO_TYPE_CURSOR)) {
        ta.value = this.stripAutoTypeCursor(ta.value);
        this.autoResizeTextarea(ta);
      }
    }
    if (rerenderBar) {
      this.renderComposerContextBar();
      this.syncChatInputState();
    }
  },

  cancelAllSequences({ flushPending = true, cancelIntro = false, cancelAutoType = true, clearInput = false } = {}) {
    this._seqToken += 1;
    this._seqTimers.forEach(id => clearTimeout(id));
    this._seqTimers = [];
    if (cancelIntro) {
      this.cancelIntroSequence({ markShown: true });
    }
    if (cancelAutoType) {
      this.cancelAutoTyping({ clearInput });
    }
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
    if (this.isBlockedByEvalGate()) {
      this.freezeForEvalGate();
      return;
    }
    this.startOpeningSequence({ focusPrompt: true });
  },

  // ============================================================================
  // APERTURA EN MODO ESTUDIO DE HITOS (SIN AUTORESOLVER NI FORMULARIO LINEAL)
  // ============================================================================
  startOpeningSequence({ focusPrompt = false } = {}) {
    if (this.isBlockedByEvalGate()) {
      this.freezeForEvalGate();
      return;
    }

    this._frozenForEval = false;
    this.cancelAllSequences({ cancelIntro: true, cancelAutoType: true, clearInput: true });

    if (!AppState.activeStageId || !AppState.stages[AppState.activeStageId]) {
      AppState.activeStageId = '01';
    }
    this._introPhase = 'plan_shown';
    this._prefilledStageId = null;
    this.renderAll(AppState.activeStageId, { instant: true });
    if (focusPrompt) {
      const firstBtn = document.getElementById(`btn-milestone-chip-${AppState.activeStageId}`);
      if (firstBtn) firstBtn.focus();
    }
  },

  // ============================================================================
  // MOTOR DE AUTO-TIPEO LENTO Y FLUIDO POR ETAPA (~32 ms/car, ~110 ms puntuación)
  // ============================================================================
  startAutoTypeStage(stageId) {
    const st = AppState.stages[stageId];
    if (!st || st.unlocked) return false;
    const avail = AppState.getNextAvailableStageIds();
    if (!avail.includes(stageId)) return false;

    this.cancelIntroSequence({ markShown: true });
    this.cancelAutoTyping({ clearInput: true });

    const planEl = document.getElementById('seed-ai-plan-turn');
    if (planEl) planEl.classList.remove('seq-block-hidden');

    const fullText = (st.defaultPrompt || `Configurar ${st.shortTitle}`).trim();

    if (this.prefersReducedMotion()) {
      AppState.unlockStageWithPrompt(stageId, fullText);
      return true;
    }

    const ta = document.getElementById('chat-input');
    if (!ta) {
      AppState.unlockStageWithPrompt(stageId, fullText);
      return true;
    }

    this._autoTyping = {
      stageId,
      fullText,
      index: 0,
      phase: 'typing',
      timerId: null
    };

    ta.classList.remove('input-error-active');
    ta.value = this.AUTO_TYPE_CURSOR;
    this.autoResizeTextarea(ta);
    this.renderComposerContextBar();
    this.syncChatInputState();

    this.stepAutoTyping();
    return true;
  },

  stepAutoTyping() {
    const state = this._autoTyping;
    if (!state || state.phase !== 'typing') return;

    const ta = document.getElementById('chat-input');
    if (!ta) {
      this.completeAutoTypingNow();
      return;
    }

    state.index += 1;
    const typedSoFar = state.fullText.slice(0, state.index);
    const done = state.index >= state.fullText.length;

    if (!done) {
      ta.value = `${typedSoFar}${this.AUTO_TYPE_CURSOR}`;
      this.autoResizeTextarea(ta);
      this.updateAutoTypingProgressUI(state.index, state.fullText.length);
      this.syncChatInputState();

      const ch = state.fullText[state.index - 1];
      const delay = /[.,;:]/.test(ch) ? 110 : 32;
      state.timerId = setTimeout(() => this.stepAutoTyping(), delay);
      return;
    }

    // Tipeo completo: retirar cursor y pausar 350 ms para lectura breve antes de auto-enviar
    state.phase = 'pause';
    ta.value = state.fullText;
    this.autoResizeTextarea(ta);
    this.updateAutoTypingProgressUI(state.fullText.length, state.fullText.length, true);
    this.syncChatInputState();

    state.timerId = setTimeout(() => {
      this.commitAutoTypedStage();
    }, 350);
  },

  updateAutoTypingProgressUI(current, total, isReadyToSend = false) {
    const fill = document.getElementById('ai-drafting-progress-fill');
    if (fill) {
      const pct = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 100;
      fill.style.width = `${pct}%`;
    }
    if (isReadyToSend && this._autoTyping) {
      const textEl = document.getElementById('ai-drafting-status-text');
      if (textEl) {
        textEl.textContent = `Requerimiento de la Etapa ${this._autoTyping.stageId} redactado — enviando al chat...`;
      }
    }
  },

  commitAutoTypedStage() {
    const state = this._autoTyping;
    if (!state) return;

    const { stageId, fullText } = state;
    this._autoTyping = null;

    const ta = document.getElementById('chat-input');
    if (ta) {
      ta.value = '';
      this.autoResizeTextarea(ta);
    }

    if (AppState.refiningStageId || AppState.askingStageId) {
      this.renderComposerContextBar();
      this.syncChatInputState();
      return;
    }

    const avail = AppState.getNextAvailableStageIds();
    if (!avail.includes(stageId) || AppState.isStageUnlocked(stageId)) {
      this.renderComposerContextBar();
      this.syncChatInputState();
      return;
    }

    AppState.unlockStageWithPrompt(stageId, fullText);
  },

  completeAutoTypingNow() {
    // Si hay una transición programada (380 ms tras verificar etapa anterior), saltar directo a esa etapa
    if (!this._autoTyping && this._scheduledNextStageId) {
      const nextId = this._scheduledNextStageId;
      this.cancelScheduledNextAutoType();
      const st = AppState.stages[nextId];
      if (st && !st.unlocked && AppState.getNextAvailableStageIds().includes(nextId)) {
        AppState.unlockStageWithPrompt(nextId, st.defaultPrompt);
      }
      return;
    }

    // Si se pulsa durante el breve lapso de apertura (t = 0..850 ms), saltar directo a Etapa 01
    if (!this._autoTyping && AppState.getUnlockedCount() === 0) {
      this.cancelIntroSequence({ markShown: true });
      const planEl = document.getElementById('seed-ai-plan-turn');
      if (planEl) planEl.classList.remove('seq-block-hidden');
      const st01 = AppState.stages['01'];
      if (st01 && !st01.unlocked) {
        AppState.unlockStageWithPrompt('01', st01.defaultPrompt);
      }
      return;
    }

    const state = this._autoTyping;
    if (!state) return;
    if (state.timerId) clearTimeout(state.timerId);
    this.commitAutoTypedStage();
  },

  shouldAutoTypeNextAfterVerify(verifiedStageId, nextStageId) {
    if (!nextStageId || AppState.isStageUnlocked(nextStageId)) return false;
    if (nextStageId === '02' && verifiedStageId === '01') return true;
    if (nextStageId === '04' && verifiedStageId === '03') return true;
    if (nextStageId === '03' && verifiedStageId === '04') return true;
    if (nextStageId === '05' && (verifiedStageId === '03' || verifiedStageId === '04')) return true;
    return false;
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
      if (event === 'scenario_changed') {
        if (window.BranchManager && BranchManager.closeForkPopover) BranchManager.closeForkPopover();
        this.hideBranchUndoBanner();
        this.resetGuidedTypingCursor(true);
        if (this.isBlockedByEvalGate()) {
          this.freezeForEvalGate();
        } else {
          this.startOpeningSequence({ focusPrompt: true });
        }
        return;
      }

      if (event === 'stage_unlocked' && payload && payload.stageId) {
        this._introPhase = 'plan_shown';
        this._prefilledStageId = null;
        this.cancelIntroSequence({ markShown: true });
        this.cancelAutoTyping({ clearInput: true });
        if (window.BranchManager && BranchManager.closeForkPopover) BranchManager.closeForkPopover();
        this.startSequentialStageBuild(payload);
        return;
      }

      if (event === 'theme_changed') {
        const activeTyping = this._autoTyping;
        this.renderAll(null, { instant: true });
        if (activeTyping) {
          const ta = document.getElementById('chat-input');
          if (ta) {
            ta.value = activeTyping.phase === 'typing'
              ? `${activeTyping.fullText.slice(0, activeTyping.index)}${this.AUTO_TYPE_CURSOR}`
              : activeTyping.fullText;
            this.autoResizeTextarea(ta);
          }
          this.updateAutoTypingProgressUI(activeTyping.index, activeTyping.fullText.length, activeTyping.phase === 'pause');
        }
        return;
      }

      if (
        event === 'stage_verified' ||
        event === 'stage_reset' ||
        event === 'hypothesis_created' ||
        event === 'hypothesis_adopted' ||
        event === 'hypothesis_discarded' ||
        event === 'hypothesis_undo_adopted' ||
        event === 'mode_changed' ||
        event === 'all_verified'
      ) {
        this.cancelAllSequences({
          cancelIntro: true,
          cancelAutoType: true,
          clearInput: true
        });
        if (window.BranchManager && BranchManager.closeForkPopover) {
          BranchManager.closeForkPopover();
        }
        if (
          event === 'stage_verified' ||
          event === 'hypothesis_created' ||
          event === 'hypothesis_adopted' ||
          event === 'hypothesis_discarded'
        ) {
          this.resetGuidedTypingCursor(true);
        }
        if (event === 'hypothesis_created' || event === 'hypothesis_discarded' || event === 'hypothesis_undo_adopted') {
          this.hideBranchUndoBanner();
        }

        const pulseId = (payload && (payload.stageId || payload.forkedFromStageId)) || null;
        const artifactOpts = {
          verifyStageId: event === 'stage_verified' && payload ? payload.stageId : null,
          celebrateComplete: Boolean((event === 'stage_verified' || event === 'all_verified') && payload && payload.justCompletedPipeline),
          instant: event === 'mode_changed' || event === 'all_verified'
        };
        this.renderAll(pulseId, artifactOpts);

        if (event === 'hypothesis_adopted' && payload && payload.adopted) {
          this.showAdoptUndoBanner(payload.stageId, payload.adopted, payload.undoDurationMs || 5000);
          const st = AppState.stages[payload.stageId];
          if (st && st.lastAffectedLines && st.lastAffectedLines.length > 0) {
            this.flashCodeLines(payload.stageId, st.lastAffectedLines);
          }
        } else if ((event === 'stage_verified' || event === 'stage_reset') && payload && payload.stageId) {
          const st = AppState.stages[payload.stageId];
          if (st && st.lastAffectedLines && st.lastAffectedLines.length > 0) {
            this.flashCodeLines(payload.stageId, st.lastAffectedLines);
          }
        } else if (event === 'hypothesis_created' && payload && payload.stageId) {
          const hyp = AppState.localHypothesis;
          if (hyp && hyp.lastAffectedLines && hyp.lastAffectedLines.length > 0) {
            this.flashCodeLines(payload.stageId, hyp.lastAffectedLines, 'hypothesis');
          }
        }
      } else if (
        event === 'stage_focused' ||
        event === 'stage_companion_tab_changed' ||
        event === 'stage_strategy_selected' ||
        event === 'stage_feedback_error' ||
        event === 'stage_restructured'
      ) {
        const sId = (payload && payload.stageId) || AppState.activeStageId || '01';
        this.renderAll(sId, {
          instant: true,
          highlightSaturation: event === 'stage_feedback_error'
        });
        if (event === 'stage_feedback_error') {
          this.scrollToElement(`feedback-diagnostic-${sId}`);
        } else if (event === 'stage_restructured' || event === 'stage_focused') {
          const scroller = document.getElementById('chat-thread-scroll');
          if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } else if (event === 'split_side_selected' && payload && payload.stageId) {
        this.rerenderSinglePhaseSection(payload.stageId);
        this.renderHeaderSync();
        if (window.ArtifactRenderer) {
          ArtifactRenderer.render(payload.stageId);
        }
      } else if (event === 'hypothesis_updated' && payload && payload.stageId) {
        this.cancelAutoTyping({ clearInput: true, rerenderBar: false });
        this.rerenderSinglePhaseSection(payload.stageId);
        if (payload.affectedLines && payload.affectedLines.length > 0) {
          this.flashCodeLines(payload.stageId, payload.affectedLines, 'hypothesis');
        }
        this.renderHeaderSync();
        if (window.ArtifactRenderer) {
          ArtifactRenderer.render(payload.stageId, { highlightSaturation: true });
        }
      } else if (event === 'intent_refined' && payload && payload.stageId) {
        this.handleIntentRefinedVisualSequence(payload);
      } else if (event === 'stage_qa_added' && payload) {
        this.cancelAllSequences({ cancelAutoType: true, clearInput: true });
        this.renderHeaderSync();
        this.renderChatThread();
        this.renderComposerContextBar();
        this.syncChatInputState();
        if (window.lucide) lucide.createIcons();
        this.scrollToElement(payload.qaId ? `qa-item-${payload.qaId}` : `phase-section-${payload.stageId}`);
      } else if (event === 'general_qa_added' && payload) {
        this.cancelIntroSequence({ markShown: true });
        this.renderChatThread();
        if (window.lucide) lucide.createIcons();
        if (payload.qaId) this.scrollToElement(`qa-item-${payload.qaId}`);
      } else if (event === 'ephemeral_notice_changed') {
        this.renderEphemeralNotice(payload);
        this.renderHeaderSync();
      } else if (event === 'assumption_updated' && payload) {
        this.cancelAutoTyping({ clearInput: true, rerenderBar: false });
        if (AppState.isHypothesisActiveForStage && AppState.isHypothesisActiveForStage(payload.stageId)) {
          this.rerenderSinglePhaseSection(payload.stageId);
          if (payload.affectedLines && payload.affectedLines.length > 0) {
            this.flashCodeLines(payload.stageId, payload.affectedLines, 'base');
          }
          if (Array.isArray(payload.impactedDownstream) && payload.impactedDownstream.length > 0) {
            payload.impactedDownstream.forEach(depId => this.rerenderSinglePhaseSection(depId));
          }
          this.renderHeaderSync();
          this.renderComposerContextBar();
          this.syncChatInputState();
        } else {
          this.patchCardAfterAssumptionChange(payload);
        }
        if (window.ArtifactRenderer) {
          const pulseIds = [payload.stageId, ...(payload.impactedDownstream || [])];
          ArtifactRenderer.render(null, { pulseStageIds: pulseIds, highlightSaturation: true });
        }
      } else if (event === 'code_edited' && payload && payload.stageId) {
        this.cancelAutoTyping({ clearInput: true, rerenderBar: false });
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
        this.cancelAllSequences({ cancelAutoType: false });
        this.renderChatThread();
        this.renderHeaderSync();
        this.renderComposerContextBar();
        if (window.lucide) lucide.createIcons();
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
        if (window.ArtifactRenderer) ArtifactRenderer.render(payload.stageId, { highlightSaturation: true });
      } else if (event === 'stage_ui_toggled' && payload && payload.stageId) {
        this.rerenderSinglePhaseSection(payload.stageId);
      } else if (event === 'refine_mode_changed' || event === 'asking_mode_changed') {
        this.cancelAutoTyping({ clearInput: true });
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
  // COREOGRAFÍA SECUENCIAL AL ENVIAR PROMPT DE UNA ETAPA (t = 0 ms → ~1,200 ms)
  // Cabecera → Asunciones → Código reactivo → Botón Verificar (+ Artefacto si fijado)
  // ============================================================================
  startSequentialStageBuild({ stageId, autoOpenArtifact = false }) {
    this.cancelAllSequences();
    this.resetGuidedTypingCursor(true);
    this._prefilledStageId = null;
    this.hideBranchUndoBanner();

    if (this.prefersReducedMotion()) {
      if (autoOpenArtifact && window.openArtifactPanel) window.openArtifactPanel({ pin: true });
      this.renderAll(null, { instant: true });
      this.scrollToElement(`phase-section-${stageId}`);
      return;
    }

    // t = 0 ms: burbuja del usuario + indicador compacto de síntesis (< 100 ms)
    this._buildingStage = { stageId, step: 0 };
    this._pendingArtifactStages.add(stageId);

    if (autoOpenArtifact && window.openArtifactPanel) {
      window.openArtifactPanel({ pin: true });
    }

    this.renderHeaderSync();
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

    // t = 520 ms — Paso 2: Asunciones Editables
    this.scheduleSeq(520, () => {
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

    // t = 820 ms — Paso 3: Código Real Reactivo
    this.scheduleSeq(820, () => {
      if (!this._buildingStage || this._buildingStage.stageId !== stageId) return;
      this._buildingStage.step = 3;

      const card = document.getElementById(`stage-card-${stageId}`);
      const step3 = card ? card.querySelector('[data-seq-step="3"]') : null;
      if (step3) {
        step3.classList.remove('seq-block-hidden');
        step3.classList.add('seq-block-enter');
      }
      const thinkText = document.getElementById(`ai-thinking-text-${stageId}`);
      if (thinkText) thinkText.textContent = 'Preparando verificación de etapa...';
    });

    // t = 1,080 ms — Paso 4: Botón protagonista "Verificar código y etapa"
    this.scheduleSeq(1080, () => {
      if (!this._buildingStage || this._buildingStage.stageId !== stageId) return;
      this._buildingStage.step = 4;

      const indicator = document.getElementById(`ai-thinking-indicator-${stageId}`);
      if (indicator) indicator.remove();

      const card = document.getElementById(`stage-card-${stageId}`);
      const step4 = card ? card.querySelector('[data-seq-step="4"]') : null;
      if (step4) {
        step4.classList.remove('seq-block-hidden');
        step4.classList.add('seq-block-enter');
        const verifyBtn = step4.querySelector(`#btn-verify-stage-${stageId}`);
        if (verifyBtn && !this.prefersReducedMotion()) {
          verifyBtn.classList.remove('verify-cta-arrive');
          void verifyBtn.offsetWidth;
          verifyBtn.classList.add('verify-cta-arrive');
        }
      }
    });

    // t = 1,180 ms — Paso 5: Consolidación y sincronización del mapa de Artefacto
    this.scheduleSeq(1180, () => {
      if (!this._buildingStage || this._buildingStage.stageId !== stageId) return;
      this._buildingStage.step = 5;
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

      const isArtifactOpen = Boolean(window.isArtifactPanelExpanded && window.isArtifactPanelExpanded());
      if (isArtifactOpen && window.ArtifactRenderer && typeof ArtifactRenderer.animateStageGeneration === 'function') {
        ArtifactRenderer.animateStageGeneration(stageId, { onDone: finishBuild });
      } else {
        if (window.ArtifactRenderer) ArtifactRenderer.render(null, { instant: true });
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
  // RENDERIZADO INTEGRAL (HEADER + FASES VERTICALES + COMPOSITOR)
  // ============================================================================
  renderAll(pulseArtifactStageId = null, artifactOptions = {}) {
    this.renderHeaderSync();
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
  // NOTIFICACIÓN EFÍMERA DE DESHACER AL ADOPTAR HIPÓTESIS (5 SEGUNDOS)
  // ============================================================================
  showAdoptUndoBanner(stageId, adoptedHyp, durationMs = 5000) {
    const el = document.getElementById('ephemeral-undo-banner');
    if (!el) return;

    clearTimeout(this._undoFadeTimer);
    clearTimeout(this._undoClearTimer);

    const hypTitle = adoptedHyp && adoptedHyp.title ? adoptedHyp.title : `Hipótesis Etapa ${stageId}`;
    el.classList.remove('hidden', 'ephemeral-fading-out');
    el.innerHTML = `
      <div class="ephemeral-banner px-3.5 py-2 rounded-xl surface-1 border border-emerald-500/60 flex items-center justify-between gap-2.5 text-xs shadow-sm animate-attention-once" data-adopt-undo-banner="${this.esc(stageId)}">
        <div class="flex items-center gap-2 min-w-0">
          <i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true"></i>
          <span class="theme-text-primary font-semibold truncate">
            Hipótesis «${this.esc(hypTitle)}» adoptada en Etapa ${this.esc(stageId)}.
          </span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button id="btn-ephemeral-undo-adopt" type="button" data-action="undo-adopt-hypothesis" class="btn-warning px-3 py-1 text-xs">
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
  // STUDIO DE HITOS DEL CONOCIMIENTO + TUTOR SOCRÁTICO (NO LINEAL / NO PRE-RESUELTO)
  // ============================================================================
  renderChatThread() {
    const threadEl = document.getElementById('chat-thread');
    if (!threadEl) return;

    if (this._frozenForEval || this.isBlockedByEvalGate()) {
      threadEl.classList.remove('has-split-card');
      threadEl.innerHTML = '';
      return;
    }

    threadEl.classList.toggle('has-split-card', Boolean(AppState.localHypothesis));

    const activeId = (AppState.activeStageId && AppState.stages[AppState.activeStageId])
      ? AppState.activeStageId
      : '01';
    AppState.activeStageId = activeId;

    const parts = [this.buildCompanionHeaderStripHtml(activeId)];
    if (AppState.getVerifiedCount() >= AppState.getTotalStages()) {
      parts.push(this.buildCompleteSectionHtml());
    }
    parts.push(this.buildMilestoneStudioHtml(activeId));

    threadEl.innerHTML = parts.join('');
  },

  buildCompanionHeaderStripHtml(activeId) {
    const sc = AppState.activeScenario;
    const available = AppState.getNextAvailableStageIds();
    const shortLabels = {
      '01': 'Ingesta',
      '02': 'Kafka',
      '03': 'HDFS',
      '04': 'Streaming',
      '05': 'Batch'
    };

    const chipsHtml = CodeTemplates.STAGE_ORDER.map(id => {
      const st = AppState.stages[id];
      const pal = AppState.getStagePalette(id);
      const isSelected = id === activeId;
      const vState = AppState.getStageVerificationState(id);
      const isNeedsFix = st.decisionStatus === 'needs_correction' || (st.unlocked && !st.verified && vState !== 'verified' && st.lastVerification && st.lastVerification.issues && st.lastVerification.issues.length > 0);
      const isVerified = vState === 'verified';
      const isAvail = available.includes(id);
      const isLocked = !st.unlocked && !isAvail && !AppState.isFreeMode;

      let stateText = 'Por razonar';
      let icon = '●';
      let cls = '';
      if (isVerified) {
        stateText = 'Consolidado';
        icon = '✓';
        cls = 'is-verified';
      } else if (isNeedsFix || vState === 'stale' || vState === 'unverified_changes') {
        stateText = 'Corregir';
        icon = '⚠';
        cls = 'is-error';
      } else if (isLocked) {
        stateText = 'Bloqueado';
        icon = '🔒';
        cls = 'is-locked';
      } else if (isAvail || st.unlocked) {
        stateText = 'Disponible';
        icon = '○';
      }

      return `
        <button
          id="btn-milestone-chip-${id}"
          type="button"
          data-action="focus-stage"
          data-stage-id="${id}"
          aria-pressed="${isSelected ? 'true' : 'false'}"
          class="milestone-chip ${cls} ${isSelected ? 'is-selected' : ''}"
          title="Hito ${id}: ${this.esc(st.railTitle)} (${stateText})"
        >
          <div class="flex items-center justify-between gap-1 w-full">
            <span class="font-mono font-extrabold" style="color: ${isSelected ? pal.badgeText : ''};">${id}</span>
            <span aria-hidden="true">${icon}</span>
          </div>
          <span class="font-bold truncate w-full">${this.esc(shortLabels[id] || st.railTitle)}</span>
          <span class="text-xs theme-text-secondary truncate w-full">${this.esc(stateText)}</span>
        </button>
      `;
    }).join('');

    return `
      <section class="surface-1 border theme-border rounded-2xl p-3.5 space-y-3 shadow-sm" aria-label="Navegación entre hitos del conocimiento">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2 min-w-0">
            <span class="px-2 py-0.5 rounded-md badge-brand text-xs font-mono font-bold shrink-0">Tutor E/P/S</span>
            <h2 class="text-xs font-extrabold theme-text-primary truncate">${this.esc(sc ? sc.title : 'Arquitectura Big Data')}</h2>
          </div>
          <button
            id="btn-open-consigna-modal"
            type="button"
            data-action="open-consigna-modal"
            class="btn-secondary px-2.5 py-1 text-xs shrink-0"
            title="Abrir consigna visual del proyecto (docs/tarea_alvaro.png)"
          >
            <i data-lucide="image" class="w-3.5 h-3.5 text-brand-500"></i>
            <span>Ver Consigna</span>
          </button>
        </div>

        <div class="milestone-switcher-rail" role="tablist" aria-label="Selector rápido de hitos">
          ${chipsHtml}
        </div>
      </section>
    `;
  },

  buildMilestoneStudioHtml(stageId) {
    const st = AppState.stages[stageId];
    if (!st) return '';
    const pal = AppState.getStagePalette(stageId);
    const available = AppState.getNextAvailableStageIds();
    const isAvail = available.includes(stageId);
    const isLocked = !st.unlocked && !isAvail && !AppState.isFreeMode;
    const vState = AppState.getStageVerificationState(stageId);
    const isVerified = vState === 'verified';
    const isNeedsFix = st.decisionStatus === 'needs_correction' || (st.lastVerification && st.lastVerification.issues && st.lastVerification.issues.length > 0 && !isVerified);

    let statusPillHtml = `<span class="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full badge-brand">Hito por razonar</span>`;
    if (isVerified) {
      statusPillHtml = `<span class="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full badge-success">✓ Hito consolidado</span>`;
    } else if (isNeedsFix || vState === 'stale' || vState === 'unverified_changes') {
      statusPillHtml = `<span class="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full badge-error">⚠ Requiere corrección</span>`;
    } else if (isLocked) {
      statusPillHtml = `<span class="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full badge-warn">🔒 Bloqueado por flujo</span>`;
    }

    if (isLocked) {
      const reason = AppState.getBlockedDependencyMessage(stageId);
      const nextTarget = available[0] || AppState.getPendingVerificationStageIds()[0] || '01';
      const nextSt = AppState.stages[nextTarget];
      return `
        <article id="milestone-studio-${stageId}" class="surface-1 border theme-border rounded-2xl p-4 space-y-3.5 shadow-sm">
          <div class="flex items-start justify-between gap-2 flex-wrap">
            <div class="space-y-0.5">
              <span class="text-xs font-mono font-bold" style="color: ${pal.badgeText};">${pal.symbol} Hito ${stageId} · ${this.esc(st.railTitle)}</span>
              <h3 class="text-sm font-extrabold theme-text-primary">${this.esc(st.title)}</h3>
            </div>
            ${statusPillHtml}
          </div>

          <div class="p-3.5 rounded-xl surface-2 border theme-border space-y-2.5">
            <div class="flex items-start gap-2.5">
              <i data-lucide="git-branch" class="w-4 h-4 text-amber-500 shrink-0 mt-0.5"></i>
              <div class="space-y-1">
                <p class="text-xs font-bold theme-text-primary">Por qué este hito espera su turno</p>
                <p class="text-xs theme-text-secondary leading-relaxed">${this.esc(reason)}</p>
              </div>
            </div>
            ${nextSt ? `
              <div class="pt-1 flex items-center gap-2 flex-wrap">
                <button type="button" data-action="focus-stage" data-stage-id="${nextTarget}" class="btn-brand px-3 py-1.5 text-xs">
                  <i data-lucide="arrow-left" class="w-3.5 h-3.5"></i>
                  <span>Ir a razonar Hito ${nextTarget}: ${this.esc(nextSt.railTitle)}</span>
                </button>
                <button type="button" data-action="set-companion-tab" data-stage-id="${stageId}" data-tab="doubts" class="btn-secondary px-3 py-1.5 text-xs">
                  <i data-lucide="help-circle" class="w-3.5 h-3.5"></i>
                  <span>Consultar dudas sobre ${stageId}</span>
                </button>
              </div>
            ` : ''}
          </div>

          ${this.buildCompanionDoubtsTabHtml(stageId)}
        </article>
      `;
    }

    const activeTab = st.companionTab || 'reason';
    const qaCount = (st.nestedQuestions || []).length + (stageId === '01' ? (AppState.generalQuestions || []).length : 0);

    let tabBodyHtml = '';
    if (activeTab === 'doubts') {
      tabBodyHtml = this.buildCompanionDoubtsTabHtml(stageId);
    } else if (activeTab === 'code') {
      tabBodyHtml = this.buildCodeStudioTabHtml(stageId);
    } else {
      tabBodyHtml = this.buildDecisionReasoningTabHtml(stageId);
    }

    return `
      <article id="milestone-studio-${stageId}" class="surface-1 border theme-border rounded-2xl p-4 space-y-4 shadow-sm" style="border-top: 3px solid ${pal.accent};">
        <div class="flex items-start justify-between gap-2 flex-wrap">
          <div class="space-y-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs font-mono font-bold px-2 py-0.5 rounded-md" style="background-color: ${pal.badgeBg}; color: ${pal.badgeText}; border: 1px solid ${pal.border};">
                ${pal.symbol} Hito ${stageId}
              </span>
              ${statusPillHtml}
            </div>
            <h3 class="text-sm font-extrabold theme-text-primary leading-snug">${this.esc(st.title)}</h3>
            <p class="text-xs theme-text-secondary leading-relaxed">${this.esc(st.consignaSummary)}</p>
          </div>
        </div>

        <div class="companion-tabs-bar" role="tablist" aria-label="Modos de acompañamiento del hito ${stageId}">
          <button
            id="tab-btn-reason-${stageId}"
            type="button"
            role="tab"
            aria-selected="${activeTab === 'reason' ? 'true' : 'false'}"
            data-action="set-companion-tab"
            data-stage-id="${stageId}"
            data-tab="reason"
            class="companion-tab-btn ${activeTab === 'reason' ? 'is-active' : ''}"
          >
            1. Razonar y Decidir
          </button>
          <button
            id="tab-btn-doubts-${stageId}"
            type="button"
            role="tab"
            aria-selected="${activeTab === 'doubts' ? 'true' : 'false'}"
            data-action="set-companion-tab"
            data-stage-id="${stageId}"
            data-tab="doubts"
            class="companion-tab-btn ${activeTab === 'doubts' ? 'is-active' : ''}"
          >
            2. Tutor y Dudas (${qaCount})
          </button>
          <button
            id="tab-btn-code-${stageId}"
            type="button"
            role="tab"
            aria-selected="${activeTab === 'code' ? 'true' : 'false'}"
            data-action="set-companion-tab"
            data-stage-id="${stageId}"
            data-tab="code"
            class="companion-tab-btn ${activeTab === 'code' ? 'is-active' : ''}"
          >
            3. Código y Prompt IA
          </button>
        </div>

        <div class="space-y-4">
          ${tabBodyHtml}
        </div>
      </article>
    `;
  },

  buildDecisionReasoningTabHtml(stageId) {
    const st = AppState.stages[stageId];
    const dilemma = AppState.getMilestoneDilemma(stageId);
    const vState = AppState.getStageVerificationState(stageId);
    const isVerified = vState === 'verified';
    const evalRes = PipelineSimulator.evaluateStage(
      stageId,
      st.params,
      AppState.globalLoadRate,
      st.customAssumptions || [],
      AppState.getUpstreamContext ? AppState.getUpstreamContext() : {}
    );
    const issues = (st.lastVerification && st.lastVerification.issues && st.lastVerification.issues.length > 0 && !isVerified)
      ? st.lastVerification.issues
      : ((st.unlocked || st.decisionStatus === 'needs_correction') ? (evalRes.issues || []) : []);
    const needsFix = st.decisionStatus === 'needs_correction' || (!isVerified && issues.length > 0);
    const rateLabel = `${Math.round(AppState.globalLoadRate / 1000)}k ev/s`;

    let feedbackHtml = '';
    if (needsFix) {
      const historyItems = (st.feedbackHistory || []).slice(-3);
      feedbackHtml = `
        <div id="feedback-diagnostic-${stageId}" class="feedback-diagnostic-card space-y-2.5" role="alert">
          <div class="flex items-start gap-2.5">
            <i data-lucide="alert-triangle" class="w-4 h-4 text-rose-500 shrink-0 mt-0.5"></i>
            <div class="space-y-1 flex-1">
              <p class="text-xs font-extrabold theme-text-primary">Diagnóstico del Tutor: este planteamiento requiere reestructuración</p>
              <p class="text-xs theme-text-secondary leading-relaxed">
                Bajo <strong>${this.esc(rateLabel)}</strong> la decisión actual genera incompatibilidad técnica o cuello de botella. Los hitos posteriores siguen bloqueados hasta corregir este paso.
              </p>
            </div>
          </div>
          <ul class="space-y-1 pl-5 list-disc text-xs theme-text-primary">
            ${(issues.length > 0 ? issues : ['La estrategia elegida no garantiza resiliencia ni latencia objetivo en la consigna.']).map(iss => `
              <li>${this.esc(iss)}</li>
            `).join('')}
          </ul>
          <div class="socratic-hint-box text-xs theme-text-secondary">
            <strong class="theme-text-primary">Pista para corregir:</strong> ${this.esc(dilemma.socraticHint)}
          </div>
          ${historyItems.length > 1 ? `
            <div class="text-xs theme-text-secondary pt-1 border-t theme-border">
              <span class="font-bold">Intentos registrados:</span> ${historyItems.length}
            </div>
          ` : ''}
          <div class="flex items-center gap-2 flex-wrap pt-1">
            <button
              id="btn-restructure-milestone-${stageId}"
              type="button"
              data-action="restructure-milestone"
              data-stage-id="${stageId}"
              class="btn-warning px-3 py-1.5 text-xs"
            >
              <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
              <span>Reestructurar enfoque del hito</span>
            </button>
            <button
              type="button"
              data-action="set-companion-tab"
              data-stage-id="${stageId}"
              data-tab="code"
              class="btn-secondary px-3 py-1.5 text-xs"
            >
              <i data-lucide="sliders" class="w-3.5 h-3.5"></i>
              <span>Ajustar parámetros técnicos</span>
            </button>
          </div>
        </div>
      `;
    }

    let consolidatedHtml = '';
    if (isVerified) {
      const nextAvail = AppState.getNextAvailableStageIds().filter(id => id !== stageId);
      const nextButtonsHtml = nextAvail.map(nId => {
        const nSt = AppState.stages[nId];
        return `
          <button type="button" data-action="focus-stage" data-stage-id="${nId}" class="btn-brand px-3 py-1.5 text-xs">
            <span>Siguiente Hito ${nId}: ${this.esc(nSt ? nSt.railTitle : nId)}</span>
            <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
          </button>
        `;
      }).join('');

      consolidatedHtml = `
        <div class="rounded-xl p-3.5 border border-emerald-500/45 surface-2 space-y-2.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-500 shrink-0"></i>
              <span class="text-xs font-extrabold theme-text-primary">Hito ${stageId} consolidado (${evalRes.latencyMs} ms · ${this.esc(rateLabel)})</span>
            </div>
            <button type="button" data-action="open-stage-prompt" data-stage-id="${stageId}" class="btn-secondary px-2.5 py-1 text-xs">
              <i data-lucide="sparkles" class="w-3.5 h-3.5 text-brand-500"></i>
              <span>Prompt IA Fase ${stageId}</span>
            </button>
          </div>
          <p class="text-xs theme-text-secondary">
            Throughput validado: <strong class="font-mono theme-text-primary">${this.esc(evalRes.throughput)}</strong> · Contrapresión: <strong class="theme-text-primary">${this.esc(evalRes.backpressure)}</strong>
          </p>
          <div class="flex items-center gap-2 flex-wrap">
            ${nextButtonsHtml}
            <button type="button" data-action="fork-from-stage" data-stage-id="${stageId}" class="btn-secondary px-2.5 py-1.5 text-xs">
              <i data-lucide="git-branch" class="w-3.5 h-3.5"></i>
              <span>Comparar Hipótesis A/B</span>
            </button>
            <button type="button" data-action="restructure-milestone" data-stage-id="${stageId}" class="btn-secondary px-2.5 py-1.5 text-xs">
              <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
              <span>Reestructurar hito</span>
            </button>
          </div>
        </div>
      `;
    }

    const kb = dilemma.knowledgeBase || null;
    const knowledgeBaseHtml = kb ? `
      <details class="knowledge-base-card" open>
        <summary class="text-xs font-extrabold theme-text-primary cursor-pointer select-none flex items-center gap-2">
          <i data-lucide="book-open" class="w-4 h-4 text-brand-500 shrink-0"></i>
          <span>${this.esc(kb.title)}</span>
        </summary>
        <div class="mt-2.5 grid grid-cols-1 gap-2">
          ${(kb.pillars || []).map(p => `
            <div class="p-2.5 rounded-lg surface-1 border theme-border space-y-0.5">
              <strong class="text-xs theme-text-primary block">${this.esc(p.term)}</strong>
              <p class="text-xs theme-text-secondary leading-relaxed">${this.esc(p.explanation)}</p>
            </div>
          `).join('')}
        </div>
      </details>
    ` : '';

    const strategiesHtml = (dilemma.strategies || []).map(strat => {
      const picked = st.selectedStrategyId === strat.id;
      const cfgPills = (strat.configBreakdown || []).map(c => `
        <span class="px-2 py-0.5 rounded-md surface-2 border theme-border text-xs font-mono theme-text-secondary">${this.esc(c)}</span>
      `).join('');

      return `
        <div class="strategy-option-wrapper ${picked ? 'is-picked' : ''}">
          <button
            id="btn-strategy-${strat.id}"
            type="button"
            data-action="select-milestone-strategy"
            data-stage-id="${stageId}"
            data-strategy-id="${this.esc(strat.id)}"
            aria-pressed="${picked ? 'true' : 'false'}"
            class="strategy-option-card ${picked ? 'is-picked' : ''}"
          >
            <div class="flex items-start justify-between gap-2 flex-wrap">
              <div class="space-y-1 min-w-0 flex-1">
                ${strat.keyConcept ? `
                  <span class="inline-block text-xs font-mono font-bold px-2 py-0.5 rounded surface-2 theme-text-secondary border theme-border">
                    Concepto: ${this.esc(strat.keyConcept)}
                  </span>
                ` : ''}
                <span class="text-xs font-extrabold theme-text-primary block">${this.esc(strat.title)}</span>
              </div>
              <span class="text-xs font-mono px-2 py-0.5 rounded shrink-0 ${picked ? 'badge-brand' : 'surface-2 theme-text-secondary'}">
                ${picked ? '✓ Enfoque elegido' : 'Seleccionar'}
              </span>
            </div>

            <p class="text-xs theme-text-secondary mt-1.5 leading-relaxed">${this.esc(strat.summary)}</p>

            <div class="strategy-breakdown-grid mt-2.5 space-y-1.5 text-xs">
              ${strat.mechanism ? `
                <div class="leading-relaxed">
                  <strong class="theme-text-primary">Cómo opera:</strong>
                  <span class="theme-text-secondary"> ${this.esc(strat.mechanism)}</span>
                </div>
              ` : ''}
              ${strat.tradeoff ? `
                <div class="leading-relaxed">
                  <strong class="theme-text-primary">Implicación y compromiso:</strong>
                  <span class="theme-text-secondary"> ${this.esc(strat.tradeoff)}</span>
                </div>
              ` : ''}
              ${cfgPills ? `
                <div class="flex flex-wrap gap-1.5 pt-1" aria-label="Configuración que aplica esta opción">
                  ${cfgPills}
                </div>
              ` : ''}
            </div>
          </button>

          ${strat.tutorQuestion ? `
            <div class="px-3 py-2 border-t theme-border flex items-center justify-between gap-2 flex-wrap surface-2 rounded-b-xl">
              <span class="text-xs theme-text-secondary">¿Dudas sobre qué implica esta alternativa?</span>
              <button
                type="button"
                data-action="ask-quick-question"
                data-stage-id="${stageId}"
                data-question="${this.esc(strat.tutorQuestion)}"
                class="btn-ghost-link text-xs inline-flex items-center gap-1"
              >
                <i data-lucide="message-circle-question" class="w-3.5 h-3.5 text-brand-500"></i>
                <span>Consultar al tutor sobre esta opción</span>
              </button>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');

    return `
      ${feedbackHtml}
      ${consolidatedHtml}

      <div class="space-y-2">
        <h4 class="text-xs font-extrabold theme-text-primary">${this.esc(dilemma.dilemmaTitle)}</h4>
        <p class="text-xs theme-text-secondary leading-relaxed">${this.esc(dilemma.dilemmaPrompt)}</p>
      </div>

      ${knowledgeBaseHtml}

      <details class="socratic-hint-box" open>
        <summary class="text-xs font-bold theme-text-primary cursor-pointer select-none">
          Preguntas guía para tu razonamiento (sin revelar la respuesta)
        </summary>
        <ul class="mt-2 space-y-1 pl-4 list-disc text-xs theme-text-secondary">
          ${(dilemma.guidingQuestions || []).map(gq => `<li>${this.esc(gq)}</li>`).join('')}
        </ul>
      </details>

      <div class="space-y-2.5" role="radiogroup" aria-label="Planteamientos arquitectónicos del Hito ${stageId}">
        <span class="text-xs font-bold theme-text-primary block">Compara la ficha técnica y elige el enfoque más sólido para este hito:</span>
        <div class="space-y-2.5">
          ${strategiesHtml}
        </div>
      </div>

      <div class="space-y-1.5">
        <label for="reasoning-note-${stageId}" class="text-xs font-bold theme-text-primary block">
          Tu justificación breve (por qué soporta el flujo y ${this.esc(rateLabel)}):
        </label>
        <textarea
          id="reasoning-note-${stageId}"
          data-reasoning-note="${stageId}"
          rows="2"
          placeholder="Ej. Elegí este enfoque porque evita contención de discos y garantiza reintentos ante picos de carga..."
          class="w-full theme-input rounded-xl px-3 py-2 text-xs leading-relaxed resize-y"
        >${this.esc(st.reasoningNote || '')}</textarea>
      </div>

      <div class="flex items-center justify-between gap-2 flex-wrap pt-1">
        <button
          id="btn-evaluate-milestone-${stageId}"
          type="button"
          data-action="evaluate-milestone-decision"
          data-stage-id="${stageId}"
          class="btn-verify-primary flex-1"
        >
          <i data-lucide="play" class="w-4 h-4"></i>
          <span>${isVerified ? `Re-evaluar hito bajo ${rateLabel}` : `Evaluar decisión bajo ${rateLabel}`}</span>
        </button>
        <button
          type="button"
          data-action="set-companion-tab"
          data-stage-id="${stageId}"
          data-tab="doubts"
          class="btn-secondary px-3 py-2 text-xs shrink-0"
        >
          <i data-lucide="message-circle-question" class="w-3.5 h-3.5 text-brand-500"></i>
          <span>Tengo dudas</span>
        </button>
      </div>
    `;
  },

  buildCompanionDoubtsTabHtml(stageId) {
    const st = AppState.stages[stageId];
    const sectorSuggs = AppState.getSectorQuerySuggestions ? AppState.getSectorQuerySuggestions(stageId) : [];
    const qaList = [
      ...(st && st.nestedQuestions ? st.nestedQuestions : []),
      ...(stageId === '01' && AppState.generalQuestions ? AppState.generalQuestions : [])
    ];

    return `
      <div class="space-y-3">
        <div class="rounded-xl p-3 surface-2 border theme-border space-y-2">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="text-xs font-extrabold theme-text-primary">Opciones de consulta del sector (${this.esc(st ? st.railTitle : stageId)})</span>
            <span class="text-xs theme-text-secondary">Acompañamiento técnico sin spoilers</span>
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${sectorSuggs.map((sg, idx) => `
              <button
                ${idx === 0 ? 'id="btn-ask-quick-explain"' : ''}
                type="button"
                data-action="ask-quick-question"
                data-stage-id="${stageId}"
                data-question="${this.esc(sg.question)}"
                class="btn-secondary px-2.5 py-1.5 text-xs"
              >
                <i data-lucide="help-circle" class="w-3.5 h-3.5 text-brand-500"></i>
                <span>${this.esc(sg.label)}</span>
              </button>
            `).join('')}
          </div>
          <p class="text-xs theme-text-secondary">
            También puedes escribir cualquier duda libre en la barra inferior y el tutor te responderá contextualizado en este hito.
          </p>
        </div>

        ${qaList.length > 0 ? `
          <div class="space-y-2.5" id="qa-container-${stageId}">
            ${qaList.map(qa => this.buildNestedQaItemHtml(qa)).join('')}
          </div>
        ` : `
          <div class="rounded-xl p-4 border border-dashed theme-border text-xs theme-text-secondary text-center">
            Aún no has consultado dudas sobre el Hito ${stageId}. Selecciona una opción arriba o escribe tu duda abajo.
          </div>
        `}
      </div>
    `;
  },

  buildCodeStudioTabHtml(stageId) {
    const st = AppState.stages[stageId];
    if (!st) return '';
    const unlockedOrAttempted = st.unlocked || st.decisionStatus !== 'unattempted' || AppState.isFreeMode;

    if (!unlockedOrAttempted) {
      return `
        <div class="rounded-xl p-4 surface-2 border theme-border space-y-3">
          <div class="flex items-start gap-2.5">
            <i data-lucide="compass" class="w-4 h-4 text-brand-500 shrink-0 mt-0.5"></i>
            <div class="space-y-1">
              <h4 class="text-xs font-extrabold theme-text-primary">Primero razona tu enfoque antes de ver la implementación</h4>
              <p class="text-xs theme-text-secondary leading-relaxed">
                Para favorecer la adquisición real del conocimiento, los parámetros editables, el código Python reactivo y el <strong>Prompt IA de la fase</strong> se habilitan en cuanto plantees y evalúes tu decisión en la pestaña <strong>1. Razonar y Decidir</strong>.
              </p>
            </div>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <button type="button" data-action="set-companion-tab" data-stage-id="${stageId}" data-tab="reason" class="btn-brand px-3 py-1.5 text-xs">
              <span>Ir a Razonar y Decidir</span>
            </button>
            <button type="button" data-action="set-companion-tab" data-stage-id="${stageId}" data-tab="doubts" class="btn-secondary px-3 py-1.5 text-xs">
              <span>Consultar opciones del sector</span>
            </button>
          </div>
        </div>
      `;
    }

    return `
      <section id="phase-section-${stageId}" data-phase-section="${stageId}" class="space-y-3">
        ${this.buildStageCardHtml(stageId)}
      </section>
    `;
  },

  buildWelcomeSectionHtml() {
    if (this._frozenForEval || this.isBlockedByEvalGate()) return '';

    const genQAs = AppState.generalQuestions || [];
    const generalQaHtml = genQAs.length > 0 ? `
      <div class="pt-3 border-t theme-border space-y-2.5" data-general-qa-thread="true">
        <span class="text-xs font-bold theme-text-secondary block">Consultas previas sobre la arquitectura</span>
        ${genQAs.map(qa => this.buildNestedQaItemHtml(qa)).join('')}
      </div>
    ` : '';

    // Al pulsar "Empezar" (ready_to_start) o en adelante: mostrar ÚNICAMENTE
    // la burbuja inicial con docs/tarea_alvaro.png y la respuesta breve de bienvenida/planificación
    // (sin crear ni renderizar todavía la tarjeta de Etapa 01 hasta que el usuario envíe).
    const showAiPlan = this._introPhase === 'ready_to_start' || this._introPhase === 'plan_shown' || AppState.getUnlockedCount() > 0;
    const overviewStages = [
      { id: '01', name: 'Ingesta' },
      { id: '02', name: 'Mensajería/Streaming' },
      { id: '03', name: 'Almacenamiento Distribuido' },
      { id: '04', name: 'Procesamiento en Tiempo Real' },
      { id: '05', name: 'Análisis Batch' }
    ];

    const stageChipsHtml = overviewStages.map(item => {
      const pal = AppState.getStagePalette(item.id);
      return `
        <span
          class="seed-stage-chip font-mono"
          style="background-color: ${pal.badgeBg}; color: ${pal.badgeText}; border: 1px solid ${pal.border};"
        >
          <span aria-hidden="true">${pal.symbol}</span>
          <span>${item.id} ${this.esc(item.name)}</span>
        </span>
      `;
    }).join('');

    return `
      <section class="chat-opening-sequence space-y-4" aria-label="Inicio guiado por imagen de la consigna">
        <!-- 1. Mensaje inicial del estudiante (ya enviado con docs/tarea_alvaro.png) -->
        <div id="seed-user-turn" data-seed-user-turn="true" class="flex justify-end">
          <div class="max-w-[88%] sm:max-w-[78%] rounded-2xl rounded-tr-sm p-3.5 user-bubble space-y-2.5 shadow-sm">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold opacity-95">Tú</span>
              <span class="text-xs font-mono opacity-90">Imagen adjunta</span>
            </div>

            <button
              id="btn-open-consigna-preview"
              type="button"
              data-action="open-consigna-modal"
              class="seed-consigna-trigger"
              aria-label="Ampliar imagen de la consigna del proyecto"
              title="Haz clic para ampliar la imagen de la consigna"
            >
              <div class="seed-consigna-img-wrap">
                <img
                  id="seed-consigna-img"
                  src="${this.CONSIGNA_IMAGE_PATH}"
                  alt="Imagen de la consigna del proyecto: plataforma de pipeline de datos con productores, consumidores, streaming, HDFS, tiempo real y batch"
                  class="seed-consigna-img"
                >
              </div>
              <div class="seed-consigna-caption">
                <span class="font-mono font-semibold truncate">tarea_alvaro.png</span>
                <span class="seed-consigna-caption-action">
                  <i data-lucide="maximize-2" class="w-3.5 h-3.5 shrink-0" aria-hidden="true"></i>
                  <span>Ampliar imagen</span>
                </span>
              </div>
            </button>

            <p class="text-xs leading-relaxed">
              Te envío la imagen de la consigna del proyecto. Guíame paso a paso para construir el pipeline y aprender a usar las herramientas.
            </p>
          </div>
        </div>

        <!-- 2. Respuesta inicial de síntesis de la IA (aparece en t = 300 ms, sin pre-renderizar tarjetas 01–05) -->
        <div id="seed-ai-plan-turn" data-seed-ai-plan="true" class="space-y-2.5 ${showAiPlan ? '' : 'seq-block-hidden'}">
          <div class="flex items-center gap-2.5">
            <img src="icono_sin_texto.jpeg" alt="" class="w-7 h-7 rounded-lg object-cover border border-slate-500/30 shrink-0">
            <span class="text-xs font-extrabold theme-text-primary">Asistente DATAFORGE</span>
            <span class="text-xs font-mono font-bold px-2 py-0.5 rounded badge-brand">5 etapas identificadas</span>
          </div>

          <div class="seed-plan-card rounded-2xl p-4 space-y-3 shadow-sm">
            <div class="space-y-1.5">
              <p class="text-xs theme-text-primary leading-relaxed font-medium">
                Analicé la imagen de tu consigna e identifiqué un flujo distribuido de <strong>5 etapas</strong> para cubrir productores, streaming, almacenamiento en HDFS, tiempo real y batch.
              </p>
              <p class="text-xs theme-text-secondary leading-relaxed">
                Construiremos y verificaremos <strong>una herramienta a la vez</strong>: redactaré cada requerimiento con su código editable para que lo revises y confirmes antes de pasar al siguiente.
              </p>
            </div>

            <div class="flex flex-wrap gap-2" aria-label="Secuencia de 5 etapas del pipeline">
              ${stageChipsHtml}
            </div>

            ${generalQaHtml}
          </div>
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
    const isBuilding = Boolean(this._buildingStage && this._buildingStage.stageId === stageId && this._buildingStage.step < 4);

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
      this.patchStageLoadBannerUI(stageId);
      if (Array.isArray(impactedDownstream) && impactedDownstream.length > 0) {
        impactedDownstream.forEach(depId => this.rerenderSinglePhaseSection(depId));
      }
      if (window.lucide) lucide.createIcons();
    };

    const applyArtifactFinishStep = () => {
      this._refiningAnimStageId = null;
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
    const io = qa.ioFlow;
    const opts = Array.isArray(qa.configOptions) ? qa.configOptions : [];
    const followUps = Array.isArray(qa.followUpOptions) ? qa.followUpOptions : [];

    return `
      <div id="qa-item-${this.esc(qa.id)}" data-nested-qa-stage="${this.esc(qa.stageId || 'general')}" class="nested-qa-item p-3.5 rounded-xl surface-1 border theme-border space-y-2.5 animate-attention-once">
        <div class="flex items-start gap-2 text-xs">
          <span class="px-2 py-0.5 rounded-md badge-brand font-bold shrink-0">Tú</span>
          <p class="theme-text-primary font-semibold leading-snug">${this.esc(qa.userText)}</p>
        </div>
        <div class="pl-3 border-l-2 border-brand-500/60 space-y-2.5 text-xs">
          <p class="theme-text-primary leading-relaxed">${this.esc(qa.aiText)}</p>

          ${io && (io.input || io.process || io.output) ? `
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div class="p-2 rounded-lg surface-2 border theme-border space-y-0.5">
                <span class="font-mono font-bold text-sky-400 block">Entrada</span>
                <span class="theme-text-secondary leading-snug block">${this.esc(io.input)}</span>
              </div>
              <div class="p-2 rounded-lg surface-2 border theme-border space-y-0.5">
                <span class="font-mono font-bold text-brand-400 block">Proceso</span>
                <span class="theme-text-secondary leading-snug block">${this.esc(io.process)}</span>
              </div>
              <div class="p-2 rounded-lg surface-2 border theme-border space-y-0.5">
                <span class="font-mono font-bold text-emerald-400 block">Salida</span>
                <span class="theme-text-secondary leading-snug block">${this.esc(io.output)}</span>
              </div>
            </div>
          ` : ''}

          ${opts.length > 0 ? `
            <details class="rounded-lg surface-2 border theme-border p-2.5 space-y-2" ${qa.focusTopic === 'options' ? 'open' : ''}>
              <summary class="cursor-pointer font-bold theme-text-primary flex items-center justify-between gap-2 select-none">
                <span>Opciones configurables de este sector (${opts.length})</span>
                <span class="font-mono text-xs theme-text-secondary">Ver / ocultar detalle</span>
              </summary>
              <div class="pt-2 border-t theme-border space-y-2">
                ${opts.map(opt => `
                  <div class="p-2 rounded-lg surface-1 border theme-border space-y-1">
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                      <strong class="theme-text-primary">${this.esc(opt.label)}</strong>
                      <span class="font-mono text-xs px-1.5 py-0.5 rounded badge-brand">${this.esc(opt.tier === 'core' ? 'Troncal' : 'Avanzado')}</span>
                    </div>
                    ${opt.help ? `<p class="theme-text-secondary leading-snug">${this.esc(opt.help)}</p>` : ''}
                    <div class="flex items-center gap-1.5 flex-wrap pt-0.5">
                      ${opt.choices.map(c => `
                        <span class="font-mono text-xs px-2 py-0.5 rounded ${c.active ? 'badge-success font-bold' : 'surface-2 theme-text-secondary border theme-border'}">
                          ${c.active ? '✓ ' : ''}${this.esc(c.label)}
                        </span>
                      `).join('')}
                    </div>
                  </div>
                `).join('')}
              </div>
            </details>
          ` : ''}

          ${qa.bottleneckTip ? `
            <div class="p-2.5 rounded-lg surface-2 border theme-border space-y-1">
              <span class="font-bold text-amber-400 block">Comportamiento bajo alta carga / Cuello de botella</span>
              <p class="theme-text-secondary leading-snug"><strong class="theme-text-primary">Síntoma:</strong> ${this.esc(qa.bottleneckTip.symptom)}</p>
              <p class="theme-text-secondary leading-snug"><strong class="theme-text-primary">Mitigación recomendada:</strong> ${this.esc(qa.bottleneckTip.recommendedFix)}</p>
            </div>
          ` : ''}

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

          ${followUps.length > 0 || qa.stageId ? `
            <div class="pt-1.5 border-t theme-border flex items-center gap-1.5 flex-wrap">
              <span class="theme-text-secondary font-semibold">Profundizar:</span>
              ${followUps.map(fu => `
                <button
                  type="button"
                  data-action="ask-quick-question"
                  data-stage-id="${this.esc(qa.stageId || '')}"
                  data-question="${this.esc(fu.question)}"
                  class="btn-secondary px-2 py-1 text-xs"
                >${this.esc(fu.label)}</button>
              `).join('')}
              ${qa.stageId ? `
                <button
                  type="button"
                  data-action="open-stage-prompt"
                  data-stage-id="${this.esc(qa.stageId)}"
                  class="btn-secondary px-2 py-1 text-xs"
                >Prompt IA Etapa ${this.esc(qa.stageId)}</button>
              ` : ''}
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
            <span class="theme-text-primary font-semibold">Pipeline completo y verificado — revisa el mapa final, la guía .md y el Prompt Maestro del proyecto.</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="openDeliverableModal('master-prompt')" class="btn-brand px-2.5 py-1 text-xs shrink-0">Prompt Maestro Final</button>
            <button type="button" onclick="openArtifactPanel()" class="btn-secondary px-2.5 py-1 text-xs shrink-0">Ver mapa final</button>
          </div>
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

  // ============================================================================
  // INDICADOR DIRECTO DE CARGA (ev/s) EN CABECERA DE ETAPA Y DE HIPÓTESIS
  // ============================================================================
  getLiveStageEval(stageId, explicitStage = null) {
    const st = explicitStage || AppState.stages[stageId];
    if (!st) return null;
    if (st.executionResult && st.executionResult.loadRate === AppState.globalLoadRate) {
      return st.executionResult;
    }
    return PipelineSimulator.evaluateStage(
      stageId,
      st.params,
      AppState.globalLoadRate,
      st.customAssumptions || [],
      AppState.getUpstreamContext()
    );
  },

  buildLoadHealthBannerHtml(stageId, evalRes, { side = 'base', compact = false } = {}) {
    const res = evalRes || this.getLiveStageEval(stageId);
    if (!res) return '';

    const rateShort = PipelineSimulator.formatRateShort(res.loadRate || AppState.globalLoadRate);
    const status = res.status || 'healthy';
    const isHealthy = status === 'healthy';
    const isBottleneck = status === 'bottleneck';

    if (compact) {
      if (isHealthy) {
        return `
          <span
            class="stage-load-pill is-healthy font-mono"
            data-load-health-pill="${stageId}"
            data-load-status="healthy"
          >✓ Soporta ${this.esc(rateShort)}</span>
        `;
      }
      return `
        <span
          class="stage-load-pill ${isBottleneck ? 'is-bottleneck' : 'is-degraded'} font-mono"
          data-load-health-pill="${stageId}"
          data-load-status="${this.esc(status)}"
        >⚠ Sobrecarga ${this.esc(rateShort)} (${res.latencyMs} ms)</span>
      `;
    }

    if (isHealthy) {
      return `
        <div
          class="stage-load-banner is-healthy"
          data-load-health-banner="${stageId}"
          data-load-side="${this.esc(side)}"
          data-load-status="healthy"
          role="status"
        >
          <div class="stage-load-banner-text">
            <span class="stage-load-icon font-mono" aria-hidden="true">✓</span>
            <span><strong>Soporta ${this.esc(rateShort)}</strong> · Latencia ~${res.latencyMs} ms</span>
          </div>
        </div>
      `;
    }

    const alertLead = (isBottleneck || (res.loadRate || AppState.globalLoadRate) >= 10000)
      ? `Sobrecarga a ${rateShort}`
      : `Ajuste requerido a ${rateShort}`;
    const alertReason = isBottleneck
      ? `Cuello de botella (${res.latencyMs} ms)`
      : `Latencia alta (${res.latencyMs} ms)`;

    return `
      <div
        class="stage-load-banner ${isBottleneck ? 'is-bottleneck' : 'is-degraded'}"
        data-load-health-banner="${stageId}"
        data-load-side="${this.esc(side)}"
        data-load-status="${this.esc(status)}"
        role="alert"
      >
        <div class="stage-load-banner-text">
          <span class="stage-load-icon font-mono" aria-hidden="true">⚠</span>
          <span><strong>${this.esc(alertLead)}</strong> · ${this.esc(alertReason)}</span>
        </div>
        ${res.optimalFix ? `
          <button
            type="button"
            data-action="apply-optimal-fix"
            data-stage-id="${stageId}"
            data-split-side="${this.esc(side)}"
            title="${this.esc(res.optimalFix.label)}"
            class="btn-load-optimize shrink-0"
          >
            <i data-lucide="zap" class="w-3.5 h-3.5 shrink-0" aria-hidden="true"></i>
            <span>Optimizar</span>
          </button>
        ` : ''}
      </div>
    `;
  },

  patchStageLoadBannerUI(stageId) {
    const st = AppState.stages[stageId];
    if (!st) return;
    const evalRes = this.getLiveStageEval(stageId, st);
    const banner = document.querySelector(`[data-load-health-banner="${stageId}"][data-load-side="base"]`);
    if (banner) {
      const tmp = document.createElement('div');
      tmp.innerHTML = this.buildLoadHealthBannerHtml(stageId, evalRes, { side: 'base' }).trim();
      const fresh = tmp.firstElementChild;
      if (fresh) banner.replaceWith(fresh);
    }
    const pill = document.querySelector(`[data-load-health-pill="${stageId}"]`);
    if (pill) {
      const tmp = document.createElement('div');
      tmp.innerHTML = this.buildLoadHealthBannerHtml(stageId, evalRes, { side: 'base', compact: true }).trim();
      const fresh = tmp.firstElementChild;
      if (fresh) pill.replaceWith(fresh);
    }
  },

  // Diff exacto por líneas (LCS) para resaltar solo las líneas modificadas en la hipótesis derecha
  computeChangedLineIndices(baseLines, hypLines) {
    const a = (baseLines || []).map(l => (typeof l === 'string' ? l : l.text));
    const b = (hypLines || []).map(l => (typeof l === 'string' ? l : l.text));
    const m = a.length;
    const n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

    for (let i = m - 1; i >= 0; i -= 1) {
      for (let j = n - 1; j >= 0; j -= 1) {
        if (a[i] === b[j]) dp[i][j] = 1 + dp[i + 1][j + 1];
        else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }

    const matchedB = new Set();
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (a[i] === b[j]) {
        matchedB.add(j);
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        i += 1;
      } else {
        j += 1;
      }
    }

    const changed = new Set();
    for (let k = 0; k < n; k += 1) {
      if (!matchedB.has(k)) changed.add(k);
    }
    return changed;
  },

  buildSplitAssumptionFieldHtml(stageId, params, item, side, isChangedFromBase = false) {
    const currentVal = params[item.key];
    const fieldId = `assump-${side}-${stageId}-${item.key}`;
    const diffCls = isChangedFromBase ? 'split-diff-changed' : '';
    const diffPill = isChangedFromBase
      ? '<span class="split-diff-badge font-mono">Modificado</span>'
      : '';

    if (item.control === 'select') {
      return `
        <div class="split-assump-row ${diffCls}" data-assumption-row="${side}-${stageId}-${item.key}" data-split-diff="${isChangedFromBase ? 'true' : 'false'}">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <label for="${fieldId}" class="text-xs font-bold theme-text-primary">${this.esc(item.label)}</label>
            ${diffPill}
          </div>
          <select
            id="${fieldId}"
            data-assumption-select="true"
            data-stage-id="${stageId}"
            data-split-side="${side}"
            data-param-key="${item.key}"
            class="w-full theme-input rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
          >
            ${item.options.map(opt => `<option value="${this.esc(opt.value)}" ${String(currentVal) === String(opt.value) ? 'selected' : ''}>${this.esc(opt.label)}</option>`).join('')}
          </select>
        </div>
      `;
    }

    return `
      <div class="split-assump-row ${diffCls}" data-assumption-row="${side}-${stageId}-${item.key}" data-split-diff="${isChangedFromBase ? 'true' : 'false'}">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span id="${fieldId}-lbl" class="text-xs font-bold theme-text-primary">${this.esc(item.label)}</span>
          ${diffPill}
        </div>
        <div class="flex flex-wrap gap-1.5 pt-0.5" role="group" aria-labelledby="${fieldId}-lbl">
          ${item.options.map(opt => {
            const active = String(currentVal) === String(opt.value);
            return `
              <button
                type="button"
                data-action="set-assumption-chip"
                data-stage-id="${stageId}"
                data-split-side="${side}"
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

  buildSplitCodeBlockHtml(stageId, stageLang, filename, lines, side, changedLineSet = null) {
    return `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <span class="text-xs font-bold theme-text-primary font-mono truncate">${this.esc(filename)}</span>
        <div class="flex items-center gap-1.5 shrink-0">
          ${side === 'hypothesis' && changedLineSet && changedLineSet.size > 0
            ? `<span class="split-diff-badge font-mono">${changedLineSet.size} ${changedLineSet.size === 1 ? 'línea' : 'líneas'}</span>`
            : ''}
          <button type="button" data-action="copy-stage-code" data-stage-id="${stageId}" data-split-side="${side}" class="btn-ghost-action px-2 py-0.5 text-xs">
            <i data-lucide="copy" class="w-3.5 h-3.5" aria-hidden="true"></i>
            <span>Copiar</span>
          </button>
        </div>
      </div>
      <div class="split-code-scroll code-surface rounded-xl border theme-border" role="region" aria-label="Código ${side === 'hypothesis' ? 'de hipótesis' : 'base'} ${this.esc(filename)}">
        <pre class="split-code-pre font-mono text-xs m-0">${lines.map((lineObj, idx) => {
          const lineNum = idx + 1;
          const text = typeof lineObj === 'string' ? lineObj : lineObj.text;
          const highlighted = CodeTemplates.highlightLine(text, stageLang);
          const isDiff = Boolean(changedLineSet && changedLineSet.has(idx));
          return `<div class="code-line flex items-baseline px-2.5 py-0.5 ${isDiff ? 'split-code-line-diff' : ''}" data-stage-code-line="${side}-${stageId}-${lineNum}" data-code-diff="${isDiff ? 'true' : 'false'}"><span class="code-line-num select-none w-7 pr-2 text-right shrink-0">${lineNum}</span><span class="code-line-content flex-1 whitespace-pre">${highlighted}</span></div>`;
        }).join('')}</pre>
      </div>
    `;
  },

  buildSplitStageCardHtml(stageId) {
    const st = AppState.stages[stageId];
    const hyp = AppState.localHypothesis;
    const pal = AppState.getStagePalette(stageId);
    const isDes = window.isDesignerMode && window.isDesignerMode();
    const statusBadge = `<span data-stage-status-wrap="${stageId}">${this.buildStageStatusBadgeHtml(stageId)}</span>`;

    const isBaseActive = hyp.selectedSide === 'base';
    const isHypActive = hyp.selectedSide === 'hypothesis';

    const upstream = AppState.getUpstreamContext();
    const baseEval = this.getLiveStageEval(stageId, st);
    const hypEval = PipelineSimulator.evaluateStage(stageId, hyp.params, AppState.globalLoadRate, hyp.customAssumptions || [], upstream);
    hyp.executionResult = hypEval;

    const schema = CodeTemplates.ASSUMPTION_SCHEMAS[stageId] || [];
    const coreItems = schema.filter(item => item.tier !== 'advanced');
    const advItems = schema.filter(item => item.tier === 'advanced');
    const showAdv = Boolean(st.showAdvancedAssumptions || hyp.showAdvancedAssumptions);

    const changedKeys = new Set(
      schema
        .filter(item => String(st.params[item.key]) !== String(hyp.params[item.key]))
        .map(item => item.key)
    );
    const baseCustomSet = new Set(st.customAssumptions || []);
    const addedCustom = (hyp.customAssumptions || []).filter(c => !baseCustomSet.has(c));
    const totalDiffAssumps = changedKeys.size + addedCustom.length;

    const baseGen = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions || [], upstream, []);
    const hypGen = CodeTemplates.generateStageCode(stageId, hyp.params, hyp.customAssumptions || [], upstream, []);
    const baseLines = st.manualCode !== null ? st.manualCode.split('\n').map(text => ({ text })) : baseGen.lines;
    const hypLines = hyp.manualCode !== null ? hyp.manualCode.split('\n').map(text => ({ text })) : hypGen.lines;
    const changedCodeLines = this.computeChangedLineIndices(baseLines, hypLines);

    const baseCoreHtml = coreItems.map(item => this.buildSplitAssumptionFieldHtml(stageId, st.params, item, 'base', false)).join('');
    const hypCoreHtml = coreItems.map(item => this.buildSplitAssumptionFieldHtml(stageId, hyp.params, item, 'hypothesis', changedKeys.has(item.key))).join('');
    const baseAdvHtml = showAdv ? advItems.map(item => this.buildSplitAssumptionFieldHtml(stageId, st.params, item, 'base', false)).join('') : '';
    const hypAdvHtml = showAdv ? advItems.map(item => this.buildSplitAssumptionFieldHtml(stageId, hyp.params, item, 'hypothesis', changedKeys.has(item.key))).join('') : '';

    const baseCustomHtml = (st.customAssumptions || []).length > 0 ? `
      <div class="flex flex-wrap gap-1.5 pt-1">
        ${st.customAssumptions.map((txt, idx) => `
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg badge-brand text-xs font-medium">
            <span>+ ${this.esc(txt)}</span>
            <button type="button" data-action="remove-custom-assumption" data-stage-id="${stageId}" data-split-side="base" data-custom-idx="${idx}" aria-label="Quitar parámetro ${this.esc(txt)}" class="cursor-pointer font-bold px-1">×</button>
          </span>
        `).join('')}
      </div>
    ` : '';

    const hypCustomHtml = (hyp.customAssumptions || []).length > 0 ? `
      <div class="flex flex-wrap gap-1.5 pt-1">
        ${hyp.customAssumptions.map((txt, idx) => {
          const isNew = !baseCustomSet.has(txt);
          return `
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg ${isNew ? 'split-diff-badge' : 'badge-brand'} text-xs font-medium">
              <span>+ ${this.esc(txt)}</span>
              <button type="button" data-action="remove-custom-assumption" data-stage-id="${stageId}" data-split-side="hypothesis" data-custom-idx="${idx}" aria-label="Quitar parámetro ${this.esc(txt)}" class="cursor-pointer font-bold px-1">×</button>
            </span>
          `;
        }).join('')}
      </div>
    ` : '';

    return `
      <article
        id="stage-card-${stageId}"
        data-stage-id="${stageId}"
        data-split-card="true"
        data-active-split-side="${this.esc(hyp.selectedSide)}"
        class="ai-stepwise-card is-split-card rounded-2xl surface-1 border theme-border shadow-sm overflow-hidden"
        style="border-left: 5px solid ${pal.accent};"
      >
        <!-- CABECERA COMPARTIDA DE LA ETAPA -->
        <header class="px-5 py-3.5 border-b theme-border space-y-2">
          <div class="flex items-start justify-between gap-3 flex-wrap">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="text-xs font-mono font-bold px-2 py-1 rounded-lg shrink-0" style="background-color: ${pal.badgeBg}; color: ${pal.badgeText}; border: 1px solid ${pal.border};">
                ${pal.symbol} Etapa ${stageId}
              </span>
              <div class="min-w-0">
                <h2 class="text-sm font-extrabold theme-text-primary leading-snug">${this.esc(st.label)}</h2>
                <span class="text-xs font-mono theme-text-secondary">
                  ${isDes ? `HTA ${this.esc(st.htaCode)} · Plan 2.3 · Split Card local · ${this.esc(st.filename)}` : `Vista lado a lado · Base vs. 1 Hipótesis · ${this.esc(st.filename)}`}
                </span>
              </div>
            </div>

            <div class="flex items-center gap-1.5 flex-wrap shrink-0">
              ${statusBadge}
              <button type="button" data-action="fork-from-stage" data-stage-id="${stageId}" class="btn-secondary px-2.5 py-1 text-xs" title="Elegir otra hipótesis para reemplazar la columna derecha">
                <i data-lucide="git-branch" class="w-3.5 h-3.5 text-emerald-500" aria-hidden="true"></i>
                <span>Cambiar hipótesis</span>
              </button>
              <button type="button" data-action="ask-stage" data-stage-id="${stageId}" class="btn-ghost-action px-2.5 py-1 text-xs" title="Preguntar en esta etapa">
                <i data-lucide="message-circle-question" class="w-3.5 h-3.5 text-brand-500" aria-hidden="true"></i>
                <span>Preguntar</span>
              </button>
            </div>
          </div>
          <p class="text-xs theme-text-secondary leading-snug">${this.esc(st.subgoal)}</p>
        </header>

        <!-- SPLIT CARD LOCAL DE 2 COLUMNAS ALINEADAS (BASE vs. 1 HIPÓTESIS) -->
        <div class="p-4 surface-2">
          <div class="split-card-grid" data-split-card-grid="${stageId}">
            <!-- FILA 1: CABECERAS DE COLUMNA + INDICADOR DE CARGA EN VIVO -->
            <div class="split-col-cell split-col-header split-side-base ${isBaseActive ? 'is-active-side' : ''}" data-split-col="base" data-stage-id="${stageId}">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-1.5 min-w-0">
                  <i data-lucide="layers" class="w-3.5 h-3.5 text-sky-500 shrink-0" aria-hidden="true"></i>
                  <h3 class="text-xs font-extrabold theme-text-primary truncate">Configuración Base</h3>
                </div>
                <button
                  type="button"
                  data-action="select-split-side"
                  data-split-side="base"
                  data-stage-id="${stageId}"
                  aria-pressed="${isBaseActive ? 'true' : 'false'}"
                  class="split-active-pill ${isBaseActive ? 'badge-brand' : 'btn-ghost-action'}"
                >${isBaseActive ? '● Activa en mapa' : 'Ver en mapa'}</button>
              </div>
              <p class="text-xs theme-text-secondary leading-snug">Referencia actual de la Etapa ${stageId}</p>
              ${this.buildLoadHealthBannerHtml(stageId, baseEval, { side: 'base' })}
            </div>

            <div class="split-col-cell split-col-header split-side-hypothesis ${isHypActive ? 'is-active-side' : ''}" data-split-col="hypothesis" data-stage-id="${stageId}">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-1.5 min-w-0">
                  <i data-lucide="git-branch" class="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true"></i>
                  <h3 class="text-xs font-extrabold theme-text-primary truncate">Hipótesis activa</h3>
                </div>
                <button
                  type="button"
                  data-action="select-split-side"
                  data-split-side="hypothesis"
                  data-stage-id="${stageId}"
                  aria-pressed="${isHypActive ? 'true' : 'false'}"
                  class="split-active-pill ${isHypActive ? 'badge-brand' : 'btn-ghost-action'}"
                >${isHypActive ? '● Activa en mapa' : 'Ver en mapa'}</button>
              </div>
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <p class="text-xs theme-text-primary font-semibold leading-snug truncate" title="${this.esc(hyp.title)}">${this.esc(hyp.title)}</p>
                ${totalDiffAssumps > 0 ? `<span class="split-diff-badge font-mono shrink-0">${totalDiffAssumps} ${totalDiffAssumps === 1 ? 'cambio' : 'cambios'}</span>` : ''}
              </div>
              ${this.buildLoadHealthBannerHtml(stageId, hypEval, { side: 'hypothesis' })}
            </div>

            <!-- FILA 2: ASUNCIONES ALINEADAS (BASE vs. HIPÓTESIS CON DIFF) -->
            <div class="split-col-cell split-col-assumptions split-side-base ${isBaseActive ? 'is-active-side' : ''}" data-split-col="base" data-stage-id="${stageId}">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-extrabold theme-text-primary">Asunciones Base</span>
                ${advItems.length > 0 ? `
                  <button type="button" data-action="toggle-advanced-assumptions" data-stage-id="${stageId}" aria-expanded="${showAdv ? 'true' : 'false'}" class="btn-ghost-action px-2 py-0.5 text-xs">
                    <span>${showAdv ? 'Ocultar extra' : `Más (${advItems.length})`}</span>
                  </button>
                ` : ''}
              </div>
              <div class="space-y-2.5">
                ${baseCoreHtml}
                ${baseAdvHtml}
                ${baseCustomHtml}
              </div>
            </div>

            <div class="split-col-cell split-col-assumptions split-side-hypothesis ${isHypActive ? 'is-active-side' : ''}" data-split-col="hypothesis" data-stage-id="${stageId}">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-extrabold theme-text-primary">Asunciones Hipótesis</span>
                ${advItems.length > 0 ? `
                  <button type="button" data-action="toggle-advanced-assumptions" data-stage-id="${stageId}" aria-expanded="${showAdv ? 'true' : 'false'}" class="btn-ghost-action px-2 py-0.5 text-xs">
                    <span>${showAdv ? 'Ocultar extra' : `Más (${advItems.length})`}</span>
                  </button>
                ` : ''}
              </div>
              <div class="space-y-2.5">
                ${hypCoreHtml}
                ${hypAdvHtml}
                ${hypCustomHtml}
              </div>
            </div>

            <!-- FILA 3: CÓDIGO REACTIVO ALINEADO (BASE vs. HIPÓTESIS CON DIFF DE LÍNEAS) -->
            <div class="split-col-cell split-col-code split-side-base ${isBaseActive ? 'is-active-side' : ''}" data-split-col="base" data-stage-id="${stageId}">
              ${this.buildSplitCodeBlockHtml(stageId, st.language, st.filename, baseLines, 'base', null)}
            </div>

            <div class="split-col-cell split-col-code split-side-hypothesis ${isHypActive ? 'is-active-side' : ''}" data-split-col="hypothesis" data-stage-id="${stageId}">
              ${this.buildSplitCodeBlockHtml(stageId, st.language, st.filename, hypLines, 'hypothesis', changedCodeLines)}
            </div>

            <!-- FILA 4: RESOLUCIÓN EN 1 CLIC (BASE vs. ADOPTAR HIPÓTESIS / DESCARTAR) -->
            <div class="split-col-cell split-col-footer split-side-base ${isBaseActive ? 'is-active-side' : ''}" data-split-col="base" data-stage-id="${stageId}">
              <div id="verify-panel-${stageId}" data-verify-panel="${stageId}" class="w-full">
                ${this.buildVerificationPanelHtml(st)}
              </div>
            </div>

            <div class="split-col-cell split-col-footer split-side-hypothesis ${isHypActive ? 'is-active-side' : ''}" data-split-col="hypothesis" data-stage-id="${stageId}">
              <div class="flex items-center justify-end gap-2 flex-wrap w-full">
                <button
                  id="btn-discard-hypothesis-${stageId}"
                  type="button"
                  data-action="discard-stage-hypothesis"
                  data-stage-id="${stageId}"
                  class="btn-secondary px-3 py-2 text-xs"
                >
                  <i data-lucide="x" class="w-3.5 h-3.5" aria-hidden="true"></i>
                  <span>Descartar</span>
                </button>
                <button
                  id="btn-adopt-hypothesis-${stageId}"
                  type="button"
                  data-action="adopt-stage-hypothesis"
                  data-stage-id="${stageId}"
                  class="btn-primary px-3.5 py-2 text-xs"
                >
                  <i data-lucide="check-circle-2" class="w-3.5 h-3.5" aria-hidden="true"></i>
                  <span>Adoptar hipótesis</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- SUB-REGIÓN 5: PREGUNTAS Y EXPLICACIONES ANIDADAS EN ESTA FASE -->
        ${this.buildNestedQaSectionHtml(st)}
      </article>
    `;
  },

  buildStageCardHtml(stageId) {
    if (AppState.isHypothesisActiveForStage && AppState.isHypothesisActiveForStage(stageId)) {
      return this.buildSplitStageCardHtml(stageId);
    }

    const st = AppState.stages[stageId];
    const pal = AppState.getStagePalette(stageId);
    const isDes = window.isDesignerMode && window.isDesignerMode();
    const isStale = Boolean(st.staleUpstream);
    const qaCount = (st.nestedQuestions || []).length;
    const statusBadge = `<span data-stage-status-wrap="${stageId}">${this.buildStageStatusBadgeHtml(stageId)}</span>`;
    const liveEval = this.getLiveStageEval(stageId, st);

    // Punto de creación local del Split Card (1 hipótesis lado a lado)
    const forkButtonHtml = st.verified ? `
      <button type="button" data-action="fork-from-stage" data-stage-id="${stageId}" class="btn-ghost-action px-2.5 py-1 text-xs" title="Abrir una hipótesis lado a lado sin alterar la configuración base">
        <i data-lucide="git-branch" class="w-3.5 h-3.5 text-emerald-500" aria-hidden="true"></i>
        <span>Bifurcar etapa</span>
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

    // Vista compacta colapsada para fases ya verificadas (reduce scroll manteniendo señal directa de carga)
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
            <div class="flex items-center gap-2 min-w-0 flex-wrap">
              <span class="text-xs font-mono font-bold px-2 py-0.5 rounded-lg shrink-0" style="background-color: ${pal.badgeBg}; color: ${pal.badgeText}; border: 1px solid ${pal.border};">
                ${pal.symbol} ${stageId}
              </span>
              <h2 class="text-xs font-extrabold theme-text-primary">${this.esc(st.railTitle)}</h2>
              ${statusBadge}
              ${this.buildLoadHealthBannerHtml(stageId, liveEval, { side: 'base', compact: true })}
              ${paramSummary ? `<span class="text-xs font-mono px-2 py-0.5 rounded surface-2 theme-text-secondary">${this.esc(paramSummary)}</span>` : ''}
              ${qaCount > 0 ? `<span class="text-xs font-mono px-2 py-0.5 rounded badge-brand">${qaCount} ${qaCount === 1 ? 'consulta' : 'consultas'}</span>` : ''}
            </div>

            <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
              ${forkButtonHtml}
              <button type="button" data-action="open-stage-prompt" data-stage-id="${stageId}" class="btn-ghost-action px-2.5 py-1 text-xs" title="Obtener el prompt individual de esta etapa para otra IA">
                <i data-lucide="sparkles" class="w-3.5 h-3.5 text-emerald-500" aria-hidden="true"></i>
                <span>Prompt IA</span>
              </button>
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
      : 5;
    const hideCard = seqStep < 1 ? 'seq-block-hidden' : '';
    const hideStep1 = seqStep < 1 ? 'seq-block-hidden' : '';
    const hideStep2 = seqStep < 2 ? 'seq-block-hidden' : '';
    const hideStep3 = seqStep < 3 ? 'seq-block-hidden' : '';
    const hideStep4 = seqStep < 4 ? 'seq-block-hidden' : '';

    return `
      <article
        id="stage-card-${stageId}"
        data-stage-id="${stageId}"
        class="ai-stepwise-card rounded-2xl surface-1 border theme-border shadow-sm overflow-hidden ${AppState.activeStageId === stageId ? 'is-focused-card' : ''} ${hideCard}"
        style="border-left: 5px solid ${pal.accent};"
      >
        <!-- SUB-REGIÓN 1: CABECERA, SÍNTESIS E INDICADOR DE CARGA (ev/s) -->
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
              <button type="button" data-action="open-stage-prompt" data-stage-id="${stageId}" class="btn-ghost-action px-2.5 py-1 text-xs" title="Obtener el prompt individual de esta etapa para otra IA">
                <i data-lucide="sparkles" class="w-3.5 h-3.5 text-emerald-500" aria-hidden="true"></i>
                <span>Prompt IA</span>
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

          ${this.buildLoadHealthBannerHtml(stageId, liveEval, { side: 'base' })}

          ${isDes && st.rubricBadge ? `
            <div class="flex items-center gap-2 flex-wrap text-xs">
              <span class="px-2.5 py-0.5 rounded-md badge-brand font-mono">${this.esc(st.rubricBadge)}</span>
            </div>
          ` : ''}
        </header>

        ${staleBannerHtml}

        <!-- SUB-REGIÓN 2: ASUNCIONES EDITABLES + RESTABLECER -->
        <section data-seq-step="2" class="px-5 py-4 surface-2 border-t theme-border space-y-3 ${hideStep2}" aria-labelledby="assump-head-${stageId}">
          ${this.buildAssumptionsSectionInnerHtml(st)}
        </section>

        <!-- SUB-REGIÓN 3: CÓDIGO REAL REACTIVO -->
        <section data-seq-step="3" class="px-5 pt-4 pb-3 border-t theme-border space-y-3 ${hideStep3}" aria-labelledby="code-head-${stageId}">
          ${this.buildCodeSectionInnerHtml(st)}
        </section>

        <!-- SUB-REGIÓN 4: BOTÓN PROTAGONISTA DE VERIFICACIÓN -->
        <div id="verify-panel-${stageId}" data-verify-panel="${stageId}" data-seq-step="4" class="px-5 pb-4 ${hideStep4}">
          ${this.buildVerificationPanelHtml(st)}
        </div>

        <!-- SUB-REGIÓN 5: PREGUNTAS Y EXPLICACIONES ANIDADAS EN ESTA FASE -->
        ${this.buildNestedQaSectionHtml(st)}
      </article>
    `;
  },

  buildSelectedOptionDetailHtml(item, currentVal) {
    const selectedOpt = (item.options || []).find(o => String(o.value) === String(currentVal)) || item.options[0];
    if (!selectedOpt) return '';
    return `
      <div class="space-y-1">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="text-xs font-extrabold theme-text-primary">Selección activa: ${this.esc(selectedOpt.label)}</span>
        </div>
        ${selectedOpt.detail ? `<p class="text-xs theme-text-secondary leading-relaxed">${this.esc(selectedOpt.detail)}</p>` : ''}
        ${selectedOpt.implication ? `<p class="text-xs theme-text-primary leading-relaxed"><strong>Efecto:</strong> ${this.esc(selectedOpt.implication)}</p>` : ''}
      </div>
    `;
  },

  buildOptionsComparisonHtml(item) {
    const hasDetails = (item.options || []).some(o => o.detail || o.implication);
    if (!hasDetails) return '';
    return `
      <details class="option-compare-details">
        <summary class="text-xs font-bold theme-text-secondary cursor-pointer select-none">
          Ver guía de todas las opciones (${item.options.length})
        </summary>
        <div class="mt-2 space-y-1.5">
          ${item.options.map(opt => `
            <div class="p-2 rounded-lg surface-1 border theme-border text-xs space-y-0.5">
              <strong class="theme-text-primary block">${this.esc(opt.label)}</strong>
              ${opt.detail ? `<p class="theme-text-secondary leading-snug">${this.esc(opt.detail)}</p>` : ''}
              ${opt.implication ? `<p class="theme-text-secondary leading-snug"><em>Impacto:</em> ${this.esc(opt.implication)}</p>` : ''}
            </div>
          `).join('')}
        </div>
      </details>
    `;
  },

  buildSingleAssumptionFieldHtml(st, item) {
    const currentVal = st.params[item.key];
    const fieldId = `assump-${st.id}-${item.key}`;
    const helpHtml = item.help ? `<p class="assumption-help">${this.esc(item.help)}</p>` : '';
    const detailCalloutHtml = `
      <div class="option-detail-callout" data-option-detail="${st.id}-${item.key}">
        ${this.buildSelectedOptionDetailHtml(item, currentVal)}
      </div>
      ${this.buildOptionsComparisonHtml(item)}
    `;

    if (item.control === 'select') {
      return `
        <div class="space-y-1.5" data-assumption-row="${st.id}-${item.key}" data-assumption-tier="${item.tier || 'core'}">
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
          ${detailCalloutHtml}
        </div>
      `;
    }

    return `
      <div class="space-y-1.5" data-assumption-row="${st.id}-${item.key}" data-assumption-tier="${item.tier || 'core'}">
        <span id="${fieldId}-lbl" class="text-xs font-bold theme-text-primary block">${this.esc(item.label)}</span>
        ${helpHtml}
        <div class="flex flex-wrap gap-2 pt-0.5" role="group" aria-labelledby="${fieldId}-lbl">
          ${item.options.map(opt => {
            const active = String(currentVal) === String(opt.value);
            const tip = [opt.detail, opt.implication].filter(Boolean).join(' ');
            return `
              <button
                type="button"
                data-action="set-assumption-chip"
                data-stage-id="${st.id}"
                data-param-key="${item.key}"
                data-param-value="${this.esc(opt.value)}"
                title="${this.esc(tip)}"
                aria-pressed="${active ? 'true' : 'false'}"
                class="assumption-chip px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${active ? 'is-selected' : ''}"
              >${this.esc(opt.label)}</button>
            `;
          }).join('')}
        </div>
        ${detailCalloutHtml}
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
      return `
        <div class="verify-cta-bar is-reverify" data-verify-bar="${st.id}" data-verify-state="${vState}">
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

    // ESTADO 2: Verificada -> Confirmación minimalista de 1 línea (métricas delegadas al panel Artefacto)
    const res = st.executionResult || PipelineSimulator.evaluateStage(
      st.id,
      st.params,
      AppState.globalLoadRate,
      st.customAssumptions,
      AppState.getUpstreamContext()
    );
    const hasBottleneck = Boolean(res && (res.status === 'bottleneck' || (res.status === 'degraded' && res.optimalFix)));

    // Excepción compacta de 1 línea ante saturación / cuello de botella (ej. 15k ev/s)
    if (hasBottleneck) {
      const alertText = res.loadRate >= 10000
        ? 'Saturación bajo carga alta'
        : 'Cuello de botella detectado';
      return `
        <div
          class="verify-inline-bar is-bottleneck verify-result-enter"
          data-verify-bar="${st.id}"
          data-verify-state="verified"
          data-verify-health="${this.esc(res.status)}"
          role="alert"
        >
          <span class="verify-inline-warn inline-flex items-center gap-1.5">
            <span class="verify-check-icon-warn font-mono shrink-0" aria-hidden="true">⚠</span>
            <span class="truncate">${this.esc(alertText)}</span>
          </span>
          ${res.optimalFix ? `
            <button
              id="btn-apply-fix-${st.id}"
              type="button"
              data-action="apply-optimal-fix"
              data-stage-id="${st.id}"
              title="${this.esc(res.optimalFix.label)}"
              class="btn-verify-fix shrink-0"
            >
              <span>Aplicar mejora</span>
            </button>
          ` : `
            <button
              id="btn-verify-stage-${st.id}"
              type="button"
              data-action="verify-stage"
              data-stage-id="${st.id}"
              class="btn-verify-rerun shrink-0"
            >
              <span>Volver a verificar</span>
            </button>
          `}
        </div>
      `;
    }

    return `
      <div
        class="verify-inline-bar is-verified verify-result-enter"
        data-verify-bar="${st.id}"
        data-verify-state="verified"
        data-verify-health="ok"
        role="status"
        aria-live="polite"
      >
        <span class="verify-inline-status inline-flex items-center gap-1.5">
          <span class="verify-check-icon-ok font-mono shrink-0" aria-hidden="true">✓</span>
          <span>Etapa verificada</span>
        </span>
        <button
          id="btn-verify-stage-${st.id}"
          type="button"
          data-action="verify-stage"
          data-stage-id="${st.id}"
          class="btn-verify-rerun shrink-0"
        >
          <span>Volver a verificar</span>
        </button>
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
        schema.forEach(item => {
          const detailBox = card.querySelector(`[data-option-detail="${stageId}-${item.key}"]`);
          if (detailBox) {
            detailBox.innerHTML = this.buildSelectedOptionDetailHtml(item, st.params[item.key]);
          }
        });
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
    this.patchStageLoadBannerUI(stageId);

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
    const threadEl = document.getElementById('chat-thread');
    if (threadEl) {
      threadEl.classList.toggle('has-split-card', Boolean(AppState.localHypothesis));
    }
    const existing = document.getElementById(`phase-section-${stageId}`);
    if (!existing) {
      this.renderChatThread();
      if (window.lucide) lucide.createIcons();
      return;
    }
    const tmp = document.createElement('div');
    tmp.innerHTML = `<section id="phase-section-${stageId}" data-phase-section="${stageId}" class="space-y-3">${this.buildStageCardHtml(stageId)}</section>`.trim();
    const fresh = tmp.firstElementChild;
    if (fresh) {
      existing.replaceWith(fresh);
      if (window.lucide) lucide.createIcons();
    }
  },

  flashCodeLines(stageId, lineNumbers, splitSide = null) {
    if (!Array.isArray(lineNumbers) || lineNumbers.length === 0) return;
    const key = `lines-${splitSide || 'single'}-${stageId}`;
    clearTimeout(this._flashTimers[key]);

    const getLineEl = (num) => {
      if (splitSide) {
        return document.querySelector(`[data-stage-code-line="${splitSide}-${stageId}-${num}"]`);
      }
      return document.querySelector(`[data-stage-code-line="${stageId}-${num}"]`);
    };

    lineNumbers.forEach(num => {
      const lineEl = getLineEl(num);
      if (lineEl) {
        lineEl.classList.remove('code-line-flash');
        void lineEl.offsetWidth;
        lineEl.classList.add('code-line-flash');
      }
    });

    this._flashTimers[key] = setTimeout(() => {
      lineNumbers.forEach(num => {
        const lineEl = getLineEl(num);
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

    if (this._frozenForEval || this.isBlockedByEvalGate()) {
      bar.innerHTML = '';
      return;
    }

    // 0. Mientras la IA redacta automáticamente el prompt de una etapa en el compositor
    if (this._autoTyping) {
      const tId = this._autoTyping.stageId;
      const pct = this._autoTyping.fullText.length > 0
        ? Math.min(100, Math.round((this._autoTyping.index / this._autoTyping.fullText.length) * 100))
        : 0;
      const statusText = this._autoTyping.phase === 'pause'
        ? `Requerimiento de la Etapa ${tId} redactado — enviando al chat...`
        : `La IA está redactando el requerimiento de la Etapa ${tId} según tu imagen...`;
      bar.innerHTML = `
        <div class="ai-drafting-bar" data-composer-auto-typing="${this.esc(tId)}" role="status" aria-live="polite">
          <div class="ai-drafting-row">
            <span class="ai-drafting-label">
              <i data-lucide="sparkles" class="w-3.5 h-3.5 text-brand-500 shrink-0" aria-hidden="true"></i>
              <span id="ai-drafting-status-text">${this.esc(statusText)}</span>
            </span>
            <button
              id="btn-complete-typing-now"
              type="button"
              data-action="complete-auto-typing"
              class="ai-drafting-complete-link shrink-0"
            >
              Completar ahora
            </button>
          </div>
          <div class="ai-drafting-progress-track" aria-hidden="true">
            <div id="ai-drafting-progress-fill" class="ai-drafting-progress-fill" style="width: ${pct}%;"></div>
          </div>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    // 0a-next. Breve pausa natural (380 ms) tras verificar una etapa antes de iniciar el auto-tipeo de la siguiente
    if (this._scheduledNextStageId && !AppState.refiningStageId && !AppState.askingStageId) {
      const nId = this._scheduledNextStageId;
      bar.innerHTML = `
        <div class="ai-drafting-bar" data-composer-next-pending="${this.esc(nId)}" role="status" aria-live="polite">
          <div class="ai-drafting-row">
            <span class="ai-drafting-label">
              <i data-lucide="sparkles" class="w-3.5 h-3.5 text-brand-500 shrink-0" aria-hidden="true"></i>
              <span>Preparando el requerimiento de la Etapa ${this.esc(nId)} según tu imagen...</span>
            </span>
            <button
              id="btn-complete-typing-now"
              type="button"
              data-action="complete-auto-typing"
              class="ai-drafting-complete-link shrink-0"
            >
              Completar ahora
            </button>
          </div>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    // 0a-intro. Breve ventana inicial (t = 0 → 850 ms) mientras se muestra la síntesis antes de redactar Etapa 01
    if (AppState.getUnlockedCount() === 0 && this._introTimers.length > 0 && !AppState.refiningStageId && !AppState.askingStageId) {
      const introText = this._introPhase === 'plan_shown'
        ? 'Preparando el requerimiento de la Etapa 01 según tu imagen...'
        : 'Analizando la imagen de tu consigna...';
      bar.innerHTML = `
        <div class="ai-drafting-bar" data-composer-intro-pending="true" role="status" aria-live="polite">
          <div class="ai-drafting-row">
            <span class="ai-drafting-label">
              <i data-lucide="sparkles" class="w-3.5 h-3.5 text-brand-500 shrink-0" aria-hidden="true"></i>
              <span>${this.esc(introText)}</span>
            </span>
            <button
              id="btn-complete-typing-now"
              type="button"
              data-action="complete-auto-typing"
              class="ai-drafting-complete-link shrink-0"
            >
              Completar ahora
            </button>
          </div>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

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

    // 2. Modo consulta anidada dirigida a una fase específica (+ opciones detalladas del sector)
    if (AppState.askingStageId) {
      const st = AppState.stages[AppState.askingStageId];
      const pal = AppState.getStagePalette(st.id);
      const sectorSuggs = AppState.getSectorQuerySuggestions ? AppState.getSectorQuerySuggestions(st.id) : [];
      bar.innerHTML = `
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span id="pill-asking-stage" class="text-xs font-mono font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5" style="background-color: ${pal.badgeBg}; color: ${pal.badgeText}; border: 1px solid ${pal.border};">
              <i data-lucide="message-circle-question" class="w-3.5 h-3.5"></i>
              <span>Consultando Sector ${this.esc(st.id)} (${this.esc(st.railTitle)})</span>
            </span>
            ${sectorSuggs.map((sg, idx) => `
              <button ${idx === 0 ? 'id="btn-ask-quick-explain"' : ''} type="button" data-action="ask-quick-question" data-stage-id="${st.id}" data-question="${this.esc(sg.question)}" class="btn-secondary px-2.5 py-1 text-xs">
                <i data-lucide="help-circle" class="w-3.5 h-3.5 text-brand-500"></i>
                <span>${this.esc(sg.label)}</span>
              </button>
            `).join('')}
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

    const activeId = (AppState.activeStageId && AppState.stages[AppState.activeStageId])
      ? AppState.activeStageId
      : '01';
    const activeSt = AppState.stages[activeId];
    const activePal = AppState.getStagePalette(activeId);
    const sectorSuggs = (AppState.getSectorQuerySuggestions ? AppState.getSectorQuerySuggestions(activeId) : []).slice(0, 2);

    if (AppState.getVerifiedCount() >= AppState.getTotalStages()) {
      bar.innerHTML = `
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-xs font-bold theme-text-secondary">Arquitectura completa:</span>
          <button type="button" onclick="openDeliverableModal('master-prompt')" class="btn-brand px-3 py-1 text-xs">
            <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
            <span>Prompt Maestro Final</span>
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

    bar.innerHTML = `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-1.5 flex-wrap min-w-0">
          <span class="text-xs font-mono font-bold px-2 py-0.5 rounded-md shrink-0" style="background-color: ${activePal.badgeBg}; color: ${activePal.badgeText}; border: 1px solid ${activePal.border};">
            Tutor Hito ${this.esc(activeId)}
          </span>
          ${sectorSuggs.map((sg) => `
            <button type="button" data-action="ask-quick-question" data-stage-id="${activeId}" data-question="${this.esc(sg.question)}" class="btn-secondary px-2 py-1 text-xs">
              <i data-lucide="help-circle" class="w-3 h-3 text-brand-500"></i>
              <span>${this.esc(sg.label)}</span>
            </button>
          `).join('')}
        </div>
        ${activeSt && activeSt.decisionStatus === 'needs_correction' ? `
          <button type="button" data-action="restructure-milestone" data-stage-id="${activeId}" class="btn-warning px-2.5 py-1 text-xs shrink-0">
            <i data-lucide="rotate-ccw" class="w-3 h-3"></i>
            <span>Reestructurar ${this.esc(activeId)}</span>
          </button>
        ` : ''}
      </div>
    `;
    if (window.lucide) lucide.createIcons();
  },

  syncChatInputState() {
    const input = document.getElementById('chat-input');
    const sendBtn = document.getElementById('btn-chat-send');
    const footer = document.getElementById('chat-composer-footer');
    if (!input) return;

    const activeId = (AppState.activeStageId && AppState.stages[AppState.activeStageId])
      ? AppState.activeStageId
      : '01';
    const activeSt = AppState.stages[activeId];

    if (footer) {
      footer.dataset.composerMode = AppState.refiningStageId
        ? 'refine'
        : 'ask';
    }

    if (AppState.refiningStageId) {
      input.placeholder = `Escribe el ajuste para refinar el Hito ${AppState.refiningStageId}...`;
    } else {
      input.placeholder = `Pregunta al tutor sobre el Hito ${activeId} (${activeSt ? activeSt.railTitle : ''}) o consulta trade-offs...`;
    }

    if (sendBtn) {
      const hasVal = this.stripAutoTypeCursor(input.value).trim().length > 0;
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
    if (!this.demoTypingEnabled) {
      this.cancelAutoTyping({ clearInput: true, rerenderBar: true });
    }
    this.resetGuidedTypingCursor(false);
    this.syncDemoTypingUI();
    this.syncChatInputState();
    if (window.showToast) {
      window.showToast(
        isDes
          ? (this.demoTypingEnabled ? 'Tipeo auto ON (Alt+T): la IA redacta cada etapa automáticamente.' : 'Tipeo auto OFF: escritura manual libre activada.')
          : (this.demoTypingEnabled ? 'Redacción asistida activada.' : 'Escritura libre activada.'),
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
      if (this._autoTyping) {
        this.cancelAutoTyping({ keepTextWithoutCursor: true, rerenderBar: true });
      }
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
        if (this._autoTyping) {
          e.preventDefault();
          this.cancelAutoTyping({ clearInput: true, rerenderBar: true });
          return;
        }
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
        if (this._autoTyping) {
          this.completeAutoTypingNow();
          return;
        }
        const info = this.getGuidedPromptInfo();
        if (this.demoTypingEnabled && info.prompt && info.prompt.startsWith(ta.value) && ta.value.length > 0 && ta.value.length < info.prompt.length) {
          ta.value = info.prompt;
        }
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        return;
      }

      // Si el usuario escribe manualmente mientras la IA redacta, ceder el control de inmediato
      if (this._autoTyping && (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete')) {
        this.cancelAutoTyping({ keepTextWithoutCursor: true, rerenderBar: true });
        return;
      }

      if (!this.demoTypingEnabled || !(window.isDesignerMode && window.isDesignerMode()) || this._prefilledStageId) return;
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
      if (this.isBlockedByEvalGate()) return;
      if (this._autoTyping) {
        this.completeAutoTypingNow();
        return;
      }
      const val = this.stripAutoTypeCursor(ta.value).trim();
      if (!val) {
        ta.classList.add('input-error-active');
        AppState.showEphemeralNotice({
          message: 'Escribe una duda o consulta sobre el hito activo.',
          type: 'info',
          durationMs: 4000
        });
        ta.focus();
        return;
      }
      this._prefilledStageId = null;
      ta.classList.remove('input-error-active');
      ta.value = '';
      this.autoResizeTextarea(ta);
      this.resetGuidedTypingCursor(false);
      if (AppState.refiningStageId) {
        AppState.handleUserChatSubmit(val);
      } else {
        const targetId = AppState.resolveQuestionTargetStage ? AppState.resolveQuestionTargetStage(val) : (AppState.activeStageId || '01');
        AppState.activeStageId = targetId;
        AppState.postStageExplanationTurn(targetId, val);
      }
      this.syncChatInputState();
    });
  },

  // ============================================================================
  // DELEGACIÓN GLOBAL DE CLICS, SELECTS Y FORMULARIOS
  // ============================================================================
  bindGlobalDelegation() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) {
        // Clic directo sobre cualquiera de las dos columnas del Split Card la activa en el mapa lateral
        if (!e.target.closest('select, input, textarea, button, a')) {
          const splitCol = e.target.closest('[data-split-col]');
          if (splitCol) {
            const side = splitCol.getAttribute('data-split-col');
            if (side && AppState.selectSplitSide) {
              AppState.selectSplitSide(side);
            }
          }
        }
        return;
      }

      const action = btn.getAttribute('data-action');
      const stageId = btn.getAttribute('data-stage-id');
      const splitSide = btn.getAttribute('data-split-side');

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

      if (action === 'open-consigna-modal') {
        if (window.openConsignaImageModal) window.openConsignaImageModal();
        return;
      }
      if (action === 'complete-auto-typing') {
        this.completeAutoTypingNow();
        return;
      }
      if (action === 'start-autotype-stage') {
        if (stageId) {
          const st = AppState.stages[stageId];
          this._prefilledStageId = null;
          AppState.unlockStageWithPrompt(stageId, st ? st.defaultPrompt : '');
        }
        return;
      }

      if (action === 'focus-stage') {
        if (stageId && AppState.stages[stageId]) {
          AppState.activeStageId = stageId;
          AppState.emit('stage_focused', { stageId });
        }
        return;
      } else if (action === 'set-companion-tab') {
        const tab = btn.getAttribute('data-tab');
        if (stageId && tab && AppState.setStageCompanionTab) {
          AppState.setStageCompanionTab(stageId, tab);
        }
        return;
      } else if (action === 'select-milestone-strategy') {
        const stratId = btn.getAttribute('data-strategy-id');
        if (stageId && stratId && AppState.selectMilestoneStrategy) {
          AppState.selectMilestoneStrategy(stageId, stratId);
        }
        return;
      } else if (action === 'evaluate-milestone-decision') {
        if (stageId && AppState.evaluateMilestoneDecision) {
          const noteEl = document.querySelector(`[data-reasoning-note="${stageId}"]`);
          AppState.evaluateMilestoneDecision(stageId, noteEl ? noteEl.value : null);
        }
        return;
      } else if (action === 'restructure-milestone') {
        if (stageId && AppState.restructureMilestone) {
          AppState.restructureMilestone(stageId);
        }
        return;
      } else if (action === 'pending-stage-click' || action === 'artifact-node-click') {
        if (stageId && AppState.stages[stageId]) {
          const isAvail = AppState.getNextAvailableStageIds().includes(stageId);
          if (AppState.isStageUnlocked(stageId) || isAvail || AppState.isFreeMode) {
            AppState.attemptOpenStage(stageId);
          } else {
            AppState.activeStageId = stageId;
            AppState.attemptOpenStage(stageId);
            AppState.emit('stage_focused', { stageId });
          }
        }
      } else if (action === 'send-suggested-stage') {
        const st = AppState.stages[stageId];
        this._prefilledStageId = null;
        AppState.unlockStageWithPrompt(stageId, st ? st.defaultPrompt : '');
      } else if (action === 'ask-quick-question') {
        const q = btn.getAttribute('data-question');
        if (q) AppState.postStageExplanationTurn(stageId || null, q);
      } else if (action === 'explain-stage') {
        AppState.postStageExplanationTurn(stageId);
      } else if (action === 'open-stage-prompt') {
        if (window.openStagePromptModal) window.openStagePromptModal(stageId);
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
        if (preset) AppState.applyIntentRefinement(stageId, preset.expectation, preset.idealPrompt, preset.patch || null);
      } else if (action === 'set-assumption-chip') {
        AppState.dismissEphemeralNotice();
        if (splitSide === 'hypothesis') {
          AppState.updateHypothesisAssumption(stageId, btn.getAttribute('data-param-key'), btn.getAttribute('data-param-value'));
        } else {
          if (splitSide === 'base' && AppState.selectSplitSide) AppState.selectSplitSide('base');
          AppState.updateStageAssumption(stageId, btn.getAttribute('data-param-key'), btn.getAttribute('data-param-value'));
        }
      } else if (action === 'toggle-advanced-assumptions') {
        AppState.toggleAdvancedAssumptions(stageId);
      } else if (action === 'remove-custom-assumption') {
        const idx = parseInt(btn.getAttribute('data-custom-idx'), 10);
        if (splitSide === 'hypothesis') {
          AppState.removeHypothesisCustomAssumption(stageId, idx);
        } else {
          AppState.removeCustomAssumption(stageId, idx);
        }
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
        if (splitSide === 'hypothesis') {
          AppState.applyOptimalFixToHypothesis(stageId);
        } else {
          AppState.applyOptimalBottleneckFix(stageId);
        }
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
        let code = '';
        if (splitSide === 'hypothesis' && AppState.localHypothesis && AppState.localHypothesis.stageId === stageId) {
          const hyp = AppState.localHypothesis;
          code = hyp.manualCode !== null
            ? hyp.manualCode
            : CodeTemplates.generateStageCode(stageId, hyp.params, hyp.customAssumptions || [], AppState.getUpstreamContext()).rawCode;
        } else {
          code = AppState.getStageCodeText(stageId, AppState.stages[stageId]);
        }
        if (navigator.clipboard && code) {
          navigator.clipboard.writeText(code).then(() => {
            if (window.showToast) window.showToast(`Código ${AppState.stages[stageId].filename} copiado.`, 'success');
          }).catch(() => {});
        }
      } else if (action === 'fork-from-stage') {
        if (window.BranchManager) BranchManager.openBranchPopover(stageId, btn);
      } else if (action === 'select-split-side') {
        if (splitSide && AppState.selectSplitSide) AppState.selectSplitSide(splitSide);
      } else if (action === 'adopt-stage-hypothesis') {
        AppState.adoptStageHypothesis(stageId);
      } else if (action === 'discard-stage-hypothesis') {
        AppState.discardStageHypothesis(stageId);
      } else if (action === 'undo-adopt-hypothesis') {
        this.hideBranchUndoBanner();
        AppState.undoAdoptHypothesis();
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
        const sId = sel.getAttribute('data-stage-id');
        const side = sel.getAttribute('data-split-side');
        if (side === 'hypothesis') {
          AppState.updateHypothesisAssumption(sId, sel.getAttribute('data-param-key'), sel.value);
        } else {
          if (side === 'base' && AppState.selectSplitSide) AppState.selectSplitSide('base');
          AppState.updateStageAssumption(sId, sel.getAttribute('data-param-key'), sel.value);
        }
      }
    });

    document.addEventListener('input', (e) => {
      const ta = e.target.closest('[data-manual-code]');
      if (ta) {
        AppState.setManualCode(ta.getAttribute('data-manual-code'), ta.value);
        return;
      }
      const noteTa = e.target.closest('[data-reasoning-note]');
      if (noteTa && AppState.setStageReasoningNote) {
        AppState.setStageReasoningNote(noteTa.getAttribute('data-reasoning-note'), noteTa.value);
      }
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
