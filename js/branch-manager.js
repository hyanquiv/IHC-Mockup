/**
 * DATAFORGE — BranchManager (Multiramas No Destructivas + Poda Quirúrgica)
 * Integra Zero-Chat Branching (Kazemitabaar et al.) y Mitigación de Sobrecarga Cognitiva (Sweller)
 * manteniendo compatibilidad 100% con el sistema de temas, WCAG y Focus Trap de DataForge v2.
 */

const BranchManager = {
  selectedHypothesis: null,

  // Hipótesis contextuales por nodo Lambda (Productores, Kafka, HDFS, Tiempo Real, Batch)
  nodeContextualHypotheses: {
    '01': [
      {
        title: 'Protocolo gRPC + Schema Avro en Productores',
        summary: 'Sustituir JSON plano por serialización binaria Avro con contrato estricto para reducir el ancho de banda en un 55%.',
        details: 'Avro Schema Registry • Compresión Snappy • 0 eventos malformados en ingesta',
        branch: 'avro_grpc_ingest'
      },
      {
        title: 'Ingesta CDC con Debezium desde PostgreSQL',
        summary: 'Capturar cambios transaccionales en tiempo real sin modificar las aplicaciones origen.',
        details: 'Debezium WAL Connector • Latencia < 25 ms • Trazabilidad completa',
        branch: 'debezium_cdc'
      }
    ],
    '02': [
      {
        title: 'Escalar Tópico Kafka a 6 Particiones + KRaft',
        summary: 'Duplicar particiones de eventos-sensores para soportar picos de 15,000 ev/s sin contención.',
        details: '6 particiones • Sin ZooKeeper (KRaft) • Rebalanceo paralelo en cg-realtime',
        branch: 'kafka_6_partitions'
      },
      {
        title: 'Alternativa Redpanda (Motor C++ Sin JVM)',
        summary: 'Evaluar reemplazo de Kafka JVM por Redpanda para eliminar pausas de Garbage Collector en picos.',
        details: 'Redpanda C++20 • Latencia p99 < 10 ms • API 100% compatible con Kafka',
        branch: 'redpanda_alt'
      }
    ],
    '03': [
      {
        title: 'Capa Lakehouse Apache Iceberg sobre HDFS',
        summary: 'Añadir soporte ACID, Time Travel y evolución de esquemas encima de los bloques HDFS.',
        details: 'Iceberg Table Format • Snapshots atómicos • Lectura incremental en Spark Batch',
        branch: 'hdfs_iceberg'
      },
      {
        title: 'Compresión Zstandard (Zstd) en Parquet',
        summary: 'Optimizar el factor de compresión en HDFS manteniendo alta velocidad de descompresión en Batch.',
        details: 'Parquet + Zstd • Ahorro de 35% en discos DataNode con replicación x3',
        branch: 'hdfs_zstd'
      }
    ],
    '04': [
      {
        title: 'Evaluar Apache Flink (Evento por Evento) vs Spark RT',
        summary: 'Procesar evento a evento con estado en RocksDB para lograr alertas en menos de 15 ms reales.',
        details: 'Apache Flink 1.19 • RocksDB State Backend • Watermark 2s • Exactly-Once',
        branch: 'flink_realtime'
      },
      {
        title: 'Ventanas Deslizantes con Detección de Anomalías Z-Score',
        summary: 'Calcular desviación estándar móvil cada 5 segundos sobre sensores críticos.',
        details: 'Sliding Window 30s / Slide 5s • Alertas enviadas a tópico kafka-alerts',
        branch: 'rt_zscore_alerts'
      }
    ],
    '05': [
      {
        title: 'Orquestación Batch Programada con Apache Airflow',
        summary: 'Automatizar el job nocturno de Spark Batch con reintentos, SLA y linaje de datos.',
        details: 'DAG diario 02:00 UTC • SparkSubmitOperator • Validación de calidad post-batch',
        branch: 'batch_airflow'
      },
      {
        title: 'Capa de Serving OLAP en ClickHouse para Reportes',
        summary: 'Exportar agregaciones de Spark Batch hacia ClickHouse para consultas de BI sub-segundo.',
        details: 'Spark -> ClickHouse MergeTree • Dashboards históricos < 120 ms',
        branch: 'batch_clickhouse'
      }
    ]
  },

  openBranchModal() {
    const node = AppState.currentNodes.find(n => n.id === AppState.selectedNodeId && AppState.isNodeUnlocked(n))
      || AppState.currentNodes.find(n => AppState.isNodeUnlocked(n));
    if (!node) {
      if (window.showToast) {
        window.showToast('Primero forja al menos el Nodo 01 desde el Chat de Requerimientos antes de bifurcar.', 'info', 'bottom');
      }
      return;
    }

    const activeCount = AppState.branches.filter(b => b.status === 'active').length;
    const modal = document.getElementById('modal-branch');
    if (!modal) return;

    const countEl = document.getElementById('modal-branch-limit-badge');
    if (countEl) {
      countEl.innerText = `Ramas activas: ${activeCount}/${AppState.MAX_ACTIVE_BRANCHES}`;
      countEl.className = activeCount >= AppState.MAX_ACTIVE_BRANCHES
        ? 'text-xs font-mono font-bold px-2 py-0.5 rounded badge-error'
        : 'text-xs font-mono font-bold px-2 py-0.5 rounded badge-brand';
    }

    const parentLabelEl = document.getElementById('modal-branch-parent-label');
    if (parentLabelEl) {
      parentLabelEl.innerText = `${node.shortTitle || node.label}`;
    }

    // Cargar sugerencias contextuales del nodo
    const container = document.getElementById('branch-suggestions-container');
    if (container) {
      container.innerHTML = '';
      const hyps = this.nodeContextualHypotheses[node.id] || this.nodeContextualHypotheses['02'] || [];
      hyps.forEach((hyp) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'w-full text-left p-2.5 rounded-xl left-surface hover:opacity-95 transition-all space-y-1 cursor-pointer';
        btn.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold theme-text-primary">${hyp.title}</span>
            <span class="text-xs font-mono px-1.5 py-0.5 rounded badge-brand shrink-0">Usar</span>
          </div>
          <p class="text-xs theme-text-secondary leading-snug">${hyp.summary}</p>
        `;
        btn.addEventListener('click', () => {
          document.getElementById('new-branch-title').value = hyp.title;
          document.getElementById('new-branch-summary').value = hyp.summary;
          document.getElementById('new-branch-details').value = hyp.details || '';
          this.selectedHypothesis = hyp;
        });
        container.appendChild(btn);
      });
    }

    document.getElementById('new-branch-title').value = '';
    document.getElementById('new-branch-summary').value = '';
    document.getElementById('new-branch-details').value = '';
    this.selectedHypothesis = null;

    if (window.openAccessibleModal) {
      window.openAccessibleModal('modal-branch', 'new-branch-title');
    } else {
      modal.classList.remove('hidden');
    }
    if (window.lucide) lucide.createIcons();
  },

  closeBranchModal() {
    if (window.closeAccessibleModal) {
      window.closeAccessibleModal('modal-branch');
    } else {
      const modal = document.getElementById('modal-branch');
      if (modal) modal.classList.add('hidden');
    }
    this.selectedHypothesis = null;
  },

  createBranch(title, summary, details, mode = 'both') {
    const cleanTitle = (title || '').trim();
    const cleanSummary = (summary || '').trim();
    if (!cleanTitle || !cleanSummary) {
      if (window.showToast) window.showToast('Completa el título y la justificación de la bifurcación.', 'warning');
      return false;
    }

    const activeCount = AppState.branches.filter(b => b.status === 'active').length;
    if (activeCount >= AppState.MAX_ACTIVE_BRANCHES) {
      if (window.showToast) {
        window.showToast(`Límite de ${AppState.MAX_ACTIVE_BRANCHES} ramas activas alcanzado. Poda o elimina una rama primero.`, 'error');
      }
      return false;
    }

    const parent = AppState.currentNodes.find(n => n.id === AppState.selectedNodeId && AppState.isNodeUnlocked(n))
      || AppState.currentNodes.find(n => AppState.isNodeUnlocked(n));
    if (!parent) return false;

    // 1. Crear una nueva rama en el árbol (preservando la rama anterior intacta)
    const forked = AppState.modifyStepAndFork({
      nodeId: parent.id,
      newAssumption: `Bifurcación: ${cleanTitle}`,
      newCodeLine: `# Rama alternativa: ${cleanTitle}\n# ${details || cleanSummary}`,
      reasonLabel: cleanTitle,
      forceFork: true
    });
    if (!forked) return false;

    // 2. Añadir el nodo divergente en el lienzo de la nueva rama (si mode incluye lienzo)
    let createdNodeId = null;
    if (mode === 'both' || mode === 'canvas') {
      const newId = `node-dyn-${Date.now().toString(36).slice(-4)}${Math.floor(Math.random() * 90 + 10)}`;
      createdNodeId = newId;
      const newNode = {
        id: newId,
        stepNumber: Math.min(5, (parent.stepNumber || 1) + 1),
        depth: (parent.depth !== undefined ? parent.depth : (parent.stepNumber || 1) - 1) + 1,
        branch: (this.selectedHypothesis && this.selectedHypothesis.branch) || 'custom_fork',
        type: 'architecture_solution',
        label: cleanTitle,
        shortTitle: cleanTitle.slice(0, 22),
        canvasSummary: cleanSummary.length > 78 ? `${cleanSummary.slice(0, 76)}.` : cleanSummary,
        htaCode: '2.3.2',
        rubricBadge: 'HTA 2.3.2 · Alternativa técnica explorada en rama',
        summary: cleanSummary,
        subgoal: cleanSummary,
        assumptions: [
          cleanSummary,
          details || 'Bifurcación exploratoria creada desde el nodo padre'
        ],
        codeSpec: `# BIFURCACIÓN: ${cleanTitle}\n# Derivado de: ${parent.label}\n${details || '# Configuración alternativa'}`,
        studentGuide: {
          what: cleanSummary,
          analogy: `Es una ruta paralela de diseño que parte desde "${parent.shortTitle || parent.label}" para comparar opciones sin borrar el flujo original.`,
          input: parent.shortTitle || parent.id,
          process: cleanTitle,
          output: 'Evaluación comparativa de diseño',
          connRule: `Parte desde ${parent.shortTitle || parent.id} y puede podarse hasta esta bifurcación sin afectar el tronco principal.`,
          glossary: []
        },
        status: 'resolved',
        _forkedFromParent: true
      };

      AppState.currentNodes.push(newNode);
      AppState.currentEdges.push({
        source: parent.id,
        target: newId,
        type: 'divergence_alternative',
        label: 'Bifurcación'
      });
      AppState.validatedNodes[newId] = true;
      AppState.selectedNodeId = newId;
      AppState.queueNodeForge(newId, 'node');
      AppState.syncActiveBranchState();
    }

    this.closeBranchModal();
    if (window.GraphEngine && GraphEngine.nodesLayerEl) {
      GraphEngine.render();
      if (createdNodeId) {
        setTimeout(() => GraphEngine.focusNode(createdNodeId), 40);
      }
    }
    if (window.Inspector) Inspector.render();
    if (window.updateBranchSelectorUI) window.updateBranchSelectorUI();
    if (window.showToast) {
      window.showToast(`Bifurcación "${cleanTitle}" creada sin destruir la rama base.`, 'success');
    }
    return true;
  },

  togglePruneActiveBranch() {
    if (AppState.lastPrunedSnapshot && AppState.lastPrunedSnapshot.nodes.length > 0) {
      AppState.restoreLastPruned();
    } else if (AppState.selectedNodeId && AppState.selectedNodeId !== '01') {
      AppState.pruneBranchAtNode(AppState.selectedNodeId);
    } else {
      AppState.pruneBranch(AppState.activeBranchId);
    }
    if (window.GraphEngine && GraphEngine.nodesLayerEl) GraphEngine.render();
    if (window.Inspector) Inspector.render();
    if (window.updateBranchSelectorUI) window.updateBranchSelectorUI();
  },

  pruneSelectedNodePath() {
    AppState.pruneBranchAtNode(AppState.selectedNodeId);
    if (window.GraphEngine && GraphEngine.nodesLayerEl) GraphEngine.render();
    if (window.Inspector) Inspector.render();
    if (window.updateBranchSelectorUI) window.updateBranchSelectorUI();
  },

  restoreSelectedNodePath() {
    AppState.restoreLastPruned();
    if (window.GraphEngine && GraphEngine.nodesLayerEl) GraphEngine.render();
    if (window.Inspector) Inspector.render();
    if (window.updateBranchSelectorUI) window.updateBranchSelectorUI();
  },

  deleteActiveBranch() {
    const active = AppState.getActiveBranch();
    if (!active) return;
    if (AppState.branches.length <= 1) {
      if (window.showToast) window.showToast('No puedes eliminar la única rama base del diseño.', 'warning');
      return;
    }
    if (window.openConfirmActionModal) {
      const isDes = window.isDesignerMode && window.isDesignerMode();
      window.openConfirmActionModal({
        title: `¿Eliminar ${active.shortName}?`,
        description: isDes
          ? `Se eliminará permanentemente "${active.name}" para liberar memoria del espacio de trabajo (Sweller). La rama base y las demás bifurcaciones permanecerán intactas.`
          : `Se eliminará "${active.name}". La rama base y las demás alternativas permanecerán intactas.`,
        cancelLabel: 'Cancelar',
        acceptLabel: 'Sí, eliminar rama',
        acceptClass: 'btn-danger',
        badgeClass: 'badge-error',
        iconName: 'trash-2',
        onConfirm: () => {
          AppState.deleteBranch(active.id);
          GraphEngine.render();
          Inspector.render();
          if (window.updateBranchSelectorUI) window.updateBranchSelectorUI();
        }
      });
    } else {
      AppState.deleteBranch(active.id);
      GraphEngine.render();
      Inspector.render();
      if (window.updateBranchSelectorUI) window.updateBranchSelectorUI();
    }
  }
};

window.BranchManager = BranchManager;
