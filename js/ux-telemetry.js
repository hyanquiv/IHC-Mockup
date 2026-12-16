/**
 * DATAFORGE — Módulo de Evaluación Empírica de Usabilidad (UX Telemetry & Eye-Tracking)
 *
 * Librerías locales utilizadas (js/vendor/):
 *  - WebGazer.js (brownhci/WebGazer) — Estimación de mirada vía webcam + calibración de 5 puntos
 *  - heatmap.js (pa7/heatmap.js)     — Generación de mapa de calor sobre la interfaz
 *  - JSZip (Stuk/jszip)              — Empaquetado automático en .zip con marca temporal
 *  - html2canvas                     — Captura fiel de la interfaz base para PNGs superpuestos
 *
 * Activación:
 *  - Automática cuando la URL incluye ?eval=1 (por defecto desde run_demo.py / .bat / .sh)
 *  - Manual mediante atajo de teclado oculto Alt+E
 *
 * Regla de oro:
 *  - Cero recolección (0.0s, 0 acciones, 0 puntos, 0 muestras) antes de pulsar "Empezar".
 */
(function initDataforgeUxTelemetry() {
  'use strict';

  const FIXATION_RADIUS_PX = 110;
  const FIXATION_MIN_MS = 650;
  const SCANPATH_MAX_POINTS = 16;
  const SCANPATH_MIN_DRAW_DIST_PX = 38;
  const GAZE_SAMPLE_INTERVAL_MS = 55;
  const CURSOR_SAMPLE_INTERVAL_MS = 75;
  const DWELL_TICK_MS = 180;
  const CALIB_CLICKS_REQUIRED = 2;

  const CALIB_POINTS_DEF = [
    { id: 'tl', label: '1', aria: 'Punto de calibración superior izquierdo' },
    { id: 'tr', label: '2', aria: 'Punto de calibración superior derecho' },
    { id: 'c',  label: '3', aria: 'Punto de calibración central' },
    { id: 'bl', label: '4', aria: 'Punto de calibración inferior izquierdo' },
    { id: 'br', label: '5', aria: 'Punto de calibración inferior derecho' }
  ];

  const TASK_META = {
    T1: {
      code: 'T1',
      shortLabel: 'Arquitectura inicial',
      label: 'Tarea 1: Estructurar una arquitectura inicial de flujo de datos',
      color: '#38bdf8',
      stroke: '#0284c7'
    },
    T2: {
      code: 'T2',
      shortLabel: 'Refinamiento',
      label: 'Tarea 2: Refinar un componente específico de un diseño arquitectónico previo',
      color: '#fb923c',
      stroke: '#c2410c'
    }
  };

  const HTA_SUBTASKS = [
    { code: '1.1', task: 'T1', csvCol: 'T1_1_1_seg', label: '1.1 Descomponer el problema inicial' },
    { code: '1.2', task: 'T1', csvCol: 'T1_1_2_seg', label: '1.2 Definir un componente de la arquitectura' },
    { code: '1.3', task: 'T1', csvCol: 'T1_1_3_seg', label: '1.3 Conectar los componentes de la arquitectura' },
    { code: '1.4', task: 'T1', csvCol: 'T1_1_4_seg', label: '1.4 Consolidar el diseño arquitectónico final' },
    { code: '2.1', task: 'T2', csvCol: 'T2_2_1_seg', label: '2.1 Aislar el componente bajo revisión' },
    { code: '2.2', task: 'T2', csvCol: 'T2_2_2_seg', label: '2.2 Probar el límite operativo del componente' },
    { code: '2.3', task: 'T2', csvCol: 'T2_2_3_seg', label: '2.3 Ajustar la configuración del componente en forma directa' },
    { code: '2.4', task: 'T2', csvCol: 'T2_2_4_seg', label: '2.4 Confirmar la integración del ajuste en el diseño' }
  ];

  // Catálogo oficial completo (75 nodos) extraído exactamente de docs/HTA_DATAFORGE_arbol.html
  const HTA_TREE_NODES = [
    { codigo_hta: '0', nivel: 0, tarea_principal: 'T1+T2', nombre_item: 'Diseñar y refinar una arquitectura de flujo de datos', tipo_ejecucion: 'interaccion_directa', isLeaf: false },

    // ==================== TAREA 1 ====================
    { codigo_hta: '1', nivel: 1, tarea_principal: 'T1', nombre_item: 'Estructurar una arquitectura inicial de flujo de datos', tipo_ejecucion: 'interaccion_directa', isLeaf: false },

    // 1.1
    { codigo_hta: '1.1', nivel: 2, tarea_principal: 'T1', nombre_item: 'Descomponer el problema inicial', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '1.1.1', nivel: 3, tarea_principal: 'T1', nombre_item: 'Leer el enunciado completo del proyecto', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '1.1.2', nivel: 3, tarea_principal: 'T1', nombre_item: 'Extraer las necesidades funcionales del enunciado', tipo_ejecucion: 'automatizado_sistema', isLeaf: false },
    { codigo_hta: '1.1.2.1', nivel: 4, tarea_principal: 'T1', nombre_item: 'Subrayar las fuentes de datos de origen', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '1.1.2.2', nivel: 4, tarea_principal: 'T1', nombre_item: 'Listar los tipos de procesamiento sobre los datos', tipo_ejecucion: 'automatizado_sistema', isLeaf: false },
    { codigo_hta: '1.1.2.2.1', nivel: 5, tarea_principal: 'T1', nombre_item: 'Anotar las necesidades de respuesta inmediata', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '1.1.2.2.2', nivel: 5, tarea_principal: 'T1', nombre_item: 'Anotar las necesidades de procesamiento histórico', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '1.1.2.3', nivel: 4, tarea_principal: 'T1', nombre_item: 'Anotar las necesidades de almacenamiento persistente', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '1.1.2.4', nivel: 4, tarea_principal: 'T1', nombre_item: 'Listar los resultados finales del sistema', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '1.1.3', nivel: 3, tarea_principal: 'T1', nombre_item: 'Agrupar las restricciones del proyecto', tipo_ejecucion: 'automatizado_sistema', isLeaf: false },
    { codigo_hta: '1.1.3.1', nivel: 4, tarea_principal: 'T1', nombre_item: 'Anotar los límites técnicos y de recursos', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '1.1.3.2', nivel: 4, tarea_principal: 'T1', nombre_item: 'Listar los criterios obligatorios de evaluación', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },

    // 1.2
    { codigo_hta: '1.2', nivel: 2, tarea_principal: 'T1', nombre_item: 'Definir un componente de la arquitectura', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '1.2.1', nivel: 3, tarea_principal: 'T1', nombre_item: 'Redactar una instrucción precisa para la etapa actual', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '1.2.1.1', nivel: 4, tarea_principal: 'T1', nombre_item: 'Elegir una necesidad pendiente de la lista de 1.1.2', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '1.2.1.2', nivel: 4, tarea_principal: 'T1', nombre_item: 'Sintetizar en una frase el propósito del componente', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '1.2.1.3', nivel: 4, tarea_principal: 'T1', nombre_item: 'Incluir las restricciones de 1.1.3 en la misma instrucción', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '1.2.2', nivel: 3, tarea_principal: 'T1', nombre_item: 'Revisar la propuesta conceptual del componente', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '1.2.2.1', nivel: 4, tarea_principal: 'T1', nombre_item: 'Leer la función principal del componente', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '1.2.2.2', nivel: 4, tarea_principal: 'T1', nombre_item: 'Cotejar sus datos de entrada frente a la etapa anterior', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '1.2.2.3', nivel: 4, tarea_principal: 'T1', nombre_item: 'Cotejar sus datos de salida frente a la necesidad de 1.2.1.1', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '1.2.2.4', nivel: 4, tarea_principal: 'T1', nombre_item: 'Consultar definiciones de términos técnicos desconocidos', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '1.2.3', nivel: 3, tarea_principal: 'T1', nombre_item: 'Decidir la incorporación del componente', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '1.2.3.1', nivel: 4, tarea_principal: 'T1', nombre_item: 'Aprobar la inclusión del componente en la arquitectura', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '1.2.3.2', nivel: 4, tarea_principal: 'T1', nombre_item: 'Precisar la instrucción actual con el requisito pendiente', tipo_ejecucion: 'interaccion_directa', isLeaf: true },

    // 1.3
    { codigo_hta: '1.3', nivel: 2, tarea_principal: 'T1', nombre_item: 'Conectar los componentes de la arquitectura', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '1.3.1', nivel: 3, tarea_principal: 'T1', nombre_item: 'Trazar el flujo de datos entre dos componentes', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '1.3.1.1', nivel: 4, tarea_principal: 'T1', nombre_item: 'Emparejar la salida de un componente con la entrada del siguiente', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '1.3.1.2', nivel: 4, tarea_principal: 'T1', nombre_item: 'Bifurcar el recorrido ante objetivos paralelos', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '1.3.2', nivel: 3, tarea_principal: 'T1', nombre_item: 'Cotejar la coherencia lógica del enlace', tipo_ejecucion: 'automatizado_sistema', isLeaf: false },
    { codigo_hta: '1.3.2.1', nivel: 4, tarea_principal: 'T1', nombre_item: 'Contrastar el orden secuencial entre origen y destino', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '1.3.2.2', nivel: 4, tarea_principal: 'T1', nombre_item: 'Descartar enlaces incompatibles entre etapas', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '1.3.3', nivel: 3, tarea_principal: 'T1', nombre_item: 'Recorrer la secuencia completa desde el origen hasta las salidas', tipo_ejecucion: 'automatizado_sistema', isLeaf: false },
    { codigo_hta: '1.3.3.1', nivel: 4, tarea_principal: 'T1', nombre_item: 'Localizar componentes aislados sin conexión', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '1.3.3.2', nivel: 4, tarea_principal: 'T1', nombre_item: 'Ordenar la disposición visual de la arquitectura', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },

    // 1.4
    { codigo_hta: '1.4', nivel: 2, tarea_principal: 'T1', nombre_item: 'Consolidar el diseño arquitectónico final', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '1.4.1', nivel: 3, tarea_principal: 'T1', nombre_item: 'Cotejar la arquitectura completa frente al problema inicial', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '1.4.1.1', nivel: 4, tarea_principal: 'T1', nombre_item: 'Tachar cada necesidad de 1.1.2 ya presente en el diseño', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '1.4.1.2', nivel: 4, tarea_principal: 'T1', nombre_item: 'Contar las etapas con aprobación frente al total de necesidades', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '1.4.2', nivel: 3, tarea_principal: 'T1', nombre_item: 'Generar el diagrama visual de la arquitectura', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '1.4.3', nivel: 3, tarea_principal: 'T1', nombre_item: 'Recopilar la especificación técnica final para el equipo', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },

    // ==================== TAREA 2 ====================
    { codigo_hta: '2', nivel: 1, tarea_principal: 'T2', nombre_item: 'Refinar un componente específico de un diseño arquitectónico previo', tipo_ejecucion: 'interaccion_directa', isLeaf: false },

    // 2.1
    { codigo_hta: '2.1', nivel: 2, tarea_principal: 'T2', nombre_item: 'Aislar el componente bajo revisión', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '2.1.1', nivel: 3, tarea_principal: 'T2', nombre_item: 'Localizar el componente con observaciones dentro del diseño previo', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '2.1.2', nivel: 3, tarea_principal: 'T2', nombre_item: 'Leer la especificación vigente del componente', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '2.1.2.1', nivel: 4, tarea_principal: 'T2', nombre_item: 'Listar sus parámetros operativos actuales', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '2.1.2.2', nivel: 4, tarea_principal: 'T2', nombre_item: 'Leer el fragmento técnico de configuración de referencia', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '2.1.3', nivel: 3, tarea_principal: 'T2', nombre_item: 'Consultar la función de los parámetros desconocidos', tipo_ejecucion: 'interaccion_directa', isLeaf: true },

    // 2.2
    { codigo_hta: '2.2', nivel: 2, tarea_principal: 'T2', nombre_item: 'Probar el límite operativo del componente', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '2.2.1', nivel: 3, tarea_principal: 'T2', nombre_item: 'Fijar distintos niveles teóricos de carga de entrada', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '2.2.1.1', nivel: 4, tarea_principal: 'T2', nombre_item: 'Establecer un volumen de demanda moderada', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '2.2.1.2', nivel: 4, tarea_principal: 'T2', nombre_item: 'Establecer un volumen de demanda crítica', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '2.2.2', nivel: 3, tarea_principal: 'T2', nombre_item: 'Registrar las métricas resultantes bajo la carga actual', tipo_ejecucion: 'automatizado_sistema', isLeaf: false },
    { codigo_hta: '2.2.2.1', nivel: 4, tarea_principal: 'T2', nombre_item: 'Comparar el tiempo de respuesta frente al límite aceptable', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '2.2.2.2', nivel: 4, tarea_principal: 'T2', nombre_item: 'Estimar el consumo de capacidad y almacenamiento', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '2.2.3', nivel: 3, tarea_principal: 'T2', nombre_item: 'Anotar el cuello de botella principal del componente', tipo_ejecucion: 'interaccion_directa', isLeaf: true },

    // 2.3
    { codigo_hta: '2.3', nivel: 2, tarea_principal: 'T2', nombre_item: 'Ajustar la configuración del componente en forma directa', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '2.3.1', nivel: 3, tarea_principal: 'T2', nombre_item: 'Modificar parámetros operativos puntuales', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '2.3.1.1', nivel: 4, tarea_principal: 'T2', nombre_item: 'Escribir el parámetro técnico nuevo sobre la lista vigente', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '2.3.1.2', nivel: 4, tarea_principal: 'T2', nombre_item: 'Cotejar el cambio dentro del fragmento de configuración de referencia', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '2.3.2', nivel: 3, tarea_principal: 'T2', nombre_item: 'Redefinir el enfoque técnico del componente', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '2.3.2.1', nivel: 4, tarea_principal: 'T2', nombre_item: 'Seleccionar una alternativa técnica concreta para el problema', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '2.3.2.2', nivel: 4, tarea_principal: 'T2', nombre_item: 'Contrastar la formulación inicial frente a la especificación nueva', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '2.3.2.3', nivel: 4, tarea_principal: 'T2', nombre_item: 'Leer la justificación técnica del ajuste sobre el requerimiento original', tipo_ejecucion: 'interaccion_directa', isLeaf: true },

    // 2.4
    { codigo_hta: '2.4', nivel: 2, tarea_principal: 'T2', nombre_item: 'Confirmar la integración del ajuste en el diseño', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '2.4.1', nivel: 3, tarea_principal: 'T2', nombre_item: 'Cotejar el efecto del cambio sobre los componentes adyacentes', tipo_ejecucion: 'automatizado_sistema', isLeaf: false },
    { codigo_hta: '2.4.1.1', nivel: 4, tarea_principal: 'T2', nombre_item: 'Comparar la salida nueva con la entrada del componente posterior', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '2.4.1.2', nivel: 4, tarea_principal: 'T2', nombre_item: 'Comparar la entrada nueva con la salida del componente anterior', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '2.4.1.3', nivel: 4, tarea_principal: 'T2', nombre_item: 'Repetir la prueba de 2.2.1 sobre la configuración nueva', tipo_ejecucion: 'automatizado_sistema', isLeaf: true },
    { codigo_hta: '2.4.2', nivel: 3, tarea_principal: 'T2', nombre_item: 'Decidir la permanencia definitiva del cambio', tipo_ejecucion: 'interaccion_directa', isLeaf: false },
    { codigo_hta: '2.4.2.1', nivel: 4, tarea_principal: 'T2', nombre_item: 'Aprobar la versión nueva del componente', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '2.4.2.2', nivel: 4, tarea_principal: 'T2', nombre_item: 'Restaurar la configuración original ante resultados adversos', tipo_ejecucion: 'interaccion_directa', isLeaf: true },
    { codigo_hta: '2.4.3', nivel: 3, tarea_principal: 'T2', nombre_item: 'Actualizar la especificación y el diagrama del diseño', tipo_ejecucion: 'automatizado_sistema', isLeaf: true }
  ];

  const HTA_SUBTASK_MAP = HTA_SUBTASKS.reduce((acc, item) => {
    acc[item.code] = item;
    return acc;
  }, Object.create(null));

  const HTA_NODE_MAP = HTA_TREE_NODES.reduce((acc, node) => {
    acc[node.codigo_hta] = node;
    return acc;
  }, Object.create(null));

  const HTA_CHILDREN_MAP = (function buildHtaChildrenMap() {
    const map = Object.create(null);
    HTA_TREE_NODES.forEach((n) => { map[n.codigo_hta] = []; });
    HTA_TREE_NODES.forEach((n) => {
      if (n.codigo_hta === '0') return;
      const parts = n.codigo_hta.split('.');
      const parentCode = parts.length === 1 ? '0' : parts.slice(0, -1).join('.');
      if (map[parentCode]) map[parentCode].push(n.codigo_hta);
    });
    return map;
  })();

  const HTA_SUBTASK_DEFAULT_LEAF = {
    '1.1': '1.1.1',
    '1.2': '1.2.2.1',
    '1.3': '1.3.1.2',
    '1.4': '1.4.1.2',
    '2.1': '2.1.1',
    '2.2': '2.2.3',
    '2.3': '2.3.1.1',
    '2.4': '2.4.2.1'
  };

  function createEmptySubtaskDurations() {
    return {
      '1.1': 0, '1.2': 0, '1.3': 0, '1.4': 0,
      '2.1': 0, '2.2': 0, '2.3': 0, '2.4': 0
    };
  }

  function createEmptyHtaNodeStats() {
    const stats = Object.create(null);
    HTA_TREE_NODES.forEach((node) => {
      stats[node.codigo_hta] = {
        startMs: null,
        endMs: null,
        durationMs: 0,
        estado: 'pendiente',
        hits: 0
      };
    });
    return stats;
  }

  function getSubtaskFromHtaCode(code) {
    const s = String(code || '');
    const parts = s.split('.');
    if (parts.length >= 2) {
      const sub = `${parts[0]}.${parts[1]}`;
      if (HTA_SUBTASK_MAP[sub]) return sub;
    }
    return null;
  }

  function getHtaNodeName(code) {
    if (HTA_NODE_MAP[code]) return HTA_NODE_MAP[code].nombre_item;
    if (HTA_SUBTASK_MAP[code]) return HTA_SUBTASK_MAP[code].label;
    return String(code || '');
  }

  function getSubtaskLabel(code) {
    return HTA_SUBTASK_MAP[code] ? HTA_SUBTASK_MAP[code].label : String(code || '');
  }

  function pad2(n) {
    return String(Math.floor(Math.abs(n))).padStart(2, '0');
  }

  function formatClockMMSS(elapsedSec) {
    const total = Math.max(0, Math.floor(Number(elapsedSec) || 0));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${pad2(mins)}:${pad2(secs)}`;
  }

  function formatLocalTimestampFile(date) {
    const d = date instanceof Date ? date : new Date();
    return (
      `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}_` +
      `${pad2(d.getHours())}-${pad2(d.getMinutes())}-${pad2(d.getSeconds())}`
    );
  }

  function formatLocalIsoDisplay(date) {
    const d = date instanceof Date ? date : new Date();
    return (
      `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ` +
      `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
    );
  }

  function csvEscape(val) {
    const s = String(val === null || val === undefined ? '' : val);
    if (/[",\r\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function isTelemetryUiElement(el) {
    if (!el || !(el instanceof Element)) return false;
    return Boolean(el.closest('[data-ux-telemetry-ui="true"]'));
  }

  function resolveUiZone(x, y, explicitTarget) {
    let el = explicitTarget instanceof Element ? explicitTarget : null;
    if (!el && Number.isFinite(x) && Number.isFinite(y)) {
      try {
        el = document.elementFromPoint(x, y);
      } catch (_) {
        el = null;
      }
    }
    if (!el || isTelemetryUiElement(el)) return null;

    if (
      el.closest('#seed-consigna-img') ||
      el.closest('#btn-open-consigna-preview') ||
      el.closest('#seed-user-turn') ||
      el.closest('#modal-consigna-image') ||
      el.closest('#header-task-wrapper')
    ) {
      return 'Imagen Consigna';
    }

    if (el.closest('#artifact-load-selector') || el.closest('#header-collapsed-load-pill')) {
      return 'Control Carga';
    }
    if (el.closest('[data-action="select-milestone-strategy"]')) return 'Hito - Estrategias';
    if (el.closest('[data-action="evaluate-milestone-decision"]')) return 'Hito - Evaluar Decisión';
    if (el.closest('[data-action="restructure-milestone"]') || el.closest('[id^="feedback-diagnostic-"]')) return 'Hito - Reestructurar';
    if (el.closest('[data-action="set-companion-tab"]') || el.closest('.companion-tabs-bar')) return 'Tutor - Pestañas';
    if (el.closest('.milestone-switcher-rail')) return 'Selector Hitos';

    if (
      el.closest('#artifact-svg-host') ||
      el.closest('#modal-artifact-zoom') ||
      el.closest('#artifact-live-metrics') ||
      el.closest('#artifact-panel') ||
      el.closest('#btn-edge-artifact') ||
      el.closest('#btn-toggle-artifact-header')
    ) {
      return 'Artefacto Mapa';
    }

    if (
      el.closest('[data-action="fork-from-stage"]') ||
      el.closest('#fork-contextual-popover') ||
      el.closest('[data-action="adopt-stage-hypothesis"]') ||
      el.closest('[data-action="discard-stage-hypothesis"]') ||
      el.closest('[data-action="undo-adopt-hypothesis"]')
    ) {
      return 'Bifurcar';
    }

    if (el.closest('#modal-deliverable') || el.closest('#btn-open-deliverable')) return 'Modal Exportar';
    if (el.closest('#modal-stage-prompt') || el.closest('[data-action="open-stage-prompt"]')) return 'Prompt IA Etapa';
    if (el.closest('#modal-confirm-action')) return 'Modal Confirmación';

    if (el.closest('#app-top-header')) {
      if (el.closest('#btn-toggle-theme')) return 'Header - Tema';
      return 'Barra Superior';
    }

    if (el.closest('#chat-composer-footer')) {
      return 'Compositor Chat';
    }

    const stageHost = el.closest('[id^="stage-card-"], [data-stage-id]');
    if (stageHost) {
      const stId = stageHost.getAttribute('data-stage-id') ||
        (stageHost.id && stageHost.id.startsWith('stage-card-') ? stageHost.id.replace('stage-card-', '') : '');
      const prefix = stId ? `Etapa ${stId}` : 'Etapa';

      if (
        el.closest('[data-load-health-banner]') ||
        el.closest('[data-load-health-pill]') ||
        el.closest('[data-action="apply-optimal-fix"]')
      ) {
        return `${prefix} - Carga`;
      }
      if (el.closest('[data-split-col="hypothesis"]')) {
        if (el.closest('.split-code-scroll') || el.closest('.code-surface')) {
          return `${prefix} - Hipótesis Código`;
        }
        if (el.closest('.split-col-assumptions') || el.closest('[data-action="set-assumption-chip"]')) {
          return `${prefix} - Hipótesis Asunciones`;
        }
        return `${prefix} - Hipótesis`;
      }
      if (
        el.closest('[data-seq-step="4"]') ||
        el.closest('[data-verify-panel]') ||
        el.closest('[data-verify-bar]') ||
        el.closest('[data-action="verify-stage"]') ||
        el.closest('[data-action="sync-reverify"]') ||
        el.closest('[data-action="sync-all-dependents"]')
      ) {
        return `${prefix} - Verificar`;
      }
      if (
        el.closest('[data-seq-step="3"]') ||
        el.closest('.code-lines-container') ||
        el.closest('[data-manual-code]') ||
        el.closest('.code-surface') ||
        el.closest('[data-action="toggle-code-edit"]')
      ) {
        return `${prefix} - Código`;
      }
      if (
        el.closest('[data-seq-step="2"]') ||
        el.closest('[data-core-assumptions]') ||
        el.closest('[data-advanced-assumptions]') ||
        el.closest('[data-action="set-assumption-chip"]') ||
        el.closest('[data-action="toggle-advanced-assumptions"]') ||
        el.closest('[data-form="add-custom-assumption"]')
      ) {
        return `${prefix} - Asunciones`;
      }
      return `${prefix} - Cabecera`;
    }

    if (el.closest('#seed-ai-plan-turn') || el.closest('#chat-thread')) return 'Hilo de Conversación';
    return 'Interfaz General';
  }

  function isGenericZone(zone) {
    return !zone || zone === 'Interfaz General' || zone === 'Hilo de Conversación';
  }

  function computeScanpathRadius(duracionMs) {
    const d = Math.max(200, Number(duracionMs) || FIXATION_MIN_MS);
    const norm = Math.max(0, Math.min(1, Math.log1p((d - 200) / 450) / Math.log1p(4800 / 450)));
    // Diámetro 26 px a 44 px => radio 13 px a 22 px
    return Math.round((13 + norm * 9) * 10) / 10;
  }

  function mergeAdjacentSameAoiPoints(list) {
    if (!Array.isArray(list) || list.length <= 1) return list ? list.slice() : [];
    const merged = [list[0]];
    for (let i = 1; i < list.length; i++) {
      const prev = merged[merged.length - 1];
      const cur = list[i];
      if (prev.zona_ui && cur.zona_ui && prev.zona_ui === cur.zona_ui) {
        const w1 = Math.max(1, Number(prev.duracion_ms) || 1);
        const w2 = Math.max(1, Number(cur.duracion_ms) || 1);
        const totalDur = Math.round(w1 + w2);
        const prevClick = String(prev.tipo || '').includes('clic');
        const curClick = String(cur.tipo || '').includes('clic');
        prev.x = curClick && !prevClick
          ? Math.round(cur.x)
          : Math.round((prev.x * w1 + cur.x * w2) / (w1 + w2));
        prev.y = curClick && !prevClick
          ? Math.round(cur.y)
          : Math.round((prev.y * w1 + cur.y * w2) / (w1 + w2));
        prev.duracion_ms = totalDur;
        prev.timestamp_seg = Math.min(Number(prev.timestamp_seg) || 0, Number(cur.timestamp_seg) || 0);
        if (prevClick || curClick) {
          prev.tipo = prevClick && curClick ? 'clic' : 'fijacion+clic';
        }
      } else {
        merged.push(cur);
      }
    }
    return merged;
  }

  function compressScanpathPoints(points, maxPoints = SCANPATH_MAX_POINTS) {
    const cap = Math.max(1, Number(maxPoints) || SCANPATH_MAX_POINTS);
    if (!Array.isArray(points) || points.length === 0) return [];

    let list = points.map((p) => ({
      orden: p.orden,
      x: Math.round(p.x),
      y: Math.round(p.y),
      timestamp_seg: round2(p.timestamp_seg),
      duracion_ms: Math.max(180, Math.round(Number(p.duracion_ms) || FIXATION_MIN_MS)),
      tarea: p.tarea === 'T2' ? 'T2' : 'T1',
      subtarea_hta: p.subtarea_hta || '',
      zona_ui: p.zona_ui || 'Interfaz General',
      tipo: p.tipo || 'fijacion'
    }));

    list = mergeAdjacentSameAoiPoints(list);

    while (list.length > cap) {
      let removeIdx = -1;
      let lowestScore = Infinity;

      const startIdx = list.length > 2 ? 1 : 0;
      const endIdx = list.length > 2 ? list.length - 2 : list.length - 1;

      for (let i = startIdx; i <= endIdx; i++) {
        const pt = list[i];
        const dur = Number(pt.duracion_ms) || 0;
        // Menor duración primero; leve preferencia a conservar clics explícitos ante empate
        const isClick = String(pt.tipo || '').includes('clic');
        const score = dur + (isClick ? 0.5 : 0);
        if (score < lowestScore) {
          lowestScore = score;
          removeIdx = i;
        }
      }

      if (removeIdx < 0) break;
      list.splice(removeIdx, 1);
      list = mergeAdjacentSameAoiPoints(list);
    }

    return list.map((p, idx) => ({
      ...p,
      orden: idx + 1
    }));
  }

  function applyVisualRepulsion(points, vw, vh, minDistance = SCANPATH_MIN_DRAW_DIST_PX) {
    const nodes = (points || []).map((p, idx) => ({
      ...p,
      r: computeScanpathRadius(p.duracion_ms),
      drawX: Math.round(p.x),
      drawY: Math.round(p.y),
      _idx: idx
    }));

    if (nodes.length <= 1) return nodes;

    const maxIter = 28;
    for (let iter = 0; iter < maxIter; iter++) {
      let moved = false;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          let dx = b.drawX - a.drawX;
          let dy = b.drawY - a.drawY;
          let dist = Math.hypot(dx, dy);
          const required = Math.max(minDistance, a.r + b.r + 6);

          if (dist < required) {
            moved = true;
            if (dist < 0.01) {
              const angle = ((i + 1) * 2.3999632 + j * 0.85) % (Math.PI * 2);
              dx = Math.cos(angle);
              dy = Math.sin(angle);
              dist = 1;
            }
            const push = (required - dist) * 0.54;
            const ux = dx / dist;
            const uy = dy / dist;
            a.drawX -= ux * push;
            a.drawY -= uy * push;
            b.drawX += ux * push;
            b.drawY += uy * push;
          }
        }
      }

      // Mantener los círculos dentro de los márgenes visibles del viewport
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const minX = n.r + 12;
        const maxX = Math.max(minX, vw - n.r - 12);
        const minY = n.r + 60;
        const maxY = Math.max(minY, vh - n.r - 86);
        n.drawX = Math.max(minX, Math.min(maxX, n.drawX));
        n.drawY = Math.max(minY, Math.min(maxY, n.drawY));
      }

      if (!moved) break;
    }

    nodes.forEach((n) => {
      n.drawX = Math.round(n.drawX * 10) / 10;
      n.drawY = Math.round(n.drawY * 10) / 10;
    });
    return nodes;
  }

  function inferStageFromElement(el) {
    if (!el || !(el instanceof Element)) return '-';
    const host = el.closest('[data-stage-id], [id^="stage-card-"]');
    if (!host) return '-';
    const attr = host.getAttribute('data-stage-id');
    if (attr) return attr;
    if (host.id && host.id.startsWith('stage-card-')) return host.id.replace('stage-card-', '');
    return '-';
  }

  const UXTelemetry = {
    // Estados posibles: 'IDLE' | 'WAITING_START' | 'RUNNING' | 'FINISHING' | 'FINISHED'
    state: 'IDLE',
    isEvalEnabled: false,
    sessionStarted: false,
    isFinishing: false,
    clockVisible: false,

    // Configuración de sesión
    participantId: 'Usuario_01',
    trackingMode: 'cursor', // 'webcam' | 'cursor'
    cameraDetected: false,
    webcamReady: false,
    webcamStarting: false,
    calibClicks: { tl: 0, tr: 0, c: 0, bl: 0, br: 0 },

    // Cronómetros y máquina de estados HTA (siempre en 0 hasta pulsar "Empezar")
    t0: null,
    sessionStartDate: null,
    sessionEndMs: null,
    t1StartTime: null,
    t1EndTime: null,
    estadoT1: 'pendiente', // 'pendiente' | 'en_curso' | 'completada' | 'incompleta'
    t2StartTime: null,
    t2EndTime: null,
    estadoT2: 'pendiente', // 'pendiente' | 'en_curso' | 'completada' | 'incompleta_sin_reconfirmar'
    modifiedStagesInT2: new Set(),
    t2CompletedStageId: null,
    lastT2ModificationMs: null,
    activeTask: 'T1',
    activeTaskStartMs: null,
    taskDurationsMs: { T1: 0, T2: 0 },
    activeSubtask: '1.1',
    activeSubtaskStartMs: null,
    subtaskDurationsMs: createEmptySubtaskDurations(),
    activeHtaLeafCode: '1.1.1',
    activeHtaLeafStartMs: null,
    htaNodeStats: createEmptyHtaNodeStats(),

    // Hitos automáticos de las 2 tareas del HTA
    milestones: {
      t1Completed: false,
      t2LoadTested: false,
      t2AdjustmentMade: false,
      t2Reverified: false
    },

    // Datos recolectados (vacíos hasta pulsar "Empezar")
    actions: [],
    actionsLog: [],
    heatmapPoints: [],
    heatmapPointsByTask: { T1: [], T2: [] },
    scanpathPoints: [],
    scanpathByTask: { T1: [], T2: [] },
    fixationPoints: { T1: [], T2: [] },
    pendingFixation: null,
    lastSampleMs: 0,
    lastCursorPos: null,
    lastExport: null,
    lastZipBlob: null,
    lastZipFilename: '',

    // Recursos y listeners activos
    heatmapInstance: null,
    timerInterval: null,
    dwellInterval: null,
    appStateSubscribed: false,
    compareHookInstalled: false,
    boundPointerMove: null,
    boundDocumentClick: null,
    boundResize: null,
    previewMode: 'both', // 'both' | 'heatmap' | 'scanpath' | 'none'
    previewTaskFilter: 'T1', // 'T1' | 'T2' | 'all'

    // =========================================================================
    // INICIALIZACIÓN Y ACTIVACIÓN (?eval=1 o Alt+E)
    // =========================================================================
    init() {
      this.bindGlobalShortcut();

      const params = new URLSearchParams(window.location.search || '');
      const evalParam = params.get('eval');
      if (evalParam === '1' || evalParam === 'true') {
        this.activateEvaluation();
      }
    },

    bindGlobalShortcut() {
      window.addEventListener('keydown', (e) => {
        if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'e' || e.key === 'E')) {
          e.preventDefault();
          if (this.state === 'IDLE' || this.state === 'FINISHED') {
            this.activateEvaluation();
          } else if (this.state === 'WAITING_START') {
            this.showStartModal();
          }
        }
      });
    },

    activateEvaluation() {
      this.detachLiveListeners();
      this.stopWebGazerSafely();
      this.isEvalEnabled = true;
      this.sessionStarted = false;
      window.__DATAFORGE_EVAL_STARTED__ = false;
      this.cleanupPreviewOverlays();
      this.resetTelemetryBuffers();
      this.state = 'WAITING_START';

      try {
        if (
          window.AppState &&
          typeof window.AppState.resetAllPipeline === 'function' &&
          (window.AppState.getUnlockedCount() > 0 || (window.AppState.chatTurns && window.AppState.chatTurns.length > 0))
        ) {
          window.AppState.resetAllPipeline();
        }
      } catch (_) {}

      this.ensureOverlayLayers();
      this.hideTelemetryHud();
      this.ensureStartModal();
      this.showStartModal();

      try {
        if (
          window.StepwiseWorkbench &&
          typeof window.StepwiseWorkbench.freezeForEvalGate === 'function'
        ) {
          window.StepwiseWorkbench.freezeForEvalGate();
        }
      } catch (_) {}

      this.probeCameraAvailability();
    },

    resetTelemetryBuffers() {
      this.isFinishing = false;
      this.clockVisible = false;
      this.t0 = null;
      this.sessionStartDate = null;
      this.sessionEndMs = null;
      this.t1StartTime = null;
      this.t1EndTime = null;
      this.estadoT1 = 'pendiente';
      this.t2StartTime = null;
      this.t2EndTime = null;
      this.estadoT2 = 'pendiente';
      this.modifiedStagesInT2 = new Set();
      this.t2CompletedStageId = null;
      this.lastT2ModificationMs = null;
      this.activeTask = 'T1';
      this.activeTaskStartMs = null;
      this.taskDurationsMs = { T1: 0, T2: 0 };
      this.activeSubtask = '1.1';
      this.activeSubtaskStartMs = null;
      this.subtaskDurationsMs = createEmptySubtaskDurations();
      this.activeHtaLeafCode = '1.1.1';
      this.activeHtaLeafStartMs = null;
      this.htaNodeStats = createEmptyHtaNodeStats();
      this.milestones = {
        t1Completed: false,
        t2LoadTested: false,
        t2AdjustmentMade: false,
        t2Reverified: false
      };
      this.actions = [];
      this.actionsLog = this.actions;
      this.heatmapPoints = [];
      this.heatmapPointsByTask = { T1: [], T2: [] };
      this.scanpathPoints = [];
      this.scanpathByTask = { T1: [], T2: [] };
      this.fixationPoints = this.scanpathByTask;
      this.pendingFixation = null;
      this.lastSampleMs = 0;
      this.lastCursorPos = null;
      this.lastExport = null;
      this.lastZipBlob = null;
      this.lastZipFilename = '';
      this.calibClicks = { tl: 0, tr: 0, c: 0, bl: 0, br: 0 };
    },

    // =========================================================================
    // CAPAS DOM (HEATMAP + SCANPATH SVG)
    // =========================================================================
    ensureOverlayLayers() {
      if (!document.getElementById('ux-heatmap-layer')) {
        const heatDiv = document.createElement('div');
        heatDiv.id = 'ux-heatmap-layer';
        heatDiv.setAttribute('data-ux-telemetry-ui', 'true');
        heatDiv.setAttribute('aria-hidden', 'true');
        document.body.appendChild(heatDiv);
      }

      if (!document.getElementById('ux-scanpath-layer')) {
        const svgNS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.id = 'ux-scanpath-layer';
        svg.setAttribute('data-ux-telemetry-ui', 'true');
        svg.setAttribute('aria-hidden', 'true');
        document.body.appendChild(svg);
      }
    },

    cleanupPreviewOverlays() {
      const heatLayer = document.getElementById('ux-heatmap-layer');
      if (heatLayer) {
        heatLayer.classList.remove('is-visible');
        heatLayer.innerHTML = '';
      }
      this.heatmapInstance = null;

      const scanSvg = document.getElementById('ux-scanpath-layer');
      if (scanSvg) {
        scanSvg.classList.remove('is-visible');
        scanSvg.innerHTML = '';
      }

      const dock = document.getElementById('ux-results-dock');
      if (dock) dock.remove();

      this.hideTelemetryHud();
    },

    ensureTelemetryHudElement() {
      let hud = document.getElementById('ux-telemetry-hud');
      if (!hud) {
        hud = document.createElement('aside');
        hud.id = 'ux-telemetry-hud';
        hud.setAttribute('data-ux-telemetry-ui', 'true');
        hud.setAttribute('role', 'region');
        hud.setAttribute('aria-label', 'Control de evaluación UX');
        hud.style.display = 'none';
        document.body.appendChild(hud);
      }
      return hud;
    },

    hideTelemetryHud() {
      const hud = document.getElementById('ux-telemetry-hud');
      if (hud) {
        hud.classList.remove('is-active', 'show-clock');
        hud.style.display = 'none';
        hud.innerHTML = '';
      }
    },

    // =========================================================================
    // COMPUERTA INICIAL: MODAL DE CALIBRACIÓN (5 PUNTOS) Y BOTÓN "EMPEZAR"
    // =========================================================================
    ensureStartModal() {
      let backdrop = document.getElementById('ux-eval-start-modal');
      if (backdrop) backdrop.remove();

      backdrop = document.createElement('div');
      backdrop.id = 'ux-eval-start-modal';
      backdrop.className = 'ux-eval-backdrop';
      backdrop.setAttribute('data-ux-telemetry-ui', 'true');
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.setAttribute('aria-labelledby', 'ux-start-modal-title');

      backdrop.innerHTML = `
        <div class="ux-eval-modal p-5 space-y-4">
          <!-- Cabecera -->
          <div class="flex items-start justify-between gap-3 pb-3 border-b theme-border flex-wrap">
            <div class="space-y-1 min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="px-2 py-0.5 rounded-md badge-brand font-mono font-bold text-xs">EVALUACIÓN UX</span>
                <span id="ux-prestart-status" class="px-2 py-0.5 rounded-md surface-2 border theme-border font-mono text-xs theme-text-secondary">
                  En espera · 0.0s · 0 acciones · 0 puntos
                </span>
              </div>
              <h2 id="ux-start-modal-title" class="text-base font-extrabold theme-text-primary">
                Configuración y Calibración Rápida — DATAFORGE
              </h2>
              <p class="text-xs theme-text-secondary leading-relaxed">
                La medición de tiempos (T1 y T2 del HTA), mirada, clics y puntos <strong>no iniciará</strong> hasta pulsar <strong>Empezar</strong>.
              </p>
            </div>
          </div>

          <!-- Identificador del participante + estado de cámara -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div class="space-y-1">
              <label for="ux-participant-id" class="block text-xs font-bold theme-text-primary">
                Identificador del participante
              </label>
              <input
                id="ux-participant-id"
                type="text"
                value="${escHtml(this.participantId)}"
                maxlength="48"
                autocomplete="off"
                class="w-full theme-input rounded-xl px-3 py-2 text-xs font-mono font-semibold"
                placeholder="Ej. Usuario_01"
              >
            </div>

            <div class="p-2.5 rounded-xl surface-2 border theme-border flex items-center justify-between gap-2 flex-wrap">
              <div class="min-w-0">
                <span class="block text-xs font-bold theme-text-primary">Sensor de atención</span>
                <span id="ux-camera-status-text" class="block text-xs theme-text-secondary truncate">
                  Verificando disponibilidad de cámara...
                </span>
              </div>
              <button
                id="ux-btn-enable-webcam"
                type="button"
                class="btn-secondary px-2.5 py-1.5 text-xs shrink-0"
              >
                Activar cámara
              </button>
            </div>
          </div>

          <!-- Área de Calibración Rápida de 5 puntos (WebGazer.js) -->
          <div class="space-y-2">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="text-xs font-bold theme-text-primary">
                Calibración rápida WebGazer.js (mira y haz clic 2 veces en cada punto)
              </span>
              <span id="ux-calib-progress" class="px-2.5 py-0.5 rounded-full badge-brand font-mono font-bold text-xs">
                0/5 calibrados
              </span>
            </div>

            <div class="ux-calib-arena" id="ux-calib-arena">
              <div class="ux-calib-arena-hint">
                <p id="ux-calib-instruction" class="text-xs theme-text-secondary leading-relaxed max-w-md">
                  Haz clic <strong>2 veces</strong> en cada uno de los 5 puntos (esquinas y centro) mientras los miras fijamente (~5 s), o usa el modo respaldo sin cámara abajo.
                </p>
              </div>
              ${CALIB_POINTS_DEF.map(pt => `
                <button
                  type="button"
                  class="ux-calib-dot"
                  data-calib-id="${pt.id}"
                  data-pos="${pt.id}"
                  aria-label="${pt.aria} (0 de ${CALIB_CLICKS_REQUIRED} clics)"
                  title="Haz clic 2 veces mirando este punto"
                >0/${CALIB_CLICKS_REQUIRED}</button>
              `).join('')}
            </div>
          </div>

          <!-- Pie del modal: Válvula de respaldo segura + Botón protagonista Empezar -->
          <div class="pt-3 border-t theme-border flex items-center justify-between gap-3 flex-wrap">
            <button
              id="ux-btn-fallback-cursor"
              type="button"
              class="btn-secondary px-3.5 py-2 text-xs font-semibold"
            >
              Continuar sin cámara (modo cursor + clics)
            </button>

            <div class="flex items-center gap-3 flex-wrap">
              <span id="ux-start-hint" class="text-xs theme-text-secondary">
                Listo para iniciar
              </span>
              <button
                id="ux-btn-start-eval"
                type="button"
                class="ux-btn-start-cta"
              >
                <span>Empezar</span>
              </button>
            </div>
          </div>
        </div>
      `;

      document.body.appendChild(backdrop);

      const inputId = backdrop.querySelector('#ux-participant-id');
      if (inputId) {
        inputId.addEventListener('input', () => {
          this.participantId = inputId.value.trim() || 'Usuario_01';
        });
      }

      const btnWebcam = backdrop.querySelector('#ux-btn-enable-webcam');
      if (btnWebcam) {
        btnWebcam.addEventListener('click', () => {
          this.startWebcamCalibration();
        });
      }

      const btnFallback = backdrop.querySelector('#ux-btn-fallback-cursor');
      if (btnFallback) {
        btnFallback.addEventListener('click', () => {
          this.selectCursorFallbackMode('Modo respaldo activo: cursor + clics');
        });
      }

      const btnStart = backdrop.querySelector('#ux-btn-start-eval');
      if (btnStart) {
        btnStart.addEventListener('click', () => {
          this.startSession();
        });
      }

      backdrop.querySelectorAll('[data-calib-id]').forEach((dotBtn) => {
        dotBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.handleCalibrationClick(dotBtn, e);
        });
      });

      this.refreshStartModalUI();
    },

    showStartModal() {
      const modal = document.getElementById('ux-eval-start-modal');
      if (modal) {
        modal.classList.remove('hidden');
        this.refreshStartModalUI();
      }
    },

    hideStartModal() {
      const modal = document.getElementById('ux-eval-start-modal');
      if (modal) modal.remove();
    },

    getCalibratedDotsCount() {
      return Object.values(this.calibClicks).filter(c => c >= CALIB_CLICKS_REQUIRED).length;
    },

    async probeCameraAvailability() {
      try {
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') {
          this.cameraDetected = false;
          this.selectCursorFallbackMode('Cámara no disponible — modo cursor + clics listo');
          return;
        }
        const devices = await navigator.mediaDevices.enumerateDevices();
        const hasVideo = Array.isArray(devices) && devices.some(d => d && d.kind === 'videoinput');
        this.cameraDetected = hasVideo;

        if (!hasVideo) {
          this.selectCursorFallbackMode('Sin cámara detectada — modo cursor + clics listo');
        } else {
          this.trackingMode = 'webcam';
          this.updateCameraStatusText('Cámara detectada — pulsa "Activar cámara" para calibrar');
          this.refreshStartModalUI();
        }
      } catch (_) {
        this.cameraDetected = false;
        this.selectCursorFallbackMode('Permiso de cámara restringido — modo cursor + clics listo');
      }
    },

    async startWebcamCalibration() {
      if (this.webcamStarting || this.webcamReady) return;
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        this.selectCursorFallbackMode('Este navegador no expone cámara — usando cursor + clics');
        return;
      }

      this.webcamStarting = true;
      this.updateCameraStatusText('Solicitando permiso de webcam...');
      this.refreshStartModalUI();

      // Verificación segura previa con getUserMedia para evitar errores no capturados de WebGazer
      let probeStream = null;
      try {
        probeStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      } catch (_) {
        this.webcamStarting = false;
        this.webcamReady = false;
        this.selectCursorFallbackMode('Permiso de webcam denegado — usando modo cursor + clics');
        return;
      } finally {
        if (probeStream) {
          try {
            probeStream.getTracks().forEach(t => t.stop());
          } catch (_) {}
        }
      }

      if (!window.webgazer) {
        this.webcamStarting = false;
        this.selectCursorFallbackMode('WebGazer no disponible — usando modo cursor + clics');
        return;
      }

      try {
        // Mostrar vista previa compacta + cuadro facial solo durante calibración para verificar encuadre/luz
        document.body.classList.remove('ux-webgazer-hidden');
        document.body.classList.add('ux-webgazer-calibrating');
        if (window.webgazer.params) {
          window.webgazer.params.faceMeshSolutionPath = './mediapipe/face_mesh';
          window.webgazer.params.videoViewerWidth = 180;
          window.webgazer.params.videoViewerHeight = 135;
        }
        if (typeof window.webgazer.saveDataAcrossSessions === 'function') {
          window.webgazer.saveDataAcrossSessions(false);
        }
        if (typeof window.webgazer.clearData === 'function') {
          await window.webgazer.clearData();
        }
        if (typeof window.webgazer.setRegression === 'function') {
          window.webgazer.setRegression('ridge');
        }
        if (typeof window.webgazer.applyKalmanFilter === 'function') {
          window.webgazer.applyKalmanFilter(true);
        }
        if (typeof window.webgazer.showVideoPreview === 'function') {
          window.webgazer.showVideoPreview(true);
        }
        if (typeof window.webgazer.showFaceOverlay === 'function') {
          window.webgazer.showFaceOverlay(true);
        }
        if (typeof window.webgazer.showFaceFeedbackBox === 'function') {
          window.webgazer.showFaceFeedbackBox(true);
        }
        if (typeof window.webgazer.showPredictionPoints === 'function') {
          window.webgazer.showPredictionPoints(false);
        }

        // Listener estrictamente bloqueado hasta que state === 'RUNNING'
        window.webgazer.setGazeListener((data) => {
          if (this.state !== 'RUNNING') return;
          if (!data || !Number.isFinite(data.x) || !Number.isFinite(data.y)) return;
          this.handleAttentionSample(data.x, data.y, 'webcam');
        });

        await window.webgazer.begin();
        // Desactivar entrenamiento automático por mousemove/click para evitar doble registro y sesgo de cursor
        if (typeof window.webgazer.removeMouseEventListeners === 'function') {
          window.webgazer.removeMouseEventListeners();
        }
        this.webcamReady = true;
        this.webcamStarting = false;
        this.trackingMode = 'webcam';
        this.updateCameraStatusText('Webcam activa — centra tu rostro y haz clic 2 veces en cada punto');
      } catch (_) {
        this.webcamStarting = false;
        this.webcamReady = false;
        this.stopWebGazerSafely();
        this.selectCursorFallbackMode('No se pudo iniciar WebGazer — usando modo cursor + clics');
        return;
      }

      this.refreshStartModalUI();
    },

    selectCursorFallbackMode(reasonText) {
      this.stopWebGazerSafely();
      this.trackingMode = 'cursor';
      this.webcamReady = false;
      this.webcamStarting = false;
      this.updateCameraStatusText(reasonText || 'Modo respaldo activo: cursor + clics');
      this.refreshStartModalUI();
    },

    handleCalibrationClick(dotBtn, event) {
      if (this.state !== 'WAITING_START') return;
      const id = dotBtn.getAttribute('data-calib-id');
      if (!id || this.calibClicks[id] === undefined) return;

      // En modo webcam, no contar clics hasta que la cámara y WebGazer estén realmente activos
      if (this.trackingMode === 'webcam' && !this.webcamReady) {
        if (this.cameraDetected && !this.webcamStarting) {
          this.startWebcamCalibration();
        }
        this.updateCameraStatusText(
          this.webcamStarting
            ? 'Espera a que la cámara termine de iniciar antes de calibrar los puntos...'
            : 'Pulsa "Activar cámara" (o espera) antes de calibrar los puntos.'
        );
        return;
      }

      if (this.calibClicks[id] < CALIB_CLICKS_REQUIRED) {
        this.calibClicks[id] += 1;
      }

      if (this.webcamReady && window.webgazer && typeof window.webgazer.recordScreenPosition === 'function') {
        try {
          window.webgazer.recordScreenPosition(event.clientX, event.clientY, 'click');
        } catch (_) {}
      }

      const count = this.calibClicks[id];
      dotBtn.classList.toggle('is-partial', count === 1);
      dotBtn.classList.toggle('is-done', count >= CALIB_CLICKS_REQUIRED);
      dotBtn.textContent = count >= CALIB_CLICKS_REQUIRED ? '✓' : `${count}/${CALIB_CLICKS_REQUIRED}`;
      dotBtn.setAttribute('aria-label', `Punto ${id}: ${count} de ${CALIB_CLICKS_REQUIRED} clics`);

      this.refreshStartModalUI();
    },

    updateCameraStatusText(msg) {
      const el = document.getElementById('ux-camera-status-text');
      if (el) el.textContent = msg;
    },

    refreshStartModalUI() {
      const calibrated = this.getCalibratedDotsCount();
      const progEl = document.getElementById('ux-calib-progress');
      if (progEl) {
        progEl.textContent = `${calibrated}/5 calibrados`;
        progEl.className = calibrated >= 5
          ? 'px-2.5 py-0.5 rounded-full badge-success font-mono font-bold text-xs'
          : 'px-2.5 py-0.5 rounded-full badge-brand font-mono font-bold text-xs';
      }

      const btnWebcam = document.getElementById('ux-btn-enable-webcam');
      if (btnWebcam) {
        if (this.webcamReady) {
          btnWebcam.textContent = 'Cámara activa ✓';
          btnWebcam.disabled = true;
        } else if (this.webcamStarting) {
          btnWebcam.textContent = 'Iniciando...';
          btnWebcam.disabled = true;
        } else {
          btnWebcam.textContent = 'Activar cámara';
          btnWebcam.disabled = !this.cameraDetected;
        }
      }

      const btnFallback = document.getElementById('ux-btn-fallback-cursor');
      if (btnFallback) {
        if (this.trackingMode === 'cursor') {
          btnFallback.className = 'btn-secondary px-3.5 py-2 text-xs font-bold border-emerald-500';
        } else {
          btnFallback.className = 'btn-secondary px-3.5 py-2 text-xs font-semibold';
        }
      }

      const btnStart = document.getElementById('ux-btn-start-eval');
      const hintEl = document.getElementById('ux-start-hint');
      const canStart = (this.trackingMode === 'cursor') || (this.webcamReady && calibrated >= 5);

      if (btnStart) {
        btnStart.disabled = !canStart;
      }
      if (hintEl) {
        if (this.trackingMode === 'cursor') {
          hintEl.textContent = 'Modo cursor + clics listo';
        } else if (!this.webcamReady) {
          hintEl.textContent = 'Activa la cámara y calibra 5/5, o continúa sin cámara';
        } else if (calibrated < 5) {
          hintEl.textContent = `Faltan ${5 - calibrated} puntos de calibración`;
        } else {
          hintEl.textContent = 'Calibración completa (5/5) — listo';
        }
      }
    },

    // =========================================================================
    // INICIO REAL DE LA EVALUACIÓN (SOLO AL PULSAR "EMPEZAR")
    // =========================================================================
    startSession() {
      if (this.state !== 'WAITING_START') return;

      const inputId = document.getElementById('ux-participant-id');
      if (inputId) {
        this.participantId = inputId.value.trim() || 'Usuario_01';
      }

      // Si se eligió webcam pero nunca quedó activa, asegurar respaldo seguro
      if (this.trackingMode === 'webcam' && !this.webcamReady) {
        this.trackingMode = 'cursor';
      }

      this.hideStartModal();
      this.ensureOverlayLayers();

      // Fijar t0 exactamente al pulsar Empezar
      const now = performance.now();
      window.__DATAFORGE_EVAL_STARTED__ = true;
      this.sessionStarted = true;
      this.clockVisible = false;
      this.t0 = now;
      this.sessionStartDate = new Date();
      this.sessionEndMs = null;
      this.t1StartTime = now;
      this.t1EndTime = null;
      this.estadoT1 = 'en_curso';
      this.t2StartTime = null;
      this.t2EndTime = null;
      this.estadoT2 = 'pendiente';
      this.modifiedStagesInT2 = new Set();
      this.t2CompletedStageId = null;
      this.lastT2ModificationMs = null;
      this.activeTask = 'T1';
      this.activeTaskStartMs = now;
      this.taskDurationsMs = { T1: 0, T2: 0 };
      this.activeSubtask = '1.1';
      this.activeSubtaskStartMs = now;
      this.subtaskDurationsMs = createEmptySubtaskDurations();
      this.activeHtaLeafCode = '1.1.1';
      this.activeHtaLeafStartMs = now;
      this.htaNodeStats = createEmptyHtaNodeStats();
      this.htaNodeStats['1.1.1'].startMs = now;
      this.htaNodeStats['1.1.1'].endMs = now;
      this.htaNodeStats['1.1.1'].hits = 1;
      this.actions = [];
      this.actionsLog = this.actions;
      this.heatmapPoints = [];
      this.heatmapPointsByTask = { T1: [], T2: [] };
      this.scanpathPoints = [];
      this.scanpathByTask = { T1: [], T2: [] };
      this.fixationPoints = this.scanpathByTask;
      this.pendingFixation = null;
      this.lastSampleMs = 0;
      this.lastCursorPos = null;

      this.initHeatmapInstance();
      this.state = 'RUNNING';

      if (this.trackingMode === 'webcam' && window.webgazer) {
        document.body.classList.remove('ux-webgazer-calibrating');
        document.body.classList.add('ux-webgazer-hidden');
        try {
          if (typeof window.webgazer.showVideoPreview === 'function') window.webgazer.showVideoPreview(false);
          if (typeof window.webgazer.showFaceOverlay === 'function') window.webgazer.showFaceOverlay(false);
          if (typeof window.webgazer.showFaceFeedbackBox === 'function') window.webgazer.showFaceFeedbackBox(false);
          if (typeof window.webgazer.showPredictionPoints === 'function') window.webgazer.showPredictionPoints(false);
          if (typeof window.webgazer.removeMouseEventListeners === 'function') window.webgazer.removeMouseEventListeners();
          if (typeof window.webgazer.resume === 'function') window.webgazer.resume();
        } catch (_) {}
      }

      this.attachLiveListeners();
      this.renderFloatingPill();

      this.recordAction(
        'sesion_iniciada',
        '-',
        `Participante ${this.participantId} · Modo ${this.trackingMode}`,
        '1.1.1'
      );

      // Liberar el motor del chat justo al pulsar "Empezar" (imagen consigna + prompt prellenado)
      if (window.StepwiseWorkbench && typeof window.StepwiseWorkbench.startAfterEvalGate === 'function') {
        window.StepwiseWorkbench.startAfterEvalGate();
      }
    },

    initHeatmapInstance() {
      const layer = document.getElementById('ux-heatmap-layer');
      if (!layer) return;
      layer.classList.remove('is-visible');
      layer.innerHTML = '';

      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const host = document.createElement('div');
      host.id = 'ux-heatmap-canvas-host';
      host.style.width = `${vw}px`;
      host.style.height = `${vh}px`;
      layer.appendChild(host);

      if (window.h337 && typeof window.h337.create === 'function') {
        this.heatmapInstance = window.h337.create({
          container: host,
          radius: 44,
          maxOpacity: 0.72,
          minOpacity: 0.06,
          blur: 0.85,
          gradient: {
            0.2: '#38bdf8',
            0.45: '#34d399',
            0.7: '#facc15',
            0.88: '#f97316',
            1.0: '#ef4444'
          }
        });
      }
    },

    // =========================================================================
    // HUD VERTICAL ESTRECHO EN EL BORDE DERECHO (46 PX, RELOJ OCULTO POR DEFECTO)
    // =========================================================================
    renderFloatingPill() {
      const hud = this.ensureTelemetryHudElement();
      hud.className = this.clockVisible ? 'is-active show-clock' : 'is-active';
      hud.style.display = '';
      hud.setAttribute('data-ux-telemetry-ui', 'true');
      hud.setAttribute('data-clock-visible', this.clockVisible ? 'true' : 'false');

      hud.innerHTML = `
        <span class="ux-rec-dot" title="Evaluación UX en curso" aria-hidden="true"></span>

        <span
          id="ux-hud-status-badge"
          class="ux-hud-status-badge font-mono font-bold"
          title="Tarea 1 en curso — Estructurar arquitectura inicial"
        >T1</span>

        <div class="ux-task-seg-vertical" role="group" aria-label="Tarea HTA activa (T1 o T2)">
          <button
            type="button"
            class="ux-task-btn is-active"
            data-ux-task="T1"
            title="${escHtml(TASK_META.T1.label)}"
          >T1</button>
          <button
            type="button"
            class="ux-task-btn"
            data-ux-task="T2"
            title="${escHtml(TASK_META.T2.label)}"
          >T2</button>
        </div>

        <button
          id="ux-btn-toggle-clock"
          type="button"
          class="ux-hud-clock-btn"
          aria-pressed="${this.clockVisible ? 'true' : 'false'}"
          aria-label="Mostrar u ocultar reloj de evaluación"
          title="Mostrar u ocultar el cronómetro"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9"></circle>
            <polyline points="12 7 12 12 15.5 14"></polyline>
          </svg>
        </button>

        <span id="ux-hud-timer" class="ux-hud-timer font-mono font-bold tabular-nums" title="Tiempo transcurrido">00:00</span>

        <button
          id="ux-btn-finish-export"
          type="button"
          class="ux-btn-finish ux-btn-finish-vertical"
          title="Finalizar evaluación y exportar ZIP"
          aria-label="Finalizar evaluación y exportar ZIP"
        >ZIP</button>
      `;

      const clockBtn = hud.querySelector('#ux-btn-toggle-clock');
      if (clockBtn) {
        clockBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.setClockVisible(!this.clockVisible);
        });
      }

      hud.querySelectorAll('[data-ux-task]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const t = btn.getAttribute('data-ux-task');
          if (t && TASK_META[t]) {
            this.switchActiveTask(t, 'manual');
          }
        });
      });

      const finishBtn = hud.querySelector('#ux-btn-finish-export');
      if (finishBtn) {
        finishBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.finishAndExport('manual');
        });
      }

      this.updateFloatingPillUI();
    },

    setClockVisible(visible) {
      this.clockVisible = Boolean(visible);
      const hud = document.getElementById('ux-telemetry-hud');
      if (hud) {
        hud.classList.toggle('show-clock', this.clockVisible);
        hud.setAttribute('data-clock-visible', this.clockVisible ? 'true' : 'false');
        const btn = hud.querySelector('#ux-btn-toggle-clock');
        if (btn) btn.setAttribute('aria-pressed', this.clockVisible ? 'true' : 'false');
      }
      this.updateFloatingPillUI();
    },

    updateFloatingPillUI() {
      const timerEl = document.getElementById('ux-hud-timer');
      if (timerEl && this.t0 !== null) {
        const refNow = (this.estadoT1 === 'completada' && this.estadoT2 === 'completada' && this.t2EndTime !== null)
          ? this.t2EndTime
          : performance.now();
        const elapsedSec = Math.max(0, (refNow - this.t0) / 1000);
        timerEl.textContent = formatClockMMSS(elapsedSec);
      }

      const hud = document.getElementById('ux-telemetry-hud');
      if (hud) {
        const t1Done = this.estadoT1 === 'completada';
        const t2Done = this.estadoT2 === 'completada';
        const allDone = t1Done && t2Done;

        hud.classList.toggle('show-clock', this.clockVisible);
        hud.classList.toggle('is-all-complete', allDone);
        hud.setAttribute('data-clock-visible', this.clockVisible ? 'true' : 'false');
        hud.setAttribute('data-estado-t1', this.estadoT1);
        hud.setAttribute('data-estado-t2', this.estadoT2);

        const badgeEl = hud.querySelector('#ux-hud-status-badge');
        if (badgeEl) {
          badgeEl.classList.toggle('is-complete', allDone);
          badgeEl.classList.toggle('is-t1-done', t1Done && !t2Done);
          if (allDone) {
            badgeEl.textContent = 'T1 ✓ · T2 ✓';
            badgeEl.title = 'Tareas completadas — Puedes exportar el ZIP';
          } else if (t1Done) {
            badgeEl.textContent = 'T1 ✓ · T2';
            badgeEl.title = 'Tarea 1 completada — Tarea 2 en curso (re-confirma una fase modificada para completar T2)';
          } else {
            badgeEl.textContent = this.activeTask === 'T2' ? 'T2' : 'T1';
            badgeEl.title = this.activeTask === 'T2'
              ? 'Tarea 2 en curso — Refinamiento'
              : 'Tarea 1 en curso — Estructurar arquitectura inicial';
          }
        }

        hud.querySelectorAll('[data-ux-task]').forEach((btn) => {
          const t = btn.getAttribute('data-ux-task');
          const isAct = t === this.activeTask && !allDone;
          const isDone = (t === 'T1' && t1Done) || (t === 'T2' && t2Done);
          btn.classList.toggle('is-active', isAct);
          btn.classList.toggle('is-done', isDone);
          btn.textContent = isDone ? `${t}✓` : t;
          btn.setAttribute('aria-pressed', (t === this.activeTask) ? 'true' : 'false');
        });

        const finishBtn = hud.querySelector('#ux-btn-finish-export');
        if (finishBtn && !finishBtn.disabled) {
          finishBtn.classList.toggle('is-ready', allDone);
          finishBtn.title = allDone
            ? 'Tareas completadas — Puedes exportar el ZIP'
            : 'Finalizar evaluación y exportar ZIP';
        }

        const taskPts = (this.scanpathByTask[this.activeTask] || []).length;
        hud.setAttribute('data-active-task', this.activeTask);
        hud.setAttribute('data-active-subtask', this.activeSubtask);
        hud.setAttribute('data-active-hta-code', this.activeHtaLeafCode || '');
        hud.setAttribute('data-task-points', String(taskPts));
      }
    },

    // =========================================================================
    // MÁQUINA DE ESTADOS HTA (T1 -> T2, modifiedStagesInT2 Y ÁRBOL COMPLETO)
    // =========================================================================
    isActiveTaskFrozen() {
      if (this.activeTask === 'T1' && this.estadoT1 === 'completada') return true;
      if (this.activeTask === 'T2' && this.estadoT2 === 'completada') return true;
      return false;
    },

    getCurrentTaskTimesMs(refNow) {
      const now = Number.isFinite(refNow) ? refNow : (this.sessionEndMs || performance.now());
      let t1Ms = this.taskDurationsMs.T1;
      let t2Ms = this.taskDurationsMs.T2;

      if (this.estadoT1 === 'completada' && this.t1StartTime !== null && this.t1EndTime !== null) {
        t1Ms = Math.max(0, this.t1EndTime - this.t1StartTime);
      } else if (this.state === 'RUNNING' && this.activeTask === 'T1' && this.activeTaskStartMs !== null) {
        t1Ms += Math.max(0, now - this.activeTaskStartMs);
      }

      if (this.estadoT2 === 'completada' && this.t2StartTime !== null && this.t2EndTime !== null) {
        t2Ms = Math.max(0, this.t2EndTime - this.t2StartTime);
      } else if (this.state === 'RUNNING' && this.activeTask === 'T2' && this.activeTaskStartMs !== null) {
        t2Ms += Math.max(0, now - this.activeTaskStartMs);
      }

      return { T1: t1Ms, T2: t2Ms };
    },

    getCurrentSubtaskTimesMs(refNow) {
      const now = Number.isFinite(refNow) ? refNow : (this.sessionEndMs || performance.now());
      const totals = { ...this.subtaskDurationsMs };
      if (
        this.state === 'RUNNING' &&
        !this.isActiveTaskFrozen() &&
        this.activeSubtaskStartMs !== null &&
        totals[this.activeSubtask] !== undefined
      ) {
        totals[this.activeSubtask] += Math.max(0, now - this.activeSubtaskStartMs);
      }
      return totals;
    },

    flushActiveHtaTimers(refNow) {
      const now = Number.isFinite(refNow) ? refNow : performance.now();
      if (this.isActiveTaskFrozen()) return;

      if (this.activeTaskStartMs !== null && this.taskDurationsMs[this.activeTask] !== undefined) {
        this.taskDurationsMs[this.activeTask] += Math.max(0, now - this.activeTaskStartMs);
        this.activeTaskStartMs = now;
      }
      if (this.activeSubtaskStartMs !== null && this.subtaskDurationsMs[this.activeSubtask] !== undefined) {
        this.subtaskDurationsMs[this.activeSubtask] += Math.max(0, now - this.activeSubtaskStartMs);
        this.activeSubtaskStartMs = now;
      }
      if (this.activeHtaLeafStartMs !== null && this.activeHtaLeafCode && this.htaNodeStats[this.activeHtaLeafCode]) {
        const leafStat = this.htaNodeStats[this.activeHtaLeafCode];
        leafStat.durationMs += Math.max(0, now - this.activeHtaLeafStartMs);
        if (leafStat.startMs === null) leafStat.startMs = this.activeHtaLeafStartMs;
        leafStat.endMs = now;
        this.activeHtaLeafStartMs = now;
      }
    },

    switchActiveHtaLeaf(leafCode, refNow, { markPrevDone = false } = {}) {
      if (this.state !== 'RUNNING' || this.isActiveTaskFrozen()) return;
      const node = HTA_NODE_MAP[leafCode];
      if (!node || !node.isLeaf) return;
      if (node.tarea_principal !== this.activeTask) return;

      const nextSub = getSubtaskFromHtaCode(leafCode);
      if (!nextSub) return;

      const now = Number.isFinite(refNow) ? refNow : performance.now();
      const prevLeaf = this.activeHtaLeafCode;

      if (leafCode === prevLeaf && nextSub === this.activeSubtask) {
        const curStat = this.htaNodeStats[leafCode];
        if (curStat && curStat.startMs === null) curStat.startMs = now;
        return;
      }

      if (this.activeSubtaskStartMs !== null && this.subtaskDurationsMs[this.activeSubtask] !== undefined) {
        this.subtaskDurationsMs[this.activeSubtask] += Math.max(0, now - this.activeSubtaskStartMs);
      }
      if (this.activeHtaLeafStartMs !== null && prevLeaf && this.htaNodeStats[prevLeaf]) {
        const prevStat = this.htaNodeStats[prevLeaf];
        prevStat.durationMs += Math.max(0, now - this.activeHtaLeafStartMs);
        if (prevStat.startMs === null) prevStat.startMs = this.activeHtaLeafStartMs;
        prevStat.endMs = now;
        if ((markPrevDone || prevStat.durationMs >= 50) && prevLeaf !== '2.4.2.1') {
          prevStat.estado = 'completada';
        }
      }

      this.activeSubtask = nextSub;
      this.activeSubtaskStartMs = now;
      this.activeHtaLeafCode = leafCode;
      this.activeHtaLeafStartMs = now;

      const nextStat = this.htaNodeStats[leafCode];
      if (nextStat) {
        if (nextStat.startMs === null) nextStat.startMs = now;
        nextStat.endMs = now;
        nextStat.hits += 1;
      }

      this.updateFloatingPillUI();
    },

    markHtaLeafCompleted(leafCode, refNow, { onlyIfPending = false } = {}) {
      const node = HTA_NODE_MAP[leafCode];
      if (!node) return;
      const st = this.htaNodeStats[leafCode];
      if (!st) return;
      if (onlyIfPending && st.estado === 'completada') return;

      const now = Number.isFinite(refNow) ? refNow : performance.now();
      if (
        this.state === 'RUNNING' &&
        !this.isActiveTaskFrozen() &&
        leafCode === this.activeHtaLeafCode &&
        this.activeHtaLeafStartMs !== null
      ) {
        const delta = Math.max(0, now - this.activeHtaLeafStartMs);
        st.durationMs += delta;
        if (this.activeSubtaskStartMs !== null && this.subtaskDurationsMs[this.activeSubtask] !== undefined) {
          this.subtaskDurationsMs[this.activeSubtask] += Math.max(0, now - this.activeSubtaskStartMs);
          this.activeSubtaskStartMs = now;
        }
        this.activeHtaLeafStartMs = now;
      }
      if (st.startMs === null) st.startMs = now;
      st.endMs = st.endMs !== null ? Math.max(st.endMs, now) : now;
      st.estado = 'completada';
      if (st.hits === 0) st.hits = 1;
    },

    markHtaLeavesCompleted(codes, refNow, opts = {}) {
      const now = Number.isFinite(refNow) ? refNow : performance.now();
      (codes || []).forEach((c) => this.markHtaLeafCompleted(c, now, opts));
    },

    switchActiveSubtask(subCode, refNow) {
      if (this.state !== 'RUNNING' || this.isActiveTaskFrozen()) return;
      const meta = HTA_SUBTASK_MAP[subCode];
      if (!meta || meta.task !== this.activeTask) return;
      if (subCode === this.activeSubtask) return;

      const defaultLeaf = HTA_SUBTASK_DEFAULT_LEAF[subCode];
      if (defaultLeaf) {
        this.switchActiveHtaLeaf(defaultLeaf, refNow);
        return;
      }

      const now = Number.isFinite(refNow) ? refNow : performance.now();
      if (this.activeSubtaskStartMs !== null && this.subtaskDurationsMs[this.activeSubtask] !== undefined) {
        this.subtaskDurationsMs[this.activeSubtask] += Math.max(0, now - this.activeSubtaskStartMs);
      }
      this.activeSubtask = subCode;
      this.activeSubtaskStartMs = now;
      this.updateFloatingPillUI();
    },

    completeTask1AndStartTask2(refNow, triggerStageId = '05') {
      if (this.state !== 'RUNNING' || this.estadoT1 === 'completada') return;

      const now = Number.isFinite(refNow) ? refNow : performance.now();

      // Asegurar cierre limpio de T1 y todos los nodos automatizados de consolidación (1.4)
      // sin sobrescribir timestamps de hojas ya cerradas en etapas previas
      this.flushActiveHtaTimers(now);
      this.markHtaLeavesCompleted([
        '1.1.1', '1.1.2.1', '1.1.2.2.1', '1.1.2.2.2', '1.1.2.3', '1.1.2.4', '1.1.3.1', '1.1.3.2',
        '1.2.1.1', '1.2.1.2', '1.2.1.3', '1.2.2.1', '1.2.2.2', '1.2.2.3', '1.2.3.1',
        '1.3.1.1', '1.3.1.2', '1.3.2.1', '1.3.2.2', '1.3.3.1', '1.3.3.2'
      ], now, { onlyIfPending: true });
      this.markHtaLeavesCompleted(['1.4.1.1', '1.4.1.2', '1.4.2', '1.4.3'], now);

      this.commitPendingFixation(now);

      this.t1EndTime = now;
      this.taskDurationsMs.T1 = this.t1StartTime !== null
        ? Math.max(0, this.t1EndTime - this.t1StartTime)
        : this.taskDurationsMs.T1;
      this.estadoT1 = 'completada';
      this.milestones.t1Completed = true;

      // Arrancar inmediatamente el cronómetro de T2
      this.t2StartTime = now;
      this.t2EndTime = null;
      this.estadoT2 = 'en_curso';
      this.modifiedStagesInT2 = new Set();
      this.t2CompletedStageId = null;
      this.lastT2ModificationMs = null;
      this.activeTask = 'T2';
      this.activeTaskStartMs = now;
      this.activeSubtask = '2.1';
      this.activeSubtaskStartMs = now;
      this.activeHtaLeafCode = '2.1.1';
      this.activeHtaLeafStartMs = now;
      if (this.htaNodeStats['2.1.1'].startMs === null) {
        this.htaNodeStats['2.1.1'].startMs = now;
      }
      this.htaNodeStats['2.1.1'].endMs = now;
      this.htaNodeStats['2.1.1'].hits += 1;

      const t1SecStr = (this.taskDurationsMs.T1 / 1000).toFixed(2);
      this.recordAction(
        'cambio_tarea_auto',
        triggerStageId || '05',
        `T1 -> T2 (Tarea 1 completada 5/5 en ${t1SecStr} s · Inicia cronómetro de Tarea 2)`,
        '2.1.1'
      );
      this.updateFloatingPillUI();
    },

    markStageModifiedInT2(stageId, refNow) {
      if (this.state !== 'RUNNING') return;
      if (this.activeTask !== 'T2' || this.estadoT2 !== 'en_curso') return;
      const cleanId = String(stageId || '').trim();
      if (!cleanId || cleanId === '-') return;

      this.modifiedStagesInT2.add(cleanId);
      this.milestones.t2AdjustmentMade = true;
      this.lastT2ModificationMs = Number.isFinite(refNow) ? refNow : performance.now();
    },

    completeTask2(stageId, refNow) {
      if (this.state !== 'RUNNING') return;
      if (this.activeTask !== 'T2' || this.estadoT2 !== 'en_curso') return;

      const now = Number.isFinite(refNow) ? refNow : performance.now();
      this.switchActiveHtaLeaf('2.4.2.1', now, { markPrevDone: true });
      this.flushActiveHtaTimers(now);

      this.markHtaLeavesCompleted(['2.4.1.1', '2.4.1.2', '2.4.1.3', '2.4.2.1', '2.4.3'], now);
      this.commitPendingFixation(now);

      this.t2EndTime = now;
      this.taskDurationsMs.T2 = this.t2StartTime !== null
        ? Math.max(0, this.t2EndTime - this.t2StartTime)
        : this.taskDurationsMs.T2;
      this.estadoT2 = 'completada';
      this.milestones.t2Reverified = true;
      this.t2CompletedStageId = String(stageId || '-');

      // Congelar cronómetros activos de T2 para no contaminar tiempo_T2_seg tras completar ambas tareas
      this.activeTaskStartMs = null;
      this.activeSubtaskStartMs = null;
      this.activeHtaLeafStartMs = null;

      const t2SegStr = (this.taskDurationsMs.T2 / 1000).toFixed(2);
      this.recordAction(
        'tarea_T2_completada',
        this.t2CompletedStageId,
        `Tarea 2 completada al re-confirmar Etapa ${this.t2CompletedStageId} modificada (${t2SegStr} s)`,
        '2.4.2.1'
      );
      this.updateFloatingPillUI();
    },

    switchActiveTask(nextTask, source) {
      if (this.state !== 'RUNNING') return;
      if (!TASK_META[nextTask] || nextTask === this.activeTask) return;

      const now = performance.now();
      this.commitPendingFixation(now);
      this.flushActiveHtaTimers(now);

      const prevTask = this.activeTask;
      this.activeTask = nextTask;

      if (nextTask === 'T2') {
        if (this.t2StartTime === null) {
          this.t2StartTime = now;
        }
        if (this.estadoT2 === 'pendiente') {
          this.estadoT2 = 'en_curso';
        }
        this.activeSubtask = '2.1';
        this.activeHtaLeafCode = '2.1.1';
        if (this.estadoT2 !== 'completada') {
          this.activeTaskStartMs = now;
          this.activeSubtaskStartMs = now;
          this.activeHtaLeafStartMs = now;
          if (this.htaNodeStats['2.1.1'].startMs === null) this.htaNodeStats['2.1.1'].startMs = now;
          this.htaNodeStats['2.1.1'].hits += 1;
        } else {
          this.activeTaskStartMs = null;
          this.activeSubtaskStartMs = null;
          this.activeHtaLeafStartMs = null;
        }
      } else {
        this.activeSubtask = window.AppState && window.AppState.getUnlockedCount() > 0 ? '1.2' : '1.1';
        this.activeHtaLeafCode = this.activeSubtask === '1.2' ? '1.2.2.1' : '1.1.1';
        if (this.estadoT1 !== 'completada') {
          this.activeTaskStartMs = now;
          this.activeSubtaskStartMs = now;
          this.activeHtaLeafStartMs = now;
        } else {
          this.activeTaskStartMs = null;
          this.activeSubtaskStartMs = null;
          this.activeHtaLeafStartMs = null;
        }
      }

      this.recordAction(
        source === 'manual' ? 'cambio_tarea_manual' : 'cambio_tarea_auto',
        '-',
        `${prevTask} -> ${nextTask} (${TASK_META[nextTask].label})`,
        this.activeHtaLeafCode
      );
      this.updateFloatingPillUI();
    },

    handlePointerHtaTransition(targetEl, now) {
      if (this.state !== 'RUNNING' || this.isActiveTaskFrozen()) return;
      if (!targetEl || !(targetEl instanceof Element) || isTelemetryUiElement(targetEl)) return;

      if (this.activeTask === 'T1') {
        if (this.activeSubtask === '1.2') {
          if (targetEl.closest('[data-verify-bar]') || targetEl.closest('[data-action="verify-stage"]')) {
            this.switchActiveHtaLeaf('1.2.3.1', now);
          } else if (targetEl.closest('.code-surface') || targetEl.closest('[data-seq-step="3"]')) {
            this.switchActiveHtaLeaf('1.2.2.3', now);
          }
        }
        return;
      }

      // En T2 (Refinamiento): detectar transición natural de foco visual hacia especificación o re-verificación
      if (this.activeTask === 'T2' && this.estadoT2 === 'en_curso') {
        if (this.activeSubtask === '2.1') {
          if (targetEl.closest('[data-core-assumptions]') || targetEl.closest('[data-advanced-assumptions]')) {
            this.switchActiveHtaLeaf('2.1.2.1', now, { markPrevDone: this.activeHtaLeafCode === '2.1.1' });
          } else if (targetEl.closest('.code-surface') || targetEl.closest('[data-seq-step="3"]')) {
            this.switchActiveHtaLeaf('2.1.2.2', now, { markPrevDone: this.activeHtaLeafCode === '2.1.1' });
          }
        }

        if (this.modifiedStagesInT2.size > 0 && this.activeSubtask === '2.3') {
          const spentIn23 = this.lastT2ModificationMs !== null ? (now - this.lastT2ModificationMs) : 0;
          if (spentIn23 >= 200) {
            const verifyBar = targetEl.closest('[data-verify-bar], [data-verify-panel], [data-action="verify-stage"]');
            if (verifyBar) {
              const stId = inferStageFromElement(verifyBar);
              if (this.modifiedStagesInT2.has(stId)) {
                this.switchActiveHtaLeaf('2.4.2.1', now, { markPrevDone: true });
              }
            }
          }
        }
      }
    },

    // =========================================================================
    // LISTENERS ACTIVOS (SOLO DURANTE state === 'RUNNING')
    // =========================================================================
    attachLiveListeners() {
      this.detachLiveListeners();

      this.boundPointerMove = (e) => {
        if (this.state !== 'RUNNING') return;
        if (isTelemetryUiElement(e.target)) return;
        const x = e.clientX;
        const y = e.clientY;
        const now = performance.now();
        this.lastCursorPos = { x, y, target: e.target, time: now };
        this.handlePointerHtaTransition(e.target, now);
        if (this.trackingMode === 'cursor') {
          this.handleAttentionSample(x, y, 'cursor', e.target);
        }
      };

      this.boundDocumentClick = (e) => {
        if (this.state !== 'RUNNING') return;
        if (isTelemetryUiElement(e.target)) return;
        this.handleUiClick(e);
      };

      this.boundResize = () => {
        if (this.state !== 'RUNNING') return;
        this.syncHeatmapCanvasData(this.previewTaskFilter);
      };

      document.addEventListener('pointermove', this.boundPointerMove, { passive: true });
      document.addEventListener('click', this.boundDocumentClick, true);
      window.addEventListener('resize', this.boundResize);

      // Cronómetro visible en HUD vertical (cada 100 ms)
      this.timerInterval = setInterval(() => {
        if (this.state !== 'RUNNING') return;
        this.updateFloatingPillUI();
      }, 100);

      // Muestreo de permanencia (dwell) para modo cursor cuando el usuario lee un bloque sin mover el mouse
      this.dwellInterval = setInterval(() => {
        if (this.state !== 'RUNNING') return;
        if (this.trackingMode !== 'cursor' || !this.lastCursorPos) return;
        const now = performance.now();
        if (now - this.lastCursorPos.time >= DWELL_TICK_MS && now - this.lastCursorPos.time <= 6000) {
          this.handleAttentionSample(this.lastCursorPos.x, this.lastCursorPos.y, 'cursor', this.lastCursorPos.target);
        }
      }, DWELL_TICK_MS);

      // Suscripción única a eventos de dominio de AppState
      if (!this.appStateSubscribed && window.AppState && typeof window.AppState.subscribe === 'function') {
        this.appStateSubscribed = true;
        window.AppState.subscribe((event, payload) => {
          if (this.state !== 'RUNNING') return;
          this.handleAppStateEvent(event, payload);
        });
      }
    },

    detachLiveListeners() {
      if (this.boundPointerMove) {
        document.removeEventListener('pointermove', this.boundPointerMove);
        this.boundPointerMove = null;
      }
      if (this.boundDocumentClick) {
        document.removeEventListener('click', this.boundDocumentClick, true);
        this.boundDocumentClick = null;
      }
      if (this.boundResize) {
        window.removeEventListener('resize', this.boundResize);
        this.boundResize = null;
      }
      clearInterval(this.timerInterval);
      this.timerInterval = null;
      clearInterval(this.dwellInterval);
      this.dwellInterval = null;
    },

    // =========================================================================
    // MUESTRAS DE ATENCIÓN SEPARADAS POR TAREA (T1 Y T2) -> HEATMAP + SCANPATH
    // =========================================================================
    handleAttentionSample(rawX, rawY, source, targetEl) {
      if (this.state !== 'RUNNING') return;

      const now = performance.now();
      const minInterval = source === 'webcam' ? GAZE_SAMPLE_INTERVAL_MS : CURSOR_SAMPLE_INTERVAL_MS;
      if (now - this.lastSampleMs < minInterval) return;

      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const x = Math.max(0, Math.min(vw, Math.round(rawX)));
      const y = Math.max(0, Math.min(vh, Math.round(rawY)));

      const zone = resolveUiZone(x, y, targetEl);
      if (!zone) return; // Ignorar zonas propias de la UI de evaluación

      this.lastSampleMs = now;
      this.pushHeatmapPoint(x, y, 2, source);
      this.feedFixationCluster(x, y, now, zone, source);
    },

    pushHeatmapPoint(x, y, value, source) {
      const rx = Math.round(x);
      const ry = Math.round(y);
      const tSec = this.t0 !== null ? round2((performance.now() - this.t0) / 1000) : 0;
      const taskKey = this.activeTask === 'T2' ? 'T2' : 'T1';

      const pt = {
        x: rx,
        y: ry,
        value,
        t: tSec,
        task: taskKey,
        subtarea_hta: getSubtaskLabel(this.activeSubtask),
        source
      };
      this.heatmapPoints.push(pt);
      this.heatmapPointsByTask[taskKey].push(pt);
    },

    feedFixationCluster(x, y, now, zone, source) {
      const pf = this.pendingFixation;
      if (!pf || pf.task !== this.activeTask) {
        if (pf) this.commitPendingFixation(now);
        this.pendingFixation = {
          sumX: x,
          sumY: y,
          count: 1,
          cx: x,
          cy: y,
          startMs: now,
          lastMs: now,
          task: this.activeTask,
          subtask: this.activeSubtask,
          zone,
          source
        };
        return;
      }

      const dist = Math.hypot(x - pf.cx, y - pf.cy);
      const sameComponent = zone === pf.zone;
      const withinRadius = dist <= FIXATION_RADIUS_PX;

      // Mantener la misma fijación mientras siga en el mismo componente AOI o dentro del radio de 110 px
      if (sameComponent || withinRadius) {
        pf.sumX += x;
        pf.sumY += y;
        pf.count += 1;
        pf.cx = pf.sumX / pf.count;
        pf.cy = pf.sumY / pf.count;
        pf.lastMs = now;
        if (!isGenericZone(zone) && isGenericZone(pf.zone)) {
          pf.zone = zone;
        }
      } else {
        this.commitPendingFixation(now);
        this.pendingFixation = {
          sumX: x,
          sumY: y,
          count: 1,
          cx: x,
          cy: y,
          startMs: now,
          lastMs: now,
          task: this.activeTask,
          subtask: this.activeSubtask,
          zone,
          source
        };
      }
    },

    commitPendingFixation(endMs) {
      const pf = this.pendingFixation;
      this.pendingFixation = null;
      if (!pf || this.t0 === null) return;

      const effectiveEnd = Number.isFinite(endMs)
        ? Math.max(pf.lastMs, Math.min(endMs, pf.lastMs + 1200))
        : pf.lastMs;
      const durationMs = Math.round(effectiveEnd - pf.startMs);
      // Exigir permanencia continua mínima de 650 ms para ignorar barridos rápidos de paso
      if (durationMs < FIXATION_MIN_MS) return;

      this.appendScanpathPoint({
        x: Math.round(pf.cx),
        y: Math.round(pf.cy),
        timestampMs: pf.startMs,
        duracionMs: durationMs,
        tarea: pf.task,
        subtareaHta: getSubtaskLabel(pf.subtask || this.activeSubtask),
        zonaUi: pf.zone || 'Interfaz General',
        tipo: pf.source === 'webcam' ? 'fijacion_mirada' : 'fijacion_cursor',
        isActionClick: false
      });
    },

    appendScanpathPoint({ x, y, timestampMs, duracionMs, tarea, subtareaHta, zonaUi, tipo, isActionClick = false }) {
      if (this.t0 === null) return;

      const taskKey = tarea === 'T2' ? 'T2' : 'T1';
      const taskList = this.scanpathByTask[taskKey];
      const tsSec = round2(Math.max(0, (timestampMs - this.t0) / 1000));
      const resolvedZone = zonaUi || 'Interfaz General';
      const last = taskList[taskList.length - 1];

      // Regla AOI: no incrementar el número si continúa en el mismo componente UI o dentro de 110 px
      if (last) {
        const sameAoi = last.zona_ui === resolvedZone;
        const closeSpatial = Math.hypot(x - last.x, y - last.y) <= FIXATION_RADIUS_PX;
        if (sameAoi || closeSpatial) {
          const addMs = Math.max(120, Math.round(duracionMs));
          const prevW = Math.max(1, last.duracion_ms);
          last.duracion_ms = Math.round(last.duracion_ms + addMs);
          if (isActionClick) {
            last.x = Math.round(x);
            last.y = Math.round(y);
            last.tipo = last.tipo === 'clic' ? 'clic' : 'fijacion+clic';
          } else {
            last.x = Math.round((last.x * prevW + x * addMs) / (prevW + addMs));
            last.y = Math.round((last.y * prevW + y * addMs) / (prevW + addMs));
          }
          if (!isGenericZone(resolvedZone) && isGenericZone(last.zona_ui)) {
            last.zona_ui = resolvedZone;
          }
          this.updateFloatingPillUI();
          return;
        }
      }

      // Nuevo punto numerado (1, 2, 3...) únicamente ante cambio real de AOI o clic de acción en otro componente
      const orden = taskList.length + 1;
      const point = {
        orden,
        x: Math.round(x),
        y: Math.round(y),
        timestamp_seg: tsSec,
        duracion_ms: Math.max(isActionClick ? 250 : FIXATION_MIN_MS, Math.round(duracionMs)),
        tarea: taskKey,
        subtarea_hta: subtareaHta || getSubtaskLabel(this.activeSubtask),
        zona_ui: resolvedZone,
        tipo: tipo || 'fijacion'
      };
      taskList.push(point);
      this.scanpathPoints.push(point);

      this.updateFloatingPillUI();
    },

    compressScanpathPoints(points, maxPoints = SCANPATH_MAX_POINTS) {
      return compressScanpathPoints(points, maxPoints);
    },

    // =========================================================================
    // CLICS RELEVANTES Y EVENTOS SEMÁNTICOS DE DATAFORGE (ETIQUETADOS POR HTA)
    // =========================================================================
    inferHtaLeafForClick(target, zone, actionAttr) {
      if (this.activeTask === 'T1') {
        if (
          target.closest('#header-task-wrapper') ||
          target.closest('#modal-consigna-image') ||
          target.closest('#btn-open-consigna-preview') ||
          actionAttr === 'open-consigna-modal'
        ) {
          return '1.1.1';
        }
        if (
          target.closest('#btn-open-deliverable') ||
          target.closest('#modal-deliverable') ||
          target.closest('#modal-stage-prompt') ||
          actionAttr === 'open-stage-prompt' ||
          target.closest('#btn-complete-export-guide')
        ) {
          return '1.4.3';
        }
        if (
          target.closest('#btn-complete-download-png') ||
          target.closest('#btn-complete-download-svg')
        ) {
          return '1.4.2';
        }
        if (target.closest('[data-parallel-choice-bar]')) {
          return '1.3.1.2';
        }
        if (
          target.closest('#artifact-panel') ||
          target.closest('#btn-edge-artifact') ||
          target.closest('#btn-toggle-artifact-header') ||
          target.closest('#modal-artifact-zoom')
        ) {
          return '1.3.3.2';
        }
        if (window.AppState && window.AppState.getUnlockedCount() === 0) {
          if (target.closest('#seed-consigna-preview-card')) return '1.1.1';
          if (target.closest('#chat-composer-footer')) return '1.1.1';
        }
        // Si ya están verificadas 01..04 (o 05 está abierta), cualquier verificación/revisión pertenece a 1.4
        const stId = inferStageFromElement(target);
        const s03Done = window.AppState && window.AppState.isStageVerified && window.AppState.isStageVerified('03');
        const s04Done = window.AppState && window.AppState.isStageVerified && window.AppState.isStageVerified('04');
        if (stId === '05' || (s03Done && s04Done && target.closest('#chat-composer-footer'))) {
          return '1.4.1.2';
        }
        if (actionAttr === 'verify-stage') {
          return '1.2.3.1';
        }
        if (actionAttr === 'ask-stage' || actionAttr === 'explain-stage' || actionAttr === 'ask-quick-question') {
          return '1.2.2.4';
        }
        if (
          actionAttr === 'set-assumption-chip' ||
          actionAttr === 'start-refine' ||
          actionAttr === 'apply-refine-preset' ||
          actionAttr === 'toggle-code-edit' ||
          target.closest('[data-form="add-custom-assumption"]')
        ) {
          return '1.2.3.2';
        }
        if (target.closest('.code-surface') || target.closest('[data-seq-step="3"]')) {
          return '1.2.2.3';
        }
        if (target.closest('#chat-composer-footer')) {
          return '1.2.1.2';
        }
        return '1.2.2.1';
      }

      // En T2 (Refinamiento)
      if (actionAttr === 'apply-optimal-fix') {
        return '2.3.1.1';
      }
      if (actionAttr === 'verify-stage') {
        return '2.4.2.1';
      }
      if (actionAttr === 'sync-reverify' || actionAttr === 'sync-all-dependents') {
        return '2.4.1.1';
      }
      if (actionAttr === 'reset-stage' || actionAttr === 'discard-stage-hypothesis' || actionAttr === 'undo-adopt-hypothesis') {
        return '2.4.2.2';
      }
      if (actionAttr === 'adopt-stage-hypothesis') {
        return '2.3.2.2';
      }
      if (target.closest('#btn-open-deliverable') || target.closest('#modal-deliverable')) {
        return '2.4.3';
      }
      if (actionAttr === 'set-global-load-rate' || actionAttr === 'set-load-rate') {
        const clickable = target.closest('[data-rate]');
        const rate = clickable ? parseInt(clickable.getAttribute('data-rate'), 10) : 0;
        return rate >= 10000 ? '2.2.1.2' : '2.2.1.1';
      }
      if (
        target.closest('#artifact-load-selector') ||
        target.closest('#header-collapsed-load-pill') ||
        target.closest('#artifact-live-metrics') ||
        target.closest('[data-load-health-banner]') ||
        target.closest('[data-load-health-pill]')
      ) {
        return '2.2.3';
      }
      if (
        actionAttr === 'fork-from-stage' ||
        actionAttr === 'start-refine' ||
        actionAttr === 'apply-refine-preset' ||
        target.closest('#fork-contextual-popover')
      ) {
        return '2.3.2.1';
      }
      if (actionAttr === 'select-split-side' || target.closest('[data-split-col="hypothesis"]')) {
        return '2.3.2.2';
      }
      if (
        actionAttr === 'set-assumption-chip' ||
        actionAttr === 'toggle-advanced-assumptions' ||
        actionAttr === 'remove-custom-assumption' ||
        target.closest('[data-core-assumptions]') ||
        target.closest('[data-advanced-assumptions]') ||
        target.closest('[data-form="add-custom-assumption"]')
      ) {
        return '2.3.1.1';
      }
      if (actionAttr === 'toggle-code-edit' || target.closest('[data-manual-code]')) {
        return '2.3.1.2';
      }
      if (actionAttr === 'ask-stage' || actionAttr === 'explain-stage' || actionAttr === 'ask-quick-question') {
        return '2.1.3';
      }
      if (target.closest('.code-surface') || target.closest('[data-seq-step="3"]')) {
        return '2.1.2.2';
      }
      return '2.1.1';
    },

    inferSubtaskForClick(target, zone, actionAttr) {
      const leaf = this.inferHtaLeafForClick(target, zone, actionAttr);
      return getSubtaskFromHtaCode(leaf) || (this.activeTask === 'T2' ? '2.1' : '1.2');
    },

    handleUiClick(e) {
      if (this.state !== 'RUNNING') return;
      const target = e.target instanceof Element ? e.target : null;
      if (!target || isTelemetryUiElement(target)) return;

      const x = Math.round(e.clientX);
      const y = Math.round(e.clientY);
      const now = performance.now();
      const zone = resolveUiZone(x, y, target) || 'Interfaz General';
      const stageId = inferStageFromElement(target);

      const clickable = target.closest('button, a, [role="button"], input, select, textarea');
      const actionAttr = clickable ? clickable.getAttribute('data-action') : null;
      const inferredLeaf = this.inferHtaLeafForClick(target, zone, actionAttr);
      if (!this.isActiveTaskFrozen()) {
        const shouldClosePrev = Boolean(
          this.activeHtaLeafCode &&
          this.activeHtaLeafCode !== inferredLeaf &&
          this.activeHtaLeafCode !== '2.4.2.1'
        );
        this.switchActiveHtaLeaf(inferredLeaf, now, { markPrevDone: shouldClosePrev });
      }

      // Peso mayor en heatmap para clics explícitos (todas las muestras crudas siguen al mapa de calor)
      this.pushHeatmapPoint(x, y, 6, 'clic');

      // Consolidar fijación previa válida (>= 650 ms) y registrar clic de acción en AOI
      const prevPendingDur = (this.pendingFixation && this.pendingFixation.task === this.activeTask && this.pendingFixation.zone === zone)
        ? Math.max(0, Math.round(now - this.pendingFixation.startMs))
        : 0;
      this.commitPendingFixation(now);

      if (clickable) {
        this.appendScanpathPoint({
          x,
          y,
          timestampMs: now,
          duracionMs: Math.max(320, prevPendingDur),
          tarea: this.activeTask,
          subtareaHta: getSubtaskLabel(this.activeSubtask),
          zonaUi: zone,
          tipo: 'clic',
          isActionClick: true
        });
      }

      const labelText = clickable
        ? (clickable.getAttribute('aria-label') || clickable.innerText || clickable.id || actionAttr || clickable.tagName)
        : zone;
      const cleanLabel = String(labelText || '').replace(/\s+/g, ' ').trim().slice(0, 72);

      if (clickable) {
        this.recordAction('clic_ui', stageId, `${zone}: ${cleanLabel}`, inferredLeaf);
      }
    },

    handleAppStateEvent(event, payload) {
      if (this.state !== 'RUNNING') return;
      const p = payload || {};
      const now = performance.now();

      switch (event) {
        case 'stage_unlocked': {
          const stageId = p.stageId || '-';
          if (this.activeTask === 'T1' && this.estadoT1 !== 'completada') {
            if (stageId === '01') {
              // Cierra 1.1.1 (lectura del enunciado) y marca las extracciones automáticas de 1.1.2 / 1.1.3
              this.markHtaLeavesCompleted([
                '1.1.1', '1.1.2.1', '1.1.2.2.1', '1.1.2.2.2', '1.1.2.3', '1.1.2.4',
                '1.1.3.1', '1.1.3.2', '1.2.1.1', '1.2.1.2', '1.2.1.3', '1.2.2.2'
              ], now);
              this.switchActiveHtaLeaf('1.2.2.1', now);
              this.recordAction('etapa_desbloqueada', stageId, `Etapa ${stageId} desbloqueada`, '1.2.1.2');
            } else if (stageId === '02') {
              this.markHtaLeavesCompleted(['1.2.1.2', '1.2.1.3', '1.2.2.2', '1.3.1.1', '1.3.2.1'], now);
              this.switchActiveHtaLeaf('1.2.2.1', now);
              this.recordAction('etapa_desbloqueada', stageId, `Etapa ${stageId} desbloqueada (enlace automático 01 → 02)`, '1.3.1.1');
            } else if (stageId === '03' || stageId === '04') {
              // Cierra 1.3.1.2 (bifurcación paralela) y registra enlaces determinísticos del SVG
              this.markHtaLeavesCompleted(['1.2.1.1', '1.2.1.2', '1.2.1.3', '1.2.2.2', '1.3.1.1', '1.3.1.2', '1.3.2.1', '1.3.2.2'], now);
              this.switchActiveHtaLeaf('1.2.2.1', now);
              this.recordAction('etapa_desbloqueada', stageId, `Etapa paralela ${stageId} desbloqueada (03 ∥ 04)`, '1.3.1.2');
            } else if (stageId === '05') {
              this.markHtaLeavesCompleted(['1.2.1.2', '1.2.1.3', '1.2.2.2', '1.3.1.1', '1.3.2.1', '1.3.2.2', '1.3.3.1', '1.3.3.2'], now);
              this.switchActiveHtaLeaf('1.4.1.2', now);
              this.recordAction('etapa_desbloqueada', stageId, `Etapa final ${stageId} desbloqueada (consolidación 5/5)`, '1.4.1.2');
            } else {
              this.switchActiveHtaLeaf('1.2.2.1', now);
              this.recordAction('etapa_desbloqueada', stageId, `Etapa ${stageId} desbloqueada`, '1.2.1.2');
            }
          } else {
            this.recordAction('etapa_desbloqueada', stageId, `Etapa ${stageId} desbloqueada`, '2.1.1');
          }
          break;
        }

        case 'stage_verified': {
          const verifiedCount = window.AppState ? window.AppState.getVerifiedCount() : 0;
          const totalStages = window.AppState ? window.AppState.getTotalStages() : 5;
          const status = p.result && p.result.status ? p.result.status : 'ok';
          const stageId = p.stageId || '-';

          if (this.activeTask === 'T1' && this.estadoT1 !== 'completada') {
            const completesT1 = Boolean(p.justCompletedPipeline || verifiedCount >= totalStages);
            if (completesT1) {
              this.switchActiveHtaLeaf('1.4.1.2', now, { markPrevDone: true });
              this.recordAction(
                'etapa_verificada',
                stageId,
                `Etapa ${stageId} verificada (${verifiedCount}/${totalStages} · estado: ${status}) — Cierre T1`,
                '1.4.1.2'
              );
              this.completeTask1AndStartTask2(now, stageId);
            } else {
              this.markHtaLeavesCompleted(['1.2.2.1', '1.2.2.3', '1.2.3.1'], now);
              this.recordAction(
                'etapa_verificada',
                stageId,
                `Etapa ${stageId} verificada (${verifiedCount}/${totalStages} · estado: ${status})`,
                '1.2.3.1'
              );

              // Preparar siguiente hoja HTA según las rutas desbloqueadas tras verificar
              const nextAvail = Array.isArray(p.newlyUnlockedNext) ? p.newlyUnlockedNext : [];
              const s03Done = window.AppState && window.AppState.isStageVerified('03');
              const s04Done = window.AppState && window.AppState.isStageVerified('04');
              if (nextAvail.length > 1) {
                // Tras Etapa 02 -> bifurcación paralela 03 ∥ 04 (HTA 1.3.1.2)
                this.switchActiveHtaLeaf('1.3.1.2', now);
              } else if (nextAvail.includes('05') || (s03Done && s04Done)) {
                // Tras completar ambas ramas paralelas -> consolidación final en Etapa 05 (HTA 1.4.1.2)
                this.switchActiveHtaLeaf('1.4.1.2', now);
              } else if (nextAvail.includes('03') || nextAvail.includes('04')) {
                this.switchActiveHtaLeaf('1.2.1.1', now);
              } else {
                this.switchActiveHtaLeaf('1.2.1.2', now);
              }
            }
          } else if (this.activeTask === 'T2') {
            const isModifiedStage = this.modifiedStagesInT2.has(String(stageId));
            const closesT2 = this.estadoT2 === 'en_curso' && isModifiedStage;

            this.recordAction(
              'etapa_verificada',
              stageId,
              closesT2
                ? `Etapa ${stageId} modificada re-confirmada en T2 (${verifiedCount}/${totalStages} · estado: ${status})`
                : `Etapa ${stageId} verificada en T2 sin modificación previa (${verifiedCount}/${totalStages} · estado: ${status})`,
              closesT2 ? '2.4.2.1' : '2.4.1.3'
            );

            // DISPARADOR EXACTO DE CIERRE DE T2: re-confirmar una fase presente en modifiedStagesInT2
            if (closesT2) {
              this.completeTask2(stageId, now);
            }
          }
          break;
        }

        case 'all_verified':
          if (this.activeTask === 'T1' && this.estadoT1 !== 'completada') {
            this.switchActiveHtaLeaf('1.4.1.2', now, { markPrevDone: true });
            this.recordAction('pipeline_completado', '05', 'Todas las etapas verificadas (5/5)', '1.4.1.2');
            this.completeTask1AndStartTask2(now, '05');
          } else {
            this.recordAction('pipeline_completado', '05', 'Todas las etapas verificadas (5/5)', '2.4.3');
          }
          break;

        case 'global_load_changed': {
          const rate = p.rate || 0;
          const hasBottleneck = Array.isArray(p.bottleneckStages) && p.bottleneckStages.length > 0;
          const bStr = hasBottleneck
            ? ` · cuellos: ${p.bottleneckStages.join(', ')}`
            : ' · saludable';

          if (this.activeTask === 'T2') {
            this.milestones.t2LoadTested = true;
            const loadLeaf = rate >= 10000 ? '2.2.1.2' : '2.2.1.1';
            if (this.estadoT2 === 'en_curso') {
              // Al evaluar 10k/15k, el nivel moderado base (5k) ya actuó como línea de referencia
              if (rate >= 10000 && this.htaNodeStats['2.2.1.1'].estado !== 'completada') {
                this.markHtaLeafCompleted('2.2.1.1', now);
              }
              this.switchActiveHtaLeaf(loadLeaf, now, { markPrevDone: true });
              this.markHtaLeavesCompleted([loadLeaf, '2.2.2.1', '2.2.2.2'], now);
              if (this.modifiedStagesInT2.size > 0) {
                this.markHtaLeafCompleted('2.4.1.3', now);
              }
              // Tras detectar cuello de botella (o cambio de carga), el participante inspecciona 2.2.3
              if (hasBottleneck) {
                this.switchActiveHtaLeaf('2.2.3', now);
              }
            }
            this.recordAction('carga_global_cambiada', '-', `Carga global ${rate} ev/s${bStr}`, loadLeaf);
          } else {
            this.recordAction('carga_global_cambiada', '-', `Carga global ${rate} ev/s${bStr}`, '1.3.3.2');
          }
          break;
        }

        case 'assumption_updated': {
          const keys = Array.isArray(p.changedKeys) ? p.changedKeys.join(', ') : 'parámetros';
          const stageId = p.stageId || '-';
          const actName = p.isOptimalFix ? 'optimizacion_carga_aplicada' : 'asuncion_editada';
          const detailTxt = p.isOptimalFix
            ? `Optimización de carga en Etapa ${stageId}: ${keys}`
            : `Ajuste en Etapa ${stageId}: ${keys}`;

          if (this.activeTask === 'T2') {
            if (this.estadoT2 === 'en_curso') {
              if (this.activeHtaLeafCode === '2.2.3') {
                this.markHtaLeafCompleted('2.2.3', now);
              }
              this.switchActiveHtaLeaf('2.3.1.1', now, { markPrevDone: true });
              this.markHtaLeavesCompleted(['2.3.1.1', '2.4.1.1', '2.4.1.2', '2.4.1.3'], now);
              // Marcar etapa modificada en T2 (NO cierra T2 hasta re-verificar)
              this.markStageModifiedInT2(stageId, now);
              // Tras editar el parámetro, el usuario coteja el cambio en el código reactivo (2.3.1.2)
              this.switchActiveHtaLeaf('2.3.1.2', now);
            }
            this.recordAction(actName, stageId, detailTxt, '2.3.1.1');
          } else {
            this.switchActiveHtaLeaf('1.2.3.2', now);
            this.markHtaLeafCompleted('1.2.3.2', now);
            this.recordAction(actName, stageId, detailTxt, '1.2.3.2');
          }
          break;
        }

        case 'hypothesis_updated': {
          const keys = Array.isArray(p.changedKeys) ? p.changedKeys.join(', ') : 'parámetros';
          const stageId = p.stageId || '-';
          const actName = p.isOptimalFix ? 'optimizacion_carga_hipotesis' : 'asuncion_hipotesis_editada';

          if (this.activeTask === 'T2') {
            if (this.estadoT2 === 'en_curso') {
              this.switchActiveHtaLeaf('2.3.1.1', now);
              this.markHtaLeafCompleted('2.3.1.1', now);
              this.milestones.t2AdjustmentMade = true;
            }
            this.recordAction(actName, stageId, `Ajuste en hipótesis de Etapa ${stageId}: ${keys}`, '2.3.1.1');
          } else {
            this.recordAction(actName, stageId, `Ajuste en hipótesis de Etapa ${stageId}: ${keys}`, '1.2.3.2');
          }
          break;
        }

        case 'refine_mode_changed': {
          if (p.stageId && this.activeTask === 'T2' && this.estadoT2 === 'en_curso') {
            this.switchActiveHtaLeaf('2.3.2.1', now, { markPrevDone: this.activeHtaLeafCode === '2.2.3' });
          }
          break;
        }

        case 'intent_refined': {
          const stageId = p.stageId || '-';
          if (this.activeTask === 'T2') {
            if (this.estadoT2 === 'en_curso') {
              this.switchActiveHtaLeaf('2.3.2.2', now, { markPrevDone: true });
              this.markHtaLeavesCompleted(['2.3.2.1', '2.3.2.2', '2.3.2.3', '2.4.1.1', '2.4.1.2', '2.4.1.3'], now);
              // Marcar etapa modificada en T2 (NO cierra T2 hasta re-verificar)
              this.markStageModifiedInT2(stageId, now);
              this.switchActiveHtaLeaf('2.3.2.3', now);
            }
            this.recordAction('intencion_refinada', stageId, `Prompt refinado en Etapa ${stageId}`, '2.3.2.2');
          } else {
            this.switchActiveHtaLeaf('1.2.3.2', now);
            this.markHtaLeafCompleted('1.2.3.2', now);
            this.recordAction('intencion_refinada', stageId, `Prompt refinado en Etapa ${stageId}`, '1.2.3.2');
          }
          break;
        }

        case 'code_edited': {
          const stageId = p.stageId || '-';
          if (this.activeTask === 'T2') {
            if (this.estadoT2 === 'en_curso') {
              this.switchActiveHtaLeaf('2.3.1.2', now, { markPrevDone: this.activeHtaLeafCode === '2.2.3' });
              this.markHtaLeafCompleted('2.3.1.2', now);
              // Edición manual de código marca etapa como modificada en T2
              this.markStageModifiedInT2(stageId, now);
            }
            this.recordAction('codigo_editado', stageId, `Código editado manualmente en Etapa ${stageId}`, '2.3.1.2');
          } else {
            this.switchActiveHtaLeaf('1.2.3.2', now);
            this.markHtaLeafCompleted('1.2.3.2', now);
            this.recordAction('codigo_editado', stageId, `Código editado manualmente en Etapa ${stageId}`, '1.2.3.2');
          }
          break;
        }

        case 'stage_reset': {
          const stageId = p.stageId || '-';
          if (this.activeTask === 'T2') {
            if (this.estadoT2 === 'en_curso') {
              this.switchActiveHtaLeaf('2.4.2.2', now);
              this.markHtaLeafCompleted('2.4.2.2', now);
            }
            this.recordAction('etapa_restablecida', stageId, `Etapa ${stageId} restablecida`, '2.4.2.2');
          } else {
            this.recordAction('etapa_restablecida', stageId, `Etapa ${stageId} restablecida`, '1.2.3.2');
          }
          break;
        }

        case 'dependents_synced': {
          const ids = Array.isArray(p.stageIds) ? p.stageIds.join(', ') : '-';
          if (this.activeTask === 'T2') {
            if (this.estadoT2 === 'en_curso') {
              this.switchActiveHtaLeaf('2.4.1.1', now);
              this.markHtaLeavesCompleted(['2.4.1.1', '2.4.1.2'], now);
            }
            this.recordAction('dependientes_sincronizados', ids, `Etapas dependientes sincronizadas: ${ids}`, '2.4.1.1');
          } else {
            this.recordAction('dependientes_sincronizados', ids, `Etapas dependientes sincronizadas: ${ids}`, '1.3.1.1');
          }
          break;
        }

        case 'hypothesis_created': {
          const stageId = p.stageId || p.forkedFromStageId || '-';
          const hypTitle = (p.hypothesis && p.hypothesis.title) || p.title || 'Nueva hipótesis';
          if (this.activeTask === 'T2') {
            if (this.estadoT2 === 'en_curso') {
              // Solo abrir bifurcación NO cierra T2 ni cuenta como modificación aplicada en base aún
              this.switchActiveHtaLeaf('2.3.2.1', now, { markPrevDone: this.activeHtaLeafCode === '2.2.3' });
              this.markHtaLeafCompleted('2.3.2.1', now);
              this.milestones.t2AdjustmentMade = true;
            }
            this.recordAction(
              p.replaced ? 'hipotesis_reemplazada' : 'hipotesis_creada',
              stageId,
              `Split Card en Etapa ${stageId}: ${hypTitle}`,
              '2.3.2.1'
            );
          } else {
            this.recordAction(
              p.replaced ? 'hipotesis_reemplazada' : 'hipotesis_creada',
              stageId,
              `Split Card en Etapa ${stageId}: ${hypTitle}`,
              '1.3.1.2'
            );
          }
          break;
        }

        case 'split_side_selected': {
          const stageId = p.stageId || '-';
          if (this.activeTask === 'T2') {
            if (this.estadoT2 === 'en_curso') {
              this.switchActiveHtaLeaf('2.3.2.2', now);
              this.markHtaLeafCompleted('2.3.2.2', now);
            }
            this.recordAction(
              'hipotesis_seleccionada',
              stageId,
              `Vista activa en mapa: ${p.side === 'hypothesis' ? 'Hipótesis' : 'Base'} (Etapa ${stageId})`,
              '2.3.2.2'
            );
          } else {
            this.recordAction(
              'hipotesis_seleccionada',
              stageId,
              `Vista activa en mapa: ${p.side === 'hypothesis' ? 'Hipótesis' : 'Base'} (Etapa ${stageId})`,
              '1.3.3.2'
            );
          }
          break;
        }

        case 'hypothesis_adopted': {
          const stageId = p.stageId || '-';
          if (this.activeTask === 'T2') {
            if (this.estadoT2 === 'en_curso') {
              // Adoptar hipótesis registra la etapa en modifiedStagesInT2, pero NO cierra T2 hasta re-verificarla
              this.markStageModifiedInT2(stageId, now);
              this.markHtaLeavesCompleted(['2.3.2.1', '2.3.2.2', '2.3.2.3', '2.4.1.1', '2.4.1.2', '2.4.1.3'], now);
              this.switchActiveHtaLeaf('2.4.2.1', now);
            }
            this.recordAction(
              'hipotesis_adoptada',
              stageId,
              `${p.adopted ? p.adopted.title : 'Hipótesis'} adoptada en Etapa ${stageId} (pendiente re-confirmar)`,
              '2.3.2.3'
            );
          } else {
            this.recordAction(
              'hipotesis_adoptada',
              stageId,
              `${p.adopted ? p.adopted.title : 'Hipótesis'} adoptada en Etapa ${stageId}`,
              '1.2.3.1'
            );
          }
          break;
        }

        case 'hypothesis_discarded': {
          const stageId = p.stageId || '-';
          if (this.activeTask === 'T2') {
            if (this.estadoT2 === 'en_curso') {
              this.switchActiveHtaLeaf('2.4.2.2', now);
              this.markHtaLeafCompleted('2.4.2.2', now);
            }
            this.recordAction(
              'hipotesis_descartada',
              stageId,
              `${p.discarded ? p.discarded.title : 'Hipótesis'} descartada en Etapa ${stageId}`,
              '2.4.2.2'
            );
          } else {
            this.recordAction(
              'hipotesis_descartada',
              stageId,
              `${p.discarded ? p.discarded.title : 'Hipótesis'} descartada en Etapa ${stageId}`,
              '1.2.3.2'
            );
          }
          break;
        }

        case 'hypothesis_undo_adopted': {
          const stageId = p.stageId || '-';
          if (this.activeTask === 'T2') {
            if (this.estadoT2 === 'en_curso') {
              this.switchActiveHtaLeaf('2.4.2.2', now);
              this.markHtaLeafCompleted('2.4.2.2', now);
              const baseSt = window.AppState && window.AppState.stages ? window.AppState.stages[stageId] : null;
              if (!baseSt || !baseSt.unverifiedChanges) {
                this.modifiedStagesInT2.delete(String(stageId));
              }
            }
            this.recordAction('hipotesis_deshecha', stageId, `Adopción deshecha en Etapa ${stageId}`, '2.4.2.2');
          } else {
            this.recordAction('hipotesis_deshecha', stageId, `Adopción deshecha en Etapa ${stageId}`, '1.2.3.2');
          }
          break;
        }

        case 'stage_focused': {
          const stageId = p.stageId || '-';
          if (this.activeTask === 'T2') {
            if (this.estadoT2 === 'en_curso') {
              if (this.activeHtaLeafCode && this.activeHtaLeafCode !== '2.4.2.1') {
                this.markHtaLeafCompleted(this.activeHtaLeafCode, now);
              }
              this.markHtaLeafCompleted('2.1.1', now);
              this.switchActiveHtaLeaf('2.1.2.1', now, { markPrevDone: true });
            }
            this.recordAction('etapa_enfocada', stageId, `Inspección de Etapa ${stageId}`, '2.1.1');
          } else {
            this.recordAction('etapa_enfocada', stageId, `Inspección de Etapa ${stageId}`, '1.3.3.2');
          }
          break;
        }

        case 'stage_qa_added': {
          const stageId = p.stageId || '-';
          const leaf = this.activeTask === 'T2' ? '2.1.3' : '1.2.2.4';
          if (!this.isActiveTaskFrozen()) {
            this.switchActiveHtaLeaf(leaf, now);
            this.markHtaLeafCompleted(leaf, now);
          }
          this.recordAction('pregunta_etapa', stageId, `Pregunta anidada en Etapa ${stageId}`, leaf);
          break;
        }

        case 'general_qa_added': {
          const leaf = this.activeTask === 'T1' ? '1.2.2.4' : '2.1.3';
          if (!this.isActiveTaskFrozen()) {
            this.switchActiveHtaLeaf(leaf, now);
            this.markHtaLeafCompleted(leaf, now);
          }
          this.recordAction('pregunta_general', '-', 'Consulta general enviada al asistente', leaf);
          break;
        }

        case 'ephemeral_notice_changed': {
          if (p && p.message && this.activeTask === 'T1' && this.estadoT1 !== 'completada') {
            this.markHtaLeafCompleted('1.3.2.2', now);
            this.recordAction('validacion_flujo_aviso', p.stageId || '-', String(p.message).slice(0, 96), '1.3.2.2');
          }
          break;
        }

        case 'stage_feedback_error': {
          const stageId = p.stageId || '-';
          const leaf = this.activeTask === 'T2' ? '2.2.2' : '1.2.3.1';
          if (!this.isActiveTaskFrozen()) {
            this.switchActiveHtaLeaf(leaf, now);
          }
          this.recordAction('feedback_correccion_hito', stageId, `Retroalimentación socrática en Hito ${stageId}`, leaf);
          break;
        }

        case 'stage_restructured': {
          const stageId = p.stageId || '-';
          const leaf = this.activeTask === 'T2' ? '2.3.1.1' : '1.2.3.2';
          if (this.activeTask === 'T2' && this.estadoT2 === 'en_curso') {
            this.markStageModifiedInT2(stageId, now);
          }
          this.recordAction('hito_reestructurado', stageId, `Hito ${stageId} reabierto para reestructurar enfoque`, leaf);
          break;
        }

        case 'theme_changed':
          this.recordAction('tema_cambiado', '-', `Tema cambiado a ${String(payload)}`, this.activeHtaLeafCode || this.activeSubtask);
          break;

        default:
          break;
      }
    },

    recordAction(accion, etapa, detalle, htaCodeOrSubtask) {
      if (this.state !== 'RUNNING' && this.state !== 'FINISHING') return;
      if (this.t0 === null) return;

      const resolvedCode = (htaCodeOrSubtask && HTA_NODE_MAP[htaCodeOrSubtask])
        ? htaCodeOrSubtask
        : (HTA_SUBTASK_DEFAULT_LEAF[htaCodeOrSubtask] || this.activeHtaLeafCode || this.activeSubtask);
      const subCode = getSubtaskFromHtaCode(resolvedCode) || this.activeSubtask;
      const nodeMeta = HTA_NODE_MAP[resolvedCode];
      const taskForAction = (nodeMeta && (nodeMeta.tarea_principal === 'T1' || nodeMeta.tarea_principal === 'T2'))
        ? nodeMeta.tarea_principal
        : this.activeTask;
      const tsSec = round2(Math.max(0, (performance.now() - this.t0) / 1000));

      this.actions.push({
        timestamp_seg: tsSec,
        tarea: taskForAction,
        codigo_hta: resolvedCode,
        nombre_item_hta: getHtaNodeName(resolvedCode),
        subtarea_hta: getSubtaskLabel(subCode),
        accion: String(accion || 'evento'),
        etapa: String(etapa || '-'),
        detalle: String(detalle || '')
      });
    },

    // =========================================================================
    // CONSTRUCCIÓN JERÁRQUICA DEL REPORTE COMPLETO DEL ÁRBOL HTA (75 ÍTEMS)
    // =========================================================================
    buildHtaTreeReport(endMs, finalEstadoT1, finalEstadoT2, finalT1Ms, finalT2Ms) {
      const resolved = Object.create(null);

      // 1. Poblar todas las hojas con los tiempos y marcas reales recolectadas
      HTA_TREE_NODES.forEach((node) => {
        if (!node.isLeaf) return;
        const st = this.htaNodeStats[node.codigo_hta] || {
          startMs: null,
          endMs: null,
          durationMs: 0,
          estado: 'pendiente'
        };
        resolved[node.codigo_hta] = {
          startMs: st.startMs,
          endMs: st.endMs,
          durationMs: Math.max(0, Number(st.durationMs) || 0),
          estado: st.estado === 'completada' ? 'completada' : 'pendiente'
        };
      });

      // 2. Agregación recursiva bottom-up para cada nodo padre (L4 -> L3 -> L2 -> L1 -> L0)
      const computeParent = (code) => {
        if (resolved[code]) return resolved[code];
        const children = HTA_CHILDREN_MAP[code] || [];
        let minStart = null;
        let maxEnd = null;
        let sumDur = 0;
        let anyDone = false;

        children.forEach((childCode) => {
          const c = computeParent(childCode);
          if (c.startMs !== null) {
            minStart = minStart === null ? c.startMs : Math.min(minStart, c.startMs);
          }
          if (c.endMs !== null) {
            maxEnd = maxEnd === null ? c.endMs : Math.max(maxEnd, c.endMs);
          }
          sumDur += c.durationMs;
          if (c.estado === 'completada') anyDone = true;
        });

        let estado = anyDone ? 'completada' : 'pendiente';
        let durationMs = sumDur;

        // Alinear exactamente las subtareas L2 con sus cronómetros oficiales
        if (HTA_SUBTASK_MAP[code]) {
          const officialSubMs = Math.max(0, Number(this.subtaskDurationsMs[code]) || 0);
          if (Math.abs(officialSubMs - durationMs) > 0.5) {
            durationMs = officialSubMs;
          }
          if (code === '2.4' && finalEstadoT2 !== 'completada') {
            const approved = resolved['2.4.2.1'] && resolved['2.4.2.1'].estado === 'completada';
            const reverted = resolved['2.4.2.2'] && resolved['2.4.2.2'].estado === 'completada';
            estado = (approved || reverted) ? 'completada' : 'pendiente';
          }
        } else if (code === '1') {
          minStart = this.t1StartTime !== null ? this.t1StartTime : minStart;
          maxEnd = this.t1EndTime !== null ? this.t1EndTime : (this.t1StartTime !== null ? endMs : maxEnd);
          durationMs = finalT1Ms;
          estado = finalEstadoT1;
        } else if (code === '2') {
          minStart = this.t2StartTime !== null ? this.t2StartTime : minStart;
          maxEnd = this.t2EndTime !== null ? this.t2EndTime : (this.t2StartTime !== null ? endMs : maxEnd);
          durationMs = finalT2Ms;
          estado = finalEstadoT2;
        } else if (code === '0') {
          minStart = this.t1StartTime !== null ? this.t1StartTime : minStart;
          maxEnd = this.t2EndTime !== null ? this.t2EndTime : endMs;
          durationMs = finalT1Ms + finalT2Ms;
          estado = (finalEstadoT1 === 'completada' && finalEstadoT2 === 'completada')
            ? 'completada'
            : (finalEstadoT1 === 'completada' ? finalEstadoT2 : finalEstadoT1);
        }

        resolved[code] = {
          startMs: minStart,
          endMs: maxEnd,
          durationMs: Math.max(0, durationMs),
          estado
        };
        return resolved[code];
      };

      HTA_TREE_NODES.forEach((node) => computeParent(node.codigo_hta));

      return HTA_TREE_NODES.map((node) => {
        const r = resolved[node.codigo_hta] || { startMs: null, endMs: null, durationMs: 0, estado: 'pendiente' };
        const startSec = (r.startMs !== null && this.t0 !== null)
          ? Math.max(0, (r.startMs - this.t0) / 1000).toFixed(2)
          : '';
        const endSec = (r.endMs !== null && this.t0 !== null)
          ? Math.max(0, (r.endMs - this.t0) / 1000).toFixed(2)
          : '';
        const durSec = (Math.max(0, r.durationMs) / 1000).toFixed(2);
        return {
          participante: this.participantId,
          codigo_hta: node.codigo_hta,
          nivel: node.nivel,
          tarea_principal: node.tarea_principal,
          nombre_item: node.nombre_item,
          tipo_ejecucion: node.tipo_ejecucion,
          timestamp_inicio_seg: startSec,
          timestamp_fin_seg: endSec,
          tiempo_seg: durSec,
          estado: r.estado
        };
      });
    },

    // =========================================================================
    // DETENCIÓN DE WEBGAZER Y RECURSOS
    // =========================================================================
    stopWebGazerSafely() {
      document.body.classList.remove('ux-webgazer-calibrating');
      document.body.classList.add('ux-webgazer-hidden');

      // 1. Detener pistas de cámara ANTES de webgazer.end() porque end() elimina #webgazerVideoFeed del DOM
      try {
        const videoEl = document.getElementById('webgazerVideoFeed');
        if (videoEl && videoEl.srcObject && typeof videoEl.srcObject.getTracks === 'function') {
          videoEl.srcObject.getTracks().forEach(t => t.stop());
          videoEl.srcObject = null;
        }
      } catch (_) {}

      try {
        if (window.webgazer) {
          if (typeof window.webgazer.removeMouseEventListeners === 'function') {
            window.webgazer.removeMouseEventListeners();
          }
          if (typeof window.webgazer.setGazeListener === 'function') {
            window.webgazer.setGazeListener(() => {});
          }
          if (typeof window.webgazer.pause === 'function') {
            window.webgazer.pause();
          }
          if (this.webcamReady && typeof window.webgazer.end === 'function') {
            window.webgazer.end();
          }
        }
      } catch (_) {}

      this.webcamReady = false;
      this.webcamStarting = false;
    },

    // =========================================================================
    // RENDERIZADO DE HEATMAP (heatmap.js) Y SCANPATH SEPARADO POR TAREA (T1/T2)
    // =========================================================================
    getHeatmapPointsForScope(scope) {
      if (scope === 'T1') return this.heatmapPointsByTask.T1 || [];
      if (scope === 'T2') return this.heatmapPointsByTask.T2 || [];
      return this.heatmapPoints || [];
    },

    getScanpathPointsForScope(scope) {
      if (scope === 'T1') return this.scanpathByTask.T1 || [];
      if (scope === 'T2') return this.scanpathByTask.T2 || [];
      return [
        ...(this.scanpathByTask.T1 || []),
        ...(this.scanpathByTask.T2 || [])
      ];
    },

    renderHeatmapOffscreenCanvas(points, vw, vh) {
      const out = document.createElement('canvas');
      out.width = vw;
      out.height = vh;
      if (!window.h337 || !Array.isArray(points) || points.length === 0) {
        return out;
      }

      const tempHost = document.createElement('div');
      tempHost.setAttribute('data-ux-telemetry-ui', 'true');
      tempHost.style.position = 'fixed';
      tempHost.style.left = '-99999px';
      tempHost.style.top = '0';
      tempHost.style.width = `${vw}px`;
      tempHost.style.height = `${vh}px`;
      tempHost.style.pointerEvents = 'none';
      document.body.appendChild(tempHost);

      try {
        const inst = window.h337.create({
          container: tempHost,
          radius: 44,
          maxOpacity: 0.72,
          minOpacity: 0.06,
          blur: 0.85,
          gradient: {
            0.2: '#38bdf8',
            0.45: '#34d399',
            0.7: '#facc15',
            0.88: '#f97316',
            1.0: '#ef4444'
          }
        });

        const gridBins = Object.create(null);
        const mapped = points.map((pt) => {
          const bx = Math.floor(pt.x / 40);
          const by = Math.floor(pt.y / 40);
          const key = `${bx},${by}`;
          gridBins[key] = (gridBins[key] || 0) + pt.value;
          return { x: pt.x, y: pt.y, value: pt.value };
        });
        const binValues = Object.values(gridBins).sort((a, b) => a - b);
        const p90Bin = binValues.length > 0
          ? binValues[Math.min(binValues.length - 1, Math.floor(binValues.length * 0.9))]
          : 8;

        inst.setData({
          max: Math.max(8, Math.round(p90Bin * 1.1)),
          min: 0,
          data: mapped
        });

        const renderedCanvas = tempHost.querySelector('canvas');
        if (renderedCanvas && renderedCanvas.width > 0 && renderedCanvas.height > 0) {
          const ctx = out.getContext('2d');
          ctx.drawImage(renderedCanvas, 0, 0, vw, vh);
        }
      } catch (_) {
      } finally {
        tempHost.remove();
      }

      return out;
    },

    syncHeatmapCanvasData(scope = 'all') {
      const layer = document.getElementById('ux-heatmap-layer');
      if (!layer || !window.h337) return null;

      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      layer.innerHTML = '';

      const host = document.createElement('div');
      host.id = 'ux-heatmap-canvas-host';
      host.style.width = `${vw}px`;
      host.style.height = `${vh}px`;
      layer.appendChild(host);

      this.heatmapInstance = window.h337.create({
        container: host,
        radius: 44,
        maxOpacity: 0.72,
        minOpacity: 0.06,
        blur: 0.85,
        gradient: {
          0.2: '#38bdf8',
          0.45: '#34d399',
          0.7: '#facc15',
          0.88: '#f97316',
          1.0: '#ef4444'
        }
      });

      const sourcePts = this.getHeatmapPointsForScope(scope);
      const gridBins = Object.create(null);
      const points = sourcePts.map((pt) => {
        const bx = Math.floor(pt.x / 40);
        const by = Math.floor(pt.y / 40);
        const key = `${bx},${by}`;
        gridBins[key] = (gridBins[key] || 0) + pt.value;
        return { x: pt.x, y: pt.y, value: pt.value };
      });
      const binValues = Object.values(gridBins).sort((a, b) => a - b);
      const p90Bin = binValues.length > 0
        ? binValues[Math.min(binValues.length - 1, Math.floor(binValues.length * 0.9))]
        : 8;

      try {
        this.heatmapInstance.setData({
          max: Math.max(8, Math.round(p90Bin * 1.1)),
          min: 0,
          data: points
        });
      } catch (_) {}

      return host.querySelector('canvas');
    },

    renderScanpathSvgOverlay(scope = 'T1') {
      const svg = document.getElementById('ux-scanpath-layer');
      if (!svg) return;

      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
      svg.setAttribute('width', String(vw));
      svg.setAttribute('height', String(vh));

      const taskLists = scope === 'all'
        ? [
            compressScanpathPoints(this.scanpathByTask.T1 || [], SCANPATH_MAX_POINTS),
            compressScanpathPoints(this.scanpathByTask.T2 || [], SCANPATH_MAX_POINTS)
          ]
        : [compressScanpathPoints(this.scanpathByTask[scope] || [], SCANPATH_MAX_POINTS)];

      const defs = `
        <defs>
          ${Object.values(TASK_META).map(tm => `
            <marker id="ux-arrow-${tm.code}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="${tm.color}" stroke="#0f172a" stroke-width="0.9"></path>
            </marker>
          `).join('')}
        </defs>
      `;

      let linesHtml = '';
      let circlesHtml = '';

      // Nunca mezclar conexiones entre T1 y T2: cada tarea dibuja su propia cadena 1 -> 2 -> 3... con repulsión visual
      taskLists.forEach((rawPts) => {
        const pts = applyVisualRepulsion(rawPts, vw, vh, SCANPATH_MIN_DRAW_DIST_PX);

        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          const dx = b.drawX - a.drawX;
          const dy = b.drawY - a.drawY;
          const dist = Math.hypot(dx, dy);
          if (dist < 4) continue;

          const rA = a.r + 2;
          const rB = b.r + 6;
          if (dist <= rA + rB) continue;

          const ux = dx / dist;
          const uy = dy / dist;
          const x1 = (a.drawX + ux * rA).toFixed(1);
          const y1 = (a.drawY + uy * rA).toFixed(1);
          const x2 = (b.drawX - ux * rB).toFixed(1);
          const y2 = (b.drawY - uy * rB).toFixed(1);
          const tm = TASK_META[b.tarea] || TASK_META.T1;

          linesHtml += `
            <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"
              stroke="#0f172a" stroke-opacity="0.72" stroke-width="4.8" stroke-linecap="round" />
            <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"
              stroke="${tm.color}" stroke-opacity="0.95" stroke-width="2.6" stroke-linecap="round"
              marker-end="url(#ux-arrow-${tm.code})" />
          `;
        }

        circlesHtml += pts.map((p) => {
          const r = p.r.toFixed(1);
          const tm = TASK_META[p.tarea] || TASK_META.T1;
          const tooltip = `#${p.orden} (${p.tarea} · ${p.subtarea_hta || ''}) · ${p.zona_ui} · t=${p.timestamp_seg}s · ${p.duracion_ms}ms`;
          return `
            <g class="ux-scanpath-node" data-task="${p.tarea}" data-orden="${p.orden}">
              <title>${escHtml(tooltip)}</title>
              <circle cx="${p.drawX}" cy="${p.drawY}" r="${r}" fill="${tm.stroke}" fill-opacity="0.95" stroke="#ffffff" stroke-width="2.6" />
              <text x="${p.drawX}" y="${p.drawY}" text-anchor="middle" dominant-baseline="central"
                fill="#ffffff" font-family="JetBrains Mono, monospace" font-size="13" font-weight="800">${p.orden}</text>
            </g>
          `;
        }).join('');
      });

      svg.innerHTML = `${defs}<g id="ux-scanpath-edges">${linesHtml}</g><g id="ux-scanpath-nodes">${circlesHtml}</g>`;
    },

    drawLegendBanner(ctx, vw, vh, title, subtitle, taskChipCode) {
      const showChips = Boolean(taskChipCode);
      const boxW = Math.min(480, vw - 28);
      const boxH = showChips ? 66 : 46;
      const bx = vw - boxW - 14;
      const by = Math.max(14, vh - boxH - 14);

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 38, 0.92)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(bx, by, boxW, boxH, 10);
      } else {
        ctx.rect(bx, by, boxW, boxH);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(title, bx + 12, by + 9);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.fillText(subtitle, bx + 12, by + 26);

      if (showChips) {
        const items = taskChipCode === 'all'
          ? [
              { color: TASK_META.T1.color, txt: 'T1 Arquitectura inicial' },
              { color: TASK_META.T2.color, txt: 'T2 Refinamiento' }
            ]
          : [
              {
                color: (TASK_META[taskChipCode] || TASK_META.T1).color,
                txt: (TASK_META[taskChipCode] || TASK_META.T1).label
              }
            ];
        let cx = bx + 12;
        const cy = by + 46;
        items.forEach((it) => {
          ctx.fillStyle = it.color;
          ctx.beginPath();
          ctx.arc(cx + 5, cy + 5, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
          ctx.fillText(it.txt, cx + 14, cy - 1);
          cx += ctx.measureText(it.txt).width + 26;
        });
      }
      ctx.restore();
    },

    drawScanpathForTaskOnCanvas(ctx, vw, vh, taskCode) {
      const tm = TASK_META[taskCode] || TASK_META.T1;
      const compressed = compressScanpathPoints(this.scanpathByTask[tm.code] || [], SCANPATH_MAX_POINTS);
      const pts = applyVisualRepulsion(compressed, vw, vh, SCANPATH_MIN_DRAW_DIST_PX);

      // Conexiones direccionales exclusivamente para esta tarea (1 -> 2 -> 3...) con punta de flecha
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b.drawX - a.drawX;
        const dy = b.drawY - a.drawY;
        const dist = Math.hypot(dx, dy);
        if (dist < 4) continue;

        const rA = a.r + 2;
        const rB = b.r + 5;
        if (dist <= rA + rB) continue;

        const ux = dx / dist;
        const uy = dy / dist;
        const x1 = a.drawX + ux * rA;
        const y1 = a.drawY + uy * rA;
        const x2 = b.drawX - ux * rB;
        const y2 = b.drawY - uy * rB;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.lineWidth = 4.8;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = tm.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Punta de flecha direccional (i -> i + 1) con borde de alto contraste
        const angle = Math.atan2(dy, dx);
        const headLen = 10.5;
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fillStyle = tm.color;
        ctx.fill();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.stroke();
        ctx.restore();
      }

      // Círculos numerados 1..N (diámetro 26-44 px escalado por duración, sin solaparse)
      pts.forEach((p) => {
        const r = p.r;
        ctx.save();
        ctx.shadowColor = 'rgba(2, 6, 23, 0.55)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 2;
        ctx.beginPath();
        ctx.arc(p.drawX, p.drawY, r, 0, Math.PI * 2);
        ctx.fillStyle = tm.stroke;
        ctx.globalAlpha = 0.96;
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.globalAlpha = 1;
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(p.orden), p.drawX, p.drawY + 0.5);
        ctx.restore();
      });

      const orderRange = pts.length > 0 ? `1 → ${pts.length}` : '0';
      this.drawLegendBanner(
        ctx,
        vw,
        vh,
        `DATAFORGE · Recorrido ${tm.code} (${tm.shortLabel}) — ${this.participantId}`,
        `Total puntos consolidados: ${pts.length} (orden cronológico ${orderRange})`,
        tm.code
      );
    },

    buildHeatmapPngBase64(baseCanvas, points, vw, vh, title, subtitle) {
      const heatCanvas = this.renderHeatmapOffscreenCanvas(points, vw, vh);
      const out = document.createElement('canvas');
      out.width = vw;
      out.height = vh;
      const ctx = out.getContext('2d');
      ctx.drawImage(baseCanvas, 0, 0, vw, vh);
      if (heatCanvas && heatCanvas.width > 0 && heatCanvas.height > 0 && points.length > 0) {
        ctx.save();
        ctx.globalAlpha = 0.92;
        ctx.drawImage(heatCanvas, 0, 0, vw, vh);
        ctx.restore();
      }
      this.drawLegendBanner(ctx, vw, vh, title, subtitle, null);
      return out.toDataURL('image/png').split(',')[1];
    },

    buildScanpathPngBase64(baseCanvas, vw, vh, taskCode) {
      const out = document.createElement('canvas');
      out.width = vw;
      out.height = vh;
      const ctx = out.getContext('2d');
      ctx.drawImage(baseCanvas, 0, 0, vw, vh);
      this.drawScanpathForTaskOnCanvas(ctx, vw, vh, taskCode);
      return out.toDataURL('image/png').split(',')[1];
    },

    async captureBaseScreenshotCanvas(vw, vh) {
      const bg = getComputedStyle(document.body).backgroundColor || '#05080f';

      if (typeof window.html2canvas === 'function') {
        try {
          const canvas = await Promise.race([
            window.html2canvas(document.body, {
              width: vw,
              height: vh,
              windowWidth: vw,
              windowHeight: vh,
              x: 0,
              y: 0,
              scrollX: 0,
              scrollY: 0,
              scale: 1,
              useCORS: true,
              allowTaint: false,
              logging: false,
              backgroundColor: bg,
              ignoreElements: (el) => isTelemetryUiElement(el)
            }),
            new Promise((_, reject) => setTimeout(() => reject(new Error('html2canvas timeout')), 6500))
          ]);
          if (canvas && canvas.width > 0 && canvas.height > 0) {
            return canvas;
          }
        } catch (_) {
          // Respaldo limpio sin interrumpir la exportación
        }
      }

      // Respaldo vectorial en caso de falla en captura DOM
      const fallback = document.createElement('canvas');
      fallback.width = vw;
      fallback.height = vh;
      const ctx = fallback.getContext('2d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, vw, 54);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 14px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('DATAFORGE — Captura base de interfaz', 20, 32);
      return fallback;
    },

    // =========================================================================
    // FINALIZACIÓN, VISTA PREVIA Y EXPORTACIÓN AUTOMÁTICA EN ZIP (2 TAREAS HTA)
    // =========================================================================
    async finishAndExport(reason) {
      if (this.state !== 'RUNNING' || this.isFinishing) return null;

      this.isFinishing = true;
      this.state = 'FINISHING';

      const finishBtn = document.getElementById('ux-btn-finish-export');
      if (finishBtn) {
        finishBtn.disabled = true;
        finishBtn.innerHTML = '<span>ZIP...</span>';
      }

      // 1. Detener inmediatamente cronómetros, WebGazer y listeners
      const endMs = performance.now();
      this.sessionEndMs = endMs;

      if (!this.isActiveTaskFrozen()) {
        this.flushActiveHtaTimers(endMs);
      }
      this.activeTaskStartMs = null;
      this.activeSubtaskStartMs = null;
      this.activeHtaLeafStartMs = null;

      // Resolver estados y tiempos definitivos (respetando tiempos congelados al completar T1 y T2)
      let finalEstadoT1 = this.estadoT1;
      let finalT1Ms = this.taskDurationsMs.T1;
      if (finalEstadoT1 === 'completada' && this.t1StartTime !== null && this.t1EndTime !== null) {
        finalT1Ms = Math.max(0, this.t1EndTime - this.t1StartTime);
      } else if (this.t1StartTime !== null) {
        finalEstadoT1 = 'incompleta';
        finalT1Ms = Math.max(finalT1Ms, endMs - this.t1StartTime);
      } else {
        finalEstadoT1 = 'pendiente';
        finalT1Ms = 0;
      }

      let finalEstadoT2 = this.estadoT2;
      let finalT2Ms = this.taskDurationsMs.T2;
      if (finalEstadoT2 === 'completada' && this.t2StartTime !== null && this.t2EndTime !== null) {
        finalT2Ms = Math.max(0, this.t2EndTime - this.t2StartTime);
      } else if (this.t2StartTime !== null) {
        // Caso borde: exportado antes de re-confirmar una fase modificada en T2
        finalEstadoT2 = 'incompleta_sin_reconfirmar';
        finalT2Ms = Math.max(finalT2Ms, endMs - this.t2StartTime);
      } else {
        finalEstadoT2 = 'pendiente';
        finalT2Ms = 0;
      }

      this.estadoT1 = finalEstadoT1;
      this.estadoT2 = finalEstadoT2;
      this.taskDurationsMs.T1 = finalT1Ms;
      this.taskDurationsMs.T2 = finalT2Ms;

      this.commitPendingFixation(endMs);
      this.recordAction(
        'sesion_finalizada',
        '-',
        `Motivo: ${reason || 'manual'} · T1=${finalEstadoT1} · T2=${finalEstadoT2}`,
        this.activeHtaLeafCode || this.activeSubtask
      );

      // Consolidar y comprimir los recorridos de T1 y T2 a máximo 16 puntos clave numerados 1..N
      this.scanpathByTask.T1 = compressScanpathPoints(this.scanpathByTask.T1, SCANPATH_MAX_POINTS);
      this.scanpathByTask.T2 = compressScanpathPoints(this.scanpathByTask.T2, SCANPATH_MAX_POINTS);
      this.fixationPoints = this.scanpathByTask;
      this.scanpathPoints = [...this.scanpathByTask.T1, ...this.scanpathByTask.T2];

      this.detachLiveListeners();
      this.stopWebGazerSafely();

      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;

      // 2. Ocultar HUD para capturar limpia la interfaz base
      this.hideTelemetryHud();

      const baseCanvas = await this.captureBaseScreenshotCanvas(vw, vh);

      // Generar 3 mapas de calor (Total, T1, T2)
      const heatTotalPngBase64 = this.buildHeatmapPngBase64(
        baseCanvas,
        this.heatmapPoints,
        vw,
        vh,
        `DATAFORGE · Mapa de Calor Total — ${this.participantId}`,
        `${this.heatmapPoints.length} muestras (T1: ${this.heatmapPointsByTask.T1.length} · T2: ${this.heatmapPointsByTask.T2.length}) · modo: ${this.trackingMode}`
      );
      const heatT1PngBase64 = this.buildHeatmapPngBase64(
        baseCanvas,
        this.heatmapPointsByTask.T1,
        vw,
        vh,
        `DATAFORGE · Mapa de Calor T1 (${TASK_META.T1.shortLabel}) — ${this.participantId}`,
        `${this.heatmapPointsByTask.T1.length} muestras · modo: ${this.trackingMode}`
      );
      const heatT2PngBase64 = this.buildHeatmapPngBase64(
        baseCanvas,
        this.heatmapPointsByTask.T2,
        vw,
        vh,
        `DATAFORGE · Mapa de Calor T2 (${TASK_META.T2.shortLabel}) — ${this.participantId}`,
        `${this.heatmapPointsByTask.T2.length} muestras · modo: ${this.trackingMode}`
      );

      // Generar 2 recorridos visuales (Scanpath) estrictamente separados por tarea (1 -> N en cada uno)
      const scanT1PngBase64 = this.buildScanpathPngBase64(baseCanvas, vw, vh, 'T1');
      const scanT2PngBase64 = this.buildScanpathPngBase64(baseCanvas, vw, vh, 'T2');

      // 3. Construir CSVs (UTF-8 con BOM para Excel) y JSONs alineados al 100% con docs/HTA_DATAFORGE_arbol.html
      const exportDate = new Date();
      const timestampSlug = formatLocalTimestampFile(exportDate);
      const fechaHoraStr = formatLocalIsoDisplay(exportDate);
      const zipFilename = `evaluacion_dataforge_${timestampSlug}.zip`;

      const t1Seg = round2(finalT1Ms / 1000);
      const t2Seg = round2(finalT2Ms / 1000);
      const totalSeg = round2(t1Seg + t2Seg);

      const subSegs = {};
      HTA_SUBTASKS.forEach((st) => {
        subSegs[st.code] = round2((this.subtaskDurationsMs[st.code] || 0) / 1000);
      });

      // CSV 03: Resumen por participante (1 fila)
      const resumenHeaders = [
        'participante',
        'fecha_hora',
        'modo_rastreo',
        'estado_T1',
        'tiempo_T1_seg',
        'estado_T2',
        'tiempo_T2_seg',
        'tiempo_total_seg',
        ...HTA_SUBTASKS.map((st) => st.csvCol)
      ];
      const resumenValues = [
        csvEscape(this.participantId),
        csvEscape(fechaHoraStr),
        csvEscape(this.trackingMode),
        csvEscape(finalEstadoT1),
        t1Seg.toFixed(2),
        csvEscape(finalEstadoT2),
        t2Seg.toFixed(2),
        totalSeg.toFixed(2),
        ...HTA_SUBTASKS.map((st) => subSegs[st.code].toFixed(2))
      ];
      const resumenCsv = '\uFEFF' + [resumenHeaders.join(','), resumenValues.join(',')].join('\r\n') + '\r\n';

      // CSV 03b: Todos los ítems del árbol jerárquico docs/HTA_DATAFORGE_arbol.html (75 filas en orden jerárquico)
      const htaTreeRows = this.buildHtaTreeReport(endMs, finalEstadoT1, finalEstadoT2, finalT1Ms, finalT2Ms);
      const htaTreeHeaders = [
        'participante',
        'codigo_hta',
        'nivel',
        'tarea_principal',
        'nombre_item',
        'tipo_ejecucion',
        'timestamp_inicio_seg',
        'timestamp_fin_seg',
        'tiempo_seg',
        'estado'
      ];
      const htaTreeCsvLines = [htaTreeHeaders.join(',')];
      htaTreeRows.forEach((row) => {
        htaTreeCsvLines.push([
          csvEscape(row.participante),
          csvEscape(row.codigo_hta),
          String(row.nivel),
          csvEscape(row.tarea_principal),
          csvEscape(row.nombre_item),
          csvEscape(row.tipo_ejecucion),
          csvEscape(row.timestamp_inicio_seg),
          csvEscape(row.timestamp_fin_seg),
          csvEscape(row.tiempo_seg),
          csvEscape(row.estado)
        ].join(','));
      });
      const htaTreeCsv = '\uFEFF' + htaTreeCsvLines.join('\r\n') + '\r\n';

      // CSV 04: Cronología completa de acciones
      const actionsCsvRows = [
        ['timestamp_seg', 'tarea', 'codigo_hta', 'nombre_item_hta', 'accion', 'etapa', 'detalle'].join(',')
      ];
      this.actions.forEach((a) => {
        actionsCsvRows.push([
          Number(a.timestamp_seg).toFixed(2),
          csvEscape(a.tarea),
          csvEscape(a.codigo_hta || ''),
          csvEscape(a.nombre_item_hta || ''),
          csvEscape(a.accion),
          csvEscape(a.etapa),
          csvEscape(a.detalle)
        ].join(','));
      });
      const actionsCsv = '\uFEFF' + actionsCsvRows.join('\r\n') + '\r\n';

      const actionsJson = JSON.stringify({
        participante: this.participantId,
        fecha_hora: fechaHoraStr,
        modo_rastreo: this.trackingMode,
        estado_T1: finalEstadoT1,
        estado_T2: finalEstadoT2,
        etapas_modificadas_T2: Array.from(this.modifiedStagesInT2),
        etapa_cierre_T2: this.t2CompletedStageId,
        tareas_hta: {
          T1: TASK_META.T1.label,
          T2: TASK_META.T2.label
        },
        tiempos_tareas_seg: { T1: t1Seg, T2: t2Seg, total: totalSeg },
        tiempos_subtareas_hta_seg: subSegs,
        arbol_hta_completo: htaTreeRows,
        total_acciones: this.actions.length,
        acciones: this.actions
      }, null, 2);

      const scanpathJson = JSON.stringify({
        participante: this.participantId,
        fecha_hora: fechaHoraStr,
        modo_rastreo: this.trackingMode,
        viewport: { width: vw, height: vh },
        parametros_fijacion: {
          radio_max_px: FIXATION_RADIUS_PX,
          duracion_min_ms: FIXATION_MIN_MS,
          max_puntos_por_tarea: SCANPATH_MAX_POINTS,
          repulsion_min_px: SCANPATH_MIN_DRAW_DIST_PX
        },
        totales: {
          T1: this.scanpathByTask.T1.length,
          T2: this.scanpathByTask.T2.length,
          total: this.scanpathByTask.T1.length + this.scanpathByTask.T2.length
        },
        T1: this.scanpathByTask.T1,
        T2: this.scanpathByTask.T2
      }, null, 2);

      // 4. Empaquetar con JSZip exactamente los entregables por tarea HTA
      if (typeof window.JSZip !== 'function') {
        throw new Error('JSZip no está disponible en js/vendor/jszip.min.js');
      }
      const zip = new window.JSZip();
      zip.file('01_mapa_calor_total.png', heatTotalPngBase64, { base64: true });
      zip.file('01a_mapa_calor_T1.png', heatT1PngBase64, { base64: true });
      zip.file('01b_mapa_calor_T2.png', heatT2PngBase64, { base64: true });
      zip.file('02a_recorrido_puntos_T1.png', scanT1PngBase64, { base64: true });
      zip.file('02b_recorrido_puntos_T2.png', scanT2PngBase64, { base64: true });
      zip.file('03_tiempos_resumen_tareas.csv', resumenCsv);
      zip.file('03b_tiempos_arbol_hta_completo.csv', htaTreeCsv);
      zip.file('04_evolucion_temporal_acciones.csv', actionsCsv);
      zip.file('04_evolucion_temporal_acciones.json', actionsJson);
      zip.file('05_puntos_fijacion_por_tarea.json', scanpathJson);

      const zipBlob = await zip.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 }
      });

      this.lastZipBlob = zipBlob;
      this.lastZipFilename = zipFilename;

      // 5. Doble guardado seguro: descarga en navegador + POST /api/save-session
      this.triggerBlobDownload(zipBlob, zipFilename);
      const serverSave = await this.uploadZipToLocalServer(zipBlob, zipFilename);

      this.lastExport = {
        filename: zipFilename,
        fechaHora: fechaHoraStr,
        bytes: zipBlob.size,
        estadoT1: finalEstadoT1,
        estadoT2: finalEstadoT2,
        tiempos: { T1: t1Seg, T2: t2Seg, total: totalSeg },
        subtareas: subSegs,
        htaTreeCount: htaTreeRows.length,
        actionsCount: this.actions.length,
        scanpathCounts: {
          T1: this.scanpathByTask.T1.length,
          T2: this.scanpathByTask.T2.length,
          total: this.scanpathByTask.T1.length + this.scanpathByTask.T2.length
        },
        heatmapCount: this.heatmapPoints.length,
        serverSaved: serverSave.ok,
        serverPath: serverSave.path || '',
        serverError: serverSave.error || ''
      };

      this.hideTelemetryHud();
      this.state = 'FINISHED';
      this.isFinishing = false;

      // 6. Mostrar vista previa rápida superpuesta filtrable por tarea (T1 / T2 / Total)
      this.previewTaskFilter = this.scanpathByTask.T2.length > 0 ? 'T2' : 'T1';
      this.syncHeatmapCanvasData(this.previewTaskFilter);
      this.renderScanpathSvgOverlay(this.previewTaskFilter);
      this.showLiveResultsPreview();

      if (window.showToast) {
        const msg = serverSave.ok
          ? `ZIP exportado y guardado en evaluaciones_usuarios/${zipFilename}`
          : `ZIP descargado en navegador (${zipFilename}).`;
        window.showToast(msg, 'success');
      }

      return this.lastExport;
    },

    triggerBlobDownload(blob, filename) {
      try {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } catch (_) {}
    },

    async uploadZipToLocalServer(blob, filename) {
      try {
        const resp = await fetch(`/api/save-session?filename=${encodeURIComponent(filename)}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/zip',
            'X-Session-Filename': filename
          },
          body: blob
        });
        if (!resp.ok) {
          return { ok: false, error: `HTTP ${resp.status}` };
        }
        const data = await resp.json().catch(() => ({}));
        return {
          ok: Boolean(data && data.ok !== false),
          path: (data && data.path) || `evaluaciones_usuarios/${filename}`
        };
      } catch (err) {
        return { ok: false, error: err ? String(err.message || err) : 'Sin servidor local' };
      }
    },

    // =========================================================================
    // VISTA PREVIA EN VIVO (FILTRABLE POR TAREA HTA: T1 / T2 / TOTAL)
    // =========================================================================
    showLiveResultsPreview() {
      this.previewMode = 'both';
      this.applyPreviewLayerVisibility();

      let dock = document.getElementById('ux-results-dock');
      if (dock) dock.remove();

      const exp = this.lastExport || {};
      const t = exp.tiempos || { T1: 0, T2: 0, total: 0 };
      const sc = exp.scanpathCounts || {
        T1: this.scanpathByTask.T1.length,
        T2: this.scanpathByTask.T2.length,
        total: this.scanpathByTask.T1.length + this.scanpathByTask.T2.length
      };
      const saveStatusHtml = exp.serverSaved
        ? `<span class="px-2 py-0.5 rounded badge-success font-mono text-xs">Guardado local ✓</span>`
        : `<span class="px-2 py-0.5 rounded badge-warn font-mono text-xs">Descargado en navegador</span>`;

      dock = document.createElement('div');
      dock.id = 'ux-results-dock';
      dock.setAttribute('data-ux-telemetry-ui', 'true');
      dock.setAttribute('role', 'region');
      dock.setAttribute('aria-label', 'Vista previa de resultados UX exportados');

      dock.innerHTML = `
        <div class="p-3.5 float-surface border-b theme-border flex items-center justify-between gap-2">
          <div class="min-w-0">
            <h3 class="text-xs font-extrabold theme-text-primary truncate">
              Vista Previa HTA — ${escHtml(this.participantId)}
            </h3>
            <p class="text-xs font-mono theme-text-secondary truncate" title="${escHtml(exp.filename || '')}">
              ${escHtml(exp.filename || '')}
            </p>
          </div>
          ${saveStatusHtml}
        </div>

        <div class="p-3.5 space-y-3">
          <!-- Tiempos por las 2 tareas oficiales HTA -->
          <div class="grid grid-cols-3 gap-1.5 text-center font-mono text-xs">
            <div class="p-2 rounded-lg surface-2 border theme-border" title="${escHtml(TASK_META.T1.label)} (${escHtml(this.estadoT1)})">
              <span class="block text-xs theme-text-secondary">T1 ${this.estadoT1 === 'completada' ? '✓' : '…'}</span>
              <strong class="theme-text-primary">${t.T1.toFixed(2)}s</strong>
            </div>
            <div class="p-2 rounded-lg surface-2 border theme-border" title="${escHtml(TASK_META.T2.label)} (${escHtml(this.estadoT2)})">
              <span class="block text-xs theme-text-secondary">T2 ${this.estadoT2 === 'completada' ? '✓' : '!'}</span>
              <strong class="theme-text-primary">${t.T2.toFixed(2)}s</strong>
            </div>
            <div class="p-2 rounded-lg badge-brand">
              <span class="block text-xs">Total</span>
              <strong>${t.total.toFixed(2)}s</strong>
            </div>
          </div>

          <!-- Resumen de capturas separadas por tarea -->
          <div class="flex items-center justify-between gap-2 text-xs font-mono theme-text-secondary flex-wrap">
            <span>Modo: <strong class="theme-text-primary">${escHtml(this.trackingMode)}</strong></span>
            <span>Acciones: <strong class="theme-text-primary">${this.actions.length}</strong></span>
            <span>Puntos: <strong class="theme-text-primary">T1:${sc.T1} · T2:${sc.T2}</strong></span>
          </div>

          ${exp.serverSaved ? `
            <div class="p-2 rounded-lg surface-2 border theme-border text-xs font-mono theme-text-secondary break-all">
              Carpeta local: <strong class="theme-text-primary">evaluaciones_usuarios/${escHtml(exp.filename || '')}</strong>
            </div>
          ` : ''}

          <!-- Filtro por tarea HTA para evitar mezclar recorridos -->
          <div class="space-y-1.5">
            <span class="block text-xs font-bold theme-text-primary">Tarea visualizada:</span>
            <div class="flex items-center gap-1.5 flex-wrap" id="ux-preview-task-btns">
              <button type="button" class="ux-layer-toggle-btn ${this.previewTaskFilter === 'T1' ? 'is-active' : ''}" data-preview-task="T1">T1 (${sc.T1} pts)</button>
              <button type="button" class="ux-layer-toggle-btn ${this.previewTaskFilter === 'T2' ? 'is-active' : ''}" data-preview-task="T2">T2 (${sc.T2} pts)</button>
              <button type="button" class="ux-layer-toggle-btn ${this.previewTaskFilter === 'all' ? 'is-active' : ''}" data-preview-task="all">Total</button>
            </div>
          </div>

          <!-- Selector de capas superpuestas -->
          <div class="space-y-1.5">
            <span class="block text-xs font-bold theme-text-primary">Capas superpuestas en pantalla:</span>
            <div class="flex items-center gap-1.5 flex-wrap" id="ux-preview-layer-btns">
              <button type="button" class="ux-layer-toggle-btn is-active" data-layer-mode="both">Ambos</button>
              <button type="button" class="ux-layer-toggle-btn" data-layer-mode="heatmap">Mapa de calor</button>
              <button type="button" class="ux-layer-toggle-btn" data-layer-mode="scanpath">Puntos (1 → N)</button>
              <button type="button" class="ux-layer-toggle-btn" data-layer-mode="none">Ocultar</button>
            </div>
          </div>

          <!-- Acciones del dock -->
          <div class="pt-2 border-t theme-border flex items-center justify-between gap-2 flex-wrap">
            <button type="button" id="ux-btn-redownload-zip" class="btn-secondary px-2.5 py-1.5 text-xs">
              Descargar ZIP
            </button>
            <div class="flex items-center gap-1.5">
              <button type="button" id="ux-btn-new-session" class="btn-secondary px-2.5 py-1.5 text-xs">
                Nueva sesión
              </button>
              <button type="button" id="ux-btn-close-preview" class="btn-brand px-3 py-1.5 text-xs">
                Cerrar vista previa
              </button>
            </div>
          </div>
        </div>
      `;

      document.body.appendChild(dock);

      dock.querySelectorAll('[data-preview-task]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const scope = btn.getAttribute('data-preview-task') || 'T1';
          this.previewTaskFilter = scope;
          dock.querySelectorAll('[data-preview-task]').forEach((b) => {
            b.classList.toggle('is-active', b === btn);
          });
          this.syncHeatmapCanvasData(scope);
          this.renderScanpathSvgOverlay(scope);
          this.applyPreviewLayerVisibility();
        });
      });

      dock.querySelectorAll('[data-layer-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.previewMode = btn.getAttribute('data-layer-mode') || 'both';
          dock.querySelectorAll('[data-layer-mode]').forEach((b) => {
            b.classList.toggle('is-active', b === btn);
          });
          this.applyPreviewLayerVisibility();
        });
      });

      const redownloadBtn = dock.querySelector('#ux-btn-redownload-zip');
      if (redownloadBtn) {
        redownloadBtn.addEventListener('click', () => {
          if (this.lastZipBlob && this.lastZipFilename) {
            this.triggerBlobDownload(this.lastZipBlob, this.lastZipFilename);
          }
        });
      }

      const newBtn = dock.querySelector('#ux-btn-new-session');
      if (newBtn) {
        newBtn.addEventListener('click', () => {
          this.activateEvaluation();
        });
      }

      const closeBtn = dock.querySelector('#ux-btn-close-preview');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          this.cleanupPreviewOverlays();
        });
      }
    },

    applyPreviewLayerVisibility() {
      const heatLayer = document.getElementById('ux-heatmap-layer');
      const scanSvg = document.getElementById('ux-scanpath-layer');

      const showHeat = this.previewMode === 'both' || this.previewMode === 'heatmap';
      const showScan = this.previewMode === 'both' || this.previewMode === 'scanpath';

      if (heatLayer) heatLayer.classList.toggle('is-visible', showHeat);
      if (scanSvg) scanSvg.classList.toggle('is-visible', showScan);
    },

    // =========================================================================
    // SNAPSHOT DE DIAGNÓSTICO (SOLO LECTURA)
    // =========================================================================
    getSnapshot() {
      const elapsedMs = this.t0 !== null
        ? Math.max(0, (this.sessionEndMs || performance.now()) - this.t0)
        : 0;
      const tMs = this.getCurrentTaskTimesMs();
      const sMs = this.getCurrentSubtaskTimesMs();
      const subTimesSec = {};
      HTA_SUBTASKS.forEach((st) => {
        subTimesSec[st.code] = round2((sMs[st.code] || 0) / 1000);
      });
      return {
        state: this.state,
        isEvalEnabled: this.isEvalEnabled,
        sessionStarted: this.sessionStarted,
        clockVisible: this.clockVisible,
        participantId: this.participantId,
        trackingMode: this.trackingMode,
        calibratedCount: this.getCalibratedDotsCount(),
        elapsedSec: round2(elapsedMs / 1000),
        activeTask: this.activeTask,
        activeSubtask: this.activeSubtask,
        activeHtaLeafCode: this.activeHtaLeafCode,
        estadoT1: this.estadoT1,
        estadoT2: this.estadoT2,
        t1StartTime: this.t1StartTime,
        t1EndTime: this.t1EndTime,
        t2StartTime: this.t2StartTime,
        t2EndTime: this.t2EndTime,
        modifiedStagesInT2: Array.from(this.modifiedStagesInT2),
        t2CompletedStageId: this.t2CompletedStageId,
        htaTreeNodesCount: HTA_TREE_NODES.length,
        taskTimesSec: {
          T1: round2(tMs.T1 / 1000),
          T2: round2(tMs.T2 / 1000)
        },
        subtaskTimesSec: subTimesSec,
        actionsCount: this.actions.length,
        scanpathCounts: {
          T1: this.scanpathByTask.T1.length,
          T2: this.scanpathByTask.T2.length,
          total: this.scanpathByTask.T1.length + this.scanpathByTask.T2.length
        },
        heatmapCounts: {
          T1: this.heatmapPointsByTask.T1.length,
          T2: this.heatmapPointsByTask.T2.length,
          total: this.heatmapPoints.length
        },
        lastExport: this.lastExport
      };
    }
  };

  window.UXTelemetry = UXTelemetry;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => UXTelemetry.init());
  } else {
    UXTelemetry.init();
  }
})();
