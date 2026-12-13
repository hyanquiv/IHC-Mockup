/**
 * DATAFORGE — Coordinador Principal (Stepwise Code & Assumptions Workbench)
 * Carga data/bigdata_architectures.json, coordina tema Claro/Oscuro WCAG AA,
 * riel lateral colapsable, popover accesible, modales con Focus Trap y exportación de código/guía.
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
    console.warn('Carga de JSON fallida, usando respaldo local:', err);
    AppState.dataset = getFallbackDataset();
  }

  AppState.subscribe((event, payload) => {
    if (event === 'scenario_changed') {
      updateScenarioHeaderUI(payload);
      updateFreeModeButtonUI();
      updateBranchSelectorUI();
      updateDeliverableButtonCTA();
      updateDesignerRequirementsBar();
    } else if (event === 'mode_changed') {
      updateFreeModeButtonUI();
    } else if (event === 'branch_changed' || event === 'branch_created' || event === 'branch_deleted' || event === 'branch_restored') {
      updateBranchSelectorUI();
    } else if (event === 'theme_changed') {
      syncThemeToggleButton(payload);
    }
  });

  AppState.loadScenario('lab-bigdata-pipeline');
  StepwiseWorkbench.init();

  syncLeftRailEdgeUI();
  bindTaskPopoverControls();
  bindBranchControls();
  bindDeliverableControls();
  bindDesignerDemoToggle();
  bindKeyboardShortcuts();

  if (window.lucide) lucide.createIcons();
});

// ============================================================================
// TEMA DUAL: MODO CLARO / MODO OSCURO (WCAG 2.1 AA EN AMBOS MODOS)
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

  if (notifyState) {
    AppState.setTheme(AppState.theme);
  }
}

window.toggleTheme = function() {
  const next = AppState.theme === 'light' ? 'dark' : 'light';
  applyThemeUI(next, true);
};

// ============================================================================
// POPOVER ACCESIBLE DE LA CONSIGNA BASE (CLICK, HOVER, FOCUS, ESCAPE SC 1.4.13)
// ============================================================================
function bindTaskPopoverControls() {
  const wrapper = document.getElementById('header-task-wrapper');
  const trigger = document.getElementById('header-task-trigger');
  if (!wrapper || !trigger) return;

  const setExpanded = (state) => trigger.setAttribute('aria-expanded', state ? 'true' : 'false');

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
    if (!wrapper.classList.contains('is-open')) setExpanded(false);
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
  if (topicEl) {
    topicEl.innerText = scenario.problem_statement || scenario.topic || '';
  }
  if (criteriaEl && Array.isArray(scenario.evaluation_criteria)) {
    criteriaEl.innerHTML = scenario.evaluation_criteria.map(crit => `
      <span class="text-xs font-mono px-2 py-0.5 rounded badge-brand">${crit}</span>
    `).join('');
  }
}

// ============================================================================
// RIEL LATERAL IZQUIERDO COLAPSABLE CON PESTAÑA EN EL BORDE
// ============================================================================
function syncLeftRailEdgeUI() {
  const rail = document.getElementById('left-step-rail');
  const btn = document.getElementById('btn-edge-left-rail');
  if (!rail || !btn) return;

  const isExpanded = !rail.classList.contains('panel-collapsed-left');
  btn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
  const lbl = isExpanded ? 'Contraer mapa de etapas' : 'Abrir mapa de etapas';
  btn.setAttribute('aria-label', lbl);
  btn.title = lbl;
}

window.toggleLeftRail = function() {
  const rail = document.getElementById('left-step-rail');
  if (!rail) return;
  rail.classList.toggle('panel-collapsed-left');
  syncLeftRailEdgeUI();
};

// ============================================================================
// BARRA COLAPSABLE DE EVALUADOR / DISEÑADOR (SOLO designer.html)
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
  if (!counterEl && !pillsEl) return;

  const reqs = AppState.getMandatoryRequirementsStatus();
  const doneCount = reqs.filter(r => r.done).length;

  if (counterEl) {
    counterEl.innerText = `Requisitos: ${doneCount}/${reqs.length}`;
    counterEl.className = doneCount === reqs.length
      ? 'text-xs font-mono font-bold px-2 py-0.5 rounded badge-success shrink-0'
      : 'text-xs font-mono font-bold px-2 py-0.5 rounded badge-brand shrink-0';
  }

  if (pillsEl) {
    pillsEl.innerHTML = reqs.map(r => {
      const cls = r.done ? 'badge-success' : (r.partial ? 'badge-warn' : 'surface-subtle theme-text-secondary border theme-border');
      const icon = r.done ? '✓' : (r.partial ? '◐' : '○');
      return `<span class="text-xs font-mono px-2 py-0.5 rounded ${cls}" title="${r.fullText}">${icon} ${r.shortLabel}</span>`;
    }).join('');
  }
}
window.updateDesignerRequirementsBar = updateDesignerRequirementsBar;

function updateFreeModeButtonUI() {
  const btnEl = document.getElementById('btn-toggle-freemode');
  if (!btnEl) return;
  if (AppState.isFreeMode) {
    btnEl.innerHTML = `<i data-lucide="unlock" class="w-3.5 h-3.5 text-emerald-500"></i><span id="btn-freemode-label">Modo: Libre</span>`;
  } else {
    btnEl.innerHTML = `<i data-lucide="lock" class="w-3.5 h-3.5 text-sky-500"></i><span id="btn-freemode-label">Modo: Guiado</span>`;
  }
  if (window.lucide) lucide.createIcons();
}

function bindDesignerDemoToggle() {
  const btn = document.getElementById('btn-toggle-demo-typing');
  if (btn) {
    btn.addEventListener('click', () => StepwiseWorkbench.toggleDemoTyping());
  }
}

// ============================================================================
// SELECTOR DE RAMAS / HIPÓTESIS Y FORMULARIO DE BIFURCACIÓN
// ============================================================================
function bindBranchControls() {
  const selectEl = document.getElementById('select-active-branch-header');
  if (selectEl) {
    selectEl.addEventListener('change', (e) => {
      AppState.setActiveBranch(e.target.value);
    });
  }

  const formBranch = document.getElementById('form-create-branch');
  if (formBranch) {
    formBranch.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('new-branch-title')?.value;
      const summary = document.getElementById('new-branch-summary')?.value;
      const details = document.getElementById('new-branch-details')?.value;
      if (window.BranchManager) {
        BranchManager.submitCreateBranch(title, summary, details);
      }
    });
  }
}

function updateBranchSelectorUI() {
  const selectEl = document.getElementById('select-active-branch-header');
  if (!selectEl || !Array.isArray(AppState.branches)) return;

  selectEl.innerHTML = '';
  AppState.branches.forEach(b => {
    const opt = document.createElement('option');
    opt.value = b.id;
    opt.innerText = b.shortName;
    if (b.id === AppState.activeBranchId) opt.selected = true;
    selectEl.appendChild(opt);
  });
}
window.updateBranchSelectorUI = updateBranchSelectorUI;

function updateDeliverableButtonCTA() {
  const btn = document.getElementById('btn-open-deliverable');
  if (!btn) return;
  const isComplete = AppState.getVerifiedCount() >= AppState.getTotalStages();
  btn.className = isComplete
    ? 'btn-primary px-3 py-1.5 text-xs shadow-sm shrink-0'
    : 'btn-secondary px-3 py-1.5 text-xs shrink-0';
}
window.updateDeliverableButtonCTA = updateDeliverableButtonCTA;

// ============================================================================
// FOCUS TRAP Y MODALES ACCESIBLES (WCAG + ESCAPE + RESTAURACIÓN DE FOCO)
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
    title: 'Verificar las 5 etapas automáticamente',
    description: 'Se desbloquearán y verificarán las 5 etapas del pipeline con sus scripts reales (Python, Kafka y PySpark). Podrás editar cualquier asunción después.',
    cancelLabel: 'Seguir paso a paso',
    acceptLabel: 'Sí, verificar las 5 etapas',
    acceptClass: 'btn-primary',
    badgeClass: 'badge-brand',
    iconName: 'check-check',
    onConfirm: () => AppState.verifyAllStagesNow()
  });
};

window.openConfirmResetPipelineModal = function() {
  openConfirmActionModal({
    title: 'Reiniciar diseño del pipeline',
    description: 'Se borrarán las etapas desbloqueadas, verificaciones e hipótesis actuales para empezar de cero desde 0/5.',
    cancelLabel: 'Conservar avance',
    acceptLabel: 'Sí, reiniciar diseño',
    acceptClass: 'btn-danger',
    badgeClass: 'badge-error',
    iconName: 'trash-2',
    onConfirm: () => AppState.resetAllPipeline()
  });
};

// ============================================================================
// EXPORTACIÓN: CÓDIGO CONSOLIDADO (.py/.sh) + GUÍA TÉCNICA DEL EQUIPO (.md)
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
  const btnDownloadBundle = document.getElementById('btn-download-code-bundle');
  if (btnDownloadBundle) {
    btnDownloadBundle.onclick = () => {
      const bundle = AppState.getConsolidatedCodeBundle();
      triggerTextDownload('dataforge_pipeline_completo.py', bundle, 'text/x-python;charset=utf-8');
      showToast('Paquete de código consolidado descargado (dataforge_pipeline_completo.py).', 'success', 'top');
    };
  }

  const btnDownloadMd = document.getElementById('btn-download-markdown-guide');
  if (btnDownloadMd) {
    btnDownloadMd.onclick = () => {
      const md = AppState.getConsolidatedMarkdownGuide();
      triggerTextDownload('DATAFORGE_Codigo_y_Guia_Equipo.md', md, 'text/markdown;charset=utf-8');
      showToast('Guía técnica y código descargados (DATAFORGE_Codigo_y_Guia_Equipo.md).', 'success', 'top');
    };
  }

  const btnCopyGuide = document.getElementById('btn-copy-deliverable-guide');
  if (btnCopyGuide) {
    btnCopyGuide.onclick = () => {
      const md = AppState.getConsolidatedMarkdownGuide();
      if (navigator.clipboard) {
        navigator.clipboard.writeText(md).then(() => {
          showToast('Código consolidado y guía copiados al portapapeles.', 'success', 'top');
        }).catch(() => {});
      }
    };
  }
}

window.openDeliverableModal = function() {
  const verified = AppState.getVerifiedCount();
  const total = AppState.getTotalStages();
  const activeBranch = AppState.getActiveBranch();

  const subtitle = document.getElementById('deliverable-branch-subtitle');
  if (subtitle) {
    subtitle.innerText = `${activeBranch ? activeBranch.shortName : 'Rama A (Base)'} · ${verified}/${total} etapas verificadas`;
  }

  const warningBanner = document.getElementById('deliverable-warning-banner');
  const warningText = document.getElementById('deliverable-warning-text');
  if (warningBanner && warningText) {
    if (verified < total) {
      warningText.innerText = `Tienes ${verified} de ${total} etapas verificadas. Puedes completar las pendientes o descargar tu avance actual.`;
      warningBanner.classList.remove('hidden');
    } else {
      warningBanner.classList.add('hidden');
    }
  }

  const codeBox = document.getElementById('deliverable-code-text');
  if (codeBox) {
    codeBox.innerText = AppState.getConsolidatedCodeBundle();
  }

  const guideBox = document.getElementById('deliverable-guide-text');
  if (guideBox) {
    guideBox.innerText = AppState.getConsolidatedMarkdownGuide();
  }

  const stageBtnsWrap = document.getElementById('deliverable-stage-downloads');
  if (stageBtnsWrap) {
    stageBtnsWrap.innerHTML = CodeTemplates.STAGE_ORDER.map(id => {
      const st = AppState.stages[id];
      return `
        <button type="button" data-download-stage="${id}" class="btn-secondary px-2.5 py-1 text-xs font-mono">
          <i data-lucide="file-code-2" class="w-3.5 h-3.5 text-brand-500"></i>
          <span>${st.filename}</span>
        </button>
      `;
    }).join('');
    stageBtnsWrap.querySelectorAll('[data-download-stage]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sId = btn.getAttribute('data-download-stage');
        const st = AppState.stages[sId];
        triggerTextDownload(st.filename, AppState.getStageCodeText(sId));
        showToast(`Archivo ${st.filename} descargado.`, 'success', 'top');
      });
    });
  }

  window.openAccessibleModal('modal-deliverable');
};

window.closeDeliverableModal = function() {
  window.closeAccessibleModal('modal-deliverable');
};

// ============================================================================
// MODAL ÁRBOL HTA Y ANÁLISIS DE USUARIOS (SOLO designer.html)
// ============================================================================
window.openHtaGuideModal = function() {
  const body = document.getElementById('modal-hta-body');
  if (!body) return;

  const ds = AppState.dataset || {};
  const up = ds.user_profile || {
    group: 'Estudiantes novatos en arquitectura de datos y Cloud (Prioridad 1)',
    demographics: '19 a 25 años · Pregrado Ciencia de la Computación (UNSA, Arequipa)',
    cognitive_challenge: 'Alta carga mental al traducir requerimientos textuales hacia una arquitectura distribuida.',
    design_response: 'Descomposición Stepwise con asunciones editables vinculadas a código real, carga 1k–15k y multiramas.'
  };
  const oc = ds.official_consigna || {};
  const reqStatuses = AppState.getMandatoryRequirementsStatus();

  const tasksMapped = [
    {
      code: 'T1',
      accent: '#38bdf8',
      title: 'Tarea 1: Estructurar y verificar el pipeline distribuido (Plan 1.2)',
      plan: '01 (Ingesta) → 02 (Kafka) → [03 HDFS ∥ 04 Tiempo Real en cualquier orden] → 05 (Spark Batch). Bloquea saltos inválidos (01 → 05).',
      items: [
        { code: '1.1', label: 'Consultar consigna y criterios obligatorios', zone: 'Popover Header + Riel Izquierdo' },
        { code: '1.2', label: 'Crear, revisar asunciones/código y verificar cada etapa', zone: 'Tarjetas Stepwise (Bloques A, B, C)' },
        { code: '1.3', label: 'Validar dependencias y rechazar salto directo 01 → 05', zone: 'Riel Izquierdo + Migas + Compositor' },
        { code: '1.4', label: 'Exportar código consolidado (.py/.sh) y guía de equipo (≤ 5)', zone: 'Botón Exportar Código y Guía' }
      ]
    },
    {
      code: 'T2',
      accent: '#fb923c',
      title: 'Tarea 2: Evaluar carga, corregir cuellos de botella y propagar cambios',
      plan: 'Aislar etapa (2.1) → Probar 1k–15k ev/s (2.2) → Editar asunción o refinar intención (2.3) → Sincronizar/aprobar o Restablecer (2.4).',
      items: [
        { code: '2.1', label: 'Inspeccionar asunciones, código y consultar dudas ("Solo Explicar")', zone: 'Bloques A y B' },
        { code: '2.2', label: 'Simular 1k, 5k, 10k, 15k ev/s y diagnosticar cuello de botella', zone: 'Barra de Carga + Salida (Bloque C)' },
        { code: '2.3', label: 'Editar asunción → resalte de líneas (450 ms) o Refinar intención (Antes vs. Ideal)', zone: 'Bloques A, B y C reactivos' },
        { code: '2.4', label: 'Propagación downstream ("Asunción previa modificada") y Restablecer etapa', zone: 'Banner Propagación + Restablecer' }
      ]
    },
    {
      code: 'T3',
      accent: '#10b981',
      title: 'Tarea 3: Exploración no destructiva con Multiramas / Hipótesis (≤ 5)',
      plan: 'Bifurcar hipótesis (3.1) → Alternar y comparar código/métricas (3.2) → Eliminar/podar (3.3) → Deshacer en 1 clic (3.4).',
      items: [
        { code: '3.1', label: 'Bifurcar Hipótesis B sin alterar Rama A (Base)', zone: 'Botón Bifurcar (Tarjeta / Barra)' },
        { code: '3.2', label: 'Comparar métricas (15k ev/s) y diferencias de código lado a lado', zone: 'Selector Ramas + Comparar ramas' },
        { code: '3.3–3.4', label: 'Eliminar hipótesis descartada con recuperación inmediata (Deshacer)', zone: 'Eliminar rama + Botón Deshacer' }
      ]
    }
  ];

  body.innerHTML = `
    <section class="p-4 rounded-xl surface-subtle border theme-border space-y-2 border-l-4 border-l-brand-500">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <h3 class="text-sm font-bold theme-text-primary">1. Perfil del Usuario Objetivo — ${up.group}</h3>
        <span class="px-2 py-0.5 rounded badge-brand font-mono font-bold text-xs">${up.demographics}</span>
      </div>
      <p class="text-xs theme-text-secondary leading-relaxed"><strong class="theme-text-primary">Desafío cognitivo:</strong> ${up.cognitive_challenge}</p>
      <p class="text-xs theme-text-primary leading-relaxed"><strong>Enfoque Stepwise (UIST 2024):</strong> Descomposición en sub-objetivos con asunciones editables vinculadas en vivo al código Python/Kafka/PySpark, sin lienzo de cajas ni cables.</p>
    </section>

    <section class="space-y-2">
      <h3 class="text-sm font-bold theme-text-primary">2. Requisitos en vivo de «${oc.activity || 'PIPELINE DE DATOS'}»</h3>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
        ${reqStatuses.map(r => `
          <div class="p-3 rounded-xl surface-subtle border theme-border flex items-start justify-between gap-2 text-xs">
            <div class="space-y-0.5">
              <strong class="theme-text-primary block">${r.shortLabel} <span class="font-mono theme-text-secondary">(HTA ${r.hta})</span></strong>
              <p class="theme-text-secondary">${r.fullText}</p>
            </div>
            <span class="px-2 py-0.5 rounded font-mono font-bold shrink-0 ${r.done ? 'badge-success' : 'badge-warn'}">${r.done ? '✓ Cubierto' : 'Pendiente'}</span>
          </div>
        `).join('')}
      </div>
    </section>

    <section class="space-y-2.5">
      <h3 class="text-sm font-bold theme-text-primary">3. Mapeo HTA (T1, T2, T3) en la Interfaz Stepwise</h3>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
        ${tasksMapped.map((t, i) => `
          <div class="p-3.5 rounded-xl surface-subtle border theme-border space-y-2 border-t-4 ${i === 2 ? 'lg:col-span-2' : ''}" style="border-top-color: ${t.accent};">
            <h4 class="text-sm font-bold theme-text-primary">${t.title}</h4>
            <p class="font-mono text-xs theme-text-secondary leading-snug">${t.plan}</p>
            <div class="space-y-1.5">
              ${t.items.map(st => `
                <div class="p-2 rounded-lg surface-card border theme-border flex items-center justify-between gap-2 text-xs flex-wrap">
                  <span class="theme-text-primary"><strong>${st.code}</strong> · ${st.label}</span>
                  <span class="px-2 py-0.5 rounded badge-brand font-mono shrink-0">${st.zone}</span>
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
// TOASTS FÓVEALES (NO INTRUSIVOS, CON ICONO + CONTRASTE WCAG AA)
// ============================================================================
let _activeToastTimer = null;
function showToast(msg, type = 'info', anchor = 'top') {
  const cTop = document.getElementById('toast-container');
  const cBot = document.getElementById('toast-container-bottom');
  const container = (anchor === 'bottom' ? cBot : cTop) || cTop;
  if (!container) return;

  // Máximo 1 aviso visible globalmente a la vez (previene saturación y habituación — Cap. 1 y 5)
  if (cTop) cTop.innerHTML = '';
  if (cBot) cBot.innerHTML = '';
  clearTimeout(_activeToastTimer);

  let badgeClass = 'float-panel';
  let iconName = 'info';
  if (type === 'error') {
    badgeClass = 'badge-error';
    iconName = 'alert-circle';
  } else if (type === 'warning') {
    badgeClass = 'badge-warn';
    iconName = 'alert-triangle';
  } else if (type === 'success') {
    badgeClass = 'badge-success';
    iconName = 'check-circle';
  }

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
// ATAJOS DE TECLADO (ESC CIERRA MODALES/POPOVER, TAB FOCUS TRAP, ALT+T)
// ============================================================================
function bindKeyboardShortcuts() {
  window.addEventListener('keydown', (e) => {
    const modalIds = ['modal-confirm-action', 'modal-deliverable', 'modal-branch', 'modal-compare-branches', 'modal-hta-guide'];
    const activeModal = modalIds
      .map(id => document.getElementById(id))
      .find(m => m && !m.classList.contains('hidden')) || null;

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
      if (activeModal) {
        if (activeModal.id === 'modal-confirm-action') window.closeConfirmActionModal();
        else window.closeAccessibleModal(activeModal.id);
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

// Respaldo mínimo si el navegador bloquea fetch() en file://
function getFallbackDataset() {
  return {
    project: 'DATAFORGE — Diseño Guiado de Pipelines Big Data',
    scenarios: [
      {
        id: 'lab-bigdata-pipeline',
        title: 'Plataforma Distribuida de Pipeline de Datos (Streaming + HDFS + RT/Batch)',
        problem_statement: 'Configure e implemente los algoritmos necesarios para el funcionamiento de una plataforma de pipeline de datos con diferentes productores y consumidores, streaming, almacenamiento en HDFS y resultados en tiempo real y en batch (grupos de máximo 5 personas).',
        evaluation_criteria: [
          'Procesamiento y almacenamiento distribuido',
          'Resultados en tiempo real',
          'Resultados en batch',
          'Configuraciones e implementación (equipo ≤ 5)'
        ],
        nodes: [
          {
            id: '01', stepNumber: 1, label: '01 | Productores Múltiples (Ingesta)',
            subgoal: 'Generar flujos simultáneos desde 2 o más fuentes independientes con formato estructurado y clave de reparto.',
            userPrompt: 'Necesito iniciar la ingesta con un solo programa secuencial que envíe eventos uno por uno.',
            studentGuide: { what: 'Emite eventos concurrentes desde sensores y aplicaciones hacia Kafka.', analogy: 'Como varias cajas registradoras atendiendo clientes al mismo tiempo.', input: 'Sensores y apps', process: 'Serializa y etiqueta clave', output: 'Flujo hacia Kafka' }
          },
          {
            id: '02', stepNumber: 2, label: '02 | Apache Kafka (Framework Streaming)',
            subgoal: 'Desacoplar productores y consumidores mediante ≥ 3 particiones y dos grupos independientes de lectura.',
            userPrompt: 'Quiero pasar los datos con una cola simple de una sola partición y un único consumidor compartido.',
            studentGuide: { what: 'Intermediario de mensajería continua que divide el flujo en paralelo.', analogy: 'Una autopista de varios carriles con dos salidas independientes.', input: 'Eventos de 01', process: 'Particiona y retiene', output: 'HDFS (03) y Tiempo Real (04)' }
          },
          {
            id: '03', stepNumber: 3, label: '03 | Almacenamiento Distribuido (HDFS)',
            subgoal: 'Persistir el histórico de forma distribuida en HDFS con replicación x3, formato Parquet y carpetas por fecha.',
            userPrompt: 'Quiero guardar el historial en archivos CSV dentro de una sola carpeta local sin copias.',
            studentGuide: { what: 'Almacena bloques distribuidos replicados x3 en formato columnar Parquet.', analogy: 'Archivar tomos por fecha con 3 copias en edificios distintos.', input: 'Flujo Kafka (grupo-hdfs)', process: 'Parquet + bloques x3', output: 'Histórico para Batch (05)' }
          },
          {
            id: '04', stepNumber: 4, label: '04 | Análisis en Tiempo Real (Streaming)',
            subgoal: 'Emitir alertas y métricas en vivo leyendo de Kafka con ventanas de 5–10 s y tolerancia a eventos tardíos.',
            userPrompt: 'Para mostrar métricas en vivo quiero hacer consultas repetitivas cada segundo sobre los archivos guardados.',
            studentGuide: { what: 'Calcula métricas y alertas en vivo sobre ventanas cortas con watermark.', analogy: 'Un monitor cardíaco que alerta al instante.', input: 'Flujo Kafka (grupo-tiempo-real)', process: 'Ventanas + watermark', output: 'Alertas en vivo' }
          },
          {
            id: '05', stepNumber: 5, label: '05 | Análisis en Batch (Spark Batch)',
            subgoal: 'Procesar grandes volúmenes históricos desde HDFS en paralelo para generar reportes periódicos consolidados.',
            userPrompt: 'Para sacar el reporte histórico quiero descargar todos los datos a una sola computadora y usar una hoja de cálculo.',
            studentGuide: { what: 'Agrega millones de registros históricos directamente desde bloques HDFS.', analogy: 'Elaborar un balance anual repartiendo cada mes entre analistas.', input: 'Bloques Parquet HDFS (03)', process: 'Agregación distribuida', output: 'Reportes /data/gold/' }
          }
        ]
      }
    ]
  };
}
