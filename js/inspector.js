/**
 * DATAFORGE — Inspector & Left Chat Coordinator (v5 Auditoría Estricta Remediada)
 * WAI-ARIA Tabs (ArrowLeft/Right/Home/End), Limpieza de lastCorrectedMessageId tras 600ms,
 * Contenedor único divide-y para configuraciones, Pulso en código, CTA único y Fuentes >= 12px
 */

const Inspector = {
  panelEl: null,
  _clearCorrectedTimer: null,
  demoTypingEnabled: true,
  demoTypingCursor: 0,
  demoTypingTargetNodeId: null,

  init(panelElement) {
    this.panelEl = panelElement;
    this.bindTabEvents();
    this.bindChatEvents();
    this.bindAssumptionEvents();
    this.bindLeftChatEvents();
    this.bindSimulatorAccordion();

    AppState.subscribe((event, payload) => {
      if (
        event === 'node_selected' ||
        event === 'scenario_changed' ||
        event === 'stepwise_updated' ||
        event === 'node_updated' ||
        event === 'theme_changed'
      ) {
        if (event === 'scenario_changed' || event === 'stepwise_updated') {
          this.resetDemoTypingCursor();
        }
        this.render();
        this.renderLeftRequirementsChat();
        if (event === 'node_updated' && payload && payload.codeUpdated) {
          this.pulseCodeSpec();
        }
      } else if (event === 'parallel_choice_changed') {
        this.resetDemoTypingCursor(true);
      } else if (event === 'left_prompt_ready') {
        this.resetDemoTypingCursor();
        this.syncDemoTypingUI();
        this.pulseLeftPromptArea();
      } else if (event === 'tab_changed') {
        this.updateTabVisibility();
        this.updateRedefineBannerState();
      } else if (event === 'chat_updated') {
        this.renderChatMessages();
        this.updateRedefineBannerState();
      } else if (event === 'left_chat_updated') {
        this.renderLeftRequirementsChat();
      } else if (event === 'redefine_started') {
        this.updateTabVisibility();
        this.updateRedefineBannerState();
        this.highlightRedefineMode();
      } else if (event === 'simulation_updated') {
        this.updateSimulationUI(payload);
      }
    });
  },

  getGuidedTypingInfo() {
    const candidates = AppState.getNextCandidateNodeIds ? AppState.getNextCandidateNodeIds() : [];
    const pendingVal = AppState.getUnvalidatedUnlockedCoreNodes ? AppState.getUnvalidatedUnlockedCoreNodes() : [];

    if (candidates.length === 0) {
      return { ready: false, waitingNodeId: null, targetNodeId: null, prompt: '', candidates: [] };
    }

    if (!AppState.isFreeMode && pendingVal.length > 0) {
      return { ready: false, waitingNodeId: pendingVal[0], targetNodeId: null, prompt: '', candidates };
    }

    const targetNodeId = (candidates.length > 1 && candidates.includes(AppState.preferredParallelNodeId))
      ? AppState.preferredParallelNodeId
      : candidates[0];
    const tmpl = AppState.getNodePromptTemplate ? AppState.getNodePromptTemplate(targetNodeId) : null;
    return {
      ready: !!tmpl,
      waitingNodeId: null,
      targetNodeId,
      prompt: tmpl ? tmpl.userPrompt : '',
      candidates
    };
  },

  resetDemoTypingCursor(clearInput = false) {
    this.demoTypingCursor = 0;
    this.demoTypingTargetNodeId = null;
    if (clearInput) {
      const inputReq = document.getElementById('input-req-chat');
      const submitBtn = document.getElementById('btn-submit-req-chat');
      if (inputReq) inputReq.value = '';
      if (submitBtn) submitBtn.className = 'btn-secondary p-1.5 shrink-0';
    }
  },

  syncDemoTypingUI() {
    const isDes = window.isDesignerMode && window.isDesignerMode();
    const btn = document.getElementById('btn-toggle-demo-typing');
    const label = document.getElementById('label-demo-typing');
    const hint = document.getElementById('hint-demo-typing');
    const inputReq = document.getElementById('input-req-chat');

    if (btn) {
      btn.setAttribute('aria-pressed', this.demoTypingEnabled ? 'true' : 'false');
      btn.classList.toggle('is-on', this.demoTypingEnabled);
    }
    if (label) {
      label.innerText = this.demoTypingEnabled ? 'Tipeo demo: ON' : 'Tipeo demo: OFF';
    }
    if (hint) {
      hint.innerText = this.demoTypingEnabled ? 'Alt+T · Cualquier tecla escribe' : 'Alt+T · Escritura libre';
    }

    if (inputReq) {
      const info = this.getGuidedTypingInfo();
      if (this.demoTypingEnabled && info.ready && info.targetNodeId) {
        inputReq.placeholder = isDes
          ? `Presiona cualquier tecla para forjar el Paso ${info.targetNodeId}...`
          : `Describe la etapa ${info.targetNodeId}...`;
      } else if (info.waitingNodeId) {
        inputReq.placeholder = `Valida primero el Nodo ${info.waitingNodeId} en el inspector...`;
      } else {
        inputReq.placeholder = 'Escribe una nota técnica o requerimiento...';
      }
    }
  },

  toggleDemoTyping() {
    const isDes = window.isDesignerMode && window.isDesignerMode();
    this.demoTypingEnabled = !this.demoTypingEnabled;
    this.resetDemoTypingCursor(false);
    this.syncDemoTypingUI();
    if (window.showToast) {
      if (isDes) {
        window.showToast(
          this.demoTypingEnabled
            ? 'Tipeo demo ON: presiona cualquier tecla en el chat para escribir el prompt del paso.'
            : 'Tipeo demo OFF: escritura 100% libre activada.',
          'info'
        );
      } else {
        window.showToast(
          this.demoTypingEnabled
            ? 'Escritura guiada activada.'
            : 'Escritura libre activada.',
          'info'
        );
      }
    }
  },

  pulseLeftPromptArea() {
    const box = document.getElementById('req-next-suggestion-box');
    const wrapper = document.getElementById('req-chat-input-wrapper');
    [box, wrapper].forEach(el => {
      if (!el) return;
      el.classList.remove('prompt-ready-pulse');
      void el.offsetWidth;
      el.classList.add('prompt-ready-pulse');
      setTimeout(() => el.classList.remove('prompt-ready-pulse'), 460);
    });
  },

  pulseCodeSpec() {
    const codeEl = document.getElementById('ins-code-spec');
    if (!codeEl) return;
    codeEl.classList.remove('code-updated-pulse');
    void codeEl.offsetWidth;
    codeEl.classList.add('code-updated-pulse');
    setTimeout(() => codeEl.classList.remove('code-updated-pulse'), 460);
  },

  showInlineFormError(inputEl, wrapperEl, errorEl, message) {
    const targetBox = wrapperEl || inputEl;
    if (targetBox) {
      targetBox.classList.remove('input-error-active');
      void targetBox.offsetWidth;
      targetBox.classList.add('input-error-active');
    }
    if (errorEl) {
      errorEl.innerHTML = `<i data-lucide="alert-circle" class="w-4 h-4 shrink-0"></i><span>${message}</span>`;
      errorEl.classList.remove('hidden');
      if (window.lucide) lucide.createIcons();
    }
    if (inputEl) {
      inputEl.focus();
      const clearErr = () => {
        if (targetBox) targetBox.classList.remove('input-error-active');
        if (errorEl) errorEl.classList.add('hidden');
        inputEl.removeEventListener('input', clearErr);
      };
      inputEl.addEventListener('input', clearErr);
    }
  },

  bindLeftChatEvents() {
    const formReq = document.getElementById('form-req-chat');
    const inputReq = document.getElementById('input-req-chat');
    const wrapperReq = document.getElementById('req-chat-input-wrapper');
    const errorReq = document.getElementById('error-req-chat');
    const submitBtn = document.getElementById('btn-submit-req-chat');
    const toggleDemoBtn = document.getElementById('btn-toggle-demo-typing');

    const syncSubmitCTA = () => {
      if (!inputReq || !submitBtn) return;
      const hasText = inputReq.value.trim().length > 0;
      submitBtn.className = `${hasText ? 'btn-brand' : 'btn-secondary'} p-1.5 shrink-0`;
    };

    const clearInlineError = () => {
      if (wrapperReq) wrapperReq.classList.remove('input-error-active');
      if (errorReq) errorReq.classList.add('hidden');
    };

    if (toggleDemoBtn) {
      toggleDemoBtn.addEventListener('click', () => {
        this.toggleDemoTyping();
        if (inputReq) inputReq.focus();
      });
    }

    if (inputReq) {
      // Sincroniza cursor al borrar con Backspace/Delete o pegar texto
      inputReq.addEventListener('input', () => {
        const info = this.getGuidedTypingInfo();
        if (info.ready && info.prompt && info.prompt.startsWith(inputReq.value)) {
          this.demoTypingTargetNodeId = info.targetNodeId;
          this.demoTypingCursor = inputReq.value.length;
        } else {
          this.demoTypingCursor = inputReq.value.length;
        }
        syncSubmitCTA();
      });

      // Tipeo simulado ("cualquier tecla") para demo fluida en vivo desde Paso 01 hasta 05
      inputReq.addEventListener('keydown', (e) => {
        if (!this.demoTypingEnabled) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;

        const info = this.getGuidedTypingInfo();

        if (e.key === 'Enter') {
          if (info.waitingNodeId) {
            e.preventDefault();
            this.showInlineFormError(
              inputReq,
              wrapperReq,
              errorReq,
              `Valida primero el Nodo ${info.waitingNodeId} en el panel derecho antes de avanzar.`
            );
            return;
          }
          if (info.ready && info.prompt) {
            e.preventDefault();
            clearInlineError();
            const currentVal = inputReq.value;
            const isPrefixIncomplete = info.prompt.startsWith(currentVal) && currentVal.length < info.prompt.length;
            if (currentVal.trim().length === 0 || isPrefixIncomplete) {
              // Primer Enter si está incompleto: completa el texto del prompt sugerido
              inputReq.value = info.prompt;
              this.demoTypingTargetNodeId = info.targetNodeId;
              this.demoTypingCursor = info.prompt.length;
              inputReq.scrollLeft = inputReq.scrollWidth;
              syncSubmitCTA();
              if (wrapperReq) {
                wrapperReq.classList.remove('prompt-ready-pulse');
                void wrapperReq.offsetWidth;
                wrapperReq.classList.add('prompt-ready-pulse');
                setTimeout(() => wrapperReq.classList.remove('prompt-ready-pulse'), 440);
              }
            } else {
              // Prompt completo o texto listo: enviar y forjar el nodo correspondiente
              AppState.sendLeftChatRequirement(currentVal.trim(), false, info.targetNodeId);
              inputReq.value = '';
              this.resetDemoTypingCursor();
              syncSubmitCTA();
            }
          }
          return;
        }

        // Backspace y navegación funcionan de forma natural
        if (e.key === 'Backspace' || e.key === 'Delete' || e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End' || e.key === 'Tab' || e.key === 'Escape') {
          return;
        }

        // Cualquier tecla imprimible inyecta fragmentos de 3 a 5 caracteres del prompt del paso actual
        if (e.key.length === 1) {
          if (info.waitingNodeId) {
            e.preventDefault();
            this.showInlineFormError(
              inputReq,
              wrapperReq,
              errorReq,
              `Primero valida el Nodo ${info.waitingNodeId} en el panel derecho para desbloquear el siguiente prompt.`
            );
            return;
          }
          if (!info.ready || !info.prompt) return;

          e.preventDefault();
          clearInlineError();

          if (this.demoTypingTargetNodeId !== info.targetNodeId || !info.prompt.startsWith(inputReq.value)) {
            this.demoTypingTargetNodeId = info.targetNodeId;
            this.demoTypingCursor = info.prompt.startsWith(inputReq.value) ? inputReq.value.length : 0;
          }

          if (this.demoTypingCursor < info.prompt.length) {
            const chunkSize = 3 + ((this.demoTypingCursor + e.key.charCodeAt(0)) % 3); // 3 a 5 caracteres
            const nextCursor = Math.min(info.prompt.length, this.demoTypingCursor + chunkSize);
            inputReq.value = info.prompt.slice(0, nextCursor);
            this.demoTypingCursor = nextCursor;
            inputReq.setSelectionRange(nextCursor, nextCursor);
            inputReq.scrollLeft = inputReq.scrollWidth;
            syncSubmitCTA();
          }
        }
      });
    }

    if (formReq && inputReq) {
      formReq.addEventListener('submit', (e) => {
        e.preventDefault();
        const val = inputReq.value.trim();
        if (!val) {
          this.showInlineFormError(
            inputReq,
            wrapperReq,
            errorReq,
            'Escribe tu requerimiento o usa el botón de envío sugerido.'
          );
          return;
        }
        const info = this.getGuidedTypingInfo();
        const forcedTarget = (this.demoTypingEnabled && info.ready && info.targetNodeId && val === info.prompt)
          ? info.targetNodeId
          : null;
        AppState.sendLeftChatRequirement(val, false, forcedTarget);
        inputReq.value = '';
        this.resetDemoTypingCursor();
        syncSubmitCTA();
      });
    }

    this.syncDemoTypingUI();
  },

  bindSimulatorAccordion() {
    const detailsEl = document.getElementById('ins-simulator-details');
    if (detailsEl) {
      detailsEl.addEventListener('toggle', () => {
        if (detailsEl.open) {
          setTimeout(() => {
            const canvas = document.getElementById('pipeline-canvas');
            if (canvas && AppState.simulator && AppState.simulator.benchmark) {
              PipelineSimulator.init(canvas);
              PipelineSimulator.renderPipeline(AppState.simulator.benchmark, AppState.simulator.loadRate);
            }
          }, 25);
        }
      });
    }
  },

  highlightRedefineMode() {
    const banner = document.getElementById('ins-redefine-banner');
    const inputWrapper = document.getElementById('node-chat-input-wrapper');
    const input = document.getElementById('input-node-chat');
    [banner, inputWrapper].forEach(el => {
      if (!el) return;
      el.classList.remove('redefine-active-ring');
      void el.offsetWidth;
      el.classList.add('redefine-active-ring');
      setTimeout(() => el.classList.remove('redefine-active-ring'), 460);
    });
    if (input) input.focus();
  },

  updateRedefineBannerState() {
    const badge = document.getElementById('ins-redefine-mode-badge');
    if (!badge) return;
    const isDes = window.isDesignerMode && window.isDesignerMode();
    const isRedefining = AppState.redefiningNodeId === AppState.selectedNodeId;
    if (isDes) {
      badge.innerText = isRedefining ? '✎ Modo ajuste activo' : 'Corrige tu prompt izq.';
    } else {
      badge.innerText = isRedefining ? '✎ Ajuste activo' : 'Ajuste directo';
    }
  },

  // WAI-ARIA Tabs Pattern: ArrowLeft / ArrowRight / Home / End + roving tabindex
  bindTabEvents() {
    const tabOrder = [
      { key: 'info', el: document.getElementById('btn-tab-info') },
      { key: 'config', el: document.getElementById('btn-tab-config') },
      { key: 'chat', el: document.getElementById('btn-tab-chat') }
    ];

    tabOrder.forEach((tab, idx) => {
      if (!tab.el) return;
      tab.el.addEventListener('click', () => AppState.setInspectorTab(tab.key));
      tab.el.addEventListener('keydown', (e) => {
        let nextIdx = null;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabOrder.length;
        else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabOrder.length) % tabOrder.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = tabOrder.length - 1;

        if (nextIdx !== null) {
          e.preventDefault();
          const target = tabOrder[nextIdx];
          AppState.setInspectorTab(target.key);
          if (target.el) target.el.focus();
        }
      });
    });
  },

  bindChatEvents() {
    const form = document.getElementById('form-node-chat');
    const input = document.getElementById('input-node-chat');
    const wrapper = document.getElementById('node-chat-input-wrapper');
    const errorEl = document.getElementById('error-node-chat');

    if (form && input) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) {
          this.showInlineFormError(
            input,
            wrapper,
            errorEl,
            'Escribe un ajuste técnico o una pregunta sobre este componente.'
          );
          return;
        }
        AppState.sendNodeChat(AppState.selectedNodeId, text, false);
        input.value = '';
      });
    }

    const btnFeedbackError = document.getElementById('btn-feedback-error');
    if (btnFeedbackError && input) {
      btnFeedbackError.addEventListener('click', () => {
        const node = AppState.currentNodes.find(n => n.id === AppState.selectedNodeId);
        const firstPreset = node && Array.isArray(node.redefinePresets) && node.redefinePresets[0];
        const typedVal = input.value.trim();
        const defaultExp = firstPreset
          ? firstPreset.expectation
          : `Optimizar ${node ? node.label : 'este componente'} con parámetros distribuidos recomendados`;
        const idealPrompt = (!typedVal && firstPreset) ? firstPreset.idealPrompt : null;
        AppState.redefineNodeFromChat(AppState.selectedNodeId, typedVal || defaultExp, idealPrompt);
        input.value = '';
      });
    }

    // Usa la pregunta escrita en #input-node-chat si el usuario tecleó una, eliminando la agrupación Gestalt engañosa
    const btnExplainNode = document.getElementById('btn-explain-node');
    if (btnExplainNode) {
      btnExplainNode.addEventListener('click', () => {
        const typedQuestion = input ? input.value.trim() : '';
        const question = typedQuestion || '¿Cómo funciona este componente dentro de la arquitectura Lambda?';
        AppState.sendNodeChat(AppState.selectedNodeId, question, true);
        if (input && typedQuestion) input.value = '';
      });
    }
  },

  bindAssumptionEvents() {
    const formAddAssumption = document.getElementById('form-add-assumption');
    const inputAssumption = document.getElementById('input-new-assumption');
    const errorAssumption = document.getElementById('error-add-assumption');

    if (formAddAssumption && inputAssumption) {
      formAddAssumption.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = inputAssumption.value.trim();
        if (!text) {
          this.showInlineFormError(
            inputAssumption,
            inputAssumption,
            errorAssumption,
            'Escribe una configuración técnica antes de pulsar Añadir.'
          );
          return;
        }
        AppState.addNodeAssumption(AppState.selectedNodeId, text);
        inputAssumption.value = '';
      });
    }
  },

  updateTabVisibility() {
    const tab = AppState.activeInspectorTab || 'info';
    const tabInfoEl = document.getElementById('ins-tab-info');
    const tabConfigEl = document.getElementById('ins-tab-config');
    const tabChatEl = document.getElementById('ins-tab-chat');

    const btnTabInfo = document.getElementById('btn-tab-info');
    const btnTabConfig = document.getElementById('btn-tab-config');
    const btnTabChat = document.getElementById('btn-tab-chat');

    if (tabInfoEl) tabInfoEl.classList.toggle('hidden', tab !== 'info');
    if (tabConfigEl) tabConfigEl.classList.toggle('hidden', tab !== 'config');
    if (tabChatEl) tabChatEl.classList.toggle('hidden', tab !== 'chat');

    [
      [btnTabInfo, tab === 'info'],
      [btnTabConfig, tab === 'config'],
      [btnTabChat, tab === 'chat']
    ].forEach(([btn, active]) => {
      if (!btn) return;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.setAttribute('tabindex', active ? '0' : '-1');
    });

    if (tab === 'config') {
      const detailsEl = document.getElementById('ins-simulator-details');
      if (detailsEl && detailsEl.open) {
        setTimeout(() => {
          const canvas = document.getElementById('pipeline-canvas');
          if (canvas && AppState.simulator && AppState.simulator.benchmark) {
            PipelineSimulator.init(canvas);
            PipelineSimulator.renderPipeline(AppState.simulator.benchmark, AppState.simulator.loadRate);
          }
        }, 25);
      }
    }
  },

  render() {
    const emptyStateEl = document.getElementById('ins-empty-state');
    const activeContentEl = document.getElementById('ins-active-content');

    const node = AppState.selectedNodeId
      ? AppState.currentNodes.find(n => n.id === AppState.selectedNodeId && AppState.isNodeUnlocked(n))
      : AppState.currentNodes.find(n => AppState.isNodeUnlocked(n));

    this.renderConsignaBar();

    if (!node) {
      if (this.panelEl) this.panelEl.classList.add('ins-empty-mode');
      if (emptyStateEl) emptyStateEl.classList.remove('hidden');
      if (activeContentEl) activeContentEl.classList.add('hidden');
      if (window.lucide) lucide.createIcons();
      return;
    }

    if (AppState.selectedNodeId !== node.id) {
      AppState.selectedNodeId = node.id;
    }

    if (this.panelEl) this.panelEl.classList.remove('ins-empty-mode');
    if (emptyStateEl) emptyStateEl.classList.add('hidden');
    if (activeContentEl) activeContentEl.classList.remove('hidden');

    const isValidated = AppState.isNodeValidated(node.id);
    const nodeColor = AppState.getNodeColor(node);
    const totalStages = AppState.getTotalStages();

    this.applyNodeColorFeedback(node, nodeColor);

    const nodeIdEl = document.getElementById('ins-node-id');
    const nodeLabelEl = document.getElementById('ins-node-label');
    if (nodeIdEl) nodeIdEl.innerText = node.id;
    if (nodeLabelEl) nodeLabelEl.innerText = node.label;

    const isDes = window.isDesignerMode && window.isDesignerMode();
    const rubricTextEl = document.getElementById('ins-rubric-text');
    if (rubricTextEl) {
      rubricTextEl.innerText = node.rubricBadge || 'Rúbrica: Procesamiento y almacenamiento distribuido';
    }

    // Tab 1 — Bloque 1: Acciones del Paso
    const stepwiseSection = document.getElementById('ins-stepwise-actions');
    if (stepwiseSection) {
      if (!isValidated) {
        stepwiseSection.innerHTML = `
          <div class="p-3 rounded-xl ins-surface space-y-2">
            ${isDes ? `
              <div class="text-xs font-mono ins-text-secondary flex items-center justify-between gap-2">
                <span>Evaluación del Nodo ${node.id}:</span>
                <span class="font-bold ins-accent-text">¿Diseño aprobado?</span>
              </div>
            ` : ''}
            <div class="grid grid-cols-2 gap-2">
              <button 
                type="button" 
                onclick="AppState.validateNode('${node.id}')" 
                class="btn-primary py-2 px-3 text-xs"
                title="Aprobar esta etapa para continuar"
              >
                <i data-lucide="check-circle" class="w-4 h-4 shrink-0"></i>
                <span>${isDes ? 'Validar Paso &gt;&gt;' : 'Validar etapa'}</span>
              </button>
              <button 
                type="button" 
                onclick="AppState.startRedefineNode('${node.id}')" 
                class="btn-warning py-2 px-3 text-xs"
                title="Ajustar esta etapa desde el chat"
              >
                <i data-lucide="edit-3" class="w-4 h-4 shrink-0"></i>
                <span>${isDes ? 'Redefinir en Chat' : 'Ajustar'}</span>
              </button>
            </div>
          </div>
        `;
      } else {
        const candidates = AppState.getNextCandidateNodeIds ? AppState.getNextCandidateNodeIds() : [];
        const nextLabel = candidates.length > 1
          ? '03 (HDFS) o 04 (Tiempo Real)'
          : `Nodo ${candidates[0] || ''}`;
        const waitingHintHtml = (AppState.awaitingNextPrompt && candidates.length > 0)
          ? `
            <div class="p-2 rounded-lg badge-brand text-xs flex items-start gap-2 leading-snug">
              <i data-lucide="arrow-left-circle" class="w-4 h-4 shrink-0 mt-0.5"></i>
              <span>Continúa en el chat izquierdo con <strong>${nextLabel}</strong>.</span>
            </div>
          `
          : (AppState.getValidatedCount() >= totalStages
            ? `
              <div class="p-2 rounded-lg badge-success text-xs flex items-center gap-2 leading-snug font-semibold">
                <i data-lucide="sparkles" class="w-4 h-4 shrink-0"></i>
                <span>¡Pipeline completo! Ya puedes abrir <strong>Exportar</strong>.</span>
              </div>
            `
            : '');

        stepwiseSection.innerHTML = `
          <div class="p-3 rounded-xl ins-surface space-y-2">
            <div class="grid grid-cols-2 gap-2">
              <div class="py-1.5 px-2.5 rounded-lg badge-success font-bold text-xs flex items-center justify-center gap-1.5">
                <i data-lucide="check-circle-2" class="w-4 h-4 shrink-0"></i>
                <span>Validado</span>
              </div>
              <button 
                type="button" 
                onclick="AppState.startRedefineNode('${node.id}')" 
                class="btn-warning py-1.5 px-2.5 text-xs"
                title="Ajustar este componente"
              >
                <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
                <span>${isDes ? 'Redefinir en Chat' : 'Ajustar'}</span>
              </button>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <button 
                type="button" 
                onclick="BranchManager.openBranchModal()" 
                class="btn-secondary py-1.5 px-2.5 text-xs"
                title="Crear una rama alternativa desde este nodo"
              >
                <i data-lucide="git-branch" class="w-3.5 h-3.5 text-emerald-500"></i>
                <span>Bifurcar</span>
              </button>
              ${node.id !== '01' ? `
                <button 
                  type="button" 
                  onclick="BranchManager.pruneSelectedNodePath()" 
                  class="btn-secondary py-1.5 px-2.5 text-xs"
                  title="Podar este camino hasta la bifurcación anterior"
                >
                  <i data-lucide="scissors" class="w-3.5 h-3.5 text-amber-500"></i>
                  <span>Podar</span>
                </button>
              ` : `<div></div>`}
            </div>
            ${waitingHintHtml}
          </div>
        `;
      }
    }

    // Tab 2 — Bloque 1: Un único contenedor .ins-surface con divisores (sin cajas anidadas)
    const assumptionsListEl = document.getElementById('ins-assumptions-list');
    const assumptionsCountEl = document.getElementById('ins-assumptions-count');
    const assumptions = Array.isArray(node.assumptions) ? node.assumptions : [];
    if (assumptionsCountEl) {
      assumptionsCountEl.innerText = `${assumptions.length} ítems`;
    }
    if (assumptionsListEl) {
      assumptionsListEl.innerHTML = '';
      if (assumptions.length === 0) {
        assumptionsListEl.innerHTML = `<div class="p-3 text-xs ins-text-secondary">Aún no hay configuraciones registradas.</div>`;
      } else {
        assumptions.forEach((assump, idx) => {
          const item = document.createElement('div');
          item.className = 'flex items-start justify-between gap-2 px-3 py-2 text-xs';
          item.innerHTML = `
            <div class="flex items-start gap-2 min-w-0">
              <span class="font-bold shrink-0 ins-accent-text" aria-hidden="true">${nodeColor.symbol}</span>
              <span class="ins-text-primary leading-snug whitespace-normal break-words">${assump}</span>
            </div>
            <button 
              type="button" 
              onclick="AppState.removeNodeAssumption('${node.id}', ${idx})" 
              aria-label="Eliminar configuración: ${assump}"
              title="Quitar esta configuración"
              class="p-1 rounded hover:opacity-80 ins-text-secondary shrink-0 cursor-pointer"
            >
              <i data-lucide="x" class="w-3.5 h-3.5"></i>
            </button>
          `;
          assumptionsListEl.appendChild(item);
        });
      }
    }

    // Tab 2 — Bloque 2: Código de referencia
    const codeSpecEl = document.getElementById('ins-code-spec');
    if (codeSpecEl) {
      codeSpecEl.innerText = node.codeSpec || `# Config: ${node.label}`;
    }

    this.updateSimulationUI(AppState.simulator);
    this.renderStudentInfoTab(node, nodeColor);
    this.renderChatMessages();
    this.renderRedefineChips(node);
    this.updateRedefineBannerState();

    this.updateTabVisibility();
    if (window.lucide) lucide.createIcons();
  },

  applyNodeColorFeedback(node, nc) {
    if (this.panelEl) {
      this.panelEl.style.setProperty('--ins-panel-bg', nc.panelBg);
      this.panelEl.style.setProperty('--ins-header-bg', nc.headerBg);
      this.panelEl.style.setProperty('--ins-surface-bg', nc.surfaceBg);
      this.panelEl.style.setProperty('--ins-surface-alt', nc.surfaceAlt);
      this.panelEl.style.setProperty('--ins-border-color', nc.border);
      this.panelEl.style.setProperty('--ins-divider-color', nc.divider || 'rgba(148,163,184,0.25)');
      this.panelEl.style.setProperty('--ins-text-primary', nc.textPrimary);
      this.panelEl.style.setProperty('--ins-text-secondary', nc.textSecondary);
      this.panelEl.style.setProperty('--ins-accent-text', nc.accentText);
      this.panelEl.style.setProperty('--ins-accent-hex', nc.hex);
      this.panelEl.style.setProperty('--ins-badge-bg', nc.badgeBg);
      this.panelEl.style.setProperty('--ins-badge-text', nc.badgeText);
    }

    const dotEl = document.getElementById('ins-color-dot');
    if (dotEl) {
      dotEl.style.backgroundColor = nc.hex;
      dotEl.style.color = nc.dotText;
      dotEl.innerText = nc.symbol;
    }

    const badgeEl = document.getElementById('ins-color-badge');
    if (badgeEl) {
      badgeEl.innerText = `${nc.symbol} ${node.id} • ${nc.shortColor}`;
      badgeEl.style.backgroundColor = nc.badgeBg;
      badgeEl.style.color = nc.badgeText;
      badgeEl.style.borderColor = nc.border;
    }
  },

  renderConsignaBar() {
    const pillsEl = document.getElementById('consigna-requirements-pills');
    const reqsCounterEl = document.getElementById('designer-reqs-counter');
    if ((!pillsEl && !reqsCounterEl) || !AppState.getMandatoryRequirementsStatus) return;

    const statuses = AppState.getMandatoryRequirementsStatus();
    if (reqsCounterEl) {
      const doneCount = statuses.filter(r => r.done).length;
      reqsCounterEl.innerText = `Requisitos: ${doneCount}/${statuses.length}`;
      reqsCounterEl.className = `text-xs font-mono font-bold px-2 py-0.5 rounded shrink-0 ${
        doneCount >= statuses.length ? 'badge-success' : 'badge-brand'
      }`;
    }

    if (!pillsEl) return;
    pillsEl.innerHTML = '';
    statuses.forEach(req => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const icon = req.done ? '✓' : (req.partial ? '◐' : '○');
      const styleClass = req.done
        ? 'badge-success font-bold'
        : (req.partial ? 'badge-warn font-semibold' : 'left-surface theme-text-secondary font-medium');
      btn.className = `px-2.5 py-0.5 rounded-full text-xs flex items-center gap-1 transition-all cursor-pointer hover:opacity-90 ${styleClass}`;
      btn.title = `${req.fullText} (HTA ${req.hta} • Nodos: ${req.requiredNodes.join(', ')})`;
      btn.innerHTML = `<span class="font-mono" aria-hidden="true">${icon}</span><span>${req.shortLabel}</span>`;
      btn.addEventListener('click', () => {
        const targetNodeId = req.requiredNodes.find(id => !AppState.isNodeValidated(id)) || req.requiredNodes[0];
        const targetNode = AppState.currentNodes.find(n => n.id === targetNodeId);
        if (targetNode && AppState.isNodeUnlocked(targetNode)) {
          AppState.selectNode(targetNodeId);
          if (window.expandRightPanel) window.expandRightPanel();
          if (window.GraphEngine) GraphEngine.focusNode(targetNodeId);
        } else if (window.showToast) {
          window.showToast(`${req.shortLabel}: se cubre al definir y validar los nodos ${req.requiredNodes.join(', ')}.`, 'info');
        }
      });
      pillsEl.appendChild(btn);
    });
  },

  renderStudentInfoTab(node, nodeColor) {
    const whatEl = document.getElementById('ins-info-what');
    const analogyEl = document.getElementById('ins-info-analogy');
    const htaChecksEl = document.getElementById('ins-hta-verifications');
    const ioFlowEl = document.getElementById('ins-info-io-flow');
    const connRuleEl = document.getElementById('ins-info-connection-rule');
    const glossaryEl = document.getElementById('ins-info-glossary');

    const g = node.studentGuide || {
      what: node.summary,
      analogy: 'Estación especializada dentro de la plataforma distribuida.',
      input: 'Datos de la etapa anterior',
      process: node.subgoal || node.summary,
      output: 'Datos listos para la siguiente etapa',
      connRule: 'Arrastra desde el conector derecho (●) hacia un destino válido.',
      glossary: []
    };

    if (whatEl) whatEl.innerText = g.what;
    if (analogyEl) analogyEl.innerText = `Analogía: ${g.analogy}`;
    if (connRuleEl) connRuleEl.innerText = AppState.cleanTextForUser(g.connRule);

    if (htaChecksEl) {
      const checks = Array.isArray(node.htaVerifications) ? node.htaVerifications : [];
      if (checks.length > 0) {
        htaChecksEl.classList.remove('hidden');
        htaChecksEl.innerHTML = checks.map(ch => `
          <li class="flex items-start gap-1.5 ins-text-primary leading-snug">
            <span class="ins-accent-text font-bold font-mono shrink-0" aria-hidden="true">✓</span>
            <span>${AppState.cleanTextForUser(ch)}</span>
          </li>
        `).join('');
      } else {
        htaChecksEl.classList.add('hidden');
        htaChecksEl.innerHTML = '';
      }
    }

    if (ioFlowEl) {
      ioFlowEl.innerHTML = `
        <div class="p-2.5 rounded-lg ins-surface space-y-1">
          <span class="text-xs font-mono font-bold ins-accent-text block">1. Entrada</span>
          <p class="text-xs ins-text-primary leading-snug">${g.input}</p>
        </div>
        <div class="p-2.5 rounded-lg ins-surface-soft space-y-1">
          <span class="text-xs font-mono font-bold ins-accent-text block">2. Proceso</span>
          <p class="text-xs ins-text-primary font-semibold leading-snug">${g.process}</p>
        </div>
        <div class="p-2.5 rounded-lg ins-surface space-y-1">
          <span class="text-xs font-mono font-bold ins-accent-text block">3. Salida</span>
          <p class="text-xs ins-text-primary leading-snug">${g.output}</p>
        </div>
      `;
    }

    if (glossaryEl) {
      glossaryEl.innerHTML = (g.glossary || []).map(item => `
        <div class="pl-3 border-l-2 py-0.5 text-xs leading-relaxed" style="border-color: ${nodeColor.border};">
          <strong class="ins-accent-text font-mono">${item.term}:</strong>
          <span class="ins-text-primary ml-1">${item.def}</span>
        </div>
      `).join('');
    }
  },

  renderChatMessages() {
    const chatContainer = document.getElementById('ins-chat-messages');
    if (!chatContainer) return;

    chatContainer.innerHTML = '';
    const messages = AppState.nodeChatHistories[AppState.selectedNodeId] || [];
    const nodeColor = AppState.getNodeColor(AppState.selectedNodeId);

    messages.forEach(msg => {
      const bubble = document.createElement('div');
      const isUser = msg.sender === 'user';
      bubble.className = `p-2.5 rounded-xl text-xs leading-relaxed max-w-[94%] ${
        isUser
          ? 'badge-brand self-end ml-auto'
          : 'ins-surface self-start mr-auto'
      }`;
      if (!isUser) {
        bubble.style.borderLeft = `4px solid ${nodeColor.hex}`;
      }

      bubble.innerHTML = `
        <div class="flex items-center justify-between gap-2 mb-1 text-xs font-mono">
          <span class="font-bold flex items-center gap-1 ${isUser ? '' : 'ins-accent-text'}">
            <i data-lucide="${isUser ? 'user' : 'bot'}" class="w-3.5 h-3.5"></i>
            ${isUser ? 'Tú' : `Asistente [${AppState.selectedNodeId}]`}
          </span>
          <span class="${isUser ? '' : 'ins-text-secondary'}">${msg.time || 'Ahora'}</span>
        </div>
        <div class="${isUser ? '' : 'ins-text-primary'}">${msg.text}</div>
      `;
      chatContainer.appendChild(bubble);
    });

    chatContainer.scrollTop = chatContainer.scrollHeight;
    if (window.lucide) lucide.createIcons();
  },

  renderRedefineChips(node) {
    const container = document.getElementById('ins-redefine-chips-container');
    if (!container) return;

    container.innerHTML = '';
    const list = (Array.isArray(node.redefinePresets) && node.redefinePresets.length > 0)
      ? node.redefinePresets
      : [];

    list.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-warning ins-quick-chip rounded-lg text-xs';
      btn.innerHTML = `
        <span class="font-semibold whitespace-normal break-words text-left leading-snug">${item.label}</span>
        <i data-lucide="arrow-up-right" class="w-3.5 h-3.5 shrink-0 mt-0.5"></i>
      `;
      btn.onclick = () => {
        AppState.redefineNodeFromChat(node.id, item.expectation, item.idealPrompt);
      };
      container.appendChild(btn);
    });
  },

  renderLeftRequirementsChat() {
    const container = document.getElementById('req-chat-messages');
    const progressBadge = document.getElementById('req-chat-progress');
    const nextTitle = document.getElementById('req-next-status-title');
    const nextText = document.getElementById('req-next-suggestion-text');
    const nextBadge = document.getElementById('req-next-step-badge');
    const btnSendNext = document.getElementById('btn-send-next-req');

    if (!container) return;

    const isDes = window.isDesignerMode && window.isDesignerMode();
    const totalStages = AppState.getTotalStages();
    const stage = AppState.unlockedStage;
    if (progressBadge) {
      progressBadge.innerText = isDes
        ? `Etapa ${Math.min(totalStages, stage)}/${totalStages}`
        : `${Math.min(totalStages, stage)}/${totalStages}`;
    }

    if (window.updateDeliverableButtonCTA) {
      window.updateDeliverableButtonCTA();
    }

    const parallelSelector = document.getElementById('req-parallel-selector');
    const parallelBtns = document.getElementById('req-parallel-choice-buttons');

    if (nextTitle && nextText && nextBadge && btnSendNext) {
      const candidates = AppState.getNextCandidateNodeIds ? AppState.getNextCandidateNodeIds() : [];
      const pendingVal = AppState.getUnvalidatedUnlockedCoreNodes ? AppState.getUnvalidatedUnlockedCoreNodes() : [];
      const readyToAdvance = candidates.length > 0 && (pendingVal.length === 0 || AppState.isFreeMode);

      if (readyToAdvance && candidates.length > 1 && parallelBtns) {
        const activeParallelId = candidates.includes(AppState.preferredParallelNodeId)
          ? AppState.preferredParallelNodeId
          : candidates[0];
        const activeTmpl = AppState.getNodePromptTemplate(activeParallelId);

        nextTitle.innerHTML = `<i data-lucide="git-fork" class="w-3.5 h-3.5 text-emerald-500 shrink-0"></i><span class="whitespace-normal break-words leading-snug">${isDes ? 'Plan HTA 1.2 — Elige el orden de las 2 rutas' : 'Elige la siguiente ruta'}</span>`;
        nextBadge.className = 'text-xs font-mono font-bold px-2 py-0.5 rounded badge-success shrink-0';
        nextBadge.innerText = '03 ∥ 04';

        if (parallelSelector) {
          parallelSelector.classList.remove('hidden');
          parallelSelector.innerHTML = `
            <button type="button" onclick="AppState.setPreferredParallelNode('03')" aria-pressed="${activeParallelId === '03' ? 'true' : 'false'}" class="parallel-choice-pill py-1.5 px-2 text-xs ${activeParallelId === '03' ? 'is-active' : ''}" title="Seleccionar 03 | HDFS">
              ◆ 03 | HDFS
            </button>
            <button type="button" onclick="AppState.setPreferredParallelNode('04')" aria-pressed="${activeParallelId === '04' ? 'true' : 'false'}" class="parallel-choice-pill py-1.5 px-2 text-xs ${activeParallelId === '04' ? 'is-active' : ''}" title="Seleccionar 04 | Tiempo Real">
              ▲ 04 | Tiempo Real
            </button>
          `;
        }

        nextText.innerText = activeTmpl
          ? `"${activeTmpl.userPrompt}"`
          : 'Elige cuál de las dos rutas paralelas agregar primero:';
        btnSendNext.classList.add('hidden');
        parallelBtns.classList.remove('hidden');
        parallelBtns.innerHTML = `
          <button type="button" onclick="AppState.sendNextSuggestedRequirement('03')" class="${activeParallelId === '03' ? 'btn-brand' : 'btn-secondary'} py-2 px-2 text-xs shadow-sm" title="Agregar 03 | HDFS">
            <span>Agregar 03 | HDFS</span>
          </button>
          <button type="button" onclick="AppState.sendNextSuggestedRequirement('04')" class="${activeParallelId === '04' ? 'btn-brand' : 'btn-secondary'} py-2 px-2 text-xs shadow-sm" title="Agregar 04 | Tiempo Real">
            <span>Agregar 04 | RT</span>
          </button>
        `;
      } else if (readyToAdvance && candidates.length === 1) {
        if (parallelSelector) parallelSelector.classList.add('hidden');
        if (parallelBtns) parallelBtns.classList.add('hidden');
        btnSendNext.classList.remove('hidden');
        const nextId = candidates[0];
        const nextPrompt = AppState.getNodePromptTemplate(nextId);
        nextTitle.innerHTML = `<i data-lucide="send" class="w-3.5 h-3.5 text-emerald-500 shrink-0"></i><span class="whitespace-normal break-words leading-snug">${isDes ? `Siguiente componente listo: Nodo ${nextId}` : `Siguiente etapa: Nodo ${nextId}`}</span>`;
        nextBadge.className = 'text-xs font-mono font-bold px-2 py-0.5 rounded badge-success shrink-0';
        nextBadge.innerText = isDes ? `Listo: ${nextId}` : nextId;
        nextText.innerText = nextPrompt ? `"${nextPrompt.userPrompt}"` : `Definir Nodo ${nextId}`;
        btnSendNext.className = 'btn-brand w-full py-2 px-3 text-xs shadow-sm';
        btnSendNext.onclick = () => AppState.sendNextSuggestedRequirement(nextId);
        btnSendNext.innerHTML = `<i data-lucide="send" class="w-3.5 h-3.5"></i><span>${isDes ? `Enviar requerimiento para Nodo ${nextId}` : `Agregar etapa ${nextId}`}</span>`;
      } else if (candidates.length > 0 && pendingVal.length > 0) {
        if (parallelSelector) parallelSelector.classList.add('hidden');
        if (parallelBtns) parallelBtns.classList.add('hidden');
        btnSendNext.classList.remove('hidden');
        const waitId = pendingVal[0];
        nextTitle.innerHTML = `<i data-lucide="pause-circle" class="w-3.5 h-3.5 text-amber-500 shrink-0"></i><span class="whitespace-normal break-words leading-snug">Valida el Nodo ${waitId}</span>`;
        nextBadge.className = 'text-xs font-mono font-bold px-2 py-0.5 rounded badge-warn shrink-0';
        nextBadge.innerText = `Revisión: ${waitId}`;
        nextText.innerText = `Revisa el Nodo ${waitId} en el inspector para continuar.`;
        btnSendNext.className = 'btn-secondary w-full py-2 px-3 text-xs';
        btnSendNext.onclick = () => {
          AppState.selectNode(waitId);
          if (window.expandRightPanel) window.expandRightPanel();
          if (window.GraphEngine) GraphEngine.focusNode(waitId);
          AppState.sendNextSuggestedRequirement();
        };
        btnSendNext.innerHTML = `<i data-lucide="lock" class="w-3.5 h-3.5"></i><span>Revisar Nodo ${waitId}</span>`;
      } else {
        if (parallelSelector) parallelSelector.classList.add('hidden');
        if (parallelBtns) parallelBtns.classList.add('hidden');
        btnSendNext.classList.remove('hidden');
        nextTitle.innerHTML = `<i data-lucide="check-circle-2" class="w-3.5 h-3.5 text-emerald-500 shrink-0"></i><span class="whitespace-normal break-words leading-snug">${isDes ? 'Los 5 componentes están estructurados' : 'Las 5 etapas están listas'}</span>`;
        nextBadge.className = 'text-xs font-mono font-bold px-2 py-0.5 rounded badge-success shrink-0';
        nextBadge.innerText = `${AppState.getValidatedCount()}/${totalStages}`;
        nextText.innerText = isDes
          ? 'Puedes evaluar cargas y ajustar parámetros (Tarea 2) o abrir Exportar.'
          : 'Ajusta parámetros en el inspector o exporta tu diseño.';
        btnSendNext.className = 'btn-primary w-full py-2 px-3 text-xs';
        btnSendNext.onclick = () => window.openDeliverableModal();
        btnSendNext.innerHTML = `<i data-lucide="download" class="w-3.5 h-3.5"></i><span>${isDes ? 'Abrir Salida Final (Diagrama + Guía)' : 'Exportar diseño'}</span>`;
      }
    }

    this.renderConsignaBar();

    container.innerHTML = '';

    if (AppState.leftChatMessages.length === 0) {
      container.innerHTML = isDes ? `
        <div class="p-3.5 rounded-xl left-surface space-y-2 text-xs">
          <div class="flex items-center gap-2 font-bold theme-text-primary">
            <i data-lucide="hammer" class="w-4 h-4 text-brand-500 shrink-0"></i>
            <span>Comienza tu arquitectura (Paso 01)</span>
          </div>
          <p class="theme-text-secondary leading-relaxed">
            Aún no has enviado ningún requerimiento. Enfoca el campo inferior y presiona <strong>cualquier tecla</strong> para tipear el primer prompt, o pulsa el botón rápido para forjar <strong>01 | Productores</strong>.
          </p>
        </div>
      ` : `
        <div class="p-3 rounded-xl left-surface text-xs theme-text-secondary leading-relaxed">
          Describe la primera etapa abajo o usa la sugerencia para iniciar tu pipeline.
        </div>
      `;
    }

    AppState.leftChatMessages.forEach((msg) => {
      const primaryNodeId = (msg.nodeIds && msg.nodeIds[0]) || '01';
      const primaryNode = AppState.currentNodes.find(x => x.id === primaryNodeId);
      const nc = AppState.getNodeColor(primaryNodeId);
      const isRecentlyCorrected = AppState.lastCorrectedMessageId === msg.id;

      const wrapper = document.createElement('div');
      wrapper.id = `left-msg-${msg.id}`;
      wrapper.className = `dataforge-forge-target-rel p-3 rounded-xl left-surface space-y-2 transition-all ${
        isRecentlyCorrected ? 'feedback-corrected-card' : ''
      }`;
      wrapper.style.borderLeft = `5px solid ${nc.hex}`;

      const componentTitle = primaryNode ? (primaryNode.shortTitle || primaryNode.label) : `Paso 0${msg.stage}`;

      wrapper.innerHTML = `
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <button 
            type="button"
            onclick="AppState.selectNode('${primaryNodeId}'); if (window.expandRightPanel) window.expandRightPanel(); GraphEngine.focusNode('${primaryNodeId}');"
            class="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer hover:opacity-90 transition-opacity"
            style="background-color: ${nc.hex}; color: ${nc.dotText};"
            title="Seleccionar ${componentTitle} en el lienzo"
          >
            <span aria-hidden="true">${nc.symbol}</span>
            <span>${componentTitle}</span>
          </button>
          <span class="text-xs font-mono theme-text-secondary">Paso 0${msg.stage}</span>
        </div>

        ${msg.isCorrectedFeedback ? `
          <div class="p-2.5 rounded-lg badge-success space-y-1.5">
            <div class="flex items-center justify-between gap-1">
              <span class="text-xs font-bold flex items-center gap-1">
                <i data-lucide="sparkles" class="w-3.5 h-3.5 shrink-0"></i>
                <span>${isDes ? 'Cómo debiste describir este nodo' : 'Requerimiento mejorado'}</span>
              </span>
              <span class="text-xs font-mono font-bold px-1.5 py-0.5 rounded left-surface shrink-0">
                ${isDes ? 'Corregido' : 'Actualizado'}
              </span>
            </div>
            <div class="text-xs line-through leading-snug">
              <strong>Antes:</strong> "${msg.originalUserPrompt}"
            </div>
            <div class="text-xs font-semibold leading-snug left-surface p-2 rounded">
              <strong>${isDes ? 'Descripción ideal:' : 'Mejorado:'}</strong> "${msg.correctedPrompt}"
            </div>
            ${isDes && msg.feedbackTip ? `<p class="text-xs leading-normal">💡 ${msg.feedbackTip}</p>` : ''}
          </div>
        ` : `
          <div class="p-2 rounded-lg left-surface-alt text-xs theme-text-primary leading-relaxed">
            "${msg.userPrompt}"
          </div>
        `}

        <div class="flex items-start gap-2 pt-0.5 text-xs theme-text-secondary">
          <i data-lucide="bot" class="w-3.5 h-3.5 shrink-0 mt-0.5" style="color: ${nc.accentText};"></i>
          <div class="flex-1 leading-snug">${msg.aiProposal}</div>
        </div>
      `;

      container.appendChild(wrapper);

      // Disparar micro-animación de martillo forjando (una sola ejecución; limpia en microtarea para resistir doble render en el mismo tick)
      if (AppState._pendingPromptForge && AppState._pendingPromptForge.msgId === msg.id) {
        const fxInfo = AppState._pendingPromptForge;
        Promise.resolve().then(() => {
          if (AppState._pendingPromptForge === fxInfo) {
            AppState._pendingPromptForge = null;
          }
        });
        if (window.triggerForgeEffect) {
          window.triggerForgeEffect(wrapper, fxInfo);
        }
      }
    });

    this.syncDemoTypingUI();

    // Limpia AppState.lastCorrectedMessageId tras 600ms para evitar re-animación/re-apertura en clics futuros
    if (AppState.lastCorrectedMessageId) {
      const targetId = AppState.lastCorrectedMessageId;
      if (window.expandLeftPanel) {
        window.expandLeftPanel();
      }
      const correctedEl = document.getElementById(`left-msg-${targetId}`);
      if (correctedEl) {
        correctedEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      if (this._clearCorrectedTimer) clearTimeout(this._clearCorrectedTimer);
      this._clearCorrectedTimer = setTimeout(() => {
        if (AppState.lastCorrectedMessageId === targetId) {
          AppState.lastCorrectedMessageId = null;
        }
      }, 600);
    } else {
      container.scrollTop = container.scrollHeight;
    }

    if (window.lucide) lucide.createIcons();
  },

  updateSimulationUI(sim) {
    if (!sim || !sim.benchmark) return;

    const detailsEl = document.getElementById('ins-simulator-details');
    if (detailsEl && detailsEl.open) {
      const canvas = document.getElementById('pipeline-canvas');
      if (canvas) {
        PipelineSimulator.init(canvas);
        PipelineSimulator.renderPipeline(sim.benchmark, sim.loadRate);
      }
    }

    const latEl = document.getElementById('ins-metric-rt-latency');
    const volEl = document.getElementById('ins-metric-hdfs-volume');
    const rateEl = document.getElementById('ins-sim-rate-label');
    if (latEl) latEl.innerText = `${sim.currentLatency} ms`;
    if (volEl) volEl.innerText = `${sim.hdfsVolumeMbPerMin} MB/min`;
    if (rateEl) rateEl.innerText = `${sim.loadRate.toLocaleString()} ev/s`;

    const statusBanner = document.getElementById('ins-sim-status');
    const activeNode = AppState.currentNodes
      ? AppState.currentNodes.find(n => n.id === AppState.selectedNodeId)
      : null;

    if (statusBanner) {
      const targetSla = sim.benchmark.sla_target_ms || 180;
      if (sim.status === 'healthy') {
        statusBanner.className = 'p-2.5 rounded-lg badge-success text-xs font-semibold flex items-center gap-1.5';
        statusBanner.innerHTML = `<i data-lucide="check-circle" class="w-4 h-4 shrink-0"></i><span>Cumple Límite Tiempo Real (${sim.currentLatency} ms &lt; ${targetSla} ms) • HDFS (${sim.hdfsVolumeMbPerMin} MB/min x3)</span>`;
      } else if (sim.status === 'bottleneck') {
        statusBanner.className = 'p-2.5 rounded-lg badge-error text-xs font-semibold flex items-center gap-1.5';
        statusBanner.innerHTML = `<i data-lucide="alert-octagon" class="w-4 h-4 shrink-0"></i><span>Cuello de botella detectado (${sim.currentLatency} ms &gt; ${targetSla} ms) • Revisa el diagnóstico abajo</span>`;
      } else {
        statusBanner.className = 'p-2.5 rounded-lg badge-warn text-xs font-semibold flex items-center gap-1.5';
        statusBanner.innerHTML = `<i data-lucide="alert-triangle" class="w-4 h-4 shrink-0"></i><span>Margen ajustado (${sim.currentLatency} ms) • Revisa los parámetros recomendados</span>`;
      }
    }

    const bottleneckCard = document.getElementById('ins-bottleneck-card');
    if (bottleneckCard) {
      const isDes = window.isDesignerMode && window.isDesignerMode();
      const bg = activeNode && activeNode.bottleneckGuide;
      if (bg && (sim.status !== 'healthy' || activeNode._optimizedBoost > 1)) {
        bottleneckCard.classList.remove('hidden');
        bottleneckCard.style.borderColor = 'var(--ins-border-color)';
        if (activeNode._optimizedBoost > 1 && sim.status === 'healthy') {
          bottleneckCard.innerHTML = `
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold ins-text-primary flex items-center gap-1.5">
                <i data-lucide="shield-check" class="w-4 h-4 text-emerald-400 shrink-0"></i>
                <span>${isDes ? 'HTA 2.4.1 · Ajuste integrado y verificado' : 'Ajuste aplicado y verificado'}</span>
              </span>
            </div>
            <p class="text-xs ins-text-secondary leading-snug">
              <strong>${bg.recommendedFix}</strong> mantiene la latencia dentro del límite.
            </p>
          `;
        } else {
          bottleneckCard.innerHTML = `
            <div class="space-y-1">
              <span class="text-xs font-bold ins-accent-text block">${isDes ? 'HTA 2.2.3 · Diagnóstico de cuello de botella:' : 'Cuello de botella detectado:'}</span>
              <p class="text-xs ins-text-primary leading-snug">${AppState.cleanTextForUser(bg.symptom)}</p>
              <p class="text-xs ins-text-secondary leading-snug"><strong>${isDes ? 'Parámetro sujeto a cambio (2.1.3):' : 'Parámetro a ajustar:'}</strong> ${bg.parameterToChange}</p>
            </div>
            <button type="button" onclick="AppState.applyBottleneckFix('${activeNode.id}')" class="btn-warning w-full py-1.5 px-2.5 text-xs">
              <i data-lucide="sliders" class="w-3.5 h-3.5 shrink-0"></i>
              <span>Aplicar mejora: ${bg.recommendedFix}</span>
            </button>
          `;
        }
      } else {
        bottleneckCard.classList.add('hidden');
        bottleneckCard.innerHTML = '';
      }
    }

    if (window.lucide) lucide.createIcons();
  }
};

window.Inspector = Inspector;
