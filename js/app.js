/**
 * DATAFORGE — Master Application Coordinator (v5 Auditoría Estricta Remediada)
 * Popover accesible (Click/Hover/Focus/Escape SC 1.4.13), Focus Trap + Restauración de Foco en Modales,
 * Confirmación literal en Validar Todo / Restablecer / Reiniciar, Toasts en 3 zonas fóveales y Blueprint SVG >= 12px
 */

let _pendingConfirmCallback = null;
let _lastFocusedBeforeModal = null;

document.addEventListener('DOMContentLoaded', async () => {
  let savedTheme = 'dark';
  try {
    const stored = localStorage.getItem('dataforge-theme');
    if (stored === 'light' || stored === 'dark') savedTheme = stored;
  } catch (_) {}
  applyThemeUI(savedTheme, false);

  try {
    const resp = await fetch('data/bigdata_architectures.json');
    if (!resp.ok) throw new Error('Error al cargar data/bigdata_architectures.json');
    AppState.dataset = await resp.json();
  } catch (err) {
    console.warn('Carga remota fallida, usando fallback local:', err);
    AppState.dataset = getFallbackDataset();
  }

  const containerEl = document.getElementById('canvas-container');
  const viewportEl = document.getElementById('canvas-viewport');
  const svgEl = document.getElementById('graph-svg-layer');
  const nodesLayerEl = document.getElementById('graph-nodes-layer');
  GraphEngine.init(containerEl, viewportEl, svgEl, nodesLayerEl);

  Inspector.init(document.getElementById('inspector-panel'));

  AppState.subscribe((event, payload) => {
    if (event === 'scenario_changed') {
      updateScenarioHeaderUI(payload);
      GraphEngine.customPositions = {};
      GraphEngine.render();
      GraphEngine.resetView();
      Inspector.render();
      updateDeliverableButtonCTA();
    } else if (event === 'node_selected') {
      GraphEngine.updateSelectedNodeVisual();
      Inspector.render();
    } else if (event === 'node_updated') {
      GraphEngine.render();
      Inspector.render();
      updateDeliverableButtonCTA();
    } else if (event === 'branch_created' || event === 'branch_changed' || event === 'branch_pruned' || event === 'branch_deleted') {
      updateBranchSelectorUI();
      updateFreeModeButtonUI();
      GraphEngine.render();
      Inspector.render();
      updateDeliverableButtonCTA();
    } else if (event === 'theme_changed') {
      GraphEngine.render();
      Inspector.render();
    } else if (event === 'stepwise_updated') {
      updateFreeModeButtonUI();
      GraphEngine.render();
      Inspector.render();
      updateDeliverableButtonCTA();
      if (payload && payload.resetView) {
        setTimeout(() => GraphEngine.resetView(), 40);
      } else if (payload && payload.autoFocusNodeId) {
        setTimeout(() => GraphEngine.focusNode(payload.autoFocusNodeId), 40);
      }
    }
  });

  AppState.loadScenario('lab-bigdata-pipeline');
  updateFreeModeButtonUI();
  updateDeliverableButtonCTA();
  updateBranchSelectorUI();
  syncPanelEdgeHandlesUI();

  bindTaskPopoverControls();
  bindSimulatorControls();
  bindSpecCopyControl();
  bindDeliverableControls();
  bindBranchControls();
  bindKeyboardShortcuts();

  if (window.lucide) lucide.createIcons();
});

// ============================================================================
// POPOVER DE TAREA EN HEADER (CLICK, HOVER, FOCUS Y CIERRE POR ESCAPE SC 1.4.13)
// ============================================================================
function bindTaskPopoverControls() {
  const wrapper = document.getElementById('header-task-wrapper');
  const trigger = document.getElementById('header-task-trigger');
  if (!wrapper || !trigger) return;

  const setExpanded = (state) => {
    trigger.setAttribute('aria-expanded', state ? 'true' : 'false');
  };

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    wrapper.classList.remove('is-dismissed');
    const nowOpen = wrapper.classList.toggle('is-open');
    setExpanded(nowOpen);
  });

  wrapper.addEventListener('mouseenter', () => {
    wrapper.classList.remove('is-dismissed');
    setExpanded(true);
  });

  wrapper.addEventListener('mouseleave', () => {
    if (!wrapper.classList.contains('is-open')) {
      setExpanded(false);
    }
  });

  wrapper.addEventListener('focusin', () => {
    wrapper.classList.remove('is-dismissed');
    setExpanded(true);
  });

  wrapper.addEventListener('focusout', (e) => {
    if (!wrapper.contains(e.relatedTarget) && !wrapper.classList.contains('is-open')) {
      setExpanded(false);
    }
  });

  document.addEventListener('click', (e) => {
    if (!wrapper.contains(e.target) && wrapper.classList.contains('is-open')) {
      wrapper.classList.remove('is-open');
      setExpanded(false);
    }
  });
}

function dismissTaskPopover() {
  const wrapper = document.getElementById('header-task-wrapper');
  const trigger = document.getElementById('header-task-trigger');
  if (!wrapper) return false;
  const wasVisible = wrapper.classList.contains('is-open') || wrapper.matches(':hover') || wrapper.matches(':focus-within');
  if (wasVisible) {
    wrapper.classList.remove('is-open');
    wrapper.classList.add('is-dismissed');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
    return true;
  }
  return false;
}

// ============================================================================
// TEMA DUAL: MODO CLARO / MODO OSCURO (PERSISTENTE EN LOCALSTORAGE)
// ============================================================================
function applyThemeUI(mode, notifyState = true) {
  const isLight = mode === 'light';
  document.body.classList.toggle('theme-light', isLight);
  document.body.classList.toggle('theme-dark', !isLight);
  AppState.theme = isLight ? 'light' : 'dark';

  const btn = document.getElementById('btn-toggle-theme');
  if (btn) {
    btn.setAttribute('aria-pressed', isLight ? 'true' : 'false');
    btn.title = isLight ? 'Cambiar a Modo Oscuro' : 'Cambiar a Modo Claro';
    const iconName = isLight ? 'moon' : 'sun';
    const iconColor = isLight ? 'text-brand-600' : 'text-amber-400';
    const textLabel = isLight ? 'Oscuro' : 'Claro';
    btn.innerHTML = `<i data-lucide="${iconName}" class="w-3.5 h-3.5 ${iconColor}" id="icon-theme-mode"></i><span id="label-theme-mode" class="hidden md:inline">${textLabel}</span>`;
  }

  if (notifyState) {
    AppState.setTheme(AppState.theme);
  }
  if (window.lucide) lucide.createIcons();
}

window.toggleTheme = function() {
  const next = AppState.theme === 'light' ? 'dark' : 'light';
  applyThemeUI(next, true);
};

// ============================================================================
// CONSIGNA OFICIAL Y CRITERIOS DE EVALUACIÓN EN POPOVER DEL HEADER
// ============================================================================
function updateScenarioHeaderUI(scenario) {
  const isDes = window.isDesignerMode && window.isDesignerMode();
  const titleEl = document.getElementById('header-scenario-title');
  const topicEl = document.getElementById('header-scenario-topic');
  const criteriaEl = document.getElementById('header-evaluation-criteria');

  if (titleEl) {
    titleEl.innerText = isDes
      ? scenario.title
      : String(scenario.title || '').replace(/^Consigna\s*«[^»]+»\s*[—-]\s*/i, '');
  }
  if (topicEl) topicEl.innerText = scenario.problem_statement || scenario.topic;

  if (criteriaEl && Array.isArray(scenario.evaluation_criteria)) {
    criteriaEl.innerHTML = scenario.evaluation_criteria.map(crit => `
      <span class="text-xs font-mono px-2 py-0.5 rounded badge-brand whitespace-normal break-words">${crit}</span>
    `).join('');
  }
  updateFreeModeButtonUI();
}

function updateFreeModeButtonUI() {
  const btnEl = document.getElementById('btn-toggle-freemode');
  if (!btnEl) return;

  if (AppState.isFreeMode) {
    btnEl.className = 'btn-secondary px-2.5 py-1 text-xs';
    btnEl.innerHTML = `<i data-lucide="unlock" class="w-3.5 h-3.5 text-emerald-500"></i><span id="btn-freemode-label">Modo: Libre</span>`;
  } else {
    btnEl.className = 'btn-secondary px-2.5 py-1 text-xs';
    btnEl.innerHTML = `<i data-lucide="lock" class="w-3.5 h-3.5 text-sky-500"></i><span id="btn-freemode-label">Modo: Guiado</span>`;
  }
  if (window.lucide) lucide.createIcons();
}

function updateDeliverableButtonCTA() {
  const btn = document.getElementById('btn-open-deliverable');
  if (!btn) return;

  const totalStages = AppState.getTotalStages();
  const isComplete = AppState.getValidatedCount() >= totalStages;

  if (isComplete) {
    btn.className = 'btn-primary px-3 py-1.5 text-xs shadow-md';
  } else {
    btn.className = 'btn-secondary px-3 py-1.5 text-xs';
  }
}
window.updateDeliverableButtonCTA = updateDeliverableButtonCTA;

// ============================================================================
// SIMULADOR RT + HDFS Y COPIADO DE CÓDIGO (TOAST FÓVEAL DERECHO)
// ============================================================================
function bindSimulatorControls() {
  const slider = document.getElementById('input-load-rate');
  if (slider) {
    slider.addEventListener('input', (e) => {
      PipelineSimulator.updateLoadRate(e.target.value);
    });
  }

  document.querySelectorAll('.btn-load-preset').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const rate = e.currentTarget.getAttribute('data-rate');
      if (slider) slider.value = rate;
      PipelineSimulator.updateLoadRate(rate);
    });
  });
}

function bindSpecCopyControl() {
  const btnCopySpec = document.getElementById('btn-copy-spec');
  if (btnCopySpec) {
    btnCopySpec.onclick = () => {
      const code = document.getElementById('ins-code-spec')?.innerText;
      if (!code) return;
      navigator.clipboard.writeText(code).then(() => {
        showToast('Código / configuración copiado al portapapeles.', 'success', 'right');
      }).catch(() => {
        showToast('No se pudo copiar la configuración.', 'error', 'right');
      });
    };
  }
}

// ============================================================================
// FOCUS TRAP Y RESTAURACIÓN DE FOCO PARA MODALES ACCESIBLES
// ============================================================================
function getFocusableElements(modalEl) {
  return Array.from(modalEl.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )).filter(el => el.offsetParent !== null);
}

function activateModalFocus(modalEl) {
  _lastFocusedBeforeModal = document.activeElement;
  setTimeout(() => {
    const focusables = getFocusableElements(modalEl);
    if (focusables.length > 0) focusables[0].focus();
  }, 20);
}

function restoreModalFocus() {
  if (_lastFocusedBeforeModal && typeof _lastFocusedBeforeModal.focus === 'function') {
    _lastFocusedBeforeModal.focus();
  }
  _lastFocusedBeforeModal = null;
}

// ============================================================================
// MODALES DE CONFIRMACIÓN LITERAL (RESTABLECER / REINICIAR / VALIDAR TODO)
// ============================================================================
function openConfirmActionModal({
  title = 'Confirmar acción',
  description = '¿Deseas continuar con esta acción?',
  cancelLabel = 'Cancelar',
  acceptLabel = 'Confirmar',
  acceptClass = 'btn-danger',
  badgeClass = 'badge-warn',
  iconName = 'alert-triangle',
  onConfirm
} = {}) {
  const modal = document.getElementById('modal-confirm-action');
  const titleEl = document.getElementById('modal-confirm-title');
  const descEl = document.getElementById('modal-confirm-description');
  const cancelBtn = document.getElementById('btn-confirm-cancel');
  const acceptBtn = document.getElementById('btn-confirm-accept');
  const iconWrap = document.getElementById('modal-confirm-icon-wrap');
  const iconEl = document.getElementById('modal-confirm-icon');

  if (titleEl) titleEl.innerText = title;
  if (descEl) descEl.innerText = description;
  if (cancelBtn) cancelBtn.innerText = cancelLabel;
  if (acceptBtn) {
    acceptBtn.innerText = acceptLabel;
    acceptBtn.className = `${acceptClass} px-4 py-2 text-xs`;
  }
  if (iconWrap) iconWrap.className = `w-8 h-8 rounded-lg ${badgeClass} flex items-center justify-center shrink-0`;
  if (iconEl) iconEl.setAttribute('data-lucide', iconName);

  _pendingConfirmCallback = onConfirm;
  if (modal) {
    modal.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
    activateModalFocus(modal);
  }
}
window.openConfirmActionModal = openConfirmActionModal;

window.openAccessibleModal = function(modalId, focusElId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
  activateModalFocus(modal);
  if (focusElId) {
    setTimeout(() => {
      const el = document.getElementById(focusElId);
      if (el) el.focus();
    }, 30);
  }
};

window.closeAccessibleModal = function(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.add('hidden');
  restoreModalFocus();
};

function bindBranchControls() {
  const selectors = document.querySelectorAll('.branch-selector-sync, #select-active-branch');
  const seen = new Set();
  selectors.forEach((sel) => {
    if (!sel || seen.has(sel)) return;
    seen.add(sel);
    sel.addEventListener('change', (e) => {
      AppState.setActiveBranch(e.target.value);
    });
  });

  const formBranch = document.getElementById('form-create-branch');
  if (formBranch) {
    formBranch.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('new-branch-title')?.value;
      const summary = document.getElementById('new-branch-summary')?.value;
      const details = document.getElementById('new-branch-details')?.value;
      if (window.BranchManager) {
        BranchManager.createBranch(title, summary, details, 'both');
      }
    });
  }
}

function updateBranchSelectorUI() {
  const selectors = document.querySelectorAll('.branch-selector-sync, #select-active-branch');
  const seen = new Set();
  if (Array.isArray(AppState.branches)) {
    selectors.forEach((selectBranch) => {
      if (!selectBranch || seen.has(selectBranch)) return;
      seen.add(selectBranch);
      selectBranch.innerHTML = '';
      AppState.branches.forEach((b) => {
        const opt = document.createElement('option');
        opt.value = b.id;
        opt.innerText = b.status === 'pruned' ? `${b.shortName} [Podada]` : b.shortName;
        if (b.id === AppState.activeBranchId) opt.selected = true;
        selectBranch.appendChild(opt);
      });
    });
  }

  const activeCount = (AppState.branches || []).filter(b => b.status === 'active').length;
  const counterEl = document.getElementById('branch-limit-counter');
  if (counterEl) {
    counterEl.innerText = `${activeCount}/${AppState.MAX_ACTIVE_BRANCHES || 5}`;
    counterEl.className = activeCount >= (AppState.MAX_ACTIVE_BRANCHES || 5)
      ? 'text-xs font-mono font-bold px-2 py-1 rounded badge-error shrink-0'
      : 'text-xs font-mono font-bold px-2 py-1 rounded badge-brand shrink-0';
  }

  const pruneLabel = document.getElementById('label-prune-branch');
  const pruneBtn = document.getElementById('btn-prune-branch');
  if (pruneLabel && pruneBtn) {
    if (AppState.lastPrunedSnapshot && AppState.lastPrunedSnapshot.nodes.length > 0) {
      pruneLabel.innerText = `Deshacer (${AppState.lastPrunedSnapshot.nodes.length})`;
      pruneBtn.className = 'btn-secondary py-1 px-2 text-xs shrink-0';
      pruneBtn.title = 'Deshacer la última poda y restaurar los nodos eliminados';
    } else {
      pruneLabel.innerText = 'Podar';
      pruneBtn.className = 'btn-warning py-1 px-2 text-xs shrink-0';
      pruneBtn.title = 'Podar la rama divergente hasta la bifurcación anterior sin afectar la rama principal';
    }
  }
}
window.updateBranchSelectorUI = updateBranchSelectorUI;

window.openConfirmValidateAllModal = function() {
  openConfirmActionModal({
    title: 'Validar las 5 etapas automáticamente',
    description: 'Este acelerador desbloqueará y marcará como validados los 5 componentes del pipeline de una sola vez (omitiendo la pausa entre pasos). Podrás reabrir cualquier validación después.',
    cancelLabel: 'Seguir paso a paso',
    acceptLabel: 'Sí, validar las 5 etapas',
    acceptClass: 'btn-primary',
    badgeClass: 'badge-brand',
    iconName: 'check-check',
    onConfirm: () => AppState.autoValidateAll()
  });
};

window.openConfirmResetNodeModal = function() {
  const node = AppState.currentNodes.find(n => n.id === AppState.selectedNodeId && AppState.isNodeUnlocked(n));
  if (!node) {
    showToast('Primero forja y selecciona un componente en el lienzo.', 'info', 'bottom');
    return;
  }
  const name = node.label || node.id;
  openConfirmActionModal({
    title: 'Restablecer este nodo',
    description: `Se revertirá "${name}" a sus configuraciones iniciales, se reiniciará su chat interno y se deshará la corrección de su prompt en el panel izquierdo. Los demás nodos no cambiarán.`,
    cancelLabel: 'Conservar cambios',
    acceptLabel: 'Sí, restablecer nodo',
    acceptClass: 'btn-warning',
    badgeClass: 'badge-warn',
    iconName: 'history',
    onConfirm: () => AppState.resetNodeContext(AppState.selectedNodeId)
  });
};

window.openConfirmResetPipelineModal = function() {
  const isDes = window.isDesignerMode && window.isDesignerMode();
  openConfirmActionModal({
    title: isDes ? 'Reiniciar pipeline al inicio (Paso 0)' : 'Reiniciar diseño',
    description: isDes
      ? 'Se reiniciará todo el diseño a un lienzo limpio listo para forjar el Nodo 01 (Productores Múltiples), borrando las validaciones, ramas y mensajes actuales.'
      : 'Se borrarán las etapas, ramas y mensajes actuales para comenzar de nuevo desde la etapa 01.',
    cancelLabel: 'Cancelar',
    acceptLabel: 'Sí, reiniciar diseño',
    acceptClass: 'btn-danger',
    badgeClass: 'badge-error',
    iconName: 'trash-2',
    onConfirm: () => AppState.resetPipelineToStepOne()
  });
};

window.closeConfirmActionModal = function() {
  const modal = document.getElementById('modal-confirm-action');
  if (modal) modal.classList.add('hidden');
  _pendingConfirmCallback = null;
  restoreModalFocus();
};

window.executeConfirmAction = function() {
  const cb = _pendingConfirmCallback;
  window.closeConfirmActionModal();
  if (typeof cb === 'function') cb();
};

// ============================================================================
// ENTREGABLES FINALES: BLUEPRINT SVG/PNG LAMBDA >= 12px + PROMPT MAESTRO
// ============================================================================
function bindDeliverableControls() {
  const btnCopyPrompt = document.getElementById('btn-copy-deliverable-prompt');
  if (btnCopyPrompt) {
    btnCopyPrompt.onclick = () => {
      const isDes = window.isDesignerMode && window.isDesignerMode();
      const promptText = AppState.getMasterPrompt();
      navigator.clipboard.writeText(promptText).then(() => {
        btnCopyPrompt.innerHTML = `<i data-lucide="check" class="w-4 h-4"></i><span>¡Copiado!</span>`;
        if (window.lucide) lucide.createIcons();
        showToast(isDes ? 'Prompt Maestro copiado al portapapeles.' : 'Guía técnica copiada al portapapeles.', 'success');
        setTimeout(() => {
          btnCopyPrompt.innerHTML = `<i data-lucide="copy" class="w-3.5 h-3.5"></i><span>${isDes ? 'Copiar Prompt' : 'Copiar guía'}</span>`;
          if (window.lucide) lucide.createIcons();
        }, 2400);
      });
    };
  }

  const btnDownloadSvg = document.getElementById('btn-download-blueprint-svg');
  if (btnDownloadSvg) btnDownloadSvg.onclick = () => downloadBlueprintFile('svg');

  const btnDownloadPng = document.getElementById('btn-download-blueprint-png');
  if (btnDownloadPng) btnDownloadPng.onclick = () => downloadBlueprintFile('png');
}

window.openDeliverableModal = function() {
  const modal = document.getElementById('modal-deliverable');
  if (!modal) return;

  const isDes = window.isDesignerMode && window.isDesignerMode();
  const totalStages = AppState.getTotalStages();
  const validatedCount = AppState.getValidatedCount();

  const titleEl = document.getElementById('deliverable-branch-title');
  const subtitleEl = document.getElementById('deliverable-branch-subtitle');
  if (titleEl) {
    titleEl.innerText = isDes
      ? 'Entregables del Diseño — Plataforma Big Data (Lambda)'
      : 'Exportar diseño del pipeline';
  }
  if (subtitleEl) subtitleEl.innerText = `Kafka + HDFS + Spark RT + Spark Batch • Validados: ${validatedCount}/${totalStages}`;

  const warningBanner = document.getElementById('deliverable-warning-banner');
  const warningText = document.getElementById('deliverable-warning-text');
  if (warningBanner && warningText) {
    if (AppState.unlockedStage < totalStages || validatedCount < totalStages) {
      warningText.innerText = isDes
        ? `Aviso antes de exportar: tienes ${AppState.unlockedStage} de ${totalStages} nodos en el lienzo y ${validatedCount} validados. Puedes completar los 5 con un clic o exportar el avance actual.`
        : `Tienes ${validatedCount} de ${totalStages} etapas validadas. Puedes completar las pendientes o exportar tu avance actual.`;
      warningBanner.classList.remove('hidden');
    } else {
      warningBanner.classList.add('hidden');
    }
  }

  const promptBox = document.getElementById('deliverable-prompt-text');
  if (promptBox) {
    promptBox.innerText = AppState.getMasterPrompt();
  }

  renderBlueprintSvg();

  modal.classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
  activateModalFocus(modal);
};

window.closeDeliverableModal = function() {
  const modal = document.getElementById('modal-deliverable');
  if (modal) modal.classList.add('hidden');
  restoreModalFocus();
};

window.openHtaGuideModal = function() {
  const modal = document.getElementById('modal-hta-guide');
  const body = document.getElementById('modal-hta-body');
  if (!modal || !body) return;

  const ds = AppState.dataset || {};
  const up = ds.user_profile || {
    group: 'Estudiantes novatos en arquitectura de datos y Cloud (Prioridad 1)',
    demographics: '19 a 25 años · Pregrado Ciencia de la Computación (UNSA, Arequipa)',
    context: 'Equipos de máximo 5 integrantes en laboratorio o trabajo remoto',
    cognitive_challenge: 'Alta carga mental al traducir requerimientos de texto plano a una arquitectura espacial distribuida.',
    design_response: 'Flujo guiado con rutas paralelas libres (Plan 1.2), diagnóstico de cuellos de botella (Tarea 2) y multiramas.'
  };
  const oc = ds.official_consigna || {};
  const reqStatuses = AppState.getMandatoryRequirementsStatus ? AppState.getMandatoryRequirementsStatus() : [];
  const hta = ds.hta_workflow || { tasks: [] };

  const reqHtml = reqStatuses.map(r => `
    <div class="p-2.5 rounded-xl left-surface flex items-start justify-between gap-2">
      <div class="space-y-0.5">
        <span class="font-bold theme-text-primary block">${r.shortLabel} <span class="font-mono theme-text-secondary">(HTA ${r.hta})</span></span>
        <p class="theme-text-secondary leading-snug">${r.fullText}</p>
      </div>
      <span class="px-2 py-0.5 rounded font-mono font-bold shrink-0 ${r.done ? 'badge-success' : 'badge-warn'}">${r.done ? '✓ Cubierto' : 'Pendiente'}</span>
    </div>
  `).join('');

  const taskAccentColors = ['#38bdf8', '#f97316', '#10b981'];
  const tasksHtml = (hta.tasks || []).map((t, idx) => `
    <div class="p-3.5 rounded-xl left-surface space-y-2.5 border-t-4 ${idx === 2 ? 'lg:col-span-2' : ''}" style="border-top-color: ${taskAccentColors[idx] || '#6366f1'};">
      <div class="space-y-1">
        <h4 class="text-sm font-bold theme-text-primary">${t.title}</h4>
        <p class="font-mono text-xs theme-text-secondary leading-snug">${t.plan}</p>
      </div>
      <div class="space-y-1.5">
        ${(t.subtasks || []).map(st => `
          <div class="p-2 rounded-lg left-surface-alt flex items-center justify-between gap-2">
            <span class="theme-text-primary leading-snug"><strong>${st.code}</strong> · ${st.title}</span>
            <span class="px-2 py-0.5 rounded badge-brand font-mono shrink-0">${st.uiZone}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');

  body.innerHTML = `
    <section class="p-3.5 rounded-xl left-surface space-y-2 border-l-4 border-brand-500">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <h3 class="text-sm font-bold theme-text-primary">1. Análisis de Usuarios Objetivo — ${up.group}</h3>
        <span class="px-2 py-0.5 rounded badge-brand font-mono font-bold">${up.demographics}</span>
      </div>
      <p class="theme-text-secondary leading-relaxed"><strong>Problema cognitivo detectado:</strong> ${up.cognitive_challenge}</p>
      <p class="theme-text-primary leading-relaxed"><strong>Respuesta de diseño en DataForge:</strong> ${up.design_response}</p>
    </section>

    <section class="space-y-2">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <h3 class="text-sm font-bold theme-text-primary">2. Consigna Real «${oc.activity || 'PIPELINE DE DATOS'}» (${oc.course || 'BigData 2025'})</h3>
        <span class="font-mono theme-text-secondary">Estado actual de requisitos obligatorios (HTA 1.1.2)</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-2">${reqHtml}</div>
    </section>

    <section class="space-y-2">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <h3 class="text-sm font-bold theme-text-primary">3. Flujo del Árbol HTA (Nodo 0 → Tarea 1 y Tarea 2)</h3>
        <span class="font-mono theme-text-secondary">${hta.root ? hta.root.plan : 'Plan 0: Hacer Tarea 1 y repetir Tarea 2'}</span>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">${tasksHtml}</div>
    </section>
  `;

  modal.classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
  activateModalFocus(modal);
};

window.closeHtaGuideModal = function() {
  const modal = document.getElementById('modal-hta-guide');
  if (modal) modal.classList.add('hidden');
  restoreModalFocus();
};

// Divide texto en hasta 2 líneas limpias sin truncar rutas HDFS ni palabras a mitad
function wrapSvgLines(text, maxChars = 34, maxLines = 2) {
  const words = String(text || '').trim().split(/\s+/);
  const lines = [];
  let curr = '';
  for (const w of words) {
    if ((curr + ' ' + w).trim().length <= maxChars) {
      curr = (curr + ' ' + w).trim();
    } else {
      if (curr) lines.push(curr);
      curr = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (curr && lines.length < maxLines) lines.push(curr);
  if (lines.length === 0) lines.push('');
  return lines;
}

// Blueprint SVG dinámico (>= 12px en todos los textos, sin ALL CAPS, <tspan> multilínea y ramas diferenciadas sólida vs discontinua)
function renderBlueprintSvg() {
  const container = document.getElementById('deliverable-svg-container');
  if (!container) return;

  const visibleNodes = AppState.currentNodes.filter(n => AppState.isNodeUnlocked(n));
  const visibleIds = new Set(visibleNodes.map(n => n.id));
  const visibleEdges = AppState.currentEdges.filter(e => visibleIds.has(e.source) && visibleIds.has(e.target));

  const bpPositions = {
    '01': { x: 32,  y: 220 },
    '02': { x: 326, y: 220 },
    '04': { x: 646, y: 102 },
    '03': { x: 646, y: 344 },
    '05': { x: 966, y: 344 }
  };

  // Posicionar nodos dinámicos de multiramas sin colisionar con el tronco Lambda
  const dynamicNodes = visibleNodes.filter(n => !bpPositions[n.id]);
  let extraRows = 0;
  dynamicNodes.forEach((dn, idx) => {
    const col = Math.min(3, Math.max(1, dn.depth || (dn.stepNumber || 2)));
    const row = Math.floor(idx / 2);
    extraRows = Math.max(extraRows, row + 1);
    bpPositions[dn.id] = {
      x: 32 + col * 310,
      y: 520 + row * 156
    };
  });

  const nodeW = 258;
  const nodeH = 128;
  const svgW = 1260;
  const svgH = extraRows > 0 ? 540 + extraRows * 165 : 540;

  const escapeXml = (str) => String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const darkColorFor = (id) => {
    const isDynamic = id && (id.startsWith('node-dyn-') || id.startsWith('merge-'));
    const base = isDynamic
      ? AppState.NODE_COLOR_MAP['fork']
      : (AppState.NODE_COLOR_MAP[id] || AppState.NODE_COLOR_MAP['fork'] || AppState.NODE_COLOR_MAP['01']);
    return { symbol: base.symbol, ...base.dark };
  };

  const isBatchEdge = (e) => (e.source === '02' && e.target === '03') || (e.source === '03' && e.target === '05') || e.type === 'divergence_alternative';

  const edgesSvg = visibleEdges.map(edge => {
    const s = bpPositions[edge.source];
    const t = bpPositions[edge.target];
    if (!s || !t) return '';
    const sc = darkColorFor(edge.source);
    const dashAttr = isBatchEdge(edge) ? 'stroke-dasharray="8 5"' : '';

    const x1 = s.x + nodeW;
    const y1 = s.y + nodeH / 2;
    const x2 = t.x;
    const y2 = t.y + nodeH / 2;
    const dx = Math.max(52, Math.abs(x2 - x1) * 0.48);

    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2 - 14;
    const lbl = edge.label || '';
    const lblW = Math.max(92, lbl.length * 8 + 18);

    return `
      <path d="M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}" fill="none" stroke="${sc.border}" stroke-width="3.2" ${dashAttr} />
      <polygon points="${x2},${y2} ${x2 - 10},${y2 - 5.5} ${x2 - 10},${y2 + 5.5}" fill="${sc.border}" />
      ${lbl ? `
        <rect x="${midX - lblW / 2}" y="${midY - 14}" width="${lblW}" height="22" rx="6" fill="#0f172a" stroke="${sc.border}" stroke-width="1.2" />
        <text x="${midX}" y="${midY + 1}" fill="#f8fafc" font-size="12" font-weight="bold" text-anchor="middle" font-family="monospace">${escapeXml(lbl)}</text>
      ` : ''}
    `;
  }).join('');

  const nodesSvg = visibleNodes.map(node => {
    const pos = bpPositions[node.id] || { x: 40, y: 210 };
    const nc = darkColorFor(node.id);
    const isVal = AppState.isNodeValidated(node.id);
    const statusText = isVal ? '✓ Validado' : '⏳ Revisión';
    const firstAssump = (node.assumptions && node.assumptions.length > 0)
      ? node.assumptions[0]
      : node.summary;
    const cleanSubtitle = node.label.replace(/^\d+\s*\|\s*/, '');
    const assumpLines = wrapSvgLines(firstAssump, 33, 2);

    return `
      <g>
        <rect x="${pos.x}" y="${pos.y}" width="${nodeW}" height="${nodeH}" rx="12" fill="#0f172a" stroke="${nc.border}" stroke-width="2.5" />
        <rect x="${pos.x}" y="${pos.y}" width="8" height="${nodeH}" rx="3" fill="${nc.hex}" />
        <text x="${pos.x + 18}" y="${pos.y + 26}" fill="${nc.accentText}" font-size="13" font-weight="bold" font-family="sans-serif">
          ${escapeXml(`${nc.symbol} ${node.shortTitle || node.id}`)}
        </text>
        <text x="${pos.x + nodeW - 12}" y="${pos.y + 26}" fill="${isVal ? '#a7f3d0' : '#fde68a'}" font-size="12" font-weight="bold" text-anchor="end" font-family="monospace">
          ${escapeXml(statusText)}
        </text>
        <text x="${pos.x + 18}" y="${pos.y + 48}" fill="#e2e8f0" font-size="12" font-family="sans-serif">
          ${escapeXml(cleanSubtitle)}
        </text>
        <rect x="${pos.x + 14}" y="${pos.y + 60}" width="${nodeW - 26}" height="54" rx="7" fill="#1e293b" />
        <text x="${pos.x + 22}" y="${pos.y + 82}" fill="#f8fafc" font-size="12" font-family="sans-serif">
          <tspan x="${pos.x + 22}" dy="0">${escapeXml(assumpLines[0] || '')}</tspan>
          ${assumpLines[1] ? `<tspan x="${pos.x + 22}" dy="18">${escapeXml(assumpLines[1])}</tspan>` : ''}
        </text>
      </g>
    `;
  }).join('');

  container.innerHTML = `
    <svg id="blueprint-svg-canvas" viewBox="0 0 ${svgW} ${svgH}" class="w-full h-auto rounded-xl" xmlns="http://www.w3.org/2000/svg">
      <rect width="${svgW}" height="${svgH}" rx="14" fill="#0b0f19" />
      <defs>
        <pattern id="blueprintGridPattern" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1e293b" stroke-width="1" />
        </pattern>
      </defs>
      <rect width="${svgW}" height="${svgH}" rx="14" fill="url(#blueprintGridPattern)" />

      <text x="32" y="34" fill="#f8fafc" font-size="18" font-weight="bold" font-family="sans-serif">
        Blueprint Arquitectura Lambda — Plataforma Distribuida de Pipeline Big Data
      </text>
      <text x="32" y="56" fill="#bae6fd" font-size="13" font-family="sans-serif">
        Productores Múltiples → Apache Kafka → Tiempo Real (línea sólida) + HDFS y Batch (línea discontinua)
      </text>

      <!-- Rama Tiempo Real: borde sólido -->
      <rect x="630" y="72" width="290" height="174" rx="12" fill="rgba(29,78,216,0.08)" stroke="#60a5fa" stroke-width="1.5" />
      <text x="646" y="92" fill="#bfdbfe" font-size="12" font-weight="bold" font-family="sans-serif">Rama Tiempo Real — línea sólida (cg-realtime)</text>

      <!-- Rama HDFS + Batch: borde discontinuo -->
      <rect x="630" y="314" width="608" height="174" rx="12" fill="rgba(15,118,110,0.08)" stroke="#2dd4bf" stroke-width="1.5" stroke-dasharray="8 5" />
      <text x="646" y="334" fill="#99f6e4" font-size="12" font-weight="bold" font-family="sans-serif">Rama Almacenamiento Distribuido + Batch — línea discontinua (cg-hdfs-sink → HDFS → Spark Batch)</text>

      ${edgesSvg}
      ${nodesSvg}
      ${visibleNodes.length === 0 ? `
        <rect x="280" y="218" width="700" height="72" rx="12" fill="#0f172a" stroke="#6366f1" stroke-width="1.5" />
        <text x="630" y="250" fill="#f8fafc" font-size="14" font-weight="bold" text-anchor="middle" font-family="sans-serif">
          Aún no hay componentes en el lienzo (0/5)
        </text>
        <text x="630" y="272" fill="#cbd5e1" font-size="12" text-anchor="middle" font-family="sans-serif">
          ${(window.isDesignerMode && window.isDesignerMode()) ? 'Forja el Paso 01 desde el Chat o pulsa «Validar las 5 Etapas Ahora».' : 'Agrega el Paso 01 desde el chat izquierdo para generar tu diagrama.'}
        </text>
      ` : ''}

      <text x="32" y="${svgH - 16}" fill="#cbd5e1" font-size="12" font-family="sans-serif">
        Generado por DATAFORGE (${visibleNodes.length} componentes • ${AppState.getValidatedCount()}/${AppState.getTotalStages()} validados)
      </text>
    </svg>
  `;
}

function downloadBlueprintFile(format = 'png') {
  const svgEl = document.getElementById('blueprint-svg-canvas');
  if (!svgEl) return;

  const serializer = new XMLSerializer();
  let svgString = serializer.serializeToString(svgEl);
  if (!svgString.match(/^<svg[^>]+xmlns="http\:\/\/www\.w3\.org\/2000\/svg"/)) {
    svgString = svgString.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  const filename = `blueprint-pipeline-lambda.${format}`;

  if (format === 'svg') {
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);
    const link = document.createElement('a');
    link.href = svgUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(svgUrl);
    showToast(`Blueprint SVG descargado (${filename}).`, 'success');
  } else {
    const canvas = document.createElement('canvas');
    canvas.width = 2520;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    const img = new Image();
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    img.onload = () => {
      ctx.fillStyle = '#0b0f19';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);

      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(`Blueprint PNG descargado (${filename}).`, 'success');
    };
    img.src = url;
  }
}

// ============================================================================
// TOASTS DIFERENCIADOS EN 3 ZONAS FÓVEALES ('top', 'bottom', 'right')
// ============================================================================
function showToast(msg, type = 'info', anchor = 'top') {
  const containerId = anchor === 'bottom'
    ? 'toast-container-bottom'
    : (anchor === 'right' ? 'toast-container-right' : 'toast-container');
  const container = document.getElementById(containerId) || document.getElementById('toast-container');
  if (!container) return;

  const isError = type === 'error' || msg.startsWith('✕');
  const isWarning = type === 'warning';
  const isSuccess = type === 'success' || msg.startsWith('✓');

  let badgeClass = 'float-panel';
  let iconName = 'info';

  if (isError) {
    badgeClass = 'badge-error';
    iconName = 'alert-circle';
  } else if (isWarning) {
    badgeClass = 'badge-warn';
    iconName = 'alert-triangle';
  } else if (isSuccess) {
    badgeClass = 'badge-success';
    iconName = 'check-circle';
  }

  const translateHidden = (anchor === 'bottom' || anchor === 'right') ? 'translate-y-2' : '-translate-y-2';
  const toast = document.createElement('div');
  toast.setAttribute('role', isError ? 'alert' : 'status');
  toast.className = `${badgeClass} text-xs px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2.5 pointer-events-auto transition-all duration-300 transform ${translateHidden} opacity-0 max-w-md`;
  toast.innerHTML = `<i data-lucide="${iconName}" class="w-4 h-4 shrink-0"></i><span class="leading-snug font-semibold">${msg}</span>`;
  container.appendChild(toast);
  if (window.lucide) lucide.createIcons();

  requestAnimationFrame(() => {
    toast.classList.remove(translateHidden, 'opacity-0');
    toast.classList.add('translate-y-0', 'opacity-100');
  });

  setTimeout(() => {
    toast.classList.remove('translate-y-0', 'opacity-100');
    toast.classList.add(translateHidden, 'opacity-0');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}
window.showToast = showToast;

// ============================================================================
// ATAJOS DE TECLADO (Esc cierra modales y popover, Tab focus-trap, +, -, 0)
// ============================================================================
function bindKeyboardShortcuts() {
  window.addEventListener('keydown', (e) => {
    const modalConfirm = document.getElementById('modal-confirm-action');
    const modalDeliverable = document.getElementById('modal-deliverable');
    const modalBranch = document.getElementById('modal-branch');
    const modalHta = document.getElementById('modal-hta-guide');
    const activeModal = (modalConfirm && !modalConfirm.classList.contains('hidden'))
      ? modalConfirm
      : ((modalDeliverable && !modalDeliverable.classList.contains('hidden'))
        ? modalDeliverable
        : ((modalBranch && !modalBranch.classList.contains('hidden'))
          ? modalBranch
          : ((modalHta && !modalHta.classList.contains('hidden')) ? modalHta : null)));

    // Focus Trap dentro del modal activo
    if (e.key === 'Tab' && activeModal) {
      const focusables = getFocusableElements(activeModal);
      if (focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }

    if (e.key === 'Escape') {
      if (modalConfirm && !modalConfirm.classList.contains('hidden')) {
        window.closeConfirmActionModal();
        return;
      }
      if (modalDeliverable && !modalDeliverable.classList.contains('hidden')) {
        window.closeDeliverableModal();
        return;
      }
      if (modalBranch && !modalBranch.classList.contains('hidden')) {
        window.BranchManager && window.BranchManager.closeBranchModal();
        return;
      }
      if (modalHta && !modalHta.classList.contains('hidden')) {
        window.closeHtaGuideModal();
        return;
      }
      if (dismissTaskPopover()) {
        return;
      }
    }

    // Atajo Alt+T: alternar Tipeo Demo (ON/OFF) incluso estando enfocado en el campo del chat
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 't' || e.key === 'T')) {
      e.preventDefault();
      if (window.Inspector && typeof Inspector.toggleDemoTyping === 'function') {
        Inspector.toggleDemoTyping();
      }
      return;
    }

    const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      GraphEngine.zoom(1.15);
    } else if (e.key === '-') {
      e.preventDefault();
      GraphEngine.zoom(0.85);
    } else if (e.key === '0') {
      e.preventDefault();
      GraphEngine.resetView();
    }
  });
}

// ============================================================================
// PANELES COLAPSABLES CON PESTAÑAS ANCLADAS AL BORDE Y AUTO-APERTURA INTELIGENTE
// ============================================================================
function syncLeftPanelEdgeUI() {
  const leftPanel = document.getElementById('left-chat-panel');
  const edgeBtn = document.getElementById('btn-edge-left-panel');
  if (!leftPanel || !edgeBtn) return;

  const isExpanded = !leftPanel.classList.contains('panel-collapsed-left');
  edgeBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
  const label = isExpanded ? 'Contraer chat de requerimientos' : 'Abrir chat de requerimientos';
  edgeBtn.setAttribute('aria-label', label);
  edgeBtn.title = label;
}

function syncRightPanelEdgeUI() {
  const rightPanel = document.getElementById('inspector-panel');
  const edgeBtn = document.getElementById('btn-edge-right-panel');
  if (!rightPanel || !edgeBtn) return;

  const isExpanded = !rightPanel.classList.contains('panel-collapsed-right');
  edgeBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
  const label = isExpanded ? 'Contraer inspector de nodo' : 'Abrir inspector de nodo';
  edgeBtn.setAttribute('aria-label', label);
  edgeBtn.title = label;
}

function syncPanelEdgeHandlesUI() {
  syncLeftPanelEdgeUI();
  syncRightPanelEdgeUI();
}
window.syncPanelEdgeHandlesUI = syncPanelEdgeHandlesUI;

window.expandLeftPanel = function() {
  const leftPanel = document.getElementById('left-chat-panel');
  if (!leftPanel) return false;

  const wasCollapsed = leftPanel.classList.contains('panel-collapsed-left');
  if (wasCollapsed) {
    leftPanel.classList.remove('panel-collapsed-left');
    syncLeftPanelEdgeUI();
    setTimeout(() => {
      if (window.GraphEngine) GraphEngine.renderMinimap();
    }, 260);
  }
  return wasCollapsed;
};

window.collapseLeftPanel = function() {
  const leftPanel = document.getElementById('left-chat-panel');
  if (!leftPanel) return false;

  const wasExpanded = !leftPanel.classList.contains('panel-collapsed-left');
  if (wasExpanded) {
    leftPanel.classList.add('panel-collapsed-left');
    syncLeftPanelEdgeUI();
    setTimeout(() => {
      if (window.GraphEngine) GraphEngine.renderMinimap();
    }, 260);
  }
  return wasExpanded;
};

window.toggleLeftPanel = function() {
  const leftPanel = document.getElementById('left-chat-panel');
  if (!leftPanel) return;

  leftPanel.classList.toggle('panel-collapsed-left');
  syncLeftPanelEdgeUI();

  setTimeout(() => {
    if (window.GraphEngine) GraphEngine.renderMinimap();
  }, 260);
};

window.expandRightPanel = function() {
  const rightPanel = document.getElementById('inspector-panel');
  if (!rightPanel) return false;

  const wasCollapsed = rightPanel.classList.contains('panel-collapsed-right');
  if (wasCollapsed) {
    rightPanel.classList.remove('panel-collapsed-right');
    syncRightPanelEdgeUI();
    setTimeout(() => {
      if (window.GraphEngine) GraphEngine.renderMinimap();
    }, 260);
  }
  return wasCollapsed;
};

window.collapseRightPanel = function() {
  const rightPanel = document.getElementById('inspector-panel');
  if (!rightPanel) return false;

  const wasExpanded = !rightPanel.classList.contains('panel-collapsed-right');
  if (wasExpanded) {
    rightPanel.classList.add('panel-collapsed-right');
    syncRightPanelEdgeUI();
    setTimeout(() => {
      if (window.GraphEngine) GraphEngine.renderMinimap();
    }, 260);
  }
  return wasExpanded;
};

window.toggleRightPanel = function() {
  const rightPanel = document.getElementById('inspector-panel');
  if (!rightPanel) return;

  rightPanel.classList.toggle('panel-collapsed-right');
  syncRightPanelEdgeUI();

  setTimeout(() => {
    if (window.GraphEngine) GraphEngine.renderMinimap();
  }, 260);
};

window.openLeftChatForStepOne = function() {
  window.expandLeftPanel();
  setTimeout(() => {
    const input = document.getElementById('input-req-chat');
    if (input) input.focus();
  }, 260);
};

window.toggleDesignerBar = function() {
  const bar = document.getElementById('designer-toolbar');
  const btn = document.getElementById('btn-toggle-designer-bar');
  const icon = document.getElementById('icon-toggle-designer-bar');
  if (!bar) return;

  const isCollapsed = bar.classList.toggle('is-collapsed');
  if (btn) btn.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');
  if (icon) icon.style.transform = isCollapsed ? 'rotate(180deg)' : 'rotate(0deg)';
  setTimeout(() => {
    if (window.GraphEngine) GraphEngine.renderMinimap();
  }, 80);
};

window.toggleCentralRibbon = function() {
  const ribbon = document.getElementById('central-decision-ribbon');
  const toggleBtn = document.getElementById('btn-toggle-central-ribbon');
  const toggleText = document.getElementById('central-ribbon-toggle-text');
  const chevron = document.getElementById('central-ribbon-chevron');
  if (!ribbon) return;

  const isCollapsed = ribbon.classList.toggle('is-collapsed');
  if (toggleText) toggleText.innerText = isCollapsed ? 'Desplegar' : 'Ocultar';
  if (chevron) chevron.style.transform = isCollapsed ? 'rotate(180deg)' : 'rotate(0deg)';
  if (toggleBtn) {
    toggleBtn.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');
    toggleBtn.setAttribute('aria-label', isCollapsed ? 'Desplegar controles de nodos y minimapa' : 'Ocultar controles de nodos y minimapa');
  }
  if (!isCollapsed) {
    setTimeout(() => {
      if (window.GraphEngine) GraphEngine.renderMinimap();
    }, 60);
  }
};

// ============================================================================
// MICRO-ANIMACIÓN TEMÁTICA DATAFORGE — MARTILLO FORJANDO (0.45s, 1 EJECUCIÓN)
// ============================================================================
window.triggerForgeEffect = function(targetElement, variant = 'node') {
  if (!targetElement) return;

  const opts = typeof variant === 'string' ? { variant } : (variant || {});
  const kind = opts.variant || 'node';
  const isPrompt = kind === 'prompt' || kind === 'redefine';
  const isLight = AppState.theme === 'light';

  const accentColor = opts.borderColor || opts.color || (isLight ? '#4338ca' : '#38bdf8');
  const sparkStroke = isLight ? '#0f172a' : '#ffffff';
  const hammerStroke = isLight ? '#0f172a' : '#f8fafc';
  const hammerHandle = isLight ? '#b45309' : '#fbbf24';

  const hexToRgba = (hex, alpha) => {
    const clean = String(hex || '').replace('#', '');
    if (clean.length === 6) {
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    return `rgba(99, 102, 241, ${alpha})`;
  };

  targetElement.style.setProperty('--forge-accent', accentColor);
  targetElement.style.setProperty('--forge-accent-glow', hexToRgba(accentColor, 0.38));
  targetElement.style.setProperty('--forge-spark-stroke', sparkStroke);

  // Respetar prefers-reduced-motion: reduce (resalte estático breve de borde de 300 ms)
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    targetElement.classList.remove('forge-reduced-highlight');
    void targetElement.offsetWidth;
    targetElement.classList.add('forge-reduced-highlight');
    setTimeout(() => {
      targetElement.classList.remove('forge-reduced-highlight');
    }, 300);
    return;
  }

  // Limpiar cualquier overlay previo antes de inyectar una sola ejecución limpia
  const existingFx = targetElement.querySelector('.dataforge-hammer-fx');
  if (existingFx) existingFx.remove();

  targetElement.classList.remove('forge-impact-pulse');
  void targetElement.offsetWidth;
  targetElement.classList.add('forge-impact-pulse');

  const fx = document.createElement('span');
  fx.className = `dataforge-hammer-fx ${isPrompt ? 'is-prompt' : 'is-node'}`;
  fx.setAttribute('aria-hidden', 'true');
  fx.innerHTML = `
    <svg class="forge-hammer-svg" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M14.5 9.5L5.5 18.5a1.5 1.5 0 0 0 2.12 2.12l9-9" stroke="${hammerStroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="${hammerHandle}" />
      <path d="M11.5 6.5l3-3 5.5 5.5-3 3a1.5 1.5 0 0 1-2.12 0l-3.38-3.38a1.5 1.5 0 0 1 0-2.12z" fill="${accentColor}" stroke="${hammerStroke}" stroke-width="1.8" stroke-linejoin="round" />
    </svg>
    <span class="forge-spark forge-spark-1"></span>
    <span class="forge-spark forge-spark-2"></span>
    <span class="forge-spark forge-spark-3"></span>
  `;

  targetElement.appendChild(fx);

  setTimeout(() => {
    if (fx.parentNode) fx.remove();
    targetElement.classList.remove('forge-impact-pulse');
  }, 480);
};

window.toggleFullScreen = function() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().then(() => {
      setTimeout(() => {
        if (window.GraphEngine) GraphEngine.renderMinimap();
      }, 200);
    }).catch(() => {
      showToast('No se pudo activar pantalla completa en este navegador.', 'warning', 'bottom');
    });
  } else {
    document.exitFullscreen().then(() => {
      setTimeout(() => {
        if (window.GraphEngine) GraphEngine.renderMinimap();
      }, 200);
    }).catch(() => {});
  }
};

function getFallbackDataset() {
  return {
    project: 'DataForge — Diseño de Plataforma de Pipeline Big Data',
    scenarios: [
      {
        id: 'lab-bigdata-pipeline',
        title: 'Diseño de Plataforma de Pipeline de Datos (Streaming + Batch + HDFS)',
        problem_statement: 'Diseñar la arquitectura, componentes y configuraciones de una plataforma distribuida de datos con múltiples productores y consumidores, un framework de streaming, almacenamiento en HDFS y resultados de análisis tanto en tiempo real como en batch (trabajo en equipo de hasta 5 estudiantes).',
        evaluation_criteria: [
          'Procesamiento y almacenamiento distribuido',
          'Resultados en tiempo real',
          'Resultados en batch',
          'Configuraciones e implementación'
        ],
        isStepwise: true,
        nodes: [
          {
            id: '01', stepNumber: 1, depth: 0, type: 'requirement_spec',
            label: '01 | Productores Múltiples (Ingesta)', shortTitle: '01 | Productores',
            rubricBadge: 'Rúbrica: Ingesta concurrente y distribución inicial',
            summary: 'Múltiples productores concurrentes (sensores + logs) enviando eventos JSON/Avro en paralelo.',
            assumptions: ['2+ productores independientes en paralelo', 'Formato JSON/Avro con clave de partición'],
            codeSpec: "producer.send('eventos-plataforma', key=device_id, value=evento)",
            userPrompt: 'Necesito iniciar la ingesta con un script secuencial simple que envíe eventos.',
            aiProposal: 'Propuse el Nodo 01 (Productores Múltiples) con envío concurrente y clave de partición.'
          },
          {
            id: '02', stepNumber: 2, depth: 1, type: 'architecture_solution',
            label: '02 | Apache Kafka (Framework de Streaming)', shortTitle: '02 | Apache Kafka',
            rubricBadge: 'Rúbrica: Framework de streaming y desacople multi-consumidor',
            summary: 'Broker distribuido con ≥ 3 particiones y 2 grupos de consumidores (cg-realtime y cg-hdfs-sink).',
            assumptions: ['Tópico con ≥ 3 particiones', '2 consumer_groups: cg-realtime y cg-hdfs-sink'],
            codeSpec: 'kafka-topics.sh --create --topic eventos-plataforma --partitions 3',
            userPrompt: 'Quiero conectar los productores usando Kafka con 1 sola partición y 1 consumidor.',
            aiProposal: 'Añadí el Nodo 02 (Apache Kafka) con ≥ 3 particiones y 2 consumer_groups independientes.'
          },
          {
            id: '03', stepNumber: 3, depth: 2, type: 'architecture_solution',
            label: '03 | Almacenamiento Distribuido (HDFS)', shortTitle: '03 | HDFS',
            rubricBadge: 'Rúbrica: Procesamiento y almacenamiento distribuido',
            summary: 'Consumidor de ingesta hacia HDFS con bloques de 128 MB, replicación x3 y Parquet por fecha.',
            assumptions: ['dfs.replication = 3', 'Bloque 128 MB y Parquet en /data/raw/fecha=YYYY-MM-DD/'],
            codeSpec: 'hdfs dfs -mkdir -p /data/raw',
            userPrompt: 'Quiero guardar los datos históricos en archivos CSV sueltos en disco local.',
            aiProposal: 'Incorporé el Nodo 03 (HDFS) con replicación x3 y Parquet particionado por fecha.'
          },
          {
            id: '04', stepNumber: 4, depth: 2, type: 'architecture_solution',
            label: '04 | Análisis en Tiempo Real (Spark Streaming)', shortTitle: '04 | Tiempo Real',
            rubricBadge: 'Rúbrica: Resultados en tiempo real',
            summary: 'Consumidor distribuido desde Kafka con ventanas de 5–10 s y watermark para alertas en vivo.',
            assumptions: ['Ventana deslizante 5–10 s', 'Watermark para datos tardíos y alertas en vivo'],
            codeSpec: "rt_df.withWatermark('ts', '10 seconds').groupBy(window('ts', '5 seconds')).count()",
            userPrompt: 'Para tiempo real quiero consultar la base de datos cada segundo.',
            aiProposal: 'Añadí el Nodo 04 (Spark Structured Streaming) en la rama superior desde Kafka.'
          },
          {
            id: '05', stepNumber: 5, depth: 3, type: 'benchmark_milestone',
            label: '05 | Análisis en Batch (Apache Spark Batch)', shortTitle: '05 | Spark Batch',
            rubricBadge: 'Rúbrica: Resultados en batch y configuraciones',
            summary: 'Procesamiento distribuido periódico leyendo bloques de HDFS para reportes consolidados.',
            assumptions: ['Lectura directa hdfs://namenode:9000/data/raw/', 'Particiones balanceadas para reportes'],
            codeSpec: "spark.read.parquet('hdfs://namenode:9000/data/raw/').groupBy('fecha').count()",
            userPrompt: 'Para reportes históricos quiero descargar todo y usar Pandas en 1 PC.',
            aiProposal: 'Completé la plataforma con el Nodo 05 (Spark Batch) leyendo directo desde HDFS.'
          }
        ],
        edges: [
          { source: '01', target: '02', type: 'derivation', label: 'Eventos JSON' },
          { source: '02', target: '04', type: 'derivation', label: 'cg-realtime' },
          { source: '02', target: '03', type: 'derivation', label: 'cg-hdfs-sink' },
          { source: '03', target: '05', type: 'derivation', label: 'Bloques HDFS' }
        ]
      }
    ]
  };
}
