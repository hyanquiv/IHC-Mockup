/**
 * DATAFORGE — Conversational AI Stepwise Store + Dynamic Visual Artifact Sync
 * Arquitectura Lambda de 5 etapas (01 → 02 → [03 ∥ 04] → 05), hilo conversacional
 * cronológico, refinamiento contextual desde el chat, propagación downstream y multiramas (≤ 5).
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

  // Multiramas (máximo 5 ramas activas)
  MAX_ACTIVE_BRANCHES: 5,
  branches: [],
  activeBranchId: 'branch-a',
  _branchSeq: 1,
  lastRemovedBranchSnapshot: null,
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
    this.syncActiveBranchState();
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
    this.activeStageId = null;
    this.refiningStageId = null;
    this.askingStageId = null;
    this.ephemeralNotice = null;
    this.globalLoadRate = 5000;
    this.unlockOrder = [];
    this.chatTurns = [];
    this.generalQuestions = [];
    this.lastActionHtaPlan = 'Plan 1.1 · Extraer requisitos e iniciar Etapa 01';
    this.lastRemovedBranchSnapshot = null;
    this._branchSeq = 1;

    this.stages = {};
    CodeTemplates.STAGE_ORDER.forEach(id => {
      this.stages[id] = this.createFreshStageState(id);
    });

    this.branches = [
      {
        id: 'branch-a',
        name: 'Rama A · Base',
        shortName: 'Rama A · Base',
        parentBranchId: null,
        forkedFromStageId: null,
        forkSummary: 'Arquitectura Lambda base (Kafka + HDFS + Tiempo Real + Batch)',
        status: 'active',
        stages: this.stages,
        unlockOrder: this.unlockOrder,
        chatTurns: this.chatTurns,
        generalQuestions: this.generalQuestions,
        activeStageId: this.activeStageId,
        globalLoadRate: this.globalLoadRate
      }
    ];
    this.activeBranchId = 'branch-a';

    this.notify('scenario_changed', found);
  },

  getUpstreamContext() {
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
    if (this.branches.length > 1 && this.activeBranchId !== 'branch-a') {
      return 'Plan 3.2 · Comparando hipótesis en multiramas';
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

  postStageExplanationTurn(stageId = null, customQuestion = null) {
    const resolvedId = this.resolveQuestionTargetStage(customQuestion, stageId);
    const st = resolvedId ? this.stages[resolvedId] : this.stages['01'];
    const guide = st ? (st.studentGuide || {}) : {};
    const q = (customQuestion || '').trim() || `Explícame cómo funciona la Etapa ${st.id} (${st.railTitle}) sin cambiar mi código.`;
    const low = q.toLowerCase();

    let answer = '';
    if (low.includes('avro')) {
      answer = 'Apache Avro serializa cada evento en formato binario compacto con esquema explícito: reduce ~43% el tamaño de red respecto a JSON y evita errores de campos faltantes aguas abajo.';
    } else if (low.includes('linger') || low.includes('productor') || low.includes('ingesta')) {
      answer = 'Usar múltiples productores concurrentes con clave de partición (device_id) y micro-lotes (linger.ms) mantiene el orden por origen y multiplica el rendimiento sin saturar la red.';
    } else if (low.includes('partici') || low.includes('kafka')) {
      answer = 'Cada partición actúa como un carril paralelo en Kafka. Con 3 a 6 particiones varios consumidores procesan eventos a la vez sin lag; con 1 sola partición todo se encola en fila.';
    } else if (low.includes('grupo') || low.includes('consumidor')) {
      answer = 'Separar dos grupos independientes (grupo-tiempo-real y grupo-hdfs) permite que ambas rutas lean el 100% de los eventos a su propio ritmo sin competir ni perder mensajes.';
    } else if (low.includes('watermark') || low.includes('tard') || low.includes('ventana')) {
      answer = 'El watermark establece cuánto tiempo esperar mensajes que llegan tarde por red (ej. 10 s). Sin watermark, Spark acumula estado en RAM sin límite hasta saturarse.';
    } else if (low.includes('parquet') || low.includes('hdfs') || low.includes('replic') || low.includes('csv')) {
      answer = 'HDFS divide el histórico en bloques de 128 MB con 3 copias (dfs.replication=3). Guardar en formato columnar Parquet particionado por fecha reduce volumen y acelera Spark Batch.';
    } else if (low.includes('aqe') || low.includes('batch')) {
      answer = 'Spark Batch lee directamente los bloques de HDFS en paralelo. Activar AQE (spark.sql.adaptive.enabled=true) equilibra particiones desiguales automáticamente.';
    } else {
      answer = this.cleanTextForUser(guide.what || st.summary);
    }

    const qaItem = {
      id: `qa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      stageId: resolvedId || null,
      stageTitle: st ? st.shortTitle : 'Pipeline',
      userText: q,
      aiText: answer,
      analogy: guide.analogy || '',
      connRule: this.cleanTextForUser(guide.connRule || ''),
      glossary: (guide.glossary || []).slice(0, 2)
    };

    this.askingStageId = null;
    this.dismissEphemeralNotice();

    if (resolvedId && this.stages[resolvedId] && this.stages[resolvedId].unlocked) {
      const targetStage = this.stages[resolvedId];
      if (!Array.isArray(targetStage.nestedQuestions)) targetStage.nestedQuestions = [];
      targetStage.nestedQuestions.push(qaItem);
      targetStage.collapsed = false;
      this.activeStageId = resolvedId;
      this.lastActionHtaPlan = `Plan 2.1.3 · Consulta anidada en Sección Etapa ${resolvedId} (sin alterar código)`;
      this.syncActiveBranchState();
      this.notify('stage_qa_added', { stageId: resolvedId, qaId: qaItem.id });
    } else {
      this.generalQuestions.push(qaItem);
      this.lastActionHtaPlan = 'Plan 1.1 · Consulta conceptual inicial sobre la arquitectura';
      this.syncActiveBranchState();
      this.notify('general_qa_added', { qaId: qaItem.id });
    }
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
      this.dismissEphemeralNotice();
      this.notify('composer_updated', { preferredStageId: stageId });
      return { ok: true, focusComposer: true };
    }

    const reason = this.getBlockedDependencyMessage(stageId);
    const nextId = available[0] || this.getPendingVerificationStageIds()[0] || null;
    const nextSt = nextId ? this.stages[nextId] : null;
    this.lastActionHtaPlan = 'Plan 1.3 · Coherencia de flujo (orientación efímera)';
    this.showEphemeralNotice({
      message: reason,
      stageId,
      actionLabel: nextSt ? (this.isStageUnlocked(nextId) ? `Ir a Etapa ${nextId}` : `Seguir con Etapa ${nextId}`) : null,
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

    // Auto-contraer fases ya verificadas (y sin cambios pendientes) para dar protagonismo visual a la fase activa
    CodeTemplates.STAGE_ORDER.forEach(id => {
      const prev = this.stages[id];
      if (prev && id !== targetId && prev.unlocked && prev.verified && !prev.staleUpstream && !prev.unverifiedChanges) {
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

    if (st.executionResult || st.verified) {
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
    st.autoSyncNotice = null;
    if (st.verified) {
      st.unverifiedChanges = true;
    }
    const expandedAdvanced = this.hasAdvancedKey(stageId, changedKeys);
    if (expandedAdvanced) {
      st.showAdvancedAssumptions = true;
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
        } else if (st.executionResult.status === 'degraded') {
          degradedStages.push(id);
        }
      }
    });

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
    const evalRes = st.executionResult || PipelineSimulator.evaluateStage(stageId, st.params, st.loadRate, st.customAssumptions, this.getUpstreamContext());
    if (!evalRes || !evalRes.optimalFix || !evalRes.optimalFix.patch) return false;

    this.applyStageAssumptionPatch(stageId, evalRes.optimalFix.patch, `Mejora óptima aplicada en Etapa ${stageId}. Código y mapa actualizados.`);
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
  // MULTIRAMAS / HIPÓTESIS (MÁX. 5 RAMAS + ADOPTAR PRINCIPAL + ELIMINAR/DESHACER)
  // ============================================================================
  syncActiveBranchState() {
    const active = this.getActiveBranch();
    if (!active) return;
    active.stages = this.stages;
    active.unlockOrder = this.unlockOrder;
    active.chatTurns = this.chatTurns;
    active.generalQuestions = this.generalQuestions;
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

    this.dismissEphemeralNotice();
    this.activeBranchId = target.id;
    this.stages = target.stages;
    this.unlockOrder = target.unlockOrder;
    this.chatTurns = target.chatTurns || [];
    this.generalQuestions = target.generalQuestions || [];
    this.activeStageId = target.activeStageId;
    this.refiningStageId = null;
    this.askingStageId = null;
    this.globalLoadRate = target.globalLoadRate || 5000;
    this.lastActionHtaPlan = `Plan 3.2 · Visualizando ${target.shortName}`;

    this.notify('branch_changed', target);
    return true;
  },

  forkBranch({ stageId, title, summary, paramPatch = null, customAssumption = '' }) {
    this.syncActiveBranchState();
    if (this.branches.length >= this.MAX_ACTIVE_BRANCHES) {
      this.showEphemeralNotice({
        message: `Alcanzaste el límite de ${this.MAX_ACTIVE_BRANCHES} ramas activas; elimina una alternativa para explorar otra.`,
        type: 'warning',
        durationMs: 4000
      });
      return null;
    }

    this.dismissEphemeralNotice();
    const parent = this.getActiveBranch();
    const clonedStages = JSON.parse(JSON.stringify(this.stages));
    const clonedOrder = [...this.unlockOrder];
    const clonedTurns = JSON.parse(JSON.stringify(this.chatTurns));
    const clonedGeneral = JSON.parse(JSON.stringify(this.generalQuestions || []));
    const targetId = stageId && clonedStages[stageId] && clonedStages[stageId].unlocked
      ? stageId
      : (this.activeStageId || clonedOrder[clonedOrder.length - 1] || '01');

    if (!clonedStages[targetId].unlocked) {
      clonedStages[targetId].unlocked = true;
      if (!clonedOrder.includes(targetId)) clonedOrder.push(targetId);
      if (!clonedTurns.some(t => t.type === 'stage' && t.stageId === targetId)) {
        clonedTurns.push({ id: `turn-stage-${targetId}`, type: 'stage', stageId: targetId, userText: clonedStages[targetId].intentPrompt });
      }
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
    if (targetStage.verified && changedKeys.length > 0) {
      targetStage.unverifiedChanges = true;
    }
    if (this.hasAdvancedKey(targetId, changedKeys)) {
      targetStage.showAdvancedAssumptions = true;
    }

    const newBranch = {
      id: branchId,
      letter,
      title: cleanTitle,
      name: `Hipótesis ${letter} — ${cleanTitle}`,
      shortName: `Hipótesis ${letter} · Etapa ${targetId}`,
      parentBranchId: parent ? parent.id : 'branch-a',
      forkedFromStageId: targetId,
      forkSummary: cleanSummary,
      status: 'active',
      stages: clonedStages,
      unlockOrder: clonedOrder,
      chatTurns: clonedTurns,
      generalQuestions: clonedGeneral,
      activeStageId: targetId,
      globalLoadRate: this.globalLoadRate
    };

    this.branches.push(newBranch);
    this.activeBranchId = branchId;
    this.stages = newBranch.stages;
    this.unlockOrder = newBranch.unlockOrder;
    this.chatTurns = newBranch.chatTurns;
    this.generalQuestions = newBranch.generalQuestions;
    this.activeStageId = targetId;
    this.refiningStageId = null;
    this.askingStageId = null;

    const upstream = this.getUpstreamContext();
    const gen = CodeTemplates.generateStageCode(targetId, targetStage.params, targetStage.customAssumptions, upstream, changedKeys.length ? changedKeys : ['meta']);
    this.flashSeq += 1;
    targetStage.lastAffectedLines = gen.affectedLines;
    targetStage.lastFlashToken = this.flashSeq;
    targetStage.executionResult = PipelineSimulator.evaluateStage(targetId, targetStage.params, targetStage.loadRate, targetStage.customAssumptions, upstream);

    this.lastActionHtaPlan = `Plan 3.1 · Bifurcada ${newBranch.shortName} (Rama A · Base intacta)`;
    this.notify('branch_created', { ...newBranch, autoOpenArtifact: true });
    if (window.showToast) window.showToast(`Creada ${newBranch.shortName}. Rama A · Base permanece intacta.`, 'success');
    return newBranch;
  },

  adoptBranchAsPrimary(branchId = null) {
    this.syncActiveBranchState();
    const idToAdopt = branchId || this.activeBranchId;
    if (!idToAdopt || idToAdopt === 'branch-a') return false;

    const base = this.branches.find(b => b.id === 'branch-a');
    const targetIdx = this.branches.findIndex(b => b.id === idToAdopt);
    if (!base || targetIdx < 0) return false;

    const winning = this.branches[targetIdx];
    base.stages = JSON.parse(JSON.stringify(winning.stages));
    base.unlockOrder = [...winning.unlockOrder];
    base.chatTurns = JSON.parse(JSON.stringify(winning.chatTurns || []));
    base.generalQuestions = JSON.parse(JSON.stringify(winning.generalQuestions || []));
    base.activeStageId = winning.activeStageId;
    base.globalLoadRate = winning.globalLoadRate || 5000;
    base.forkSummary = `Adoptada desde ${winning.name}`;

    this.branches.splice(targetIdx, 1);
    this.lastRemovedBranchSnapshot = null;

    this.activeBranchId = base.id;
    this.stages = base.stages;
    this.unlockOrder = base.unlockOrder;
    this.chatTurns = base.chatTurns;
    this.generalQuestions = base.generalQuestions;
    this.activeStageId = base.activeStageId;
    this.refiningStageId = null;
    this.askingStageId = null;
    this.globalLoadRate = base.globalLoadRate;
    this.dismissEphemeralNotice();

    this.lastActionHtaPlan = `Plan 3.2 → 3.3 · ${winning.shortName} adoptada como Rama A · Base`;
    this.notify('branch_adopted', { adopted: winning, active: base });
    if (window.showToast) window.showToast(`${winning.shortName} adoptada como Rama A · Base.`, 'success');
    return true;
  },

  deleteBranch(branchId) {
    const idToRemove = branchId || this.activeBranchId;
    if (idToRemove === 'branch-a' || this.branches.length <= 1) {
      this.showEphemeralNotice({
        message: 'La Rama A · Base se conserva como referencia; selecciona una hipótesis alternativa para eliminarla.',
        type: 'info',
        durationMs: 4000
      });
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
    this.chatTurns = fallback.chatTurns || [];
    this.generalQuestions = fallback.generalQuestions || [];
    this.activeStageId = fallback.activeStageId;
    this.refiningStageId = null;
    this.askingStageId = null;
    this.globalLoadRate = fallback.globalLoadRate || 5000;
    this.lastActionHtaPlan = 'Plan 3.3 · Hipótesis eliminada (Deshacer 5 s disponible)';

    this.notify('branch_deleted', { removed, active: fallback, undoDurationMs: 5000 });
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
    this.chatTurns = branch.chatTurns || [];
    this.generalQuestions = branch.generalQuestions || [];
    this.activeStageId = branch.activeStageId;
    this.refiningStageId = null;
    this.askingStageId = null;
    this.globalLoadRate = branch.globalLoadRate || 5000;
    this.lastActionHtaPlan = `Plan 3.4 · Recuperada ${branch.shortName} mediante Deshacer`;

    this.notify('branch_restored', branch);
    if (window.showToast) window.showToast(`Rama "${branch.shortName}" restaurada intacta.`, 'success');
    return true;
  },

  getBranchImpactSummary(otherBranchId = null) {
    this.syncActiveBranchState();
    const base = this.branches.find(b => b.id === 'branch-a') || this.branches[0];
    const targetId = otherBranchId || this.activeBranchId;
    const other = this.branches.find(b => b.id === targetId);
    if (!base || !other || base.id === other.id) return null;

    const evalForBranch = (branch, loadRate) => {
      const up = {
        ingestFormat: branch.stages['01'].params.format,
        ingestCompression: branch.stages['01'].params.compression,
        topicName: branch.stages['02'].params.topicName,
        partitions: branch.stages['02'].params.partitions,
        fileFormat: branch.stages['03'].params.fileFormat,
        hdfsCompression: branch.stages['03'].params.compression,
        hdfsReplication: branch.stages['03'].params.hdfsReplication
      };
      let maxLat = 0;
      let maxHdfs = 0;
      let bottlenecks = 0;
      const unlockedIds = CodeTemplates.STAGE_ORDER.filter(id => branch.stages[id] && branch.stages[id].unlocked);
      unlockedIds.forEach(id => {
        const st = branch.stages[id];
        const ev = PipelineSimulator.evaluateStage(id, st.params, loadRate, st.customAssumptions, up);
        if (ev.latencyMs > maxLat) maxLat = ev.latencyMs;
        if (ev.hdfsGbPerHour > maxHdfs) maxHdfs = ev.hdfsGbPerHour;
        if (ev.status === 'bottleneck') bottlenecks += 1;
      });
      return { maxLat, maxHdfs, bottlenecks };
    };

    let evalLoad = this.globalLoadRate || 5000;
    let mBase = evalForBranch(base, evalLoad);
    let mOther = evalForBranch(other, evalLoad);

    // Si en carga normal las métricas coinciden, evaluar también bajo estrés 15k para exponer impacto real
    if (mBase.maxLat === mOther.maxLat && mBase.maxHdfs === mOther.maxHdfs && evalLoad < 15000) {
      evalLoad = 15000;
      mBase = evalForBranch(base, evalLoad);
      mOther = evalForBranch(other, evalLoad);
    }

    return {
      baseName: base.shortName,
      otherName: other.shortName,
      forkedFromStageId: other.forkedFromStageId,
      evalLoad,
      baseLatencyMs: mBase.maxLat,
      otherLatencyMs: mOther.maxLat,
      baseHdfsGb: mBase.maxHdfs,
      otherHdfsGb: mOther.maxHdfs,
      baseBottlenecks: mBase.bottlenecks,
      otherBottlenecks: mOther.bottlenecks,
      latencyChanged: mBase.maxLat !== mOther.maxLat,
      hdfsChanged: mBase.maxHdfs !== mOther.maxHdfs,
      latencyImproved: mOther.maxLat < mBase.maxLat,
      hdfsImproved: mOther.maxHdfs < mBase.maxHdfs
    };
  },

  getBranchComparison(baseBranchId = 'branch-a', otherBranchId = null) {
    this.syncActiveBranchState();
    const base = this.branches.find(b => b.id === baseBranchId) || this.branches[0];
    const targetId = otherBranchId || (this.activeBranchId !== base.id ? this.activeBranchId : (this.branches[1] && this.branches[1].id));
    const other = this.branches.find(b => b.id === targetId);
    if (!base || !other || base.id === other.id) return null;

    const evalLoad = 15000;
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
  // EXPORTACIÓN CONSOLIDADA DE CÓDIGO + GUÍA DEL EQUIPO (≤ 5)
  // ============================================================================
  getStageCodeText(stageId) {
    const st = this.stages[stageId];
    if (!st) return '';
    if (st.manualCode !== null) return st.manualCode;
    return CodeTemplates.generateStageCode(stageId, st.params, st.customAssumptions, this.getUpstreamContext()).rawCode;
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
      return [
        `# ----------------------------------------------------------------------------`,
        `# ARCHIVO: ${st.filename} | ${st.shortTitle} (${statusTxt})`,
        `# ----------------------------------------------------------------------------`,
        this.getStageCodeText(id),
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
${this.getStageCodeText(id)}
\`\`\``;
    }).join('\n\n');

    const title = isDes
      ? '# Guía Técnica y Código Consolidado — DATAFORGE (Evaluación Big Data)'
      : '# Código Consolidado y Guía de Implementación — Pipeline de Datos';

    return `${title}

## 1. Resumen del proyecto
- **Descripción:** ${sc.problem_statement || ''}
- **Rama exportada:** ${activeBranch ? activeBranch.name : 'Rama A (Base)'}
- **Progreso:** ${verifiedCount}/${this.getTotalStages()} etapas verificadas
- **Topología Lambda:** \`01 Productores\` → \`02 Kafka\` → [\`04 Tiempo Real\` (trazo continuo) ∥ \`03 HDFS\` → \`05 Spark Batch\` (trazo segmentado)]

## 2. Verificación de objetivos (${reqs.filter(r => r.done).length}/4 completados)
${reqLines}

## 3. Código real y asunciones por etapa
${stageSections}

## 4. Reparto sugerido para equipo (máximo 5 integrantes)
1. **Integrante 1 (Etapa 01):** Productores concurrentes (\`01_producer.py\`) con clave de partición y compresión.
2. **Integrante 2 (Etapa 02):** Despliegue de Apache Kafka (\`02_kafka_setup.sh\`) con particiones y 2 grupos independientes.
3. **Integrante 3 (Etapa 03):** Almacenamiento distribuido en HDFS (\`03_hdfs_ingest.py\`, replicación \`x${this.stages['03']?.params?.hdfsReplication || 3}\`) en Parquet por fecha.
4. **Integrante 4 (Etapa 04):** Procesamiento en vivo Spark Structured Streaming (\`04_spark_streaming.py\`) con ventanas y watermark.
5. **Integrante 5 (Etapa 05):** Reportes históricos Spark Batch (\`05_spark_batch.py\`) leyendo bloques de HDFS e informe final.
`;
  }
};

window.AppState = AppState;
