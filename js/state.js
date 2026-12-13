/**
 * DATAFORGE — Stepwise Code & Assumptions Workbench Store
 * Arquitectura Lambda de 5 etapas (01 → 02 → [03 ∥ 04] → 05), asunciones editables
 * vinculadas a código real, propagación de dependencias y multiramas (≤ 5).
 */

window.isDesignerMode = function() {
  return Boolean(document.body && document.body.dataset.uiMode === 'designer');
};
window.isUserMode = function() {
  return !window.isDesignerMode();
};

const AppState = {
  dataset: null,
  activeScenario: null,
  theme: 'dark', // 'dark' | 'light'
  isFreeMode: false,
  preferredParallelStageId: '03',
  activeStageId: null,
  flashSeq: 0,

  // Dependencias directas y transitivas del pipeline Lambda
  DEPENDENCY_DOWNSTREAM: {
    '01': ['02', '03', '04', '05'],
    '02': ['03', '04', '05'],
    '03': ['05'],
    '04': [],
    '05': []
  },

  // Paleta accesible por etapa (WCAG AA >= 4.5:1 + formas redundantes para daltonismo — Cap. 4)
  STAGE_PALETTE: {
    '01': {
      symbol: '●',
      shortColor: 'Celeste',
      dark: { accent: '#38bdf8', badgeBg: '#082f49', badgeText: '#bae6fd', border: '#38bdf8' },
      light: { accent: '#0284c7', badgeBg: '#e0f2fe', badgeText: '#075985', border: '#0284c7' }
    },
    '02': {
      symbol: '■',
      shortColor: 'Naranja',
      dark: { accent: '#fb923c', badgeBg: '#431407', badgeText: '#fed7aa', border: '#fb923c' },
      light: { accent: '#c2410c', badgeBg: '#ffedd5', badgeText: '#9a3412', border: '#c2410c' }
    },
    '03': {
      symbol: '◆',
      shortColor: 'Turquesa',
      dark: { accent: '#2dd4bf', badgeBg: '#042f2e', badgeText: '#ccfbf1', border: '#2dd4bf' },
      light: { accent: '#0f766e', badgeBg: '#ccfbf1', badgeText: '#115e59', border: '#0f766e' }
    },
    '04': {
      symbol: '▲',
      shortColor: 'Azul',
      dark: { accent: '#60a5fa', badgeBg: '#172554', badgeText: '#dbeafe', border: '#60a5fa' },
      light: { accent: '#1d4ed8', badgeBg: '#dbeafe', badgeText: '#1e3a8a', border: '#1d4ed8' }
    },
    '05': {
      symbol: '★',
      shortColor: 'Ámbar',
      dark: { accent: '#facc15', badgeBg: '#422006', badgeText: '#fef08a', border: '#facc15' },
      light: { accent: '#a16207', badgeBg: '#fef9c3', badgeText: '#713f12', border: '#a16207' }
    }
  },

  // Estado de la rama activa
  stages: {}, // { '01': {...}, ..., '05': {...} }
  unlockOrder: [], // Orden en que el estudiante desbloqueó las etapas (soporta 03→04 o 04→03)
  globalLoadRate: 5000,
  blockedAlert: null, // { stageId, message, ts }

  // Multiramas / Hipótesis (máx. 5 ramas)
  MAX_ACTIVE_BRANCHES: 5,
  branches: [],
  activeBranchId: 'branch-a',
  _branchSeq: 1,
  lastRemovedBranchSnapshot: null,

  // Respaldo reversible para Modo Guiado <-> Modo Libre (solo designer.html)
  _savedGuidedSnapshot: null,

  listeners: [],

  subscribe(cb) {
    this.listeners.push(cb);
  },

  notify(event, payload) {
    this.listeners.forEach(cb => {
      try {
        cb(event, payload);
      } catch (err) {
        console.error('Error en listener de AppState:', event, err);
      }
    });
  },

  // Filtra terminología interna de evaluación/papers en la vista de estudiante (index.html)
  cleanTextForUser(text) {
    const raw = String(text || '');
    if (window.isDesignerMode && window.isDesignerMode()) return raw;
    return raw
      .replace(/^Excepción\s+HTA\s+Tarea\s+\d+\s*:\s*/i, '')
      .replace(/^HTA\s+[\d.\sy]+:\s*/i, '')
      .replace(/^HTA\s+[\d.]+\s*[·•-]\s*/i, '')
      .replace(/^\d+(?:\.\d+){2,}\s+/, '')
      .replace(/\s*\(HTA[^)]*\)/gi, '')
      .replace(/\s*\(Plan\s*[\d.]+\)/gi, '')
      .replace(/\s*\(Sweller\)/gi, '')
      .replace(/\s*\(Kazemitabaar[^)]*\)/gi, '')
      .replace(/\s*\(Johnson[^)]*\)/gi, '')
      .replace(/\s*\(Tarea\s*\d+\)/gi, '')
      .replace(/\brúbrica\b/gi, 'requisitos')
      .trim();
  },

  getStagePalette(stageId) {
    const base = this.STAGE_PALETTE[stageId] || this.STAGE_PALETTE['01'];
    const mode = this.theme === 'light' ? 'light' : 'dark';
    return {
      symbol: base.symbol,
      shortColor: base.shortColor,
      ...base[mode]
    };
  },

  setTheme(mode) {
    this.theme = mode === 'light' ? 'light' : 'dark';
    document.body.classList.toggle('theme-light', this.theme === 'light');
    document.body.classList.toggle('theme-dark', this.theme === 'dark');
    try {
      localStorage.setItem('dataforge-theme', this.theme);
    } catch (_) {}
    this.notify('theme_changed', this.theme);
  },

  getTotalStages() {
    return 5;
  },

  getDatasetNode(stageId) {
    if (!this.activeScenario || !Array.isArray(this.activeScenario.nodes)) return null;
    return this.activeScenario.nodes.find(n => n.id === stageId) || null;
  },

  createFreshStageState(stageId) {
    const dsNode = this.getDatasetNode(stageId) || {};
    const meta = CodeTemplates.STAGE_META[stageId];
    const defaultParams = CodeTemplates.getDefaultParams(stageId);
    return {
      id: stageId,
      stepNumber: parseInt(stageId, 10),
      label: dsNode.label || meta.shortTitle,
      shortTitle: meta.shortTitle,
      railTitle: meta.railTitle,
      roleLabel: meta.roleLabel,
      filename: meta.filename,
      language: meta.language,
      langLabel: meta.langLabel,
      htaCode: dsNode.htaCode || '',
      rubricBadge: dsNode.rubricBadge || '',
      subgoal: dsNode.subgoal || dsNode.summary || '',
      summary: dsNode.summary || '',
      defaultPrompt: dsNode.userPrompt || `Configurar ${meta.shortTitle}`,
      intentPrompt: dsNode.userPrompt || `Configurar ${meta.shortTitle}`,
      originalIntentPrompt: dsNode.userPrompt || `Configurar ${meta.shortTitle}`,
      refinedComparison: null, // { before, after, expectation, tip }
      redefinePresets: JSON.parse(JSON.stringify(dsNode.redefinePresets || [])),
      studentGuide: JSON.parse(JSON.stringify(dsNode.studentGuide || { what: '', analogy: '', input: '', process: '', output: '', connRule: '', glossary: [] })),
      htaVerifications: JSON.parse(JSON.stringify(dsNode.htaVerifications || [])),
      params: defaultParams,
      customAssumptions: [],
      manualCode: null,
      codeEditMode: false,
      unlocked: false,
      verified: false,
      collapsed: false,
      refinePanelOpen: false,
      sideExplainOpen: false,
      sideChat: [],
      loadRate: this.globalLoadRate,
      executionResult: null,
      staleUpstream: null, // { sourceStageId, sourceTitle, changedText, syncPatch }
      lastAffectedLines: [],
      lastFlashToken: 0
    };
  },

  loadScenario(scenarioId = 'lab-bigdata-pipeline') {
    if (!this.dataset || !Array.isArray(this.dataset.scenarios)) return;
    const found = this.dataset.scenarios.find(s => s.id === scenarioId) || this.dataset.scenarios[0];
    if (!found) return;

    this.activeScenario = found;
    this.isFreeMode = false;
    this._savedGuidedSnapshot = null;
    this.preferredParallelStageId = '03';
    this.activeStageId = null;
    this.globalLoadRate = 5000;
    this.blockedAlert = null;
    this.unlockOrder = [];
    this.lastRemovedBranchSnapshot = null;
    this._branchSeq = 1;

    this.stages = {};
    CodeTemplates.STAGE_ORDER.forEach(id => {
      this.stages[id] = this.createFreshStageState(id);
    });

    this.branches = [
      {
        id: 'branch-a',
        name: 'Rama A (Base)',
        shortName: 'Rama A (Base)',
        parentBranchId: null,
        forkedFromStageId: null,
        forkSummary: 'Arquitectura distribuida base (Kafka + HDFS + Tiempo Real + Batch)',
        status: 'active',
        stages: this.stages,
        unlockOrder: this.unlockOrder,
        activeStageId: this.activeStageId,
        globalLoadRate: this.globalLoadRate
      }
    ];
    this.activeBranchId = 'branch-a';

    this.notify('scenario_changed', found);
  },

  // Contexto propagado desde etapas previas para mantener coherencia entre scripts
  getUpstreamContext(stageId) {
    const s01 = this.stages['01'];
    const s02 = this.stages['02'];
    const s03 = this.stages['03'];
    return {
      ingestFormat: s01 ? s01.params.format : 'json',
      ingestCompression: s01 ? s01.params.compression : 'none',
      topicName: s02 ? s02.params.topicName : 'eventos-plataforma',
      partitions: s02 ? s02.params.partitions : '3',
      fileFormat: s03 ? s03.params.fileFormat : 'parquet',
      hdfsCompression: s03 ? s03.params.compression : 'snappy',
      hdfsReplication: s03 ? s03.params.hdfsReplication : '3'
    };
  },

  getVerifiedCount() {
    return CodeTemplates.STAGE_ORDER.filter(id => this.stages[id] && this.stages[id].verified && !this.stages[id].staleUpstream).length;
  },

  getUnlockedCount() {
    return CodeTemplates.STAGE_ORDER.filter(id => this.stages[id] && this.stages[id].unlocked).length;
  },

  isStageVerified(stageId) {
    const st = this.stages[stageId];
    return Boolean(st && st.verified && !st.staleUpstream);
  },

  isStageUnlocked(stageId) {
    if (this.isFreeMode) return true;
    const st = this.stages[stageId];
    return Boolean(st && st.unlocked);
  },

  // Estado de los 4 requisitos obligatorios de la consigna (consigna oficial)
  getMandatoryRequirementsStatus() {
    const consigna = (this.dataset && this.dataset.official_consigna) ? this.dataset.official_consigna : null;
    const reqs = (consigna && Array.isArray(consigna.mandatory_requirements))
      ? consigna.mandatory_requirements
      : [
          { id: 'req-prod-cons', hta: '1.1.2.1', shortLabel: '1. Productores y consumidores', fullText: 'Diferentes productores y consumidores.', requiredNodes: ['01', '03', '04'] },
          { id: 'req-streaming', hta: '1.1.2.2', shortLabel: '2. Framework Streaming', fullText: 'Framework para streaming de datos.', requiredNodes: ['02'] },
          { id: 'req-hdfs', hta: '1.1.2.3', shortLabel: '3. Almacenamiento HDFS', fullText: 'Utilizar HDFS para almacenamiento.', requiredNodes: ['03'] },
          { id: 'req-rt-batch', hta: '1.1.2.4', shortLabel: '4. Tiempo Real y Batch', fullText: 'Resultados en tiempo real y en batch.', requiredNodes: ['04', '05'] }
        ];

    return reqs.map(r => {
      const done = r.requiredNodes.every(id => this.isStageVerified(id));
      const partial = !done && r.requiredNodes.some(id => this.isStageVerified(id));
      return { ...r, done, partial };
    });
  },

  // Etapas desbloqueadas pendientes de verificar (o desactualizadas)
  getPendingVerificationStageIds() {
    return CodeTemplates.STAGE_ORDER.filter(id => {
      const st = this.stages[id];
      return st && st.unlocked && (!st.verified || Boolean(st.staleUpstream));
    });
  },

  // Siguientes etapas habilitadas según dependencias: 01 → 02 → [03 ∥ 04 en cualquier orden] → 05
  getNextAvailableStageIds() {
    const s = this.stages;
    if (!s['01'] || !s['01'].unlocked) return ['01'];
    if (!s['01'].verified && !this.isFreeMode) return [];
    if (!s['02'].unlocked) return ['02'];
    if (!s['02'].verified && !this.isFreeMode) return [];

    const pendingParallel = ['03', '04'].filter(id => !s[id].unlocked);
    if (pendingParallel.length > 0) return pendingParallel;

    if ((!s['03'].verified || !s['04'].verified) && !this.isFreeMode) return [];
    if (!s['05'].unlocked) return ['05'];
    return [];
  },

  // Explicación pedagógica al intentar saltar dependencias (ej. ir de 01 directo a 05)
  getBlockedDependencyMessage(targetStageId) {
    const s = this.stages;
    if (this.isStageUnlocked(targetStageId)) return null;

    if (targetStageId === '02') {
      if (!s['01'].unlocked) return 'Primero crea y verifica la Etapa 01 (Ingesta de eventos) antes de configurar el broker de streaming (Etapa 02).';
      if (!s['01'].verified) return 'Verifica y ejecuta primero el código de la Etapa 01 (Productores) para habilitar la Etapa 02 (Apache Kafka).';
    }
    if (targetStageId === '03' || targetStageId === '04') {
      const name = targetStageId === '03' ? 'Almacenamiento Distribuido (HDFS)' : 'Procesamiento en Tiempo Real';
      if (!s['01'].verified) return `No puedes pasar a la Etapa ${targetStageId} (${name}) sin completar antes la Etapa 01 (Ingesta) y la Etapa 02 (Apache Kafka).`;
      if (!s['02'].verified) return `Verifica primero la Etapa 02 (Apache Kafka) para desacoplar el flujo y habilitar las etapas paralelas 03 (HDFS) y 04 (Tiempo Real).`;
    }
    if (targetStageId === '05') {
      if (!s['02'].verified) {
        return 'No es válido saltar directo desde Productores (01) hacia Análisis Batch (05). Primero debes desacoplar eventos en Kafka (02), almacenar el histórico en HDFS (03) y completar Tiempo Real (04).';
      }
      if (!s['03'].verified && !s['04'].verified) {
        return 'La Etapa 05 (Spark Batch) requiere antes persistir los bloques históricos en HDFS (03) y verificar el análisis en Tiempo Real (04). Puedes completar 03 y 04 en cualquier orden.';
      }
      if (!s['03'].verified) {
        return 'Spark Batch (05) lee directamente desde bloques distribuidos en HDFS. Debes crear y verificar primero la Etapa 03 (HDFS).';
      }
      if (!s['04'].verified) {
        return 'Completa y verifica la Etapa 04 (Procesamiento en Tiempo Real) para cerrar la rama paralela antes de habilitar la Etapa 05 (Spark Batch).';
      }
    }
    return `Aún hay etapas previas pendientes por verificar antes de abrir la Etapa ${targetStageId}.`;
  },

  attemptOpenStage(stageId) {
    const st = this.stages[stageId];
    if (!st) return { ok: false, reason: 'Etapa desconocida.' };

    if (this.isStageUnlocked(stageId)) {
      st.collapsed = false;
      this.activeStageId = stageId;
      this.blockedAlert = null;
      this.syncActiveBranchState();
      this.notify('stage_focused', { stageId });
      return { ok: true };
    }

    const available = this.getNextAvailableStageIds();
    if (available.includes(stageId)) {
      if (stageId === '03' || stageId === '04') {
        this.preferredParallelStageId = stageId;
      }
      this.blockedAlert = null;
      this.notify('composer_updated', { preferredStageId: stageId });
      return { ok: true, focusComposer: true };
    }

    const reason = this.getBlockedDependencyMessage(stageId);
    this.blockedAlert = { stageId, message: reason, ts: Date.now() };
    this.notify('dependency_blocked', this.blockedAlert);
    if (window.showToast) {
      window.showToast(reason, 'error', 'bottom');
    }
    return { ok: false, reason };
  },

  setPreferredParallelStage(stageId) {
    if (stageId !== '03' && stageId !== '04') return;
    this.preferredParallelStageId = stageId;
    this.blockedAlert = null;
    this.notify('parallel_choice_changed', stageId);
  },

  // Crear / desbloquear una etapa desde el compositor paso a paso
  unlockStageWithPrompt(stageId, rawPrompt) {
    const available = this.getNextAvailableStageIds();
    const targetId = stageId || (available.length > 1 && available.includes(this.preferredParallelStageId) ? this.preferredParallelStageId : available[0]);

    if (!targetId || !available.includes(targetId)) {
      const reason = this.getBlockedDependencyMessage(stageId || '05');
      this.blockedAlert = { stageId: stageId || '05', message: reason, ts: Date.now() };
      this.notify('dependency_blocked', this.blockedAlert);
      return { ok: false, reason };
    }

    const st = this.stages[targetId];
    const cleanPrompt = (rawPrompt || '').trim() || st.defaultPrompt;

    // Alinear paralelismo inicial de Etapa 04 con las particiones de Etapa 02 si ya existe
    if (targetId === '04' && this.stages['02'] && this.stages['02'].unlocked) {
      const p02 = this.stages['02'].params.partitions;
      if (['1', '3', '6', '12'].includes(p02)) {
        st.params.shufflePartitions = p02;
      }
    }

    st.unlocked = true;
    st.collapsed = false;
    st.intentPrompt = cleanPrompt;
    st.originalIntentPrompt = cleanPrompt;
    st.loadRate = this.globalLoadRate;
    if (!this.unlockOrder.includes(targetId)) {
      this.unlockOrder.push(targetId);
    }

    this.activeStageId = targetId;
    this.blockedAlert = null;
    this.syncActiveBranchState();

    if (window.showToast) {
      window.showToast(`Etapa ${targetId} (${st.railTitle}) lista para revisar asunciones y código.`, 'success', 'top');
    }

    this.notify('stage_unlocked', { stageId: targetId });
    return { ok: true, stageId: targetId };
  },

  // ============================================================================
  // BLOQUE B: EDICIÓN DE ASUNCIONES → CÓDIGO REACTIVO + PROPAGACIÓN DOWNSTREAM
  // ============================================================================
  updateStageAssumption(stageId, key, value, options = {}) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return null;

    const oldVal = st.params[key];
    if (oldVal === String(value) && !options.force) return null;

    st.params[key] = String(value);
    st.manualCode = null; // Volver al código reactivo sincronizado con asunciones
    st.codeEditMode = false;

    const upstream = this.getUpstreamContext(stageId);
    const generated = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, upstream, [key]);
    this.flashSeq += 1;
    st.lastAffectedLines = generated.affectedLines;
    st.lastFlashToken = this.flashSeq;

    // Si la etapa ya se había ejecutado, recalcular métricas de verificación al instante
    if (st.executionResult) {
      st.executionResult = PipelineSimulator.evaluateStage(stageId, st.params, st.loadRate, st.customAssumptions, upstream);
    }

    // Propagación de dependencias (Kazemitabaar et al. UIST 2024):
    // Si la etapa ya estaba verificada, avisar a las etapas posteriores dependientes
    const schemaItem = (CodeTemplates.ASSUMPTION_SCHEMAS[stageId] || []).find(item => item.key === key);
    const optLabel = schemaItem
      ? ((schemaItem.options.find(o => o.value === String(value)) || {}).label || value)
      : value;
    const changeSummary = `${schemaItem ? schemaItem.label : key}: ${optLabel}`;

    const impactedDownstream = this.markDownstreamStale(stageId, key, String(value), changeSummary);

    this.syncActiveBranchState();
    this.notify('assumption_updated', {
      stageId,
      changedKeys: [key],
      affectedLines: generated.affectedLines,
      flashToken: st.lastFlashToken,
      impactedDownstream
    });

    return { affectedLines: generated.affectedLines, impactedDownstream };
  },

  applyStageAssumptionPatch(stageId, patch, toastMessage = null) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked || !patch) return null;

    const changedKeys = [];
    const summaries = [];
    Object.entries(patch).forEach(([k, v]) => {
      if (st.params[k] !== String(v)) {
        st.params[k] = String(v);
        changedKeys.push(k);
        const schemaItem = (CodeTemplates.ASSUMPTION_SCHEMAS[stageId] || []).find(item => item.key === k);
        const optLabel = schemaItem
          ? ((schemaItem.options.find(o => o.value === String(v)) || {}).label || v)
          : v;
        summaries.push(`${schemaItem ? schemaItem.label : k}: ${optLabel}`);
      }
    });

    if (changedKeys.length === 0) return null;

    st.manualCode = null;
    st.codeEditMode = false;

    const upstream = this.getUpstreamContext(stageId);
    const generated = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, upstream, changedKeys);
    this.flashSeq += 1;
    st.lastAffectedLines = generated.affectedLines;
    st.lastFlashToken = this.flashSeq;

    // Re-evaluar ejecución automáticamente tras aplicar patch óptimo
    st.executionResult = PipelineSimulator.evaluateStage(stageId, st.params, st.loadRate, st.customAssumptions, upstream);

    const impactedDownstream = [];
    changedKeys.forEach((k, idx) => {
      const list = this.markDownstreamStale(stageId, k, st.params[k], summaries[idx] || k);
      list.forEach(id => {
        if (!impactedDownstream.includes(id)) impactedDownstream.push(id);
      });
    });

    this.syncActiveBranchState();
    if (toastMessage && window.showToast) {
      window.showToast(toastMessage, 'success', 'top');
    }

    this.notify('assumption_updated', {
      stageId,
      changedKeys,
      affectedLines: generated.affectedLines,
      flashToken: st.lastFlashToken,
      impactedDownstream
    });
    return { affectedLines: generated.affectedLines, impactedDownstream };
  },

  addCustomAssumption(stageId, rawText) {
    const st = this.stages[stageId];
    const clean = (rawText || '').trim();
    if (!st || !st.unlocked || !clean) return false;

    if (!st.customAssumptions.includes(clean)) {
      st.customAssumptions.push(clean);
    }
    const newIdx = st.customAssumptions.indexOf(clean);
    st.manualCode = null;
    st.codeEditMode = false;

    const upstream = this.getUpstreamContext(stageId);
    const generated = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, upstream, [`custom:${newIdx}`, 'custom']);
    this.flashSeq += 1;
    st.lastAffectedLines = generated.affectedLines;
    st.lastFlashToken = this.flashSeq;

    if (st.executionResult) {
      st.executionResult = PipelineSimulator.evaluateStage(stageId, st.params, st.loadRate, st.customAssumptions, upstream);
    }

    const impactedDownstream = this.markDownstreamStale(stageId, 'custom', clean, `Asunción añadida: "${clean.slice(0, 48)}"`);
    this.syncActiveBranchState();

    if (window.showToast) {
      window.showToast(`Asunción añadida a Etapa ${stageId}. Código actualizado.`, 'success', 'top');
    }

    this.notify('assumption_updated', {
      stageId,
      changedKeys: ['custom'],
      affectedLines: generated.affectedLines,
      flashToken: st.lastFlashToken,
      impactedDownstream
    });
    return true;
  },

  removeCustomAssumption(stageId, index) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked || index < 0 || index >= st.customAssumptions.length) return false;

    st.customAssumptions.splice(index, 1);
    st.manualCode = null;
    const upstream = this.getUpstreamContext(stageId);
    const generated = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, upstream, ['custom']);
    this.flashSeq += 1;
    st.lastAffectedLines = generated.affectedLines;
    st.lastFlashToken = this.flashSeq;

    if (st.executionResult) {
      st.executionResult = PipelineSimulator.evaluateStage(stageId, st.params, st.loadRate, st.customAssumptions, upstream);
    }

    this.syncActiveBranchState();
    this.notify('assumption_updated', {
      stageId,
      changedKeys: ['custom'],
      affectedLines: generated.affectedLines,
      flashToken: st.lastFlashToken,
      impactedDownstream: []
    });
    return true;
  },

  markDownstreamStale(sourceStageId, changedKey, changedVal, changeSummary) {
    const src = this.stages[sourceStageId];
    if (!src || !src.verified) return [];

    const downstreamIds = this.DEPENDENCY_DOWNSTREAM[sourceStageId] || [];
    const impacted = [];

    downstreamIds.forEach(depId => {
      const dep = this.stages[depId];
      if (!dep || !dep.unlocked) return;

      // Construir sincronización automática sugerida preservando parches previos del mismo origen
      const prevSync = (dep.staleUpstream && dep.staleUpstream.sourceStageId === sourceStageId && dep.staleUpstream.syncPatch)
        ? { ...dep.staleUpstream.syncPatch }
        : {};
      if (sourceStageId === '02' && changedKey === 'partitions' && depId === '04') {
        if (['1', '3', '6', '12'].includes(changedVal)) {
          prevSync.shufflePartitions = changedVal;
        }
      }

      const prevSummary = (dep.staleUpstream && dep.staleUpstream.sourceStageId === sourceStageId && dep.staleUpstream.changedSummary && dep.staleUpstream.changedSummary !== changeSummary)
        ? `${dep.staleUpstream.changedSummary}; ${changeSummary}`
        : changeSummary;

      dep.staleUpstream = {
        sourceStageId,
        sourceTitle: src.shortTitle,
        changedSummary: prevSummary,
        syncPatch: prevSync,
        ts: Date.now()
      };
      impacted.push(depId);
    });

    return impacted;
  },

  syncAndReverifyStage(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return false;

    const patch = (st.staleUpstream && st.staleUpstream.syncPatch) ? st.staleUpstream.syncPatch : {};
    const changedKeys = ['upstream'];
    Object.entries(patch).forEach(([k, v]) => {
      st.params[k] = String(v);
      changedKeys.push(k);
    });

    st.staleUpstream = null;
    st.manualCode = null;
    st.codeEditMode = false;

    const upstream = this.getUpstreamContext(stageId);
    const generated = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, upstream, changedKeys);
    this.flashSeq += 1;
    st.lastAffectedLines = generated.affectedLines.length > 0 ? generated.affectedLines : [1, 2];
    st.lastFlashToken = this.flashSeq;

    st.executionResult = PipelineSimulator.evaluateStage(stageId, st.params, st.loadRate, st.customAssumptions, upstream);
    st.verified = true;
    this.syncActiveBranchState();

    if (window.showToast) {
      window.showToast(`Etapa ${stageId} sincronizada y re-verificada con los cambios previos.`, 'success', 'top');
    }

    this.notify('stage_verified', {
      stageId,
      affectedLines: st.lastAffectedLines,
      flashToken: st.lastFlashToken,
      syncedFromUpstream: true
    });
    return true;
  },

  // ============================================================================
  // BLOQUE C: VERIFICAR Y EJECUTAR ETAPA + SIMULADOR DE CARGA
  // ============================================================================
  setStageLoadRate(stageId, rate) {
    const parsed = parseInt(rate, 10) || 5000;
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return null;

    st.loadRate = parsed;
    this.globalLoadRate = parsed;
    const upstream = this.getUpstreamContext(stageId);
    st.executionResult = PipelineSimulator.evaluateStage(stageId, st.params, parsed, st.customAssumptions, upstream);
    this.syncActiveBranchState();
    this.notify('load_evaluated', { stageId, result: st.executionResult });
    return st.executionResult;
  },

  verifyAndExecuteStage(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return null;

    const upstream = this.getUpstreamContext(stageId);
    const result = PipelineSimulator.evaluateStage(stageId, st.params, st.loadRate, st.customAssumptions, upstream);
    st.executionResult = result;
    st.staleUpstream = null;

    const wasVerified = st.verified;
    st.verified = true;
    this.activeStageId = stageId;
    this.blockedAlert = null;
    this.syncActiveBranchState();

    const verifiedCount = this.getVerifiedCount();
    const nextAvail = this.getNextAvailableStageIds();

    if (window.showToast) {
      if (result.status === 'bottleneck') {
        window.showToast(`Etapa ${stageId} ejecutada con alerta de cuello de botella (${result.latencyMs} ms). Revisa la mejora sugerida.`, 'warning', 'top');
      } else if (verifiedCount >= 5) {
        window.showToast('¡5/5 etapas verificadas! Ya puedes exportar el código consolidado y la guía del equipo.', 'success', 'top');
      } else if (!wasVerified && nextAvail.length > 1) {
        window.showToast(`Etapa ${stageId} verificada. Ahora puedes continuar con 03 (HDFS) o 04 (Tiempo Real) en cualquier orden.`, 'success', 'top');
      } else if (!wasVerified && nextAvail.length === 1) {
        window.showToast(`Etapa ${stageId} verificada. Etapa ${nextAvail[0]} desbloqueada abajo.`, 'success', 'top');
      } else {
        window.showToast(`Etapa ${stageId} re-verificada correctamente (${result.latencyMs} ms).`, 'success', 'top');
      }
    }

    this.notify('stage_verified', { stageId, result, newlyUnlockedNext: !wasVerified ? nextAvail : [] });
    return result;
  },

  applyOptimalBottleneckFix(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return false;

    const upstream = this.getUpstreamContext(stageId);
    const evalRes = st.executionResult || PipelineSimulator.evaluateStage(stageId, st.params, st.loadRate, st.customAssumptions, upstream);
    if (!evalRes || !evalRes.optimalFix || !evalRes.optimalFix.patch) return false;

    this.applyStageAssumptionPatch(
      stageId,
      evalRes.optimalFix.patch,
      `Mejora óptima aplicada en Etapa ${stageId}. Código y métricas actualizados.`
    );
    return true;
  },

  setManualCode(stageId, codeText) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return;
    st.manualCode = String(codeText || '');
    this.syncActiveBranchState();
  },

  toggleCodeEditMode(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return;
    if (!st.codeEditMode && st.manualCode === null) {
      const gen = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, this.getUpstreamContext(stageId));
      st.manualCode = gen.rawCode;
    }
    st.codeEditMode = !st.codeEditMode;
    this.syncActiveBranchState();
    this.notify('stage_ui_toggled', { stageId });
  },

  // ============================================================================
  // BLOQUE A: REFINAR INTENCIÓN (Antes vs. Descripción ideal) + SOLO EXPLICAR
  // ============================================================================
  toggleRefinePanel(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return;
    st.refinePanelOpen = !st.refinePanelOpen;
    if (st.refinePanelOpen) st.sideExplainOpen = false;
    this.notify('stage_ui_toggled', { stageId });
  },

  applyIntentRefinement(stageId, expectationText, idealPromptText = null, presetPatch = null) {
    const st = this.stages[stageId];
    const cleanExp = (expectationText || '').trim();
    if (!st || !st.unlocked || !cleanExp) return false;

    const beforeText = st.originalIntentPrompt || st.intentPrompt;
    const afterText = (idealPromptText || '').trim()
      || `Para la ${st.shortTitle}, implementar específicamente: ${cleanExp}.`;

    st.intentPrompt = afterText;
    st.refinedComparison = {
      before: beforeText,
      after: afterText,
      expectation: cleanExp,
      tip: `Especificar "${cleanExp.slice(0, 68)}" evita configuraciones ambiguas desde el primer intento.`
    };
    st.refinePanelOpen = false;

    // Inferir mejoras de parámetros estructurados según la intención o el preset
    const patch = presetPatch ? { ...presetPatch } : this.inferParamPatchFromIntent(stageId, cleanExp);
    if (patch && Object.keys(patch).length > 0) {
      this.applyStageAssumptionPatch(stageId, patch);
    } else {
      this.addCustomAssumption(stageId, cleanExp);
    }

    if (window.showToast) {
      window.showToast(`Intención refinada en Etapa ${stageId}. Revisa la comparación Antes vs. Ideal.`, 'success', 'top');
    }
    this.syncActiveBranchState();
    this.notify('intent_refined', { stageId });
    return true;
  },

  inferParamPatchFromIntent(stageId, text) {
    const low = String(text || '').toLowerCase();
    if (stageId === '01') {
      if (low.includes('avro') || low.includes('lz4')) return { producers: '4', format: 'avro', compression: 'lz4', lingerMs: '10', partitionKey: 'device_id' };
      return { producers: '4', format: 'json', partitionKey: 'device_id', lingerMs: '10' };
    }
    if (stageId === '02') {
      if (low.includes('6') || low.includes('15,000') || low.includes('crít') || low.includes('escalar')) {
        return { partitions: '6', replication: '3', consumerGroups: '2_independent' };
      }
      return { partitions: '3', replication: '3', consumerGroups: '2_independent', retentionHours: '24' };
    }
    if (stageId === '03') {
      if (low.includes('compact') || low.includes('5 min') || low.includes('zstd')) {
        return { hdfsReplication: '3', blockSizeMb: '128', fileFormat: 'parquet', compression: 'zstd', partitionBy: 'fecha', compactionTrigger: '5 minutes' };
      }
      return { hdfsReplication: '3', blockSizeMb: '128', fileFormat: 'parquet', compression: 'snappy', partitionBy: 'fecha' };
    }
    if (stageId === '04') {
      if (low.includes('checkpoint') || low.includes('paralel')) {
        return { watermark: '10 seconds', shufflePartitions: '6', checkpoint: 'enabled', outputMode: 'update' };
      }
      return { windowDuration: '5 seconds', watermark: '10 seconds', outputMode: 'update', checkpoint: 'enabled' };
    }
    if (stageId === '05') {
      if (low.includes('aqe') || low.includes('adapt')) {
        return { aqeEnabled: 'true', partitionPruning: 'date_range', outputFormat: 'parquet' };
      }
      return { aqeEnabled: 'true', partitionPruning: 'date_range', writeMode: 'overwrite', outputFormat: 'parquet' };
    }
    return {};
  },

  toggleSideExplain(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return;
    st.sideExplainOpen = !st.sideExplainOpen;
    if (st.sideExplainOpen) st.refinePanelOpen = false;
    this.notify('stage_ui_toggled', { stageId });
  },

  // Pregunta conceptual sin modificar asunciones ni código ("Solo Explicar" / Side Conversation UIST 2024)
  askSideQuestion(stageId, questionText) {
    const st = this.stages[stageId];
    const clean = (questionText || '').trim();
    if (!st || !st.unlocked || !clean) return false;

    const low = clean.toLowerCase();
    const guide = st.studentGuide || {};
    let answer = '';

    if (low.includes('partici') || low.includes('kafka')) {
      answer = 'Cada partición actúa como un carril independiente dentro del tópico. Con 3 a 6 particiones varios consumidores procesan en paralelo sin acumular retraso; con 1 sola partición todo se encola en fila.';
    } else if (low.includes('grupo') || low.includes('consumidor')) {
      answer = 'Tener 2 grupos independientes (grupo-tiempo-real y grupo-hdfs) permite que ambas rutas reciban el 100% de los eventos a su propio ritmo, sin interferirse.';
    } else if (low.includes('watermark') || low.includes('tard')) {
      answer = 'El watermark define cuánto tiempo esperar eventos que llegaron con retraso por la red (ej. 10 s). Sin watermark, Spark acumula estado en RAM sin límite y termina fallando.';
    } else if (low.includes('parquet') || low.includes('csv') || low.includes('hdfs') || low.includes('replic')) {
      answer = 'HDFS divide los archivos en bloques de 128 MB con 3 copias en servidores distintos (dfs.replication=3). Guardar en formato columnar Parquet con partición por fecha reduce espacio y acelera las lecturas de Spark Batch.';
    } else if (low.includes('aqe') || low.includes('batch') || low.includes('localidad')) {
      answer = 'Spark Batch lee directamente los bloques distribuidos de HDFS en paralelo. Activar AQE (Adaptive Query Execution) balancea automáticamente particiones desiguales en agrupaciones históricas.';
    } else if (low.includes('clave') || low.includes('key') || low.includes('lz4') || low.includes('avro')) {
      answer = 'La clave de partición (device_id) asegura que los eventos de un mismo sensor viajen ordenados a la misma partición, mientras LZ4 y Avro reducen drásticamente el ancho de banda en picos de 15,000 ev/s.';
    } else {
      answer = `${guide.what || st.summary} ${guide.analogy ? `Analogía: ${guide.analogy}` : ''}`.trim();
    }

    st.sideChat.push({ sender: 'user', text: clean });
    st.sideChat.push({ sender: 'ai', text: answer });
    this.syncActiveBranchState();
    this.notify('side_explain_updated', { stageId });
    return true;
  },

  // ============================================================================
  // RESTABLECER ETAPA (HTA 2.4.2.2) Y REINICIAR DISEÑO
  // ============================================================================
  resetStage(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return false;

    const fresh = this.createFreshStageState(stageId);
    st.params = fresh.params;
    st.customAssumptions = [];
    st.manualCode = null;
    st.codeEditMode = false;
    st.intentPrompt = st.originalIntentPrompt || fresh.defaultPrompt;
    st.refinedComparison = null;
    st.refinePanelOpen = false;
    st.staleUpstream = null;

    const upstream = this.getUpstreamContext(stageId);
    const allKeys = Object.keys(st.params);
    const gen = CodeTemplates.generateStageCode(stageId, st.params, [], upstream, allKeys);
    this.flashSeq += 1;
    st.lastAffectedLines = gen.affectedLines;
    st.lastFlashToken = this.flashSeq;

    if (st.executionResult) {
      st.executionResult = PipelineSimulator.evaluateStage(stageId, st.params, st.loadRate, [], upstream);
    }

    this.syncActiveBranchState();
    if (window.showToast) {
      window.showToast(`Etapa ${stageId} restablecida a sus asunciones y código originales.`, 'info', 'top');
    }
    this.notify('stage_reset', { stageId });
    return true;
  },

  toggleStageCollapse(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return;
    st.collapsed = !st.collapsed;
    this.syncActiveBranchState();
    this.notify('stage_ui_toggled', { stageId });
  },

  resetAllPipeline() {
    if (!this.activeScenario) return;
    this.loadScenario(this.activeScenario.id);
    if (window.showToast) {
      window.showToast('Diseño reiniciado a 0/5 etapas verificadas.', 'info', 'top');
    }
  },

  // ============================================================================
  // ACCIONES DE EVALUADOR / DISEÑADOR (MODO LIBRE Y VERIFICAR TODO)
  // ============================================================================
  toggleFreeMode() {
    if (!this.isFreeMode) {
      this._savedGuidedSnapshot = {
        stages: JSON.parse(JSON.stringify(this.stages)),
        unlockOrder: [...this.unlockOrder],
        activeStageId: this.activeStageId
      };
      this.isFreeMode = true;
      CodeTemplates.STAGE_ORDER.forEach(id => {
        this.stages[id].unlocked = true;
        if (!this.unlockOrder.includes(id)) this.unlockOrder.push(id);
      });
      if (!this.activeStageId) this.activeStageId = '01';
    } else {
      this.isFreeMode = false;
      if (this._savedGuidedSnapshot) {
        this.stages = this._savedGuidedSnapshot.stages;
        this.unlockOrder = this._savedGuidedSnapshot.unlockOrder;
        this.activeStageId = this._savedGuidedSnapshot.activeStageId;
        this._savedGuidedSnapshot = null;
      }
    }
    this.syncActiveBranchState();
    this.notify('mode_changed', { isFreeMode: this.isFreeMode });
  },

  verifyAllStagesNow() {
    this.blockedAlert = null;
    CodeTemplates.STAGE_ORDER.forEach(id => {
      const st = this.stages[id];
      st.unlocked = true;
      st.staleUpstream = null;
      st.collapsed = id !== '05';
      if (!this.unlockOrder.includes(id)) this.unlockOrder.push(id);
      const upstream = this.getUpstreamContext(id);
      st.executionResult = PipelineSimulator.evaluateStage(id, st.params, st.loadRate, st.customAssumptions, upstream);
      st.verified = true;
    });
    this.activeStageId = '05';
    this.syncActiveBranchState();
    if (window.showToast) {
      window.showToast('Las 5 etapas fueron desbloqueadas y verificadas (5/5).', 'success', 'top');
    }
    this.notify('all_verified', {});
  },

  // ============================================================================
  // MULTIRAMAS / HIPÓTESIS (MÁX. 5 RAMAS + COMPARACIÓN + ELIMINAR/DESHACER)
  // ============================================================================
  syncActiveBranchState() {
    const active = this.getActiveBranch();
    if (!active) return;
    active.stages = this.stages;
    active.unlockOrder = this.unlockOrder;
    active.activeStageId = this.activeStageId;
    active.globalLoadRate = this.globalLoadRate;
  },

  getActiveBranch() {
    return this.branches.find(b => b.id === this.activeBranchId) || this.branches[0] || null;
  },

  setActiveBranch(branchId) {
    this.syncActiveBranchState();
    const target = this.branches.find(b => b.id === branchId);
    if (!target) return false;

    this.activeBranchId = target.id;
    this.stages = target.stages;
    this.unlockOrder = target.unlockOrder;
    this.activeStageId = target.activeStageId;
    this.globalLoadRate = target.globalLoadRate || 5000;
    this.blockedAlert = null;

    this.notify('branch_changed', target);
    return true;
  },

  forkBranch({ stageId, title, summary, paramPatch = null, customAssumption = '' }) {
    this.syncActiveBranchState();
    if (this.branches.length >= this.MAX_ACTIVE_BRANCHES) {
      if (window.showToast) {
        window.showToast(`Límite de ${this.MAX_ACTIVE_BRANCHES} ramas alcanzado. Elimina una hipótesis antes de crear otra.`, 'warning', 'top');
      }
      return null;
    }

    const parent = this.getActiveBranch();
    const clonedStages = JSON.parse(JSON.stringify(this.stages));
    const clonedOrder = [...this.unlockOrder];
    const targetId = stageId && clonedStages[stageId] && clonedStages[stageId].unlocked
      ? stageId
      : (this.activeStageId || clonedOrder[clonedOrder.length - 1] || '01');

    if (!clonedStages[targetId].unlocked) {
      clonedStages[targetId].unlocked = true;
      if (!clonedOrder.includes(targetId)) clonedOrder.push(targetId);
    }

    const letter = String.fromCharCode(65 + Math.min(25, this._branchSeq));
    this._branchSeq += 1;
    const branchId = `branch-${Date.now().toString(36)}-${this._branchSeq}`;
    const cleanTitle = (title || `Alternativa en Etapa ${targetId}`).trim();
    const cleanSummary = (summary || `Hipótesis exploratoria creada desde Etapa ${targetId}`).trim();

    const targetStage = clonedStages[targetId];
    const changedKeys = [];
    if (paramPatch && typeof paramPatch === 'object') {
      Object.entries(paramPatch).forEach(([k, v]) => {
        if (targetStage.params[k] !== undefined) {
          targetStage.params[k] = String(v);
          changedKeys.push(k);
        }
      });
    }
    if (customAssumption && customAssumption.trim()) {
      const cText = customAssumption.trim();
      if (!targetStage.customAssumptions.includes(cText)) {
        targetStage.customAssumptions.push(cText);
        changedKeys.push('custom', `custom:${targetStage.customAssumptions.length - 1}`);
      }
    }
    targetStage.manualCode = null;
    targetStage.collapsed = false;

    const newBranch = {
      id: branchId,
      name: `Hipótesis ${letter} — ${cleanTitle}`,
      shortName: `Hipótesis ${letter} (${cleanTitle.slice(0, 18)})`,
      parentBranchId: parent ? parent.id : 'branch-a',
      forkedFromStageId: targetId,
      forkSummary: cleanSummary,
      status: 'active',
      stages: clonedStages,
      unlockOrder: clonedOrder,
      activeStageId: targetId,
      globalLoadRate: this.globalLoadRate
    };

    this.branches.push(newBranch);
    this.activeBranchId = branchId;
    this.stages = newBranch.stages;
    this.unlockOrder = newBranch.unlockOrder;
    this.activeStageId = targetId;

    const upstream = this.getUpstreamContext(targetId);
    const gen = CodeTemplates.generateStageCode(targetId, targetStage.params, targetStage.customAssumptions, upstream, changedKeys.length ? changedKeys : ['meta']);
    this.flashSeq += 1;
    targetStage.lastAffectedLines = gen.affectedLines;
    targetStage.lastFlashToken = this.flashSeq;
    targetStage.executionResult = PipelineSimulator.evaluateStage(targetId, targetStage.params, targetStage.loadRate, targetStage.customAssumptions, upstream);

    this.notify('branch_created', newBranch);
    if (window.showToast) {
      window.showToast(`Creada ${newBranch.shortName}. Rama A (Base) permanece intacta.`, 'success', 'top');
    }
    return newBranch;
  },

  deleteBranch(branchId) {
    const idToRemove = branchId || this.activeBranchId;
    if (idToRemove === 'branch-a' || this.branches.length <= 1) {
      if (window.showToast) {
        window.showToast('La Rama A (Base) está protegida y no puede eliminarse.', 'warning', 'top');
      }
      return false;
    }

    this.syncActiveBranchState();
    const idx = this.branches.findIndex(b => b.id === idToRemove);
    if (idx < 0) return false;

    const removed = this.branches.splice(idx, 1)[0];
    this.lastRemovedBranchSnapshot = {
      branch: JSON.parse(JSON.stringify(removed)),
      index: idx
    };

    const fallback = this.branches[Math.max(0, idx - 1)] || this.branches[0];
    this.activeBranchId = fallback.id;
    this.stages = fallback.stages;
    this.unlockOrder = fallback.unlockOrder;
    this.activeStageId = fallback.activeStageId;
    this.globalLoadRate = fallback.globalLoadRate || 5000;

    this.notify('branch_deleted', { removed, active: fallback });
    if (window.showToast) {
      window.showToast(`Rama "${removed.shortName}" eliminada. Puedes recuperarla con Deshacer.`, 'info', 'top');
    }
    return true;
  },

  undoRemoveBranch() {
    if (!this.lastRemovedBranchSnapshot) return false;
    this.syncActiveBranchState();
    const { branch, index } = this.lastRemovedBranchSnapshot;
    const insertAt = Math.min(index, this.branches.length);
    this.branches.splice(insertAt, 0, branch);
    this.lastRemovedBranchSnapshot = null;

    this.activeBranchId = branch.id;
    this.stages = branch.stages;
    this.unlockOrder = branch.unlockOrder;
    this.activeStageId = branch.activeStageId;
    this.globalLoadRate = branch.globalLoadRate || 5000;

    this.notify('branch_restored', branch);
    if (window.showToast) {
      window.showToast(`Rama "${branch.shortName}" restaurada intacta.`, 'success', 'top');
    }
    return true;
  },

  // Comparación lado a lado entre Rama A (Base) y otra hipótesis
  getBranchComparison(baseBranchId = 'branch-a', otherBranchId = null) {
    this.syncActiveBranchState();
    const base = this.branches.find(b => b.id === baseBranchId) || this.branches[0];
    const targetId = otherBranchId || (this.activeBranchId !== base.id ? this.activeBranchId : (this.branches[1] && this.branches[1].id));
    const other = this.branches.find(b => b.id === targetId);
    if (!base || !other || base.id === other.id) return null;

    const evalLoad = 15000; // Comparar estrés en 15k ev/s para revelar impacto técnico real
    const rows = CodeTemplates.STAGE_ORDER.map(stageId => {
      const sb = base.stages[stageId];
      const so = other.stages[stageId];
      const upB = {
        ingestFormat: base.stages['01'].params.format,
        ingestCompression: base.stages['01'].params.compression,
        topicName: base.stages['02'].params.topicName,
        partitions: base.stages['02'].params.partitions,
        fileFormat: base.stages['03'].params.fileFormat,
        hdfsCompression: base.stages['03'].params.compression,
        hdfsReplication: base.stages['03'].params.hdfsReplication
      };
      const upO = {
        ingestFormat: other.stages['01'].params.format,
        ingestCompression: other.stages['01'].params.compression,
        topicName: other.stages['02'].params.topicName,
        partitions: other.stages['02'].params.partitions,
        fileFormat: other.stages['03'].params.fileFormat,
        hdfsCompression: other.stages['03'].params.compression,
        hdfsReplication: other.stages['03'].params.hdfsReplication
      };

      const changedParams = [];
      (CodeTemplates.ASSUMPTION_SCHEMAS[stageId] || []).forEach(item => {
        if (sb.params[item.key] !== so.params[item.key]) {
          const lblB = (item.options.find(o => o.value === sb.params[item.key]) || {}).label || sb.params[item.key];
          const lblO = (item.options.find(o => o.value === so.params[item.key]) || {}).label || so.params[item.key];
          changedParams.push({ label: item.label, baseVal: lblB, otherVal: lblO });
        }
      });

      const resB = PipelineSimulator.evaluateStage(stageId, sb.params, evalLoad, sb.customAssumptions, upB);
      const resO = PipelineSimulator.evaluateStage(stageId, so.params, evalLoad, so.customAssumptions, upO);
      const codeB = CodeTemplates.generateStageCode(stageId, sb.params, sb.customAssumptions, upB).rawCode;
      const codeO = CodeTemplates.generateStageCode(stageId, so.params, so.customAssumptions, upO).rawCode;

      return {
        stageId,
        title: sb.shortTitle,
        unlocked: sb.unlocked || so.unlocked,
        changedParams,
        customDiff: so.customAssumptions.filter(c => !sb.customAssumptions.includes(c)),
        metricsBase: resB,
        metricsOther: resO,
        codeBase: codeB,
        codeOther: codeO,
        hasDiff: changedParams.length > 0 || codeB !== codeO
      };
    });

    return { base, other, evalLoad, rows };
  },

  // ============================================================================
  // EXPORTACIÓN CONSOLIDADA: CÓDIGO REAL (.py / .sh) + GUÍA DEL EQUIPO (≤ 5)
  // ============================================================================
  getStageCodeText(stageId) {
    const st = this.stages[stageId];
    if (!st) return '';
    if (st.manualCode !== null) return st.manualCode;
    return CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, this.getUpstreamContext(stageId)).rawCode;
  },

  getConsolidatedCodeBundle() {
    const activeBranch = this.getActiveBranch();
    const header = [
      '#!/usr/bin/env python3',
      '# ============================================================================',
      `# DATAFORGE — Código Consolidado del Pipeline Big Data (${activeBranch ? activeBranch.name : 'Rama A'})`,
      `# Etapas verificadas: ${this.getVerifiedCount()}/${this.getTotalStages()}`,
      '# ============================================================================',
      ''
    ].join('\n');

    const blocks = CodeTemplates.STAGE_ORDER.map(id => {
      const st = this.stages[id];
      const statusTxt = this.isStageVerified(id) ? 'VERIFICADA' : (st.unlocked ? 'EN REVISIÓN' : 'PENDIENTE');
      const code = this.getStageCodeText(id);
      return [
        `# ----------------------------------------------------------------------------`,
        `# ARCHIVO: ${st.filename} | ${st.shortTitle} (${statusTxt})`,
        `# ----------------------------------------------------------------------------`,
        code,
        ''
      ].join('\n');
    }).join('\n');

    return `${header}\n${blocks}`;
  },

  getConsolidatedMarkdownGuide() {
    const sc = this.activeScenario || {};
    const activeBranch = this.getActiveBranch();
    const reqs = this.getMandatoryRequirementsStatus();
    const verifiedCount = this.getVerifiedCount();
    const isDes = window.isDesignerMode && window.isDesignerMode();

    const reqLines = reqs.map(r => `- [${r.done ? 'x' : ' '}] ${r.shortLabel}: ${r.fullText}`).join('\n');

    const stageSections = CodeTemplates.STAGE_ORDER.map(id => {
      const st = this.stages[id];
      const statusTxt = this.isStageVerified(id) ? '✓ Verificada' : (st.unlocked ? '⏳ En edición' : '○ Pendiente');
      const schema = CodeTemplates.ASSUMPTION_SCHEMAS[id] || [];
      const assumptionsMd = schema.map(item => {
        const val = st.params[item.key];
        const opt = item.options.find(o => o.value === val);
        return `  - **${item.label}:** ${opt ? opt.label : val}`;
      }).concat((st.customAssumptions || []).map(c => `  - **Asunción adicional:** ${c}`)).join('\n');

      const metricsLine = st.executionResult
        ? `- **Verificación (${PipelineSimulator.formatInt(st.executionResult.loadRate)} ev/s):** Latencia ${st.executionResult.latencyMs} ms · HDFS ${st.executionResult.hdfsGbPerHour} GB/h · Estado: ${st.executionResult.status === 'healthy' ? 'Saludable' : (st.executionResult.status === 'degraded' ? 'Degradado' : 'Cuello de botella')}\n`
        : '';

      const langTag = st.language === 'bash' ? 'bash' : 'python';
      const code = this.getStageCodeText(id);

      return `### Etapa ${id} — ${st.label} (${statusTxt})
- **Archivo:** \`${st.filename}\`
- **Sub-objetivo:** ${st.subgoal}
${metricsLine}- **Asunciones configuradas:**
${assumptionsMd}

\`\`\`${langTag}
${code}
\`\`\``;
    }).join('\n\n');

    const title = isDes
      ? '# Guía Técnica y Código Consolidado — DATAFORGE (Evaluación Big Data)'
      : '# Código Consolidado y Guía de Implementación — Pipeline de Datos';

    return `${title}

## 1. Resumen del proyecto y rama exportada
- **Escenario:** ${sc.problem_statement || 'Plataforma distribuida de pipeline de datos (Streaming + HDFS + Tiempo Real + Batch).'}
- **Rama activa:** ${activeBranch ? activeBranch.name : 'Rama A (Base)'}
- **Progreso verificado:** ${verifiedCount}/${this.getTotalStages()} etapas
- **Flujo de arquitectura:**
  - Ingesta: \`01_producer.py\` → \`02_kafka_setup.sh\`
  - Ruta Tiempo Real: \`02 Apache Kafka (grupo-tiempo-real)\` → \`04_spark_streaming.py\`
  - Ruta Histórica + Batch: \`02 Apache Kafka (grupo-hdfs)\` → \`03_hdfs_ingest.py\` → \`05_spark_batch.py\`

## 2. Verificación de requisitos (${reqs.filter(r => r.done).length}/4 completados)
${reqLines}

## 3. Código y asunciones por etapa
${stageSections}

## 4. Guía de reparto para el equipo (máximo 5 integrantes)
1. **Integrante 1 (Etapa 01 — Ingesta):** Implementar \`01_producer.py\` con múltiples productores concurrentes, clave de reparto y pruebas de rendimiento.
2. **Integrante 2 (Etapa 02 — Streaming):** Desplegar Apache Kafka, ejecutar \`02_kafka_setup.sh\` y validar ambos grupos independientes de consumidores.
3. **Integrante 3 (Etapa 03 — HDFS):** Configurar NameNode/DataNodes (\`dfs.replication=${this.stages['03']?.params?.hdfsReplication || 3}\`), ejecutar \`03_hdfs_ingest.py\` y comprobar bloques en \`/data/raw/\`.
4. **Integrante 4 (Etapa 04 — Tiempo Real):** Ejecutar \`04_spark_streaming.py\`, verificar ventanas con watermark y demostrar alertas en vivo bajo picos de carga.
5. **Integrante 5 (Etapa 05 — Batch e Integración):** Ejecutar \`05_spark_batch.py\` sobre HDFS, validar reportes en \`/data/gold/\` y consolidar la documentación del equipo.
`;
  }
};

window.AppState = AppState;
