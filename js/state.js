/**
 * DATAFORGE — State Management Store (Arquitectura Lambda de 5 Nodos)
 * Compartido por index.html (Usuario) y designer.html (Diseñador / Evaluador)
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
  selectedNodeId: null,
  activeInspectorTab: 'info', // 'info' | 'config' | 'chat'
  theme: 'dark', // 'dark' | 'light'

  // Estado del diseño paso a paso detenido + Plan HTA 1.2 (arranque limpio Paso 0 antes de 01)
  stepwiseMode: true,
  isFreeMode: false,
  unlockedStage: 0, // 0..5 (conteo de componentes base desbloqueados)
  unlockedNodes: {},
  _savedGuidedStage: 0,
  _savedUnlockedNodes: {},
  _savedAwaitingNextPrompt: true,
  _autoSyncedFreeModeMsgIds: [],
  awaitingNextPrompt: true,
  validatedNodes: {}, // { '01': true, ... }
  preferredParallelNodeId: '03', // Opción activa por defecto cuando Plan HTA 1.2 ofrece 03 ∥ 04

  // Estado del grafo activo
  currentNodes: [],
  currentEdges: [],

  // Sistema Multiramas & Mitigación de Sobrecarga Cognitiva (Kazemitabaar et al. / Sweller)
  MAX_ACTIVE_BRANCHES: 5,
  branches: [],
  activeBranchId: 'branch-a',
  _branchSequence: 1,
  lastPrunedSnapshot: null,

  // Chat izquierdo de requerimientos y corrección pedagógica
  leftChatMessages: [],
  lastCorrectedMessageId: null,
  redefiningNodeId: null,
  nodeChatHistories: {},

  // Disparadores one-shot para micro-animación de martillo forjando (se limpian al consumirse)
  _pendingNodeForge: null,
  _pendingPromptForge: null,

  // Paleta de los 5 componentes (WCAG >= 5.02:1, BT.709 dY >= 18.0, Machado 2009 Deut >= 67.6 / Prot >= 85.4)
  NODE_COLOR_MAP: {
    '01': {
      id: '01',
      name: '01 | Productores',
      shortColor: 'Celeste',
      symbol: '●',
      dark: {
        hex: '#38bdf8',
        panelBg: '#082f49',
        headerBg: '#0c4a6e',
        surfaceBg: '#062033',
        surfaceAlt: '#0a3a58',
        border: '#38bdf8',
        divider: 'rgba(125, 211, 252, 0.28)',
        textPrimary: '#f8fafc',
        textSecondary: '#e2e8f0',
        accentText: '#bae6fd',
        badgeBg: '#041929',
        badgeText: '#bae6fd',
        dotText: '#020617'
      },
      light: {
        hex: '#38bdf8',
        panelBg: '#e0f2fe',
        headerBg: '#bae6fd',
        surfaceBg: '#ffffff',
        surfaceAlt: '#f0f9ff',
        border: '#0284c7',
        divider: 'rgba(2, 132, 199, 0.22)',
        textPrimary: '#0f172a',
        textSecondary: '#1e293b',
        accentText: '#075985',
        badgeBg: '#ffffff',
        badgeText: '#075985',
        dotText: '#0f172a'
      }
    },
    '02': {
      id: '02',
      name: '02 | Apache Kafka',
      shortColor: 'Naranja',
      symbol: '■',
      dark: {
        hex: '#f97316',
        panelBg: '#431407',
        headerBg: '#5c1d0c',
        surfaceBg: '#2e0d05',
        surfaceAlt: '#4f1809',
        border: '#fb923c',
        divider: 'rgba(253, 186, 116, 0.28)',
        textPrimary: '#f8fafc',
        textSecondary: '#fed7aa',
        accentText: '#fed7aa',
        badgeBg: '#260a03',
        badgeText: '#ffedd5',
        dotText: '#020617'
      },
      light: {
        hex: '#ea580c',
        panelBg: '#ffedd5',
        headerBg: '#fed7aa',
        surfaceBg: '#ffffff',
        surfaceAlt: '#fff7ed',
        border: '#c2410c',
        divider: 'rgba(194, 65, 12, 0.22)',
        textPrimary: '#0f172a',
        textSecondary: '#1e293b',
        accentText: '#9a3412',
        badgeBg: '#ffffff',
        badgeText: '#9a3412',
        dotText: '#0f172a'
      }
    },
    '03': {
      id: '03',
      name: '03 | HDFS',
      shortColor: 'Turquesa',
      symbol: '◆',
      dark: {
        hex: '#0f766e',
        panelBg: '#042f2e',
        headerBg: '#115e59',
        surfaceBg: '#02201f',
        surfaceAlt: '#0a3d3b',
        border: '#2dd4bf',
        divider: 'rgba(153, 246, 228, 0.28)',
        textPrimary: '#f8fafc',
        textSecondary: '#ccfbf1',
        accentText: '#99f6e4',
        badgeBg: '#021817',
        badgeText: '#ccfbf1',
        dotText: '#ffffff'
      },
      light: {
        hex: '#0f766e',
        panelBg: '#ccfbf1',
        headerBg: '#99f6e4',
        surfaceBg: '#ffffff',
        surfaceAlt: '#f0fdfa',
        border: '#0f766e',
        divider: 'rgba(15, 118, 110, 0.22)',
        textPrimary: '#0f172a',
        textSecondary: '#1e293b',
        accentText: '#115e59',
        badgeBg: '#ffffff',
        badgeText: '#115e59',
        dotText: '#ffffff'
      }
    },
    '04': {
      id: '04',
      name: '04 | Tiempo Real',
      shortColor: 'Azul',
      symbol: '▲',
      dark: {
        hex: '#1d4ed8',
        panelBg: '#172554',
        headerBg: '#1e3a8a',
        surfaceBg: '#0f1a3d',
        surfaceAlt: '#1b2e68',
        border: '#60a5fa',
        divider: 'rgba(191, 219, 254, 0.28)',
        textPrimary: '#f8fafc',
        textSecondary: '#dbeafe',
        accentText: '#bfdbfe',
        badgeBg: '#0b132e',
        badgeText: '#dbeafe',
        dotText: '#ffffff'
      },
      light: {
        hex: '#1e3a8a',
        panelBg: '#dbeafe',
        headerBg: '#bfdbfe',
        surfaceBg: '#ffffff',
        surfaceAlt: '#eff6ff',
        border: '#1d4ed8',
        divider: 'rgba(29, 78, 216, 0.22)',
        textPrimary: '#0f172a',
        textSecondary: '#1e293b',
        accentText: '#1e3a8a',
        badgeBg: '#ffffff',
        badgeText: '#1e3a8a',
        dotText: '#ffffff'
      }
    },
    '05': {
      id: '05',
      name: '05 | Spark Batch',
      shortColor: 'Amarillo',
      symbol: '★',
      dark: {
        hex: '#facc15',
        panelBg: '#422006',
        headerBg: '#572c08',
        surfaceBg: '#2b1404',
        surfaceAlt: '#4d2607',
        border: '#facc15',
        divider: 'rgba(254, 240, 138, 0.28)',
        textPrimary: '#f8fafc',
        textSecondary: '#fef9c3',
        accentText: '#fef08a',
        badgeBg: '#241002',
        badgeText: '#fef08a',
        dotText: '#020617'
      },
      light: {
        hex: '#facc15',
        panelBg: '#fef9c3',
        headerBg: '#fef08a',
        surfaceBg: '#ffffff',
        surfaceAlt: '#fefce8',
        border: '#a16207',
        divider: 'rgba(161, 98, 7, 0.25)',
        textPrimary: '#0f172a',
        textSecondary: '#1e293b',
        accentText: '#713f12',
        badgeBg: '#ffffff',
        badgeText: '#713f12',
        dotText: '#0f172a'
      }
    },
    'fork': {
      id: 'fork',
      name: 'Bifurcación',
      shortColor: 'Esmeralda',
      symbol: '⑂',
      dark: {
        hex: '#10b981',
        panelBg: '#022c22',
        headerBg: '#064e3b',
        surfaceBg: '#021f18',
        surfaceAlt: '#065f46',
        border: '#34d399',
        divider: 'rgba(110, 231, 183, 0.28)',
        textPrimary: '#f8fafc',
        textSecondary: '#d1fae5',
        accentText: '#6ee7b7',
        badgeBg: '#021a14',
        badgeText: '#a7f3d0',
        dotText: '#020617'
      },
      light: {
        hex: '#059669',
        panelBg: '#d1fae5',
        headerBg: '#a7f3d0',
        surfaceBg: '#ffffff',
        surfaceAlt: '#ecfdf5',
        border: '#059669',
        divider: 'rgba(5, 150, 105, 0.25)',
        textPrimary: '#0f172a',
        textSecondary: '#1e293b',
        accentText: '#065f46',
        badgeBg: '#ffffff',
        badgeText: '#065f46',
        dotText: '#ffffff'
      }
    }
  },

  // Estado del simulador RT + HDFS
  simulator: {
    loadRate: 2500,
    currentLatency: 62,
    hdfsVolumeMbPerMin: 180,
    status: 'healthy',
    benchmark: null
  },

  // Cámara del lienzo (Zoom 100% por defecto)
  camera: {
    scale: 1.0,
    panX: 30,
    panY: 36
  },

  listeners: [],

  subscribe(callback) {
    this.listeners.push(callback);
  },

  notify(event, payload) {
    this.listeners.forEach(cb => cb(event, payload));
  },

  queueNodeForge(nodeId, variant = 'node') {
    if (!nodeId) return;
    const nc = this.getNodeColor(nodeId);
    this._pendingNodeForge = {
      nodeId,
      variant,
      color: nc.hex,
      borderColor: nc.border
    };
  },

  queuePromptForge(msgId, nodeId = null, variant = 'prompt') {
    if (!msgId) return;
    const nc = this.getNodeColor(nodeId || '01');
    this._pendingPromptForge = {
      msgId,
      nodeId,
      variant,
      color: nc.hex,
      borderColor: nc.border
    };
  },

  hasAnyUnlockedNode() {
    if (this.isFreeMode || !this.stepwiseMode) return this.currentNodes.length > 0;
    return this.currentNodes.some(n => this.isNodeUnlocked(n));
  },

  setPreferredParallelNode(nodeId) {
    if (nodeId !== '03' && nodeId !== '04') return;
    this.preferredParallelNodeId = nodeId;
    this.notify('parallel_choice_changed', nodeId);
    this.notify('left_chat_updated', this.leftChatMessages);
  },

  // Limpia códigos académicos/HTA en la vista de Usuario sin alterar el JSON compartido con designer.html
  cleanTextForUser(text) {
    const raw = String(text || '');
    if (window.isDesignerMode && window.isDesignerMode()) return raw;
    return raw
      .replace(/^Excepción\s+HTA\s+Tarea\s+\d+\s*:\s*/i, '')
      .replace(/^HTA\s+[\d.\sy]+:\s*/i, '')
      .replace(/^HTA\s+[\d.]+\s*[·•-]\s*/i, '')
      .replace(/^\d+(?:\.\d+){2,}\s+/, '')
      .replace(/\s*\(HTA[^)]*\)/gi, '')
      .replace(/\s*\(Sweller\)/gi, '')
      .replace(/\s*\(Tarea\s*\d+\)/gi, '')
      .trim();
  },

  getTotalStages() {
    if (this.activeScenario && Array.isArray(this.activeScenario.nodes) && this.activeScenario.nodes.length > 0) {
      return Math.max(...this.activeScenario.nodes.map(n => n.stepNumber || 1));
    }
    return 5;
  },

  getValidatedCount() {
    const coreIds = new Set(['01', '02', '03', '04', '05']);
    return this.currentNodes.filter(n => coreIds.has(n.id) && this.isNodeValidated(n.id)).length;
  },

  getNodeColor(nodeOrId) {
    const id = typeof nodeOrId === 'string' ? nodeOrId : (nodeOrId && nodeOrId.id ? nodeOrId.id : '01');
    const isDynamicFork = id.startsWith('node-dyn-') || id.startsWith('merge-');
    const base = isDynamicFork
      ? this.NODE_COLOR_MAP['fork']
      : (this.NODE_COLOR_MAP[id] || this.NODE_COLOR_MAP['fork'] || this.NODE_COLOR_MAP['01']);
    const palette = this.theme === 'light' ? base.light : base.dark;
    return {
      id: base.id,
      name: base.name,
      shortColor: base.shortColor,
      symbol: base.symbol,
      ...palette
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

  loadScenario(scenarioId = 'lab-bigdata-pipeline') {
    if (!this.dataset || !this.dataset.scenarios) return;
    const found = this.dataset.scenarios.find(s => s.id === scenarioId) || this.dataset.scenarios[0];
    if (!found) return;

    this.activeScenario = found;
    this.currentNodes = JSON.parse(JSON.stringify(found.nodes));
    this.currentEdges = JSON.parse(JSON.stringify(found.edges));

    // Arranque limpio en Paso 0 (antes de forjar 01): historial vacío y lienzo despejado
    this.stepwiseMode = true;
    this.isFreeMode = false;
    this.unlockedStage = 0;
    this.unlockedNodes = {};
    this._savedGuidedStage = 0;
    this._savedUnlockedNodes = {};
    this._savedAwaitingNextPrompt = true;
    this._autoSyncedFreeModeMsgIds = [];
    this.awaitingNextPrompt = true;
    this.validatedNodes = {};
    this.selectedNodeId = null;
    this.preferredParallelNodeId = '03';
    this.activeInspectorTab = 'info';
    this.redefiningNodeId = null;
    this.lastCorrectedMessageId = null;
    this.lastPrunedSnapshot = null;
    this._branchSequence = 1;
    this._pendingNodeForge = null;
    this._pendingPromptForge = null;

    this.initChatHistoriesForCurrentNodes();
    this.initLeftChatMessages();

    // Inicializar árbol multiramas (Kazemitabaar et al. / Sweller)
    this.branches = [
      {
        id: 'branch-a',
        name: 'Rama A (Lambda Base)',
        shortName: 'Rama A (Base)',
        parentBranchId: null,
        forkedFromStep: null,
        forkReason: 'Arquitectura Lambda canónica de la consigna «PIPELINE DE DATOS»',
        status: 'active',
        unlockedStage: this.unlockedStage,
        unlockedNodes: { ...this.unlockedNodes },
        validatedNodes: { ...this.validatedNodes },
        nodes: this.currentNodes,
        edges: this.currentEdges,
        leftChatMessages: this.leftChatMessages,
        nodeChatHistories: this.nodeChatHistories,
        selectedNodeId: this.selectedNodeId
      }
    ];
    this.activeBranchId = 'branch-a';

    this.resetSimulation();

    this.notify('scenario_changed', found);
    this.notify('left_chat_updated', this.leftChatMessages);
  },

  // Estado en vivo de los 4 requisitos obligatorios de la consigna «PIPELINE DE DATOS» (HTA 1.1.2)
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
      const done = r.requiredNodes.every(nId => this.isNodeValidated(nId));
      const partial = !done && r.requiredNodes.some(nId => this.isNodeValidated(nId));
      return { ...r, done, partial };
    });
  },

  getNodePromptTemplate(nodeId) {
    const node = this.currentNodes.find(n => n.id === nodeId);
    if (!node) return null;
    return {
      stage: node.stepNumber || 1,
      nodeId: node.id,
      nodeIds: [node.id],
      badgeLabel: `Nodo ${node.id}: ${node.shortTitle || node.label}`,
      userPrompt: node.userPrompt || `Diseñar ${node.label} con sus parámetros clave.`,
      aiProposal: node.aiProposal || `Definí ${node.label} conectado a la arquitectura.`
    };
  },

  getStagePromptTemplate(stageNumber) {
    const stageNodes = this.currentNodes.filter(n => (n.stepNumber || 1) === stageNumber);
    if (stageNodes.length === 0) return null;
    return this.getNodePromptTemplate(stageNodes[0].id);
  },

  // Implementación exacta de HTA Plan 1.2:
  // "hacer 1.2.1 (01) - 1.2.2 (02); luego 1.2.3 (03) y 1.2.4 (04) en cualquier orden; luego 1.2.5 (05)."
  getUnvalidatedUnlockedCoreNodes() {
    const coreIds = ['01', '02', '03', '04', '05'];
    return coreIds.filter(id => this.unlockedNodes[id] && !this.isNodeValidated(id));
  },

  getNextCandidateNodeIds() {
    if (!this.unlockedNodes['01']) return ['01'];
    if (!this.unlockedNodes['02']) return ['02'];
    const pendingParallel = ['03', '04'].filter(id => !this.unlockedNodes[id]);
    if (pendingParallel.length > 0) return pendingParallel; // ¡03 y 04 disponibles en cualquier orden!
    if (!this.unlockedNodes['05']) return ['05'];
    return [];
  },

  initLeftChatMessages() {
    // Arranque limpio en Paso 0: el historial comienza vacío sin ningún prompt enviado
    this.leftChatMessages = [];
    this.lastCorrectedMessageId = null;
  },

  syncLeftChatUpToStage(targetStage, trackAsAutoFree = false) {
    const coreOrder = ['01', '02', '03', '04', '05'].slice(0, targetStage);
    coreOrder.forEach(nId => {
      if (!this.leftChatMessages.some(m => m.nodeIds && m.nodeIds.includes(nId))) {
        const tmpl = this.getNodePromptTemplate(nId);
        if (tmpl) {
          const msgId = `req-${nId}`;
          this.leftChatMessages.push({
            id: msgId,
            stage: tmpl.stage,
            nodeIds: [nId],
            userPrompt: tmpl.userPrompt,
            originalUserPrompt: tmpl.userPrompt,
            aiProposal: tmpl.aiProposal,
            isCorrectedFeedback: false
          });
          if (trackAsAutoFree && !this._autoSyncedFreeModeMsgIds.includes(msgId)) {
            this._autoSyncedFreeModeMsgIds.push(msgId);
          }
        }
      }
    });
  },

  initChatHistoriesForCurrentNodes() {
    this.nodeChatHistories = {};
    const isDes = window.isDesignerMode && window.isDesignerMode();
    this.currentNodes.forEach(node => {
      const tag = isDes ? ` (${node.htaCode || 'HTA'})` : '';
      this.nodeChatHistories[node.id] = [
        {
          sender: 'ai',
          time: 'Inicio',
          text: `Asistente de "${node.shortTitle || node.label}"${tag}. Elige una mejora rápida arriba o escribe un ajuste o pregunta abajo.`
        }
      ];
    });
  },

  // ============================================================================
  // ENVÍO DE REQUERIMIENTOS EN PANEL IZQUIERDO (SOPORTA PLAN 1.2 PARALELO 03 / 04)
  // ============================================================================
  sendNextSuggestedRequirement(preferredNodeId = null) {
    const candidates = this.getNextCandidateNodeIds();
    if (candidates.length === 0) {
      if (window.showToast) {
        window.showToast('Ya están los 5 componentes del pipeline en el lienzo.', 'info');
      }
      return;
    }

    const pendingVal = this.getUnvalidatedUnlockedCoreNodes();
    if (!this.isFreeMode && pendingVal.length > 0) {
      if (window.showToast) {
        window.showToast(`Primero valida el Nodo ${pendingVal[0]} en el panel derecho antes de avanzar.`, 'warning');
      }
      return;
    }

    let targetId = candidates[0];
    if (preferredNodeId && candidates.includes(preferredNodeId)) {
      targetId = preferredNodeId;
    } else if (candidates.length > 1 && candidates.includes(this.preferredParallelNodeId)) {
      targetId = this.preferredParallelNodeId;
    }

    const tmpl = this.getNodePromptTemplate(targetId);
    if (tmpl) {
      this.sendLeftChatRequirement(tmpl.userPrompt, true, targetId);
    }
  },

  sendLeftChatRequirement(rawText, isSuggested = false, forcedTargetNodeId = null) {
    const text = (rawText || '').trim();
    if (!text) return;

    const totalStages = this.getTotalStages();
    const candidates = this.getNextCandidateNodeIds();
    const pendingVal = this.getUnvalidatedUnlockedCoreNodes();

    if (!this.isFreeMode && candidates.length > 0 && pendingVal.length > 0) {
      if (window.showToast) {
        window.showToast(`Valida primero el Nodo ${pendingVal[0]} en el panel derecho antes de generar el siguiente componente.`, 'warning');
      }
      return;
    }

    if (candidates.length > 0) {
      let targetId = (forcedTargetNodeId && candidates.includes(forcedTargetNodeId))
        ? forcedTargetNodeId
        : ((candidates.length > 1 && candidates.includes(this.preferredParallelNodeId))
          ? this.preferredParallelNodeId
          : candidates[0]);

      // Si están disponibles 03 y 04 en cualquier orden y el estudiante escribió texto libre, detectar su intención
      if (!forcedTargetNodeId && candidates.length > 1) {
        const low = text.toLowerCase();
        if (low.includes('tiempo real') || low.includes('alerta') || low.includes('ventana') || low.includes('vivo') || low.includes('04')) {
          targetId = '04';
        } else if (low.includes('hdfs') || low.includes('bloque') || low.includes('parquet') || low.includes('hist') || low.includes('csv') || low.includes('03')) {
          targetId = '03';
        }
      }

      const tmpl = this.getNodePromptTemplate(targetId);
      this.unlockedNodes[targetId] = true;
      this.unlockedStage = ['01', '02', '03', '04', '05'].filter(id => this.unlockedNodes[id]).length;
      this._savedGuidedStage = this.unlockedStage;
      this._savedUnlockedNodes = { ...this.unlockedNodes };
      this.awaitingNextPrompt = false;

      const msgId = `req-${targetId}-${Date.now().toString(36)}`;
      this.leftChatMessages.push({
        id: msgId,
        stage: tmpl ? tmpl.stage : this.unlockedStage,
        nodeIds: [targetId],
        userPrompt: text,
        originalUserPrompt: text,
        aiProposal: tmpl ? tmpl.aiProposal : `Nodo ${targetId} generado en el lienzo.`,
        isCorrectedFeedback: false
      });

      const newNode = this.currentNodes.find(n => n.id === targetId);
      if (newNode) {
        newNode.status = 'current_state';
        this.selectedNodeId = newNode.id;
      }

      // Encolar micro-animación de martillo forjando (una sola ejecución) en el nodo nuevo y su prompt
      this.queueNodeForge(targetId, 'node');
      this.queuePromptForge(msgId, targetId, 'prompt');

      this.syncActiveBranchState();
      this.resetSimulation();

      if (window.showToast) {
        window.showToast(`Componente ${newNode ? newNode.shortTitle : targetId} forjado en el lienzo.`, 'success');
      }

      this.notify('stepwise_updated', {
        unlockedStage: this.unlockedStage,
        selectedNodeId: this.selectedNodeId,
        autoFocusNodeId: this.selectedNodeId
      });
      this.notify('left_chat_updated', this.leftChatMessages);
    } else {
      const targetNode = this.currentNodes.find(n => n.id === this.selectedNodeId) || this.currentNodes[this.currentNodes.length - 1];
      const noteMsgId = `req-note-${Date.now().toString(36)}`;
      this.leftChatMessages.push({
        id: noteMsgId,
        stage: totalStages,
        nodeIds: targetNode ? [targetNode.id] : ['05'],
        userPrompt: text,
        originalUserPrompt: text,
        aiProposal: `Nota registrada para "${targetNode ? targetNode.shortTitle : 'el pipeline'}". Usa la pestaña "3. Redefinir" para aplicarla al componente.`,
        isCorrectedFeedback: false
      });
      this.queuePromptForge(noteMsgId, targetNode ? targetNode.id : '05', 'prompt');
      this.syncActiveBranchState();
      if (!isSuggested && window.showToast) {
        window.showToast('Nota técnica añadida al historial.', 'info');
      }
      this.notify('left_chat_updated', this.leftChatMessages);
    }
  },

  // ============================================================================
  // VALIDACIÓN SEMÁNTICA DE CONEXIONES (HTA 1.3: 01→02, 02→03/04, 03→05)
  // ============================================================================
  validateConnection(sourceId, targetId) {
    if (sourceId === targetId) {
      return { valid: false, reason: 'Un componente no puede conectarse consigo mismo.' };
    }

    const alreadyExists = this.currentEdges.some(e => e.source === sourceId && e.target === targetId);
    if (alreadyExists) {
      return { valid: false, reason: `La conexión ${sourceId} → ${targetId} ya existe en el diagrama.` };
    }

    const validMap = {
      '01->02': 'Eventos JSON',
      '02->03': 'Ruta HDFS',
      '02->04': 'Ruta Tiempo Real',
      '03->05': 'Bloques HDFS'
    };

    const key = `${sourceId}->${targetId}`;
    if (validMap[key]) {
      return {
        valid: true,
        label: validMap[key],
        reason: `Conexión válida (${validMap[key]}) según la arquitectura Lambda.`
      };
    }

    if (targetId === '05' && (sourceId === '01' || sourceId === '02')) {
      return {
        valid: false,
        reason: 'El análisis Batch (05) debe leer desde HDFS (03), no directamente de los productores ni de Kafka.'
      };
    }
    if (sourceId === '01' && (targetId === '03' || targetId === '04')) {
      return {
        valid: false,
        reason: 'Los Productores (01) deben enviar primero a Apache Kafka (02) para desacoplar la ingesta.'
      };
    }
    if (sourceId === '03' && targetId === '04') {
      return {
        valid: false,
        reason: 'HDFS (03) guarda el histórico para Batch (05). El Análisis en Tiempo Real (04) consume directo de Kafka (02).'
      };
    }
    if (sourceId === '04' || sourceId === '05') {
      return {
        valid: false,
        reason: `El nodo ${sourceId} es una etapa final de resultados y no alimenta a componentes previos.`
      };
    }

    return {
      valid: false,
      reason: `Conexión no válida (${sourceId} → ${targetId}). Flujos permitidos: 01→02, 02→04 (RT), 02→03 (HDFS) y 03→05 (Batch).`
    };
  },

  addManualEdge(sourceId, targetId) {
    const check = this.validateConnection(sourceId, targetId);
    if (!check.valid) {
      if (window.showToast) window.showToast(`✕ ${check.reason}`, 'error');
      return false;
    }

    this.currentEdges.push({
      source: sourceId,
      target: targetId,
      type: 'derivation',
      label: check.label || 'Flujo'
    });

    if (window.showToast) {
      window.showToast(`Conexión creada: ${sourceId} → ${targetId} (${check.label}).`, 'success');
    }

    this.notify('node_updated', { node: this.currentNodes.find(n => n.id === sourceId) });
    return true;
  },

  // Limpia borradores huérfanos en inputs del Panel Derecho al cambiar de nodo (previene closure slips)
  selectNode(nodeId) {
    if (this.selectedNodeId !== nodeId) {
      this.redefiningNodeId = null;
      const assumpInput = document.getElementById('input-new-assumption');
      const nodeChatInput = document.getElementById('input-node-chat');
      if (assumpInput) assumpInput.value = '';
      if (nodeChatInput) nodeChatInput.value = '';
    }
    this.selectedNodeId = nodeId;
    const node = this.currentNodes.find(n => n.id === nodeId);
    this.resetSimulation();
    this.notify('node_selected', node);
  },

  setInspectorTab(tabKey) {
    if (tabKey !== 'chat') {
      this.redefiningNodeId = null;
    }
    this.activeInspectorTab = tabKey;
    this.notify('tab_changed', tabKey);
  },

  isNodeUnlocked(node) {
    if (this.isFreeMode || !this.stepwiseMode) return true;
    if (!node) return false;
    if (node.id && (node.id.startsWith('node-dyn-') || node.id.startsWith('merge-'))) return true;
    if (this.unlockedNodes) {
      return !!this.unlockedNodes[node.id];
    }
    const stage = node.stepNumber || 1;
    return stage <= this.unlockedStage;
  },

  isNodeValidated(nodeId) {
    return !!this.validatedNodes[nodeId];
  },

  // Modo Guiado ↔ Modo Libre 100% reversible (incluyendo regreso limpio a Paso 0)
  toggleFreeMode() {
    if (!this.isFreeMode) {
      this._savedGuidedStage = this.unlockedStage;
      this._savedUnlockedNodes = { ...(this.unlockedNodes || {}) };
      this._savedAwaitingNextPrompt = this.awaitingNextPrompt;
      this._autoSyncedFreeModeMsgIds = [];
      this.isFreeMode = true;
      this.unlockedStage = this.getTotalStages();
      this.unlockedNodes = { '01': true, '02': true, '03': true, '04': true, '05': true };
      this.awaitingNextPrompt = false;
      this.syncLeftChatUpToStage(this.getTotalStages(), true);
      if (!this.selectedNodeId || !this.currentNodes.some(n => n.id === this.selectedNodeId)) {
        this.selectedNodeId = this.currentNodes[0]?.id || '01';
      }
    } else {
      this.isFreeMode = false;
      this.unlockedNodes = { ...(this._savedUnlockedNodes || {}) };
      this.unlockedStage = ['01', '02', '03', '04', '05'].filter(id => this.unlockedNodes[id]).length;
      // Limpiar mensajes auto-generados al entrar a Modo Libre si sus nodos vuelven a quedar bloqueados y no fueron corregidos
      if (Array.isArray(this._autoSyncedFreeModeMsgIds) && this._autoSyncedFreeModeMsgIds.length > 0) {
        const autoSet = new Set(this._autoSyncedFreeModeMsgIds);
        this.leftChatMessages = this.leftChatMessages.filter(m => {
          if (!autoSet.has(m.id)) return true;
          if (m.isCorrectedFeedback) return true;
          const nId = m.nodeIds && m.nodeIds[0];
          return !!(nId && this.unlockedNodes[nId]);
        });
        this._autoSyncedFreeModeMsgIds = [];
      }
      const pendingVal = this.getUnvalidatedUnlockedCoreNodes();
      const candidates = this.getNextCandidateNodeIds();
      this.awaitingNextPrompt = candidates.length > 0 && pendingVal.length === 0;
      const selNode = this.currentNodes.find(n => n.id === this.selectedNodeId);
      if (!selNode || !this.isNodeUnlocked(selNode)) {
        const firstUnlocked = ['05', '04', '03', '02', '01'].find(id => this.unlockedNodes[id]) || null;
        this.selectedNodeId = firstUnlocked;
      }
    }
    this.syncActiveBranchState();
    this.resetSimulation();

    this.notify('stepwise_updated', {
      isFreeMode: this.isFreeMode,
      unlockedStage: this.unlockedStage,
      selectedNodeId: this.selectedNodeId,
      resetView: true
    });
    this.notify('left_chat_updated', this.leftChatMessages);
  },

  // ============================================================================
  // VALIDAR PASO (DETENIDO + PLAN 1.2 PARALELO + ESCALONAMIENTO 480ms)
  // ============================================================================
  validateNode(nodeId) {
    const targetId = nodeId || this.selectedNodeId;
    const currentNode = this.currentNodes.find(n => n.id === targetId);
    if (!currentNode) return;

    const totalStages = this.getTotalStages();
    this.validatedNodes[targetId] = true;
    currentNode.status = 'resolved';
    this.redefiningNodeId = null;
    this.syncActiveBranchState();

    const pendingVal = this.getUnvalidatedUnlockedCoreNodes();
    const candidates = this.getNextCandidateNodeIds();
    const shouldAwaitNext = candidates.length > 0 && pendingVal.length === 0;

    this.awaitingNextPrompt = !!shouldAwaitNext;

    if (shouldAwaitNext) {
      const nextHint = candidates.length > 1
        ? `Elige 03 (HDFS) o 04 (Tiempo Real) en el chat izquierdo.`
        : `Continúa con la etapa ${candidates[0]} en el chat izquierdo.`;
      if (window.showToast) {
        window.showToast(`Paso ${targetId} validado. ${nextHint}`, 'success', 'right');
      }
    } else if (this.getValidatedCount() >= totalStages) {
      if (window.showToast) {
        const readyMsg = (window.isDesignerMode && window.isDesignerMode())
          ? `¡Consigna completa (${totalStages}/${totalStages})! Ya puedes abrir Exportar.`
          : `¡Pipeline completo (${totalStages}/${totalStages})! Ya puedes exportar tu diseño.`;
        window.showToast(readyMsg, 'success', 'right');
      }
    } else {
      if (window.showToast) {
        window.showToast(`Paso ${targetId} validado.`, 'success', 'right');
      }
    }

    this.notify('stepwise_updated', {
      unlockedStage: this.unlockedStage,
      validatedNodes: this.validatedNodes,
      selectedNodeId: this.selectedNodeId
    });
    this.notify('left_chat_updated', this.leftChatMessages);

    if (shouldAwaitNext) {
      setTimeout(() => {
        if (window.expandLeftPanel) {
          window.expandLeftPanel();
        }
        this.notify('left_prompt_ready', { nextCandidates: candidates });
      }, 480);
    }
  },

  autoValidateAll() {
    const totalStages = this.getTotalStages();
    this.unlockedStage = totalStages;
    this.unlockedNodes = { '01': true, '02': true, '03': true, '04': true, '05': true };
    this._savedGuidedStage = totalStages;
    this._savedUnlockedNodes = { ...this.unlockedNodes };
    this._autoSyncedFreeModeMsgIds = [];
    this.awaitingNextPrompt = false;
    this.currentNodes.forEach(n => {
      this.validatedNodes[n.id] = true;
      n.status = 'resolved';
    });
    this.redefiningNodeId = null;
    this.syncLeftChatUpToStage(totalStages);
    this.selectedNodeId = this.currentNodes[this.currentNodes.length - 1]?.id || '05';
    this.syncActiveBranchState();
    this.resetSimulation();

    if (window.showToast) {
      window.showToast(`Las ${totalStages} etapas fueron validadas.`, 'success');
    }

    this.notify('stepwise_updated', {
      unlockedStage: totalStages,
      validatedNodes: this.validatedNodes,
      selectedNodeId: this.selectedNodeId,
      resetView: true
    });
    this.notify('left_chat_updated', this.leftChatMessages);
  },

  // ============================================================================
  // CONTROLES DE NODOS Y TAREA 2 (AJUSTE DE CUELLO DE BOTELLA / RESTABLECER)
  // ============================================================================
  reopenNodeValidation(nodeId) {
    const targetId = nodeId || this.selectedNodeId;
    const node = this.currentNodes.find(n => n.id === targetId);
    if (!node || !this.isNodeUnlocked(node)) {
      if (window.showToast) {
        window.showToast('Primero forja y selecciona un componente en el lienzo.', 'info', 'bottom');
      }
      return false;
    }

    if (!this.isNodeValidated(targetId)) {
      if (window.showToast) {
        window.showToast(`El nodo ${node.shortTitle || targetId} ya está en estado "En revisión".`, 'info', 'bottom');
      }
      return false;
    }

    delete this.validatedNodes[targetId];
    node.status = 'current_state';
    this.awaitingNextPrompt = false;
    this.syncActiveBranchState();

    if (window.showToast) {
      window.showToast(`Validación reabierta en ${node.shortTitle || targetId} (configuraciones conservadas).`, 'info', 'bottom');
    }

    this.notify('stepwise_updated', {
      unlockedStage: this.unlockedStage,
      validatedNodes: this.validatedNodes,
      selectedNodeId: this.selectedNodeId
    });
    this.notify('left_chat_updated', this.leftChatMessages);
    return true;
  },

  resetNodeContext(nodeId) {
    const targetId = nodeId || this.selectedNodeId;
    const node = this.currentNodes.find(n => n.id === targetId);
    if (!node || !this.isNodeUnlocked(node)) return false;

    const baseNode = (this.activeScenario && this.activeScenario.nodes || []).find(n => n.id === targetId);
    if (baseNode) {
      node.label = baseNode.label;
      node.summary = baseNode.summary;
      node.subgoal = baseNode.subgoal || baseNode.summary;
      node.assumptions = JSON.parse(JSON.stringify(baseNode.assumptions || []));
      node.codeSpec = baseNode.codeSpec;
    }
    node._isRedefined = false;
    node._optimizedBoost = 1;

    const isDes = window.isDesignerMode && window.isDesignerMode();
    this.nodeChatHistories[targetId] = [
      {
        sender: 'ai',
        time: 'Restablecido',
        text: isDes
          ? `El nodo "${node.shortTitle || node.label}" fue restablecido a su versión original (HTA 2.4.2.2).`
          : `El componente "${node.shortTitle || node.label}" volvió a su configuración inicial.`
      }
    ];

    let restoredMsgId = null;
    this.leftChatMessages.forEach(m => {
      if (m.nodeIds && m.nodeIds.includes(targetId)) {
        if (m.originalUserPrompt) {
          m.userPrompt = m.originalUserPrompt;
        }
        if (m.isCorrectedFeedback) {
          restoredMsgId = m.id;
        }
        m.isCorrectedFeedback = false;
        delete m.correctedPrompt;
        delete m.feedbackTip;
        if (this.lastCorrectedMessageId === m.id) {
          this.lastCorrectedMessageId = null;
        }
      }
    });

    this.redefiningNodeId = null;
    this.queueNodeForge(targetId, 'reset');
    if (restoredMsgId) {
      this.queuePromptForge(restoredMsgId, targetId, 'reset');
    }

    this.syncActiveBranchState();
    if (window.PipelineSimulator) {
      window.PipelineSimulator.updateLoadRate(this.simulator.loadRate);
    }
    if (window.showToast) {
      const msg = (window.isDesignerMode && window.isDesignerMode())
        ? `Versión original restaurada en ${node.shortTitle || targetId} (HTA 2.4.2.2).`
        : `Configuración inicial restaurada en ${node.shortTitle || targetId}.`;
      window.showToast(msg, 'info', 'bottom');
    }

    this.notify('node_updated', { node });
    this.notify('chat_updated', { nodeId: targetId, messages: this.nodeChatHistories[targetId] });
    this.notify('left_chat_updated', this.leftChatMessages);
    return true;
  },

  resetPipelineToStepOne() {
    if (!this.activeScenario) return;
    this.loadScenario(this.activeScenario.id);
    if (window.showToast) {
      const msg = (window.isDesignerMode && window.isDesignerMode())
        ? 'Pipeline reiniciado al inicio (Paso 0 — listo para forjar el Nodo 01).'
        : 'Diseño reiniciado. Puedes comenzar desde la etapa 01.';
      window.showToast(msg, 'info', 'bottom');
    }
  },

  // ============================================================================
  // EDICIÓN DE PARÁMETROS (HTA 2.3.1) Y MEJORA DE CUELLO DE BOTELLA (HTA 2.2.3)
  // ============================================================================
  addNodeAssumption(nodeId, text) {
    const clean = (text || '').trim();
    const targetId = nodeId || this.selectedNodeId;
    const node = this.currentNodes.find(n => n.id === targetId);
    if (!node || !clean) return false;

    if (!Array.isArray(node.assumptions)) node.assumptions = [];
    if (!node.assumptions.includes(clean)) {
      node.assumptions.unshift(clean);
    }
    if (node.codeSpec && !node.codeSpec.includes(clean)) {
      node.codeSpec = `${node.codeSpec}\n# Parámetro ajustado: ${clean}`;
    }
    node._isRedefined = true;
    node._optimizedBoost = 3.2;
    this.queueNodeForge(targetId, 'config');
    this.syncActiveBranchState();

    if (window.PipelineSimulator) {
      window.PipelineSimulator.updateLoadRate(this.simulator.loadRate);
    }
    if (window.showToast) {
      window.showToast(`Parámetro aplicado en ${node.shortTitle || targetId}. Configuración y simulador actualizados.`, 'success', 'right');
    }
    this.notify('node_updated', { node, codeUpdated: true });
    return true;
  },

  applyBottleneckFix(nodeId) {
    const targetId = nodeId || this.selectedNodeId;
    const node = this.currentNodes.find(n => n.id === targetId);
    if (!node || !node.bottleneckGuide) return false;
    return this.addNodeAssumption(targetId, node.bottleneckGuide.recommendedFix);
  },

  removeNodeAssumption(nodeId, idx) {
    const targetId = nodeId || this.selectedNodeId;
    const node = this.currentNodes.find(n => n.id === targetId);
    if (!node || !Array.isArray(node.assumptions)) return false;

    const removed = node.assumptions.splice(idx, 1)[0];
    // Si se quita una optimización de cuello de botella y ya no quedan parámetros nuevos sobre los base, recalibrar boost
    const baseNode = (this.activeScenario && this.activeScenario.nodes || []).find(n => n.id === targetId);
    if (baseNode && removed) {
      const baseSet = new Set(baseNode.assumptions || []);
      const stillHasCustom = node.assumptions.some(a => !baseSet.has(a));
      if (!stillHasCustom && (!node.bottleneckGuide || removed === node.bottleneckGuide.recommendedFix)) {
        node._optimizedBoost = 1;
      }
    }
    this.queueNodeForge(targetId, 'config');
    this.syncActiveBranchState();
    if (window.PipelineSimulator) {
      window.PipelineSimulator.updateLoadRate(this.simulator.loadRate);
    }
    this.notify('node_updated', { node });
    return true;
  },

  // ============================================================================
  // REDEFINIR NODO Y AUTO-ABRIR PANEL IZQUIERDO PARA BACKTRACK VISIBLE (480 ms)
  // ============================================================================
  startRedefineNode(nodeId) {
    const targetId = nodeId || this.selectedNodeId;
    const node = this.currentNodes.find(n => n.id === targetId);
    if (!node || !this.isNodeUnlocked(node)) return;

    if (window.expandRightPanel) {
      window.expandRightPanel();
    }

    this.selectedNodeId = targetId;
    this.redefiningNodeId = targetId;
    this.activeInspectorTab = 'chat';

    if (!this.nodeChatHistories[targetId]) {
      this.nodeChatHistories[targetId] = [];
    }

    this.nodeChatHistories[targetId].push({
      sender: 'ai',
      time: 'Ahora',
      text: `✎ Modo ajuste activo para "${node.shortTitle || node.label}": elige una mejora rápida arriba o escribe tu cambio y pulsa Enter. Al aplicarlo, corregiré también tu prompt en el chat izquierdo.`
    });

    this.syncActiveBranchState();
    this.notify('node_selected', node);
    this.notify('tab_changed', 'chat');
    this.notify('chat_updated', { nodeId: targetId, messages: this.nodeChatHistories[targetId] });
    this.notify('redefine_started', { nodeId: targetId });

    // Respetar escalonamiento anti-Attentional-Blink (~480 ms) antes de expandir el chat izquierdo
    setTimeout(() => {
      if (window.expandLeftPanel) {
        window.expandLeftPanel();
      }
    }, 480);
  },

  redefineNodeFromChat(nodeId, expectationText, customIdealPrompt = null) {
    const targetId = nodeId || this.selectedNodeId;
    const targetNode = this.currentNodes.find(n => n.id === targetId);
    if (!targetNode || !expectationText) return;

    const cleanExp = expectationText.trim();
    targetNode._isRedefined = true;
    targetNode._optimizedBoost = 3.2;
    targetNode.subgoal = `Ajustado: ${cleanExp}`;
    targetNode.summary = `${cleanExp} (Configuración refinada desde el chat del nodo).`;
    if (!Array.isArray(targetNode.assumptions)) targetNode.assumptions = [];
    const tagAssump = `Ajuste aplicado: ${cleanExp}`;
    if (!targetNode.assumptions.includes(tagAssump)) {
      targetNode.assumptions.unshift(tagAssump);
    }
    if (targetNode.codeSpec && !targetNode.codeSpec.includes(cleanExp)) {
      targetNode.codeSpec = `${targetNode.codeSpec}\n# Ajuste: ${cleanExp}`;
    }

    const idealPrompt = customIdealPrompt
      || `Para el componente "${targetNode.shortTitle || targetNode.label}", necesito específicamente: ${cleanExp}.`;

    if (!this.nodeChatHistories[targetId]) {
      this.nodeChatHistories[targetId] = [];
    }
    this.nodeChatHistories[targetId].push({
      sender: 'user',
      time: 'Ahora',
      text: `✎ Ajustar nodo: "${cleanExp}"`
    });
    this.nodeChatHistories[targetId].push({
      sender: 'ai',
      time: 'Ahora',
      text: `✓ Nodo [${targetNode.shortTitle || targetNode.label}] actualizado. Revisa en el Chat Izquierdo la comparación (Antes vs. Descripción ideal).`
    });

    this.redefiningNodeId = null;
    this.queueNodeForge(targetId, 'redefine');
    this.syncActiveBranchState();
    if (window.PipelineSimulator) {
      window.PipelineSimulator.updateLoadRate(this.simulator.loadRate);
    }

    this.notify('node_updated', { node: targetNode, codeUpdated: true });
    this.notify('chat_updated', { nodeId: targetId, messages: this.nodeChatHistories[targetId] });

    // Escalonar 480 ms (anti attentional-blink): primero forja el nodo (t=0ms), luego expande y corrige el prompt izquierdo (t=480ms)
    setTimeout(() => {
      if (window.expandLeftPanel) {
        window.expandLeftPanel();
      }
      let msgEntry = this.leftChatMessages.find(m => m.nodeIds && m.nodeIds.includes(targetId));
      if (!msgEntry) {
        const tmpl = this.getNodePromptTemplate(targetId);
        const origText = (tmpl && tmpl.userPrompt) || targetNode.summary || `Configuración inicial de ${targetNode.shortTitle || targetId}`;
        msgEntry = {
          id: `req-${targetId}-${Date.now().toString(36)}`,
          stage: targetNode.stepNumber || 1,
          nodeIds: [targetId],
          userPrompt: origText,
          originalUserPrompt: origText,
          aiProposal: (tmpl && tmpl.aiProposal) || `Componente ${targetNode.shortTitle || targetId} actualizado.`,
          isCorrectedFeedback: false
        };
        this.leftChatMessages.push(msgEntry);
      }

      if (!msgEntry.originalUserPrompt) {
        msgEntry.originalUserPrompt = msgEntry.userPrompt;
      }
      msgEntry.isCorrectedFeedback = true;
      msgEntry.correctedNodeId = targetId;
      msgEntry.correctedPrompt = idealPrompt;
      msgEntry.userPrompt = idealPrompt;
      msgEntry.feedbackTip = `Incluye "${cleanExp.slice(0, 56)}" desde tu requerimiento inicial para que "${targetNode.shortTitle || targetNode.label}" nazca bien configurado.`;
      this.lastCorrectedMessageId = msgEntry.id;

      this.queuePromptForge(msgEntry.id, targetId, 'redefine');
      this.syncActiveBranchState();
      this.notify('left_chat_updated', this.leftChatMessages);
      if (window.showToast) {
        window.showToast(`Nodo ${targetId} ajustado y prompt izquierdo corregido.`, 'success', 'right');
      }
    }, 480);
  },

  sendNodeChat(nodeId, text, forceExplain = false) {
    if (!text || !text.trim()) return;
    const cleanText = text.trim();
    const lower = cleanText.toLowerCase();
    const targetNode = this.currentNodes.find(n => n.id === nodeId);

    const isQuestionIntent =
      forceExplain ||
      cleanText.includes('?') ||
      lower.startsWith('que ') ||
      lower.startsWith('qué ') ||
      lower.startsWith('como ') ||
      lower.startsWith('cómo ') ||
      lower.startsWith('por que') ||
      lower.startsWith('por qué') ||
      lower.startsWith('cual ') ||
      lower.startsWith('cuál ') ||
      lower.includes('explic') ||
      lower.includes('como funciona') ||
      lower.includes('cómo funciona');

    if (this.redefiningNodeId === nodeId && !isQuestionIntent) {
      this.redefineNodeFromChat(nodeId, cleanText);
      return;
    }

    if (!this.nodeChatHistories[nodeId]) this.nodeChatHistories[nodeId] = [];
    this.nodeChatHistories[nodeId].push({
      sender: 'user',
      time: 'Ahora',
      text: cleanText
    });

    let aiReply = '';
    if (isQuestionIntent && targetNode && targetNode.studentGuide) {
      aiReply = `${targetNode.studentGuide.what} ${targetNode.studentGuide.analogy}`;
    } else if (lower.includes('kafka') || lower.includes('partici') || lower.includes('grupo')) {
      aiReply = 'Usar ≥ 3 particiones y 2 consumer_groups (cg-realtime y cg-hdfs-sink) permite que Tiempo Real y HDFS consuman los mismos eventos en paralelo sin interferirse.';
    } else if (lower.includes('hdfs') || lower.includes('replic') || lower.includes('bloque')) {
      aiReply = 'Con dfs.replication = 3 y bloques de 128 MB en formato Parquet particionado por fecha, el almacenamiento distribuido tolera fallos y acelera las lecturas Batch.';
    } else if (lower.includes('batch') || lower.includes('spark') || lower.includes('ventana') || lower.includes('watermark')) {
      aiReply = 'Spark Structured Streaming procesa ventanas de 5–10 s desde Kafka para alertas en vivo, mientras Spark Batch lee directo los bloques de HDFS para reportes históricos.';
    } else {
      aiReply = `Para aplicar "${cleanText.slice(0, 48)}" como cambio real del nodo y corregir tu prompt izquierdo, pulsa "Aplicar Ajuste y Corregir Prompt Izq.".`;
    }

    this.nodeChatHistories[nodeId].push({
      sender: 'ai',
      time: 'Ahora',
      text: aiReply
    });

    this.notify('chat_updated', { nodeId, messages: this.nodeChatHistories[nodeId] });
  },

  // ============================================================================
  // PROMPT MAESTRO CON PROGRESO REAL ([x]/[ ]) Y SIN BLOQUES ALL CAPS
  // ============================================================================
  getMasterPrompt() {
    const sc = this.activeScenario || {};
    const visibleSteps = this.currentNodes.filter(n => this.isNodeUnlocked(n));

    const criteriaChecks = [
      {
        label: 'Procesamiento y almacenamiento distribuido',
        done: this.isNodeValidated('01') && this.isNodeValidated('02') && this.isNodeValidated('03')
      },
      {
        label: 'Resultados en tiempo real',
        done: this.isNodeValidated('04')
      },
      {
        label: 'Resultados en batch',
        done: this.isNodeValidated('05')
      },
      {
        label: 'Configuraciones e implementación',
        done: this.getValidatedCount() >= this.getTotalStages()
      }
    ];
    const criteriaList = criteriaChecks.map(c => `- [${c.done ? 'x' : ' '}] ${c.label}`).join('\n');

    const isDes = window.isDesignerMode && window.isDesignerMode();
    const stepsMarkdown = visibleSteps.length > 0
      ? visibleSteps.map((node, idx) => {
          const isVal = this.isNodeValidated(node.id);
          const assumptionsList = (node.assumptions || [node.summary]).map(a => `  * ${a}`).join('\n');
          const rubricLine = isDes
            ? `- **Criterio de evaluación:** ${node.rubricBadge || 'Arquitectura distribuida'}\n`
            : '';
          return `### Componente ${String(idx + 1).padStart(2, '0')}: ${node.label} (${isVal ? '✓ Validado' : '⏳ En revisión'})
${rubricLine}- **Objetivo:** ${node.subgoal || node.summary}
- **Configuraciones elegidas:**
${assumptionsList}
- **Referencia técnica:**
\`\`\`
${node.codeSpec || '# Configuración definida'}
\`\`\``;
        }).join('\n\n')
      : (isDes
        ? '_Aún no se han forjado componentes en el lienzo. Comienza desde el Chat de Requerimientos (Paso 01) o usa «Validar las 5 Etapas Ahora»._'
        : '_Aún no has agregado componentes al lienzo. Comienza desde el chat izquierdo con la etapa 01._');

    const titleLine = isDes
      ? '# Prompt Maestro — Diseño de Plataforma de Pipeline Big Data (Lambda)'
      : '# Guía de Implementación — Plataforma de Pipeline de Datos (Lambda)';
    const criteriaHeading = isDes
      ? `## 3. Criterios de rúbrica (${criteriaChecks.filter(c => c.done).length}/4 completados)`
      : `## 3. Requisitos verificados (${criteriaChecks.filter(c => c.done).length}/4 completados)`;

    return `${titleLine}

## 1. Rol e instrucción para la IA
Actúa como un Ingeniero Senior de Datos y docente de Big Data. Genera la implementación completa y documentada (Docker Compose + scripts de productores, configuración de tópicos Kafka, ingesta a HDFS, job Spark Structured Streaming y job Spark Batch) respetando estrictamente la arquitectura de 5 componentes diseñada abajo.

## 2. Contexto del proyecto
- **Proyecto:** ${sc.title || 'Diseño de Plataforma de Pipeline de Datos (Streaming + Batch + HDFS)'}
- **Descripción:** ${sc.problem_statement || ''}
- **Topología Lambda:**
  - Ingesta: \`01 Productores Múltiples\` → \`02 Apache Kafka\`
  - Rama Tiempo Real (línea sólida): \`02 Apache Kafka (cg-realtime)\` → \`04 Spark Structured Streaming\`
  - Rama Batch + HDFS (línea discontinua): \`02 Apache Kafka (cg-hdfs-sink)\` → \`03 HDFS\` → \`05 Apache Spark Batch\`

${criteriaHeading}
${criteriaList}

## 4. Componentes y configuraciones (${this.getValidatedCount()}/${this.getTotalStages()} validados)
${stepsMarkdown}

## 5. Reparto sugerido para equipo (hasta 5 integrantes)
- **Integrante 1 (Nodo 01):** Scripts concurrentes de productores (sensores + logs) con clave de partición y esquema JSON/Avro.
- **Integrante 2 (Nodo 02):** Despliegue de Apache Kafka, creación de tópico (≥ 3 particiones) y validación de los 2 consumer_groups independientes.
- **Integrante 3 (Nodo 03):** Despliegue de HDFS (NameNode + DataNodes, \`dfs.replication=3\`, bloques 128 MB) e ingesta particionada en Parquet.
- **Integrante 4 (Nodo 04):** Job de Spark Structured Streaming con ventanas de 5–10 s, watermark y panel/salida de alertas en tiempo real.
- **Integrante 5 (Nodo 05):** Job de Spark Batch leyendo desde \`hdfs://namenode:9000/data/raw/\`, generación de reportes consolidados e integración del informe final.`;
  },

  // ============================================================================
  // GESTIÓN MULTIRAMAS & PODA QUIRÚRGICA (Kazemitabaar et al. / Sweller)
  // ============================================================================
  syncActiveBranchState() {
    const active = this.getActiveBranch();
    if (!active) return;
    active.nodes = this.currentNodes;
    active.edges = this.currentEdges;
    active.validatedNodes = { ...this.validatedNodes };
    active.unlockedStage = this.unlockedStage;
    active.unlockedNodes = { ...(this.unlockedNodes || {}) };
    active.leftChatMessages = this.leftChatMessages;
    active.nodeChatHistories = this.nodeChatHistories;
    active.selectedNodeId = this.selectedNodeId;
  },

  getActiveBranch() {
    if (!this.branches || this.branches.length === 0) return null;
    return this.branches.find(b => b.id === this.activeBranchId) || this.branches[0];
  },

  getParentBranch() {
    const active = this.getActiveBranch();
    if (!active || !active.parentBranchId) return null;
    return this.branches.find(b => b.id === active.parentBranchId) || null;
  },

  setActiveBranch(branchId) {
    this.syncActiveBranchState();
    const targetBranch = this.branches.find(b => b.id === branchId);
    if (!targetBranch) return false;

    this.activeBranchId = targetBranch.id;
    this.currentNodes = targetBranch.nodes;
    this.currentEdges = targetBranch.edges;
    this.validatedNodes = { ...(targetBranch.validatedNodes || {}) };
    this.unlockedStage = targetBranch.unlockedStage !== undefined ? targetBranch.unlockedStage : 0;
    this.unlockedNodes = targetBranch.unlockedNodes ? { ...targetBranch.unlockedNodes } : {};
    this.leftChatMessages = targetBranch.leftChatMessages || [];
    this.nodeChatHistories = targetBranch.nodeChatHistories || {};
    this.lastPrunedSnapshot = null;

    if (
      targetBranch.selectedNodeId &&
      this.currentNodes.some(n => n.id === targetBranch.selectedNodeId && this.isNodeUnlocked(n))
    ) {
      this.selectedNodeId = targetBranch.selectedNodeId;
    } else {
      const firstUnlocked = this.currentNodes.find(n => this.isNodeUnlocked(n));
      this.selectedNodeId = firstUnlocked ? firstUnlocked.id : null;
    }

    const pendingVal = this.getUnvalidatedUnlockedCoreNodes();
    const candidates = this.getNextCandidateNodeIds();
    this.awaitingNextPrompt = candidates.length > 0 && pendingVal.length === 0;

    this.resetSimulation();
    this.notify('branch_changed', targetBranch);
    this.notify('left_chat_updated', this.leftChatMessages);
    return true;
  },

  modifyStepAndFork({ nodeId, newAssumption, newCodeLine, reasonLabel, forceFork = false }) {
    this.syncActiveBranchState();
    const active = this.getActiveBranch();
    if (!active) return false;

    const targetNode = this.currentNodes.find(n => n.id === (nodeId || this.selectedNodeId));
    if (!targetNode || !this.isNodeUnlocked(targetNode)) return false;

    const activeCount = this.branches.filter(b => b.status === 'active').length;
    const isValidated = this.isNodeValidated(targetNode.id);
    const shouldFork = forceFork || isValidated;

    if (shouldFork && activeCount >= this.MAX_ACTIVE_BRANCHES) {
      if (window.showToast) {
        const msg = (window.isDesignerMode && window.isDesignerMode())
          ? `Límite de ramas activas (${this.MAX_ACTIVE_BRANCHES}) alcanzado. Poda o elimina una rama inactiva (Sweller).`
          : `Máximo de ${this.MAX_ACTIVE_BRANCHES} ramas activas alcanzado. Elimina o poda una rama antes de crear otra.`;
        window.showToast(msg, 'warning');
      }
      return false;
    }

    if (shouldFork) {
      const clonedNodes = JSON.parse(JSON.stringify(this.currentNodes));
      const clonedEdges = JSON.parse(JSON.stringify(this.currentEdges));
      const clonedLeftChat = JSON.parse(JSON.stringify(this.leftChatMessages));
      const clonedNodeChats = JSON.parse(JSON.stringify(this.nodeChatHistories));
      const clonedValidated = { ...this.validatedNodes };

      const clonedTarget = clonedNodes.find(n => n.id === targetNode.id);
      if (clonedTarget) {
        clonedTarget._forkedFromParent = true;
        if (newAssumption) {
          if (!Array.isArray(clonedTarget.assumptions)) clonedTarget.assumptions = [];
          if (!clonedTarget.assumptions.includes(newAssumption)) {
            clonedTarget.assumptions.unshift(newAssumption);
          }
        }
        if (newCodeLine && clonedTarget.codeSpec && !clonedTarget.codeSpec.includes(newCodeLine)) {
          clonedTarget.codeSpec = `${clonedTarget.codeSpec}\n${newCodeLine}`;
        }
      }

      const seq = this._branchSequence || this.branches.length;
      const nextLetter = String.fromCharCode(65 + Math.min(25, seq));
      this._branchSequence = seq + 1;
      const newBranchId = `branch-${Date.now().toString(36)}-${seq}`;
      const shortTitle = targetNode.shortTitle || targetNode.label || 'Nodo';
      const newBranch = {
        id: newBranchId,
        name: `Rama ${nextLetter} (Fork en ${shortTitle})`,
        shortName: `Rama ${nextLetter} (${shortTitle})`,
        parentBranchId: active.id,
        forkedFromStep: targetNode.stepNumber || 1,
        forkReason: reasonLabel || `Exploración en ${shortTitle}`,
        status: 'active',
        unlockedStage: this.unlockedStage,
        unlockedNodes: { ...(this.unlockedNodes || {}) },
        validatedNodes: clonedValidated,
        nodes: clonedNodes,
        edges: clonedEdges,
        leftChatMessages: clonedLeftChat,
        nodeChatHistories: clonedNodeChats,
        selectedNodeId: targetNode.id
      };

      this.branches.push(newBranch);
      this.activeBranchId = newBranchId;
      this.currentNodes = newBranch.nodes;
      this.currentEdges = newBranch.edges;
      this.validatedNodes = newBranch.validatedNodes;
      this.leftChatMessages = newBranch.leftChatMessages;
      this.nodeChatHistories = newBranch.nodeChatHistories;
      this.selectedNodeId = targetNode.id;

      if (window.showToast) {
        window.showToast(`Nueva ${newBranch.shortName} creada. La rama anterior permanece intacta.`, 'success');
      }
      this.notify('branch_created', newBranch);
      this.notify('left_chat_updated', this.leftChatMessages);
      return true;
    } else {
      if (newAssumption) {
        this.addNodeAssumption(targetNode.id, newAssumption);
      }
      return true;
    }
  },

  // Poda quirúrgica hasta la bifurcación anterior:
  // Elimina todos los nodos siguientes y los predecesores lineales hasta encontrar un nodo padre
  // de bifurcación (>= 2 conexiones salientes o el nodo canónico padre cuando se poda una bifurcación dinámica),
  // preservando siempre intacto el nodo raíz '01' y el tronco base.
  pruneBranchAtNode(targetNodeId) {
    const startId = targetNodeId || this.selectedNodeId;
    const startNode = this.currentNodes.find(n => n.id === startId);
    if (!startNode || !this.isNodeUnlocked(startNode)) {
      if (window.showToast) {
        window.showToast('Selecciona un nodo derivado en el lienzo para podar su camino.', 'warning');
      }
      return false;
    }

    if (startNode.id === '01' || (startNode.depth === 0 && this.currentEdges.every(e => e.target !== startNode.id))) {
      if (window.showToast) {
        window.showToast('El nodo raíz (01) no se poda. Selecciona una rama o nodo derivado.', 'warning');
      }
      return false;
    }

    const coreIds = new Set(['01', '02', '03', '04', '05']);
    const startedOnDynamicFork = !coreIds.has(startId);
    const visibleIds = new Set(this.currentNodes.filter(n => this.isNodeUnlocked(n)).map(n => n.id));
    const visibleEdges = this.currentEdges.filter(e => visibleIds.has(e.source) && visibleIds.has(e.target));

    // 1. Forward traversal: todos los siguientes desde startId
    const nodesToDelete = new Set([startId]);
    const forwardQueue = [startId];
    while (forwardQueue.length > 0) {
      const curr = forwardQueue.shift();
      const outgoing = this.currentEdges.filter(e => e.source === curr);
      for (const e of outgoing) {
        if (!nodesToDelete.has(e.target)) {
          const externalInputs = this.currentEdges.filter(inE => inE.target === e.target && !nodesToDelete.has(inE.source));
          if (externalInputs.length === 0) {
            nodesToDelete.add(e.target);
            forwardQueue.push(e.target);
          }
        }
      }
    }

    // 2. Backward traversal: retroceder hasta nodo padre de bifurcación (>= 2 salidas visibles,
    //    nodo canónico padre si empezamos en nodo dinámico, o nodo raíz '01' que nunca se borra)
    let currentBackwardId = startId;
    let stopBifurcationNode = null;
    while (true) {
      const incoming = this.currentEdges.filter(e => e.target === currentBackwardId);
      if (incoming.length === 0) break;

      const parentId = incoming[0].source;
      const parentNode = this.currentNodes.find(n => n.id === parentId);
      if (!parentNode) break;

      // Proteger siempre el nodo raíz '01' y el tronco canónico cuando se poda una rama dinámica
      if (parentNode.id === '01' || (startedOnDynamicFork && coreIds.has(parentNode.id))) {
        stopBifurcationNode = parentNode;
        break;
      }

      const parentVisibleOutgoing = visibleEdges.filter(e => e.source === parentId);
      const parentTotalOutgoing = this.currentEdges.filter(e => e.source === parentId);
      if (parentVisibleOutgoing.length >= 2 || parentTotalOutgoing.length >= 2) {
        stopBifurcationNode = parentNode;
        break;
      } else {
        nodesToDelete.add(parentId);
        currentBackwardId = parentId;
      }
    }

    // 3. Snapshot completo para Deshacer Poda (1 clic, incluyendo validaciones y desbloqueos)
    const backupNodes = this.currentNodes.filter(n => nodesToDelete.has(n.id));
    const backupEdges = this.currentEdges.filter(e => nodesToDelete.has(e.source) || nodesToDelete.has(e.target));
    const backupValidatedIds = Array.from(nodesToDelete).filter(id => !!this.validatedNodes[id]);
    const backupUnlockedIds = Array.from(nodesToDelete).filter(id => !!this.unlockedNodes[id]);
    this.lastPrunedSnapshot = {
      bifurcationNodeId: stopBifurcationNode ? stopBifurcationNode.id : null,
      nodes: JSON.parse(JSON.stringify(backupNodes)),
      edges: JSON.parse(JSON.stringify(backupEdges)),
      validatedIds: backupValidatedIds,
      unlockedIds: backupUnlockedIds
    };

    // 4. Eliminar nodos y aristas de la rama podada
    this.currentNodes = this.currentNodes.filter(n => !nodesToDelete.has(n.id));
    this.currentEdges = this.currentEdges.filter(e => !nodesToDelete.has(e.source) && !nodesToDelete.has(e.target));
    nodesToDelete.forEach(id => {
      delete this.validatedNodes[id];
      delete this.unlockedNodes[id];
    });
    this.unlockedStage = ['01', '02', '03', '04', '05'].filter(id => this.unlockedNodes[id]).length;

    if (stopBifurcationNode && this.currentNodes.some(n => n.id === stopBifurcationNode.id)) {
      this.selectedNodeId = stopBifurcationNode.id;
    } else {
      const firstUnlocked = this.currentNodes.find(n => this.isNodeUnlocked(n));
      this.selectedNodeId = firstUnlocked ? firstUnlocked.id : null;
    }

    this.syncActiveBranchState();
    this.resetSimulation();
    const bifLabel = stopBifurcationNode ? (stopBifurcationNode.shortTitle || stopBifurcationNode.label) : 'tronco base';
    if (window.showToast) {
      window.showToast(`Rama podada (${nodesToDelete.size} nodo/s) hasta la bifurcación "${bifLabel}".`, 'info', 'bottom');
    }
    this.notify('branch_pruned', { deletedCount: nodesToDelete.size, bifurcationNode: stopBifurcationNode });
    return true;
  },

  restoreLastPruned() {
    if (!this.lastPrunedSnapshot || !this.lastPrunedSnapshot.nodes.length) {
      if (window.showToast) window.showToast('No hay poda reciente para deshacer.', 'info', 'bottom');
      return false;
    }

    const { nodes, edges, bifurcationNodeId, validatedIds = [], unlockedIds = [] } = this.lastPrunedSnapshot;
    nodes.forEach(n => {
      if (!this.currentNodes.some(ex => ex.id === n.id)) {
        this.currentNodes.push(n);
      }
    });
    edges.forEach(e => {
      if (!this.currentEdges.some(ex => ex.source === e.source && ex.target === e.target)) {
        this.currentEdges.push(e);
      }
    });
    validatedIds.forEach(id => { this.validatedNodes[id] = true; });
    unlockedIds.forEach(id => { this.unlockedNodes[id] = true; });
    this.unlockedStage = ['01', '02', '03', '04', '05'].filter(id => this.unlockedNodes[id]).length;

    this.selectedNodeId = nodes[0]?.id || bifurcationNodeId || this.currentNodes[0]?.id || null;
    const count = nodes.length;
    this.lastPrunedSnapshot = null;
    this.syncActiveBranchState();
    this.resetSimulation();

    if (window.showToast) {
      window.showToast(`Poda deshecha: ${count} nodo(s) restaurados al lienzo.`, 'success', 'bottom');
    }
    this.notify('branch_pruned', { restored: true });
    return true;
  },

  pruneBranch(branchId) {
    const target = this.branches.find(b => b.id === (branchId || this.activeBranchId));
    if (!target) return false;
    target.status = target.status === 'pruned' ? 'active' : 'pruned';
    this.notify('branch_pruned', target);
    return true;
  },

  deleteBranch(branchId) {
    if (this.branches.length <= 1) {
      if (window.showToast) window.showToast('No puedes eliminar la única rama base del proyecto.', 'warning');
      return false;
    }
    const idx = this.branches.findIndex(b => b.id === branchId);
    if (idx === -1) return false;
    const removedName = this.branches[idx].shortName;
    this.branches.splice(idx, 1);

    if (this.activeBranchId === branchId) {
      const fallback = this.branches.find(b => b.status === 'active') || this.branches[0];
      this.setActiveBranch(fallback.id);
    } else {
      this.notify('branch_deleted', branchId);
    }
    if (window.showToast) {
      window.showToast(`Rama "${removedName}" eliminada permanentemente.`, 'info');
    }
    return true;
  },

  resetSimulation() {
    const node = this.selectedNodeId
      ? this.currentNodes.find(n => n.id === this.selectedNodeId && this.isNodeUnlocked(n))
      : null;
    const bench = (node && node.benchmark) ? node.benchmark : {
      type: 'Streaming + HDFS',
      pipeline: ['Productores', 'Kafka', 'RT / HDFS'],
      throughput_eps: 2500,
      latency_p99_ms: 60,
      sla_target_ms: 180,
      avg_event_bytes: 512,
      sla_status: 'passed'
    };

    const rate = bench.throughput_eps || 2500;
    const avgBytes = bench.avg_event_bytes || 512;
    const compFactor = (node && node._optimizedBoost > 1) ? 0.68 : 1;
    const hdfsMbPerMin = Math.round(((rate * avgBytes * compFactor * 60 * 3) / (1024 * 1024)) * 10) / 10;

    this.simulator.benchmark = bench;
    this.simulator.loadRate = rate;
    this.simulator.currentLatency = bench.latency_p99_ms || 60;
    this.simulator.hdfsVolumeMbPerMin = hdfsMbPerMin;
    this.simulator.status = 'healthy';

    const slider = document.getElementById('input-load-rate');
    if (slider) {
      slider.value = rate;
    }

    this.notify('simulation_updated', this.simulator);
  }
};

window.AppState = AppState;
