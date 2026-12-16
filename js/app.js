/**
 * DATAFORGE — Coordinador Principal (Chat Conversacional IA + Panel Lateral de Artefacto)
 * Carga data/bigdata_architectures.json, gestiona tema Claro/Oscuro WCAG AA, panel lateral
 * colapsable de artefacto visual, exportación PNG/SVG + Código/Guía y barra evaluador HTA.
 */

let _pendingConfirmCallback = null;
let _lastFocusedBeforeModal = null;
let _activeToastTimer = null;
let _artifactPeekTimer = null;
let _isArtifactPeeking = false;
window.isArtifactUserPinned = true;
const ARTIFACT_PEEK_DURATION_MS = 3500;

if (typeof window.isEvalWaitingStart !== 'function') {
  window.isEvalWaitingStart = function() {
    if (window.__DATAFORGE_EVAL_STARTED__) return false;
    try {
      const params = new URLSearchParams(window.location.search || '');
      const ev = params.get('eval');
      if (ev === '1' || ev === 'true') return true;
    } catch (_) {}
    return Boolean(window.UXTelemetry && window.UXTelemetry.isEvalEnabled && !window.UXTelemetry.sessionStarted);
  };
}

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
    console.warn('Carga remota fallida, usando respaldo local:', err);
    AppState.dataset = getFallbackDataset();
  }

  AppState.subscribe((event, payload) => {
    if (event === 'scenario_changed') {
      updateScenarioHeaderUI(payload);
      updateFreeModeButtonUI();
      updateDeliverableButtonCTA();
      updateDesignerRequirementsBar();
      openArtifactPanel({ pin: true });
    } else if (event === 'mode_changed') {
      updateFreeModeButtonUI();
      if (payload && payload.isFreeMode) openArtifactPanel();
    } else if (event === 'theme_changed') {
      syncThemeToggleButton(payload);
    }
  });

  AppState.loadScenario('lab-bigdata-pipeline');
  StepwiseWorkbench.init();

  if (window.isEvalWaitingStart()) {
    const ta = document.getElementById('chat-input');
    if (ta) {
      ta.value = '';
      ta.disabled = true;
    }
    const btnSend = document.getElementById('btn-chat-send');
    if (btnSend) btnSend.disabled = true;
    const hud = document.getElementById('ux-telemetry-hud');
    if (hud) {
      hud.classList.remove('is-active');
      hud.style.display = 'none';
    }
  }

  syncArtifactEdgeUI();
  bindArtifactPanelPinInteractions();
  bindTaskPopoverControls();
  bindBranchControls();
  bindDeliverableControls();
  bindDesignerDemoToggle();
  bindKeyboardShortcuts();

  if (window.lucide) lucide.createIcons();
});

// ============================================================================
// TEMA DUAL: MODO CLARO / MODO OSCURO
// ============================================================================
function syncThemeToggleButton(mode) {
  const isLight = mode === 'light';
  const btn = document.getElementById('btn-toggle-theme');
  if (btn) {
    btn.setAttribute('aria-pressed', isLight ? 'true' : 'false');
    btn.title = isLight ? 'Cambiar a Modo Oscuro' : 'Cambiar a Modo Claro';
    const iconName = isLight ? 'moon' : 'sun';
    const iconColor = isLight ? 'text-brand-600' : 'text-amber-400';
    const textLabel = isLight ? 'Oscuro' : 'Claro';
    btn.innerHTML = `<i data-lucide="${iconName}" class="w-3.5 h-3.5 ${iconColor}" id="icon-theme-mode"></i><span id="label-theme-mode" class="hidden md:inline">${textLabel}</span>`;
  }
  if (window.lucide) lucide.createIcons();
}

function applyThemeUI(mode, notifyState = true) {
  const isLight = mode === 'light';
  document.body.classList.toggle('theme-light', isLight);
  document.body.classList.toggle('theme-dark', !isLight);
  AppState.theme = isLight ? 'light' : 'dark';
  syncThemeToggleButton(AppState.theme);
  if (notifyState) AppState.setTheme(AppState.theme);
}

window.toggleTheme = function() {
  applyThemeUI(AppState.theme === 'light' ? 'dark' : 'light', true);
};

// ============================================================================
// PANEL LATERAL DERECHO: ARTEFACTO VISUAL (AUTO-PEEK 3.5 S vs. APERTURA FIJA)
// ============================================================================
function clearArtifactPeekTimer() {
  if (_artifactPeekTimer) {
    clearTimeout(_artifactPeekTimer);
    _artifactPeekTimer = null;
  }
  _isArtifactPeeking = false;
}

window.isArtifactPanelExpanded = function() {
  const panel = document.getElementById('artifact-panel');
  return Boolean(panel && !panel.classList.contains('panel-collapsed-right'));
};

window.isArtifactPanelPeeking = function() {
  return Boolean(_isArtifactPeeking && !window.isArtifactUserPinned);
};

window.pinArtifactPanelIfPeeking = function() {
  if (!_isArtifactPeeking || window.isArtifactUserPinned) return false;
  clearArtifactPeekTimer();
  window.isArtifactUserPinned = true;
  syncArtifactEdgeUI();
  return true;
};

function bindArtifactPanelPinInteractions() {
  const panel = document.getElementById('artifact-panel');
  if (!panel || panel.dataset.pinListenersBound === 'true') return;
  panel.dataset.pinListenersBound = 'true';

  const clip = panel.querySelector('.artifact-panel-clip') || panel;
  const promoteOnInteract = (e) => {
    if (e.target && e.target.closest && e.target.closest('#btn-edge-artifact')) return;
    window.pinArtifactPanelIfPeeking();
  };

  clip.addEventListener('pointerdown', promoteOnInteract, true);
  clip.addEventListener('click', promoteOnInteract, true);
  clip.addEventListener('keydown', promoteOnInteract, true);
}

function syncArtifactEdgeUI() {
  const panel = document.getElementById('artifact-panel');
  const edgeBtn = document.getElementById('btn-edge-artifact');
  const topBtn = document.getElementById('btn-toggle-artifact-header');
  const collapsedLoadPill = document.getElementById('header-collapsed-load-pill');
  if (!panel) return;

  const isExpanded = !panel.classList.contains('panel-collapsed-right');
  const isPeeking = Boolean(isExpanded && _isArtifactPeeking && !window.isArtifactUserPinned);
  panel.dataset.artifactPinned = window.isArtifactUserPinned ? 'true' : 'false';
  panel.dataset.artifactPeeking = isPeeking ? 'true' : 'false';
  document.body.classList.toggle('is-artifact-expanded', isExpanded);

  const label = isPeeking
    ? 'Fijar mapa del pipeline abierto'
    : (isExpanded ? 'Contraer mapa del pipeline' : 'Abrir mapa del pipeline');
  if (edgeBtn) {
    edgeBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
    edgeBtn.setAttribute('aria-label', label);
    edgeBtn.title = label;
  }
  if (topBtn) {
    topBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
  }
  if (collapsedLoadPill) {
    collapsedLoadPill.classList.toggle('hidden', isExpanded);
  }
  if (window.ArtifactRenderer && typeof ArtifactRenderer.syncPinIndicator === 'function') {
    ArtifactRenderer.syncPinIndicator();
  }
}

window.toggleArtifactPanel = function() {
  const panel = document.getElementById('artifact-panel');
  if (!panel) return;

  const isCollapsed = panel.classList.contains('panel-collapsed-right');
  if (isCollapsed) {
    // Apertura manual persistente
    clearArtifactPeekTimer();
    window.isArtifactUserPinned = true;
    panel.classList.remove('panel-collapsed-right');
    syncArtifactEdgeUI();
    return;
  }

  // Si estaba en auto-peek temporal (3.5 s), pulsar la pestaña o botón lo fija abierto
  if (_isArtifactPeeking && !window.isArtifactUserPinned) {
    clearArtifactPeekTimer();
    window.isArtifactUserPinned = true;
    syncArtifactEdgeUI();
    return;
  }

  // Cierre manual explícito
  clearArtifactPeekTimer();
  window.isArtifactUserPinned = false;
  panel.classList.add('panel-collapsed-right');
  syncArtifactEdgeUI();
};

window.openArtifactPanel = function(options = {}) {
  if (window.isEvalWaitingStart && window.isEvalWaitingStart()) return;
  const panel = document.getElementById('artifact-panel');
  if (!panel) return;
  const shouldPin = options && options.pin === false ? false : true;
  clearArtifactPeekTimer();
  if (shouldPin) {
    window.isArtifactUserPinned = true;
  }
  panel.classList.remove('panel-collapsed-right');
  syncArtifactEdgeUI();
};

window.peekArtifactPanel = function(durationMs = ARTIFACT_PEEK_DURATION_MS) {
  if (window.isEvalWaitingStart && window.isEvalWaitingStart()) return;
  const panel = document.getElementById('artifact-panel');
  if (!panel) return;

  // Si el usuario abrió manualmente el panel, respetar siempre su estado fijo abierto
  if (window.isArtifactUserPinned) {
    clearArtifactPeekTimer();
    panel.classList.remove('panel-collapsed-right');
    syncArtifactEdgeUI();
    return;
  }

  clearArtifactPeekTimer();
  _isArtifactPeeking = true;
  panel.classList.remove('panel-collapsed-right');
  syncArtifactEdgeUI();

  const waitMs = Math.max(500, Number(durationMs) || ARTIFACT_PEEK_DURATION_MS);
  _artifactPeekTimer = setTimeout(() => {
    _artifactPeekTimer = null;
    _isArtifactPeeking = false;
    if (window.isArtifactUserPinned) {
      syncArtifactEdgeUI();
      return;
    }
    const livePanel = document.getElementById('artifact-panel');
    if (livePanel) {
      livePanel.classList.add('panel-collapsed-right');
      syncArtifactEdgeUI();
    }
  }, waitMs);
};

function collapseArtifactPanel(options = {}) {
  const panel = document.getElementById('artifact-panel');
  if (!panel) return;
  const clearPin = options && options.clearPin === false ? false : true;
  clearArtifactPeekTimer();
  if (clearPin) {
    window.isArtifactUserPinned = false;
  }
  panel.classList.add('panel-collapsed-right');
  syncArtifactEdgeUI();
}
window.collapseArtifactPanel = collapseArtifactPanel;

window.openArtifactZoomModal = function() {
  const host = document.getElementById('artifact-zoom-svg-host');
  if (host && window.ArtifactRenderer) {
    host.innerHTML = ArtifactRenderer.buildSvgMarkup({ svgId: 'artifact-zoom-svg', interactive: false, forExport: true });
  }
  window.openAccessibleModal('modal-artifact-zoom');
};

window.closeArtifactZoomModal = function() {
  window.closeAccessibleModal('modal-artifact-zoom');
};

window.openConsignaImageModal = function() {
  window.openAccessibleModal('modal-consigna-image');
};

window.closeConsignaImageModal = function() {
  window.closeAccessibleModal('modal-consigna-image');
};

// ============================================================================
// POPOVER DE CONSIGNA EN HEADER (CLICK, HOVER, FOCUS, ESCAPE SC 1.4.13)
// ============================================================================
function bindTaskPopoverControls() {
  const wrapper = document.getElementById('header-task-wrapper');
  const trigger = document.getElementById('header-task-trigger');
  if (!wrapper || !trigger) return;

  const setExpanded = (s) => trigger.setAttribute('aria-expanded', s ? 'true' : 'false');

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    wrapper.classList.remove('is-dismissed');
    setExpanded(wrapper.classList.toggle('is-open'));
  });
  wrapper.addEventListener('mouseenter', () => { wrapper.classList.remove('is-dismissed'); setExpanded(true); });
  wrapper.addEventListener('mouseleave', () => { if (!wrapper.classList.contains('is-open')) setExpanded(false); });
  wrapper.addEventListener('focusin', () => { wrapper.classList.remove('is-dismissed'); setExpanded(true); });
  wrapper.addEventListener('focusout', (e) => { if (!wrapper.contains(e.relatedTarget) && !wrapper.classList.contains('is-open')) setExpanded(false); });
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
  if (wrapper.classList.contains('is-open') || wrapper.matches(':hover') || wrapper.matches(':focus-within')) {
    wrapper.classList.remove('is-open');
    wrapper.classList.add('is-dismissed');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
    return true;
  }
  return false;
}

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
  if (topicEl) topicEl.innerText = scenario.problem_statement || scenario.topic || '';
  if (criteriaEl && Array.isArray(scenario.evaluation_criteria)) {
    criteriaEl.innerHTML = scenario.evaluation_criteria.map(crit => `
      <span class="text-xs font-mono px-2 py-0.5 rounded badge-brand">${crit}</span>
    `).join('');
  }
}

// ============================================================================
// BARRA COLAPSABLE DE EVALUADOR / DISEÑADOR (HTA + PLANES 1.1–3.4)
// ============================================================================
window.toggleDesignerBar = function() {
  const bar = document.getElementById('designer-toolbar');
  const btn = document.getElementById('btn-toggle-designer-bar');
  const icon = document.getElementById('icon-toggle-designer-bar');
  if (!bar) return;

  const isCollapsed = bar.classList.toggle('is-collapsed');
  if (btn) btn.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');
  if (icon) icon.style.transform = isCollapsed ? 'rotate(180deg)' : 'rotate(0deg)';
};

function updateDesignerRequirementsBar() {
  const counterEl = document.getElementById('designer-reqs-counter');
  const pillsEl = document.getElementById('consigna-requirements-pills');
  const planEl = document.getElementById('designer-hta-plan-live');
  if (!counterEl && !pillsEl && !planEl) return;

  const reqs = AppState.getMandatoryRequirementsStatus();
  const doneCount = reqs.filter(r => r.done).length;

  if (counterEl) {
    counterEl.innerText = `Requisitos: ${doneCount}/${reqs.length}`;
    counterEl.className = doneCount === reqs.length
      ? 'text-xs font-mono font-bold px-2 py-0.5 rounded badge-success shrink-0'
      : 'text-xs font-mono font-bold px-2 py-0.5 rounded badge-brand shrink-0';
  }
  if (planEl) {
    planEl.innerText = AppState.getActiveHtaPlanLabel();
  }
  if (pillsEl) {
    pillsEl.innerHTML = reqs.map(r => {
      const cls = r.done ? 'badge-success' : (r.partial ? 'badge-warn' : 'surface-2 theme-text-secondary border theme-border');
      const icon = r.done ? '✓' : (r.partial ? '◐' : '○');
      return `<span class="text-xs font-mono px-2 py-0.5 rounded ${cls}" title="${r.fullText}">${icon} ${r.shortLabel}</span>`;
    }).join('');
  }
}
window.updateDesignerRequirementsBar = updateDesignerRequirementsBar;

function updateFreeModeButtonUI() {
  const btnEl = document.getElementById('btn-toggle-freemode');
  if (!btnEl) return;
  btnEl.innerHTML = AppState.isFreeMode
    ? `<i data-lucide="unlock" class="w-3.5 h-3.5 text-emerald-500"></i><span id="btn-freemode-label">Modo: Libre</span>`
    : `<i data-lucide="lock" class="w-3.5 h-3.5 text-sky-500"></i><span id="btn-freemode-label">Modo: Guiado</span>`;
  if (window.lucide) lucide.createIcons();
}

function bindDesignerDemoToggle() {
  const btn = document.getElementById('btn-toggle-demo-typing');
  if (btn) btn.addEventListener('click', () => StepwiseWorkbench.toggleDemoTyping());
}

// ============================================================================
// FORMULARIO DE RAMAS Y EXPORTAR CTA
// ============================================================================
function bindBranchControls() {
  // La creación de ramas usa ahora el popover inline contextual (BranchManager.openBranchPopover)
}

function updateDeliverableButtonCTA() {
  const btn = document.getElementById('btn-open-deliverable');
  if (!btn) return;
  const isComplete = AppState.getVerifiedCount() >= AppState.getTotalStages();
  btn.className = isComplete ? 'btn-primary px-3 py-1.5 text-xs shadow-sm shrink-0' : 'btn-secondary px-3 py-1.5 text-xs shrink-0';
}
window.updateDeliverableButtonCTA = updateDeliverableButtonCTA;

// ============================================================================
// MODALES ACCESIBLES (FOCUS TRAP + ESCAPE + RESTAURACIÓN DE FOCO)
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

window.openAccessibleModal = function(modalId, focusElId = null) {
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

function openConfirmActionModal({
  title = 'Confirmar acción',
  description = '¿Deseas continuar?',
  cancelLabel = 'Cancelar',
  acceptLabel = 'Confirmar',
  acceptClass = 'btn-danger',
  badgeClass = 'badge-warn',
  iconName = 'alert-triangle',
  onConfirm
} = {}) {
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
  window.openAccessibleModal('modal-confirm-action');
}
window.openConfirmActionModal = openConfirmActionModal;

window.closeConfirmActionModal = function() {
  _pendingConfirmCallback = null;
  window.closeAccessibleModal('modal-confirm-action');
};

window.executeConfirmAction = function() {
  const cb = _pendingConfirmCallback;
  window.closeConfirmActionModal();
  if (typeof cb === 'function') cb();
};

window.openConfirmValidateAllModal = function() {
  openConfirmActionModal({
    title: 'Validar las 5 etapas automáticamente',
    description: 'Se desbloquearán y verificarán las 5 etapas del pipeline en el chat y se completará el artefacto visual lateral.',
    cancelLabel: 'Seguir paso a paso',
    acceptLabel: 'Sí, validar las 5 etapas',
    acceptClass: 'btn-primary',
    badgeClass: 'badge-brand',
    iconName: 'check-check',
    onConfirm: () => AppState.verifyAllStagesNow()
  });
};

window.openConfirmResetPipelineModal = function() {
  openConfirmActionModal({
    title: 'Reiniciar conversación y mapa',
    description: 'Se reiniciará el hilo del chat, las etapas verificadas y las hipótesis para comenzar desde 0/5.',
    cancelLabel: 'Conservar avance',
    acceptLabel: 'Sí, reiniciar todo',
    acceptClass: 'btn-danger',
    badgeClass: 'badge-error',
    iconName: 'trash-2',
    onConfirm: () => AppState.resetAllPipeline()
  });
};

// ============================================================================
// EXPORTACIÓN: ARTEFACTO PNG/SVG + CÓDIGO CONSOLIDADO + GUÍA DEL EQUIPO
// ============================================================================
function triggerTextDownload(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function bindDeliverableControls() {
  const btnBundle = document.getElementById('btn-download-code-bundle');
  if (btnBundle) {
    btnBundle.onclick = () => {
      triggerTextDownload('dataforge_pipeline_completo.py', AppState.getConsolidatedCodeBundle(), 'text/x-python;charset=utf-8');
      showToast('Código consolidado descargado (dataforge_pipeline_completo.py).', 'success');
    };
  }
  const btnMd = document.getElementById('btn-download-markdown-guide');
  if (btnMd) {
    btnMd.onclick = () => {
      triggerTextDownload('DATAFORGE_Codigo_y_Guia_Equipo.md', AppState.getConsolidatedMarkdownGuide(), 'text/markdown;charset=utf-8');
      showToast('Guía y código descargados (DATAFORGE_Codigo_y_Guia_Equipo.md).', 'success');
    };
  }
  const btnCopy = document.getElementById('btn-copy-deliverable-guide');
  if (btnCopy) {
    btnCopy.onclick = () => {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(AppState.getConsolidatedMarkdownGuide()).then(() => {
          showToast('Código y guía copiados al portapapeles.', 'success');
        }).catch(() => {});
      }
    };
  }
  const btnCopyMaster = document.getElementById('btn-copy-master-prompt');
  if (btnCopyMaster) {
    btnCopyMaster.onclick = () => {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(AppState.getMasterProjectPrompt()).then(() => {
          showToast('Prompt Maestro Final copiado al portapapeles.', 'success');
        }).catch(() => {});
      }
    };
  }
  const btnDownloadMaster = document.getElementById('btn-download-master-prompt');
  if (btnDownloadMaster) {
    btnDownloadMaster.onclick = () => {
      triggerTextDownload('DATAFORGE_Prompt_Maestro_Final.md', AppState.getMasterProjectPrompt(), 'text/markdown;charset=utf-8');
      showToast('Prompt Maestro Final descargado (DATAFORGE_Prompt_Maestro_Final.md).', 'success');
    };
  }
  const btnSvg = document.getElementById('btn-export-artifact-svg');
  if (btnSvg) btnSvg.onclick = () => ArtifactRenderer.downloadImage('svg');
  const btnPng = document.getElementById('btn-export-artifact-png');
  if (btnPng) btnPng.onclick = () => ArtifactRenderer.downloadImage('png');
}

let _currentPromptModalStageId = '01';

function renderStagePromptModalContent(stageId) {
  const targetId = CodeTemplates.STAGE_ORDER.includes(stageId) ? stageId : '01';
  _currentPromptModalStageId = targetId;
  const st = AppState.getEffectiveStage(targetId) || AppState.stages[targetId];

  const titleEl = document.getElementById('stage-prompt-title');
  const subEl = document.getElementById('stage-prompt-subtitle');
  const textEl = document.getElementById('stage-prompt-text');
  const switcherEl = document.getElementById('stage-prompt-switcher');

  if (titleEl && st) titleEl.innerText = `Prompt IA — Etapa ${targetId}: ${st.railTitle}`;
  if (subEl && st) subEl.innerText = `Archivo objetivo: ${st.filename} · Consumo directo para otra IA (solo esta fase).`;
  if (textEl) textEl.innerText = AppState.getStageAIPrompt(targetId);

  if (switcherEl) {
    switcherEl.innerHTML = CodeTemplates.STAGE_ORDER.map(id => {
      const itemSt = AppState.stages[id];
      const active = id === targetId;
      return `
        <button
          type="button"
          data-prompt-switch-stage="${id}"
          class="${active ? 'btn-brand' : 'btn-secondary'} px-2.5 py-1 text-xs font-mono"
        >
          ${id}${itemSt ? ` · ${itemSt.railTitle.split(' ')[0]}` : ''}
        </button>
      `;
    }).join('');
    switcherEl.querySelectorAll('[data-prompt-switch-stage]').forEach(btn => {
      btn.addEventListener('click', () => {
        renderStagePromptModalContent(btn.getAttribute('data-prompt-switch-stage'));
      });
    });
  }

  const copyBtn = document.getElementById('btn-copy-stage-prompt');
  if (copyBtn) {
    copyBtn.onclick = () => {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(AppState.getStageAIPrompt(_currentPromptModalStageId)).then(() => {
          showToast(`Prompt de Etapa ${_currentPromptModalStageId} copiado al portapapeles.`, 'success');
        }).catch(() => {});
      }
    };
  }

  const dlBtn = document.getElementById('btn-download-stage-prompt');
  if (dlBtn) {
    dlBtn.onclick = () => {
      const id = _currentPromptModalStageId;
      triggerTextDownload(`DATAFORGE_Prompt_Etapa_${id}.md`, AppState.getStageAIPrompt(id), 'text/markdown;charset=utf-8');
      showToast(`Prompt de Etapa ${id} descargado (DATAFORGE_Prompt_Etapa_${id}.md).`, 'success');
    };
  }
}

window.openStagePromptModal = function(stageId = '01') {
  renderStagePromptModalContent(stageId);
  window.openAccessibleModal('modal-stage-prompt', 'btn-copy-stage-prompt');
};

window.closeStagePromptModal = function() {
  window.closeAccessibleModal('modal-stage-prompt');
};

window.openDeliverableModal = function(focusSection = null) {
  const verified = AppState.getVerifiedCount();
  const total = AppState.getTotalStages();
  const configLabel = AppState.getActiveConfigSummaryLabel ? AppState.getActiveConfigSummaryLabel() : 'Configuración Base';

  const subtitle = document.getElementById('deliverable-branch-subtitle');
  if (subtitle) subtitle.innerText = `${configLabel} · ${verified}/${total} etapas verificadas`;

  const warn = document.getElementById('deliverable-warning-banner');
  const warnTxt = document.getElementById('deliverable-warning-text');
  if (warn && warnTxt) {
    if (verified < total) {
      warnTxt.innerText = `Tienes ${verified} de ${total} etapas verificadas. Puedes completar las pendientes o descargar el avance actual.`;
      warn.classList.remove('hidden');
    } else {
      warn.classList.add('hidden');
    }
  }

  const previewSvg = document.getElementById('deliverable-artifact-preview');
  if (previewSvg && window.ArtifactRenderer) {
    previewSvg.innerHTML = ArtifactRenderer.buildSvgMarkup({ svgId: 'deliverable-preview-svg', interactive: false, forExport: true });
  }

  const codeBox = document.getElementById('deliverable-code-text');
  if (codeBox) codeBox.innerText = AppState.getConsolidatedCodeBundle();

  const guideBox = document.getElementById('deliverable-guide-text');
  if (guideBox) guideBox.innerText = AppState.getConsolidatedMarkdownGuide();

  const masterBox = document.getElementById('deliverable-master-prompt-text');
  if (masterBox) masterBox.innerText = AppState.getMasterProjectPrompt();

  const stageBtns = document.getElementById('deliverable-stage-downloads');
  if (stageBtns) {
    stageBtns.innerHTML = CodeTemplates.STAGE_ORDER.map(id => {
      const st = AppState.stages[id];
      return `
        <button type="button" data-download-stage="${id}" class="btn-secondary px-2.5 py-1 text-xs font-mono">
          <i data-lucide="file-code-2" class="w-3.5 h-3.5 text-brand-500"></i>
          <span>${st.filename}</span>
        </button>
      `;
    }).join('');
    stageBtns.querySelectorAll('[data-download-stage]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sId = btn.getAttribute('data-download-stage');
        const st = AppState.stages[sId];
        triggerTextDownload(st.filename, AppState.getStageCodeText(sId));
        showToast(`Archivo ${st.filename} descargado.`, 'success');
      });
    });
  }

  window.openAccessibleModal('modal-deliverable');
  if (focusSection === 'master-prompt') {
    setTimeout(() => {
      const sec = document.getElementById('deliverable-master-prompt-section');
      if (sec && typeof sec.scrollIntoView === 'function') {
        sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  }
};

window.closeDeliverableModal = function() {
  window.closeAccessibleModal('modal-deliverable');
};

// ============================================================================
// MODAL ÁRBOL HTA COMPLETO (SOLO designer.html)
// ============================================================================
window.openHtaGuideModal = function() {
  const body = document.getElementById('modal-hta-body');
  if (!body) return;

  const ds = AppState.dataset || {};
  const up = ds.user_profile || {
    group: 'Estudiantes novatos en arquitectura de datos y Cloud (Prioridad 1)',
    demographics: '19 a 25 años · Pregrado Ciencia de la Computación (UNSA, Arequipa)',
    cognitive_challenge: 'Alta carga mental al traducir requerimientos textuales a una arquitectura distribuida.'
  };
  const oc = ds.official_consigna || {};
  const reqStatuses = AppState.getMandatoryRequirementsStatus();

  const tasksMapped = [
    {
      accent: '#38bdf8',
      title: 'Tarea 1: Estructurar y verificar la arquitectura (Plan 1.1 – Plan 1.4)',
      plan: 'Plan 1.2: 01 (Ingesta) → 02 (Kafka) → [03 HDFS ∥ 04 Tiempo Real en cualquier orden] → 05 (Spark Batch).',
      items: [
        { code: 'Plan 1.1', label: 'Extraer requisitos y criterios del enunciado', mode: 'Organización visual Gestalt', modeCls: 'badge-brand', zone: 'Popover Header + Eje Vertical' },
        { code: 'Plan 1.2', label: 'Formular intención, revisar asunciones troncales y verificar código', mode: 'Acción directa', modeCls: 'badge-success', zone: 'Sección de Fase + Compositor' },
        { code: 'Plan 1.3', label: 'Enlazar flujo Lambda (03 ∥ 04) y orientar ante saltos inválidos', mode: 'Automatización del sistema', modeCls: 'badge-warn', zone: 'Artefacto SVG + Aviso Efímero' },
        { code: 'Plan 1.4', label: 'Consolidar y exportar Artefacto PNG/SVG + Código + Guía ≤ 5', mode: 'Acción directa', modeCls: 'badge-success', zone: 'Artefacto Final + Exportar' }
      ]
    },
    {
      accent: '#fb923c',
      title: 'Tarea 2: Probar carga global, refinar y propagar cambios (Plan 2.1 – Plan 2.4)',
      plan: 'Plan 2: Aislar fase (2.1) → Carga global 1k–15k (2.2) → Ajustar parámetro / Refinar prompt (2.3) → Auto-sincronizar o Restablecer (2.4).',
      items: [
        { code: 'Plan 2.1', label: 'Ubicar fase desde el mapa, leer código y preguntar en contexto', mode: 'Organización visual Gestalt', modeCls: 'badge-brand', zone: 'Mapa SVG + Preguntar Anidado' },
        { code: 'Plan 2.2', label: 'Evaluar 1k–15k ev/s en todo el pipeline y resaltar cuellos de botella', mode: 'Automatización del sistema', modeCls: 'badge-warn', zone: 'Carga Global en Artefacto' },
        { code: 'Plan 2.3', label: 'Editar asunción (flash 450 ms) o Refinar prompt (Antes vs. Ideal)', mode: 'Acción directa', modeCls: 'badge-success', zone: 'Asunciones Progresivas + Código' },
        { code: 'Plan 2.4', label: 'Auto-sincronizar compatibles o sincronizar conflictos / Restablecer', mode: 'Automatización del sistema', modeCls: 'badge-warn', zone: 'Propagación + Restablecer' }
      ]
    },
    {
      accent: '#10b981',
      title: 'Exploración no destructiva · Split Card local (1 hipótesis)',
      plan: 'Plan 2.3–2.4: Bifurcar etapa en 1 clic → Vista lado a lado (Base vs. 1 Hipótesis) con salud de carga en vivo → Adoptar hipótesis (Deshacer 5 s) o Descartar.',
      items: [
        { code: 'Plan 2.3', label: 'Abrir o reemplazar 1 hipótesis local lado a lado con diff automático', mode: 'Organización visual Gestalt', modeCls: 'badge-brand', zone: 'Split Card local + Artefacto' },
        { code: 'Plan 2.4', label: 'Adoptar hipótesis con Deshacer efímero (5 s) o Descartar en 1 clic', mode: 'Acción directa', modeCls: 'badge-success', zone: 'Columna Hipótesis + Aviso 5 s' }
      ]
    }
  ];

  body.innerHTML = `
    <section class="p-4 rounded-xl surface-2 border theme-border space-y-2 border-l-4 border-l-brand-500">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <h3 class="text-sm font-bold theme-text-primary">1. Usuario Objetivo — ${up.group}</h3>
        <span class="px-2 py-0.5 rounded badge-brand font-mono font-bold text-xs">${up.demographics}</span>
      </div>
      <p class="text-xs theme-text-secondary leading-relaxed"><strong class="theme-text-primary">Desafío cognitivo:</strong> ${up.cognitive_challenge}</p>
      <p class="text-xs theme-text-primary leading-relaxed"><strong>Trazabilidad HTA → UI sin sobre-atomización:</strong> Cada subtarea del árbol HTA se resuelve mediante <em>Acción directa</em>, <em>Automatización del sistema</em> u <em>Organización visual Gestalt</em>, agrupando pasos cognitivos para minimizar clics sin perder rigor pedagógico.</p>
    </section>

    <section class="space-y-2">
      <h3 class="text-sm font-bold theme-text-primary">2. Requisitos en vivo de «${oc.activity || 'PIPELINE DE DATOS'}»</h3>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
        ${reqStatuses.map(r => `
          <div class="p-3 rounded-xl surface-2 border theme-border flex items-start justify-between gap-2 text-xs">
            <div><strong class="theme-text-primary block">${r.shortLabel} <span class="font-mono theme-text-secondary">(HTA ${r.hta})</span></strong><p class="theme-text-secondary">${r.fullText}</p></div>
            <span class="px-2 py-0.5 rounded font-mono font-bold shrink-0 ${r.done ? 'badge-success' : 'badge-warn'}">${r.done ? '✓ Cubierto' : 'Pendiente'}</span>
          </div>
        `).join('')}
      </div>
    </section>

    <section class="space-y-2.5">
      <h3 class="text-sm font-bold theme-text-primary">3. Mapeo de Planes HTA y Trazabilidad Pedagógica (Plan 1.1 – Plan 3.4)</h3>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
        ${tasksMapped.map((t, i) => `
          <div class="p-3.5 rounded-xl surface-2 border theme-border space-y-2 border-t-4 ${i === 2 ? 'lg:col-span-2' : ''}" style="border-top-color: ${t.accent};">
            <h4 class="text-sm font-bold theme-text-primary">${t.title}</h4>
            <p class="font-mono text-xs theme-text-secondary leading-snug">${t.plan}</p>
            <div class="space-y-1.5">
              ${t.items.map(st => `
                <div class="p-2.5 rounded-lg surface-1 border theme-border space-y-1.5 text-xs">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="theme-text-primary"><strong>${st.code}</strong> · ${st.label}</span>
                    <span class="px-2 py-0.5 rounded surface-2 theme-text-secondary font-mono shrink-0">${st.zone}</span>
                  </div>
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="px-2 py-0.5 rounded font-mono font-semibold ${st.modeCls}">Implementado mediante: ${st.mode}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    </section>
  `;

  window.openAccessibleModal('modal-hta-guide');
};

window.closeHtaGuideModal = function() {
  window.closeAccessibleModal('modal-hta-guide');
};

// ============================================================================
// TOAST ÚNICO NO APILABLE (ESQUINA INFERIOR DERECHA)
// ============================================================================
function showToast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  container.innerHTML = '';
  clearTimeout(_activeToastTimer);

  let badgeClass = 'float-panel';
  let iconName = 'info';
  if (type === 'error') { badgeClass = 'badge-error'; iconName = 'alert-circle'; }
  else if (type === 'warning') { badgeClass = 'badge-warn'; iconName = 'alert-triangle'; }
  else if (type === 'success') { badgeClass = 'badge-success'; iconName = 'check-circle'; }

  const toast = document.createElement('div');
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
  toast.className = `${badgeClass} text-xs px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2.5 pointer-events-auto transition-opacity duration-200 opacity-0 max-w-md`;
  toast.innerHTML = `<i data-lucide="${iconName}" class="w-4 h-4 shrink-0"></i><span class="leading-snug font-semibold">${msg}</span>`;
  container.appendChild(toast);
  if (window.lucide) lucide.createIcons();

  requestAnimationFrame(() => {
    toast.classList.remove('opacity-0');
    toast.classList.add('opacity-100');
  });

  _activeToastTimer = setTimeout(() => {
    toast.classList.remove('opacity-100');
    toast.classList.add('opacity-0');
    setTimeout(() => toast.remove(), 220);
  }, 3000);
}
window.showToast = showToast;

// ============================================================================
// MICRO-ANIMACIÓN TEMÁTICA: YUNQUE + MARTILLO SOBRE EL PROMPT INICIAL (480 MS)
// ============================================================================
window.triggerAnvilForgeEffect = function(promptContainerEl, accentColor = '#6366f1') {
  if (!promptContainerEl || !(promptContainerEl instanceof Element)) return;

  // Limpiar cualquier instancia previa sobre el mismo contenedor
  promptContainerEl.querySelectorAll('[data-anvil-forge-overlay="true"]').forEach(el => el.remove());

  const prefersReduced = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  if (prefersReduced) {
    const targetCard = promptContainerEl.querySelector('.user-bubble, .forged-prompt-card') || promptContainerEl;
    targetCard.classList.add('forge-reduced-highlight');
    setTimeout(() => targetCard.classList.remove('forge-reduced-highlight'), 300);
    return;
  }

  const safeColor = String(accentColor || '#6366f1').replace(/[^#a-zA-Z0-9(),.\s%-]/g, '') || '#6366f1';

  const overlay = document.createElement('div');
  overlay.className = 'anvil-forge-overlay';
  overlay.setAttribute('data-anvil-forge-overlay', 'true');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = `
    <div class="anvil-forge-crest" style="border-color: ${safeColor};">
      <svg width="86" height="68" viewBox="0 0 96 76" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <!-- Chispas en el color de acento de la etapa al momento del impacto -->
        <g class="forge-sparks">
          <circle class="forge-spark" cx="44" cy="39" r="2.8" fill="${safeColor}" style="--sx: -19px; --sy: -15px;"/>
          <circle class="forge-spark" cx="48" cy="37" r="2.3" fill="${safeColor}" style="--sx: -6px; --sy: -22px;"/>
          <circle class="forge-spark" cx="52" cy="38" r="2.8" fill="${safeColor}" style="--sx: 15px; --sy: -17px;"/>
          <path class="forge-spark" d="M40 42 L35 37" stroke="${safeColor}" stroke-width="2.2" stroke-linecap="round" style="--sx: -14px; --sy: -8px;"/>
        </g>

        <!-- Martillo articulado (-38deg -> 10deg -> -16deg -> 0deg) -->
        <g class="forge-hammer-group">
          <rect x="44" y="25" width="32" height="5.5" rx="2.7" transform="rotate(24 44 25)" fill="var(--hammer-handle)" stroke="var(--anvil-stroke)" stroke-width="1"/>
          <path d="M35 16 L51 23 L46 34 L30 27 Z" fill="var(--hammer-head)" stroke="var(--anvil-stroke)" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M51 23 L55 26 L51 33 L46 34 Z" fill="${safeColor}" stroke="var(--anvil-stroke)" stroke-width="1.2" stroke-linejoin="round"/>
        </g>

        <!-- Yunque sólido en la base -->
        <g class="forge-anvil-group">
          <path d="M16 44 C10 44 10 49 18 52 L28 53 L28 58 L20 64 L72 64 L64 58 L64 52 L75 50 L79 44 Z" fill="var(--anvil-fill)" stroke="var(--anvil-stroke)" stroke-width="1.8" stroke-linejoin="round"/>
          <line x1="25" y1="47.5" x2="71" y2="47.5" stroke="${safeColor}" stroke-width="2" stroke-linecap="round" opacity="0.9"/>
        </g>
      </svg>
    </div>
  `;

  promptContainerEl.appendChild(overlay);

  setTimeout(() => {
    if (overlay && overlay.parentNode) {
      overlay.remove();
    }
  }, 520);
};

// ============================================================================
// ATAJOS DE TECLADO (ESC, FOCUS TRAP TAB, ALT+T)
// ============================================================================
function bindKeyboardShortcuts() {
  const consignaModal = document.getElementById('modal-consigna-image');
  if (consignaModal) {
    consignaModal.addEventListener('click', (e) => {
      if (e.target === consignaModal) window.closeConsignaImageModal();
    });
  }

  window.addEventListener('keydown', (e) => {
    const modalIds = ['modal-confirm-action', 'modal-consigna-image', 'modal-deliverable', 'modal-stage-prompt', 'modal-artifact-zoom', 'modal-hta-guide'];
    const activeModal = modalIds.map(id => document.getElementById(id)).find(m => m && !m.classList.contains('hidden')) || null;

    if (e.key === 'Tab' && activeModal) {
      const focusables = getFocusableElements(activeModal);
      if (focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      return;
    }

    if (e.key === 'Escape') {
      if (window.BranchManager && BranchManager.isPopoverOpen()) {
        BranchManager.closeForkPopover();
        return;
      }
      if (activeModal) {
        if (activeModal.id === 'modal-confirm-action') window.closeConfirmActionModal();
        else window.closeAccessibleModal(activeModal.id);
        return;
      }
      if (window.StepwiseWorkbench && StepwiseWorkbench._autoTyping) {
        StepwiseWorkbench.cancelAutoTyping({ clearInput: true, rerenderBar: true });
        return;
      }
      if (AppState.refiningStageId) {
        AppState.cancelRefineStage();
        return;
      }
      if (AppState.askingStageId) {
        AppState.cancelAskStage();
        return;
      }
      if (AppState.ephemeralNotice) {
        AppState.dismissEphemeralNotice();
        return;
      }
      if (dismissTaskPopover()) return;
    }

    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 't' || e.key === 'T')) {
      e.preventDefault();
      if (window.StepwiseWorkbench) StepwiseWorkbench.toggleDemoTyping();
    }
  });
}

function getFallbackDataset() {
  return {
    project: 'DATAFORGE — Diseño Guiado de Pipelines Big Data',
    scenarios: [
      {
        id: 'lab-bigdata-pipeline',
        title: 'Plataforma Distribuida de Pipeline de Datos (Streaming + HDFS + RT/Batch)',
        problem_statement: 'Configure e implemente los algoritmos necesarios para una plataforma de pipeline de datos con múltiples productores y consumidores, streaming, almacenamiento en HDFS y resultados en tiempo real y batch (equipo máximo 5 personas).',
        evaluation_criteria: ['Procesamiento y almacenamiento distribuido', 'Resultados en tiempo real', 'Resultados en batch', 'Configuraciones e implementación (≤ 5)'],
        nodes: [
          { id: '01', stepNumber: 1, label: '01 | Productores Múltiples (Ingesta)', subgoal: 'Generar flujos simultáneos desde 2 o más fuentes independientes con formato estructurado y clave de reparto.', userPrompt: 'Configurar 2 productores concurrentes enviando eventos JSON con clave device_id.', studentGuide: { what: 'Emite eventos concurrentes desde sensores y aplicaciones hacia Kafka.', analogy: 'Como varias cajas registradoras atendiendo clientes al mismo tiempo.', input: 'Sensores y apps', process: 'Serializa y asigna clave', output: 'Flujo hacia Kafka' } },
          { id: '02', stepNumber: 2, label: '02 | Apache Kafka (Framework Streaming)', subgoal: 'Desacoplar productores y consumidores mediante ≥ 3 particiones y dos grupos independientes de lectura.', userPrompt: 'Crear tópico Apache Kafka con 3 particiones y 2 grupos lectores independientes.', studentGuide: { what: 'Intermediario de mensajería continua que divide el flujo en paralelo.', analogy: 'Una autopista de carriles con dos salidas independientes.', input: 'Eventos de 01', process: 'Particiona y retiene', output: 'HDFS (03) y Tiempo Real (04)' } },
          { id: '03', stepNumber: 3, label: '03 | Almacenamiento Distribuido (HDFS)', subgoal: 'Persistir el histórico de forma distribuida en HDFS con replicación x3, formato Parquet y carpetas por fecha.', userPrompt: 'Guardar el histórico en HDFS con replicación x3, formato Parquet y partición diaria.', studentGuide: { what: 'Almacena bloques distribuidos replicados x3 en formato columnar Parquet.', analogy: 'Archivar tomos por fecha con 3 copias en edificios distintos.', input: 'Kafka (grupo-hdfs)', process: 'Parquet + bloques x3', output: 'Histórico para Batch (05)' } },
          { id: '04', stepNumber: 4, label: '04 | Análisis en Tiempo Real (Streaming)', subgoal: 'Emitir alertas y métricas en vivo leyendo de Kafka con ventanas de 5–10 s y tolerancia a eventos tardíos.', userPrompt: 'Procesar streaming desde Kafka con ventanas de 5 s y watermark de 10 s en vivo.', studentGuide: { what: 'Calcula métricas y alertas en vivo sobre ventanas cortas con watermark.', analogy: 'Un monitor cardíaco que alerta al instante.', input: 'Kafka (grupo-tiempo-real)', process: 'Ventanas + watermark', output: 'Alertas en vivo' } },
          { id: '05', stepNumber: 5, label: '05 | Análisis en Batch (Spark Batch)', subgoal: 'Procesar grandes volúmenes históricos desde HDFS en paralelo para generar reportes periódicos consolidados.', userPrompt: 'Ejecutar análisis batch en Spark leyendo bloques Parquet distribuidos desde HDFS.', studentGuide: { what: 'Agrega millones de registros históricos directamente desde bloques HDFS.', analogy: 'Elaborar un balance anual repartiendo cada mes entre analistas.', input: 'Bloques Parquet HDFS (03)', process: 'Agregación distribuida', output: 'Reportes /data/gold/' } }
        ]
      }
    ]
  };
}
