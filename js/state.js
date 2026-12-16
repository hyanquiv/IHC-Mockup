/**
 * DATAFORGE — Conversational AI Stepwise Store + Dynamic Visual Artifact Sync
 * Arquitectura Lambda de 5 etapas (01 → 02 → [03 ∥ 04] → 05), hilo conversacional
 * cronológico, refinamiento contextual desde el chat, propagación downstream y Split Card local (1 hipótesis).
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
  theme: 'dark',
  isFreeMode: false,
  preferredParallelStageId: '03',
  activeStageId: null,
  refiningStageId: null,
  askingStageId: null,
  ephemeralNotice: null,
  flashSeq: 0,

  DEPENDENCY_DOWNSTREAM: {
    '01': ['02', '03', '04', '05'],
    '02': ['03', '04', '05'],
    '03': ['05'],
    '04': [],
    '05': []
  },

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

  // Estado por rama activa
  stages: {},
  unlockOrder: [],
  chatTurns: [], // [{ id, type: 'stage'|'complete', stageId?, userText? }]
  generalQuestions: [], // Preguntas conceptuales antes de iniciar Etapa 01
  globalLoadRate: 5000,
  lastActionHtaPlan: 'Plan 1.1 · Descomponer problema inicial',

  // Split Card local (máximo 1 hipótesis activa a la vez) + deshacer adopción (5 s)
  localHypothesis: null,
  lastAdoptedUndoSnapshot: null,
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
      .replace(/\s*\(Gestalt[^)]*\)/gi, '')
      .replace(/\s*\(Tarea\s*\d+\)/gi, '')
      .replace(/\brúbrica\b/gi, 'objetivos')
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
      htaCode: dsNode.htaCode || `1.2.${stageId.replace(/^0/, '')}`,
      rubricBadge: dsNode.rubricBadge || '',
      subgoal: dsNode.subgoal || dsNode.summary || '',
      summary: dsNode.summary || '',
      defaultPrompt: dsNode.userPrompt || `Configurar ${meta.shortTitle}`,
      intentPrompt: dsNode.userPrompt || `Configurar ${meta.shortTitle}`,
      originalIntentPrompt: dsNode.userPrompt || `Configurar ${meta.shortTitle}`,
      refinedComparison: null,
      redefinePresets: JSON.parse(JSON.stringify(dsNode.redefinePresets || [])),
      studentGuide: JSON.parse(JSON.stringify(dsNode.studentGuide || { what: '', analogy: '', input: '', process: '', output: '', connRule: '', glossary: [] })),
      htaVerifications: JSON.parse(JSON.stringify(dsNode.htaVerifications || [])),
      params: CodeTemplates.getDefaultParams(stageId),
      customAssumptions: [],
      nestedQuestions: [],
      showAdvancedAssumptions: false,
      autoSyncNotice: null,
      manualCode: null,
      codeEditMode: false,
      unlocked: false,
      verified: false,
      unverifiedChanges: false,
      decisionStatus: 'unattempted', // 'unattempted' | 'needs_correction' | 'verified'
      selectedStrategyId: null,
      reasoningNote: '',
      feedbackHistory: [],
      companionTab: 'reason', // 'reason' | 'doubts' | 'code'
      collapsed: false,
      loadRate: this.globalLoadRate,
      executionResult: null,
      staleUpstream: null,
      lastAffectedLines: [],
      lastFlashToken: 0
    };
  },

  isStageDirty(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return false;
    const defaults = CodeTemplates.getDefaultParams(stageId);
    const paramsChanged = Object.keys(defaults).some(k => String(st.params[k]) !== String(defaults[k]));
    return Boolean(
      paramsChanged ||
      (st.customAssumptions && st.customAssumptions.length > 0) ||
      st.manualCode !== null ||
      st.refinedComparison !== null
    );
  },

  hasAdvancedKey(stageId, keys = []) {
    const schema = CodeTemplates.ASSUMPTION_SCHEMAS[stageId] || [];
    return keys.some(k => {
      if (k === 'custom' || String(k).startsWith('custom:')) return true;
      const item = schema.find(s => s.key === k);
      return Boolean(item && item.tier === 'advanced');
    });
  },

  toggleAdvancedAssumptions(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return;
    st.showAdvancedAssumptions = !st.showAdvancedAssumptions;
    if (this.localHypothesis && this.localHypothesis.stageId === stageId) {
      this.localHypothesis.showAdvancedAssumptions = st.showAdvancedAssumptions;
    }
    this.notify('stage_ui_toggled', { stageId });
  },

  loadScenario(scenarioId = 'lab-bigdata-pipeline') {
    if (!this.dataset || !Array.isArray(this.dataset.scenarios)) return;
    const found = this.dataset.scenarios.find(s => s.id === scenarioId) || this.dataset.scenarios[0];
    if (!found) return;

    this.activeScenario = found;
    this.isFreeMode = false;
    this._savedGuidedSnapshot = null;
    this.preferredParallelStageId = '03';
    this.activeStageId = '01';
    this.refiningStageId = null;
    this.askingStageId = null;
    this.ephemeralNotice = null;
    this.globalLoadRate = 5000;
    this.unlockOrder = [];
    this.chatTurns = [];
    this.generalQuestions = [];
    this.lastActionHtaPlan = 'Plan 1.1 · Razonar e iniciar Hito 01 en el Mapa de Conocimiento';
    this.localHypothesis = null;
    this.lastAdoptedUndoSnapshot = null;

    this.stages = {};
    CodeTemplates.STAGE_ORDER.forEach(id => {
      this.stages[id] = this.createFreshStageState(id);
    });

    this.notify('scenario_changed', found);
  },

  getUpstreamContext(stagesMap = null) {
    const src = stagesMap || this.stages;
    const s01 = src['01'];
    const s02 = src['02'];
    const s03 = src['03'];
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

  isHypothesisActiveForStage(stageId) {
    return Boolean(this.localHypothesis && this.localHypothesis.stageId === stageId);
  },

  isShowingHypothesisInArtifact() {
    return Boolean(this.localHypothesis && this.localHypothesis.selectedSide === 'hypothesis');
  },

  getEffectiveStage(stageId) {
    const base = this.stages[stageId];
    if (!base) return null;
    if (this.localHypothesis && this.localHypothesis.stageId === stageId && this.localHypothesis.selectedSide === 'hypothesis') {
      return {
        ...base,
        params: { ...this.localHypothesis.params },
        customAssumptions: [...(this.localHypothesis.customAssumptions || [])],
        manualCode: this.localHypothesis.manualCode,
        executionResult: this.localHypothesis.executionResult
      };
    }
    return base;
  },

  getEffectiveUpstreamContext() {
    const effMap = {
      '01': this.getEffectiveStage('01'),
      '02': this.getEffectiveStage('02'),
      '03': this.getEffectiveStage('03')
    };
    return this.getUpstreamContext(effMap);
  },

  getActiveConfigSummaryLabel() {
    if (this.localHypothesis && this.localHypothesis.selectedSide === 'hypothesis') {
      return `Etapa ${this.localHypothesis.stageId} · Hipótesis activa`;
    }
    return 'Configuración Base';
  },

  getVerifiedCount() {
    return CodeTemplates.STAGE_ORDER.filter(id => this.isStageVerified(id)).length;
  },

  getUnlockedCount() {
    return CodeTemplates.STAGE_ORDER.filter(id => this.stages[id] && this.stages[id].unlocked).length;
  },

  getStageVerificationState(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return 'locked';
    if (st.staleUpstream) return 'stale';
    if (st.verified && st.unverifiedChanges) return 'unverified_changes';
    if (st.verified) return 'verified';
    return 'pending';
  },

  isStageVerified(stageId) {
    const st = this.stages[stageId];
    return Boolean(st && st.verified && !st.staleUpstream && !st.unverifiedChanges);
  },

  isStageUnlocked(stageId) {
    if (this.isFreeMode) return true;
    const st = this.stages[stageId];
    return Boolean(st && st.unlocked);
  },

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

  getActiveHtaPlanLabel() {
    const verified = this.getVerifiedCount();
    const unlocked = this.getUnlockedCount();
    if (this.localHypothesis) {
      const sideTxt = this.localHypothesis.selectedSide === 'hypothesis' ? 'Hipótesis' : 'Base';
      return `Plan 2.3 · Split Card en Etapa ${this.localHypothesis.stageId} (vista: ${sideTxt})`;
    }
    if (this.refiningStageId) {
      return `Plan 2.3.2 · Refinando intención de Etapa ${this.refiningStageId}`;
    }
    if (this.askingStageId) {
      return `Plan 2.1.3 · Consulta anidada en Etapa ${this.askingStageId}`;
    }
    if (verified >= 5) {
      return 'Plan 1.4 · Pipeline 5/5 consolidado (listo para exportar)';
    }
    if (unlocked === 0) {
      return 'Plan 1.1 → 1.2.1 · Listo para definir Etapa 01';
    }
    const avail = this.getNextAvailableStageIds();
    if (avail.length === 2) {
      return 'Plan 1.2 · Bifurcación libre 03 (HDFS) ∥ 04 (Tiempo Real)';
    }
    return this.lastActionHtaPlan || `Plan 1.2 · Progreso ${verified}/5 etapas verificadas`;
  },

  getPendingVerificationStageIds() {
    return CodeTemplates.STAGE_ORDER.filter(id => {
      const st = this.stages[id];
      return st && st.unlocked && (!st.verified || Boolean(st.staleUpstream) || Boolean(st.unverifiedChanges));
    });
  },

  getNextAvailableStageIds() {
    const s = this.stages;
    if (!s['01'] || !s['01'].unlocked) return ['01'];
    if (!this.isStageVerified('01') && !this.isFreeMode) return [];
    if (!s['02'].unlocked) return ['02'];
    if (!this.isStageVerified('02') && !this.isFreeMode) return [];

    const anyParallelPending = ['03', '04'].some(id => s[id].unlocked && !this.isStageVerified(id));
    if (anyParallelPending && !this.isFreeMode) return [];

    const pendingParallel = ['03', '04'].filter(id => !s[id].unlocked);
    if (pendingParallel.length > 0) return pendingParallel;

    if ((!this.isStageVerified('03') || !this.isStageVerified('04')) && !this.isFreeMode) return [];
    if (!s['05'].unlocked) return ['05'];
    return [];
  },

  getBlockedDependencyMessage(targetStageId) {
    const s = this.stages;
    if (this.isStageUnlocked(targetStageId)) return null;

    if (targetStageId === '02') {
      if (!s['01'].unlocked) return 'Para configurar Apache Kafka (02), comienza primero por la Etapa 01 (Ingesta de eventos).';
      if (!this.isStageVerified('01')) return 'Verifica primero el código de la Etapa 01 (Ingesta) para desbloquear Apache Kafka (02).';
    }
    if (targetStageId === '03' || targetStageId === '04') {
      const name = targetStageId === '03' ? 'HDFS' : 'Tiempo Real';
      if (!this.isStageVerified('01')) return `Para abrir la Etapa ${targetStageId} (${name}), completa primero Ingesta (01) y Apache Kafka (02).`;
      if (!this.isStageVerified('02')) return `Verifica primero Apache Kafka (02) para habilitar en paralelo HDFS (03) y Tiempo Real (04).`;
    }
    if (targetStageId === '05') {
      if (!this.isStageVerified('02')) {
        return 'Para abrir Análisis Batch (05), completa primero Apache Kafka (02), HDFS (03) y Tiempo Real (04).';
      }
      if (!this.isStageVerified('03') && !this.isStageVerified('04')) {
        return 'Para habilitar Análisis Batch (05), completa primero HDFS (03) y Tiempo Real (04) en cualquier orden.';
      }
      if (!this.isStageVerified('03')) {
        return 'Spark Batch (05) lee datos desde HDFS; completa y verifica primero la Etapa 03 (HDFS).';
      }
      if (!this.isStageVerified('04')) {
        return 'Completa y verifica la Etapa 04 (Tiempo Real) para habilitar Análisis Batch (05).';
      }
    }
    return `Completa las etapas previas antes de abrir la Etapa ${targetStageId}.`;
  },

  // ============================================================================
  // AVISOS EFÍMEROS DE ORIENTACIÓN / LÍMITE (NUNCA SE QUEDAN FIJOS EN EL CHAT)
  // ============================================================================
  showEphemeralNotice({ message, stageId = null, actionLabel = null, actionStageId = null, type = 'warning', durationMs = 4000 } = {}) {
    const cleanMsg = this.cleanTextForUser(message || '');
    if (!cleanMsg) return;
    this.ephemeralNotice = {
      id: `notice-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      message: cleanMsg,
      stageId,
      actionLabel,
      actionStageId,
      type,
      durationMs
    };
    this.notify('ephemeral_notice_changed', this.ephemeralNotice);
  },

  dismissEphemeralNotice() {
    if (!this.ephemeralNotice) return;
    this.ephemeralNotice = null;
    this.notify('ephemeral_notice_changed', null);
  },

  // ============================================================================
  // ENRUTADOR CONVERSACIONAL DEL COMPOSITOR INFERIOR + ANIDADO POR FASE
  // ============================================================================
  resolveQuestionTargetStage(questionText = '', explicitStageId = null) {
    if (explicitStageId && this.stages[explicitStageId] && this.stages[explicitStageId].unlocked) {
      return explicitStageId;
    }

    const q = String(questionText || '');
    const stageMatchers = [
      { id: '01', re: /\b(etapa\s*0?1|fase\s*0?1|paso\s*0?1|avro|productor(?:es)?|ingesta|linger|device_id)\b/i },
      { id: '02', re: /\b(etapa\s*0?2|fase\s*0?2|paso\s*0?2|kafka|partici[oó]n(?:es)?|t[oó]pico|topico|consumidor(?:es)?|broker)\b/i },
      { id: '03', re: /\b(etapa\s*0?3|fase\s*0?3|paso\s*0?3|hdfs|parquet|orc|namenode|datanode|compactaci[oó]n|bloques?)\b/i },
      { id: '04', re: /\b(etapa\s*0?4|fase\s*0?4|paso\s*0?4|tiempo\s*real|watermark|ventana|alerta|checkpoint|structured\s*streaming)\b/i },
      { id: '05', re: /\b(etapa\s*0?5|fase\s*0?5|paso\s*0?5|batch|aqe|hist[oó]ric[oa]|reporte|\/data\/gold)\b/i }
    ];

    for (const m of stageMatchers) {
      if (m.re.test(q) && this.stages[m.id] && this.stages[m.id].unlocked) {
        return m.id;
      }
    }

    if (this.askingStageId && this.stages[this.askingStageId] && this.stages[this.askingStageId].unlocked) {
      return this.askingStageId;
    }
    if (this.activeStageId && this.stages[this.activeStageId] && this.stages[this.activeStageId].unlocked) {
      return this.activeStageId;
    }
    const lastUnlocked = this.unlockOrder[this.unlockOrder.length - 1];
    return (lastUnlocked && this.stages[lastUnlocked] && this.stages[lastUnlocked].unlocked) ? lastUnlocked : null;
  },

  startAskStage(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return;
    this.refiningStageId = null;
    this.askingStageId = stageId;
    this.activeStageId = stageId;
    st.collapsed = false;
    this.dismissEphemeralNotice();
    this.lastActionHtaPlan = `Plan 2.1.3 · Preguntando dentro de la Sección Etapa ${stageId}`;
    this.notify('asking_mode_changed', { stageId });
  },

  cancelAskStage() {
    if (!this.askingStageId) return;
    this.askingStageId = null;
    this.notify('asking_mode_changed', { stageId: null });
  },

  handleUserChatSubmit(rawText, forcedStageId = null) {
    const text = (rawText || '').trim();
    if (!text) return { ok: false };

    this.dismissEphemeralNotice();

    // 1. Si el compositor está en modo "Refinando Etapa XX"
    if (this.refiningStageId) {
      const targetId = this.refiningStageId;
      this.applyIntentRefinement(targetId, text);
      return { ok: true, mode: 'refine', stageId: targetId };
    }

    // 2. Si el compositor está enfocado en preguntar sobre una fase específica
    if (this.askingStageId && !forcedStageId) {
      const targetId = this.askingStageId;
      this.postStageExplanationTurn(targetId, text);
      return { ok: true, mode: 'explain', stageId: targetId };
    }

    const low = text.toLowerCase();

    // 3. Si es una pregunta conceptual (se anida directamente dentro de su fase correspondiente)
    const isQuestion = !forcedStageId && (
      text.includes('?') ||
      low.startsWith('qué ') || low.startsWith('que ') ||
      low.startsWith('cómo ') || low.startsWith('como ') ||
      low.startsWith('por qué') || low.startsWith('por que') ||
      low.startsWith('explica') || low.startsWith('explícame')
    );
    if (isQuestion) {
      const refStage = this.resolveQuestionTargetStage(text);
      this.postStageExplanationTurn(refStage, text);
      return { ok: true, mode: 'explain', stageId: refStage };
    }

    // 4. Detectar intento explícito de saltar dependencias (ej. pedir Batch / 05 estando en 01 o 02)
    const available = this.getNextAvailableStageIds();
    let requestedStageId = forcedStageId;
    if (!requestedStageId) {
      const mentions05 = /\b(05|batch|reporte histórico|spark batch|hoja de cálculo)\b/i.test(text);
      const mentions04 = /\b(04|tiempo real|watermark|ventana|alerta|streaming.*vivo|spark.*streaming)\b/i.test(text);
      const mentions03 = /\b(03|hdfs|parquet|bloques|almacenamiento|histórico.*csv|copias)\b/i.test(text);
      const mentions02 = /\b(02|kafka|tópico|topico|partici|cola|broker)\b/i.test(text);

      if (mentions05 && !available.includes('05') && !this.isStageUnlocked('05')) {
        requestedStageId = '05';
      } else if (available.length > 1) {
        if (mentions04 && !mentions03) requestedStageId = '04';
        else if (mentions03 && !mentions04) requestedStageId = '03';
        else requestedStageId = this.preferredParallelStageId;
      } else if (mentions03 && !available.includes('03') && !this.isStageUnlocked('03') && available[0] === '01') {
        requestedStageId = '03';
      } else if (mentions04 && !available.includes('04') && !this.isStageUnlocked('04') && available[0] === '01') {
        requestedStageId = '04';
      } else if (mentions02 && !available.includes('02') && !this.isStageUnlocked('02') && available[0] === '01') {
        requestedStageId = '02';
      }
    }

    // Si intenta abrir una etapa bloqueada, mostrar aviso EFÍMERO auto-desaparecible (nunca queda fijo en el chat)
    if (requestedStageId && !available.includes(requestedStageId) && !this.isStageUnlocked(requestedStageId)) {
      const reason = this.getBlockedDependencyMessage(requestedStageId);
      const nextId = available[0] || this.getPendingVerificationStageIds()[0] || null;
      const nextSt = nextId ? this.stages[nextId] : null;
      this.lastActionHtaPlan = 'Plan 1.3 · Coherencia de flujo (aviso efímero)';
      this.showEphemeralNotice({
        message: reason,
        stageId: requestedStageId,
        actionLabel: nextSt ? (this.isStageUnlocked(nextId) ? `Ir a Etapa ${nextId}` : `Seguir con Etapa ${nextId}`) : null,
        actionStageId: nextId,
        type: 'warning',
        durationMs: 4000
      });
      return { ok: false, blocked: true, stageId: requestedStageId, reason };
    }

    // Si hay una etapa pendiente de verificar antes de avanzar
    const pendingVal = this.getPendingVerificationStageIds();
    if (available.length === 0 && pendingVal.length > 0) {
      const waitId = pendingVal[0];
      const waitSt = this.stages[waitId];
      this.showEphemeralNotice({
        message: `Verifica primero el código de la Etapa ${waitId} (${waitSt.railTitle}) para habilitar el siguiente paso.`,
        stageId: waitId,
        actionLabel: `Verificar Etapa ${waitId}`,
        actionStageId: waitId,
        type: 'info',
        durationMs: 4000
      });
      return { ok: false, waiting: true, stageId: waitId };
    }

    // Si las 5 etapas ya están desbloqueadas, anidar consulta dentro de la fase correspondiente
    if (available.length === 0) {
      const refStage = this.resolveQuestionTargetStage(text) || '05';
      this.postStageExplanationTurn(refStage, text);
      return { ok: true, mode: 'explain', stageId: refStage };
    }

    // Desbloquear la siguiente etapa válida
    const targetId = (requestedStageId && available.includes(requestedStageId))
      ? requestedStageId
      : (available.length > 1 && available.includes(this.preferredParallelStageId) ? this.preferredParallelStageId : available[0]);

    return this.unlockStageWithPrompt(targetId, text);
  },

  getSectorQuerySuggestions(stageId) {
    const map = {
      '01': [
        { label: 'Detalle técnico y flujo E/P/S', question: 'Dame el detalle completo del sector 01 (Ingesta): entrada, proceso, salida y estado actual.' },
        { label: 'Opciones de configuración', question: '¿Qué opciones de configuración tengo en la etapa 01 y cuándo elegir cada una?' },
        { label: 'JSON vs Avro y compresión', question: '¿Por qué usar Apache Avro o LZ4 en lugar de JSON sin compresión en los productores?' },
        { label: 'Cuellos de botella en ingesta', question: '¿Qué cuello de botella ocurre en la etapa 01 bajo carga crítica y cómo mitigarlo?' }
      ],
      '02': [
        { label: 'Detalle técnico y flujo E/P/S', question: 'Dame el detalle completo del sector 02 (Kafka): entrada, proceso, salida y estado actual.' },
        { label: 'Opciones de configuración', question: '¿Qué opciones de configuración tengo en Apache Kafka (etapa 02) y qué implica cada una?' },
        { label: 'Particiones y consumer groups', question: '¿Cómo funcionan las particiones y los 2 consumer groups independientes en Kafka?' },
        { label: 'Cuellos de botella en Kafka', question: '¿Qué cuello de botella ocurre en Kafka bajo 10k-15k ev/s y cómo escalarlo?' }
      ],
      '03': [
        { label: 'Detalle técnico y flujo E/P/S', question: 'Dame el detalle completo del sector 03 (HDFS): entrada, proceso, salida y estado actual.' },
        { label: 'Opciones de configuración', question: '¿Qué opciones de almacenamiento tengo en HDFS (etapa 03) y cuál conviene?' },
        { label: 'Parquet/ORC, bloques y réplica x3', question: '¿Por qué usar Parquet o ORC con bloques de 128 MB y replicación x3 en HDFS?' },
        { label: 'Cuellos de botella en HDFS', question: '¿Qué problema ocurre con archivos pequeños o compresión en HDFS bajo alta carga?' }
      ],
      '04': [
        { label: 'Detalle técnico y flujo E/P/S', question: 'Dame el detalle completo del sector 04 (Tiempo Real): entrada, proceso, salida y estado actual.' },
        { label: 'Opciones de configuración', question: '¿Qué opciones de configuración tengo en Spark Streaming (etapa 04) y qué cambia cada una?' },
        { label: 'Ventanas y watermark', question: '¿Cómo funciona el watermark para datos tardíos y las ventanas deslizantes en tiempo real?' },
        { label: 'Cuellos de botella en Tiempo Real', question: '¿Qué cuello de botella eleva la latencia en Tiempo Real y cómo solucionarlo?' }
      ],
      '05': [
        { label: 'Detalle técnico y flujo E/P/S', question: 'Dame el detalle completo del sector 05 (Batch): entrada, proceso, salida y estado actual.' },
        { label: 'Opciones de configuración', question: '¿Qué opciones de configuración tengo en Spark Batch (etapa 05) y cuándo activarlas?' },
        { label: 'AQE y lectura directa HDFS', question: '¿Cómo aprovecha Spark Batch los bloques de HDFS y la optimización AQE?' },
        { label: 'Cuellos de botella en Batch', question: '¿Qué problema de rendimiento puede ocurrir en Spark Batch y cómo mitigarlo?' }
      ]
    };
    return map[stageId] || map['01'];
  },

  postStageExplanationTurn(stageId = null, customQuestion = null) {
    const resolvedId = this.resolveQuestionTargetStage(customQuestion, stageId);
    const effId = resolvedId || '01';
    const st = this.getEffectiveStage(effId) || this.stages[effId];
    const dsNode = this.getDatasetNode(effId) || {};
    const guide = (st && st.studentGuide) || dsNode.studentGuide || {};
    const bottleneck = dsNode.bottleneckGuide || null;
    const schema = CodeTemplates.ASSUMPTION_SCHEMAS[effId] || [];
    const upstream = this.getEffectiveUpstreamContext ? this.getEffectiveUpstreamContext() : this.getUpstreamContext();
    const liveEval = st ? PipelineSimulator.evaluateStage(effId, st.params, this.globalLoadRate, st.customAssumptions || [], upstream) : null;

    const q = (customQuestion || '').trim() || `Dame el detalle técnico completo de la Etapa ${st.id} (${st.railTitle}) y sus opciones de configuración.`;
    const low = q.toLowerCase();

    const activeSummary = schema.map(item => {
      const val = st && st.params ? st.params[item.key] : item.defaultValue;
      const opt = item.options.find(o => o.value === val);
      return `${item.label}: ${opt ? opt.label : val}`;
    }).join(' · ');

    let answer = '';
    let focusTopic = 'general';
    if (low.includes('cuello') || low.includes('botella') || low.includes('carga') || low.includes('escal') || low.includes('latencia') || low.includes('15k') || low.includes('10k')) {
      focusTopic = 'bottleneck';
      const healthNote = liveEval
        ? ` Estado actual a ${PipelineSimulator.formatInt(this.globalLoadRate)} ev/s: ${liveEval.status === 'healthy' ? 'Saludable' : (liveEval.status === 'bottleneck' ? 'Cuello de botella detectado' : 'Degradado')} (~${liveEval.latencyMs} ms).`
        : '';
      answer = bottleneck
        ? `Diagnóstico del sector ${st.id}: ${bottleneck.symptom} Parámetro clave a ajustar: ${bottleneck.parameterToChange}. Acción recomendada: ${bottleneck.recommendedFix}.${healthNote}`
        : `Bajo cargas de 10,000 a 15,000 ev/s conviene escalar paralelismo y compresión en ${st.railTitle}.${healthNote}`;
    } else if (low.includes('opci') || low.includes('parámet') || low.includes('paramet') || low.includes('config')) {
      focusTopic = 'options';
      answer = `La Etapa ${st.id} (${st.railTitle}) expone ${schema.length} opciones principales de configuración. Configuración activa ahora: ${activeSummary}. Revisa el desglose inferior para comparar cada alternativa y su impacto en el código y rendimiento.`;
    } else if (low.includes('avro')) {
      focusTopic = 'options';
      answer = 'Apache Avro serializa cada evento en formato binario compacto con esquema explícito: reduce ~43% el tamaño de red respecto a JSON, valida contratos de campos y mejora el throughput bajo cargas de 10k-15k ev/s.';
    } else if (low.includes('linger') || low.includes('productor') || low.includes('ingesta')) {
      answer = `En la Etapa 01, múltiples productores concurrentes con clave de partición (${st.params.partitionKey || 'device_id'}) y micro-lotes (linger.ms=${st.params.lingerMs || '0'}) mantienen el orden por origen y multiplican el rendimiento sin saturar la red.`;
    } else if (low.includes('partici') || low.includes('grupo') || low.includes('consumidor') || low.includes('kafka')) {
      answer = `En Apache Kafka (Etapa 02), cada partición (actualmente ${st.params.partitions || '3'}) actúa como un carril paralelo de lectura. Mantener 2 consumer groups independientes (cg-realtime y cg-hdfs-sink) permite que Tiempo Real y HDFS consuman el 100% de los eventos sin competir entre sí.`;
    } else if (low.includes('watermark') || low.includes('tard') || low.includes('ventana')) {
      answer = `En Spark Structured Streaming (Etapa 04), la ventana (${st.params.windowDuration || '5 seconds'}) agrupa eventos recientes y el watermark (${st.params.watermark || '10 seconds'}) define cuánto esperar eventos retrasados antes de liberar el estado en memoria.`;
    } else if (low.includes('parquet') || low.includes('orc') || low.includes('hdfs') || low.includes('replic') || low.includes('csv') || low.includes('bloque')) {
      answer = `HDFS (Etapa 03) divide el histórico en bloques de ${st.params.blockSizeMb || '128'} MB con replicación x${st.params.hdfsReplication || '3'}. Usar formato columnar (${(st.params.fileFormat || 'parquet').toUpperCase()}) con compresión (${st.params.compression || 'snappy'}) y particionado por fecha reduce almacenamiento y acelera las lecturas de Spark Batch.`;
    } else if (low.includes('aqe') || low.includes('batch')) {
      answer = `Spark Batch (Etapa 05) lee directamente los bloques distribuidos de HDFS en paralelo sin pasar por un único nodo. Activar AQE (${st.params.aqeEnabled === 'true' ? 'habilitado' : 'desactivado'}) y podado por fecha optimiza consultas históricas y reportes consolidados.`;
    } else {
      answer = `${this.cleanTextForUser(guide.what || st.summary)} Configuración vigente: ${activeSummary}.`;
    }

    const configOptions = schema.map(item => {
      const currentVal = st && st.params ? st.params[item.key] : item.defaultValue;
      return {
        key: item.key,
        label: item.label,
        tier: item.tier,
        currentValue: currentVal,
        help: item.help || '',
        choices: item.options.map(o => ({
          value: o.value,
          label: o.label,
          active: String(o.value) === String(currentVal)
        }))
      };
    });

    const ioFlow = (guide.input || guide.process || guide.output)
      ? {
          input: this.cleanTextForUser(guide.input || ''),
          process: this.cleanTextForUser(guide.process || ''),
          output: this.cleanTextForUser(guide.output || '')
        }
      : null;

    const allSuggestions = this.getSectorQuerySuggestions(effId);
    const followUpOptions = allSuggestions.filter(s => s.question.toLowerCase() !== low).slice(0, 3);

    const qaItem = {
      id: `qa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      stageId: resolvedId || effId,
      stageTitle: st ? st.shortTitle : 'Pipeline',
      userText: q,
      aiText: answer,
      focusTopic,
      ioFlow,
      configOptions,
      bottleneckTip: bottleneck ? {
        symptom: bottleneck.symptom,
        parameterToChange: bottleneck.parameterToChange,
        recommendedFix: bottleneck.recommendedFix
      } : null,
      analogy: guide.analogy || '',
      connRule: this.cleanTextForUser(guide.connRule || ''),
      glossary: (guide.glossary || []).slice(0, 4),
      followUpOptions
    };

    this.askingStageId = null;
    this.dismissEphemeralNotice();

    if (resolvedId && this.stages[resolvedId]) {
      const targetStage = this.stages[resolvedId];
      if (!Array.isArray(targetStage.nestedQuestions)) targetStage.nestedQuestions = [];
      targetStage.nestedQuestions.push(qaItem);
      targetStage.collapsed = false;
      targetStage.companionTab = 'doubts';
      this.activeStageId = resolvedId;
      this.lastActionHtaPlan = targetStage.unlocked
        ? `Plan 2.1.3 · Consulta detallada en Hito ${resolvedId} (sin alterar código)`
        : `Plan 1.1 · Consulta guiada antes de decidir Hito ${resolvedId}`;
      this.syncActiveBranchState();
      this.notify('stage_qa_added', { stageId: resolvedId, qaId: qaItem.id });
    } else {
      this.generalQuestions.push(qaItem);
      this.lastActionHtaPlan = 'Plan 1.1 · Consulta conceptual detallada sobre la arquitectura';
      this.syncActiveBranchState();
      this.notify('general_qa_added', { qaId: qaItem.id });
    }
  },

  // ============================================================================
  // RAZONAMIENTO SOCRÁTICO POR HITOS, FEEDBACK Y REESTRUCTURACIÓN
  // ============================================================================
  MILESTONE_DILEMMAS: {
    '01': {
      dilemmaTitle: '¿Cómo ingerir eventos de múltiples fuentes sin perder orden ni saturar la red?',
      dilemmaPrompt: 'Tienes sensores IoT y servidores web emitiendo eventos simultáneamente. Debes decidir cómo serializarlos, agruparlos y etiquetarlos antes de entregarlos al sistema de streaming.',
      knowledgeBase: {
        title: 'Base de conocimiento: conceptos clave antes de decidir en Ingesta',
        pillars: [
          {
            term: 'Concurrencia + Clave de reparto (partitionKey)',
            explanation: 'Cuántos hilos emiten en paralelo y si los eventos de un mismo sensor llevan clave (ej. device_id) para caer siempre en la misma partición en orden.'
          },
          {
            term: 'Serialización JSON vs Apache Avro',
            explanation: 'JSON transmite texto plano con los nombres de campo repetidos; Avro usa formato binario con esquema compacto (~45% menos tráfico de red).'
          },
          {
            term: 'Micro-lotes (linger.ms) + Compresión (LZ4/Snappy)',
            explanation: 'Esperar unos milisegundos junta decenas de eventos en un lote antes de comprimirlo, multiplicando el rendimiento bajo cargas altas.'
          }
        ]
      },
      guidingQuestions: [
        '¿Qué ocurre si un único script secuencial lee y envía todas las fuentes en serie?',
        '¿Cómo garantiza el siguiente componente que los eventos de un mismo sensor lleguen ordenados?'
      ],
      socraticHint: 'Verifica que existan al menos 2 fuentes concurrentes y una clave de partición (ej. device_id). Bajo carga alta, la compresión y micro-lotes reducen el tráfico.',
      strategies: [
        {
          id: '01-seq',
          title: 'Script secuencial único en JSON sin clave ni compresión',
          summary: '1 solo proceso lee todas las fuentes en fila y envía JSON plano de forma inmediata.',
          keyConcept: 'Ingesta serial sin afinidad',
          mechanism: 'Un único hilo serializa evento por evento a texto JSON y abre envíos individuales de 0 ms por round-robin hacia el broker.',
          tradeoff: 'Depuración directa y código mínimo, pero sin paralelismo en origen, sin orden por sensor y con payload ~2× más pesado en red.',
          configBreakdown: ['1 productor secuencial', 'JSON texto plano', 'Sin clave (round-robin)', 'linger.ms = 0'],
          tutorQuestion: '¿Qué consecuencias tiene usar 1 productor JSON sin clave de partición en la etapa 01?',
          patch: { producers: '1', format: 'json', compression: 'none', partitionKey: 'none', lingerMs: '0' }
        },
        {
          id: '01-base',
          title: 'Múltiples productores concurrentes en JSON con clave device_id',
          summary: '2 fuentes paralelas enviando JSON estructurado con clave por dispositivo (sin compresión).',
          keyConcept: 'Concurrencia básica con orden por sensor',
          mechanism: 'Dos productores simultáneos separan fuentes IoT y web aplicando hash sobre device_id para preservar orden por dispositivo.',
          tradeoff: 'Fácil de inspeccionar y ordenado por dispositivo; al no comprimir ni agrupar lotes (0 ms), exige mayor ancho de banda si sube la carga.',
          configBreakdown: ['2 fuentes concurrentes', 'JSON texto plano', 'Clave device_id', 'Sin compresión · 0 ms'],
          tutorQuestion: '¿Cuándo alcanza usar JSON con 2 productores y qué ocurre al subir a 15k ev/s?',
          patch: { producers: '2', format: 'json', compression: 'none', partitionKey: 'device_id', lingerMs: '0' }
        },
        {
          id: '01-opt',
          title: 'Productores concurrentes en Apache Avro + LZ4 + micro-lotes',
          summary: '4 fuentes paralelas con esquema binario Avro, clave device_id, compresión LZ4 y linger 10 ms.',
          keyConcept: 'Serialización binaria compacta y batching',
          mechanism: 'Cuatro emisores codifican con esquema Avro binario, esperan hasta 10 ms para empaquetar lotes, los comprimen con LZ4 y enrutan por device_id.',
          tradeoff: 'Añade ~10 ms de retardo de agrupación y exige registro de esquema Avro; a cambio reduce drásticamente el ancho de banda y escala en picos críticos.',
          configBreakdown: ['4 fuentes concurrentes', 'Apache Avro binario', 'Compresión LZ4 · 10 ms', 'Clave device_id'],
          tutorQuestion: '¿Por qué Apache Avro + LZ4 + linger.ms=10 ayuda en cargas críticas de ingesta?',
          patch: { producers: '4', format: 'avro', compression: 'lz4', partitionKey: 'device_id', lingerMs: '10' }
        }
      ]
    },
    '02': {
      dilemmaTitle: '¿Cómo desacoplar el flujo para que Tiempo Real y HDFS consuman sin competir?',
      dilemmaPrompt: 'Los productores envían miles de eventos por segundo. Necesitas un broker distribuido que paralelice el flujo y entregue el 100% de los mensajes tanto a análisis en vivo como a almacenamiento histórico.',
      knowledgeBase: {
        title: 'Base de conocimiento: cómo se decide un tópico en Apache Kafka',
        pillars: [
          {
            term: 'Particiones (Paralelismo físico)',
            explanation: 'Cada partición es un log ordenado independiente. Un grupo de consumidores solo puede asignar 1 lector activo por partición.'
          },
          {
            term: 'Factor de Replicación (x1 vs x2 vs x3)',
            explanation: 'Define cuántas copias existen en distintos brokers. Sin réplicas (x1), si cae un nodo se interrumpe la partición y pueden perderse eventos.'
          },
          {
            term: 'Consumer Groups (1 compartido vs 2 independientes)',
            explanation: 'Dos consumer groups distintos leen cada uno el 100% del tópico; un solo grupo compartido reparte los mensajes entre consumidores (compiten).'
          }
        ]
      },
      guidingQuestions: [
        '¿Cuántos carriles (particiones) necesita el tópico para que varios consumidores trabajen en paralelo?',
        'Si Tiempo Real y HDFS comparten el mismo consumer group, ¿reciben ambos todos los eventos?'
      ],
      socraticHint: 'Un tópico requiere ≥ 3 particiones (≥ 6 en carga crítica) para paralelizar y 2 consumer groups independientes para que las dos rutas no se roben mensajes.',
      strategies: [
        {
          id: '02-single',
          title: 'Tópico de 1 partición, sin réplica (x1) y 1 grupo compartido',
          summary: 'Concentra todo el flujo en una cola única donde Tiempo Real y HDFS comparten el mismo consumer group.',
          keyConcept: 'Cola única sin redundancia ni aislamiento',
          mechanism: 'Todo el tráfico entra a un solo broker líder con un único offset compartido; Spark Streaming y HDFS compiten por leer cada mensaje.',
          tradeoff: 'Configuración mínima y orden global único, pero cada ruta pierde la mitad de los mensajes, no escala en paralelo y es vulnerable a caídas.',
          configBreakdown: ['1 partición', 'Réplica x1', '1 consumer group compartido', 'Retención 6 h'],
          tutorQuestion: '¿Qué sucede si Tiempo Real y HDFS comparten el mismo consumer group en Kafka?',
          patch: { partitions: '1', replication: '1', consumerGroups: '1_shared', retentionHours: '6' }
        },
        {
          id: '02-base',
          title: 'Tópico de 3 particiones, replicación x1 y 2 grupos independientes',
          summary: 'Paralelismo base de 3 carriles con grupos separados para Tiempo Real y HDFS.',
          keyConcept: 'Fan-out Lambda base en 3 carriles',
          mechanism: 'Divide el tópico en 3 particiones y asigna un consumer group dedicado a Tiempo Real y otro a HDFS para que ambos reciban todos los eventos.',
          tradeoff: 'Aísla correctamente las dos rutas de la consigna; al tener réplica x1 y 3 particiones, carece de respaldo ante caídas de broker y se satura bajo picos extremos.',
          configBreakdown: ['3 particiones', 'Réplica x1', '2 grupos independientes', 'Retención 24 h'],
          tutorQuestion: '¿Qué riesgo mantiene usar replicación x1 con 3 particiones cuando escala el tráfico?',
          patch: { partitions: '3', replication: '1', consumerGroups: '2_independent', retentionHours: '24' }
        },
        {
          id: '02-opt',
          title: 'Tópico de 6 particiones, replicación x3 y 2 grupos independientes',
          summary: 'Alta concurrencia (6 carriles), tolerancia a fallos x3 y retención de 72 h.',
          keyConcept: 'Broker distribuido tolerante a fallos',
          mechanism: 'Reparte el tópico en 6 particiones replicadas en 3 brokers con retención de 72 h y 2 consumer groups autónomos para Lambda completa.',
          tradeoff: 'Consume triple espacio de disco en brokers y exige al menos 3 nodos; a cambio garantiza alta disponibilidad y paralelismo hasta 15k ev/s.',
          configBreakdown: ['6 particiones', 'Réplica x3', '2 grupos independientes', 'Retención 72 h'],
          tutorQuestion: '¿Cómo interactúan las 6 particiones y los 2 grupos independientes de Kafka en esta etapa?',
          patch: { partitions: '6', replication: '3', consumerGroups: '2_independent', retentionHours: '72' }
        }
      ]
    },
    '03': {
      dilemmaTitle: '¿Cómo persistir el histórico distribuido sin perder datos ni frenar consultas Batch?',
      dilemmaPrompt: 'El consumidor de almacenamiento recibe el flujo continuo desde Kafka. Debes decidir el formato de archivo, la replicación en nodos y cómo organizar los directorios para que Spark Batch lea eficientemente.',
      knowledgeBase: {
        title: 'Base de conocimiento: decisiones de almacenamiento en Hadoop HDFS',
        pillars: [
          {
            term: 'Formato Columnar (Parquet / ORC) vs Texto (CSV)',
            explanation: 'CSV almacena filas completas en texto repetitivo; Parquet/ORC agrupan por columnas con compresión interna, reduciendo ~70% disco y tiempo de lectura.'
          },
          {
            term: 'Replicación HDFS (dfs.replication = 1 vs 3)',
            explanation: 'Hadoop asume fallos frecuentes de hardware. Con x3 cada bloque de 128 MB vive en 3 DataNodes distintos; con x1 la pérdida de disco destruye el histórico.'
          },
          {
            term: 'Small Files & Particionado (/fecha=.../)',
            explanation: 'Cerrar archivos cada 10 s satura la memoria RAM del NameNode; compactar en bloques de 128 MB por carpeta de fecha acelera Spark Batch.'
          }
        ]
      },
      guidingQuestions: [
        '¿Qué pasa si guardas texto plano CSV con 1 sola copia ante la caída de un DataNode?',
        '¿Por qué el formato columnar y el particionado por fecha aceleran reportes históricos?'
      ],
      socraticHint: 'HDFS requiere formato columnar (Parquet/ORC), replicación x3 para tolerancia a fallos y particionado por fecha (/fecha=YYYY-MM-DD/) para evitar escaneos completos.',
      strategies: [
        {
          id: '03-csv-bad',
          title: 'Archivos CSV planos con replicación x1 y sin particionar',
          summary: 'Almacena líneas CSV crudas cada 10 s en una sola carpeta sin réplicas adicionales.',
          keyConcept: 'Texto plano sin tolerancia ni índice',
          mechanism: 'Vuelca líneas CSV sin comprimir en bloques de 64 MB con réplica x1 cada 10 s dentro de un directorio único sin particionar.',
          tradeoff: 'Lectura directa por humanos sin librerías extra, pero multiplica el peso en disco, inunda al NameNode de archivos diminutos y pierde datos si cae un nodo.',
          configBreakdown: ['CSV sin comprimir', 'Réplica x1 · 64 MB', 'Sin partición', 'Commit cada 10 s'],
          tutorQuestion: '¿Por qué CSV con replicación x1 y escrituras cada 10 s perjudica a HDFS y al NameNode?',
          patch: { fileFormat: 'csv', compression: 'none', hdfsReplication: '1', blockSizeMb: '64', partitionBy: 'none', compactionTrigger: '10 seconds' }
        },
        {
          id: '03-parquet-ok',
          title: 'Parquet + Snappy, bloques 128 MB, replicación x3 y partición por fecha',
          summary: 'Formato columnar comprimido con tolerancia a fallos estándar x3 y compactación cada 1 min.',
          keyConcept: 'Data Lake columnar estándar HDFS',
          mechanism: 'Persiste bloques de 128 MB en formato Parquet con compresión Snappy cada minuto bajo /fecha=YYYY-MM-DD/ replicados 3 veces.',
          tradeoff: 'Ligera sobrecarga de escritura al compactar cada minuto; entrega durabilidad x3, buen ratio de lectura rápida y directorios listos para podado en Batch.',
          configBreakdown: ['Parquet + Snappy', 'Réplica x3 · 128 MB', 'Partición /fecha/', 'Compactación 1 min'],
          tutorQuestion: '¿Qué ventajas da Parquet + Snappy con bloques de 128 MB frente a archivos CSV?',
          patch: { fileFormat: 'parquet', compression: 'snappy', hdfsReplication: '3', blockSizeMb: '128', partitionBy: 'fecha', compactionTrigger: '1 minute' }
        },
        {
          id: '03-zstd-opt',
          title: 'Parquet + Zstandard, bloques 128 MB, réplica x3 y compactación 5 min',
          summary: 'Máxima compresión columnar para reducir huella x3 y evitar archivos pequeños en el NameNode.',
          keyConcept: 'Compactación óptima de histórico masivo',
          mechanism: 'Acumula tramas durante 5 minutos para consolidar bloques cercanos a 128 MB en Parquet comprimido con Zstd y replicación x3 por fecha.',
          tradeoff: 'Los datos tardan hasta 5 min en aparecer en el histórico frío; maximiza densidad en DataNodes y protege al NameNode bajo 15k ev/s.',
          configBreakdown: ['Parquet + Zstd', 'Réplica x3 · 128 MB', 'Partición /fecha/', 'Compactación 5 min'],
          tutorQuestion: '¿En qué se diferencia Zstd + compactación cada 5 min frente a Snappy cada 1 min en HDFS?',
          patch: { fileFormat: 'parquet', compression: 'zstd', hdfsReplication: '3', blockSizeMb: '128', partitionBy: 'fecha', compactionTrigger: '5 minutes' }
        }
      ]
    },
    '04': {
      dilemmaTitle: '¿Cómo calcular métricas y alertas en vivo sin desbordar la memoria por datos tardíos?',
      dilemmaPrompt: 'Los eventos de red no siempre llegan en orden exacto. Debes configurar el motor de streaming en tiempo real para emitir alertas en segundos sin acumular estado infinito en RAM.',
      knowledgeBase: {
        title: 'Base de conocimiento: estado, ventanas y tolerancia en Spark Streaming',
        pillars: [
          {
            term: 'Watermark (Marca de agua por tiempo de evento)',
            explanation: 'Define cuántos segundos esperar un evento retrasado antes de cerrar y liberar de RAM el estado de ventanas viejas.'
          },
          {
            term: 'OutputMode (update vs append vs complete)',
            explanation: 'update emite solo ventanas modificadas con baja latencia; complete reescribe toda la tabla acumulada en cada tick.'
          },
          {
            term: 'Shuffle Partitions + Checkpoint HDFS',
            explanation: 'shuffle.partitions controla cuántas tareas procesan en paralelo; el checkpoint guarda offsets y estado para sobrevivir reinicios.'
          }
        ]
      },
      guidingQuestions: [
        '¿Qué ocurre con la memoria de Spark si acumulas ventanas infinitamente sin un límite de espera (watermark)?',
        '¿Cómo recuperas el estado en vivo si el proceso de streaming se reinicia?'
      ],
      socraticHint: 'Define ventanas cortas (5–10 s) acompañadas de un watermark explícito para descartar eventos demasiado tardíos y habilita checkpoint distribuido.',
      strategies: [
        {
          id: '04-nowm-bad',
          title: 'Ventana de 5 s sin watermark, 1 tarea y sin checkpoint',
          summary: 'Procesamiento en un único hilo reteniendo todas las ventanas abiertas indefinidamente sin respaldo.',
          keyConcept: 'Estado no acotado sin recuperación',
          mechanism: 'Ejecuta un solo hilo shuffle sin límite watermark ni checkpoint y reescribe en modo complete toda la historia en cada ciclo.',
          tradeoff: 'No descarta eventos tardíos nunca, pero la RAM crece hasta colapsar (OOM), satura un único hilo y pierde todo progreso al reiniciar.',
          configBreakdown: ['Ventana 5 s · sin watermark', '1 tarea (secuencial)', 'Modo complete', 'Sin checkpoint'],
          tutorQuestion: '¿Por qué omitir el watermark y usar outputMode=complete provoca colapso de memoria?',
          patch: { windowDuration: '5 seconds', watermark: 'none', outputMode: 'complete', shufflePartitions: '1', checkpoint: 'disabled' }
        },
        {
          id: '04-base',
          title: 'Spark Streaming con ventana 5 s, watermark 10 s y checkpoint',
          summary: '3 tareas paralelas con tolerancia de 10 s a eventos tardíos y recuperación ante fallos.',
          keyConcept: 'Ventana acotada con tolerancia base',
          mechanism: 'Agrupa en ventanas de 5 s con watermark de 10 s, emite cambios incrementales en modo update sobre 3 tareas con checkpoint en HDFS.',
          tradeoff: 'Equilibrio sólido para cargas moderadas; al subir a 15k ev/s con tópicos de 6+ particiones, 3 tareas pueden quedarse cortas frente a 6.',
          configBreakdown: ['Ventana 5 s · watermark 10 s', '3 tareas paralelas', 'Modo update', 'Checkpoint activado'],
          tutorQuestion: '¿Cómo protege el watermark de 10 s + checkpoint la memoria de Spark Streaming?',
          patch: { windowDuration: '5 seconds', watermark: '10 seconds', outputMode: 'update', shufflePartitions: '3', checkpoint: 'enabled' }
        },
        {
          id: '04-opt',
          title: 'Spark Streaming escalado: ventana 10 s, watermark 10 s y 6 tareas',
          summary: '6 tareas paralelas alineadas con Kafka, modo update y checkpoint distribuido en HDFS.',
          keyConcept: 'Alineación de paralelismo Kafka ↔ Spark',
          mechanism: 'Empareja 6 tareas shuffle con las 6 particiones de Kafka, procesa ventanas de 10 s con watermark 10 s y checkpoint atómico en HDFS.',
          tradeoff: 'Latencia de ventana de 10 s frente a 5 s; a cambio elimina el desfase de cola (consumer lag) y mantiene uso estable de RAM bajo 15k ev/s.',
          configBreakdown: ['Ventana 10 s · watermark 10 s', '6 tareas paralelas', 'Modo update', 'Checkpoint activado'],
          tutorQuestion: '¿Por qué conviene alinear shuffle.partitions de Spark con las particiones de Kafka?',
          patch: { windowDuration: '10 seconds', watermark: '10 seconds', outputMode: 'update', shufflePartitions: '6', checkpoint: 'enabled' }
        }
      ]
    },
    '05': {
      dilemmaTitle: '¿Cómo generar reportes históricos masivos desde HDFS sin cuello de botella?',
      dilemmaPrompt: 'Necesitas consolidar millones de registros históricos almacenados en HDFS. Debes decidir cómo leer los bloques distribuidos, filtrar rangos de fechas y equilibrar los ejecutores de Spark.',
      knowledgeBase: {
        title: 'Base de conocimiento: optimización en Spark Batch SQL/DataFrame',
        pillars: [
          {
            term: 'Partition Pruning (Podado por fecha)',
            explanation: 'Permite a Spark saltar carpetas enteras de /data/raw/fecha=.../ que no están en el filtro, evitando leer terabytes innecesarios.'
          },
          {
            term: 'Adaptive Query Execution (AQE)',
            explanation: 'Re-planifica particiones durante la ejecución: divide particiones muy pesadas (skew) y coalesce particiones casi vacías automáticamente.'
          },
          {
            term: 'Capa Gold (Parquet + Overwrite)',
            explanation: 'Persistir los KPIs finales en Parquet con modo overwrite asegura consultas BI rápidas e idempotencia al re-ejecutar reportes.'
          }
        ]
      },
      guidingQuestions: [
        '¿Qué sucede si lees todo el histórico sin filtrar particiones por fecha?',
        '¿Cómo evita Spark que una partición con más datos retrase todo el trabajo Batch?'
      ],
      socraticHint: 'Usa lectura directa sobre bloques HDFS con podado por rango de fecha (date_range), formato de salida columnar y AQE (Adaptive Query Execution) para balancear particiones.',
      strategies: [
        {
          id: '05-scan-bad',
          title: 'Escaneo completo sin podado por fecha, sin AQE y salida CSV',
          summary: 'Lee todo /data/raw/ en cada corrida sin optimización adaptativa ni filtrado de particiones.',
          keyConcept: 'Lectura bruta secuencial sin optimizador',
          mechanism: 'Deshabilita el podado por fecha y AQE, leyendo el lago histórico completo para volcar tablas CSV sin compresión en Gold.',
          tradeoff: 'No requiere estructura de particiones previa, pero cada reporte tarda linealmente más a medida que crece el histórico y sufre con datos desbalanceados.',
          configBreakdown: ['Escaneo completo (full_scan)', 'AQE desactivado', 'Salida CSV', 'Modo overwrite'],
          tutorQuestion: '¿Qué impacto tiene full_scan y no activar AQE cuando el histórico en HDFS crece por meses?',
          patch: { partitionPruning: 'full_scan', aqeEnabled: 'false', writeMode: 'overwrite', outputFormat: 'csv' }
        },
        {
          id: '05-base',
          title: 'Lectura HDFS con podado por fecha y salida Parquet (sin AQE)',
          summary: 'Filtra solo las fechas solicitadas y guarda en /data/gold/ en formato Parquet.',
          keyConcept: 'Podado estático hacia capa Gold columnar',
          mechanism: 'Aprovecha /fecha=.../ para leer solo el rango pedido y escribe el reporte Gold consolidado en formato Parquet comprimido.',
          tradeoff: 'Muy veloz cuando el volumen diario es uniforme; sin AQE activado, un día o dispositivo con pico anómalo (data skew) puede alargar la última tarea.',
          configBreakdown: ['Podado date_range', 'AQE desactivado', 'Salida Parquet Gold', 'Modo overwrite'],
          tutorQuestion: '¿Cuándo funciona bien solo partition pruning y cuándo hace falta activar AQE en Spark Batch?',
          patch: { partitionPruning: 'date_range', aqeEnabled: 'false', writeMode: 'overwrite', outputFormat: 'parquet' }
        },
        {
          id: '05-opt',
          title: 'Spark Batch con podado por fecha, AQE activado y salida Parquet',
          summary: 'Combina filtrado de particiones con Adaptive Query Execution para equilibrar cargas desiguales.',
          keyConcept: 'Analítica adaptativa sobre lago particionado',
          mechanism: 'Combina partition pruning por fecha con AQE para coalescer particiones pequeñas, mitigar skew y generar tablas Gold en Parquet idempotente.',
          tradeoff: 'Exige Spark 3+ y estadísticas en tiempo de ejecución; a cambio estabiliza tiempos de reporte ante históricos irregulares y volúmenes de 15k ev/s.',
          configBreakdown: ['Podado date_range', 'AQE activado (true)', 'Salida Parquet Gold', 'Modo overwrite'],
          tutorQuestion: '¿Cómo colaboran el podado de particiones y AQE para acelerar reportes en /data/gold/?',
          patch: { partitionPruning: 'date_range', aqeEnabled: 'true', writeMode: 'overwrite', outputFormat: 'parquet' }
        }
      ]
    }
  },

  getMilestoneDilemma(stageId) {
    return this.MILESTONE_DILEMMAS[stageId] || this.MILESTONE_DILEMMAS['01'];
  },

  setStageCompanionTab(stageId, tab) {
    const st = this.stages[stageId];
    if (!st) return;
    const valid = ['reason', 'doubts', 'code'].includes(tab) ? tab : 'reason';
    st.companionTab = valid;
    this.activeStageId = stageId;
    this.notify('stage_ui_toggled', { stageId, tab: valid });
  },

  setStageReasoningNote(stageId, note) {
    const st = this.stages[stageId];
    if (!st) return;
    st.reasoningNote = String(note || '');
  },

  selectMilestoneStrategy(stageId, strategyId) {
    const st = this.stages[stageId];
    const dilemma = this.getMilestoneDilemma(stageId);
    if (!st || !dilemma) return false;
    const strat = (dilemma.strategies || []).find(s => s.id === strategyId);
    if (!strat) return false;

    st.selectedStrategyId = strategyId;
    if (strat.patch && typeof strat.patch === 'object') {
      Object.entries(strat.patch).forEach(([k, v]) => {
        if (st.params[k] !== undefined) st.params[k] = String(v);
      });
    }
    st.manualCode = null;
    st.intentPrompt = strat.title;
    if (!st.reasoningNote || st.reasoningNote.trim() === '') {
      st.reasoningNote = strat.summary;
    }
    this.activeStageId = stageId;
    this.notify('stage_ui_toggled', { stageId, strategyId });
    return true;
  },

  evaluateMilestoneDecision(stageId, noteOverride = null) {
    const st = this.stages[stageId];
    if (!st) return { ok: false };

    const available = this.getNextAvailableStageIds();
    if (!st.unlocked && !available.includes(stageId)) {
      const reason = this.getBlockedDependencyMessage(stageId);
      this.showEphemeralNotice({ message: reason, stageId, type: 'warning', durationMs: 4000 });
      return { ok: false, blocked: true, reason };
    }

    const dilemma = this.getMilestoneDilemma(stageId);
    const chosenStrat = (dilemma.strategies || []).find(s => s.id === st.selectedStrategyId);
    const cleanNote = (noteOverride !== null ? noteOverride : (st.reasoningNote || '')).trim();
    if (noteOverride !== null) st.reasoningNote = cleanNote;

    const promptSummary = cleanNote || (chosenStrat ? chosenStrat.title : `Decisión arquitectónica para Hito ${stageId}`);

    // Desbloquear la etapa si aún estaba por razonar (para registrar el hito y su código evaluado)
    if (!st.unlocked) {
      this.unlockStageWithPrompt(stageId, promptSummary);
    } else {
      st.intentPrompt = promptSummary;
    }

    const upstream = this.getUpstreamContext();
    st.loadRate = this.globalLoadRate;
    const result = PipelineSimulator.evaluateStage(stageId, st.params, this.globalLoadRate, st.customAssumptions, upstream);
    st.executionResult = result;

    const errorChecks = (result.checks || []).filter(c => c.status === 'error');
    const warnChecks = (result.checks || []).filter(c => c.status === 'warn');
    const isFlawed = errorChecks.length > 0 || result.status === 'bottleneck';

    if (isFlawed) {
      st.verified = false;
      st.unverifiedChanges = true;
      st.decisionStatus = 'needs_correction';
      st.companionTab = 'reason';
      this.activeStageId = stageId;

      const reasons = [
        ...errorChecks.map(c => c.text),
        ...result.issues.filter(msg => !errorChecks.some(c => c.text.includes(msg)))
      ];

      st.feedbackHistory.push({
        id: `fb-${Date.now().toString(36)}`,
        ts: new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        status: 'needs_correction',
        strategyTitle: chosenStrat ? chosenStrat.title : 'Configuración personalizada',
        reasons: reasons.length > 0 ? reasons : ['La configuración actual presenta un cuello de botella bajo esta carga.'],
        warnings: warnChecks.map(c => c.text),
        hint: dilemma.socraticHint
      });

      this.lastActionHtaPlan = `Plan 2.2 / 2.3 · Hito ${stageId} con observación — requiere reestructuración`;
      this.syncActiveBranchState();
      this.notify('stage_feedback_error', {
        stageId,
        result,
        reasons,
        hint: dilemma.socraticHint
      });
      if (window.showToast) {
        window.showToast(`Hito ${stageId} requiere corrección: revisa el diagnóstico en el acompañante.`, 'warning');
      }
      return { ok: false, needsCorrection: true, result };
    }

    // Decisión sólida: consolidar hito y habilitar el siguiente en el grafo
    st.decisionStatus = 'verified';
    st.feedbackHistory.push({
      id: `fb-${Date.now().toString(36)}`,
      ts: new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      status: 'verified',
      strategyTitle: chosenStrat ? chosenStrat.title : 'Configuración personalizada',
      reasons: [],
      warnings: warnChecks.map(c => c.text),
      hint: ''
    });

    this.verifyAndExecuteStage(stageId);
    return { ok: true, needsCorrection: false, result };
  },

  restructureMilestone(stageId) {
    const st = this.stages[stageId];
    if (!st) return false;
    st.decisionStatus = st.verified ? 'needs_correction' : 'unattempted';
    if (st.verified) {
      st.unverifiedChanges = true;
    }
    st.companionTab = 'reason';
    this.activeStageId = stageId;
    this.dismissEphemeralNotice();
    this.lastActionHtaPlan = `Plan 2.3 · Reestructurando Hito ${stageId} en el Mapa de Conocimiento`;
    this.syncActiveBranchState();
    this.notify('stage_restructured', { stageId });
    return true;
  },

  attemptOpenStage(stageId) {
    const st = this.stages[stageId];
    if (!st) return { ok: false };

    if (this.isStageUnlocked(stageId)) {
      st.collapsed = false;
      this.activeStageId = stageId;
      this.dismissEphemeralNotice();
      this.syncActiveBranchState();
      this.notify('stage_focused', { stageId });
      return { ok: true };
    }

    const available = this.getNextAvailableStageIds();
    if (available.includes(stageId)) {
      if (stageId === '03' || stageId === '04') {
        this.preferredParallelStageId = stageId;
      }
      this.activeStageId = stageId;
      st.companionTab = 'reason';
      this.dismissEphemeralNotice();
      this.notify('stage_focused', { stageId, awaitingDecision: true });
      return { ok: true, awaitingDecision: true };
    }

    const reason = this.getBlockedDependencyMessage(stageId);
    const nextId = available[0] || this.getPendingVerificationStageIds()[0] || null;
    const nextSt = nextId ? this.stages[nextId] : null;
    this.lastActionHtaPlan = 'Plan 1.3 · Coherencia de flujo (orientación efímera)';
    this.showEphemeralNotice({
      message: reason,
      stageId,
      actionLabel: nextSt ? `Razonar Hito ${nextId}` : null,
      actionStageId: nextId,
      type: 'warning',
      durationMs: 4000
    });
    return { ok: false, reason };
  },

  setPreferredParallelStage(stageId) {
    if (stageId !== '03' && stageId !== '04') return;
    this.preferredParallelStageId = stageId;
    this.notify('parallel_choice_changed', stageId);
  },

  unlockStageWithPrompt(stageId, rawPrompt) {
    const available = this.getNextAvailableStageIds();
    const targetId = stageId || (available.length > 1 && available.includes(this.preferredParallelStageId) ? this.preferredParallelStageId : available[0]);

    if (!targetId || !available.includes(targetId)) {
      const reason = this.getBlockedDependencyMessage(stageId || '05');
      this.showEphemeralNotice({
        message: reason,
        stageId: stageId || '05',
        type: 'warning',
        durationMs: 4000
      });
      return { ok: false, reason };
    }

    this.dismissEphemeralNotice();

    // Auto-contraer fases ya verificadas (y sin cambios pendientes ni Split Card activo) para dar protagonismo visual a la fase activa
    CodeTemplates.STAGE_ORDER.forEach(id => {
      const prev = this.stages[id];
      const hasSplit = this.isHypothesisActiveForStage(id);
      if (prev && id !== targetId && !hasSplit && prev.unlocked && prev.verified && !prev.staleUpstream && !prev.unverifiedChanges) {
        prev.collapsed = true;
      }
    });

    const st = this.stages[targetId];
    const cleanPrompt = (rawPrompt || '').trim() || st.defaultPrompt;

    // Alinear paralelismo inicial de Etapa 04 con las particiones de Etapa 02
    if (targetId === '04' && this.stages['02'] && this.stages['02'].unlocked) {
      const p02 = this.stages['02'].params.partitions;
      if (['1', '3', '6', '12'].includes(p02)) {
        st.params.shufflePartitions = p02;
      }
    }

    const wasFirstStage = this.getUnlockedCount() === 0;
    st.unlocked = true;
    st.collapsed = false;
    st.intentPrompt = cleanPrompt;
    st.originalIntentPrompt = cleanPrompt;
    st.loadRate = this.globalLoadRate;
    st.executionResult = PipelineSimulator.evaluateStage(targetId, st.params, this.globalLoadRate, st.customAssumptions, this.getUpstreamContext());

    if (!this.unlockOrder.includes(targetId)) {
      this.unlockOrder.push(targetId);
    }

    if (!this.chatTurns.some(t => t.type === 'stage' && t.stageId === targetId)) {
      this.chatTurns.push({
        id: `turn-stage-${targetId}-${Date.now().toString(36)}`,
        type: 'stage',
        stageId: targetId,
        userText: cleanPrompt
      });
    }

    this.activeStageId = targetId;
    this.refiningStageId = null;
    this.askingStageId = null;
    this.lastActionHtaPlan = `Plan 1.2 · Etapa ${targetId} (${st.railTitle}) generada — revisar asunciones y código`;
    this.syncActiveBranchState();

    this.notify('stage_unlocked', { stageId: targetId, autoOpenArtifact: false });
    return { ok: true, stageId: targetId };
  },

  // ============================================================================
  // REFINAMIENTO CONTEXTUAL DESDE EL COMPOSITOR INFERIOR (ANTES VS. IDEAL)
  // ============================================================================
  startRefineStage(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return;
    this.askingStageId = null;
    this.refiningStageId = stageId;
    this.activeStageId = stageId;
    st.collapsed = false;
    this.dismissEphemeralNotice();
    this.lastActionHtaPlan = `Plan 2.3.2 · Refinando intención de Etapa ${stageId} desde el chat`;
    this.notify('refine_mode_changed', { stageId });
  },

  cancelRefineStage() {
    if (!this.refiningStageId) return;
    this.refiningStageId = null;
    this.notify('refine_mode_changed', { stageId: null });
  },

  buildIdealPromptForRefinement(stageId, expectationText, appliedPatch = {}) {
    const st = this.stages[stageId];
    const cleanExp = this.cleanTextForUser(expectationText || '').trim();
    const p = { ...(st ? st.params : {}), ...(appliedPatch || {}) };

    if (stageId === '01') {
      const fmt = p.format === 'avro' ? 'Apache Avro con esquema validado' : 'JSON estructurado';
      const comp = p.compression && p.compression !== 'none' ? ` y compresión ${p.compression.toUpperCase()}` : '';
      const key = p.partitionKey && p.partitionKey !== 'none' ? ` con clave de reparto ${p.partitionKey}` : '';
      const linger = p.lingerMs && p.lingerMs !== '0' ? ` y micro-lotes linger.ms=${p.lingerMs}` : '';
      return `Configurar ${p.producers || 4} productores concurrentes emitiendo eventos en ${fmt}${comp}${key}${linger} para absorber picos sin saturar la ingesta (${cleanExp}).`;
    }
    if (stageId === '02') {
      const grp = p.consumerGroups === '2_independent' ? '2 grupos independientes (Tiempo Real y HDFS)' : 'consumo coordinado';
      return `Crear el tópico Apache Kafka con ${p.partitions || 6} particiones distribuidas, factor de replicación x${p.replication || 3}, retención de ${p.retentionHours || 24} h y ${grp} (${cleanExp}).`;
    }
    if (stageId === '03') {
      const fmt = (p.fileFormat || 'parquet').toUpperCase();
      return `Persistir el histórico en HDFS usando formato columnar ${fmt} con compresión ${p.compression || 'zstd'}, replicación x${p.hdfsReplication || 3}, bloques de ${p.blockSizeMb || 128} MB, particionado por fecha y compactación cada ${p.compactionTrigger || '5 minutes'} (${cleanExp}).`;
    }
    if (stageId === '04') {
      const wm = p.watermark === 'none' ? 'control de estado' : `watermark de ${p.watermark}`;
      const ckpt = p.checkpoint === 'enabled' ? ' y checkpoint distribuido en HDFS' : '';
      return `Procesar el flujo en Spark Structured Streaming con ventanas de ${p.windowDuration || '5 seconds'}, ${wm}, ${p.shufflePartitions || 6} tareas de paralelismo (shuffle.partitions), modo ${p.outputMode || 'update'}${ckpt} (${cleanExp}).`;
    }
    if (stageId === '05') {
      const aqe = p.aqeEnabled === 'true' ? 'AQE activado (spark.sql.adaptive.enabled=true)' : 'ejecución distribuida';
      const prune = p.partitionPruning === 'date_range' ? 'podado por rango de fecha' : 'lectura de histórico';
      return `Ejecutar análisis histórico en Spark Batch leyendo bloques HDFS con ${aqe}, ${prune} y salida consolidada en ${(p.outputFormat || 'parquet').toUpperCase()} (${cleanExp}).`;
    }
    return `Para ${st ? st.shortTitle : `Etapa ${stageId}`}, especificar claramente: ${cleanExp}.`;
  },

  applyIntentRefinement(stageId, expectationText, idealPromptText = null, presetPatch = null) {
    const st = this.stages[stageId];
    const cleanExp = this.cleanTextForUser((expectationText || '').trim());
    if (!st || !st.unlocked || !cleanExp) return false;

    const beforeText = this.cleanTextForUser(st.originalIntentPrompt || st.intentPrompt);
    const patch = presetPatch ? { ...presetPatch } : this.inferParamPatchFromIntent(stageId, cleanExp);

    // Aplicar parámetros sin emitir render destructivo previo (para preservar el contenedor del prompt durante el golpe de yunque)
    let impactedDownstream = [];
    let expandedAdvanced = false;
    const changedKeys = [];
    const summaries = [];

    if (patch && Object.keys(patch).length > 0) {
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
    } else if (!st.customAssumptions.includes(cleanExp)) {
      st.customAssumptions.push(cleanExp);
      changedKeys.push('custom', `custom:${st.customAssumptions.length - 1}`);
      summaries.push(`Parámetro añadido: "${cleanExp.slice(0, 44)}"`);
    }

    expandedAdvanced = this.hasAdvancedKey(stageId, changedKeys);
    if (expandedAdvanced) {
      st.showAdvancedAssumptions = true;
    }

    st.manualCode = null;
    st.codeEditMode = false;
    st.autoSyncNotice = null;
    st.collapsed = false;
    if (st.verified) {
      st.unverifiedChanges = true;
    }

    const upstream = this.getUpstreamContext();
    const generated = CodeTemplates.generateStageCode(
      stageId,
      st.params,
      st.customAssumptions,
      upstream,
      changedKeys.length > 0 ? changedKeys : Object.keys(st.params)
    );
    this.flashSeq += 1;
    st.lastAffectedLines = generated.affectedLines;
    st.lastFlashToken = this.flashSeq;
    st.executionResult = PipelineSimulator.evaluateStage(stageId, st.params, this.globalLoadRate, st.customAssumptions, upstream);
    if (st.executionResult && st.executionResult.status === 'healthy') {
      st.staleUpstream = null;
    }

    if (changedKeys.length > 0) {
      const propResult = this.propagateUpstreamChange(stageId, changedKeys, summaries.join('; '));
      impactedDownstream = propResult.touchedIds || [];
    }

    const afterText = this.cleanTextForUser(
      (idealPromptText || '').trim() || this.buildIdealPromptForRefinement(stageId, cleanExp, patch)
    );

    st.intentPrompt = afterText;
    st.refinedComparison = {
      before: beforeText,
      after: afterText,
      expectation: cleanExp,
      tip: `Incluir "${cleanExp.slice(0, 72)}" desde el primer requerimiento evita ambigüedades y genera código listo para escalar.`,
      seq: (st.refinedComparison && st.refinedComparison.seq ? st.refinedComparison.seq : 0) + 1
    };

    this.refiningStageId = null;
    this.activeStageId = stageId;
    this.lastActionHtaPlan = `Plan 2.3.2 · Etapa ${stageId} refinada (Prompt inicial vs. Cómo debió formularse)`;

    const turn = this.chatTurns.find(t => t.type === 'stage' && t.stageId === stageId);
    if (turn) {
      turn.refinedNote = cleanExp;
    }

    if (window.showToast) {
      window.showToast(`Etapa ${stageId} forjada. Revisa cómo debió formularse el prompt ideal.`, 'success');
    }
    this.syncActiveBranchState();
    this.notify('intent_refined', {
      stageId,
      beforeText,
      afterText,
      changedKeys,
      affectedLines: st.lastAffectedLines,
      impactedDownstream,
      expandedAdvanced
    });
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
      return { aqeEnabled: 'true', partitionPruning: 'date_range', writeMode: 'overwrite', outputFormat: 'parquet' };
    }
    return {};
  },

  // ============================================================================
  // EDICIÓN DE ASUNCIONES → CÓDIGO REACTIVO + AUTO-SINCRONIZACIÓN INTELIGENTE
  // ============================================================================
  updateStageAssumption(stageId, key, value, options = {}) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return null;
    if (st.params[key] === String(value) && !options.force) return null;

    st.params[key] = String(value);
    st.manualCode = null;
    st.codeEditMode = false;
    st.autoSyncNotice = null;
    if (st.verified) {
      st.unverifiedChanges = true;
    }
    if (this.hasAdvancedKey(stageId, [key])) {
      st.showAdvancedAssumptions = true;
    }

    const upstream = this.getUpstreamContext();
    const generated = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, upstream, [key]);
    this.flashSeq += 1;
    st.lastAffectedLines = generated.affectedLines;
    st.lastFlashToken = this.flashSeq;

    if (st.executionResult || st.verified || st.unlocked) {
      st.executionResult = PipelineSimulator.evaluateStage(stageId, st.params, this.globalLoadRate, st.customAssumptions, upstream);
      if (st.executionResult && st.executionResult.status === 'healthy') {
        st.staleUpstream = null;
      }
    }

    const schemaItem = (CodeTemplates.ASSUMPTION_SCHEMAS[stageId] || []).find(item => item.key === key);
    const optLabel = schemaItem
      ? ((schemaItem.options.find(o => o.value === String(value)) || {}).label || value)
      : value;
    const changeSummary = `${schemaItem ? schemaItem.label : key}: ${optLabel}`;

    const propResult = this.propagateUpstreamChange(stageId, [key], changeSummary);
    this.lastActionHtaPlan = `Plan 2.3.1 · Parámetro ajustado en Etapa ${stageId} (${changeSummary})`;
    this.syncActiveBranchState();

    this.notify('assumption_updated', {
      stageId,
      changedKeys: [key],
      affectedLines: generated.affectedLines,
      flashToken: st.lastFlashToken,
      impactedDownstream: propResult.touchedIds,
      autoSyncedDownstream: propResult.autoSyncedIds,
      conflictedDownstream: propResult.conflictedIds,
      expandedAdvanced: this.hasAdvancedKey(stageId, [key])
    });
    return {
      affectedLines: generated.affectedLines,
      impactedDownstream: propResult.touchedIds,
      autoSyncedDownstream: propResult.autoSyncedIds,
      conflictedDownstream: propResult.conflictedIds
    };
  },

  applyStageAssumptionPatch(stageId, patch, toastMessage = null, options = {}) {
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
    st.autoSyncNotice = null;
    if (st.verified) {
      st.unverifiedChanges = true;
    }
    const expandedAdvanced = this.hasAdvancedKey(stageId, changedKeys);
    if (expandedAdvanced) {
      st.showAdvancedAssumptions = true;
      if (this.localHypothesis && this.localHypothesis.stageId === stageId) {
        this.localHypothesis.showAdvancedAssumptions = true;
      }
    }

    const upstream = this.getUpstreamContext();
    const generated = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, upstream, changedKeys);
    this.flashSeq += 1;
    st.lastAffectedLines = generated.affectedLines;
    st.lastFlashToken = this.flashSeq;
    st.executionResult = PipelineSimulator.evaluateStage(stageId, st.params, this.globalLoadRate, st.customAssumptions, upstream);
    if (st.executionResult && st.executionResult.status === 'healthy') {
      st.staleUpstream = null;
    }

    const propResult = this.propagateUpstreamChange(stageId, changedKeys, summaries.join('; '));

    this.lastActionHtaPlan = `Plan 2.3.1 → 2.4.1 · Optimización aplicada en Etapa ${stageId}`;
    this.syncActiveBranchState();
    if (toastMessage && window.showToast) window.showToast(toastMessage, 'success');

    this.notify('assumption_updated', {
      stageId,
      side: 'base',
      isOptimalFix: Boolean(options && options.isOptimalFix),
      changedKeys,
      affectedLines: generated.affectedLines,
      flashToken: st.lastFlashToken,
      impactedDownstream: propResult.touchedIds,
      autoSyncedDownstream: propResult.autoSyncedIds,
      conflictedDownstream: propResult.conflictedIds,
      expandedAdvanced
    });
    return {
      affectedLines: generated.affectedLines,
      impactedDownstream: propResult.touchedIds,
      autoSyncedDownstream: propResult.autoSyncedIds,
      conflictedDownstream: propResult.conflictedIds
    };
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
    st.showAdvancedAssumptions = true;
    if (st.verified) {
      st.unverifiedChanges = true;
    }

    const upstream = this.getUpstreamContext();
    const generated = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, upstream, [`custom:${newIdx}`, 'custom']);
    this.flashSeq += 1;
    st.lastAffectedLines = generated.affectedLines;
    st.lastFlashToken = this.flashSeq;

    if (st.executionResult || st.verified) {
      st.executionResult = PipelineSimulator.evaluateStage(stageId, st.params, this.globalLoadRate, st.customAssumptions, upstream);
    }

    const propResult = this.propagateUpstreamChange(stageId, ['custom'], `Parámetro añadido: "${clean.slice(0, 44)}"`);
    this.lastActionHtaPlan = `Plan 2.3.1 · Parámetro personalizado añadido en Etapa ${stageId}`;
    this.syncActiveBranchState();

    if (window.showToast) window.showToast(`Parámetro agregado a Etapa ${stageId}. Código actualizado.`, 'success');

    this.notify('assumption_updated', {
      stageId,
      changedKeys: ['custom'],
      affectedLines: generated.affectedLines,
      flashToken: st.lastFlashToken,
      impactedDownstream: propResult.touchedIds,
      autoSyncedDownstream: propResult.autoSyncedIds,
      conflictedDownstream: propResult.conflictedIds,
      expandedAdvanced: true
    });
    return true;
  },

  removeCustomAssumption(stageId, index) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked || index < 0 || index >= st.customAssumptions.length) return false;

    st.customAssumptions.splice(index, 1);
    st.manualCode = null;
    if (st.verified) {
      st.unverifiedChanges = true;
    }
    const upstream = this.getUpstreamContext();
    const generated = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, upstream, ['custom']);
    this.flashSeq += 1;
    st.lastAffectedLines = generated.affectedLines;
    st.lastFlashToken = this.flashSeq;

    if (st.executionResult || st.verified) {
      st.executionResult = PipelineSimulator.evaluateStage(stageId, st.params, this.globalLoadRate, st.customAssumptions, upstream);
    }
    this.syncActiveBranchState();
    this.notify('assumption_updated', {
      stageId,
      changedKeys: ['custom'],
      affectedLines: generated.affectedLines,
      flashToken: st.lastFlashToken,
      impactedDownstream: [],
      autoSyncedDownstream: [],
      conflictedDownstream: [],
      expandedAdvanced: false
    });
    return true;
  },

  // Propagación inteligente (Propuesta 5):
  // - Si el cambio es compatible (saludable), sincroniza automáticamente etapas posteriores con aviso pasivo.
  // - Si introduce un conflicto técnico o cuello de botella real, marca re-verificación bloqueante + acción única en lote.
  propagateUpstreamChange(sourceStageId, changedKeys = [], changeSummary = '') {
    const src = this.stages[sourceStageId];
    if (!src || !src.verified) {
      return { touchedIds: [], autoSyncedIds: [], conflictedIds: [] };
    }

    const upstream = this.getUpstreamContext();
    const srcEval = src.executionResult || PipelineSimulator.evaluateStage(sourceStageId, src.params, this.globalLoadRate, src.customAssumptions, upstream);
    const srcHasConflict = srcEval.status === 'bottleneck' || srcEval.status === 'degraded';

    const downstreamIds = this.DEPENDENCY_DOWNSTREAM[sourceStageId] || [];
    const touchedIds = [];
    const autoSyncedIds = [];
    const conflictedIds = [];

    downstreamIds.forEach(depId => {
      const dep = this.stages[depId];
      if (!dep || !dep.unlocked) return;

      const syncPatch = {};
      if (sourceStageId === '02' && changedKeys.includes('partitions') && depId === '04') {
        const pVal = src.params.partitions;
        if (['1', '3', '6', '12'].includes(pVal)) {
          syncPatch.shufflePartitions = pVal;
        }
      }

      const candidateParams = { ...dep.params, ...syncPatch };
      const depEval = PipelineSimulator.evaluateStage(depId, candidateParams, this.globalLoadRate, dep.customAssumptions, upstream);
      const depHasConflict = srcHasConflict || depEval.status === 'bottleneck' || depEval.status === 'degraded';

      if (!depHasConflict) {
        // Auto-sincronización silenciosa y transparente (sin exigir clics redundantes)
        Object.entries(syncPatch).forEach(([k, v]) => {
          dep.params[k] = String(v);
        });
        dep.staleUpstream = null;
        dep.manualCode = null;
        dep.executionResult = depEval;
        dep.autoSyncNotice = {
          sourceStageId,
          message: `Etapa ${depId} sincronizada automáticamente con cambio en ${sourceStageId} (${changeSummary}).`,
          ts: Date.now()
        };
        autoSyncedIds.push(depId);
        touchedIds.push(depId);
      } else {
        // Conflicto técnico o cuello de botella real -> marca re-verificación bloqueante
        const prevSync = (dep.staleUpstream && dep.staleUpstream.sourceStageId === sourceStageId && dep.staleUpstream.syncPatch)
          ? { ...dep.staleUpstream.syncPatch, ...syncPatch }
          : { ...syncPatch };

        const prevSummary = (dep.staleUpstream && dep.staleUpstream.sourceStageId === sourceStageId && dep.staleUpstream.changedSummary && dep.staleUpstream.changedSummary !== changeSummary)
          ? `${dep.staleUpstream.changedSummary}; ${changeSummary}`
          : changeSummary;

        const reasonTxt = (srcEval.issues && srcEval.issues[0])
          || (depEval.issues && depEval.issues[0])
          || `Cambio en Etapa ${sourceStageId} degrada la integración con Etapa ${depId}.`;

        dep.autoSyncNotice = null;
        dep.staleUpstream = {
          sourceStageId,
          sourceTitle: src.shortTitle,
          changedSummary: prevSummary,
          conflictReason: reasonTxt,
          syncPatch: prevSync,
          ts: Date.now()
        };
        conflictedIds.push(depId);
        touchedIds.push(depId);
      }
    });

    if (autoSyncedIds.length > 0 && conflictedIds.length === 0) {
      this.showEphemeralNotice({
        message: autoSyncedIds.length === 1
          ? `Etapa ${autoSyncedIds[0]} sincronizada automáticamente con el cambio en Etapa ${sourceStageId}.`
          : `Etapas ${autoSyncedIds.join(', ')} sincronizadas automáticamente con el cambio en Etapa ${sourceStageId}.`,
        type: 'info',
        durationMs: 3600
      });
    }

    return { touchedIds, autoSyncedIds, conflictedIds };
  },

  getStaleDependentStageIds() {
    return CodeTemplates.STAGE_ORDER.filter(id => {
      const st = this.stages[id];
      return Boolean(st && st.unlocked && st.staleUpstream);
    });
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
    st.autoSyncNotice = null;
    st.manualCode = null;
    st.codeEditMode = false;
    st.unverifiedChanges = false;

    const upstream = this.getUpstreamContext();
    const generated = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, upstream, changedKeys);
    this.flashSeq += 1;
    st.lastAffectedLines = generated.affectedLines.length > 0 ? generated.affectedLines : [1, 2];
    st.lastFlashToken = this.flashSeq;
    st.executionResult = PipelineSimulator.evaluateStage(stageId, st.params, this.globalLoadRate, st.customAssumptions, upstream);
    st.verified = true;

    this.lastActionHtaPlan = `Plan 2.4.1 · Etapa ${stageId} sincronizada y re-verificada`;
    this.syncActiveBranchState();
    if (window.showToast) window.showToast(`Etapa ${stageId} sincronizada con los cambios previos.`, 'success');

    this.notify('stage_verified', {
      stageId,
      affectedLines: st.lastAffectedLines,
      flashToken: st.lastFlashToken
    });
    return true;
  },

  syncAllDependentStages() {
    const staleIds = this.getStaleDependentStageIds();
    if (staleIds.length === 0) return [];

    const upstream = this.getUpstreamContext();
    staleIds.forEach(stageId => {
      const st = this.stages[stageId];
      const patch = (st.staleUpstream && st.staleUpstream.syncPatch) ? st.staleUpstream.syncPatch : {};
      const changedKeys = ['upstream'];
      Object.entries(patch).forEach(([k, v]) => {
        st.params[k] = String(v);
        changedKeys.push(k);
      });
      st.staleUpstream = null;
      st.unverifiedChanges = false;
      st.autoSyncNotice = {
        sourceStageId: 'upstream',
        message: `Etapa ${stageId} sincronizada y re-verificada.`,
        ts: Date.now()
      };
      st.manualCode = null;
      st.codeEditMode = false;
      const gen = CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, upstream, changedKeys);
      this.flashSeq += 1;
      st.lastAffectedLines = gen.affectedLines.length > 0 ? gen.affectedLines : [1, 2];
      st.lastFlashToken = this.flashSeq;
      st.executionResult = PipelineSimulator.evaluateStage(stageId, st.params, this.globalLoadRate, st.customAssumptions, upstream);
      st.verified = true;
    });

    this.lastActionHtaPlan = `Plan 2.4.1 · ${staleIds.length} etapas dependientes sincronizadas en 1 clic`;
    this.syncActiveBranchState();
    if (window.showToast) {
      window.showToast(`Etapas dependientes (${staleIds.join(', ')}) sincronizadas y re-verificadas.`, 'success');
    }
    this.notify('dependents_synced', { stageIds: staleIds });
    return staleIds;
  },

  // ============================================================================
  // VERIFICACIÓN, SIMULACIÓN GLOBAL DE CARGA (1k–15k) Y RESTABLECER ETAPA
  // ============================================================================
  setGlobalLoadRate(rate) {
    const parsed = parseInt(rate, 10) || 5000;
    this.globalLoadRate = parsed;
    const upstream = this.getUpstreamContext();
    const bottleneckStages = [];
    const degradedStages = [];

    CodeTemplates.STAGE_ORDER.forEach(id => {
      const st = this.stages[id];
      if (!st) return;
      st.loadRate = parsed;
      if (st.unlocked) {
        st.executionResult = PipelineSimulator.evaluateStage(id, st.params, parsed, st.customAssumptions, upstream);
        if (st.executionResult.status === 'bottleneck') {
          bottleneckStages.push(id);
          if (st.verified) {
            st.decisionStatus = 'needs_correction';
          }
        } else if (st.executionResult.status === 'degraded') {
          degradedStages.push(id);
          if (st.verified && st.decisionStatus === 'needs_correction') {
            st.decisionStatus = 'verified';
          }
        } else if (st.verified) {
          st.decisionStatus = 'verified';
        }
      }
    });

    // Recalcular en vivo la hipótesis activa del Split Card para contraste inmediato Base vs. Hipótesis
    if (this.localHypothesis) {
      const hyp = this.localHypothesis;
      hyp.loadRate = parsed;
      hyp.executionResult = PipelineSimulator.evaluateStage(
        hyp.stageId,
        hyp.params,
        parsed,
        hyp.customAssumptions || [],
        upstream
      );
    }

    this.lastActionHtaPlan = bottleneckStages.length > 0
      ? `Plan 2.2 · Carga ${PipelineSimulator.formatInt(parsed)} ev/s: cuello de botella en Etapa ${bottleneckStages.join(', ')}`
      : `Plan 2.2 · Carga global ${PipelineSimulator.formatInt(parsed)} ev/s evaluada (pipeline saludable)`;
    this.syncActiveBranchState();

    this.notify('global_load_changed', { rate: parsed, bottleneckStages, degradedStages });
    return { rate: parsed, bottleneckStages, degradedStages };
  },

  setStageLoadRate(stageId, rate) {
    return this.setGlobalLoadRate(rate);
  },

  verifyAndExecuteStage(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return null;

    this.dismissEphemeralNotice();
    const upstream = this.getUpstreamContext();
    st.loadRate = this.globalLoadRate;
    const result = PipelineSimulator.evaluateStage(stageId, st.params, this.globalLoadRate, st.customAssumptions, upstream);
    st.executionResult = result;
    st.staleUpstream = null;
    st.autoSyncNotice = null;

    const prevVerifiedCount = this.getVerifiedCount();
    const wasVerified = this.isStageVerified(stageId);
    st.verified = true;
    st.unverifiedChanges = false;
    st.decisionStatus = result.status === 'bottleneck' ? 'needs_correction' : 'verified';
    this.activeStageId = stageId;

    const verifiedCount = this.getVerifiedCount();
    const justCompletedPipeline = prevVerifiedCount < 5 && verifiedCount >= 5;
    const nextAvail = this.getNextAvailableStageIds();

    if (verifiedCount >= 5 && !this.chatTurns.some(t => t.type === 'complete')) {
      this.chatTurns.push({
        id: `complete-${Date.now().toString(36)}`,
        type: 'complete'
      });
      this.lastActionHtaPlan = 'Plan 1.4 · Arquitectura 5/5 completa — lista para exportar';
    } else if (nextAvail.length > 1) {
      this.lastActionHtaPlan = 'Plan 1.2 · Bifurcación libre 03 (HDFS) ∥ 04 (Tiempo Real) habilitada';
    } else {
      this.lastActionHtaPlan = `Plan 1.2.3.1 · Etapa ${stageId} verificada (${verifiedCount}/5)`;
    }

    this.syncActiveBranchState();

    if (window.showToast) {
      if (result.status === 'bottleneck') {
        window.showToast(`Etapa ${stageId} ejecutada con alerta de cuello de botella (${result.latencyMs} ms).`, 'warning');
      } else if (verifiedCount >= 5) {
        window.showToast('Pipeline completado. Artefacto final listo para descargar o exportar.', 'success');
      } else if (!wasVerified && nextAvail.length > 1) {
        window.showToast(`Etapa ${stageId} verificada. Elige 03 (HDFS) o 04 (Tiempo Real) abajo.`, 'success');
      } else {
        window.showToast(`Etapa ${stageId} verificada (${result.latencyMs} ms). Mapa actualizado.`, 'success');
      }
    }

    this.notify('stage_verified', {
      stageId,
      result,
      newlyUnlockedNext: !wasVerified ? nextAvail : [],
      autoPeekArtifact: true,
      autoOpenArtifact: false,
      justCompletedPipeline
    });
    return result;
  },

  applyOptimalBottleneckFix(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return false;
    const evalRes = PipelineSimulator.evaluateStage(stageId, st.params, this.globalLoadRate, st.customAssumptions, this.getUpstreamContext());
    if (!evalRes || !evalRes.optimalFix || !evalRes.optimalFix.patch) return false;

    this.applyStageAssumptionPatch(
      stageId,
      evalRes.optimalFix.patch,
      `Optimización aplicada en Etapa ${stageId}. Código y estado de carga actualizados.`,
      { isOptimalFix: true }
    );
    return true;
  },

  applyOptimalFixToHypothesis(stageId) {
    const hyp = this.localHypothesis;
    if (!hyp || hyp.stageId !== stageId) return false;
    const upstream = this.getUpstreamContext();
    const evalRes = PipelineSimulator.evaluateStage(stageId, hyp.params, this.globalLoadRate, hyp.customAssumptions || [], upstream);
    if (!evalRes || !evalRes.optimalFix || !evalRes.optimalFix.patch) return false;

    const changedKeys = [];
    Object.entries(evalRes.optimalFix.patch).forEach(([k, v]) => {
      if (hyp.params[k] !== String(v)) {
        hyp.params[k] = String(v);
        changedKeys.push(k);
      }
    });
    if (changedKeys.length === 0) return false;

    hyp.manualCode = null;
    hyp.selectedSide = 'hypothesis';
    const expandedAdvanced = this.hasAdvancedKey(stageId, changedKeys);
    if (expandedAdvanced) {
      hyp.showAdvancedAssumptions = true;
      if (this.stages[stageId]) this.stages[stageId].showAdvancedAssumptions = true;
    }

    const gen = CodeTemplates.generateStageCode(stageId, hyp.params, hyp.customAssumptions || [], upstream, changedKeys);
    this.flashSeq += 1;
    hyp.lastAffectedLines = gen.affectedLines;
    hyp.lastFlashToken = this.flashSeq;
    hyp.executionResult = PipelineSimulator.evaluateStage(stageId, hyp.params, this.globalLoadRate, hyp.customAssumptions || [], upstream);

    this.lastActionHtaPlan = `Plan 2.3.1 · Optimización aplicada en hipótesis de Etapa ${stageId}`;
    if (window.showToast) window.showToast(`Hipótesis de Etapa ${stageId} optimizada para ${PipelineSimulator.formatRateShort(this.globalLoadRate)}.`, 'success');
    this.notify('hypothesis_updated', {
      stageId,
      side: 'hypothesis',
      isOptimalFix: true,
      changedKeys,
      affectedLines: gen.affectedLines,
      expandedAdvanced
    });
    return true;
  },

  setManualCode(stageId, codeText) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return;
    const nextCode = String(codeText || '');
    const currentCode = this.getStageCodeText(stageId);
    if (nextCode === currentCode) return;

    st.manualCode = nextCode;
    const transitioned = Boolean(st.verified && !st.unverifiedChanges);
    if (st.verified) {
      st.unverifiedChanges = true;
    }
    this.syncActiveBranchState();
    if (transitioned) {
      this.notify('code_edited', { stageId });
    }
  },

  toggleCodeEditMode(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return;
    st.codeEditMode = !st.codeEditMode;
    this.syncActiveBranchState();
    this.notify('stage_ui_toggled', { stageId });
  },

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
    st.staleUpstream = null;
    st.autoSyncNotice = null;
    st.showAdvancedAssumptions = false;
    st.selectedStrategyId = null;
    st.decisionStatus = 'unattempted';
    st.companionTab = 'reason';
    if (st.verified) {
      st.unverifiedChanges = true;
    }

    const upstream = this.getUpstreamContext();
    const gen = CodeTemplates.generateStageCode(stageId, st.params, [], upstream, Object.keys(st.params));
    this.flashSeq += 1;
    st.lastAffectedLines = gen.affectedLines;
    st.lastFlashToken = this.flashSeq;

    if (st.executionResult) {
      st.executionResult = PipelineSimulator.evaluateStage(stageId, st.params, this.globalLoadRate, [], upstream);
    }
    if (this.refiningStageId === stageId) this.refiningStageId = null;

    this.lastActionHtaPlan = `Plan 2.4.2.2 · Etapa ${stageId} restablecida a configuración original`;
    this.syncActiveBranchState();
    if (window.showToast) window.showToast(`Etapa ${stageId} restablecida a sus valores originales.`, 'info');
    this.notify('stage_reset', { stageId });
    return true;
  },

  toggleStageCollapse(stageId) {
    const st = this.stages[stageId];
    if (!st || !st.unlocked) return;
    st.collapsed = !st.collapsed;
    if (!st.collapsed) {
      this.activeStageId = stageId;
    }
    this.syncActiveBranchState();
    this.notify('stage_ui_toggled', { stageId });
  },

  resetAllPipeline() {
    if (!this.activeScenario) return;
    this.loadScenario(this.activeScenario.id);
    if (window.showToast) window.showToast('Conversación y mapa reiniciados a 0/5.', 'info');
  },

  // ============================================================================
  // CONTROLES DE EVALUADOR (MODO LIBRE Y VALIDAR LAS 5 ETAPAS)
  // ============================================================================
  toggleFreeMode() {
    if (!this.isFreeMode) {
      this._savedGuidedSnapshot = {
        stages: JSON.parse(JSON.stringify(this.stages)),
        unlockOrder: [...this.unlockOrder],
        chatTurns: JSON.parse(JSON.stringify(this.chatTurns)),
        activeStageId: this.activeStageId
      };
      this.isFreeMode = true;
      CodeTemplates.STAGE_ORDER.forEach(id => {
        const st = this.stages[id];
        st.unlocked = true;
        if (!this.unlockOrder.includes(id)) this.unlockOrder.push(id);
        if (!this.chatTurns.some(t => t.type === 'stage' && t.stageId === id)) {
          this.chatTurns.push({ id: `free-stage-${id}`, type: 'stage', stageId: id, userText: st.intentPrompt });
        }
      });
      if (!this.activeStageId) this.activeStageId = '01';
      this.lastActionHtaPlan = 'Modo Libre activo · todas las etapas accesibles';
    } else {
      this.isFreeMode = false;
      if (this._savedGuidedSnapshot) {
        this.stages = this._savedGuidedSnapshot.stages;
        this.unlockOrder = this._savedGuidedSnapshot.unlockOrder;
        this.chatTurns = this._savedGuidedSnapshot.chatTurns;
        this.activeStageId = this._savedGuidedSnapshot.activeStageId;
        this._savedGuidedSnapshot = null;
      }
      this.lastActionHtaPlan = 'Modo Guiado (Plan 1.2) restaurado';
    }
    this.syncActiveBranchState();
    this.notify('mode_changed', { isFreeMode: this.isFreeMode });
  },

  verifyAllStagesNow() {
    this.refiningStageId = null;
    this.askingStageId = null;
    this.dismissEphemeralNotice();
    CodeTemplates.STAGE_ORDER.forEach(id => {
      const st = this.stages[id];
      st.unlocked = true;
      st.staleUpstream = null;
      st.unverifiedChanges = false;
      st.collapsed = id !== '05';
      if (!this.unlockOrder.includes(id)) this.unlockOrder.push(id);
      if (!this.chatTurns.some(t => t.type === 'stage' && t.stageId === id)) {
        this.chatTurns.push({ id: `auto-stage-${id}`, type: 'stage', stageId: id, userText: st.intentPrompt });
      }
      st.executionResult = PipelineSimulator.evaluateStage(id, st.params, st.loadRate, st.customAssumptions, this.getUpstreamContext());
      st.verified = true;
      st.decisionStatus = 'verified';
    });
    if (!this.chatTurns.some(t => t.type === 'complete')) {
      this.chatTurns.push({ id: `complete-${Date.now().toString(36)}`, type: 'complete' });
    }
    this.activeStageId = '05';
    this.lastActionHtaPlan = 'Plan 1.4 · 5/5 etapas verificadas (acelerador evaluador)';
    this.syncActiveBranchState();
    if (window.showToast) window.showToast('Las 5 etapas fueron verificadas y el artefacto está completo.', 'success');
    this.notify('all_verified', { autoOpenArtifact: true, justCompletedPipeline: true });
  },

  // ============================================================================
  // SPLIT CARD LOCAL DE 1 HIPÓTESIS (BASE vs. 1 HIPÓTESIS · ADOPTAR + DESHACER 5 S)
  // ============================================================================
  syncActiveBranchState() {
    // Mantenido como no-op retrocompatible: ya no existen barras ni ramas globales múltiples.
  },

  getActiveBranch() {
    if (this.localHypothesis && this.localHypothesis.selectedSide === 'hypothesis') {
      return {
        id: this.localHypothesis.id,
        name: `Hipótesis · Etapa ${this.localHypothesis.stageId} (${this.localHypothesis.title})`,
        shortName: `Etapa ${this.localHypothesis.stageId} · Hipótesis activa`,
        forkedFromStageId: this.localHypothesis.stageId
      };
    }
    return {
      id: 'base',
      name: 'Configuración Base',
      shortName: 'Configuración Base',
      forkedFromStageId: null
    };
  },

  forkStageHypothesis({ stageId, title, summary, paramPatch = null, customAssumption = '' }) {
    this.dismissEphemeralNotice();
    const targetId = stageId && this.stages[stageId] && this.stages[stageId].unlocked
      ? stageId
      : (this.activeStageId || this.unlockOrder[this.unlockOrder.length - 1] || '01');
    const baseStage = this.stages[targetId];
    if (!baseStage || !baseStage.unlocked) return null;

    const hadExisting = Boolean(this.localHypothesis && this.localHypothesis.stageId === targetId);
    const hypParams = JSON.parse(JSON.stringify(baseStage.params || {}));
    const hypCustom = JSON.parse(JSON.stringify(baseStage.customAssumptions || []));
    const changedKeys = [];

    if (paramPatch && typeof paramPatch === 'object') {
      Object.entries(paramPatch).forEach(([k, v]) => {
        if (hypParams[k] !== undefined && String(hypParams[k]) !== String(v)) {
          hypParams[k] = String(v);
          changedKeys.push(k);
        }
      });
    }
    if (customAssumption && customAssumption.trim()) {
      const cText = customAssumption.trim();
      if (!hypCustom.includes(cText)) {
        hypCustom.push(cText);
        changedKeys.push('custom', `custom:${hypCustom.length - 1}`);
      }
    }

    const cleanTitle = (title || `Alternativa en Etapa ${targetId}`).trim();
    const cleanSummary = (summary || `Hipótesis local para Etapa ${targetId}`).trim();
    const upstream = this.getUpstreamContext();
    const evalRes = PipelineSimulator.evaluateStage(targetId, hypParams, this.globalLoadRate, hypCustom, upstream);
    const gen = CodeTemplates.generateStageCode(targetId, hypParams, hypCustom, upstream, changedKeys.length ? changedKeys : ['meta']);

    const showAdv = Boolean(baseStage.showAdvancedAssumptions || this.hasAdvancedKey(targetId, changedKeys));
    if (showAdv) {
      baseStage.showAdvancedAssumptions = true;
    }
    baseStage.collapsed = false;
    this.activeStageId = targetId;
    this.refiningStageId = null;
    this.askingStageId = null;

    this.flashSeq += 1;
    this.localHypothesis = {
      id: `hyp-${Date.now().toString(36)}`,
      stageId: targetId,
      title: cleanTitle,
      summary: cleanSummary,
      selectedSide: 'hypothesis',
      params: hypParams,
      customAssumptions: hypCustom,
      manualCode: null,
      showAdvancedAssumptions: showAdv,
      loadRate: this.globalLoadRate,
      executionResult: evalRes,
      lastAffectedLines: gen.affectedLines,
      lastFlashToken: this.flashSeq
    };

    this.lastActionHtaPlan = `Plan 2.3 · Split Card en Etapa ${targetId} (${cleanTitle})`;
    this.notify('hypothesis_created', {
      stageId: targetId,
      forkedFromStageId: targetId,
      replaced: hadExisting,
      hypothesis: this.localHypothesis,
      autoPeekArtifact: true
    });
    if (window.showToast) {
      window.showToast(
        hadExisting
          ? `Hipótesis reemplazada en Etapa ${targetId}: ${cleanTitle}.`
          : `Hipótesis abierta lado a lado en Etapa ${targetId}. La base permanece intacta.`,
        'success'
      );
    }
    return this.localHypothesis;
  },

  // Alias retrocompatible
  forkBranch(opts) {
    return this.forkStageHypothesis(opts || {});
  },

  selectSplitSide(side) {
    if (!this.localHypothesis) return false;
    const normalized = side === 'base' ? 'base' : 'hypothesis';
    if (this.localHypothesis.selectedSide === normalized) return true;
    this.localHypothesis.selectedSide = normalized;
    this.activeStageId = this.localHypothesis.stageId;
    this.lastActionHtaPlan = `Plan 2.3 · Split Card en Etapa ${this.localHypothesis.stageId} (vista: ${normalized === 'hypothesis' ? 'Hipótesis' : 'Base'})`;
    this.notify('split_side_selected', {
      stageId: this.localHypothesis.stageId,
      side: normalized,
      title: this.localHypothesis.title
    });
    return true;
  },

  updateHypothesisAssumption(stageId, key, value) {
    const hyp = this.localHypothesis;
    if (!hyp || hyp.stageId !== stageId) return null;
    if (hyp.params[key] === String(value)) return null;

    hyp.params[key] = String(value);
    hyp.manualCode = null;
    hyp.selectedSide = 'hypothesis';
    const expandedAdvanced = this.hasAdvancedKey(stageId, [key]);
    if (expandedAdvanced) {
      hyp.showAdvancedAssumptions = true;
      if (this.stages[stageId]) this.stages[stageId].showAdvancedAssumptions = true;
    }

    const upstream = this.getUpstreamContext();
    const gen = CodeTemplates.generateStageCode(stageId, hyp.params, hyp.customAssumptions || [], upstream, [key]);
    this.flashSeq += 1;
    hyp.lastAffectedLines = gen.affectedLines;
    hyp.lastFlashToken = this.flashSeq;
    hyp.executionResult = PipelineSimulator.evaluateStage(stageId, hyp.params, this.globalLoadRate, hyp.customAssumptions || [], upstream);

    this.lastActionHtaPlan = `Plan 2.3.1 · Parámetro ajustado en hipótesis de Etapa ${stageId}`;
    this.notify('hypothesis_updated', {
      stageId,
      side: 'hypothesis',
      isOptimalFix: false,
      changedKeys: [key],
      affectedLines: gen.affectedLines,
      expandedAdvanced
    });
    return { affectedLines: gen.affectedLines };
  },

  removeHypothesisCustomAssumption(stageId, index) {
    const hyp = this.localHypothesis;
    if (!hyp || hyp.stageId !== stageId || index < 0 || index >= (hyp.customAssumptions || []).length) return false;
    hyp.customAssumptions.splice(index, 1);
    hyp.manualCode = null;
    hyp.selectedSide = 'hypothesis';
    const upstream = this.getUpstreamContext();
    const gen = CodeTemplates.generateStageCode(stageId, hyp.params, hyp.customAssumptions, upstream, ['custom']);
    this.flashSeq += 1;
    hyp.lastAffectedLines = gen.affectedLines;
    hyp.lastFlashToken = this.flashSeq;
    hyp.executionResult = PipelineSimulator.evaluateStage(stageId, hyp.params, this.globalLoadRate, hyp.customAssumptions, upstream);
    this.notify('hypothesis_updated', {
      stageId,
      side: 'hypothesis',
      changedKeys: ['custom'],
      affectedLines: gen.affectedLines,
      expandedAdvanced: false
    });
    return true;
  },

  adoptStageHypothesis(stageId = null) {
    const hyp = this.localHypothesis;
    if (!hyp || (stageId && hyp.stageId !== stageId)) return false;

    const targetId = hyp.stageId;
    const baseStage = this.stages[targetId];
    if (!baseStage) return false;

    // Guardar instantánea completa para Deshacer en 5 segundos
    this.lastAdoptedUndoSnapshot = {
      stageId: targetId,
      previousStages: JSON.parse(JSON.stringify(this.stages)),
      adoptedHypothesis: JSON.parse(JSON.stringify(hyp))
    };

    const changedKeys = Object.keys(hyp.params).filter(k => String(baseStage.params[k]) !== String(hyp.params[k]));
    if (JSON.stringify(baseStage.customAssumptions || []) !== JSON.stringify(hyp.customAssumptions || [])) {
      changedKeys.push('custom');
    }

    baseStage.params = JSON.parse(JSON.stringify(hyp.params));
    baseStage.customAssumptions = JSON.parse(JSON.stringify(hyp.customAssumptions || []));
    baseStage.manualCode = hyp.manualCode;
    baseStage.codeEditMode = false;
    baseStage.autoSyncNotice = null;
    baseStage.collapsed = false;
    baseStage.showAdvancedAssumptions = Boolean(baseStage.showAdvancedAssumptions || hyp.showAdvancedAssumptions);

    const upstream = this.getUpstreamContext();
    const gen = CodeTemplates.generateStageCode(targetId, baseStage.params, baseStage.customAssumptions, upstream, changedKeys.length ? changedKeys : Object.keys(baseStage.params));
    this.flashSeq += 1;
    baseStage.lastAffectedLines = gen.affectedLines;
    baseStage.lastFlashToken = this.flashSeq;
    baseStage.executionResult = PipelineSimulator.evaluateStage(targetId, baseStage.params, this.globalLoadRate, baseStage.customAssumptions, upstream);
    if (baseStage.executionResult && baseStage.executionResult.status === 'healthy') {
      baseStage.staleUpstream = null;
    }
    // Al adoptar una hipótesis probada, conservar el estado verificado limpio
    if (baseStage.verified) {
      baseStage.unverifiedChanges = false;
    }

    if (changedKeys.length > 0) {
      this.propagateUpstreamChange(targetId, changedKeys, `Hipótesis adoptada: ${hyp.title}`);
    }

    this.localHypothesis = null;
    this.activeStageId = targetId;
    this.dismissEphemeralNotice();
    this.lastActionHtaPlan = `Plan 2.4 · Hipótesis adoptada en Etapa ${targetId} (Deshacer 5 s disponible)`;

    this.notify('hypothesis_adopted', {
      stageId: targetId,
      adopted: hyp,
      undoDurationMs: 5000
    });
    return true;
  },

  undoAdoptHypothesis() {
    if (!this.lastAdoptedUndoSnapshot) return false;
    const { stageId, previousStages, adoptedHypothesis } = this.lastAdoptedUndoSnapshot;
    this.lastAdoptedUndoSnapshot = null;

    this.stages = previousStages;
    this.localHypothesis = adoptedHypothesis;
    this.localHypothesis.selectedSide = 'hypothesis';
    this.activeStageId = stageId;
    if (this.stages[stageId]) {
      this.stages[stageId].collapsed = false;
    }

    // Re-evaluar bajo la carga actual por si cambió en los últimos segundos
    const upstream = this.getUpstreamContext();
    if (this.stages[stageId]) {
      this.stages[stageId].executionResult = PipelineSimulator.evaluateStage(
        stageId,
        this.stages[stageId].params,
        this.globalLoadRate,
        this.stages[stageId].customAssumptions || [],
        upstream
      );
    }
    this.localHypothesis.executionResult = PipelineSimulator.evaluateStage(
      stageId,
      this.localHypothesis.params,
      this.globalLoadRate,
      this.localHypothesis.customAssumptions || [],
      upstream
    );

    this.lastActionHtaPlan = `Plan 2.4 · Adopción deshecha en Etapa ${stageId}`;
    this.notify('hypothesis_undo_adopted', { stageId, hypothesis: this.localHypothesis });
    if (window.showToast) window.showToast(`Adopción deshecha en Etapa ${stageId}. Configuración base restaurada.`, 'info');
    return true;
  },

  discardStageHypothesis(stageId = null) {
    const hyp = this.localHypothesis;
    if (!hyp || (stageId && hyp.stageId !== stageId)) return false;

    const targetId = hyp.stageId;
    this.localHypothesis = null;
    this.activeStageId = targetId;
    this.lastActionHtaPlan = `Plan 2.4 · Hipótesis descartada en Etapa ${targetId}`;

    this.notify('hypothesis_discarded', { stageId: targetId, discarded: hyp });
    if (window.showToast) window.showToast(`Hipótesis descartada en Etapa ${targetId}. Se mantiene la configuración base.`, 'info');
    return true;
  },

  // ============================================================================
  // EXPORTACIÓN CONSOLIDADA DE CÓDIGO + GUÍA DEL EQUIPO (≤ 5)
  // ============================================================================
  getStageCodeText(stageId, explicitStage = null) {
    const st = explicitStage || this.getEffectiveStage(stageId);
    if (!st) return '';
    if (st.manualCode !== null) return st.manualCode;
    return CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions || [], this.getEffectiveUpstreamContext()).rawCode;
  },

  getConsolidatedCodeBundle() {
    const configLabel = this.getActiveConfigSummaryLabel();
    const header = [
      '#!/usr/bin/env python3',
      '# ============================================================================',
      `# DATAFORGE — Código Consolidado del Pipeline Big Data (${configLabel})`,
      `# Etapas verificadas: ${this.getVerifiedCount()}/${this.getTotalStages()}`,
      '# ============================================================================',
      ''
    ].join('\n');

    const blocks = CodeTemplates.STAGE_ORDER.map(id => {
      const st = this.getEffectiveStage(id);
      const statusTxt = this.isStageVerified(id) ? 'VERIFICADA' : (st.unlocked ? 'EN REVISIÓN' : 'PENDIENTE');
      return [
        `# ----------------------------------------------------------------------------`,
        `# ARCHIVO: ${st.filename} | ${st.shortTitle} (${statusTxt})`,
        `# ----------------------------------------------------------------------------`,
        this.getStageCodeText(id, st),
        ''
      ].join('\n');
    }).join('\n');

    return `${header}\n${blocks}`;
  },

  getConsolidatedMarkdownGuide() {
    const sc = this.activeScenario || {};
    const configLabel = this.getActiveConfigSummaryLabel();
    const reqs = this.getMandatoryRequirementsStatus();
    const verifiedCount = this.getVerifiedCount();
    const isDes = window.isDesignerMode && window.isDesignerMode();

    const reqLines = reqs.map(r => `- [${r.done ? 'x' : ' '}] ${r.shortLabel}: ${r.fullText}`).join('\n');
    const stageSections = CodeTemplates.STAGE_ORDER.map(id => {
      const st = this.getEffectiveStage(id);
      const statusTxt = this.isStageVerified(id) ? '✓ Verificada' : (st.unlocked ? '⏳ En edición' : '○ Pendiente');
      const schema = CodeTemplates.ASSUMPTION_SCHEMAS[id] || [];
      const assumptionsMd = schema.map(item => {
        const opt = item.options.find(o => o.value === st.params[item.key]);
        return `  - **${item.label}:** ${opt ? opt.label : st.params[item.key]}`;
      }).concat((st.customAssumptions || []).map(c => `  - **Parámetro adicional:** ${c}`)).join('\n');

      const langTag = st.language === 'bash' ? 'bash' : 'python';
      return `### Etapa ${id} — ${st.label} (${statusTxt})
- **Archivo:** \`${st.filename}\`
- **Objetivo:** ${st.subgoal}
- **Asunciones activas:**
${assumptionsMd}

\`\`\`${langTag}
${this.getStageCodeText(id, st)}
\`\`\``;
    }).join('\n\n');

    const title = isDes
      ? '# Guía Técnica y Código Consolidado — DATAFORGE (Evaluación Big Data)'
      : '# Código Consolidado y Guía de Implementación — Pipeline de Datos';

    return `${title}

## 1. Resumen del proyecto
- **Descripción:** ${sc.problem_statement || ''}
- **Configuración exportada:** ${configLabel}
- **Progreso:** ${verifiedCount}/${this.getTotalStages()} etapas verificadas
- **Topología Lambda:** \`01 Productores\` → \`02 Kafka\` → [\`04 Tiempo Real\` (trazo continuo) ∥ \`03 HDFS\` → \`05 Spark Batch\` (trazo segmentado)]

## 2. Verificación de objetivos (${reqs.filter(r => r.done).length}/4 completados)
${reqLines}

## 3. Código real y asunciones por etapa
${stageSections}

## 4. Reparto sugerido para equipo (máximo 5 integrantes)
1. **Integrante 1 (Etapa 01):** Productores concurrentes (\`01_producer.py\`) con clave de partición y compresión.
2. **Integrante 2 (Etapa 02):** Despliegue de Apache Kafka (\`02_kafka_setup.sh\`) con particiones y 2 grupos independientes.
3. **Integrante 3 (Etapa 03):** Almacenamiento distribuido en HDFS (\`03_hdfs_ingest.py\`, replicación \`x${this.getEffectiveStage('03')?.params?.hdfsReplication || 3}\`) en Parquet por fecha.
4. **Integrante 4 (Etapa 04):** Procesamiento en vivo Spark Structured Streaming (\`04_spark_streaming.py\`) con ventanas y watermark.
5. **Integrante 5 (Etapa 05):** Reportes históricos Spark Batch (\`05_spark_batch.py\`) leyendo bloques de HDFS e informe final.
`;
  },

  // ============================================================================
  // PROMPT INDIVIDUAL POR FASE (CONSUMIBLE POR OTRA IA PARA IMPLEMENTAR 1 ETAPA)
  // ============================================================================
  getStageAIPrompt(stageId) {
    const id = CodeTemplates.STAGE_ORDER.includes(stageId) ? stageId : '01';
    const st = this.getEffectiveStage(id) || this.stages[id];
    const upstream = this.getEffectiveUpstreamContext ? this.getEffectiveUpstreamContext() : this.getUpstreamContext();
    const schema = CodeTemplates.ASSUMPTION_SCHEMAS[id] || [];
    const dsNode = this.getDatasetNode(id) || {};
    const guide = st.studentGuide || dsNode.studentGuide || {};
    const langTag = st.language === 'bash' ? 'bash' : 'python';

    const paramsLines = schema.map(item => {
      const val = st.params[item.key];
      const opt = item.options.find(o => o.value === val);
      return `- ${item.label} (\`${item.key}\`): ${opt ? opt.label : val} [valor: \`${val}\`]`;
    });
    (st.customAssumptions || []).forEach(c => {
      paramsLines.push(`- Restricción adicional del usuario: ${c}`);
    });

    const contractByStage = {
      '01': {
        inContract: 'Fuentes simuladas concurrentes (sensores IoT y logs web) generando eventos con marca temporal UTC.',
        outContract: `Publicar hacia el tópico Apache Kafka \`${upstream.topicName || 'eventos-plataforma'}\` en formato \`${(st.params.format || 'json').toUpperCase()}\` con clave \`${st.params.partitionKey || 'device_id'}\`.`,
        acceptance: [
          `Ejecutar ${st.params.producers || 2} productores concurrentes sin bloquearse entre sí.`,
          `Verificar serialización ${st.params.format || 'json'}, compresión ${st.params.compression || 'none'} y envío por micro-lotes linger.ms=${st.params.lingerMs || 0}.`,
          `Soportar una carga objetivo de ${PipelineSimulator.formatInt(this.globalLoadRate)} eventos/segundo.`
        ]
      },
      '02': {
        inContract: `Recibe eventos desde Etapa 01 (formato \`${(upstream.format || 'json').toUpperCase()}\`, clave \`${upstream.partitionKey || 'device_id'}\`).`,
        outContract: `Expone el tópico \`${st.params.topicName || 'eventos-plataforma'}\` con ${st.params.partitions || 3} particiones hacia dos rutas independientes: \`cg-realtime\` (Etapa 04) y \`cg-hdfs-sink\` (Etapa 03).`,
        acceptance: [
          `Crear el tópico con exactamente ${st.params.partitions || 3} particiones y factor de replicación ${st.params.replication || 1}.`,
          `Garantizar consumo independiente para Tiempo Real y HDFS (${st.params.consumerGroups === '2_independent' ? '2 consumer_groups separados' : '1 grupo'}).`,
          `Configurar retención de ${st.params.retentionHours || 24} horas en disco y tolerar ${PipelineSimulator.formatInt(this.globalLoadRate)} ev/s.`
        ]
      },
      '03': {
        inContract: `Consume desde el tópico Kafka \`${upstream.topicName || 'eventos-plataforma'}\` usando el grupo \`cg-hdfs-sink\`.`,
        outContract: `Escribe archivos en HDFS bajo \`/data/raw/\` en formato \`${(st.params.fileFormat || 'parquet').toUpperCase()}\` con compresión \`${st.params.compression || 'snappy'}\`, replicación \`x${st.params.hdfsReplication || 3}\` y bloques \`${st.params.blockSizeMb || 128} MB\` para que los lea Etapa 05 (Spark Batch).`,
        acceptance: [
          `Persistir en HDFS con \`dfs.replication=${st.params.hdfsReplication || 3}\` y \`dfs.blocksize=${st.params.blockSizeMb || 128}M\`.`,
          `Particionar directorios (${st.params.partitionBy || 'fecha'}) y compactar cada ${st.params.compactionTrigger || '5 minutes'}.`,
          'Incluir script/comando de verificación en HDFS (`hdfs dfs -ls` y `hdfs fsck`) sin pérdida de eventos.'
        ]
      },
      '04': {
        inContract: `Consume en vivo desde el tópico Kafka \`${upstream.topicName || 'eventos-plataforma'}\` con el grupo \`cg-realtime\`.`,
        outContract: `Emite agregaciones y alertas en tiempo real cada \`${st.params.windowDuration || '5 seconds'}\` con watermark \`${st.params.watermark || '10 seconds'}\` en modo \`${st.params.outputMode || 'update'}\`.`,
        acceptance: [
          `Configurar Spark Structured Streaming con ${st.params.shufflePartitions || 3} shuffle partitions y checkpoint ${st.params.checkpoint || 'enabled'}.`,
          `Manejar eventos tardíos mediante \`withWatermark\` sin fuga de memoria.`,
          `Mantener latencia p99 acorde a la carga de ${PipelineSimulator.formatInt(this.globalLoadRate)} ev/s.`
        ]
      },
      '05': {
        inContract: `Lee directamente los bloques distribuidos en HDFS \`/data/raw/\` escritos por Etapa 03 en formato \`${(upstream.fileFormat || 'parquet').toUpperCase()}\`.`,
        outContract: `Genera reportes históricos consolidados en \`/data/gold/\` en formato \`${(st.params.outputFormat || 'parquet').toUpperCase()}\` con modo \`${st.params.writeMode || 'overwrite'}\`.`,
        acceptance: [
          `Lectura distribuida directa desde HDFS (prohibido descargar CSV a memoria local con Pandas).`,
          `Adaptive Query Execution (AQE): \`${st.params.aqeEnabled || 'true'}\` y poda de particiones \`${st.params.partitionPruning || 'date_range'}\`.`,
          'Incluir manejo de errores, métricas de filas procesadas y comando `spark-submit` listo para ejecutar.'
        ]
      }
    };

    const c = contractByStage[id];

    return `# PROMPT PARA IA — IMPLEMENTACIÓN DE ETAPA ${id}: ${st.label.toUpperCase()}

Actúa como un Ingeniero Senior de Big Data. Necesito que implementes **únicamente la Etapa ${id} (${st.railTitle})** de una plataforma distribuida con arquitectura Lambda (Kafka + HDFS + Spark), lista para ejecutarse en producción/laboratorio.

## 1. Contexto y Objetivo de esta Etapa
- **Proyecto:** Plataforma de Pipeline de Datos Distribuido (DataForge)
- **Archivo objetivo:** \`${st.filename}\` (${st.langLabel})
- **Objetivo técnico:** ${st.subgoal}
- **Intención del diseñador:** ${this.cleanTextForUser(st.intentPrompt || st.defaultPrompt)}
- **Carga objetivo del sistema:** ${PipelineSimulator.formatInt(this.globalLoadRate)} eventos/segundo

## 2. Contrato de Entrada y Salida (Integración con el resto del pipeline)
- **Entrada esperada:** ${c.inContract}
- **Salida requerida:** ${c.outContract}
${guide.connRule ? `- **Regla arquitectónica:** ${this.cleanTextForUser(guide.connRule)}` : ''}

## 3. Parámetros y Configuraciones Obligatorias
${paramsLines.join('\n')}

## 4. Código Base de Referencia (mantener contratos y ampliar con logging, manejo de errores y CLI)
\`\`\`${langTag}
${this.getStageCodeText(id, st)}
\`\`\`

## 5. Entregables que debes devolver para esta Etapa ${id}
1. El archivo completo \`${st.filename}\` listo para ejecutar (con imports, manejo de excepciones, logging y variables configurables por entorno).
2. Dependencias exactas (\`requirements.txt\` o versión de herramientas) y comando exacto de ejecución/prueba.
3. Lista breve de verificación para comprobar los criterios de aceptación:
${c.acceptance.map((a, idx) => `   ${idx + 1}. ${a}`).join('\n')}
`;
  },

  // ============================================================================
  // PROMPT MAESTRO FINAL DE TODO EL PROYECTO (CONSUMIBLE POR OTRA IA)
  // ============================================================================
  getMasterProjectPrompt() {
    const sc = this.activeScenario || {};
    const configLabel = this.getActiveConfigSummaryLabel();
    const reqs = this.getMandatoryRequirementsStatus();
    const upstream = this.getEffectiveUpstreamContext ? this.getEffectiveUpstreamContext() : this.getUpstreamContext();

    const stagesSpec = CodeTemplates.STAGE_ORDER.map(id => {
      const st = this.getEffectiveStage(id) || this.stages[id];
      const schema = CodeTemplates.ASSUMPTION_SCHEMAS[id] || [];
      const paramsTxt = schema.map(item => {
        const val = st.params[item.key];
        const opt = item.options.find(o => o.value === val);
        return `  - ${item.label} (\`${item.key}\`): ${opt ? opt.label : val} (\`${val}\`)`;
      }).concat((st.customAssumptions || []).map(c => `  - Adicional: ${c}`)).join('\n');
      const langTag = st.language === 'bash' ? 'bash' : 'python';

      return `### Módulo ${id} — ${st.label} (\`${st.filename}\`)
- **Rol:** ${st.subgoal}
- **Parámetros definidos:**
${paramsTxt}
- **Referencia base:**
\`\`\`${langTag}
${this.getStageCodeText(id, st)}
\`\`\``;
    }).join('\n\n');

    return `# PROMPT MAESTRO FINAL — IMPLEMENTACIÓN COMPLETA DE PLATAFORMA BIG DATA (DATAFORGE)

Actúa como un Arquitecto e Ingeniero Senior de Big Data. Implementa el proyecto completo, funcional y reproducible de una **Plataforma Distribuida de Pipeline de Datos (Arquitectura Lambda)** con Docker/cluster local, scripts reales y pruebas de verificación de extremo a extremo.

## 1. Enunciado y Requisitos Obligatorios del Proyecto
- **Contexto:** ${sc.problem_statement || 'Configurar e implementar una plataforma distribuida de pipeline de datos con múltiples productores/consumidores, framework de streaming, HDFS y análisis en tiempo real y en batch.'}
- **Configuración diseñada:** ${configLabel}
- **Carga objetivo de diseño:** ${PipelineSimulator.formatInt(this.globalLoadRate)} eventos/segundo
- **Requisitos obligatorios a cumplir al 100%:**
${reqs.map((r, i) => `  ${i + 1}. **${r.shortLabel}:** ${r.fullText}`).join('\n')}

## 2. Topología de Flujo Obligatoria (Arquitectura Lambda)
- **Flujo exacto:**
  1. \`01_producer.py\` (Múltiples productores concurrentes) → publica al tópico Kafka \`${upstream.topicName || 'eventos-plataforma'}\`.
  2. \`02_kafka_setup.sh\` (Apache Kafka) → desacopla mediante **2 consumer groups independientes**:
     - **Ruta Tiempo Real (trazo continuo):** \`cg-realtime\` → \`04_spark_streaming.py\` (alertas y ventanas en vivo).
     - **Ruta Batch / Histórico (trazo segmentado):** \`cg-hdfs-sink\` → \`03_hdfs_ingest.py\` (HDFS \`/data/raw/\`) → \`05_spark_batch.py\` (reportes históricos \`/data/gold/\`).
- **Restricción crítica:** Nunca conectar productores directamente a HDFS o Batch saltándose Kafka, ni descargar el histórico de HDFS a Pandas en memoria local.

## 3. Especificación Técnica Detallada de las 5 Etapas
${stagesSpec}

## 4. Estructura del Proyecto y Entregables que debes generar
Organiza la respuesta entregando el código completo y ejecutable de cada archivo:
1. \`docker-compose.yml\` (servicios: Kafka, HDFS NameNode + DataNodes con replicación \`x${this.getEffectiveStage('03')?.params?.hdfsReplication || 3}\`, Spark Master/Worker).
2. \`requirements.txt\` y \`README.md\` con comandos paso a paso para levantar la infraestructura, inicializar HDFS y ejecutar los 5 módulos en orden.
3. Implementación completa, robusta (con logging, reintentos y manejo de errores) de los 5 archivos:
   - \`01_producer.py\`
   - \`02_kafka_setup.sh\`
   - \`03_hdfs_ingest.py\`
   - \`04_spark_streaming.py\`
   - \`05_spark_batch.py\`
4. Script o comandos de **verificación end-to-end** que demuestren:
   - Producción concurrente a ${PipelineSimulator.formatInt(this.globalLoadRate)} ev/s (simulada o por lotes).
   - Existencia de 2 consumer groups activos sin interferencia.
   - Archivos \`${(this.getEffectiveStage('03')?.params?.fileFormat || 'parquet').toUpperCase()}\` replicados \`x${this.getEffectiveStage('03')?.params?.hdfsReplication || 3}\` en HDFS.
   - Salida en vivo de Tiempo Real y reporte consolidado en Batch.
`;
  }
};

window.AppState = AppState;
