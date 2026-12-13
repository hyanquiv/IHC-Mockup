/**
 * DATAFORGE — Motor Conversacional Stepwise + Sincronización con Artefacto Visual
 * Hilo cronológico de IA generativa, tarjetas de respuesta de 3 sub-regiones limpias,
 * compositor anclado inferior con refinamiento contextual y tipeo asistido (Alt+T).
 */

const StepwiseWorkbench = {
  demoTypingEnabled: true,
  demoTypingCursor: 0,
  demoTypingTargetStageId: null,
  _flashTimers: {},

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
      if (
        event === 'scenario_changed' ||
        event === 'stage_unlocked' ||
        event === 'stage_verified' ||
        event === 'stage_reset' ||
        event === 'intent_refined' ||
        event === 'chat_turn_added' ||
        event === 'branch_changed' ||
        event === 'branch_created' ||
        event === 'branch_deleted' ||
        event === 'branch_restored' ||
        event === 'mode_changed' ||
        event === 'all_verified' ||
        event === 'theme_changed'
      ) {
        if (event === 'scenario_changed' || event === 'stage_unlocked' || event === 'stage_verified' || event === 'branch_changed' || event === 'branch_created') {
          this.resetGuidedTypingCursor(true);
        }
        if ((event === 'stage_unlocked' || event === 'all_verified') && payload && payload.autoOpenArtifact && window.openArtifactPanel) {
          window.openArtifactPanel();
        }

        const pulseId = (payload && (payload.stageId || payload.forkedFromStageId)) || null;
        this.renderAll(pulseId);

        if (event === 'stage_unlocked' && payload && payload.stageId) {
          this.scrollToElement(`stage-card-${payload.stageId}`);
        } else if (event === 'chat_turn_added') {
          this.scrollChatToBottom();
        } else if (event === 'intent_refined' && payload && payload.stageId) {
          this.scrollToElement(`stage-card-${payload.stageId}`);
          const st = AppState.stages[payload.stageId];
          if (st && st.lastAffectedLines && st.lastAffectedLines.length > 0) {
            this.flashCodeLines(payload.stageId, st.lastAffectedLines);
          }
        } else if ((event === 'stage_verified' || event === 'stage_reset') && payload && payload.stageId) {
          const st = AppState.stages[payload.stageId];
          if (st && st.lastAffectedLines && st.lastAffectedLines.length > 0) {
            this.flashCodeLines(payload.stageId, st.lastAffectedLines);
          }
        } else if (event === 'branch_created' && payload && payload.forkedFromStageId) {
          const st = AppState.stages[payload.forkedFromStageId];
          if (st && st.lastAffectedLines && st.lastAffectedLines.length > 0) {
            this.flashCodeLines(payload.forkedFromStageId, st.lastAffectedLines);
          }
        }
      } else if (event === 'assumption_updated' && payload) {
        this.patchCardAfterAssumptionChange(payload);
        if (window.ArtifactRenderer) ArtifactRenderer.render(payload.stageId);
      } else if (event === 'load_evaluated' && payload) {
        this.patchCardExecutionOutput(payload.stageId);
        this.renderHeaderSync();
        if (window.ArtifactRenderer) ArtifactRenderer.render(payload.stageId);
      } else if (event === 'stage_ui_toggled') {
        if (payload && payload.stageId) this.rerenderSingleCard(payload.stageId);
      } else if (event === 'refine_mode_changed') {
        this.renderComposerContextBar();
        this.syncChatInputState();
        const input = document.getElementById('chat-input');
        if (input && AppState.refiningStageId) {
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
        this.rerenderSingleCard(payload.stageId);
        this.renderStepStrip();
        this.scrollToElement(`stage-card-${payload.stageId}`);
      } else if (event === 'composer_updated') {
        this.resetGuidedTypingCursor(true);
        this.renderComposerContextBar();
        this.syncChatInputState();
        const input = document.getElementById('chat-input');
        if (input) input.focus();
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
        const targetTop = scroller.scrollTop + (eRect.top - sRect.top) - 16;
        scroller.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
      }
    }, 45);
  },

  scrollChatToBottom() {
    setTimeout(() => {
      const scroller = document.getElementById('chat-thread-scroll');
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
    }, 45);
  },

  // ============================================================================
  // RENDERIZADO INTEGRAL (HEADER + STRIP + HILO + COMPOSITOR + ARTEFACTO)
  // ============================================================================
  renderAll(pulseArtifactStageId = null) {
    this.renderHeaderSync();
    this.renderStepStrip();
    this.renderChatThread();
    this.renderComposerContextBar();
    this.syncChatInputState();
    this.syncDemoTypingUI();
    if (window.ArtifactRenderer) ArtifactRenderer.render(pulseArtifactStageId);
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
    if (window.updateBranchSelectorUI) window.updateBranchSelectorUI();
    if (window.updateDesignerRequirementsBar) window.updateDesignerRequirementsBar();
  },

  // ============================================================================
  // BARRA CONTEXTUAL COMPACTA SOBRE EL CHAT (PASOS + RAMAS / DESHACER)
  // ============================================================================
  renderStepStrip() {
    const stepsEl = document.getElementById('chat-step-strip');
    const branchEl = document.getElementById('chat-branch-strip');
    const available = AppState.getNextAvailableStageIds();

    if (stepsEl) {
      const pill = (id, label) => {
        const st = AppState.stages[id];
        const pal = AppState.getStagePalette(id);
        const unlocked = AppState.isStageUnlocked(id);
        const verified = AppState.isStageVerified(id);
        const stale = Boolean(st && st.staleUpstream);
        const avail = !unlocked && available.includes(id);

        let cls = 'step-crumb-locked';
        let icon = '🔒';
        if (stale) { cls = 'badge-warn'; icon = '↻'; }
        else if (verified) { cls = 'badge-success'; icon = '✓'; }
        else if (unlocked) { cls = 'badge-brand'; icon = pal.symbol; }
        else if (avail) { cls = 'btn-secondary'; icon = '+'; }

        return `
          <button
            type="button"
            data-action="strip-open-stage"
            data-stage-id="${id}"
            class="px-2 py-1 rounded-lg text-xs font-mono font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${cls}"
            title="${this.esc(st.shortTitle)}"
          >
            <span aria-hidden="true">${icon}</span>
            <span>${id} ${label}</span>
          </button>
        `;
      };

      stepsEl.innerHTML = `
        <div class="flex items-center gap-1 flex-wrap" role="navigation" aria-label="Etapas del pipeline">
          ${pill('01', 'Ingesta')}
          <span class="theme-text-muted text-xs" aria-hidden="true">→</span>
          ${pill('02', 'Kafka')}
          <span class="theme-text-muted text-xs" aria-hidden="true">→</span>
          ${pill('03', 'HDFS')}
          <span class="theme-text-muted text-xs font-mono" aria-hidden="true">∥</span>
          ${pill('04', 'RT')}
          <span class="theme-text-muted text-xs" aria-hidden="true">→</span>
          ${pill('05', 'Batch')}
        </div>
      `;
    }

    if (branchEl) {
      const activeBranch = AppState.getActiveBranch();
      const canCompare = AppState.branches.length >= 2;
      const canDelete = activeBranch && activeBranch.id !== 'branch-a';
      const hasUndo = Boolean(AppState.lastRemovedBranchSnapshot);

      branchEl.innerHTML = `
        <div class="flex items-center gap-1.5 flex-wrap">
          <button id="btn-strip-fork" type="button" data-action="open-fork-modal" class="btn-secondary px-2 py-1 text-xs" title="Bifurcar una hipótesis alternativa">
            <i data-lucide="git-branch" class="w-3.5 h-3.5 text-emerald-500"></i>
            <span>Bifurcar (${AppState.branches.length}/${AppState.MAX_ACTIVE_BRANCHES})</span>
          </button>
          ${canCompare ? `
            <button id="btn-strip-compare" type="button" data-action="open-compare-modal" class="btn-secondary px-2 py-1 text-xs" title="Comparar código y métricas contra Rama A (Base)">
              <i data-lucide="columns-2" class="w-3.5 h-3.5 text-brand-500"></i>
              <span>Comparar</span>
            </button>
          ` : ''}
          ${canDelete ? `
            <button id="btn-strip-delete-branch" type="button" data-action="delete-active-branch" class="btn-danger px-2 py-1 text-xs" title="Podar o eliminar rama activa">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              <span>Podar</span>
            </button>
          ` : ''}
          ${hasUndo ? `
            <button id="btn-strip-undo-branch" type="button" data-action="undo-remove-branch" class="btn-warning px-2 py-1 text-xs" title="Restaurar última rama eliminada">
              <i data-lucide="undo-2" class="w-3.5 h-3.5"></i>
              <span>Deshacer</span>
            </button>
          ` : ''}
          ${AppState.getUnlockedCount() > 0 ? `
            <button id="btn-strip-reset" type="button" onclick="openConfirmResetPipelineModal()" class="btn-secondary px-2 py-1 text-xs" title="Reiniciar conversación y mapa a 0/5">
              <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
            </button>
          ` : ''}
        </div>
      `;
    }
  },

  // ============================================================================
  // HILO CONVERSACIONAL CRONOLÓGICO (BIENVENIDA + TURNOS DE USUARIO E IA)
  // ============================================================================
  renderChatThread() {
    const threadEl = document.getElementById('chat-thread');
    if (!threadEl) return;

    const parts = [this.buildWelcomeTurnHtml()];
    (AppState.chatTurns || []).forEach(turn => {
      if (turn.type === 'stage') {
        parts.push(this.buildStageTurnHtml(turn));
      } else if (turn.type === 'explain') {
        parts.push(this.buildExplainTurnHtml(turn));
      } else if (turn.type === 'guard') {
        parts.push(this.buildGuardTurnHtml(turn));
      } else if (turn.type === 'complete') {
        parts.push(this.buildCompleteTurnHtml());
      }
    });

    threadEl.innerHTML = parts.join('');
  },

  buildWelcomeTurnHtml() {
    const hasStarted = AppState.getUnlockedCount() > 0;
    const s01 = AppState.stages['01'];

    return `
      <section class="chat-turn ai-welcome-turn space-y-3" aria-labelledby="welcome-heading">
        <div class="flex items-center gap-2.5">
          <img src="icono_sin_texto.jpeg" alt="" class="w-7 h-7 rounded-lg object-cover border border-slate-500/30 shrink-0">
          <span class="text-xs font-extrabold theme-text-primary">Asistente DATAFORGE</span>
          <span class="text-xs font-mono px-2 py-0.5 rounded badge-brand">Pipeline Big Data · 5 etapas</span>
        </div>

        <div class="p-5 rounded-2xl surface-1 border theme-border space-y-3">
          <h2 id="welcome-heading" class="text-base font-extrabold theme-text-primary leading-snug">
            Construyamos tu pipeline distribuido paso a paso
          </h2>
          <p class="text-xs theme-text-secondary leading-relaxed">
            Envía tu primera intención abajo para generar cada etapa con <strong>asunciones editables</strong>, <strong>código real reactivo</strong> y el <strong>mapa visual del pipeline</strong> actualizado en vivo.
          </p>

          <ul class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs pt-1">
            <li class="p-2.5 rounded-xl surface-2 space-y-0.5">
              <strong class="theme-text-primary block">1. Ingesta y Streaming</strong>
              <span class="theme-text-secondary">Productores en Python (01) hacia Apache Kafka (02).</span>
            </li>
            <li class="p-2.5 rounded-xl surface-2 space-y-0.5">
              <strong class="theme-text-primary block">2. Dos rutas en paralelo</strong>
              <span class="theme-text-secondary">Elige libremente HDFS (03) o Tiempo Real (04).</span>
            </li>
            <li class="p-2.5 rounded-xl surface-2 space-y-0.5">
              <strong class="theme-text-primary block">3. Análisis Batch y pruebas</strong>
              <span class="theme-text-secondary">Cierra con Spark Batch (05), prueba 15k ev/s y exporta.</span>
            </li>
          </ul>

          ${!hasStarted && s01 ? `
            <div class="pt-2 flex items-center gap-2 flex-wrap">
              <button
                id="btn-welcome-start-01"
                type="button"
                data-action="send-suggested-stage"
                data-stage-id="01"
                class="btn-brand px-4 py-2 text-xs shadow-sm"
              >
                <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
                <span>Comenzar Etapa 01: Productores Múltiples</span>
              </button>
              <button
                type="button"
                data-action="ask-quick-question"
                data-question="¿Cómo se dividen las rutas de Tiempo Real y Batch en el pipeline?"
                class="btn-secondary px-3 py-2 text-xs"
              >
                <i data-lucide="help-circle" class="w-3.5 h-3.5 text-brand-500"></i>
                <span>¿Cómo funciona la arquitectura?</span>
              </button>
            </div>
          ` : ''}
        </div>
      </section>
    `;
  },

  buildUserBubbleHtml(text, label = 'Tú') {
    return `
      <div class="flex justify-end">
        <div class="max-w-[85%] rounded-2xl rounded-tr-sm px-4 py-3 user-bubble space-y-1">
          <span class="text-xs font-bold block opacity-90">${this.esc(label)}</span>
          <p class="text-xs leading-relaxed">${this.esc(text)}</p>
        </div>
      </div>
    `;
  },

  buildExplainTurnHtml(turn) {
    return `
      <section class="chat-turn space-y-3" data-turn-id="${this.esc(turn.id)}">
        ${this.buildUserBubbleHtml(turn.userText)}
        <article class="p-5 rounded-2xl surface-1 border theme-border space-y-3">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <span class="w-6 h-6 rounded-lg badge-brand flex items-center justify-center shrink-0">
                <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
              </span>
              <h3 class="text-xs font-extrabold theme-text-primary">Explicación conceptual · ${this.esc(turn.stageTitle || 'Pipeline')}</h3>
            </div>
            <span class="text-xs font-mono px-2 py-0.5 rounded surface-2 theme-text-secondary">Sin cambios en el código</span>
          </div>

          <p class="text-xs theme-text-primary leading-relaxed">${this.esc(turn.aiText)}</p>
          ${turn.analogy ? `<p class="text-xs theme-text-secondary italic pl-3 border-l-2 theme-border leading-relaxed">${this.esc(turn.analogy)}</p>` : ''}
          ${turn.connRule ? `<p class="text-xs theme-text-secondary leading-relaxed"><strong class="theme-text-primary">Flujo:</strong> ${this.esc(turn.connRule)}</p>` : ''}

          ${Array.isArray(turn.glossary) && turn.glossary.length > 0 ? `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              ${turn.glossary.map(g => `
                <div class="p-2.5 rounded-xl surface-2 text-xs space-y-0.5">
                  <strong class="theme-text-primary block">${this.esc(g.term)}</strong>
                  <span class="theme-text-secondary leading-snug block">${this.esc(g.def)}</span>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </article>
      </section>
    `;
  },

  buildGuardTurnHtml(turn) {
    const available = AppState.getNextAvailableStageIds();
    return `
      <section class="chat-turn space-y-3" data-turn-id="${this.esc(turn.id)}" data-guard-turn="true">
        ${this.buildUserBubbleHtml(turn.userText)}
        <article class="p-4 rounded-2xl badge-error space-y-2.5 animate-attention-once" role="alert">
          <div class="flex items-start gap-2.5">
            <i data-lucide="shield-alert" class="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true"></i>
            <div class="space-y-1 text-xs">
              <strong class="font-bold block">Secuencia de dependencias requerida (Etapa ${this.esc(turn.stageId)})</strong>
              <p class="leading-relaxed">${this.esc(turn.aiText)}</p>
            </div>
          </div>
          ${available.length > 0 ? `
            <div class="flex items-center gap-2 flex-wrap pl-7">
              ${available.map(id => `
                <button type="button" data-action="send-suggested-stage" data-stage-id="${id}" class="btn-brand px-3 py-1.5 text-xs">
                  <span>Continuar con Etapa ${id} (${this.esc(AppState.stages[id].railTitle)})</span>
                </button>
              `).join('')}
            </div>
          ` : ''}
        </article>
      </section>
    `;
  },

  buildCompleteTurnHtml() {
    return `
      <section class="chat-turn" data-complete-turn="true">
        <article class="p-5 rounded-2xl surface-1 border border-emerald-500/60 space-y-3">
          <div class="flex items-center gap-2.5">
            <span class="w-8 h-8 rounded-xl badge-success flex items-center justify-center shrink-0">
              <i data-lucide="check-circle-2" class="w-5 h-5"></i>
            </span>
            <div>
              <h3 class="text-sm font-extrabold theme-text-primary">¡Pipeline de 5 etapas completado y verificado!</h3>
              <p class="text-xs theme-text-secondary">El mapa final está destacado en el panel lateral derecho. Puedes probar estrés de 15k ev/s, bifurcar hipótesis o exportar todo.</p>
            </div>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <button type="button" onclick="openArtifactZoomModal()" class="btn-secondary px-3 py-1.5 text-xs">
              <i data-lucide="maximize-2" class="w-3.5 h-3.5"></i>
              <span>Ampliar mapa final</span>
            </button>
            <button type="button" onclick="ArtifactRenderer.downloadImage('png')" class="btn-secondary px-3 py-1.5 text-xs">
              <i data-lucide="image-down" class="w-3.5 h-3.5"></i>
              <span>Descargar PNG</span>
            </button>
            <button type="button" onclick="openDeliverableModal()" class="btn-primary px-3.5 py-1.5 text-xs">
              <i data-lucide="download" class="w-3.5 h-3.5"></i>
              <span>Exportar Código y Guía</span>
            </button>
          </div>
        </article>
      </section>
    `;
  },

  // ============================================================================
  // TARJETA DE RESPUESTA STEPWISE DE LA IA (3 SUB-REGIONES GESTALT)
  // ============================================================================
  buildStageTurnHtml(turn) {
    const stageId = turn.stageId;
    const st = AppState.stages[stageId];
    if (!st || !st.unlocked) return '';

    return `
      <section class="chat-turn space-y-3" data-turn-id="${this.esc(turn.id)}">
        ${this.buildUserBubbleHtml(turn.userText || st.originalIntentPrompt)}
        ${this.buildStageCardHtml(stageId)}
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
    const guide = st.studentGuide || {};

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
          <i data-lucide="alert-triangle" class="w-4 h-4 shrink-0 mt-0.5"></i>
          <div class="text-xs leading-snug">
            <strong class="font-bold">Asunción previa modificada — Re-verificar código</strong>
            <span class="block">Cambio en Etapa ${this.esc(st.staleUpstream.sourceStageId)}: ${this.esc(st.staleUpstream.changedSummary)}.</span>
          </div>
        </div>
        <button type="button" data-action="sync-reverify" data-stage-id="${stageId}" class="btn-brand px-3 py-1.5 text-xs shrink-0">
          <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
          <span>Sincronizar y re-verificar</span>
        </button>
      </div>
    ` : '';

    const comparisonHtml = st.refinedComparison ? `
      <div class="p-3.5 rounded-xl surface-2 border border-emerald-500/50 space-y-2 animate-attention-once" data-comparison-card="${stageId}">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-xs font-bold theme-text-primary inline-flex items-center gap-1.5">
            <i data-lucide="sparkles" class="w-3.5 h-3.5 text-emerald-500"></i>
            <span>Comparativa: Antes vs. Descripción ideal</span>
          </span>
          <span class="text-xs font-mono font-bold px-2 py-0.5 rounded badge-success">Prompt refinado</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div class="p-2.5 rounded-lg surface-1 space-y-1">
            <span class="font-bold theme-text-secondary block">Antes (inicial):</span>
            <p class="theme-text-secondary line-through leading-relaxed">"${this.esc(st.refinedComparison.before)}"</p>
          </div>
          <div class="p-2.5 rounded-lg surface-1 border border-emerald-500/50 space-y-1">
            <span class="font-bold theme-text-primary block">Descripción ideal:</span>
            <p class="theme-text-primary font-medium leading-relaxed">"${this.esc(st.refinedComparison.after)}"</p>
          </div>
        </div>
        <p class="text-xs theme-text-secondary leading-snug"><strong class="theme-text-primary">Por qué mejora:</strong> ${this.esc(st.refinedComparison.tip)}</p>
      </div>
    ` : '';

    return `
      <article
        id="stage-card-${stageId}"
        data-stage-id="${stageId}"
        class="ai-stepwise-card rounded-2xl surface-1 border theme-border shadow-sm overflow-hidden ${AppState.activeStageId === stageId ? 'is-focused-card' : ''}"
        style="border-left: 5px solid ${pal.accent};"
      >
        <!-- SUB-REGIÓN 1: CABECERA Y SÍNTESIS -->
        <header class="px-5 py-4 space-y-3">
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
              <button type="button" data-action="start-refine" data-stage-id="${stageId}" class="btn-warning px-2.5 py-1 text-xs" title="Refinar intención desde el compositor del chat">
                <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
                <span>Refinar prompt</span>
              </button>
              <button type="button" data-action="explain-stage" data-stage-id="${stageId}" class="btn-secondary px-2.5 py-1 text-xs" title="Pedir explicación en el chat sin alterar el código">
                <i data-lucide="help-circle" class="w-3.5 h-3.5 text-brand-500"></i>
                <span>Solo Explicar</span>
              </button>
              <button type="button" data-action="fork-from-stage" data-stage-id="${stageId}" class="btn-secondary px-2 py-1 text-xs" title="Bifurcar hipótesis desde esta etapa" aria-label="Bifurcar desde Etapa ${stageId}">
                <i data-lucide="git-branch" class="w-3.5 h-3.5 text-emerald-500"></i>
              </button>
              <button type="button" data-action="toggle-collapse" data-stage-id="${stageId}" aria-expanded="${st.collapsed ? 'false' : 'true'}" aria-label="${st.collapsed ? `Expandir Etapa ${stageId}` : `Contraer Etapa ${stageId}`}" class="btn-secondary px-2 py-1 text-xs">
                <i data-lucide="${st.collapsed ? 'chevron-down' : 'chevron-up'}" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>

          <p class="text-xs theme-text-primary leading-relaxed">${this.esc(st.subgoal)}</p>

          ${!st.collapsed ? `
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div class="px-3 py-2 rounded-xl surface-2"><span class="theme-text-secondary font-bold block">Entrada</span><span class="theme-text-primary">${this.esc(guide.input || 'Flujo anterior')}</span></div>
              <div class="px-3 py-2 rounded-xl surface-2"><span class="theme-text-secondary font-bold block">Proceso</span><span class="theme-text-primary">${this.esc(guide.process || st.roleLabel)}</span></div>
              <div class="px-3 py-2 rounded-xl surface-2"><span class="theme-text-secondary font-bold block">Salida</span><span class="theme-text-primary">${this.esc(guide.output || 'Siguiente etapa')}</span></div>
            </div>
          ` : ''}

          ${isDes && !st.collapsed && st.rubricBadge ? `
            <div class="flex items-center gap-2 flex-wrap text-xs">
              <span class="px-2.5 py-0.5 rounded-md badge-brand font-mono">${this.esc(st.rubricBadge)}</span>
            </div>
          ` : ''}

          ${comparisonHtml}
        </header>

        ${staleBannerHtml}

        ${st.collapsed ? '' : `
          <!-- SUB-REGIÓN 2: ASUNCIONES EDITABLES + CARGA + RESTABLECER -->
          <section class="px-5 py-4 surface-2 border-t theme-border space-y-3" aria-labelledby="assump-head-${stageId}">
            ${this.buildAssumptionsSectionInnerHtml(st)}
          </section>

          <!-- SUB-REGIÓN 3: CÓDIGO REAL REACTIVO + VERIFICACIÓN -->
          <section class="px-5 py-4 border-t theme-border space-y-3" aria-labelledby="code-head-${stageId}">
            ${this.buildCodeSectionInnerHtml(st)}
          </section>
        `}
      </article>
    `;
  },

  buildAssumptionsSectionInnerHtml(st) {
    const schema = CodeTemplates.ASSUMPTION_SCHEMAS[st.id] || [];
    const totalCount = schema.length + (st.customAssumptions || []).length;

    const rowsHtml = schema.map(item => {
      const currentVal = st.params[item.key];
      const fieldId = `assump-${st.id}-${item.key}`;

      if (item.control === 'select') {
        return `
          <div class="space-y-1.5" data-assumption-row="${st.id}-${item.key}">
            <label for="${fieldId}" class="text-xs font-bold theme-text-primary block">${this.esc(item.label)}</label>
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
        <div class="space-y-1.5" data-assumption-row="${st.id}-${item.key}">
          <span id="${fieldId}-lbl" class="text-xs font-bold theme-text-primary block">${this.esc(item.label)}</span>
          <div class="flex flex-wrap gap-2" role="group" aria-labelledby="${fieldId}-lbl">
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
    }).join('');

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
        <button type="button" data-action="reset-stage" data-stage-id="${st.id}" class="btn-secondary px-2.5 py-1 text-xs">
          <i data-lucide="history" class="w-3.5 h-3.5"></i>
          <span>Restablecer etapa</span>
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${rowsHtml}
      </div>

      ${customHtml}

      <div class="pt-2 border-t theme-border flex items-center justify-between gap-3 flex-wrap">
        <form data-form="add-custom-assumption" data-stage-id="${st.id}" class="flex items-center gap-2 flex-1 min-w-[230px]" novalidate>
          <label for="input-custom-assump-${st.id}" class="sr-only">Agregar parámetro a Etapa ${st.id}</label>
          <input
            id="input-custom-assump-${st.id}"
            type="text"
            placeholder="+ Agregar parámetro (ej. acks='all', max.poll.records=500)..."
            class="flex-1 theme-input rounded-lg px-2.5 py-1.5 text-xs"
          >
          <button type="submit" class="btn-secondary px-2.5 py-1.5 text-xs shrink-0">+ Agregar parámetro</button>
        </form>

        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-xs font-bold theme-text-secondary">Carga:</span>
          <div class="flex items-center gap-1.5" role="group" aria-label="Carga simulada Etapa ${st.id}">
            ${PipelineSimulator.LOAD_PRESETS.map(pr => {
              const active = st.loadRate === pr.rate;
              return `
                <button
                  type="button"
                  data-action="set-load-rate"
                  data-stage-id="${st.id}"
                  data-rate="${pr.rate}"
                  aria-pressed="${active ? 'true' : 'false'}"
                  class="load-preset-btn px-2 py-1 rounded-lg text-xs font-mono font-bold cursor-pointer transition-colors ${active ? 'is-selected' : ''}"
                >${pr.shortLabel}</button>
              `;
            }).join('')}
          </div>
        </div>
      </div>
      <p id="error-custom-assump-${st.id}" class="hidden text-xs badge-error px-2.5 py-1.5 rounded-lg font-medium" role="alert"></p>
    `;
  },

  buildCodeLinesHtml(stageId) {
    const st = AppState.stages[stageId];
    const gen = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, AppState.getUpstreamContext(), []);

    if (st.codeEditMode) {
      const val = st.manualCode !== null ? st.manualCode : gen.rawCode;
      return `
        <textarea
          data-manual-code="${stageId}"
          aria-label="Editor de código ${this.esc(st.filename)}"
          rows="${Math.max(11, gen.lines.length + 1)}"
          class="code-editor-textarea w-full p-3 font-mono text-xs leading-relaxed focus:outline-none"
          spellcheck="false"
        >${this.esc(val)}</textarea>
      `;
    }

    return `
      <div class="code-lines-container py-2 font-mono text-xs" role="region" aria-label="Código reactivo ${this.esc(st.filename)}">
        ${gen.lines.map((lineObj, idx) => {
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

  buildExecutionOutputHtml(st) {
    const res = st.executionResult;
    if (!res) return '';

    let statusPill = `<span class="px-2 py-0.5 rounded-md badge-success font-mono font-bold text-xs inline-flex items-center gap-1"><i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i><span>✓ Saludable</span></span>`;
    if (res.status === 'bottleneck') {
      statusPill = `<span class="px-2 py-0.5 rounded-md badge-error font-mono font-bold text-xs inline-flex items-center gap-1"><i data-lucide="alert-octagon" class="w-3.5 h-3.5"></i><span>✕ Cuello de botella</span></span>`;
    } else if (res.status === 'degraded') {
      statusPill = `<span class="px-2 py-0.5 rounded-md badge-warn font-mono font-bold text-xs inline-flex items-center gap-1"><i data-lucide="alert-triangle" class="w-3.5 h-3.5"></i><span>▲ Degradado</span></span>`;
    }

    const bottleneckHtml = (res.issues && res.issues.length > 0) ? `
      <div class="p-3 rounded-xl ${res.status === 'bottleneck' ? 'badge-error' : 'badge-warn'} space-y-2 animate-attention-once" role="alert">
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
            <button type="button" data-action="apply-optimal-fix" data-stage-id="${st.id}" class="btn-primary px-3 py-1.5 text-xs">
              <i data-lucide="zap" class="w-3.5 h-3.5"></i>
              <span>${this.esc(res.optimalFix.label)}</span>
            </button>
            <button type="button" data-action="reset-stage" data-stage-id="${st.id}" class="btn-secondary px-2.5 py-1.5 text-xs">
              <i data-lucide="history" class="w-3.5 h-3.5"></i>
              <span>Restablecer</span>
            </button>
          </div>
        ` : ''}
      </div>
    ` : '';

    return `
      <div class="space-y-2.5 pt-1" data-exec-panel="${st.id}">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div class="p-2.5 rounded-xl surface-2 space-y-0.5">
            <span class="theme-text-secondary block">Registros</span>
            <strong class="font-mono theme-text-primary block">${PipelineSimulator.formatInt(res.processedPerSec)} ev/s</strong>
          </div>
          <div class="p-2.5 rounded-xl surface-2 space-y-0.5">
            <span class="theme-text-secondary block">Latencia RT</span>
            <strong class="font-mono theme-text-primary block">${res.latencyMs} ms <span class="font-normal theme-text-secondary">/ ${res.slaTargetMs}</span></strong>
          </div>
          <div class="p-2.5 rounded-xl surface-2 space-y-0.5">
            <span class="theme-text-secondary block">HDFS (x${res.hdfsReplication})</span>
            <strong class="font-mono theme-text-primary block">${res.hdfsGbPerHour} GB/h</strong>
          </div>
          <div class="p-2.5 rounded-xl surface-2 space-y-1">
            <span class="theme-text-secondary block">Estado</span>
            <div>${statusPill}</div>
          </div>
        </div>

        ${bottleneckHtml}

        <div class="rounded-xl code-surface border theme-border overflow-hidden">
          <div class="px-3 py-1.5 code-header-surface border-b theme-border flex items-center justify-between gap-2 text-xs">
            <span class="font-mono font-bold code-header-text">${this.esc(res.previewTitle)}</span>
            <span class="font-mono code-muted-text">${this.esc(res.executedAt)}</span>
          </div>
          <pre class="p-3 font-mono text-xs leading-relaxed overflow-x-auto code-output-text">${this.esc(res.previewLines.join('\n'))}</pre>
        </div>
      </div>
    `;
  },

  buildCodeSectionInnerHtml(st) {
    const isVerified = AppState.isStageVerified(st.id);

    return `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2 flex-wrap">
          <h3 id="code-head-${st.id}" class="text-xs font-extrabold theme-text-primary">Código reactivo</h3>
          <span class="text-xs font-mono px-2 py-0.5 rounded surface-2 theme-text-primary">${this.esc(st.filename)}</span>
          <span id="code-sync-status-${st.id}" class="text-xs font-mono px-2 py-0.5 rounded badge-success" aria-live="polite">
            ${st.codeEditMode ? 'Edición manual' : 'Sincronizado'}
          </span>
        </div>

        <div class="flex items-center gap-1.5">
          <button type="button" data-action="toggle-code-edit" data-stage-id="${st.id}" class="btn-secondary px-2.5 py-1 text-xs">
            <i data-lucide="${st.codeEditMode ? 'eye' : 'code-2'}" class="w-3.5 h-3.5"></i>
            <span>${st.codeEditMode ? 'Ver resaltado' : 'Editar'}</span>
          </button>
          <button type="button" data-action="copy-stage-code" data-stage-id="${st.id}" class="btn-secondary px-2.5 py-1 text-xs">
            <i data-lucide="copy" class="w-3.5 h-3.5"></i>
            <span>Copiar</span>
          </button>
          <button
            type="button"
            data-action="verify-stage"
            data-stage-id="${st.id}"
            class="${isVerified ? 'btn-secondary' : 'btn-brand'} px-3.5 py-1.5 text-xs shadow-sm"
          >
            <i data-lucide="${isVerified ? 'refresh-cw' : 'play'}" class="w-3.5 h-3.5"></i>
            <span>${isVerified ? 'Re-verificar' : 'Verificar y Ejecutar'}</span>
          </button>
        </div>
      </div>

      <div id="code-box-${st.id}" class="code-surface rounded-xl border theme-border overflow-x-auto">
        ${this.buildCodeLinesHtml(st.id)}
      </div>

      <div id="exec-output-${st.id}">
        ${this.buildExecutionOutputHtml(st)}
      </div>
    `;
  },

  // ============================================================================
  // ACTUALIZACIÓN REACTIVA IN-PLACE (PRESERVA FOCO + FLASH 450 MS)
  // ============================================================================
  patchCardAfterAssumptionChange({ stageId, affectedLines, impactedDownstream }) {
    const st = AppState.stages[stageId];
    if (!st) return;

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
        if (sel.value !== String(st.params[key])) sel.value = String(st.params[key]);
      });

      const schema = CodeTemplates.ASSUMPTION_SCHEMAS[stageId] || [];
      const countBadge = card.querySelector(`[data-assump-count="${stageId}"]`);
      if (countBadge) countBadge.innerText = `${schema.length + st.customAssumptions.length} activas`;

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
          syncPill.innerText = 'Sincronizado';
          syncPill.className = 'text-xs font-mono px-2 py-0.5 rounded badge-success';
        }
      }, 1700);
    }

    this.patchCardExecutionOutput(stageId);

    if (Array.isArray(impactedDownstream) && impactedDownstream.length > 0) {
      impactedDownstream.forEach(depId => this.rerenderSingleCard(depId));
    }

    this.renderHeaderSync();
    this.renderStepStrip();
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
  // COMPOSITOR ANCLADO EN LA PARTE INFERIOR (CHIPS CONTEXTUALES + REFINAR + ALT+T)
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

    const available = AppState.getNextAvailableStageIds();
    const pendingVal = AppState.getPendingVerificationStageIds();
    if (available.length === 0 && pendingVal.length > 0) {
      return { mode: 'waiting', waitingId: pendingVal[0], targetId: null, prompt: '' };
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

    // Modo refinamiento contextual de una etapa previa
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
            <span>Cancelar</span>
          </button>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    const info = this.getGuidedPromptInfo();

    if (info.mode === 'waiting') {
      const waitSt = AppState.stages[info.waitingId];
      bar.innerHTML = `
        <div class="flex items-center justify-between gap-2 flex-wrap text-xs">
          <span class="theme-text-secondary">
            Verifica primero el código de <strong class="theme-text-primary">Etapa ${this.esc(info.waitingId)} (${this.esc(waitSt.railTitle)})</strong> arriba, o escribe una pregunta conceptual abajo.
          </span>
          <button type="button" data-action="verify-stage" data-stage-id="${info.waitingId}" class="btn-brand px-3 py-1 text-xs shrink-0">
            <i data-lucide="play" class="w-3.5 h-3.5"></i>
            <span>Verificar Etapa ${info.waitingId}</span>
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
          <button type="button" data-action="open-fork-modal" class="btn-secondary px-2.5 py-1 text-xs">
            <i data-lucide="git-branch" class="w-3.5 h-3.5 text-emerald-500"></i>
            <span>Probar otra hipótesis</span>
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

    // Modo next_stage: chips para avanzar (soporta elección libre 03 ∥ 04!)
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
                <span>${optPal.symbol} Crear Etapa ${id}: ${this.esc(optSt.railTitle)}</span>
              </button>
            `;
          }).join('')}
        </div>
      `;
    } else {
      const st = info.stage;
      const pal = AppState.getStagePalette(info.targetId);
      bar.innerHTML = `
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-xs font-bold theme-text-secondary">Siguiente sugerido:</span>
          <button
            id="btn-composer-quick-stage"
            type="button"
            data-action="send-suggested-stage"
            data-stage-id="${info.targetId}"
            class="btn-brand px-3 py-1.5 text-xs"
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
    if (!input) return;

    const isDes = window.isDesignerMode && window.isDesignerMode();
    if (AppState.refiningStageId) {
      input.placeholder = `Escribe el ajuste para refinar la Etapa ${AppState.refiningStageId}...`;
    } else {
      const info = this.getGuidedPromptInfo();
      if (info.mode === 'next_stage' && info.stage) {
        input.placeholder = (isDes && this.demoTypingEnabled)
          ? `Escribe o presiona teclas para redactar Etapa ${info.targetId} (Alt+T alterna demo)...`
          : `Describe la Etapa ${info.targetId} (${info.stage.railTitle}) o haz una pregunta...`;
      } else if (info.mode === 'waiting') {
        input.placeholder = `Haz una pregunta conceptual o verifica primero la Etapa ${info.waitingId} arriba...`;
      } else {
        input.placeholder = 'Haz una pregunta sobre tu pipeline o refina cualquier etapa...';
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
    const err = document.getElementById('error-chat-composer');
    if (!form || !ta) return;

    const clearErr = () => {
      if (err) err.classList.add('hidden');
      ta.classList.remove('input-error-active');
    };

    ta.addEventListener('input', () => {
      clearErr();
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

      // Enter envía; Shift+Enter inserta salto de línea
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
        clearErr();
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
        if (err) {
          err.innerText = 'Escribe un mensaje o elige una sugerencia arriba del campo.';
          err.classList.remove('hidden');
        }
        ta.classList.add('input-error-active');
        ta.focus();
        return;
      }
      clearErr();
      ta.value = '';
      this.autoResizeTextarea(ta);
      this.resetGuidedTypingCursor(false);
      AppState.handleUserChatSubmit(val);
      this.syncChatInputState();
    });
  },

  // ============================================================================
  // DELEGACIÓN GLOBAL DE CLICS, SELECTS Y FORMULARIOS EN TARJETAS Y ARTEFACTO
  // ============================================================================
  bindGlobalDelegation() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;

      const action = btn.getAttribute('data-action');
      const stageId = btn.getAttribute('data-stage-id');

      if (action === 'strip-open-stage' || action === 'artifact-node-click') {
        AppState.attemptOpenStage(stageId);
      } else if (action === 'send-suggested-stage') {
        const st = AppState.stages[stageId];
        AppState.unlockStageWithPrompt(stageId, st ? st.defaultPrompt : '');
      } else if (action === 'ask-quick-question') {
        const q = btn.getAttribute('data-question');
        if (q) AppState.postStageExplanationTurn(AppState.activeStageId || '01', q);
      } else if (action === 'explain-stage') {
        AppState.postStageExplanationTurn(stageId);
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
        AppState.updateStageAssumption(stageId, btn.getAttribute('data-param-key'), btn.getAttribute('data-param-value'));
      } else if (action === 'remove-custom-assumption') {
        AppState.removeCustomAssumption(stageId, parseInt(btn.getAttribute('data-custom-idx'), 10));
      } else if (action === 'set-load-rate') {
        AppState.setStageLoadRate(stageId, parseInt(btn.getAttribute('data-rate'), 10));
      } else if (action === 'verify-stage') {
        AppState.verifyAndExecuteStage(stageId);
      } else if (action === 'apply-optimal-fix') {
        AppState.applyOptimalBottleneckFix(stageId);
      } else if (action === 'sync-reverify') {
        AppState.syncAndReverifyStage(stageId);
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
            if (window.showToast) window.showToast(`Código ${AppState.stages[stageId].filename} copiado.`, 'success');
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

    // Soporte de teclado Enter/Space en nodos SVG interactivos del artefacto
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
      const err = document.getElementById(`error-custom-assump-${stageId}`);
      const val = inp ? inp.value.trim() : '';
      if (!val) {
        if (err) {
          err.innerText = 'Escribe un parámetro antes de agregar.';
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
    });
  }
};

window.StepwiseWorkbench = StepwiseWorkbench;
