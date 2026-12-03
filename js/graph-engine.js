/**
 * DATAFORGE — Graph Engine (Arquitectura Lambda de 5 Nodos + Accesibilidad Teclado + Minimapa)
 * Diferenciación redundante de ramas (Línea sólida RT vs discontinua HDFS+Batch),
 * Leyenda WCAG >= 4.5:1 sin opacidad ilegible, Nodos navegables por teclado y Minimapa dinámico
 */

const GraphEngine = {
  containerEl: null,
  viewportEl: null,
  svgEl: null,
  nodesLayerEl: null,

  NODE_W: 236,
  NODE_H: 162,

  DEFAULT_LAMBDA_POSITIONS: {
    '01': { x: 40, y: 195 },
    '02': { x: 330, y: 195 },
    '04': { x: 635, y: 48 },
    '03': { x: 635, y: 318 },
    '05': { x: 940, y: 318 }
  },

  isDraggingCanvas: false,
  dragStartX: 0,
  dragStartY: 0,

  isConnecting: false,
  connectingSourceId: null,
  tempLineEl: null,
  dragTooltipEl: null,

  nodePositions: {},
  customPositions: {},
  _previousPositions: null,

  init(container, viewport, svg, nodesLayer) {
    this.containerEl = container;
    this.viewportEl = viewport;
    this.svgEl = svg;
    this.nodesLayerEl = nodesLayer;

    this.bindPanZoomEvents();
    this.updateCameraTransform();
  },

  // Leyenda dinámica sin opacity-45: nodos bloqueados usan fondo neutro sólido + icono candado + aria-disabled
  renderLegend() {
    const legendEl = document.getElementById('canvas-component-legend');
    if (!legendEl || !AppState.currentNodes) return;

    legendEl.innerHTML = '';
    AppState.currentNodes.forEach((node) => {
      const nc = AppState.getNodeColor(node);
      const isUnlocked = AppState.isNodeUnlocked(node);
      const isSelected = AppState.selectedNodeId === node.id;

      const btn = document.createElement('button');
      btn.type = 'button';

      if (isUnlocked) {
        btn.className = `flex items-center gap-1.5 text-xs rounded-md px-2 py-1 cursor-pointer transition-colors ${
          isSelected ? 'font-bold left-surface-alt' : 'font-medium hover:opacity-90'
        }`;
        if (isSelected) {
          btn.style.boxShadow = `0 0 0 2px ${nc.border}`;
        }
        btn.title = `Enfocar ${node.label}`;
        btn.innerHTML = `
          <span class="w-4 h-4 rounded flex items-center justify-center text-xs font-bold shrink-0" style="background-color: ${nc.hex}; color: ${nc.dotText};" aria-hidden="true">${nc.symbol}</span>
          <span class="theme-text-primary">${node.shortTitle || node.id}</span>
        `;
        btn.addEventListener('click', () => {
          AppState.selectNode(node.id);
          if (window.expandRightPanel) window.expandRightPanel();
          this.focusNode(node.id);
        });
      } else {
        btn.className = 'flex items-center gap-1.5 text-xs rounded-md px-2 py-1 left-surface-alt cursor-not-allowed';
        btn.setAttribute('aria-disabled', 'true');
        btn.title = `${node.label} (pendiente: envía su requerimiento en el chat izquierdo)`;
        btn.innerHTML = `
          <i data-lucide="lock" class="w-3.5 h-3.5 theme-text-secondary shrink-0" aria-hidden="true"></i>
          <span class="theme-text-secondary font-medium">${node.shortTitle || node.id}</span>
        `;
      }

      legendEl.appendChild(btn);
    });
    if (window.lucide) lucide.createIcons();
  },

  render() {
    if (!AppState.currentNodes || AppState.currentNodes.length === 0) return;

    this.nodesLayerEl.innerHTML = '';
    this.svgEl.innerHTML = '';

    this.renderLegend();
    this.updateValidatedCounter();

    const visibleNodes = AppState.currentNodes.filter(n => AppState.isNodeUnlocked(n));
    const visibleIds = new Set(visibleNodes.map(n => n.id));
    const visibleEdges = AppState.currentEdges.filter(e => visibleIds.has(e.source) && visibleIds.has(e.target));

    const emptyGuideEl = document.getElementById('canvas-empty-guide');
    if (emptyGuideEl) {
      emptyGuideEl.classList.toggle('hidden', visibleNodes.length > 0);
    }

    this.calculatePositions(visibleNodes);
    this.renderEdges(visibleEdges);
    this.renderNodes(visibleNodes);
    this.renderMinimap();
  },

  updateValidatedCounter() {
    const validated = AppState.getValidatedCount();
    const total = AppState.getTotalStages();
    const text = `${validated}/${total}`;
    const countEl = document.getElementById('ribbon-validated-count');
    if (countEl) {
      countEl.innerText = text;
    }
    const headerPill = document.getElementById('header-progress-pill');
    if (headerPill) {
      headerPill.innerText = text;
      headerPill.className = `text-xs font-mono font-bold px-2.5 py-1 rounded-lg shrink-0 ${
        validated >= total ? 'badge-success' : 'badge-brand'
      }`;
    }
  },

  calculatePositions(nodes) {
    this.nodePositions = {};
    const assigned = [];

    // 1. Asignar primero nodos con posición custom o canónica Lambda
    nodes.forEach((node) => {
      if (this.customPositions[node.id]) {
        const p = { ...this.customPositions[node.id] };
        this.nodePositions[node.id] = p;
        assigned.push(p);
      } else if (this.DEFAULT_LAMBDA_POSITIONS[node.id]) {
        const p = { ...this.DEFAULT_LAMBDA_POSITIONS[node.id] };
        this.nodePositions[node.id] = p;
        assigned.push(p);
      }
    });

    // 2. Algoritmo Anti-Colisión para nodos bifurcados dinámicos (node-dyn-*, merge-*)
    const MIN_VERT_SPACING = 190;
    nodes.forEach((node, idx) => {
      if (this.nodePositions[node.id]) return;

      const depth = node.depth !== undefined ? node.depth : (node.stepNumber ? node.stepNumber - 1 : idx);
      const x = 40 + depth * 295;
      const nearby = assigned.filter(p => Math.abs(p.x - x) < 220);

      let chosenY = 485;
      const candidateYs = [485, 48, 318, 195, 675, -142];
      const collides = (testY) => nearby.some(p => Math.abs(p.y - testY) < MIN_VERT_SPACING);

      let found = false;
      for (const cy of candidateYs) {
        if (!collides(cy)) {
          chosenY = cy;
          found = true;
          break;
        }
      }
      if (!found) {
        chosenY = 485 + nearby.length * MIN_VERT_SPACING;
      }

      const pos = { x, y: chosenY };
      this.nodePositions[node.id] = pos;
      assigned.push(pos);
    });
  },

  autoArrangeNodes() {
    this._previousPositions = JSON.parse(JSON.stringify(this.customPositions));
    this.customPositions = {};
    this.render();
    this.resetView();
    const undoBtn = document.getElementById('btn-undo-arrange-nodes');
    if (undoBtn && Object.keys(this._previousPositions || {}).length > 0) {
      undoBtn.classList.remove('hidden');
    }
    if (window.showToast) {
      window.showToast('Nodos ordenados en topología Lambda (Tiempo Real sólida / HDFS+Batch discontinua).', 'info', 'bottom');
    }
  },

  undoAutoArrangeNodes() {
    if (!this._previousPositions) return;
    this.customPositions = JSON.parse(JSON.stringify(this._previousPositions));
    this._previousPositions = null;
    const undoBtn = document.getElementById('btn-undo-arrange-nodes');
    if (undoBtn) undoBtn.classList.add('hidden');
    this.render();
    if (window.showToast) {
      window.showToast('Distribución manual de nodos restaurada.', 'info', 'bottom');
    }
  },

  isBatchEdge(edge) {
    return (edge.source === '02' && edge.target === '03') || (edge.source === '03' && edge.target === '05') || edge.type === 'divergence_alternative';
  },

  renderNodes(nodes) {
    nodes.forEach(node => {
      const pos = this.nodePositions[node.id];
      if (!pos) return;

      const el = document.createElement('div');
      const isSelected = AppState.selectedNodeId === node.id;
      const isValidated = AppState.isNodeValidated(node.id);
      const nc = AppState.getNodeColor(node);
      const isDynamic = node.id.startsWith('node-dyn-') || node.id.startsWith('merge-');

      el.className = `graph-node p-3 animate-node-pop ${isSelected ? 'selected' : ''} ${!isValidated ? 'status-pending-step' : ''}`;
      el.dataset.nodeId = node.id;
      el.setAttribute('tabindex', '0');
      el.setAttribute('role', 'button');
      el.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      el.setAttribute('aria-label', `${node.label}, ${isValidated ? 'Validado' : 'En revisión'}, Paso ${node.stepNumber || 1} de 5`);

      el.style.left = `${pos.x}px`;
      el.style.top = `${pos.y}px`;
      el.style.setProperty('--node-accent', nc.border);
      el.style.borderLeft = `6px solid ${nc.hex}`;
      if (isSelected) {
        el.style.borderColor = nc.border;
      }

      const statusBadge = isValidated
        ? `<span class="text-xs font-mono px-2 py-0.5 rounded-full badge-success font-bold">✓ Validado</span>`
        : `<span class="text-xs font-mono px-2 py-0.5 rounded-full badge-warn font-bold">⏳ En revisión</span>`;

      const laneTag = isDynamic
        ? 'Rama Alternativa'
        : node.id === '04'
        ? 'Tiempo Real'
        : (node.id === '03' || node.id === '05')
        ? 'HDFS + Batch'
        : (node.id === '02' ? 'Streaming' : 'Ingesta');

      const hasInputPort = node.id !== '01';
      const hasOutputPort = node.id === '01' || node.id === '02' || node.id === '03' || isDynamic;

      el.innerHTML = `
        ${hasInputPort ? `
          <div class="node-port node-port-in" data-port-type="in" data-node-id="${node.id}" style="background-color: ${nc.hex};" title="Entrada de datos hacia ${node.shortTitle || node.id}"></div>
        ` : ''}

        ${hasOutputPort ? `
          <div class="node-port node-port-out" data-port-type="out" data-node-id="${node.id}" style="background-color: ${nc.hex};" title="Arrastra desde este puerto hacia el siguiente componente"></div>
        ` : ''}

        <div class="flex items-center justify-between gap-1.5 mb-2">
          <span class="text-xs font-mono font-bold px-2 py-0.5 rounded flex items-center gap-1" style="background-color: ${nc.hex}; color: ${nc.dotText};">
            <span aria-hidden="true">${nc.symbol}</span>
            <span>${node.id}</span>
          </span>
          ${statusBadge}
        </div>

        <h3 class="text-xs font-bold leading-snug mb-1.5 theme-text-primary">
          ${node.label}
        </h3>

        <p class="text-xs leading-snug theme-text-secondary mb-2">
          ${node.canvasSummary || node.summary}
        </p>

        <div class="flex items-center justify-between text-xs font-mono pt-1.5 border-t theme-border">
          <span class="font-bold" style="color: ${nc.accentText};">${laneTag}</span>
          ${node._isRedefined
            ? `<span class="font-bold badge-warn px-1.5 py-0.5 rounded">✎ Ajustado</span>`
            : `<span class="theme-text-secondary">${(window.isDesignerMode && window.isDesignerMode() && node.htaCode) ? `HTA ${node.htaCode}` : `Paso ${node.stepNumber || 1}/5`}</span>`
          }
        </div>
      `;

      // Navegación por teclado directa en nodos del lienzo (Enter / Space) + auto-apertura del Inspector
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          AppState.selectNode(node.id);
          if (window.expandRightPanel) window.expandRightPanel();
          this.focusNode(node.id);
        }
      });

      this.bindNodeDragEvents(el, node);
      this.bindPortEvents(el, node);
      this.nodesLayerEl.appendChild(el);

      // Disparar micro-animación de martillo forjando (una sola ejecución; limpia en microtarea para resistir doble render en el mismo tick)
      if (AppState._pendingNodeForge && AppState._pendingNodeForge.nodeId === node.id) {
        const fxInfo = AppState._pendingNodeForge;
        Promise.resolve().then(() => {
          if (AppState._pendingNodeForge === fxInfo) {
            AppState._pendingNodeForge = null;
          }
        });
        if (window.triggerForgeEffect) {
          window.triggerForgeEffect(el, fxInfo);
        }
      }
    });
  },

  // Diferenciación redundante de ramas: sólida (RT) vs discontinua 8-5 (HDFS + Batch)
  renderEdges(edges) {
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    this.svgEl.appendChild(defs);

    edges.forEach((edge, idx) => {
      const s = this.nodePositions[edge.source];
      const t = this.nodePositions[edge.target];
      if (!s || !t) return;

      const sColor = AppState.getNodeColor(edge.source);
      const strokeColor = AppState.theme === 'light' ? sColor.border : sColor.hex;
      const isBatch = this.isBatchEdge(edge);
      const markerId = `arrow-${edge.source}-${edge.target}-${idx}`;

      const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
      marker.setAttribute('id', markerId);
      marker.setAttribute('viewBox', '0 0 10 10');
      marker.setAttribute('refX', '8');
      marker.setAttribute('refY', '5');
      marker.setAttribute('markerWidth', '6');
      marker.setAttribute('markerHeight', '6');
      marker.setAttribute('orient', 'auto-start-reverse');
      const arrowPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      arrowPath.setAttribute('d', 'M 0 1 L 10 5 L 0 9 z');
      arrowPath.setAttribute('fill', strokeColor);
      marker.appendChild(arrowPath);
      defs.appendChild(marker);

      const x1 = s.x + this.NODE_W;
      const y1 = s.y + this.NODE_H / 2;
      const x2 = t.x;
      const y2 = t.y + this.NODE_H / 2;
      const dx = Math.max(48, Math.abs(x2 - x1) * 0.48);

      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`);
      path.setAttribute('class', 'edge-path');
      path.setAttribute('stroke', strokeColor);
      path.setAttribute('stroke-width', '3');
      if (isBatch) {
        path.setAttribute('stroke-dasharray', '8 5');
      }
      path.setAttribute('marker-end', `url(#${markerId})`);
      this.svgEl.appendChild(path);

      if (edge.label) {
        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2 - 12;
        const labelLen = Math.max(78, edge.label.length * 7.8 + 18);

        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('x', midX - labelLen / 2);
        rect.setAttribute('y', midY - 13);
        rect.setAttribute('width', labelLen);
        rect.setAttribute('height', 22);
        rect.setAttribute('rx', 6);
        rect.setAttribute('class', 'edge-label-bg');

        const txt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        txt.setAttribute('x', midX);
        txt.setAttribute('y', midY + 2);
        txt.setAttribute('text-anchor', 'middle');
        txt.setAttribute('class', 'edge-label-text');
        txt.textContent = edge.label;

        g.appendChild(rect);
        g.appendChild(txt);
        this.svgEl.appendChild(g);
      }
    });
  },

  updateSelectedNodeVisual() {
    const cards = this.nodesLayerEl.querySelectorAll('.graph-node');
    cards.forEach(card => {
      const id = card.dataset.nodeId;
      const isSelected = id === AppState.selectedNodeId;
      const nc = AppState.getNodeColor(id);
      card.classList.toggle('selected', isSelected);
      card.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      card.style.borderColor = isSelected ? nc.border : '';
      card.style.borderLeft = `6px solid ${nc.hex}`;
    });
    this.renderLegend();
    this.renderMinimap();
  },

  bindNodeDragEvents(el, node) {
    el.addEventListener('mousedown', (e) => {
      if (e.target.closest('.node-port') || e.button !== 0) return;
      e.stopPropagation();
      let moved = false;
      const startMouseX = e.clientX;
      const startMouseY = e.clientY;
      const origX = this.nodePositions[node.id].x;
      const origY = this.nodePositions[node.id].y;

      const onMove = (moveEvent) => {
        const dx = (moveEvent.clientX - startMouseX) / AppState.camera.scale;
        const dy = (moveEvent.clientY - startMouseY) / AppState.camera.scale;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;

        const newX = Math.round(origX + dx);
        const newY = Math.round(origY + dy);
        this.nodePositions[node.id] = { x: newX, y: newY };
        this.customPositions[node.id] = { x: newX, y: newY };
        el.style.left = `${newX}px`;
        el.style.top = `${newY}px`;

        const visibleIds = new Set(AppState.currentNodes.filter(n => AppState.isNodeUnlocked(n)).map(n => n.id));
        const visibleEdges = AppState.currentEdges.filter(edge => visibleIds.has(edge.source) && visibleIds.has(edge.target));
        this.svgEl.innerHTML = '';
        this.renderEdges(visibleEdges);
        this.renderMinimap();
      };

      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        if (!moved) {
          AppState.selectNode(node.id);
          if (window.expandRightPanel) window.expandRightPanel();
        }
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  },

  bindPortEvents(el, node) {
    const outPort = el.querySelector('.node-port-out');
    if (!outPort) return;

    outPort.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.startConnectionDrag(node.id, e);
    });
  },

  startConnectionDrag(sourceId, startEvent) {
    this.isConnecting = true;
    this.connectingSourceId = sourceId;

    const srcPos = this.nodePositions[sourceId];
    const sColor = AppState.getNodeColor(sourceId);
    const x1 = srcPos.x + this.NODE_W;
    const y1 = srcPos.y + this.NODE_H / 2;

    this.tempLineEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    this.tempLineEl.setAttribute('class', 'connection-drag-line');
    this.tempLineEl.setAttribute('stroke', sColor.border);
    this.svgEl.appendChild(this.tempLineEl);

    this.dragTooltipEl = document.createElement('div');
    this.dragTooltipEl.id = 'connection-drag-tooltip';
    this.dragTooltipEl.className = 'float-panel';
    this.dragTooltipEl.innerText = `Conectando desde ${sourceId}... suelta sobre un destino`;
    document.body.appendChild(this.dragTooltipEl);

    const cards = this.nodesLayerEl.querySelectorAll('.graph-node');
    cards.forEach(card => {
      const tid = card.dataset.nodeId;
      if (tid === sourceId) return;
      const check = AppState.validateConnection(sourceId, tid);
      card.classList.add(check.valid ? 'node-drop-valid' : 'node-drop-invalid');
    });

    const onMove = (e) => {
      const rect = this.viewportEl.getBoundingClientRect();
      const mx = (e.clientX - rect.left) / AppState.camera.scale;
      const my = (e.clientY - rect.top) / AppState.camera.scale;
      const dx = Math.max(40, Math.abs(mx - x1) * 0.45);
      this.tempLineEl.setAttribute('d', `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${mx - dx} ${my}, ${mx} ${my}`);

      this.dragTooltipEl.style.left = `${e.clientX + 14}px`;
      this.dragTooltipEl.style.top = `${e.clientY + 14}px`;

      const hoveredCard = document.elementFromPoint(e.clientX, e.clientY)?.closest('.graph-node');
      if (hoveredCard && hoveredCard.dataset.nodeId !== sourceId) {
        const tid = hoveredCard.dataset.nodeId;
        const check = AppState.validateConnection(sourceId, tid);
        this.dragTooltipEl.className = check.valid ? 'badge-success' : 'badge-error';
        this.dragTooltipEl.innerText = check.valid ? `✓ ${check.reason}` : `✕ ${check.reason}`;
      } else {
        this.dragTooltipEl.className = 'float-panel';
        this.dragTooltipEl.innerText = `Arrastra desde ${sourceId} hacia un nodo destino`;
      }
    };

    const onUp = (e) => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);

      const targetCard = document.elementFromPoint(e.clientX, e.clientY)?.closest('.graph-node');
      if (targetCard && targetCard.dataset.nodeId && targetCard.dataset.nodeId !== sourceId) {
        AppState.addManualEdge(sourceId, targetCard.dataset.nodeId);
      }

      if (this.tempLineEl) this.tempLineEl.remove();
      if (this.dragTooltipEl) this.dragTooltipEl.remove();
      this.nodesLayerEl.querySelectorAll('.graph-node').forEach(c => {
        c.classList.remove('node-drop-valid', 'node-drop-invalid');
      });

      this.isConnecting = false;
      this.connectingSourceId = null;
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    onMove(startEvent);
  },

  bindPanZoomEvents() {
    this.containerEl.addEventListener('mousedown', (e) => {
      if (e.target.closest('.graph-node') || e.target.closest('#central-decision-ribbon') || e.target.closest('#canvas-empty-guide') || e.target.closest('button')) return;
      this.isDraggingCanvas = true;
      this.dragStartX = e.clientX - AppState.camera.panX;
      this.dragStartY = e.clientY - AppState.camera.panY;
      this.containerEl.style.cursor = 'grabbing';
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isDraggingCanvas) return;
      AppState.camera.panX = e.clientX - this.dragStartX;
      AppState.camera.panY = e.clientY - this.dragStartY;
      this.updateCameraTransform();
      this.renderMinimap();
    });

    window.addEventListener('mouseup', () => {
      if (!this.isDraggingCanvas) return;
      this.isDraggingCanvas = false;
      this.containerEl.style.cursor = 'default';
    });

    this.containerEl.addEventListener('wheel', (e) => {
      if (e.target.closest('#central-decision-ribbon')) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      this.zoom(factor);
    }, { passive: false });
  },

  zoom(factor) {
    const next = Math.min(1.8, Math.max(0.45, AppState.camera.scale * factor));
    AppState.camera.scale = Math.round(next * 100) / 100;
    this.updateCameraTransform();
    this.renderMinimap();
  },

  resetView() {
    const visibleNodes = AppState.currentNodes.filter(n => AppState.isNodeUnlocked(n));
    const rect = this.containerEl ? this.containerEl.getBoundingClientRect() : { width: 900, height: 600 };

    if (visibleNodes.length >= 3 && rect.width > 0) {
      const xs = visibleNodes.map(n => (this.nodePositions[n.id]?.x ?? 40));
      const ys = visibleNodes.map(n => (this.nodePositions[n.id]?.y ?? 195));
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs) + this.NODE_W;
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys) + this.NODE_H;

      const contentW = maxX - minX + 80;
      const contentH = maxY - minY + 190;
      const fitScale = Math.min(1.0, (rect.width - 40) / contentW, (rect.height - 155) / contentH);
      AppState.camera.scale = Math.max(0.58, Math.round(fitScale * 100) / 100);
      AppState.camera.panX = Math.round((rect.width - (maxX - minX) * AppState.camera.scale) / 2 - minX * AppState.camera.scale);
      AppState.camera.panY = Math.round(Math.max(58, (rect.height - 155 - (maxY - minY) * AppState.camera.scale) / 2 - minY * AppState.camera.scale + 24));
    } else {
      AppState.camera.scale = 1.0;
      AppState.camera.panX = 36;
      AppState.camera.panY = 44;
    }
    this.updateCameraTransform();
    this.renderMinimap();
  },

  focusNode(nodeId) {
    const pos = this.nodePositions[nodeId];
    if (!pos || !this.containerEl) return;
    const rect = this.containerEl.getBoundingClientRect();
    const scale = AppState.camera.scale;

    const screenX = pos.x * scale + AppState.camera.panX;
    const screenY = pos.y * scale + AppState.camera.panY;
    const nodeScreenW = this.NODE_W * scale;
    const nodeScreenH = this.NODE_H * scale;

    const marginX = 64;
    const topSafe = 68;
    const bottomSafe = 180;

    if (
      screenX < marginX ||
      screenX + nodeScreenW > rect.width - marginX ||
      screenY < topSafe ||
      screenY + nodeScreenH > rect.height - bottomSafe
    ) {
      AppState.camera.panX = Math.round(rect.width / 2 - (pos.x + this.NODE_W / 2) * scale);
      AppState.camera.panY = Math.round((rect.height - bottomSafe + topSafe) / 2 - (pos.y + this.NODE_H / 2) * scale);
      this.updateCameraTransform();
      this.renderMinimap();
    }
  },

  updateCameraTransform() {
    if (this.viewportEl) {
      this.viewportEl.style.transform = `translate(${AppState.camera.panX}px, ${AppState.camera.panY}px) scale(${AppState.camera.scale})`;
    }
    const zoomEl = document.getElementById('zoom-indicator');
    if (zoomEl) {
      zoomEl.innerText = `${Math.round(AppState.camera.scale * 100)}%`;
    }
  },

  // Minimapa con bounding box dinámico, fuente 11px nítida y líneas diferenciadas RT (sólida) vs Batch (discontinua)
  renderMinimap() {
    const canvas = document.getElementById('minimap-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const visibleNodes = AppState.currentNodes.filter(n => AppState.isNodeUnlocked(n));
    if (visibleNodes.length === 0) {
      const isLightEmpty = AppState.theme === 'light';
      ctx.fillStyle = isLightEmpty ? '#475569' : '#94a3b8';
      ctx.font = '600 12px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Lienzo vacío (0/5)', w / 2, h / 2);
      return;
    }

    const visibleIds = new Set(visibleNodes.map(n => n.id));
    const visibleEdges = AppState.currentEdges.filter(e => visibleIds.has(e.source) && visibleIds.has(e.target));

    const pad = 42;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    visibleNodes.forEach(n => {
      const p = this.nodePositions[n.id];
      if (!p) return;
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x + this.NODE_W);
      maxY = Math.max(maxY, p.y + this.NODE_H);
    });

    if (!isFinite(minX)) return;

    const rawW = Math.max(460, maxX - minX);
    const rawH = Math.max(240, maxY - minY);
    const boxMinX = minX - pad;
    const boxMinY = minY - pad;
    const boxW = rawW + pad * 2;
    const boxH = rawH + pad * 2;

    const innerPad = 6;
    const scaleX = (w - innerPad * 2) / boxW;
    const scaleY = (h - innerPad * 2) / boxH;
    const scale = Math.min(scaleX, scaleY);

    const offsetX = (w - boxW * scale) / 2;
    const offsetY = (h - boxH * scale) / 2;

    const toMiniX = (worldX) => offsetX + (worldX - boxMinX) * scale;
    const toMiniY = (worldY) => offsetY + (worldY - boxMinY) * scale;
    const isLight = AppState.theme === 'light';

    // Aristas diferenciadas (sólida RT vs discontinua HDFS+Batch)
    visibleEdges.forEach(e => {
      const s = this.nodePositions[e.source];
      const t = this.nodePositions[e.target];
      if (!s || !t) return;
      const sc = AppState.getNodeColor(e.source);
      ctx.strokeStyle = isLight ? sc.border : sc.hex;
      ctx.lineWidth = 1.8;
      if (this.isBatchEdge(e)) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(toMiniX(s.x + this.NODE_W), toMiniY(s.y + this.NODE_H / 2));
      ctx.lineTo(toMiniX(t.x), toMiniY(t.y + this.NODE_H / 2));
      ctx.stroke();
      ctx.setLineDash([]);
    });

    // Nodos (ID 11px nítido)
    visibleNodes.forEach(n => {
      const p = this.nodePositions[n.id];
      if (!p) return;
      const nc = AppState.getNodeColor(n);
      const isSelected = AppState.selectedNodeId === n.id;

      const nx = toMiniX(p.x);
      const ny = toMiniY(p.y);
      const nw = Math.max(28, this.NODE_W * scale);
      const nh = Math.max(18, this.NODE_H * scale);

      ctx.fillStyle = nc.hex;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(nx, ny, nw, nh, 3) : ctx.rect(nx, ny, nw, nh);
      ctx.fill();

      if (isSelected) {
        ctx.strokeStyle = isLight ? '#0f172a' : '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.fillStyle = nc.dotText;
      ctx.font = 'bold 11px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(n.id, nx + nw / 2, ny + nh / 2 + 0.5);
    });

    // Rectángulo del viewport visible
    if (this.containerEl) {
      const rect = this.containerEl.getBoundingClientRect();
      const cam = AppState.camera;
      const vx = Math.max(1, toMiniX(-cam.panX / cam.scale));
      const vy = Math.max(1, toMiniY(-cam.panY / cam.scale));
      const vw = Math.min(w - vx - 1, Math.max(12, (rect.width / cam.scale) * scale));
      const vh = Math.min(h - vy - 1, Math.max(10, (rect.height / cam.scale) * scale));

      ctx.fillStyle = isLight ? 'rgba(67, 56, 202, 0.12)' : 'rgba(129, 140, 248, 0.16)';
      ctx.strokeStyle = isLight ? '#4338ca' : '#818cf8';
      ctx.lineWidth = 1.2;
      ctx.fillRect(vx, vy, vw, vh);
      ctx.strokeRect(vx, vy, vw, vh);
    }
  }
};

window.GraphEngine = GraphEngine;
