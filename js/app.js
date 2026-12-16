/* ==========================================================================
   Pipeline Studio — Lógica Principal (Base Limpia)
   - Chat conversacional con requerimientos iniciales + diagrama SVG local
   - Definición y edición de componentes (nombre, rol, capacidad ev/s)
   - Drag & Drop hacia la línea de pipeline, reordenamiento y zona de eliminación
   - Prueba de estrés ev/s con animación de flujo y evaluación verde/rojo
   ========================================================================== */

(function () {
  "use strict";

  const EXAMPLE_COMPONENTS = [
    { id: "tpl-ingesta", name: "Ingesta Básica", role: "Ingesta", capacity: 5000, origin: "example" },
    { id: "tpl-kafka", name: "Cola Kafka", role: "Buffer / Cola", capacity: 15000, origin: "example" },
    { id: "tpl-stream", name: "Procesador Stream", role: "Procesamiento", capacity: 10000, origin: "example" },
    { id: "tpl-batch", name: "Almacenamiento Batch", role: "Almacenamiento", capacity: 8000, origin: "example" }
  ];

  let nextUid = 1;
  let dropIndicatorEl = null;

  const state = {
    loadEvs: 10000,
    lastTestedLoad: null,
    warehouse: EXAMPLE_COMPONENTS.map((item) => ({ ...item })),
    pipeline: [
      { uid: "node-1", templateId: "tpl-ingesta", name: "Ingesta Básica", role: "Ingesta", capacity: 5000, status: null },
      { uid: "node-2", templateId: "tpl-kafka", name: "Cola Kafka", role: "Buffer / Cola", capacity: 15000, status: null }
    ],
    chatOpen: true,
    formOpen: false,
    editTarget: null, // null (create) | { type: "pipeline" | "warehouse", id: string }
    pendingDeleteUid: null,
    dragState: null, // { source: "warehouse" | "pipeline", id: string }
    dropIndex: null,
    stressTimers: [],
    stressRunning: false
  };

  nextUid = 3;

  // Referencias DOM
  const els = {
    loadSlider: document.getElementById("load-slider"),
    loadDisplay: document.getElementById("load-display"),
    runStressBtn: document.getElementById("run-stress-btn"),
    stressSummary: document.getElementById("stress-summary"),

    pipelineCount: document.getElementById("pipeline-count"),
    pipelineTrack: document.getElementById("pipeline-track"),
    pipelineList: document.getElementById("pipeline-list"),
    flowPacket: document.getElementById("pipeline-flow-packet"),

    deleteZone: document.getElementById("delete-zone"),
    deleteIdleView: document.getElementById("delete-idle-view"),
    deleteHelperText: document.getElementById("delete-helper-text"),
    deleteConfirmBox: document.getElementById("delete-confirm-box"),
    deleteConfirmText: document.getElementById("delete-confirm-text"),
    confirmDeleteBtn: document.getElementById("confirm-delete-btn"),
    cancelDeleteBtn: document.getElementById("cancel-delete-btn"),

    warehouseList: document.getElementById("warehouse-list"),
    warehouseDefineBtn: document.getElementById("warehouse-define-btn"),

    defineComponentBtn: document.getElementById("define-component-btn"),
    toggleChatBtn: document.getElementById("toggle-chat-btn"),
    reopenChatBtn: document.getElementById("reopen-chat-btn"),
    workspaceMinimized: document.getElementById("workspace-minimized"),
    chatOverlay: document.getElementById("chat-overlay"),
    chatMessages: document.getElementById("chat-messages"),

    componentFormPanel: document.getElementById("component-form-panel"),
    formModeBadge: document.getElementById("form-mode-badge"),
    closeFormBtn: document.getElementById("close-form-btn"),
    componentForm: document.getElementById("component-form"),
    compName: document.getElementById("comp-name"),
    compRole: document.getElementById("comp-role"),
    compCapacity: document.getElementById("comp-capacity"),
    compFormError: document.getElementById("comp-form-error"),
    compSubmitBtn: document.getElementById("comp-submit-btn"),
    compCancelBtn: document.getElementById("comp-cancel-btn"),

    chatForm: document.getElementById("chat-form"),
    chatInput: document.getElementById("chat-input")
  };

  /* ------------------------------------------------------------------------
     Utilidades
     ------------------------------------------------------------------------ */

  function formatEvs(value) {
    return `${Number(value).toLocaleString("en-US")} ev/s`;
  }

  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = String(text);
    return div.innerHTML;
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function clearStressTimers() {
    state.stressTimers.forEach((timerId) => clearTimeout(timerId));
    state.stressTimers = [];
    state.stressRunning = false;
    els.flowPacket.hidden = true;
    els.pipelineTrack.classList.remove("is-stress-running");
  }

  function resetStressResults() {
    clearStressTimers();
    state.lastTestedLoad = null;
    state.pipeline.forEach((node) => {
      node.status = null;
    });
    els.stressSummary.hidden = true;
    els.stressSummary.textContent = "";
    els.stressSummary.className = "stress-summary";
  }

  /* ------------------------------------------------------------------------
     Diagrama SVG embebido de requerimientos iniciales
     ------------------------------------------------------------------------ */

  function buildRequirementsSvg() {
    return `
      <figure class="req-diagram-card">
        <svg class="req-diagram-svg" viewBox="0 0 680 198" role="img" aria-label="Esquema técnico de requerimientos del pipeline de eventos">
          <defs>
            <marker id="req-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb"/>
            </marker>
          </defs>

          <rect x="1" y="1" width="678" height="196" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>

          <text x="20" y="28" fill="#0f172a" font-size="13.5" font-weight="700" font-family="Segoe UI, Arial, sans-serif">
            Esquema de Requerimientos — Flujo de Eventos en Tiempo Real
          </text>
          <rect x="470" y="12" width="190" height="24" rx="12" fill="#dbeafe"/>
          <text x="565" y="28" text-anchor="middle" fill="#1e40af" font-size="12" font-weight="700" font-family="Segoe UI, Arial, sans-serif">
            Objetivo: 10,000 – 15,000 ev/s
          </text>

          <!-- Etapa 1 -->
          <rect x="20" y="54" width="136" height="76" rx="8" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5"/>
          <text x="88" y="79" text-anchor="middle" fill="#0f172a" font-size="12.5" font-weight="700" font-family="Segoe UI, Arial, sans-serif">1. Fuentes IoT</text>
          <text x="88" y="99" text-anchor="middle" fill="#475569" font-size="12" font-family="Segoe UI, Arial, sans-serif">Sensores y APIs</text>
          <text x="88" y="117" text-anchor="middle" fill="#1d4ed8" font-size="12" font-weight="600" font-family="Consolas, monospace">Pico 15k ev/s</text>

          <line x1="156" y1="92" x2="184" y2="92" stroke="#2563eb" stroke-width="2" marker-end="url(#req-arrow)"/>

          <!-- Etapa 2 -->
          <rect x="188" y="54" width="136" height="76" rx="8" fill="#ffffff" stroke="#2563eb" stroke-width="1.5"/>
          <text x="256" y="79" text-anchor="middle" fill="#0f172a" font-size="12.5" font-weight="700" font-family="Segoe UI, Arial, sans-serif">2. Ingesta / Cola</text>
          <text x="256" y="99" text-anchor="middle" fill="#475569" font-size="12" font-family="Segoe UI, Arial, sans-serif">Buffer sin pérdida</text>
          <text x="256" y="117" text-anchor="middle" fill="#15803d" font-size="12" font-weight="600" font-family="Consolas, monospace">Alta tolerancia</text>

          <line x1="324" y1="92" x2="352" y2="92" stroke="#2563eb" stroke-width="2" marker-end="url(#req-arrow)"/>

          <!-- Etapa 3 -->
          <rect x="356" y="54" width="136" height="76" rx="8" fill="#ffffff" stroke="#2563eb" stroke-width="1.5"/>
          <text x="424" y="79" text-anchor="middle" fill="#0f172a" font-size="12.5" font-weight="700" font-family="Segoe UI, Arial, sans-serif">3. Procesamiento</text>
          <text x="424" y="99" text-anchor="middle" fill="#475569" font-size="12" font-family="Segoe UI, Arial, sans-serif">Filtro en stream</text>
          <text x="424" y="117" text-anchor="middle" fill="#15803d" font-size="12" font-weight="600" font-family="Consolas, monospace">Baja latencia</text>

          <line x1="492" y1="92" x2="520" y2="92" stroke="#2563eb" stroke-width="2" marker-end="url(#req-arrow)"/>

          <!-- Etapa 4 -->
          <rect x="524" y="54" width="136" height="76" rx="8" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5"/>
          <text x="592" y="79" text-anchor="middle" fill="#0f172a" font-size="12.5" font-weight="700" font-family="Segoe UI, Arial, sans-serif">4. Almacenamiento</text>
          <text x="592" y="99" text-anchor="middle" fill="#475569" font-size="12" font-family="Segoe UI, Arial, sans-serif">Persistencia final</text>
          <text x="592" y="117" text-anchor="middle" fill="#475569" font-size="12" font-weight="600" font-family="Consolas, monospace">Sin cuello botella</text>

          <!-- Pie de criterios -->
          <line x1="20" y1="150" x2="660" y2="150" stroke="#e2e8f0" stroke-width="1"/>
          <text x="20" y="174" fill="#475569" font-size="12" font-family="Segoe UI, Arial, sans-serif">
            Criterio de validación: cada etapa debe soportar la carga configurada (ev/s) sin saturarse bajo prueba de estrés.
          </text>
        </svg>
        <figcaption class="req-diagram-caption">
          requerimientos-flujo-pipeline.svg · Esquema técnico inicial adjunto
        </figcaption>
      </figure>
    `;
  }

  /* ------------------------------------------------------------------------
     Renderizado del Chat
     ------------------------------------------------------------------------ */

  function appendChatMessage({ sender, label, htmlContent }) {
    const article = document.createElement("article");
    article.className = `chat-msg ${sender === "user" ? "msg-user" : "msg-assistant"}`;

    const meta = document.createElement("div");
    meta.className = "msg-meta";
    meta.textContent = label || (sender === "user" ? "Tú" : "Asistente");

    const bubble = document.createElement("div");
    bubble.className = "msg-bubble";
    bubble.innerHTML = htmlContent;

    article.appendChild(meta);
    article.appendChild(bubble);
    els.chatMessages.appendChild(article);

    // Conectar interactividad en tarjetas de componente creadas en el chat
    bubble.querySelectorAll(".chat-component-card").forEach((card) => {
      const templateId = card.dataset.templateId;
      card.addEventListener("dragstart", (event) => {
        startDrag(event, { source: "warehouse", id: templateId }, card);
      });
      card.addEventListener("dragend", endDrag);
      card.addEventListener("click", (event) => {
        if (event.target.closest("button")) return;
        openEditForm("warehouse", templateId);
      });

      const addBtn = card.querySelector("[data-add-template]");
      if (addBtn) {
        addBtn.addEventListener("click", () => {
          addWarehouseItemToPipeline(templateId);
        });
      }
    });

    els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
  }

  function renderInitialConversation() {
    els.chatMessages.innerHTML = "";

    appendChatMessage({
      sender: "user",
      label: "Tú · Requerimientos iniciales",
      htmlContent: `
        ${buildRequirementsSvg()}
        <p>
          Necesitamos diseñar un pipeline de procesamiento de eventos capaz de recibir tráfico de sensores y transacciones con picos entre <strong>10,000 y 15,000 ev/s</strong>. El flujo debe cubrir ingesta, buffer de mensajería, procesamiento en tiempo real y almacenamiento final sin generar cuellos de botella. Adjunto el esquema técnico para definir los componentes y probar su capacidad.
        </p>
      `
    });

    appendChatMessage({
      sender: "assistant",
      label: "Asistente · Listo para definir componentes",
      htmlContent: `
        <p>
          ¡Entendido! Ya tengo el esquema de requerimientos y el objetivo de <strong>10,000 – 15,000 ev/s</strong>.
        </p>
        <p>
          Pulsa <strong>+ Definir componente</strong> (o escríbeme aquí directamente) para crear o configurar cualquier etapa con su nombre, rol y capacidad máxima en <strong>ev/s</strong>. También puedes arrastrar los ejemplos del panel izquierdo hacia la línea de pipeline y ejecutar una prueba de estrés.
        </p>
      `
    });
  }

  function buildChatComponentCardHtml(item) {
    return `
      <div class="chat-component-card" draggable="true" data-template-id="${escapeHtml(item.id)}" title="Arrastra a la línea del pipeline o haz clic para editar">
        <div class="chat-component-info">
          <span class="chat-component-name">⋮⋮ ${escapeHtml(item.name)}</span>
          <span class="chat-component-sub">${escapeHtml(item.role)} · ${formatEvs(item.capacity)}</span>
        </div>
        <div class="chat-component-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-add-template="${escapeHtml(item.id)}">
            Añadir a línea
          </button>
        </div>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     Renderizado del Panel Izquierdo (Pipeline, Zona de Eliminación, Almacén)
     ------------------------------------------------------------------------ */

  function renderLoadControl() {
    els.loadDisplay.textContent = formatEvs(state.loadEvs);
    els.loadSlider.value = String(state.loadEvs);
  }

  function renderPipeline() {
    const count = state.pipeline.length;
    els.pipelineCount.textContent = count === 1 ? "1 etapa" : `${count} etapas`;
    els.pipelineList.innerHTML = "";

    if (count === 0) {
      const empty = document.createElement("div");
      empty.className = "pipeline-empty";
      empty.textContent = "Arrastra componentes desde el almacén o desde el chat para armar la línea.";
      els.pipelineList.appendChild(empty);
      return;
    }

    state.pipeline.forEach((node, index) => {
      const card = document.createElement("div");
      card.className = "pipeline-node";
      card.draggable = true;
      card.dataset.nodeUid = node.uid;
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute("aria-label", `${node.name}, rol ${node.role}, capacidad ${formatEvs(node.capacity)}. Arrastra para mover o haz clic para editar.`);

      if (node.status === "pass") card.classList.add("status-pass");
      if (node.status === "fail") card.classList.add("status-fail");
      if (state.pendingDeleteUid === node.uid) card.classList.add("is-pending-delete");
      if (state.editTarget && state.editTarget.type === "pipeline" && state.editTarget.id === node.uid) {
        card.classList.add("is-selected");
      }

      let statusHtml = "";
      if (node.status === "pass") {
        statusHtml = `<span class="status-badge badge-pass">✓ Soporta</span>`;
      } else if (node.status === "fail") {
        statusHtml = `<span class="status-badge badge-fail">✕ Sobrecarga</span>`;
      }

      card.innerHTML = `
        <div class="node-top-row">
          <div class="node-identity">
            <span class="drag-grip" aria-hidden="true">⋮⋮</span>
            <span class="stage-index">${index + 1}</span>
            <span class="node-name">${escapeHtml(node.name)}</span>
          </div>
          <span class="node-capacity">${formatEvs(node.capacity)}</span>
        </div>
        <div class="node-bottom-row">
          <span class="node-role">${escapeHtml(node.role)}</span>
          ${statusHtml}
        </div>
      `;

      card.addEventListener("dragstart", (event) => {
        startDrag(event, { source: "pipeline", id: node.uid }, card);
      });
      card.addEventListener("dragend", endDrag);

      card.addEventListener("click", () => {
        openEditForm("pipeline", node.uid);
      });

      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openEditForm("pipeline", node.uid);
        }
      });

      els.pipelineList.appendChild(card);

      if (index < count - 1) {
        const connector = document.createElement("div");
        connector.className = "pipeline-connector";
        connector.dataset.connectorIndex = String(index);
        if (node.status === "pass") connector.classList.add("connector-pass");
        if (node.status === "fail") connector.classList.add("connector-fail");
        connector.innerHTML = `
          <div class="connector-line"></div>
          <span class="connector-arrow" aria-hidden="true">▾</span>
        `;
        els.pipelineList.appendChild(connector);
      }
    });
  }

  function updateDropIndicator(targetIndex) {
    if (!dropIndicatorEl) {
      dropIndicatorEl = document.createElement("div");
      dropIndicatorEl.className = "drop-indicator";
      dropIndicatorEl.setAttribute("aria-hidden", "true");
    }

    const nodes = Array.from(els.pipelineList.querySelectorAll(".pipeline-node"));
    if (nodes.length === 0) {
      removeDropIndicator();
      return;
    }

    if (targetIndex <= 0) {
      els.pipelineList.insertBefore(dropIndicatorEl, nodes[0]);
    } else if (targetIndex >= nodes.length) {
      els.pipelineList.appendChild(dropIndicatorEl);
    } else {
      els.pipelineList.insertBefore(dropIndicatorEl, nodes[targetIndex]);
    }
  }

  function removeDropIndicator() {
    if (dropIndicatorEl && dropIndicatorEl.parentNode) {
      dropIndicatorEl.parentNode.removeChild(dropIndicatorEl);
    }
  }

  function renderDeleteZone() {
    if (!state.pendingDeleteUid) {
      els.deleteZone.classList.remove("is-confirming");
      els.deleteIdleView.hidden = false;
      els.deleteConfirmBox.hidden = true;
      els.deleteHelperText.textContent = "Arrastra aquí un componente de la línea";
      return;
    }

    const target = state.pipeline.find((n) => n.uid === state.pendingDeleteUid);
    if (!target) {
      state.pendingDeleteUid = null;
      renderDeleteZone();
      return;
    }

    els.deleteZone.classList.add("is-confirming");
    els.deleteIdleView.hidden = true;
    els.deleteConfirmBox.hidden = false;
    els.deleteConfirmText.textContent = `¿Eliminar "${target.name}" de la línea de pipeline?`;
  }

  function renderWarehouse() {
    els.warehouseList.innerHTML = "";

    state.warehouse.forEach((item) => {
      const card = document.createElement("div");
      card.className = "warehouse-item";
      if (item.origin === "chat") card.classList.add("is-from-chat");
      if (state.editTarget && state.editTarget.type === "warehouse" && state.editTarget.id === item.id) {
        card.classList.add("is-selected");
      }

      card.draggable = true;
      card.dataset.templateId = item.id;
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute("aria-label", `${item.name}, rol ${item.role}, capacidad ${formatEvs(item.capacity)}. Arrastra a la línea o haz clic para configurar.`);

      const badgeHtml = item.origin === "chat" ? `<span class="origin-badge">Chat</span>` : "";

      card.innerHTML = `
        <div class="warehouse-meta">
          <span class="drag-grip" aria-hidden="true">⋮⋮</span>
          <div class="warehouse-text">
            <div class="warehouse-name-row">
              <span class="warehouse-name">${escapeHtml(item.name)}</span>
              ${badgeHtml}
            </div>
            <span class="warehouse-role">${escapeHtml(item.role)}</span>
          </div>
        </div>
        <span class="warehouse-capacity">${formatEvs(item.capacity)}</span>
      `;

      card.addEventListener("dragstart", (event) => {
        startDrag(event, { source: "warehouse", id: item.id }, card);
      });
      card.addEventListener("dragend", endDrag);

      card.addEventListener("click", () => {
        openEditForm("warehouse", item.id);
      });

      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openEditForm("warehouse", item.id);
        }
      });

      els.warehouseList.appendChild(card);
    });
  }

  function renderChatVisibility() {
    els.chatOverlay.hidden = !state.chatOpen;
    els.workspaceMinimized.hidden = state.chatOpen;
    els.toggleChatBtn.textContent = state.chatOpen ? "Ocultar chat" : "Mostrar chat";
    els.toggleChatBtn.setAttribute("aria-expanded", String(state.chatOpen));
  }

  /* ------------------------------------------------------------------------
     Drag & Drop (Almacén -> Línea, Reordenar Línea, Línea -> Eliminar)
     ------------------------------------------------------------------------ */

  function startDrag(event, payload, element) {
    state.dragState = payload;
    state.dropIndex = null;

    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = payload.source === "pipeline" ? "move" : "copy";
      event.dataTransfer.setData("text/plain", JSON.stringify(payload));
    }

    requestAnimationFrame(() => {
      if (element) element.classList.add("is-dragging");
    });
  }

  function endDrag() {
    state.dragState = null;
    state.dropIndex = null;
    removeDropIndicator();
    document.querySelectorAll(".is-dragging").forEach((el) => el.classList.remove("is-dragging"));
    els.pipelineTrack.classList.remove("is-drag-over");
    els.deleteZone.classList.remove("is-drag-over");
  }

  function computePipelineDropIndex(clientY) {
    const nodes = Array.from(els.pipelineList.querySelectorAll(".pipeline-node"));
    if (nodes.length === 0) return 0;

    for (let i = 0; i < nodes.length; i += 1) {
      const rect = nodes[i].getBoundingClientRect();
      const midpoint = rect.top + rect.height / 2;
      if (clientY < midpoint) {
        return i;
      }
    }
    return nodes.length;
  }

  function addWarehouseItemToPipeline(templateId, insertIndex) {
    const tpl = state.warehouse.find((item) => item.id === templateId);
    if (!tpl) return;

    resetStressResults();

    const newNode = {
      uid: `node-${nextUid++}`,
      templateId: tpl.id,
      name: tpl.name,
      role: tpl.role,
      capacity: tpl.capacity,
      status: null
    };

    const index = typeof insertIndex === "number" ? insertIndex : state.pipeline.length;
    state.pipeline.splice(index, 0, newNode);
    renderPipeline();
  }

  function reorderPipelineNode(nodeUid, rawTargetIndex) {
    const fromIndex = state.pipeline.findIndex((n) => n.uid === nodeUid);
    if (fromIndex === -1) return;

    let targetIndex = rawTargetIndex;
    if (fromIndex < targetIndex) {
      targetIndex -= 1;
    }
    if (fromIndex === targetIndex) return;

    resetStressResults();
    const [moved] = state.pipeline.splice(fromIndex, 1);
    state.pipeline.splice(targetIndex, 0, moved);
    renderPipeline();
  }

  function getPayloadFromEvent(event) {
    if (state.dragState) return state.dragState;
    if (!event.dataTransfer) return null;
    try {
      const raw = event.dataTransfer.getData("text/plain");
      return raw ? JSON.parse(raw) : null;
    } catch (_err) {
      return null;
    }
  }

  function setupDragZones() {
    // Zona 1: Línea de Pipeline
    els.pipelineTrack.addEventListener("dragover", (event) => {
      const payload = state.dragState;
      if (!payload) return;

      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = payload.source === "pipeline" ? "move" : "copy";
      }

      els.pipelineTrack.classList.add("is-drag-over");
      const nextIndex = computePipelineDropIndex(event.clientY);
      if (nextIndex !== state.dropIndex) {
        state.dropIndex = nextIndex;
        updateDropIndicator(nextIndex);
      }
    });

    els.pipelineTrack.addEventListener("dragleave", (event) => {
      if (!els.pipelineTrack.contains(event.relatedTarget)) {
        els.pipelineTrack.classList.remove("is-drag-over");
        if (state.dropIndex !== null) {
          state.dropIndex = null;
          removeDropIndicator();
        }
      }
    });

    els.pipelineTrack.addEventListener("drop", (event) => {
      event.preventDefault();
      const payload = getPayloadFromEvent(event);
      const dropAt = state.dropIndex !== null ? state.dropIndex : computePipelineDropIndex(event.clientY);

      els.pipelineTrack.classList.remove("is-drag-over");
      removeDropIndicator();
      state.dropIndex = null;
      state.dragState = null;

      if (!payload) {
        renderPipeline();
        return;
      }

      if (payload.source === "warehouse") {
        addWarehouseItemToPipeline(payload.id, dropAt);
      } else if (payload.source === "pipeline") {
        reorderPipelineNode(payload.id, dropAt);
      }
    });

    // Zona 2: Zona de Eliminación con Confirmación
    els.deleteZone.addEventListener("dragover", (event) => {
      const payload = state.dragState;
      if (!payload || payload.source !== "pipeline") return;

      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "move";
      }
      els.deleteZone.classList.add("is-drag-over");
      if (!state.pendingDeleteUid) {
        els.deleteHelperText.textContent = "Suelta para confirmar la eliminación";
      }
    });

    els.deleteZone.addEventListener("dragleave", (event) => {
      if (!els.deleteZone.contains(event.relatedTarget)) {
        els.deleteZone.classList.remove("is-drag-over");
        if (!state.pendingDeleteUid) {
          els.deleteHelperText.textContent = "Arrastra aquí un componente de la línea";
        }
      }
    });

    els.deleteZone.addEventListener("drop", (event) => {
      event.preventDefault();
      const payload = getPayloadFromEvent(event);

      els.deleteZone.classList.remove("is-drag-over");
      state.dragState = null;
      state.dropIndex = null;

      if (!payload || payload.source !== "pipeline") {
        renderPipeline();
        return;
      }

      state.pendingDeleteUid = payload.id;
      renderPipeline();
      renderDeleteZone();
      els.confirmDeleteBtn.focus();
    });

    els.confirmDeleteBtn.addEventListener("click", () => {
      if (!state.pendingDeleteUid) return;
      const targetUid = state.pendingDeleteUid;
      const removed = state.pipeline.find((n) => n.uid === targetUid);

      state.pipeline = state.pipeline.filter((n) => n.uid !== targetUid);
      state.pendingDeleteUid = null;

      if (state.editTarget && state.editTarget.type === "pipeline" && state.editTarget.id === targetUid) {
        closeComponentForm();
      }

      resetStressResults();
      renderPipeline();
      renderDeleteZone();

      if (removed) {
        showStressMessage(`Componente "${removed.name}" eliminado de la línea.`, "summary-info");
      }
    });

    els.cancelDeleteBtn.addEventListener("click", () => {
      state.pendingDeleteUid = null;
      renderPipeline();
      renderDeleteZone();
    });
  }

  /* ------------------------------------------------------------------------
     Prueba de Estrés ev/s con Animación de Flujo y Evaluación Verde / Rojo
     ------------------------------------------------------------------------ */

  function showStressMessage(text, toneClass) {
    els.stressSummary.hidden = false;
    els.stressSummary.className = `stress-summary ${toneClass}`;
    els.stressSummary.textContent = text;
  }

  function runStressTest() {
    clearStressTimers();

    if (state.pipeline.length === 0) {
      showStressMessage("Arrastra al menos un componente a la línea para ejecutar la prueba.", "summary-info");
      return;
    }

    const currentLoad = state.loadEvs;
    state.lastTestedLoad = currentLoad;
    state.stressRunning = true;

    // Reiniciar estado visual de nodos antes de recorrer el flujo
    state.pipeline.forEach((node) => {
      node.status = null;
    });
    renderPipeline();

    showStressMessage(`Evaluando flujo a ${formatEvs(currentLoad)}...`, "summary-info");

    const reduced = prefersReducedMotion();
    if (reduced) {
      state.pipeline.forEach((node) => {
        node.status = node.capacity >= currentLoad ? "pass" : "fail";
      });
      state.stressRunning = false;
      renderPipeline();
      renderStressSummary(currentLoad);
      return;
    }

    els.pipelineTrack.classList.add("is-stress-running");
    const stepDelay = 320;
    const evalDelay = 160;

    state.pipeline.forEach((node, index) => {
      const startAt = index * stepDelay;

      const tStart = setTimeout(() => {
        // Animar conector anterior si aplica
        if (index > 0) {
          const prevConnector = els.pipelineList.querySelector(
            `.pipeline-connector[data-connector-index="${index - 1}"]`
          );
          if (prevConnector) {
            prevConnector.classList.add("is-flowing");
          }
        }

        // Posicionar paquete de flujo sobre el nodo actual
        const nodeEl = els.pipelineList.querySelector(`.pipeline-node[data-node-uid="${node.uid}"]`);
        if (nodeEl) {
          const trackRect = els.pipelineTrack.getBoundingClientRect();
          const nodeRect = nodeEl.getBoundingClientRect();
          const centerTop = nodeRect.top - trackRect.top + nodeRect.height / 2 - 6;
          els.flowPacket.hidden = false;
          els.flowPacket.style.top = `${Math.max(4, centerTop)}px`;
          nodeEl.classList.add("is-evaluating");
        }
      }, startAt);

      const tEval = setTimeout(() => {
        const passed = node.capacity >= currentLoad;
        node.status = passed ? "pass" : "fail";

        const nodeEl = els.pipelineList.querySelector(`.pipeline-node[data-node-uid="${node.uid}"]`);
        if (nodeEl) {
          nodeEl.classList.remove("is-evaluating");
          nodeEl.classList.add(passed ? "status-pass" : "status-fail");

          const bottomRow = nodeEl.querySelector(".node-bottom-row");
          if (bottomRow) {
            const existing = bottomRow.querySelector(".status-badge");
            if (existing) existing.remove();
            const badge = document.createElement("span");
            badge.className = `status-badge ${passed ? "badge-pass" : "badge-fail"}`;
            badge.textContent = passed ? "✓ Soporta" : "✕ Sobrecarga";
            bottomRow.appendChild(badge);
          }
        }

        const outConnector = els.pipelineList.querySelector(
          `.pipeline-connector[data-connector-index="${index}"]`
        );
        if (outConnector) {
          outConnector.classList.remove("connector-pass", "connector-fail");
          outConnector.classList.add(passed ? "connector-pass" : "connector-fail");
        }

        if (index === state.pipeline.length - 1) {
          const tFinish = setTimeout(() => {
            els.flowPacket.hidden = true;
            els.pipelineTrack.classList.remove("is-stress-running");
            state.stressRunning = false;
            renderStressSummary(currentLoad);
          }, 220);
          state.stressTimers.push(tFinish);
        }
      }, startAt + evalDelay);

      state.stressTimers.push(tStart, tEval);
    });
  }

  function renderStressSummary(testedLoad) {
    const total = state.pipeline.length;
    const passedCount = state.pipeline.filter((n) => n.status === "pass").length;
    const failedCount = total - passedCount;

    if (failedCount === 0) {
      showStressMessage(
        `✓ Aprobado a ${formatEvs(testedLoad)}: ${passedCount}/${total} componentes soportan la carga.`,
        "summary-pass"
      );
    } else {
      showStressMessage(
        `✕ Sobrecarga a ${formatEvs(testedLoad)}: ${passedCount} soportan · ${failedCount} en sobrecarga.`,
        "summary-fail"
      );
    }
  }

  /* ------------------------------------------------------------------------
     Definición y Edición de Componentes en el Chat
     ------------------------------------------------------------------------ */

  function ensureChatOpen() {
    if (!state.chatOpen) {
      state.chatOpen = true;
      renderChatVisibility();
    }
  }

  function triggerFormHighlight() {
    els.componentFormPanel.classList.remove("is-highlighted");
    void els.componentFormPanel.offsetWidth;
    els.componentFormPanel.classList.add("is-highlighted");
  }

  function openCreateForm(prefill) {
    ensureChatOpen();
    state.formOpen = true;
    state.editTarget = null;

    els.componentFormPanel.hidden = false;
    els.formModeBadge.textContent = "Nuevo componente";
    els.formModeBadge.classList.remove("is-editing");
    els.compSubmitBtn.textContent = "Crear componente";
    els.compFormError.hidden = true;

    els.compName.value = prefill && prefill.name ? prefill.name : "";
    els.compRole.value = prefill && prefill.role ? prefill.role : "";
    els.compCapacity.value = prefill && prefill.capacity ? String(prefill.capacity) : "";

    renderPipeline();
    renderWarehouse();
    triggerFormHighlight();

    if (prefill && prefill.name && !prefill.capacity) {
      els.compCapacity.focus();
    } else {
      els.compName.focus();
    }
  }

  function openEditForm(type, id) {
    const item =
      type === "pipeline"
        ? state.pipeline.find((n) => n.uid === id)
        : state.warehouse.find((w) => w.id === id);

    if (!item) return;

    ensureChatOpen();
    state.formOpen = true;
    state.editTarget = { type, id };

    els.componentFormPanel.hidden = false;
    els.formModeBadge.textContent =
      type === "pipeline"
        ? `Editando en línea: ${item.name}`
        : `Editando almacén: ${item.name}`;
    els.formModeBadge.classList.add("is-editing");
    els.compSubmitBtn.textContent = "Guardar cambios";
    els.compFormError.hidden = true;

    els.compName.value = item.name;
    els.compRole.value = item.role;
    els.compCapacity.value = String(item.capacity);

    renderPipeline();
    renderWarehouse();
    triggerFormHighlight();
    els.compName.focus();
    els.compName.select();
  }

  function closeComponentForm() {
    state.formOpen = false;
    state.editTarget = null;
    els.componentFormPanel.hidden = true;
    els.compFormError.hidden = true;
    renderPipeline();
    renderWarehouse();
  }

  function createWarehouseComponent({ name, role, capacity, fromText }) {
    const newItem = {
      id: `tpl-chat-${nextUid++}`,
      name,
      role,
      capacity,
      origin: "chat"
    };

    state.warehouse.unshift(newItem);
    renderWarehouse();

    appendChatMessage({
      sender: "user",
      label: "Tú",
      htmlContent: `<p>${escapeHtml(
        fromText || `Definir componente "${name}" con rol "${role}" y capacidad máxima de ${formatEvs(capacity)}.`
      )}</p>`
    });

    appendChatMessage({
      sender: "assistant",
      label: "Asistente",
      htmlContent: `
        <p>
          Componente <strong>${escapeHtml(name)}</strong> creado y disponible en el panel izquierdo. Arrástralo a la línea de pipeline para probarlo con el slider de <strong>ev/s</strong>:
        </p>
        ${buildChatComponentCardHtml(newItem)}
      `
    });

    return newItem;
  }

  function handleComponentFormSubmit(event) {
    event.preventDefault();

    const name = els.compName.value.trim();
    const role = els.compRole.value.trim() || "Procesamiento";
    const capacity = parseInt(els.compCapacity.value, 10);

    if (!name) {
      els.compFormError.textContent = "Ingresa un nombre para el componente.";
      els.compFormError.hidden = false;
      els.compName.focus();
      return;
    }

    if (!Number.isFinite(capacity) || capacity < 500 || capacity > 100000) {
      els.compFormError.textContent = "Ingresa una capacidad válida entre 500 y 100,000 ev/s.";
      els.compFormError.hidden = false;
      els.compCapacity.focus();
      return;
    }

    els.compFormError.hidden = true;

    if (!state.editTarget) {
      createWarehouseComponent({ name, role, capacity });
      closeComponentForm();
      return;
    }

    if (state.editTarget.type === "pipeline") {
      const node = state.pipeline.find((n) => n.uid === state.editTarget.id);
      if (node) {
        const previousName = node.name;
        node.name = name;
        node.role = role;
        node.capacity = capacity;
        resetStressResults();
        renderPipeline();

        appendChatMessage({
          sender: "user",
          label: "Tú",
          htmlContent: `<p>Actualizar etapa "${escapeHtml(previousName)}" en la línea a <strong>${escapeHtml(name)}</strong> (${escapeHtml(role)} · ${formatEvs(capacity)}).</p>`
        });

        appendChatMessage({
          sender: "assistant",
          label: "Asistente",
          htmlContent: `<p>Listo. Actualicé <strong>${escapeHtml(name)}</strong> en la línea de pipeline con una capacidad de <strong>${formatEvs(capacity)}</strong>. Ejecuta la prueba de estrés para validar el cambio.</p>`
        });
      }
      closeComponentForm();
      return;
    }

    if (state.editTarget.type === "warehouse") {
      const item = state.warehouse.find((w) => w.id === state.editTarget.id);
      if (item) {
        const previousName = item.name;
        item.name = name;
        item.role = role;
        item.capacity = capacity;
        renderWarehouse();

        appendChatMessage({
          sender: "user",
          label: "Tú",
          htmlContent: `<p>Configurar "${escapeHtml(previousName)}" del almacén como <strong>${escapeHtml(name)}</strong> (${escapeHtml(role)} · ${formatEvs(capacity)}).</p>`
        });

        appendChatMessage({
          sender: "assistant",
          label: "Asistente",
          htmlContent: `
            <p>Actualicé <strong>${escapeHtml(name)}</strong> en el almacén con capacidad de <strong>${formatEvs(capacity)}</strong>:</p>
            ${buildChatComponentCardHtml(item)}
          `
        });
      }
      closeComponentForm();
    }
  }

  /* ------------------------------------------------------------------------
     Parser Conversacional Ligero en el Chat
     ------------------------------------------------------------------------ */

  function parseNaturalComponentText(text) {
    // Detectar capacidad en ev/s (soporta "15000", "15,000", "15.000", "15k")
    let capacity = null;
    const capMatch = text.match(/(\d+(?:[.,]\d{3})+|\d+(?:\.\d+)?)\s*(k)?\s*(?:ev\/s|evs|eventos)/i)
      || text.match(/(\d{4,6})\b/);

    if (capMatch) {
      let rawNum = capMatch[1];
      if (capMatch[2]) {
        capacity = Math.round(parseFloat(rawNum.replace(",", ".")) * 1000);
      } else {
        capacity = parseInt(rawNum.replace(/[.,]/g, ""), 10);
      }
    }

    // Detectar rol si aparece explícitamente o por palabra clave
    let role = null;
    const explicitRole = text.match(/rol(?:\s+de)?\s*:?\s*([a-záéíóúñ\s/]{3,28}?)(?:,|\bcon\b|\by\b|\d|$)/i);
    if (explicitRole) {
      role = explicitRole[1].trim();
    } else if (/ingesta|gateway|collector/i.test(text)) {
      role = "Ingesta";
    } else if (/cola|kafka|buffer|broker|queue/i.test(text)) {
      role = "Buffer / Cola";
    } else if (/procesa|stream|flink|spark|filtro|motor/i.test(text)) {
      role = "Procesamiento";
    } else if (/almac|storage|base|db|lake|warehouse|batch/i.test(text)) {
      role = "Almacenamiento";
    }

    // Extraer posible nombre limpiando verbos y datos de rol/capacidad
    let candidateName = text
      .replace(/^(?:crea|crear|define|definir|agrega|agregar|añade|añadir|nuevo)\s+(?:un\s+|una\s+)?(?:componente\s+)?/i, "")
      .replace(/(?:\bcon\s+)?rol(?:\s+de)?\s*:?\s*[a-záéíóúñ\s/]+?(?=,|\bcon\b|\by\b|\d|$)/i, "")
      .replace(/(?:con\s+)?(?:capacidad\s+(?:m[aá]xima\s+)?(?:de\s+)?)?(\d+(?:[.,]\d{3})+|\d+(?:\.\d+)?)\s*k?\s*(?:ev\/s|evs|eventos)?/gi, "")
      .replace(/[,:;-]+/g, " ")
      .replace(/\s+/g, " ")
      .replace(/\b(?:con|de|para|y)\s*$/i, "")
      .trim();

    if (candidateName.length > 42) {
      candidateName = candidateName.slice(0, 42).trim();
    }

    return {
      name: candidateName || null,
      role: role || "Procesamiento",
      capacity: capacity && capacity >= 500 && capacity <= 100000 ? capacity : null
    };
  }

  function handleChatSubmit(event) {
    event.preventDefault();
    const message = els.chatInput.value.trim();
    if (!message) return;

    els.chatInput.value = "";
    const parsed = parseNaturalComponentText(message);

    if (parsed.name && parsed.capacity) {
      createWarehouseComponent({
        name: parsed.name,
        role: parsed.role,
        capacity: parsed.capacity,
        fromText: message
      });
      return;
    }

    appendChatMessage({
      sender: "user",
      label: "Tú",
      htmlContent: `<p>${escapeHtml(message)}</p>`
    });

    appendChatMessage({
      sender: "assistant",
      label: "Asistente",
      htmlContent: `
        <p>
          Abrí el formulario de definición para completar el <strong>nombre</strong>, <strong>rol</strong> y <strong>capacidad máxima en ev/s</strong> del componente y dejarlo listo en el panel izquierdo.
        </p>
      `
    });

    openCreateForm({
      name: parsed.name || "",
      role: parsed.role || "",
      capacity: parsed.capacity || ""
    });
  }

  /* ------------------------------------------------------------------------
     Eventos Generales e Inicialización
     ------------------------------------------------------------------------ */

  function bindEvents() {
    // Slider ev/s
    els.loadSlider.addEventListener("input", () => {
      state.loadEvs = parseInt(els.loadSlider.value, 10);
      renderLoadControl();

      if (state.lastTestedLoad !== null && state.lastTestedLoad !== state.loadEvs && !state.stressRunning) {
        showStressMessage(
          `Carga cambiada a ${formatEvs(state.loadEvs)}. Pulsa "Ejecutar prueba de estrés" para reevaluar.`,
          "summary-info"
        );
      }
    });

    // Botón Ejecutar prueba de estrés
    els.runStressBtn.addEventListener("click", runStressTest);

    // Botones para abrir definición de componente y mostrar/ocultar chat
    els.defineComponentBtn.addEventListener("click", () => openCreateForm());
    els.warehouseDefineBtn.addEventListener("click", () => openCreateForm());

    els.toggleChatBtn.addEventListener("click", () => {
      state.chatOpen = !state.chatOpen;
      renderChatVisibility();
    });

    els.reopenChatBtn.addEventListener("click", () => {
      state.chatOpen = true;
      renderChatVisibility();
      els.chatInput.focus();
    });

    // Formulario de componente
    els.componentForm.addEventListener("submit", handleComponentFormSubmit);
    els.compCancelBtn.addEventListener("click", closeComponentForm);
    els.closeFormBtn.addEventListener("click", closeComponentForm);

    // Chat libre
    els.chatForm.addEventListener("submit", handleChatSubmit);

    // Escape cancela eliminación pendiente o formulario activo
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (state.pendingDeleteUid) {
        state.pendingDeleteUid = null;
        renderPipeline();
        renderDeleteZone();
      } else if (state.formOpen) {
        closeComponentForm();
      }
    });
  }

  function init() {
    renderLoadControl();
    renderPipeline();
    renderDeleteZone();
    renderWarehouse();
    renderChatVisibility();
    renderInitialConversation();
    setupDragZones();
    bindEvents();
  }

  init();
})();
