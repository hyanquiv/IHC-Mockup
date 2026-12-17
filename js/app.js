/* ==========================================================================
   DATAFORGE — Lógica Principal
   - Panel izquierdo (30%): control ev/s, prueba de estrés, pipeline drag & drop,
     selección de fase activa, zona de eliminación con confirmación y almacén
   - Divisor vertical central: 3 botones de icono (Descubrir activo, 2 inactivos)
   - Área derecha (70%): Vista Descubrir con estado compartido por tipo de fase,
     interact.js Point & Drag libre, palabras clave clicables y zona de almacenaje
     con compresión automática a solo título; Chat de definición accesible
   ========================================================================== */

(function () {
  "use strict";

  const PHASE_TYPES = ["Ingesta", "Streaming", "Procesamiento", "Almacenamiento"];

  const PHASE_CLASS_MAP = {
    Ingesta: "phase-ingesta",
    Streaming: "phase-streaming",
    Procesamiento: "phase-procesamiento",
    Almacenamiento: "phase-almacenamiento"
  };

  const CARD_ACCENT_PALETTE = [
    { key: "cobalt", accent: "#1d4ed8", soft: "#eff6ff", border: "#93c5fd", glow: "rgba(29, 78, 216, 0.22)" },
    { key: "violet", accent: "#6d28d9", soft: "#f5f3ff", border: "#c4b5fd", glow: "rgba(109, 40, 217, 0.22)" },
    { key: "ochre", accent: "#b45309", soft: "#fffbeb", border: "#fcd34d", glow: "rgba(180, 83, 9, 0.20)" },
    { key: "teal", accent: "#0f766e", soft: "#f0fdfa", border: "#5eead4", glow: "rgba(15, 118, 110, 0.22)" },
    { key: "indigo", accent: "#4338ca", soft: "#eef2ff", border: "#a5b4fc", glow: "rgba(67, 56, 202, 0.22)" },
    { key: "cerulean", accent: "#0369a1", soft: "#f0f9ff", border: "#7dd3fc", glow: "rgba(3, 105, 161, 0.22)" },
    { key: "plum", accent: "#a21caf", soft: "#fdf4ff", border: "#e879f9", glow: "rgba(162, 28, 175, 0.20)" },
    { key: "cyan", accent: "#0e7490", soft: "#ecfeff", border: "#67e8f9", glow: "rgba(14, 116, 144, 0.22)" },
    { key: "berry", accent: "#be185d", soft: "#fdf2f8", border: "#f9a8d4", glow: "rgba(190, 24, 93, 0.20)" },
    { key: "slate", accent: "#334155", soft: "#f1f5f9", border: "#94a3b8", glow: "rgba(51, 65, 85, 0.20)" }
  ];

  const CARD_ACCENT_BY_KEY = Object.fromEntries(CARD_ACCENT_PALETTE.map((c) => [c.key, c]));

  function getCardAccent(colorKey) {
    return CARD_ACCENT_BY_KEY[colorKey] || CARD_ACCENT_PALETTE[0];
  }

  function pickNextDistinctColorKey(usedKeys) {
    const used = new Set(usedKeys || []);
    const unused = CARD_ACCENT_PALETTE.find((c) => !used.has(c.key));
    if (unused) return unused.key;
    return CARD_ACCENT_PALETTE[(usedKeys ? usedKeys.length : 0) % CARD_ACCENT_PALETTE.length].key;
  }

  function applyCardAccent(el, accentObj) {
    if (!el || !accentObj) return;
    el.style.setProperty("--card-accent", accentObj.accent);
    el.style.setProperty("--card-accent-soft", accentObj.soft);
    el.style.setProperty("--card-accent-border", accentObj.border);
    el.style.setProperty("--card-accent-glow", accentObj.glow);
    el.dataset.accentKey = accentObj.key;
  }

  const EXAMPLE_COMPONENTS = [
    { id: "tpl-ingesta", name: "Ingesta Básica", phaseType: "Ingesta", capacity: 5000, resourceCost: 25, origin: "example", colorKey: "cobalt" },
    { id: "tpl-kafka", name: "Cola Kafka", phaseType: "Streaming", capacity: 15000, resourceCost: 60, origin: "example", colorKey: "violet" },
    { id: "tpl-stream", name: "Procesador Stream", phaseType: "Procesamiento", capacity: 10000, resourceCost: 45, origin: "example", colorKey: "ochre" },
    { id: "tpl-batch", name: "Almacenamiento Batch", phaseType: "Almacenamiento", capacity: 8000, resourceCost: 35, origin: "example", colorKey: "teal" }
  ];

  /* ------------------------------------------------------------------------
     Catálogo conceptual por Tipo de Fase para la vista Descubrir
     ------------------------------------------------------------------------ */

  const DISCOVER_CATALOG = {
    Ingesta: {
      intro:
        "La fase de ingesta captura eventos desde fuentes externas como sensores IoT, APIs y registros de aplicaciones hacia el pipeline. Su objetivo es recibir tráfico continuo de forma confiable, validar contratos y evitar pérdidas ante picos de ev/s.",
      starterIds: ["ing-captura", "ing-serializacion"],
      cards: {
        "ing-captura": {
          id: "ing-captura",
          title: "Captura de fuentes",
          defaultPos: { x: 18, y: 16 },
          image: "assets/descubrir/ing-captura.svg",
          imageAlt: "Ilustración de captura de fuentes hacia la puerta de ingesta",
          analogy:
            "Como la recepción de un centro logístico donde llegan camiones de distintos proveedores y todos pasan ordenadamente por un único control de entrada.",
          segments: [
            "Recibe flujos continuos desde dispositivos, APIs y bases origen mediante ",
            { label: "conectores de entrada", target: "ing-conectores" },
            " y aplica control de ",
            { label: "contrapresión", target: "ing-contrapresion" },
            " para proteger la puerta de entrada ante picos súbitos."
          ]
        },
        "ing-serializacion": {
          id: "ing-serializacion",
          title: "Serialización y esquemas",
          defaultPos: { x: 294, y: 16 },
          image: "assets/descubrir/ing-serializacion.svg",
          imageAlt: "Ilustración de serialización binaria Avro frente a JSON",
          analogy:
            "Como usar códigos cortos en una comanda de cocina en lugar de escribir toda la receta completa en cada pedido.",
          segments: [
            "Transforma los mensajes entrantes en formatos compactos (JSON, Avro o Protobuf) aplicando ",
            { label: "validación de esquema", target: "ing-esquemas" },
            " y ",
            { label: "compresión por lotes", target: "ing-lotes" },
            " antes de pasar a la siguiente etapa."
          ]
        },
        "ing-conectores": {
          id: "ing-conectores",
          title: "Conectores de entrada",
          image: "assets/descubrir/ing-conectores.svg",
          imageAlt: "Ilustración de adaptadores HTTP, MQTT y CDC",
          analogy:
            "Como un adaptador universal de corriente que permite enchufar aparatos de distintos países sin cambiar el cableado interno de tu casa.",
          segments: [
            "Adaptadores pull y push (HTTP, MQTT, CDC) que desacoplan las fuentes productoras y gestionan ",
            { label: "políticas de reintento", target: "ing-reintentos" },
            " automáticas frente a microcortes de red."
          ]
        },
        "ing-contrapresion": {
          id: "ing-contrapresion",
          title: "Control de contrapresión",
          image: "assets/descubrir/ing-contrapresion.svg",
          imageAlt: "Ilustración de válvula de contrapresión regulando el flujo",
          analogy:
            "Como un semáforo en la entrada de una autopista: dosifica el ingreso de autos cuando hay congestión adelante para evitar que toda la vía colapse.",
          segments: [
            "Regula la tasa de admisión cuando etapas posteriores se acercan a su límite en ev/s, apoyándose en un ",
            { label: "buffer de entrada", target: "ing-buffer" },
            " acotado para evitar saturar la memoria."
          ]
        },
        "ing-esquemas": {
          id: "ing-esquemas",
          title: "Validación de esquema",
          image: "assets/descubrir/ing-esquemas.svg",
          imageAlt: "Ilustración de validación de esquema y desvío a DLQ",
          analogy:
            "Como un inspector de aduanas que revisa que cada paquete tenga etiqueta, peso y destino válidos antes de dejarlo subir al avión.",
          segments: [
            "Verifica tipos, campos obligatorios y versiones mediante un registro de esquemas, desviando registros corruptos hacia una ",
            { label: "cola de errores (DLQ)", target: "ing-dlq" },
            "."
          ]
        },
        "ing-lotes": {
          id: "ing-lotes",
          title: "Compresión por lotes",
          image: "assets/descubrir/ing-lotes.svg",
          imageAlt: "Ilustración de agrupación y compresión de micro-lotes",
          analogy:
            "Como llenar una caja con 50 cartas y sellarla al vacío antes de enviarla en camión, en vez de despachar un camión por cada carta suelta.",
          segments: [
            "Agrupa múltiples eventos pequeños en bloques comprimidos (LZ4 o Snappy) para multiplicar el rendimiento en red a cambio de unos milisegundos de latencia."
          ]
        },
        "ing-reintentos": {
          id: "ing-reintentos",
          title: "Políticas de reintento",
          image: "assets/descubrir/ing-reintentos.svg",
          imageAlt: "Ilustración de reintentos con espera exponencial",
          analogy:
            "Como volver a llamar por teléfono esperando primero 1 minuto, luego 2 y luego 4 cuando la línea está ocupada, en lugar de marcar sin parar cada segundo.",
          segments: [
            "Combina espera exponencial (exponential backoff) con claves de idempotencia para recuperar entregas fallidas sin duplicar eventos."
          ]
        },
        "ing-buffer": {
          id: "ing-buffer",
          title: "Buffer de entrada",
          image: "assets/descubrir/ing-buffer.svg",
          imageAlt: "Ilustración de buffer de entrada absorbiendo ráfagas",
          analogy:
            "Como la sala de espera de un consultorio: absorbe la llegada repentina de varios pacientes para que el médico atienda a un ritmo estable.",
          segments: [
            "Cola temporal en memoria o disco rápido que absorbe micro-ráfagas de tráfico antes de emitir lotes estables hacia el bus de streaming."
          ]
        },
        "ing-dlq": {
          id: "ing-dlq",
          title: "Cola de errores (DLQ)",
          image: "assets/descubrir/ing-dlq.svg",
          imageAlt: "Ilustración de cola de errores DLQ aislada del flujo principal",
          analogy:
            "Como la oficina de paquetes con dirección ilegible en el correo: se apartan para revisarlos después sin detener el reparto del resto de cartas.",
          segments: [
            "Canal aislado donde se almacenan eventos malformados para auditoría y reprocesamiento posterior sin interrumpir el flujo principal."
          ]
        }
      }
    },

    Streaming: {
      intro:
        "La fase de streaming actúa como bus distribuido de mensajería que desacopla productores y consumidores en tiempo real. Absorbe picos elevados de ev/s, conserva el orden de eventos y permite escalar lecturas en paralelo.",
      starterIds: ["str-particiones", "str-durabilidad"],
      cards: {
        "str-particiones": {
          id: "str-particiones",
          title: "Tópicos y particiones",
          defaultPos: { x: 18, y: 16 },
          image: "assets/descubrir/str-particiones.svg",
          imageAlt: "Ilustración de tópico dividido en múltiples particiones paralelas",
          analogy:
            "Como abrir varios carriles de peaje en una autopista: muchos autos avanzan en paralelo y se evita el embotellamiento en una sola fila.",
          segments: [
            "Divide el flujo en múltiples carriles mediante ",
            { label: "particionado por clave", target: "str-clave" },
            " para escalar horizontalmente y repartir lectura entre ",
            { label: "grupos de consumidores", target: "str-grupos" },
            "."
          ]
        },
        "str-durabilidad": {
          id: "str-durabilidad",
          title: "Retención y replicación",
          defaultPos: { x: 294, y: 16 },
          image: "assets/descubrir/str-durabilidad.svg",
          imageAlt: "Ilustración de brokers replicados manteniendo copias sincronizadas",
          analogy:
            "Como guardar copias idénticas de un libro contable en 3 bóvedas distintas: si una falla, las otras dos mantienen los datos intactos.",
          segments: [
            "Asegura persistencia ante caídas de nodos combinando ",
            { label: "replicación entre brokers", target: "str-replicacion" },
            " con el registro exacto de ",
            { label: "offsets de lectura", target: "str-offsets" },
            "."
          ]
        },
        "str-clave": {
          id: "str-clave",
          title: "Particionado por clave",
          image: "assets/descubrir/str-clave.svg",
          imageAlt: "Ilustración de particionamiento por clave manteniendo el orden",
          analogy:
            "Como las ventanillas de un banco asignadas por inicial del apellido: todas las operaciones de una misma persona van siempre a la misma fila y mantienen su orden exacto.",
          segments: [
            "Envía eventos con la misma entidad a la misma partición para garantizar orden estricto, vigilando posibles ",
            { label: "particiones calientes", target: "str-hot" },
            "."
          ]
        },
        "str-grupos": {
          id: "str-grupos",
          title: "Grupos de consumidores",
          image: "assets/descubrir/str-grupos.svg",
          imageAlt: "Ilustración de grupo de consumidores leyendo particiones en paralelo",
          analogy:
            "Como un equipo de cajeros en un supermercado que se reparten las filas disponibles para despachar más clientes al mismo tiempo sin cobrarse el mismo carrito dos veces.",
          segments: [
            "Instancias coordinadas que se reparten automáticamente las particiones disponibles para multiplicar la capacidad efectiva en ev/s."
          ]
        },
        "str-replicacion": {
          id: "str-replicacion",
          title: "Replicación entre brokers",
          image: "assets/descubrir/str-replicacion.svg",
          imageAlt: "Ilustración de nodos replicados tolerando la caída de un servidor",
          analogy:
            "Como tener una copia espejo de las llaves de casa con dos familiares de confianza: si pierdes las tuyas, puedes entrar sin problema.",
          segments: [
            "Mantiene réplicas sincronizadas (ISR) de cada partición en servidores distintos para tolerar fallos sin pérdida de eventos confirmados."
          ]
        },
        "str-offsets": {
          id: "str-offsets",
          title: "Offsets de lectura",
          image: "assets/descubrir/str-offsets.svg",
          imageAlt: "Ilustración de puntero offset marcando el último evento leído",
          analogy:
            "Como un separador de páginas en un libro: aunque cierres el libro por un corte de luz, al volver sabes exactamente en qué línea continuar.",
          segments: [
            "Marcadores secuenciales por partición que permiten reanudar la lectura tras un reinicio o reproducir eventos históricos."
          ]
        },
        "str-hot": {
          id: "str-hot",
          title: "Particiones calientes",
          image: "assets/descubrir/str-hot.svg",
          imageAlt: "Ilustración de una partición sobrecargada frente a particiones vacías",
          analogy:
            "Como un concierto donde el 90% del público intenta entrar por la puerta A mientras las puertas B y C están vacías.",
          segments: [
            "Desequilibrio provocado cuando una clave concentra demasiado tráfico; se mitiga con salting de claves o particionado compuesto."
          ]
        }
      }
    },

    Procesamiento: {
      intro:
        "La fase de procesamiento filtra, enriquece, agrupa y transforma los eventos en vuelo aplicando las reglas de negocio. Equilibra baja latencia, manejo de estado distribuido y exactitud frente a eventos desordenados.",
      starterIds: ["prc-ventanas", "prc-estado"],
      cards: {
        "prc-ventanas": {
          id: "prc-ventanas",
          title: "Ventanas temporales",
          defaultPos: { x: 18, y: 16 },
          image: "assets/descubrir/prc-ventanas.svg",
          imageAlt: "Ilustración de bloques de ventanas temporales sobre un flujo continuo",
          analogy:
            "Como contar cuántos autos cruzan un peaje cada 10 segundos en tiempo real, en vez de esperar al final del día para revisar todo el cuaderno.",
          segments: [
            "Segmenta flujos infinitos usando ",
            { label: "ventanas fijas y deslizantes", target: "prc-sliding" },
            " y controla retrasos de llegada mediante ",
            { label: "watermarks", target: "prc-watermarks" },
            "."
          ]
        },
        "prc-estado": {
          id: "prc-estado",
          title: "Procesamiento con estado",
          defaultPos: { x: 294, y: 16 },
          image: "assets/descubrir/prc-estado.svg",
          imageAlt: "Ilustración de procesamiento con estado respaldado por checkpoints",
          analogy:
            "Como guardar partida en un videojuego cada cierto tramo: si ocurre un fallo, continúas desde el último punto guardado sin empezar de cero.",
          segments: [
            "Conserva agregaciones y cruces en memoria respaldados por ",
            { label: "checkpoints distribuidos", target: "prc-checkpoints" },
            " para sostener garantías de ",
            { label: "entrega exacta", target: "prc-exact" },
            "."
          ]
        },
        "prc-sliding": {
          id: "prc-sliding",
          title: "Ventanas fijas y deslizantes",
          image: "assets/descubrir/prc-sliding.svg",
          imageAlt: "Ilustración de ventanas temporales solapadas",
          analogy:
            "Como calcular tu promedio de pasos por cada hora exacta (fija) o revisar cada 5 minutos los pasos de los últimos 15 minutos (deslizante).",
          segments: [
            "Agrupa eventos por intervalos discretos (tumbling) o solapados (sliding) para calcular promedios móviles, tasas y alertas."
          ]
        },
        "prc-watermarks": {
          id: "prc-watermarks",
          title: "Marcas de agua (Watermarks)",
          image: "assets/descubrir/prc-watermarks.svg",
          imageAlt: "Ilustración de watermark delimitando el cierre de ventana ante datos tardíos",
          analogy:
            "Como esperar 5 minutos de cortesía tras la hora de cierre de una votación para contar los sobres rezagados antes de publicar el resultado.",
          segments: [
            "Indican hasta qué marca de tiempo se asume que llegaron los eventos, equilibrando latencia de emisión y tolerancia a datos tardíos."
          ]
        },
        "prc-checkpoints": {
          id: "prc-checkpoints",
          title: "Checkpoints distribuidos",
          image: "assets/descubrir/prc-checkpoints.svg",
          imageAlt: "Ilustración de puntos de guardado distribuidos y recuperación tras fallo",
          analogy:
            "Como tomar una fotografía periódica del marcador y la posición de todos los jugadores para reanudar el partido exactamente igual tras una pausa.",
          segments: [
            "Instantáneas consistentes del estado interno almacenadas de forma periódica para recuperar cálculos sin empezar desde cero."
          ]
        },
        "prc-exact": {
          id: "prc-exact",
          title: "Entrega exacta (Exactly-Once)",
          image: "assets/descubrir/prc-exact.svg",
          imageAlt: "Ilustración de entrega exacta 1x sin duplicados",
          analogy:
            "Como una transferencia bancaria con número de folio único: aunque fallara la conexión y se reintente, el cobro se aplica una sola vez.",
          segments: [
            "Coordina checkpoints con escrituras transaccionales o idempotentes para que cada evento afecte el resultado exactamente una vez."
          ]
        }
      }
    },

    Almacenamiento: {
      intro:
        "La fase de almacenamiento persiste los resultados procesados para análisis histórico, tableros y consultas de negocio. Define formatos físicos, organización en disco y políticas de escritura acordes al volumen en ev/s.",
      starterIds: ["alm-formatos", "alm-escritura"],
      cards: {
        "alm-formatos": {
          id: "alm-formatos",
          title: "Formatos columnares",
          defaultPos: { x: 18, y: 16 },
          image: "assets/descubrir/alm-formatos.svg",
          imageAlt: "Ilustración de almacenamiento columnar leyendo solo la columna de montos",
          analogy:
            "Como ordenar un archivo por columnas (solo fechas o solo montos) para sumar millones de ventas sin tener que leer cada factura entera.",
          segments: [
            "Persiste grandes volúmenes en archivos optimizados (Parquet u ORC) apoyándose en ",
            { label: "particionado físico", target: "alm-particionado" },
            " y ",
            { label: "compactación de archivos", target: "alm-compactacion" },
            "."
          ]
        },
        "alm-escritura": {
          id: "alm-escritura",
          title: "Estrategias de escritura",
          defaultPos: { x: 294, y: 16 },
          image: "assets/descubrir/alm-escritura.svg",
          imageAlt: "Ilustración de escritura en micro-lotes hacia almacenamiento columnar",
          analogy:
            "Como archivar comprobantes en carpetas cada pocos minutos en vez de abrir y cerrar el archivador por cada ticket individual.",
          segments: [
            "Combina velocidad sostenida y frescura de datos mediante ",
            { label: "escritura en micro-lotes", target: "alm-microlotes" },
            " y políticas de ",
            { label: "retención y ciclo de vida", target: "alm-retencion" },
            "."
          ]
        },
        "alm-particionado": {
          id: "alm-particionado",
          title: "Particionado físico",
          image: "assets/descubrir/alm-particionado.svg",
          imageAlt: "Ilustración de directorios particionados por fecha omitiendo meses innecesarios",
          analogy:
            "Como organizar carpetas por año y mes en un estante: si buscas las ventas de diciembre, vas directo a esa carpeta sin revisar todo el año.",
          segments: [
            "Organiza directorios por fecha o categoría (partition pruning) para que las consultas analíticas lean solo la fracción necesaria."
          ]
        },
        "alm-compactacion": {
          id: "alm-compactacion",
          title: "Compactación de archivos",
          image: "assets/descubrir/alm-compactacion.svg",
          imageAlt: "Ilustración de fusión de archivos pequeños en un bloque óptimo de 256 MB",
          analogy:
            "Como encuadernar cientos de notas sueltas en un solo volumen bien indexado para encontrar información mucho más rápido.",
          segments: [
            "Fusiona miles de ficheros pequeños generados en streaming en bloques óptimos de 128–256 MB para acelerar escaneos."
          ]
        },
        "alm-microlotes": {
          id: "alm-microlotes",
          title: "Escritura en micro-lotes",
          image: "assets/descubrir/alm-microlotes.svg",
          imageAlt: "Ilustración de agrupación de eventos en micro-lotes antes de escribir en disco",
          analogy:
            "Como esperar a llenar una bandeja de platos antes de llevarlos a la cocina en un solo viaje, ahorrando decenas de recorridos cortos.",
          segments: [
            "Agrupa registros durante intervalos breves antes de confirmar en disco, multiplicando la capacidad de escritura en ev/s."
          ]
        },
        "alm-retencion": {
          id: "alm-retencion",
          title: "Retención y ciclo de vida",
          image: "assets/descubrir/alm-retencion.svg",
          imageAlt: "Ilustración de transición entre capa caliente, capa fría y archivo histórico",
          analogy:
            "Como tener en tu escritorio los documentos de este mes, guardar los del año pasado en un armario y enviar los más antiguos a una bodega económica.",
          segments: [
            "Traslada automáticamente particiones antiguas a capas frías de menor costo o las purga según reglas de cumplimiento."
          ]
        }
      }
    }
  };

  function createInitialPhaseState(phaseType) {
    const catalog = DISCOVER_CATALOG[phaseType];
    const canvasCards = catalog.starterIds.map((cardId, idx) => {
      const def = catalog.cards[cardId];
      return {
        id: cardId,
        x: def.defaultPos.x,
        y: def.defaultPos.y,
        zIndex: idx + 2
      };
    });

    const lastPositions = {};
    canvasCards.forEach((c) => {
      lastPositions[c.id] = { x: c.x, y: c.y };
    });

    return {
      canvasCards,
      storedCardIds: [],
      lastPositions,
      exploredKeywords: [],
      zCounter: canvasCards.length + 2
    };
  }

  /* ------------------------------------------------------------------------
     Catálogo del Banco de Pruebas Gráfico por Tipo de Fase (Vista Decidir)
     3 ranuras internas + 6 fichas arrastrables (sin etiquetas de ev/s)
     ------------------------------------------------------------------------ */

  const DECIDE_DIAGNOSTICS = [
    { id: "stable-low", label: "Flujo estable y bajo consumo" },
    { id: "bottleneck", label: "Cuello de botella / saturación en el flujo" },
    { id: "high-cost", label: "Soporta la carga pero con alto consumo CPU/RAM" }
  ];

  const CHIP_ICON_SVGS = {
    code: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M6.5 6.5L3 10L6.5 13.5M13.5 6.5L17 10L13.5 13.5M11.2 4.5L8.8 15.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    binary: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><rect x="3" y="3.5" width="5.5" height="5.5" rx="1.5" stroke="currentColor" stroke-width="1.5"/><rect x="11.5" y="3.5" width="5.5" height="5.5" rx="1.5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="11" width="5.5" height="5.5" rx="1.5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.5"/><rect x="11.5" y="11" width="5.5" height="5.5" rx="1.5" stroke="currentColor" stroke-width="1.5"/></svg>`,
    box: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3.5 6.5L10 3L16.5 6.5V13.5L10 17L3.5 13.5V6.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M3.5 6.5L10 10L16.5 6.5M10 10V17" stroke="currentColor" stroke-width="1.5"/></svg>`,
    layers: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3 7L10 3.5L17 7L10 10.5L3 7Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M3 10.5L10 14L17 10.5M3 13.8L10 17.3L17 13.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    split: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3.5 10H9.5M9.5 10L15.5 5.5M9.5 10L15.5 14.5M13 5.5H16V8.5M13 14.5H16V11.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    shield: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 2.75L16 5.25V9.8C16 13.4 13.45 16.45 10 17.5C6.55 16.45 4 13.4 4 9.8V5.25L10 2.75Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
    clock: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="6.75" stroke="currentColor" stroke-width="1.5"/><path d="M10 6.5V10L12.75 11.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`,
    bolt: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M11 2.5L4.5 11H9.8L8.8 17.5L15.5 9H10.2L11 2.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`
  };

  const DECIDE_WORKBENCH = {
    Ingesta: {
      slots: ["1. Serialización", "2. Agrupación", "3. Reparto / Particiones"],
      chips: [
        {
          id: "ing-json",
          slotIndex: 0,
          name: "JSON Plano",
          icon: "code",
          keywordTarget: "ing-serializacion",
          capacity: 2000,
          resourceCost: 8,
          symptom: "Cola creciendo: alta sobrecarga de red por mensajes de texto sin comprimir"
        },
        {
          id: "ing-avro",
          slotIndex: 0,
          name: "Avro Binario",
          icon: "binary",
          keywordTarget: "ing-esquemas",
          capacity: 5500,
          resourceCost: 16,
          symptom: null
        },
        {
          id: "ing-single",
          slotIndex: 1,
          name: "Envío individual",
          icon: "box",
          keywordTarget: "ing-buffer",
          capacity: 1500,
          resourceCost: 7,
          symptom: "Acumulación en entrada: enviar evento por evento satura los paquetes de red"
        },
        {
          id: "ing-batch",
          slotIndex: 1,
          name: "Micro-lotes + Compresión",
          icon: "layers",
          keywordTarget: "ing-lotes",
          capacity: 5500,
          resourceCost: 18,
          symptom: null
        },
        {
          id: "ing-1part",
          slotIndex: 2,
          name: "1 Partición fija",
          icon: "bolt",
          keywordTarget: "ing-conectores",
          capacity: 1500,
          resourceCost: 10,
          symptom: "Embudo en salida: un único carril limita la entrega hacia el siguiente bloque"
        },
        {
          id: "ing-keypart",
          slotIndex: 2,
          name: "Clave de reparto",
          icon: "split",
          keywordTarget: "ing-contrapresion",
          capacity: 6000,
          resourceCost: 32,
          symptom: null
        }
      ]
    },

    Streaming: {
      slots: ["1. Ventana Temporal", "2. Tolerancia a Fallos", "3. Paralelismo"],
      chips: [
        {
          id: "str-raw-read",
          slotIndex: 0,
          name: "Lectura sin control",
          icon: "clock",
          keywordTarget: "str-offsets",
          capacity: 2000,
          resourceCost: 10,
          symptom: "Flujo irregular: la ausencia de control de offsets genera retrasos y relecturas"
        },
        {
          id: "str-offsets",
          slotIndex: 0,
          name: "Offsets + Retención",
          icon: "layers",
          keywordTarget: "str-durabilidad",
          capacity: 5500,
          resourceCost: 16,
          symptom: null
        },
        {
          id: "str-rf1",
          slotIndex: 1,
          name: "Réplica única (RF=1)",
          icon: "box",
          keywordTarget: "str-hot",
          capacity: 2000,
          resourceCost: 8,
          symptom: "Saturación de nodo: un único broker concentra todas las escrituras del tópico"
        },
        {
          id: "str-rf3",
          slotIndex: 1,
          name: "Replicación ISR (RF=3)",
          icon: "shield",
          keywordTarget: "str-replicacion",
          capacity: 5500,
          resourceCost: 22,
          symptom: null
        },
        {
          id: "str-single-cons",
          slotIndex: 2,
          name: "Consumidor único",
          icon: "bolt",
          keywordTarget: "str-clave",
          capacity: 1500,
          resourceCost: 10,
          symptom: "Cola en aumento: un solo consumidor no logra drenar las particiones a tiempo"
        },
        {
          id: "str-group",
          slotIndex: 2,
          name: "Grupo multi-partición",
          icon: "split",
          keywordTarget: "str-grupos",
          capacity: 6500,
          resourceCost: 30,
          symptom: null
        }
      ]
    },

    Procesamiento: {
      slots: ["1. Lectura / Caché", "2. Transformación", "3. Ejecución"],
      chips: [
        {
          id: "prc-rigid",
          slotIndex: 0,
          name: "Ventana rígida simple",
          icon: "clock",
          keywordTarget: "prc-ventanas",
          capacity: 2000,
          resourceCost: 10,
          symptom: "Retención en entrada: ventanas rígidas bloquean la emisión con datos tardíos"
        },
        {
          id: "prc-wm",
          slotIndex: 0,
          name: "Watermarks + Caché",
          icon: "layers",
          keywordTarget: "prc-watermarks",
          capacity: 5500,
          resourceCost: 16,
          symptom: null
        },
        {
          id: "prc-stateless",
          slotIndex: 1,
          name: "Recálculo completo",
          icon: "code",
          keywordTarget: "prc-sliding",
          capacity: 2000,
          resourceCost: 10,
          symptom: "Sobrecarga de cómputo: recalcular todo el histórico frena cada ventana"
        },
        {
          id: "prc-stateful",
          slotIndex: 1,
          name: "Estado incremental",
          icon: "binary",
          keywordTarget: "prc-estado",
          capacity: 5500,
          resourceCost: 20,
          symptom: null
        },
        {
          id: "prc-seq",
          slotIndex: 2,
          name: "Hilo secuencial",
          icon: "bolt",
          keywordTarget: "prc-checkpoints",
          capacity: 1500,
          resourceCost: 10,
          symptom: "Cuello de botella de CPU: la ejecución en un solo hilo detiene la tubería"
        },
        {
          id: "prc-parallel",
          slotIndex: 2,
          name: "Paralelo + Exactly-Once",
          icon: "split",
          keywordTarget: "prc-exact",
          capacity: 6500,
          resourceCost: 32,
          symptom: null
        }
      ]
    },

    Almacenamiento: {
      slots: ["1. Formato en Disco", "2. Replicación", "3. Particionado"],
      chips: [
        {
          id: "alm-rows",
          slotIndex: 0,
          name: "Filas sin compactar",
          icon: "code",
          keywordTarget: "alm-compactacion",
          capacity: 2000,
          resourceCost: 10,
          symptom: "Disco congestionado: miles de ficheros pequeños saturan las operaciones I/O"
        },
        {
          id: "alm-parquet",
          slotIndex: 0,
          name: "Columnar Parquet",
          icon: "binary",
          keywordTarget: "alm-formatos",
          capacity: 5500,
          resourceCost: 16,
          symptom: null
        },
        {
          id: "alm-single",
          slotIndex: 1,
          name: "Escritura 1 a 1",
          icon: "box",
          keywordTarget: "alm-escritura",
          capacity: 1500,
          resourceCost: 8,
          symptom: "Cola de escritura: confirmar cada registro individual bloquea el almacenamiento"
        },
        {
          id: "alm-micro",
          slotIndex: 1,
          name: "Micro-lotes replicados",
          icon: "shield",
          keywordTarget: "alm-microlotes",
          capacity: 5500,
          resourceCost: 20,
          symptom: null
        },
        {
          id: "alm-flat",
          slotIndex: 2,
          name: "Directorio único plano",
          icon: "layers",
          keywordTarget: "alm-retencion",
          capacity: 1500,
          resourceCost: 10,
          symptom: "Contención en disco: todas las escrituras compiten sobre la misma ruta física"
        },
        {
          id: "alm-part",
          slotIndex: 2,
          name: "Particionado físico",
          icon: "split",
          keywordTarget: "alm-particionado",
          capacity: 6500,
          resourceCost: 30,
          symptom: null
        }
      ]
    }
  };

  /* ------------------------------------------------------------------------
     Catálogo de Muescas y Fichas Magnéticas de Promesa (Vista Especificar)
     ------------------------------------------------------------------------ */

  const PROMISE_NOTCHES = [
    { id: "ritmo", num: 1, label: "Ritmo", icon: "bolt" },
    { id: "integridad", num: 2, label: "Integridad", icon: "split" },
    { id: "resiliencia", num: 3, label: "Resiliencia", icon: "shield" }
  ];

  const PROMISE_CATALOG = [
    // Ritmo
    { id: "p-ultra-low", notch: "ritmo", label: "Latencia inmediata", icon: "bolt" },
    { id: "p-batch-high", notch: "ritmo", label: "Alto throughput por lotes", icon: "layers" },
    { id: "p-balanced-pace", notch: "ritmo", label: "Ritmo equilibrado", icon: "clock" },
    // Integridad
    { id: "p-strict-order", notch: "integridad", label: "Orden estricto por clave", icon: "split" },
    { id: "p-compact-schema", notch: "integridad", label: "Esquema compacto / eficiente", icon: "binary" },
    { id: "p-flex-order", notch: "integridad", label: "Orden flexible", icon: "box" },
    // Resiliencia
    { id: "p-zero-loss", notch: "resiliencia", label: "Cero pérdida ante caídas", icon: "shield" },
    { id: "p-low-cost", notch: "resiliencia", label: "Presupuesto CPU/RAM bajo", icon: "code" },
    { id: "p-load-ready", notch: "resiliencia", label: "Soporta carga actual ev/s", icon: "bolt" }
  ];

  function createAllPhaseStates() {
    const map = {};
    PHASE_TYPES.forEach((phaseType) => {
      map[phaseType] = createInitialPhaseState(phaseType);
    });
    return map;
  }

  let nextUid = 3;
  let dropIndicatorEl = null;

  const state = {
    loadEvs: 10000,
    lastTestedLoad: null,
    leftCollapsed: false,
    warehouse: EXAMPLE_COMPONENTS.map((item) => ({ ...item })),
    pipeline: [
      { uid: "node-1", templateId: "tpl-ingesta", name: "Ingesta Básica", phaseType: "Ingesta", capacity: 5000, resourceCost: 25, colorKey: "cobalt", status: null },
      { uid: "node-2", templateId: "tpl-kafka", name: "Cola Kafka", phaseType: "Streaming", capacity: 15000, resourceCost: 60, colorKey: "violet", status: null }
    ],
    activeNodeUid: "node-1",
    rightView: "discover", // "discover" | "decide" | "specify" | "chat"
    lastNonChatView: "discover",
    decideDraftByNode: {}, // { [nodeUid]: { phaseType, slots: [id|null, id|null, id|null], selectedDiagnostic: string|null, diagnosticPassed: boolean } }
    appliedDecideByNode: {}, // { [nodeUid]: { phaseType, chipIds: string[], capacity: number, resourceCost: number } }
    specDraftByNode: {}, // { [nodeUid]: { phaseType, notches: { ritmo, integridad, resiliencia }, flipped: boolean, isBalanced: boolean, hasTensions: boolean } }
    decideDragSession: null, // Active interact.js drag session for Decidir chips
    specDragSession: null, // Active interact.js drag session for Especificar promise chips
    lastSpecEval: null,
    decideConsultTargetCardId: null,
    returnToDecide: null, // null | { nodeUid: string, phaseType: string }
    returnToSpecify: null, // null | { nodeUid: string, phaseType: string }
    keywordJumpHighlightCardId: null,
    keywordJumpTimer: null,
    decideApplyFeedbackTimer: null,
    specCopyTimer: null,
    chatDraftFocusMode: false,
    chatDraftsById: {},
    lastChatDraftId: null,
    pendingAmbiguousPhrase: null,
    pendingDelete: null, // null | { source: "pipeline" | "warehouse", id: string }
    dragState: null, // HTML5 fallback for chat cards
    leftDragSession: null, // Active interact.js Point & Drag session in left panel
    dropIndex: null,
    stressTimers: [],
    stressRunning: false,
    stressActive: false,
    discoverByPhase: createAllPhaseStates(),
    activeCanvasDragDropHit: false
  };

  // Referencias DOM
  const els = {
    appShell: document.getElementById("app-shell"),
    collapsedLeftDock: document.getElementById("collapsed-left-dock"),
    expandLeftPanelBtn: document.getElementById("expand-left-panel-btn"),
    collapsedChatBtn: document.getElementById("collapsed-chat-btn"),
    leftPanel: document.getElementById("left-panel"),
    centerDivider: document.getElementById("center-divider"),
    rightPanel: document.getElementById("right-panel"),
    toggleLeftPanelBtn: document.getElementById("toggle-left-panel-btn"),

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

    warehouseZone: document.getElementById("warehouse-zone"),
    warehouseCount: document.getElementById("warehouse-count"),
    warehouseList: document.getElementById("warehouse-list"),
    warehouseEmptyHint: document.getElementById("warehouse-empty-hint"),

    navDiscoverBtn: document.getElementById("nav-discover-btn"),
    navDecisionsBtn: document.getElementById("nav-decisions-btn"),
    navSpecifyBtn: document.getElementById("nav-code-btn"),

    workspaceTitle: document.getElementById("workspace-title"),
    workspaceSubtitle: document.getElementById("workspace-subtitle"),
    workspaceAccentDot: document.getElementById("workspace-accent-dot"),
    exitChatBtn: document.getElementById("exit-chat-btn"),
    toggleChatBtn: document.getElementById("toggle-chat-btn"),

    discoverView: document.getElementById("discover-view"),
    discoverPhaseBadge: document.getElementById("discover-phase-badge"),
    discoverSharedNote: document.getElementById("discover-shared-note"),
    returnToDecideBtn: document.getElementById("return-to-decide-btn"),
    returnToSpecifyBtn: document.getElementById("return-to-specify-btn"),
    discoverStats: document.getElementById("discover-stats"),
    discoverIntroText: document.getElementById("discover-intro-text"),
    discoverEmptyState: document.getElementById("discover-empty-state"),
    discoverWorkspace: document.getElementById("discover-workspace"),
    discoverCanvasPanel: document.querySelector(".discover-canvas-panel"),
    discoverCanvas: document.getElementById("discover-canvas"),
    discoverStorageZone: document.getElementById("discover-storage-zone"),
    discoverStorageList: document.getElementById("discover-storage-list"),
    storageCount: document.getElementById("storage-count"),
    storageEmptyHint: document.getElementById("storage-empty-hint"),

    decideView: document.getElementById("decide-view"),
    decideEmptyState: document.getElementById("decide-empty-state"),
    decideWorkspace: document.getElementById("decide-workspace"),
    decidePhaseBadge: document.getElementById("decide-phase-badge"),
    decideComponentName: document.getElementById("decide-component-name"),
    decideCurrentCap: document.getElementById("decide-current-cap"),
    decideCurrentRes: document.getElementById("decide-current-res"),
    decideTargetLoad: document.getElementById("decide-target-load"),
    decideSlotsProgress: document.getElementById("decide-slots-progress"),
    decideDiagram: document.getElementById("decide-diagram"),
    decideSymptomBar: document.getElementById("decide-symptom-bar"),
    meterCapValue: document.getElementById("meter-cap-value"),
    meterCapFill: document.getElementById("meter-cap-fill"),
    meterCapMarker: document.getElementById("meter-cap-marker"),
    meterTargetCaption: document.getElementById("meter-target-caption"),
    meterResValue: document.getElementById("meter-res-value"),
    meterResFill: document.getElementById("meter-res-fill"),
    decideChipsTray: document.getElementById("decide-chips-tray"),
    decideForcingHint: document.getElementById("decide-forcing-hint"),
    decideDiagnosticList: document.getElementById("decide-diagnostic-list"),
    decideSocraticBox: document.getElementById("decide-socratic-box"),
    decideSocraticText: document.getElementById("decide-socratic-text"),
    decideConsultAnalogyBtn: document.getElementById("decide-consult-analogy-btn"),
    decideApplyFeedback: document.getElementById("decide-apply-feedback"),
    applyDecisionBtn: document.getElementById("apply-decision-btn"),

    specifyView: document.getElementById("specify-view"),
    specEmptyState: document.getElementById("spec-empty-state"),
    specNeedsDecideState: document.getElementById("spec-needs-decide-state"),
    specGateCopy: document.getElementById("spec-gate-copy"),
    specGoDecideBtn: document.getElementById("spec-go-decide-btn"),
    specWorkspace: document.getElementById("spec-workspace"),
    specPhaseBadge: document.getElementById("spec-phase-badge"),
    specComponentName: document.getElementById("spec-component-name"),
    specCurrentCap: document.getElementById("spec-current-cap"),
    specCurrentRes: document.getElementById("spec-current-res"),
    specBoardCounter: document.getElementById("spec-board-counter"),
    specFlipBtn: document.getElementById("spec-flip-btn"),
    specFlipCard: document.getElementById("spec-flip-card"),
    specNucleus: document.getElementById("spec-nucleus"),
    specCablesSvg: document.getElementById("spec-cables-svg"),
    specArchChips: document.getElementById("spec-arch-chips"),
    specLoadAnchor: document.getElementById("spec-load-anchor"),
    specLoadAnchorText: document.getElementById("spec-load-anchor-text"),
    specTensionCallouts: document.getElementById("spec-tension-callouts"),
    specNotchesRow: document.getElementById("spec-notches-row"),
    specPromiseTray: document.getElementById("spec-promise-tray"),
    specUnflipBtn: document.getElementById("spec-unflip-btn"),
    specCopyFeedback: document.getElementById("spec-copy-feedback"),
    copySpecBtn: document.getElementById("copy-spec-btn"),
    downloadSpecBtn: document.getElementById("download-spec-btn"),
    specPromptPreview: document.getElementById("spec-prompt-preview"),

    chatOverlay: document.getElementById("chat-overlay"),
    chatMessages: document.getElementById("chat-messages"),
    chatIntentBar: document.getElementById("chat-intent-bar"),
    chatForm: document.getElementById("chat-form"),
    chatInput: document.getElementById("chat-input")
  };

  /* ------------------------------------------------------------------------
     Utilidades
     ------------------------------------------------------------------------ */

  function formatEvs(value) {
    return `${Number(value).toLocaleString("en-US")} ev/s`;
  }

  function formatResourceCost(value) {
    return `Consumo: ${Number(value)} CPU/RAM`;
  }

  function estimateDefaultResourceCost(capacity) {
    const cap = Number(capacity) || 10000;
    return Math.max(15, Math.min(200, Math.round(cap / 250 / 5) * 5));
  }

  function getPipelineLevels() {
    const levels = [];
    const byPhase = new Map();

    state.pipeline.forEach((node) => {
      if (!byPhase.has(node.phaseType)) {
        const level = { phaseType: node.phaseType, nodes: [] };
        byPhase.set(node.phaseType, level);
        levels.push(level);
      }
      byPhase.get(node.phaseType).nodes.push(node);
    });

    return levels;
  }

  function buildLevelRecommendation(level, testedLoad) {
    if (!level || level.nodes.length < 2) return null;
    if (!level.nodes.every((n) => n.status === "pass" || n.status === "fail")) return null;

    const loadLabel = formatEvs(testedLoad || state.loadEvs);
    const passed = level.nodes.filter((n) => n.status === "pass");
    const failed = level.nodes.filter((n) => n.status === "fail");

    if (passed.length === level.nodes.length) {
      const sortedByCost = [...passed].sort((a, b) => (a.resourceCost || 0) - (b.resourceCost || 0));
      const best = sortedByCost[0];
      const prefix = level.nodes.length === 2 ? "Ambos soportan" : "Todos soportan";
      return {
        tone: "rec-pass",
        text: `✓ ${prefix} ${loadLabel}. Recomendación: quédate con "${best.name}" porque consume menos recursos (${best.resourceCost} CPU/RAM).`
      };
    }

    if (passed.length > 0 && failed.length > 0) {
      const passedNames = passed.map((n) => `"${n.name}"`).join(", ");
      const failedNames = failed.map((n) => `"${n.name}"`).join(", ");
      return {
        tone: "rec-mixed",
        text: `⚠ ${passedNames} soporta ${loadLabel}, pero ${failedNames} no. Recomendación: almacena o elimina ${failedNames} del flujo.`
      };
    }

    return {
      tone: "rec-fail",
      text: `✕ Ningún componente de ${level.phaseType} soporta ${loadLabel}. Recomendación: reemplázalos por una opción de mayor capacidad o almacénalos/elimínalos.`
    };
  }

  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = String(text);
    return div.innerHTML;
  }

  function normalizePhaseType(rawValue) {
    const text = String(rawValue || "").trim();
    if (/ingesta|gateway|collector|captura/i.test(text)) return "Ingesta";
    if (/stream|kafka|cola|buffer|broker|queue|mensaj/i.test(text)) return "Streaming";
    if (/procesa|flink|spark|filtro|motor|transform/i.test(text)) return "Procesamiento";
    if (/almac|storage|base|db|lake|warehouse|batch|persist/i.test(text)) return "Almacenamiento";
    return PHASE_TYPES.includes(text) ? text : "Procesamiento";
  }

  function getActiveNode() {
    if (!state.activeNodeUid) return null;
    return state.pipeline.find((n) => n.uid === state.activeNodeUid) || null;
  }

  function getActivePhaseType() {
    const activeNode = getActiveNode();
    return activeNode ? activeNode.phaseType : null;
  }

  function ensureActiveNodeValid() {
    if (state.pipeline.length === 0) {
      state.activeNodeUid = null;
      return;
    }
    const exists = state.pipeline.some((n) => n.uid === state.activeNodeUid);
    if (!exists) {
      state.activeNodeUid = state.pipeline[0].uid;
    }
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
    state.stressActive = false;
    state.pipeline.forEach((node) => {
      node.status = null;
    });
    els.stressSummary.hidden = true;
    els.stressSummary.textContent = "";
    els.stressSummary.className = "stress-summary";
  }

  /* Helper compartido de partículas de flujo (usado en Decidir y en la línea de pipeline) */
  function buildFlowPacketsHtml() {
    return `
      <span class="wb-packet p1" aria-hidden="true"></span>
      <span class="wb-packet p2" aria-hidden="true"></span>
      <span class="wb-packet p3" aria-hidden="true"></span>
    `;
  }

  function getDiscoverCardAccent(phaseType, cardId) {
    const catalog = DISCOVER_CATALOG[phaseType];
    if (!catalog || !catalog.cards) return CARD_ACCENT_PALETTE[0];
    const keys = Object.keys(catalog.cards);
    const idx = keys.indexOf(cardId);
    const phaseOffset = Math.max(0, PHASE_TYPES.indexOf(phaseType)) * 2;
    const paletteIdx = ((idx >= 0 ? idx : 0) + phaseOffset) % CARD_ACCENT_PALETTE.length;
    return CARD_ACCENT_PALETTE[paletteIdx];
  }

  function buildCongestionBarHtml() {
    return `
      <div class="slot-congestion-wrap">
        <span class="slot-congestion-label">⚠ Cola saturada</span>
        <div class="slot-congestion-track"><div class="slot-congestion-fill"></div></div>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     Diagrama SVG embebido de requerimientos iniciales (Chat)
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

          <rect x="20" y="54" width="136" height="76" rx="8" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5"/>
          <text x="88" y="79" text-anchor="middle" fill="#0f172a" font-size="12.5" font-weight="700" font-family="Segoe UI, Arial, sans-serif">1. Ingesta</text>
          <text x="88" y="99" text-anchor="middle" fill="#475569" font-size="12" font-family="Segoe UI, Arial, sans-serif">Sensores y APIs</text>
          <text x="88" y="117" text-anchor="middle" fill="#1d4ed8" font-size="12" font-weight="600" font-family="Consolas, monospace">Pico 15k ev/s</text>

          <line x1="156" y1="92" x2="184" y2="92" stroke="#2563eb" stroke-width="2" marker-end="url(#req-arrow)"/>

          <rect x="188" y="54" width="136" height="76" rx="8" fill="#ffffff" stroke="#2563eb" stroke-width="1.5"/>
          <text x="256" y="79" text-anchor="middle" fill="#0f172a" font-size="12.5" font-weight="700" font-family="Segoe UI, Arial, sans-serif">2. Streaming</text>
          <text x="256" y="99" text-anchor="middle" fill="#475569" font-size="12" font-family="Segoe UI, Arial, sans-serif">Buffer sin pérdida</text>
          <text x="256" y="117" text-anchor="middle" fill="#15803d" font-size="12" font-weight="600" font-family="Consolas, monospace">Alta tolerancia</text>

          <line x1="324" y1="92" x2="352" y2="92" stroke="#2563eb" stroke-width="2" marker-end="url(#req-arrow)"/>

          <rect x="356" y="54" width="136" height="76" rx="8" fill="#ffffff" stroke="#2563eb" stroke-width="1.5"/>
          <text x="424" y="79" text-anchor="middle" fill="#0f172a" font-size="12.5" font-weight="700" font-family="Segoe UI, Arial, sans-serif">3. Procesamiento</text>
          <text x="424" y="99" text-anchor="middle" fill="#475569" font-size="12" font-family="Segoe UI, Arial, sans-serif">Filtro en stream</text>
          <text x="424" y="117" text-anchor="middle" fill="#15803d" font-size="12" font-weight="600" font-family="Consolas, monospace">Baja latencia</text>

          <line x1="492" y1="92" x2="520" y2="92" stroke="#2563eb" stroke-width="2" marker-end="url(#req-arrow)"/>

          <rect x="524" y="54" width="136" height="76" rx="8" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5"/>
          <text x="592" y="79" text-anchor="middle" fill="#0f172a" font-size="12.5" font-weight="700" font-family="Segoe UI, Arial, sans-serif">4. Almacenamiento</text>
          <text x="592" y="99" text-anchor="middle" fill="#475569" font-size="12" font-family="Segoe UI, Arial, sans-serif">Persistencia final</text>
          <text x="592" y="117" text-anchor="middle" fill="#475569" font-size="12" font-weight="600" font-family="Consolas, monospace">Sin cuello botella</text>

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
    els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
    return article;
  }

  function renderInitialConversation() {
    els.chatMessages.innerHTML = "";

    appendChatMessage({
      sender: "user",
      label: "Tú · Requerimientos iniciales",
      htmlContent: `
        ${buildRequirementsSvg()}
        <p>
          Necesitamos diseñar un pipeline de procesamiento de eventos capaz de recibir tráfico de sensores y transacciones con picos entre <strong>10,000 y 15,000 ev/s</strong>. El flujo debe cubrir ingesta, streaming de mensajería, procesamiento en tiempo real y almacenamiento final sin generar cuellos de botella.
        </p>
      `
    });

    appendChatMessage({
      sender: "assistant",
      label: "Asistente · Borradores en lenguaje natural",
      htmlContent: `
        <p>
          ¡Entendido! Cuéntame con tus propias palabras <strong>qué necesita hacer la etapa</strong> (o describe varias acciones seguidas, como <em>«recibir datos de sensores, filtrarlos y guardarlos»</em>).
        </p>
        <p>
          Generaré un <strong>borrador inicial</strong> sin pedirte cifras técnicas ahora: su capacidad real (<strong>ev/s</strong>) y consumo se calibrarán después en <strong>Decidir</strong>. También puedes pulsar una de las ideas rápidas de abajo.
        </p>
      `
    });
  }

  /* ------------------------------------------------------------------------
     Renderizado del Panel Izquierdo
     ------------------------------------------------------------------------ */

  function setLeftPanelCollapsed(collapsed) {
    state.leftCollapsed = Boolean(collapsed);
    els.appShell.classList.toggle("is-left-collapsed", state.leftCollapsed);
    els.leftPanel.setAttribute("aria-hidden", String(state.leftCollapsed));

    if (els.collapsedLeftDock) {
      els.collapsedLeftDock.hidden = !state.leftCollapsed;
    }
    if (els.expandLeftPanelBtn) {
      els.expandLeftPanelBtn.setAttribute("aria-expanded", String(!state.leftCollapsed));
    }

    const label = state.leftCollapsed ? "Expandir panel izquierdo" : "Colapsar panel izquierdo";
    els.toggleLeftPanelBtn.setAttribute("aria-expanded", String(!state.leftCollapsed));
    els.toggleLeftPanelBtn.setAttribute("aria-label", label);
    els.toggleLeftPanelBtn.setAttribute("title", label);

    setTimeout(() => {
      if (state.rightView === "discover" && getActivePhaseType()) {
        renderDiscoverView();
      } else if (state.rightView === "specify" && state.lastSpecEval) {
        drawSpecifyCables(state.lastSpecEval);
      }
    }, 260);
  }

  function renderLoadControl() {
    els.loadDisplay.textContent = formatEvs(state.loadEvs);
    els.loadSlider.value = String(state.loadEvs);
  }

  function selectActivePipelineNode(nodeUid) {
    const target = state.pipeline.find((n) => n.uid === nodeUid);
    if (!target) return;

    state.activeNodeUid = target.uid;
    if (state.rightView === "chat") {
      state.rightView = state.lastNonChatView || "discover";
    }
    if (state.returnToDecide && state.returnToDecide.nodeUid !== target.uid) {
      state.returnToDecide = null;
    }
    if (state.returnToSpecify && state.returnToSpecify.nodeUid !== target.uid) {
      state.returnToSpecify = null;
    }
    state.chatDraftFocusMode = false;
    renderPipeline();
    renderRightWorkspace();
  }

  function buildPipelineAddNode(isEmpty) {
    const wrap = document.createElement("div");
    wrap.className = "pipeline-add-node";
    if (isEmpty) wrap.classList.add("is-empty-state");

    const isAddActive = state.rightView === "chat" && state.chatDraftFocusMode;
    const labelText = isEmpty ? "Añadir primera etapa" : "Añadir etapa";

    wrap.innerHTML = `
      <div class="pipeline-add-stem" aria-hidden="true"></div>
      <button
        type="button"
        id="pipeline-add-component-btn"
        class="pipeline-add-btn ${isAddActive ? "is-active" : ""}"
        title="Definir componente en lenguaje natural"
        aria-label="${labelText} (Definir componente)"
      >
        <span class="pipeline-add-icon" aria-hidden="true">
          <svg viewBox="0 0 20 20" fill="none">
            <path d="M10 4.5V15.5M4.5 10H15.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
          </svg>
        </span>
        <span class="pipeline-add-label">${labelText}</span>
      </button>
    `;

    const btn = wrap.querySelector("#pipeline-add-component-btn");
    btn.addEventListener("click", () => {
      openNaturalComponentComposer();
    });

    return wrap;
  }

  function renderPipeline() {
    ensureActiveNodeValid();

    const count = state.pipeline.length;
    els.pipelineCount.textContent = count === 1 ? "1 etapa" : `${count} etapas`;
    els.pipelineList.innerHTML = "";

    if (count === 0) {
      const empty = document.createElement("div");
      empty.className = "pipeline-empty";
      empty.innerHTML = `<p class="pipeline-empty-text">Arrastra componentes desde el almacén o describe tu primera etapa en el chat.</p>`;
      empty.appendChild(buildPipelineAddNode(true));
      els.pipelineList.appendChild(empty);
      return;
    }

    const levels = getPipelineLevels();

    levels.forEach((level, levelIndex) => {
      const isParallel = level.nodes.length >= 2;
      const levelEl = document.createElement("div");
      levelEl.className = "pipeline-level";
      levelEl.dataset.levelIndex = String(levelIndex);
      levelEl.dataset.phaseType = level.phaseType;

      if (isParallel) {
        levelEl.classList.add("is-parallel");
        levelEl.style.setProperty("--parallel-cols", String(Math.min(level.nodes.length, 3)));

        const labelEl = document.createElement("div");
        labelEl.className = "pipeline-level-label";
        labelEl.innerHTML = `
          <span>Nivel ${levelIndex + 1} · ${escapeHtml(level.phaseType)} (mismo nivel)</span>
          <span>${level.nodes.length} en paralelo</span>
        `;
        levelEl.appendChild(labelEl);
      }

      // Ramales verticales de entrada con las mismas partículas .wb-packet de Decidir (solo visibles al probar estrés)
      if (state.stressActive && (isParallel || levelIndex === 0)) {
        const branchRow = document.createElement("div");
        branchRow.className = "pipeline-branch-row";
        branchRow.dataset.branchLevel = String(levelIndex);

        const anyPass = level.nodes.some((n) => n.status === "pass");
        const allFail = level.nodes.every((n) => n.status === "fail");
        if (anyPass) branchRow.classList.add("has-pass");
        else if (allFail) branchRow.classList.add("all-fail");

        level.nodes.forEach((node) => {
          const lane = document.createElement("div");
          lane.className = "pipeline-flow-lane";
          lane.dataset.branchNodeUid = node.uid;
          if (node.status === "pass") lane.classList.add("is-flowing");
          else if (node.status === "fail") lane.classList.add("is-congested");
          lane.innerHTML = `
            <div class="connector-line"></div>
            ${buildFlowPacketsHtml()}
            <span class="connector-arrow" aria-hidden="true">▾</span>
          `;
          branchRow.appendChild(lane);
        });

        levelEl.appendChild(branchRow);
      }

      const gridEl = document.createElement("div");
      gridEl.className = "pipeline-level-grid";

      level.nodes.forEach((node) => {
        const isActive = state.activeNodeUid === node.uid;
        const phaseClass = PHASE_CLASS_MAP[node.phaseType] || "phase-procesamiento";

        const card = document.createElement("div");
        card.className = "pipeline-node";
        card.dataset.nodeUid = node.uid;
        card.dataset.phaseType = node.phaseType;
        applyCardAccent(card, getCardAccent(node.colorKey));
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");
        card.setAttribute("aria-pressed", String(isActive));
        card.setAttribute(
          "aria-label",
          `${node.name}, fase ${node.phaseType}, capacidad ${formatEvs(node.capacity)}, ${formatResourceCost(node.resourceCost)}. Haz clic para seleccionar o arrastra libremente.`
        );

        if (isActive) card.classList.add("is-active-phase");
        if (node.status === "pass") card.classList.add("status-pass");
        if (node.status === "fail") {
          card.classList.add("status-fail");
          if (state.stressActive) card.classList.add("is-congested-node");
        }
        if (state.pendingDelete && state.pendingDelete.source === "pipeline" && state.pendingDelete.id === node.uid) {
          card.classList.add("is-pending-delete");
        }

        let statusHtml = "";
        if (node.status === "pass") {
          statusHtml = `<span class="status-badge badge-pass">✓ Soporta</span>`;
        } else if (node.status === "fail") {
          statusHtml = `<span class="status-badge badge-fail">✕ Sobrecarga</span>`;
        }

        const congestionHtml = state.stressActive && node.status === "fail" ? buildCongestionBarHtml() : "";

        const activeIndicatorHtml = isActive ? `<span class="active-pill">● Activa</span>` : "";
        const uncalibratedHtml = node.isUncalibrated ? `<span class="uncalibrated-pill">Sin calibrar</span>` : "";
        const nodeSpec = state.specDraftByNode[node.uid];
        let specSealHtml = "";
        if (nodeSpec && nodeSpec.isBalanced) {
          specSealHtml = `<span class="spec-seal-badge">Especificado ✓</span>`;
        } else if (nodeSpec && nodeSpec.hasTensions) {
          specSealHtml = `<span class="spec-stale-pill">Tensión</span>`;
        }
        const capText = node.isUncalibrated ? `Base: ${formatEvs(node.capacity)}` : formatEvs(node.capacity);

        card.innerHTML = `
          <div class="node-top-row">
            <div class="node-identity">
              <span class="drag-grip" aria-hidden="true">⋮⋮</span>
              <span class="stage-index">${levelIndex + 1}</span>
              <span class="node-name" title="${escapeHtml(node.name)}">${escapeHtml(node.name)}</span>
            </div>
            <div class="node-right-controls">
              <button type="button" class="node-edit-btn" title="Calibrar arquitectura en Decidir" aria-label="Calibrar ${escapeHtml(node.name)} en Decidir">
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path d="M4 6.5H16M4 10H16M4 13.5H16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                  <circle cx="8" cy="6.5" r="1.7" fill="currentColor"/>
                  <circle cx="12.5" cy="10" r="1.7" fill="currentColor"/>
                  <circle cx="9.5" cy="13.5" r="1.7" fill="currentColor"/>
                </svg>
              </button>
            </div>
          </div>
          <div class="node-metrics-row">
            <span class="node-capacity">${capText}</span>
            <span class="node-resource">${formatResourceCost(node.resourceCost)}</span>
          </div>
          ${congestionHtml}
          <div class="node-bottom-row">
            <div class="node-meta-left">
              <span class="phase-type-badge ${phaseClass}">${escapeHtml(node.phaseType)}</span>
              ${activeIndicatorHtml}
              ${uncalibratedHtml}
              ${specSealHtml}
            </div>
            ${statusHtml}
          </div>
        `;

        card.addEventListener("click", (event) => {
          if (event.target.closest(".node-edit-btn")) return;
          const dist = parseFloat(card.dataset.lastDragDist || "0");
          if (dist >= 6) {
            card.dataset.lastDragDist = "0";
            return;
          }
          selectActivePipelineNode(node.uid);
        });

        card.addEventListener("keydown", (event) => {
          if (event.target.closest(".node-edit-btn")) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            selectActivePipelineNode(node.uid);
          }
        });

        const editBtn = card.querySelector(".node-edit-btn");
        editBtn.addEventListener("click", (event) => {
          event.stopPropagation();
          state.activeNodeUid = node.uid;
          state.rightView = "decide";
          state.chatDraftFocusMode = false;
          renderPipeline();
          renderRightWorkspace();
        });

        gridEl.appendChild(card);
      });

      levelEl.appendChild(gridEl);

      // Si hay 2 o más componentes del mismo tipo evaluados, mostrar recomendación debajo del nivel
      const rec = buildLevelRecommendation(level, state.lastTestedLoad);
      if (rec) {
        const recEl = document.createElement("div");
        recEl.className = `level-recommendation ${rec.tone}`;
        recEl.setAttribute("role", "status");
        recEl.textContent = rec.text;
        levelEl.appendChild(recEl);
      }

      els.pipelineList.appendChild(levelEl);

      if (levelIndex < levels.length - 1) {
        const nextLevel = levels[levelIndex + 1];
        const nextSingleNode = nextLevel && nextLevel.nodes.length === 1 ? nextLevel.nodes[0] : null;
        const anyPassed = level.nodes.some((n) => n.status === "pass");
        const allFailed = level.nodes.every((n) => n.status === "fail");
        const connector = document.createElement("div");
        connector.className = "pipeline-connector";
        connector.dataset.connectorIndex = String(levelIndex);

        if (state.stressActive && nextSingleNode) {
          connector.classList.add("pipeline-flow-lane");
          connector.dataset.branchNodeUid = nextSingleNode.uid;
          if (nextSingleNode.status === "pass") {
            connector.classList.add("connector-pass", "is-flowing");
          } else if (nextSingleNode.status === "fail") {
            connector.classList.add("connector-fail", "is-congested");
          }
        } else if (anyPassed) {
          connector.classList.add("connector-pass");
          if (state.stressActive) connector.classList.add("is-flowing");
        } else if (allFailed) {
          connector.classList.add("connector-fail");
          if (state.stressActive) connector.classList.add("is-congested");
        }

        connector.innerHTML = `
          <div class="connector-line"></div>
          ${state.stressActive ? buildFlowPacketsHtml() : ""}
          <span class="connector-arrow" aria-hidden="true">▾</span>
        `;
        els.pipelineList.appendChild(connector);
      }
    });

    // Continuidad en el eje vertical del pipeline: botón "+" para definir la siguiente etapa
    els.pipelineList.appendChild(buildPipelineAddNode(false));
  }

  function updateDropIndicator(targetIndex) {
    if (!dropIndicatorEl) {
      dropIndicatorEl = document.createElement("div");
      dropIndicatorEl.className = "drop-indicator";
      dropIndicatorEl.setAttribute("aria-hidden", "true");
    }

    const levelEls = Array.from(els.pipelineList.querySelectorAll(".pipeline-level"));
    if (levelEls.length === 0) {
      removeDropIndicator();
      return;
    }

    const nodes = Array.from(els.pipelineList.querySelectorAll(".pipeline-node"));
    if (targetIndex <= 0) {
      els.pipelineList.insertBefore(dropIndicatorEl, levelEls[0]);
    } else if (targetIndex >= nodes.length) {
      const addNode = els.pipelineList.querySelector(".pipeline-add-node");
      if (addNode && addNode.parentNode === els.pipelineList) {
        els.pipelineList.insertBefore(dropIndicatorEl, addNode);
      } else {
        els.pipelineList.appendChild(dropIndicatorEl);
      }
    } else {
      const targetLevel = nodes[targetIndex].closest(".pipeline-level");
      if (targetLevel && targetLevel.parentNode === els.pipelineList) {
        els.pipelineList.insertBefore(dropIndicatorEl, targetLevel);
      } else {
        els.pipelineList.appendChild(dropIndicatorEl);
      }
    }
  }

  function removeDropIndicator() {
    if (dropIndicatorEl && dropIndicatorEl.parentNode) {
      dropIndicatorEl.parentNode.removeChild(dropIndicatorEl);
    }
  }

  function renderDeleteZone() {
    if (!state.pendingDelete) {
      els.deleteZone.classList.remove("is-confirming");
      const draggingPipeline = Boolean(state.leftDragSession && state.leftDragSession.source === "pipeline");
      els.deleteZone.classList.toggle("is-visible", draggingPipeline);
      els.deleteZone.setAttribute("aria-hidden", String(!draggingPipeline));
      els.deleteIdleView.hidden = false;
      els.deleteConfirmBox.hidden = true;
      els.deleteHelperText.textContent = "Suelta aquí el componente";
      return;
    }

    const { source, id } = state.pendingDelete;
    const target =
      source === "pipeline"
        ? state.pipeline.find((n) => n.uid === id)
        : state.warehouse.find((w) => w.id === id);

    if (!target) {
      state.pendingDelete = null;
      renderDeleteZone();
      return;
    }

    els.deleteZone.classList.add("is-visible", "is-confirming");
    els.deleteZone.setAttribute("aria-hidden", "false");
    els.deleteIdleView.hidden = true;
    els.deleteConfirmBox.hidden = false;
    els.deleteConfirmText.textContent =
      source === "pipeline"
        ? `¿Eliminar "${target.name}" de la línea de pipeline?`
        : `¿Eliminar "${target.name}" del almacén de componentes?`;
  }

  function renderWarehouse() {
    els.warehouseList.innerHTML = "";
    const count = state.warehouse.length;
    if (els.warehouseCount) {
      els.warehouseCount.textContent = String(count);
    }
    if (els.warehouseEmptyHint) {
      els.warehouseEmptyHint.hidden = count > 0;
    }

    state.warehouse.forEach((item) => {
      const card = document.createElement("div");
      card.className = "warehouse-item";
      if (item.origin === "chat") card.classList.add("is-from-chat");
      if (item.origin === "parked") card.classList.add("is-parked");
      if (state.pendingDelete && state.pendingDelete.source === "warehouse" && state.pendingDelete.id === item.id) {
        card.classList.add("is-pending-delete");
      }

      card.dataset.templateId = item.id;
      card.dataset.phaseType = item.phaseType;
      applyCardAccent(card, getCardAccent(item.colorKey));
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute(
        "aria-label",
        `${item.name}, fase ${item.phaseType}, capacidad ${formatEvs(item.capacity)}. Arrastra libremente al flujo o haz clic para añadir al flujo.`
      );

      let badgeHtml = "";
      if (item.isUncalibrated) {
        badgeHtml = `<span class="origin-badge is-uncalibrated-badge">Sin calibrar</span>`;
      } else if (item.origin === "chat") {
        badgeHtml = `<span class="origin-badge">Chat</span>`;
      } else if (item.origin === "parked") {
        badgeHtml = `<span class="origin-badge is-parked-badge">Guardado</span>`;
      }

      const capLabel = item.isUncalibrated ? `Base: ${formatEvs(item.capacity)}` : formatEvs(item.capacity);

      card.innerHTML = `
        <div class="warehouse-meta">
          <span class="drag-grip" aria-hidden="true">⋮⋮</span>
          <div class="warehouse-text">
            <div class="warehouse-name-row">
              <span class="warehouse-name">${escapeHtml(item.name)}</span>
              ${badgeHtml}
            </div>
            <div class="warehouse-sub-row">
              <span class="warehouse-role">${escapeHtml(item.phaseType)}</span>
              <span class="warehouse-resource">· ${formatResourceCost(item.resourceCost)}</span>
            </div>
          </div>
        </div>
        <span class="warehouse-capacity">${capLabel}</span>
      `;

      card.addEventListener("click", () => {
        const dist = parseFloat(card.dataset.lastDragDist || "0");
        if (dist >= 6) {
          card.dataset.lastDragDist = "0";
          return;
        }
        addWarehouseItemToPipeline(item.id);
      });

      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          addWarehouseItemToPipeline(item.id);
        }
      });

      els.warehouseList.appendChild(card);
    });
  }

  /* ------------------------------------------------------------------------
     Vista Derecha: Alternancia Descubrir / Chat y Renderizado de Descubrir
     ------------------------------------------------------------------------ */

  function updateRightPanelIllumination(activeNode, isChat) {
    if (!els.rightPanel || !els.appShell) return;

    if (!activeNode || isChat) {
      els.rightPanel.classList.remove("is-accent-illuminated");
      els.appShell.style.removeProperty("--panel-accent");
      els.appShell.style.removeProperty("--panel-accent-soft");
      els.appShell.style.removeProperty("--panel-accent-border");
      els.appShell.style.removeProperty("--panel-accent-glow");
      if (els.workspaceAccentDot) {
        els.workspaceAccentDot.hidden = true;
      }
      return;
    }

    const accent = getCardAccent(activeNode.colorKey);
    els.appShell.style.setProperty("--panel-accent", accent.accent);
    els.appShell.style.setProperty("--panel-accent-soft", accent.soft);
    els.appShell.style.setProperty("--panel-accent-border", accent.border);
    els.appShell.style.setProperty("--panel-accent-glow", accent.glow);
    els.rightPanel.classList.add("is-accent-illuminated");
    if (els.workspaceAccentDot) {
      els.workspaceAccentDot.hidden = false;
      els.workspaceAccentDot.style.background = accent.accent;
    }
  }

  function renderRightWorkspace() {
    const isDiscover = state.rightView === "discover";
    const isDecide = state.rightView === "decide";
    const isSpecify = state.rightView === "specify";
    const isChat = state.rightView === "chat";
    const activeNode = getActiveNode();
    const activePhaseType = activeNode ? activeNode.phaseType : null;

    if (!isChat) {
      state.lastNonChatView = state.rightView;
    }

    els.discoverView.hidden = !isDiscover;
    els.decideView.hidden = !isDecide;
    els.specifyView.hidden = !isSpecify;
    els.chatOverlay.hidden = !isChat;

    // Ocultar la barra de vistas de componente (Descubrir / Decidir / Especificar) en modo chat sin dejar huecos
    els.appShell.classList.toggle("is-chat-view", isChat);
    if (els.centerDivider) {
      els.centerDivider.hidden = isChat;
      els.centerDivider.classList.toggle("is-chat-mode", isChat);
    }
    if (els.exitChatBtn) {
      els.exitChatBtn.hidden = !isChat;
    }

    els.navDiscoverBtn.classList.toggle("is-active", isDiscover);
    els.navDiscoverBtn.setAttribute("aria-pressed", String(isDiscover));

    els.navDecisionsBtn.classList.toggle("is-active", isDecide);
    els.navDecisionsBtn.setAttribute("aria-pressed", String(isDecide));

    els.navSpecifyBtn.classList.toggle("is-active", isSpecify);
    els.navSpecifyBtn.setAttribute("aria-pressed", String(isSpecify));

    const chatBtnActive = isChat && !state.chatDraftFocusMode;
    els.toggleChatBtn.classList.toggle("is-active", chatBtnActive);
    els.toggleChatBtn.setAttribute("aria-expanded", String(isChat));
    els.toggleChatBtn.setAttribute("aria-pressed", String(isChat));
    els.toggleChatBtn.title = isChat ? "Volver a la vista anterior" : "Chat general / definición";

    if (els.collapsedChatBtn) {
      els.collapsedChatBtn.classList.toggle("is-active", isChat);
      els.collapsedChatBtn.setAttribute("aria-expanded", String(isChat));
      els.collapsedChatBtn.setAttribute("aria-pressed", String(isChat));
      els.collapsedChatBtn.title = isChat ? "Volver a la vista anterior" : "Chat general / definición";
    }

    const pipelineAddBtn = document.getElementById("pipeline-add-component-btn");
    if (pipelineAddBtn) {
      pipelineAddBtn.classList.toggle("is-active", isChat && state.chatDraftFocusMode);
    }

    updateRightPanelIllumination(activeNode, isChat);

    if (isDiscover) {
      if (activeNode) {
        els.workspaceTitle.textContent = `Descubrir · ${activePhaseType}`;
        els.workspaceSubtitle.textContent = `Etapa seleccionada: ${activeNode.name} (${formatEvs(activeNode.capacity)} · ${formatResourceCost(activeNode.resourceCost)})`;
      } else {
        els.workspaceTitle.textContent = "Descubrir";
        els.workspaceSubtitle.textContent = "Selecciona una etapa de la línea para explorar su contenido";
      }
      renderDiscoverView();
    } else if (isDecide) {
      if (activeNode) {
        els.workspaceTitle.textContent = `Decidir · ${activePhaseType}`;
        els.workspaceSubtitle.textContent = `Ensambla "${activeNode.name}" en el banco de pruebas gráfico`;
      } else {
        els.workspaceTitle.textContent = "Decidir";
        els.workspaceSubtitle.textContent = "Selecciona un componente del flujo izquierdo para configurarlo";
      }
      renderDecideView();
    } else if (isSpecify) {
      if (activeNode) {
        els.workspaceTitle.textContent = `Especificar · ${activePhaseType}`;
        els.workspaceSubtitle.textContent = `Conecta promesas y resuelve tensiones para "${activeNode.name}"`;
      } else {
        els.workspaceTitle.textContent = "Especificar";
        els.workspaceSubtitle.textContent = "Selecciona un componente del flujo izquierdo para construir su tablero";
      }
      renderSpecifyView();
    } else {
      els.workspaceTitle.textContent = "Chat de Definición de Componentes";
      els.workspaceSubtitle.textContent = "Describe qué necesita hacer la etapa y genera su borrador inicial";
    }
  }

  /* ------------------------------------------------------------------------
     Vista Decidir: Mesa Gráfica de 3 Ranuras, Simulación Dinámica y Forzamiento
     ------------------------------------------------------------------------ */

  function getOrCreateDecideDraft(node) {
    const existing = state.decideDraftByNode[node.uid];
    if (existing && existing.phaseType === node.phaseType) {
      return existing;
    }

    const draft = {
      phaseType: node.phaseType,
      slots: [null, null, null],
      selectedDiagnostic: null,
      diagnosticPassed: false
    };
    state.decideDraftByNode[node.uid] = draft;
    return draft;
  }

  function findDecideChip(phaseType, chipId) {
    const wb = DECIDE_WORKBENCH[phaseType];
    if (!wb || !chipId) return null;
    return wb.chips.find((c) => c.id === chipId) || null;
  }

  function evaluateDecideSimulation(phaseType, draft) {
    const wb = DECIDE_WORKBENCH[phaseType];
    if (!wb) return null;

    const placedChips = draft.slots.map((id) => findDecideChip(phaseType, id));
    const filledCount = placedChips.filter(Boolean).length;
    const ready = filledCount === 3;

    if (!ready) {
      return {
        ready: false,
        filledCount,
        placedChips
      };
    }

    const effectiveCapacity = placedChips.reduce((sum, c) => sum + c.capacity, 0);
    const resourceCost = placedChips.reduce((sum, c) => sum + c.resourceCost, 0);
    const targetLoad = state.loadEvs;
    const isBottleneck = effectiveCapacity < targetLoad;
    const isHighCost = !isBottleneck && resourceCost > 55;
    const actualDiagnostic = isBottleneck ? "bottleneck" : isHighCost ? "high-cost" : "stable-low";

    // Identificar la ranura cuello de botella (menor capacidad o con síntoma activo)
    let bottleneckSlotIndex = 0;
    let lowestCap = Infinity;
    placedChips.forEach((chip, idx) => {
      if (chip.capacity < lowestCap) {
        lowestCap = chip.capacity;
        bottleneckSlotIndex = idx;
      }
    });

    // Identificar la ranura de mayor consumo CPU/RAM
    let costliestSlotIndex = 0;
    let highestCost = -1;
    placedChips.forEach((chip, idx) => {
      if (chip.resourceCost > highestCost) {
        highestCost = chip.resourceCost;
        costliestSlotIndex = idx;
      }
    });

    const bottleneckChip = placedChips[bottleneckSlotIndex];
    const costliestChip = placedChips[costliestSlotIndex];

    let symptomTone = "is-ok";
    let symptomText =
      "● Flujo fluido y equilibrado: los paquetes atraviesan las 3 etapas sin colas acumuladas ni sobrecarga.";

    if (isBottleneck) {
      symptomTone = "is-bottleneck";
      const physicalSymptom =
        bottleneckChip.symptom || "Cola creciendo por capacidad insuficiente frente al ritmo de llegada";
      symptomText = `⚠ [${wb.slots[bottleneckSlotIndex]}] ${physicalSymptom}.`;
    } else if (isHighCost) {
      symptomTone = "is-cost";
      symptomText = `▲ Flujo sin colas a ${formatEvs(targetLoad)}, pero se observa uso intensivo de CPU/RAM en [${wb.slots[costliestSlotIndex]}].`;
    }

    const resourceLevel = resourceCost <= 35 ? "Ligero" : resourceCost <= 55 ? "Equilibrado" : "Costoso";

    return {
      ready: true,
      filledCount,
      placedChips,
      effectiveCapacity,
      resourceCost,
      resourceLevel,
      targetLoad,
      isBottleneck,
      isHighCost,
      actualDiagnostic,
      bottleneckSlotIndex,
      costliestSlotIndex,
      bottleneckChip,
      costliestChip,
      symptomTone,
      symptomText
    };
  }

  function renderDecideView() {
    const activeNode = getActiveNode();
    if (!activeNode || !DECIDE_WORKBENCH[activeNode.phaseType]) {
      els.decideEmptyState.hidden = false;
      els.decideWorkspace.hidden = true;
      return;
    }

    els.decideEmptyState.hidden = true;
    els.decideWorkspace.hidden = false;

    const phaseType = activeNode.phaseType;
    const wb = DECIDE_WORKBENCH[phaseType];
    const draft = getOrCreateDecideDraft(activeNode);
    const sim = evaluateDecideSimulation(phaseType, draft);

    // Si cambió el slider ev/s y el diagnóstico previo ya no coincide con el estado real, revalidar
    if (sim.ready && draft.diagnosticPassed && draft.selectedDiagnostic !== sim.actualDiagnostic) {
      draft.selectedDiagnostic = null;
      draft.diagnosticPassed = false;
    }

    // 1. Cabecera contextual
    els.decidePhaseBadge.textContent = phaseType;
    els.decidePhaseBadge.className = `phase-type-badge ${PHASE_CLASS_MAP[phaseType] || ""}`;
    els.decideComponentName.textContent = activeNode.name;
    els.decideCurrentCap.textContent = formatEvs(activeNode.capacity);
    els.decideCurrentRes.textContent = `${activeNode.resourceCost} CPU/RAM`;
    els.decideTargetLoad.textContent = formatEvs(state.loadEvs);
    els.decideSlotsProgress.textContent = `${sim.filledCount} / 3 ranuras`;

    // 2. Diagrama de 3 ranuras conectadas con animación de flujo
    els.decideDiagram.innerHTML = "";
    wb.slots.forEach((slotLabel, idx) => {
      const chip = sim.placedChips[idx];
      const slotEl = document.createElement("div");
      slotEl.className = "workbench-slot";
      slotEl.dataset.slotIndex = String(idx);

      if (chip) {
        slotEl.classList.add("is-filled");
        if (sim.ready) {
          if (sim.isBottleneck && idx === sim.bottleneckSlotIndex) {
            slotEl.classList.add("is-sim-bottleneck");
          } else if (sim.isHighCost && idx === sim.costliestSlotIndex) {
            slotEl.classList.add("is-sim-cost");
          } else if (!sim.isBottleneck) {
            slotEl.classList.add("is-sim-ok");
          }
        }
      }

      const cleanSlotName = slotLabel.replace(/^\d+\.\s*/, "");
      const header = document.createElement("div");
      header.className = "slot-header";
      header.innerHTML = `
        <div class="slot-title-group">
          <span class="col-num-badge">${idx + 1}</span>
          <span class="slot-label">${escapeHtml(cleanSlotName)}</span>
        </div>
      `;

      if (chip) {
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "slot-remove-btn";
        removeBtn.title = "Retirar ficha de esta ranura";
        removeBtn.setAttribute("aria-label", `Retirar ${chip.name}`);
        removeBtn.textContent = "✕";
        removeBtn.addEventListener("click", (event) => {
          event.stopPropagation();
          draft.slots[idx] = null;
          draft.selectedDiagnostic = null;
          draft.diagnosticPassed = false;
          els.decideApplyFeedback.hidden = true;
          renderDecideView();
        });
        header.appendChild(removeBtn);
      }

      slotEl.appendChild(header);

      if (!chip) {
        const placeholder = document.createElement("div");
        placeholder.className = "slot-placeholder";
        placeholder.textContent = "Arrastra una ficha aquí";
        slotEl.appendChild(placeholder);
      } else {
        const body = document.createElement("div");
        body.className = "slot-placed-chip";
        body.innerHTML = `
          <div class="slot-chip-row">
            <span class="chip-icon-wrap">${CHIP_ICON_SVGS[chip.icon] || CHIP_ICON_SVGS.box}</span>
            <span class="slot-chip-name">${escapeHtml(chip.name)}</span>
          </div>
        `;

        if (sim.ready && sim.isBottleneck && idx === sim.bottleneckSlotIndex) {
          body.insertAdjacentHTML("beforeend", buildCongestionBarHtml());
        }

        if (sim.ready) {
          const stateBadge = document.createElement("span");
          if (sim.isBottleneck && idx === sim.bottleneckSlotIndex) {
            stateBadge.className = "slot-state-badge is-fail";
            stateBadge.textContent = "✕ Saturado";
          } else if (sim.isHighCost && idx === sim.costliestSlotIndex) {
            stateBadge.className = "slot-state-badge is-warn";
            stateBadge.textContent = "⚠ Alto CPU/RAM";
          } else {
            stateBadge.className = "slot-state-badge is-pass";
            stateBadge.textContent = "✓ Estable";
          }
          body.appendChild(stateBadge);
        }

        const conceptBtn = document.createElement("button");
        conceptBtn.type = "button";
        conceptBtn.className = "concept-link-btn";
        conceptBtn.dataset.keywordTarget = chip.keywordTarget;
        conceptBtn.textContent = "? Ver concepto";
        conceptBtn.addEventListener("click", (event) => {
          event.stopPropagation();
          jumpFromDecideToDiscover(chip.keywordTarget);
        });
        body.appendChild(conceptBtn);

        slotEl.appendChild(body);
      }

      els.decideDiagram.appendChild(slotEl);

      // Conector animado entre ranura idx y ranura idx+1
      if (idx < wb.slots.length - 1) {
        const connEl = document.createElement("div");
        connEl.className = "workbench-connector";
        connEl.dataset.connectorIndex = String(idx);

        if (sim.ready) {
          if (sim.isBottleneck && (idx === sim.bottleneckSlotIndex - 1 || idx === sim.bottleneckSlotIndex)) {
            connEl.classList.add("is-congested");
          } else if (sim.isHighCost) {
            connEl.classList.add("is-cost-flow");
          } else {
            connEl.classList.add("is-flowing");
          }
        }

        connEl.innerHTML = `
          <div class="wb-conn-track">
            <div class="wb-conn-line"></div>
            ${buildFlowPacketsHtml()}
            <span class="wb-conn-arrow" aria-hidden="true">▸</span>
          </div>
        `;
        els.decideDiagram.appendChild(connEl);
      }
    });

    // Barra de síntoma físico observable
    if (!sim.ready) {
      els.decideSymptomBar.className = "workbench-symptom-bar is-idle";
      els.decideSymptomBar.textContent =
        "Completa las 3 ranuras arrastrando fichas desde la bandeja inferior para iniciar la simulación de flujo.";
    } else {
      els.decideSymptomBar.className = `workbench-symptom-bar ${sim.symptomTone}`;
      els.decideSymptomBar.textContent = sim.symptomText;
    }

    // 3. Medidores gráficos de Trade-off en vivo
    const markerPct = Math.min(100, Math.max(4, Math.round((state.loadEvs / 20000) * 100)));
    els.meterCapMarker.style.left = `${markerPct}%`;
    els.meterTargetCaption.textContent = `Objetivo: ${formatEvs(state.loadEvs)}`;

    if (!sim.ready) {
      els.meterCapValue.textContent = "Pendiente";
      els.meterCapFill.style.width = "0%";
      els.meterCapFill.className = "tradeoff-bar-fill";
      els.meterResValue.textContent = "Pendiente";
      els.meterResFill.style.width = "0%";
      els.meterResFill.className = "tradeoff-bar-fill is-res";
    } else {
      const capPct = Math.min(100, Math.round((sim.effectiveCapacity / 20000) * 100));
      els.meterCapValue.textContent = formatEvs(sim.effectiveCapacity);
      els.meterCapFill.style.width = `${capPct}%`;
      els.meterCapFill.className = `tradeoff-bar-fill ${sim.isBottleneck ? "tone-fail" : "tone-pass"}`;

      const resPct = Math.min(100, Math.round((sim.resourceCost / 80) * 100));
      els.meterResValue.textContent = `${sim.resourceLevel} (${sim.resourceCost} CPU/RAM)`;
      els.meterResFill.style.width = `${resPct}%`;
      els.meterResFill.className = `tradeoff-bar-fill is-res ${
        sim.resourceCost <= 35 ? "tone-pass" : sim.resourceCost <= 55 ? "tone-warn" : "tone-fail"
      }`;
    }

    // 4. Bandeja de 6 fichas técnicas agrupadas en 3 columnas alineadas con las ranuras (1 · 2 · 3)
    els.decideChipsTray.innerHTML = "";
    wb.slots.forEach((slotLabel, colIdx) => {
      const cleanSlotName = slotLabel.replace(/^\d+\.\s*/, "");
      const colEl = document.createElement("div");
      colEl.className = "gestalt-chip-column";
      colEl.dataset.colIndex = String(colIdx);

      const colHead = document.createElement("div");
      colHead.className = "gestalt-col-header";
      colHead.innerHTML = `
        <span class="col-num-badge">${colIdx + 1}</span>
        <span class="gestalt-col-title">${escapeHtml(cleanSlotName)}</span>
      `;
      colEl.appendChild(colHead);

      const colBody = document.createElement("div");
      colBody.className = "gestalt-col-stack";

      const colChips = wb.chips.filter((c) => c.slotIndex === colIdx);
      colChips.forEach((chip) => {
        const isPlaced = draft.slots[chip.slotIndex] === chip.id;
        const chipEl = document.createElement("div");
        chipEl.className = "decide-chip";
        if (isPlaced) chipEl.classList.add("is-placed");
        chipEl.dataset.chipId = chip.id;
        chipEl.dataset.slotIndex = String(chip.slotIndex);
        chipEl.setAttribute("role", "button");
        chipEl.setAttribute("tabindex", "0");
        chipEl.setAttribute(
          "aria-label",
          `${chip.name} para columna ${colIdx + 1} (${cleanSlotName}). Arrastra hacia la ranura ${colIdx + 1}.`
        );

        chipEl.innerHTML = `
          <div class="decide-chip-head">
            <span class="chip-icon-wrap">${CHIP_ICON_SVGS[chip.icon] || CHIP_ICON_SVGS.box}</span>
            <div class="decide-chip-title-wrap">
              <span class="decide-chip-name">${escapeHtml(chip.name)}</span>
            </div>
          </div>
          <div class="decide-chip-footer">
            <span class="drag-grip" aria-hidden="true">⋮⋮ Arrastrar</span>
            <button type="button" class="concept-link-btn" data-keyword-target="${escapeHtml(chip.keywordTarget)}">
              ? Ver concepto
            </button>
          </div>
        `;

        const conceptBtn = chipEl.querySelector(".concept-link-btn");
        conceptBtn.addEventListener("click", (event) => {
          event.stopPropagation();
          jumpFromDecideToDiscover(chip.keywordTarget);
        });

        colBody.appendChild(chipEl);
      });

      colEl.appendChild(colBody);
      els.decideChipsTray.appendChild(colEl);
    });

    // 5. Forzamiento Cognitivo: Diagnóstico obligatorio antes de Aplicar
    els.decideForcingHint.textContent = sim.ready
      ? "Acierta el diagnóstico de tu simulación para desbloquear la aplicación"
      : "Completa las 3 ranuras para habilitar el diagnóstico";

    els.decideDiagnosticList.innerHTML = "";
    DECIDE_DIAGNOSTICS.forEach((diag) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "decide-justification-btn";
      btn.dataset.diagnosticId = diag.id;
      btn.disabled = !sim.ready;
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", String(draft.selectedDiagnostic === diag.id));

      if (sim.ready && draft.selectedDiagnostic === diag.id) {
        btn.classList.add(draft.diagnosticPassed ? "is-correct" : "is-wrong");
        btn.textContent = `${draft.diagnosticPassed ? "✓ " : "✕ "}${diag.label}`;
      } else {
        btn.textContent = diag.label;
      }

      btn.addEventListener("click", () => {
        if (!sim.ready) return;
        draft.selectedDiagnostic = diag.id;
        draft.diagnosticPassed = diag.id === sim.actualDiagnostic;
        els.decideApplyFeedback.hidden = true;
        renderDecideView();
      });

      els.decideDiagnosticList.appendChild(btn);
    });

    // Validación pedagógica / Guía socrática
    if (sim.ready && draft.selectedDiagnostic) {
      els.decideSocraticBox.hidden = false;
      if (draft.diagnosticPassed) {
        els.decideSocraticBox.className = "decide-socratic-box is-success";
        els.decideSocraticText.textContent =
          "✓ Diagnóstico correcto. Ya puedes aplicar esta arquitectura al componente del panel izquierdo.";
        els.decideConsultAnalogyBtn.hidden = true;
        state.decideConsultTargetCardId = null;
      } else {
        els.decideSocraticBox.className = "decide-socratic-box";
        if (sim.actualDiagnostic === "bottleneck") {
          els.decideSocraticText.textContent = `Revisa la animación en [${wb.slots[sim.bottleneckSlotIndex]}]: los paquetes se están acumulando porque la capacidad no alcanza los ${formatEvs(sim.targetLoad)}. ¿Qué ocurre realmente con el flujo?`;
          state.decideConsultTargetCardId = sim.bottleneckChip.keywordTarget;
        } else if (sim.actualDiagnostic === "high-cost") {
          els.decideSocraticText.textContent = `El flujo no muestra colas a ${formatEvs(sim.targetLoad)}, pero observa la barra de consumo CPU/RAM en [${wb.slots[sim.costliestSlotIndex]}]. ¿Qué trade-off refleja esta combinación?`;
          state.decideConsultTargetCardId = sim.costliestChip.keywordTarget;
        } else {
          els.decideSocraticText.textContent = `Observa ambos medidores: no hay congestión frente a ${formatEvs(sim.targetLoad)} y el consumo CPU/RAM se mantiene contenido. Reevalúa tu diagnóstico.`;
          state.decideConsultTargetCardId = sim.placedChips[0].keywordTarget;
        }
        els.decideConsultAnalogyBtn.hidden = false;
      }
    } else {
      els.decideSocraticBox.hidden = true;
      els.decideConsultAnalogyBtn.hidden = true;
      state.decideConsultTargetCardId = null;
    }

    els.applyDecisionBtn.disabled = !(sim.ready && draft.diagnosticPassed);
  }

  function setupDecideWorkbenchInteractions() {
    if (typeof window.interact !== "function") return;

    window.interact(".decide-chip").draggable({
      ignoreFrom: ".concept-link-btn, button",
      inertia: false,
      listeners: {
        start(event) {
          const originEl = event.target;
          const chipId = originEl.dataset.chipId;
          const slotIndex = parseInt(originEl.dataset.slotIndex, 10);
          const rect = originEl.getBoundingClientRect();

          const proxyEl = originEl.cloneNode(true);
          proxyEl.removeAttribute("id");
          proxyEl.classList.remove("is-dragging");
          proxyEl.classList.add("decide-drag-proxy");
          proxyEl.style.width = `${rect.width}px`;
          proxyEl.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
          document.body.appendChild(proxyEl);

          originEl.classList.add("is-dragging");

          const targetSlot = els.decideDiagram.querySelector(`.workbench-slot[data-slot-index="${slotIndex}"]`);
          if (targetSlot) {
            targetSlot.classList.add("is-compatible-hint");
          }
          const sourceCol = els.decideChipsTray.querySelector(`.gestalt-chip-column[data-col-index="${slotIndex}"]`);
          if (sourceCol) sourceCol.classList.add("is-column-active");
          const colGuide = document.querySelector(`#decide-col-guides .gestalt-col-guide[data-col-index="${slotIndex}"]`);
          if (colGuide) colGuide.classList.add("is-guide-active");

          state.decideDragSession = {
            chipId,
            slotIndex,
            originEl,
            proxyEl,
            baseX: rect.left,
            baseY: rect.top,
            dx: 0,
            dy: 0
          };
        },

        move(event) {
          const session = state.decideDragSession;
          if (!session) return;

          session.dx += event.dx;
          session.dy += event.dy;
          session.proxyEl.style.transform = `translate(${session.baseX + session.dx}px, ${session.baseY + session.dy}px)`;

          const targetSlot = els.decideDiagram.querySelector(`.workbench-slot[data-slot-index="${session.slotIndex}"]`);
          if (targetSlot) {
            const proxyRect = session.proxyEl.getBoundingClientRect();
            const overSlot = isPointerOrRectInZone(targetSlot, event.clientX, event.clientY, proxyRect, 14);
            targetSlot.classList.toggle("is-drop-hover", overSlot);
          }
        },

        end(event) {
          const session = state.decideDragSession;
          if (!session) return;

          const targetSlot = els.decideDiagram.querySelector(`.workbench-slot[data-slot-index="${session.slotIndex}"]`);
          const proxyRect = session.proxyEl.getBoundingClientRect();
          const droppedOnSlot =
            targetSlot && isPointerOrRectInZone(targetSlot, event.clientX, event.clientY, proxyRect, 14);

          if (session.proxyEl && session.proxyEl.parentNode) {
            session.proxyEl.parentNode.removeChild(session.proxyEl);
          }
          session.originEl.classList.remove("is-dragging");
          if (targetSlot) {
            targetSlot.classList.remove("is-compatible-hint", "is-drop-hover");
          }
          const sourceCol = els.decideChipsTray.querySelector(`.gestalt-chip-column[data-col-index="${session.slotIndex}"]`);
          if (sourceCol) sourceCol.classList.remove("is-column-active");
          const colGuide = document.querySelector(`#decide-col-guides .gestalt-col-guide[data-col-index="${session.slotIndex}"]`);
          if (colGuide) colGuide.classList.remove("is-guide-active");

          const { chipId, slotIndex } = session;
          state.decideDragSession = null;

          if (droppedOnSlot) {
            const activeNode = getActiveNode();
            if (!activeNode) return;
            const draft = getOrCreateDecideDraft(activeNode);
            draft.slots[slotIndex] = chipId;
            draft.selectedDiagnostic = null;
            draft.diagnosticPassed = false;
            els.decideApplyFeedback.hidden = true;
            renderDecideView();
          }
        }
      }
    });
  }

  function applyDecisionToActiveNode() {
    const activeNode = getActiveNode();
    if (!activeNode) return;

    const draft = getOrCreateDecideDraft(activeNode);
    const sim = evaluateDecideSimulation(activeNode.phaseType, draft);
    if (!sim || !sim.ready || !draft.diagnosticPassed) return;

    const prevApplied = state.appliedDecideByNode[activeNode.uid];
    const nextChipIds = [...draft.slots];
    const archChanged =
      !prevApplied ||
      prevApplied.phaseType !== activeNode.phaseType ||
      prevApplied.chipIds.join("|") !== nextChipIds.join("|");

    activeNode.capacity = sim.effectiveCapacity;
    activeNode.resourceCost = sim.resourceCost;
    activeNode.isUncalibrated = false;
    state.appliedDecideByNode[activeNode.uid] = {
      phaseType: activeNode.phaseType,
      chipIds: nextChipIds,
      capacity: sim.effectiveCapacity,
      resourceCost: sim.resourceCost
    };

    // Re-evaluar automáticamente las promesas ya colocadas en Especificar (y retirar sello si surge tensión)
    if (state.specDraftByNode[activeNode.uid]) {
      evaluateSpecifyBoard(activeNode);
    }

    resetStressResults();
    renderPipeline();
    renderRightWorkspace();

    els.decideApplyFeedback.textContent = `✓ Aplicado: ${formatEvs(sim.effectiveCapacity)} · ${sim.resourceCost} CPU/RAM`;
    els.decideApplyFeedback.hidden = false;

    if (state.decideApplyFeedbackTimer) {
      clearTimeout(state.decideApplyFeedbackTimer);
    }
    state.decideApplyFeedbackTimer = setTimeout(() => {
      els.decideApplyFeedback.hidden = true;
      state.decideApplyFeedbackTimer = null;
    }, 3200);
  }

  function jumpFromDecideToDiscover(targetCardId) {
    const activeNode = getActiveNode();
    if (!activeNode || !targetCardId) return;

    state.returnToSpecify = null;
    state.returnToDecide = {
      nodeUid: activeNode.uid,
      phaseType: activeNode.phaseType
    };
    state.rightView = "discover";
    renderRightWorkspace();
    openKeywordConceptCard(targetCardId, null, { jumpHighlight: true });
  }

  /* ------------------------------------------------------------------------
     Vista Especificar: Tablero de Promesas y Tensiones (interact.js + SVG)
     ------------------------------------------------------------------------ */

  function getOrCreateSpecDraft(node) {
    const existing = state.specDraftByNode[node.uid];
    if (existing && existing.phaseType === node.phaseType) {
      return existing;
    }

    const draft = {
      phaseType: node.phaseType,
      notches: {
        ritmo: null,
        integridad: null,
        resiliencia: null
      },
      flipped: false,
      isBalanced: false,
      hasTensions: false
    };
    state.specDraftByNode[node.uid] = draft;
    return draft;
  }

  function findPromiseDef(promiseId) {
    if (!promiseId) return null;
    return PROMISE_CATALOG.find((p) => p.id === promiseId) || null;
  }

  function jumpFromSpecifyToDiscover(targetCardId) {
    const activeNode = getActiveNode();
    if (!activeNode || !targetCardId) return;

    state.returnToDecide = null;
    state.returnToSpecify = {
      nodeUid: activeNode.uid,
      phaseType: activeNode.phaseType
    };
    state.rightView = "discover";
    renderRightWorkspace();
    openKeywordConceptCard(targetCardId, null, { jumpHighlight: true });
  }

  function evaluateSinglePromise(notchId, promise, phaseType, applied) {
    const chips = applied.chipIds.map((id) => findDecideChip(phaseType, id)).filter(Boolean);
    const chipSet = new Set(applied.chipIds);
    const weakest = [...chips].sort((a, b) => a.capacity - b.capacity)[0] || chips[0];
    const costliest = [...chips].sort((a, b) => b.resourceCost - a.resourceCost)[0] || chips[0];
    const lightest = [...chips].sort((a, b) => a.resourceCost - b.resourceCost)[0] || chips[0];

    // 1. Muesca RITMO
    if (notchId === "ritmo") {
      if (promise.id === "p-ultra-low") {
        if (chipSet.has("ing-batch")) {
          return {
            notchId,
            promise,
            ok: false,
            anchorType: "chip",
            anchorId: "ing-batch",
            clashText: "Choque: «Micro-lotes + Compresión» agrupa antes de enviar y añade latencia.",
            conceptTarget: "ing-lotes"
          };
        }
        if (chipSet.has("alm-micro")) {
          return {
            notchId,
            promise,
            ok: false,
            anchorType: "chip",
            anchorId: "alm-micro",
            clashText: "Choque: «Micro-lotes replicados» espera a agrupar antes de escribir en disco.",
            conceptTarget: "alm-microlotes"
          };
        }
        if (chipSet.has("prc-rigid")) {
          return {
            notchId,
            promise,
            ok: false,
            anchorType: "chip",
            anchorId: "prc-rigid",
            clashText: "Choque: «Ventana rígida simple» retiene eventos hasta cerrar el intervalo.",
            conceptTarget: "prc-ventanas"
          };
        }
        return { notchId, promise, ok: true, anchorType: "chip", anchorId: applied.chipIds[1] || applied.chipIds[0] };
      }

      if (promise.id === "p-batch-high") {
        if (applied.capacity < state.loadEvs) {
          return {
            notchId,
            promise,
            ok: false,
            anchorType: "load",
            anchorId: "load",
            clashText: `Choque ev/s: capacidad (${formatEvs(applied.capacity)}) menor al slider (${formatEvs(state.loadEvs)}).`,
            conceptTarget: weakest ? weakest.keywordTarget : null
          };
        }
        if (chipSet.has("ing-single")) {
          return {
            notchId,
            promise,
            ok: false,
            anchorType: "chip",
            anchorId: "ing-single",
            clashText: "Choque: «Envío individual» despacha evento a evento sin agrupar lotes.",
            conceptTarget: "ing-buffer"
          };
        }
        if (chipSet.has("alm-single")) {
          return {
            notchId,
            promise,
            ok: false,
            anchorType: "chip",
            anchorId: "alm-single",
            clashText: "Choque: «Escritura 1 a 1» no agrupa por lotes de alto rendimiento.",
            conceptTarget: "alm-escritura"
          };
        }
        return { notchId, promise, ok: true, anchorType: "chip", anchorId: applied.chipIds[1] || applied.chipIds[0] };
      }

      // p-balanced-pace
      if (applied.capacity < state.loadEvs) {
        return {
          notchId,
          promise,
          ok: false,
          anchorType: "load",
          anchorId: "load",
          clashText: `Choque ev/s: cuello de botella activo (${formatEvs(applied.capacity)} < ${formatEvs(state.loadEvs)}).`,
          conceptTarget: weakest ? weakest.keywordTarget : null
        };
      }
      return { notchId, promise, ok: true, anchorType: "chip", anchorId: applied.chipIds[0] };
    }

    // 2. Muesca INTEGRIDAD
    if (notchId === "integridad") {
      if (promise.id === "p-strict-order") {
        if (phaseType === "Ingesta" && !chipSet.has("ing-keypart")) {
          return {
            notchId,
            promise,
            ok: false,
            anchorType: "chip",
            anchorId: applied.chipIds[2],
            clashText: "Choque: «1 Partición fija» no ofrece reparto ordenado por clave.",
            conceptTarget: "ing-conectores"
          };
        }
        if (phaseType === "Streaming" && chipSet.has("str-raw-read")) {
          return {
            notchId,
            promise,
            ok: false,
            anchorType: "chip",
            anchorId: "str-raw-read",
            clashText: "Choque: «Lectura sin control» no garantiza el orden secuencial de offsets.",
            conceptTarget: "str-offsets"
          };
        }
        if (phaseType === "Procesamiento" && chipSet.has("prc-rigid")) {
          return {
            notchId,
            promise,
            ok: false,
            anchorType: "chip",
            anchorId: "prc-rigid",
            clashText: "Choque: «Ventana rígida simple» no controla el orden de eventos tardíos.",
            conceptTarget: "prc-watermarks"
          };
        }
        if (phaseType === "Almacenamiento" && chipSet.has("alm-flat")) {
          return {
            notchId,
            promise,
            ok: false,
            anchorType: "chip",
            anchorId: "alm-flat",
            clashText: "Choque: «Directorio único plano» no particiona ni ordena por clave.",
            conceptTarget: "alm-particionado"
          };
        }
        return { notchId, promise, ok: true, anchorType: "chip", anchorId: applied.chipIds[2] || applied.chipIds[0] };
      }

      if (promise.id === "p-compact-schema") {
        if (phaseType === "Ingesta" && chipSet.has("ing-json")) {
          return {
            notchId,
            promise,
            ok: false,
            anchorType: "chip",
            anchorId: "ing-json",
            clashText: "Choque: «JSON Plano» envía texto extenso sin esquema binario compacto.",
            conceptTarget: "ing-serializacion"
          };
        }
        if (phaseType === "Almacenamiento" && chipSet.has("alm-rows")) {
          return {
            notchId,
            promise,
            ok: false,
            anchorType: "chip",
            anchorId: "alm-rows",
            clashText: "Choque: «Filas sin compactar» carece de almacenamiento columnar eficiente.",
            conceptTarget: "alm-formatos"
          };
        }
        return { notchId, promise, ok: true, anchorType: "chip", anchorId: applied.chipIds[0] };
      }

      // p-flex-order
      return { notchId, promise, ok: true, anchorType: "chip", anchorId: applied.chipIds[2] || applied.chipIds[0] };
    }

    // 3. Muesca RESILIENCIA
    if (promise.id === "p-zero-loss") {
      if (phaseType === "Streaming" && chipSet.has("str-rf1")) {
        return {
          notchId,
          promise,
          ok: false,
          anchorType: "chip",
          anchorId: "str-rf1",
          clashText: "Choque: «Réplica única (RF=1)» pierde datos si falla el broker.",
          conceptTarget: "str-replicacion"
        };
      }
      if (phaseType === "Procesamiento" && chipSet.has("prc-stateless") && chipSet.has("prc-seq")) {
        return {
          notchId,
          promise,
          ok: false,
          anchorType: "chip",
          anchorId: "prc-seq",
          clashText: "Choque: sin estado incremental ni checkpoints no hay recuperación ante caídas.",
          conceptTarget: "prc-checkpoints"
        };
      }
      if (phaseType === "Almacenamiento" && chipSet.has("alm-single")) {
        return {
          notchId,
          promise,
          ok: false,
          anchorType: "chip",
          anchorId: "alm-single",
          clashText: "Choque: «Escritura 1 a 1» no incluye micro-lotes replicados ante fallos.",
          conceptTarget: "alm-microlotes"
        };
      }
      if (phaseType === "Ingesta" && chipSet.has("ing-single") && chipSet.has("ing-json")) {
        return {
          notchId,
          promise,
          ok: false,
          anchorType: "chip",
          anchorId: "ing-single",
          clashText: "Choque: «Envío individual» sin agrupación ni respaldo satura ante picos.",
          conceptTarget: "ing-buffer"
        };
      }
      return { notchId, promise, ok: true, anchorType: "chip", anchorId: applied.chipIds[1] || applied.chipIds[0] };
    }

    if (promise.id === "p-low-cost") {
      if (applied.resourceCost > 50) {
        return {
          notchId,
          promise,
          ok: false,
          anchorType: "chip",
          anchorId: costliest ? costliest.id : applied.chipIds[2],
          clashText: `Choque de consumo: tu combinación actual usa ${applied.resourceCost} CPU/RAM.`,
          conceptTarget: costliest ? costliest.keywordTarget : null
        };
      }
      return { notchId, promise, ok: true, anchorType: "chip", anchorId: lightest ? lightest.id : applied.chipIds[0] };
    }

    // p-load-ready
    if (applied.capacity < state.loadEvs) {
      return {
        notchId,
        promise,
        ok: false,
        anchorType: "load",
        anchorId: "load",
        clashText: `Choque ev/s: capacidad (${formatEvs(applied.capacity)}) menor al objetivo (${formatEvs(state.loadEvs)}).`,
        conceptTarget: weakest ? weakest.keywordTarget : null
      };
    }
    return { notchId, promise, ok: true, anchorType: "load", anchorId: "load" };
  }

  function evaluateSpecifyBoard(node) {
    if (!node) return null;
    const applied = state.appliedDecideByNode[node.uid];
    if (!applied || applied.phaseType !== node.phaseType) return null;

    const spec = getOrCreateSpecDraft(node);
    const links = [];

    PROMISE_NOTCHES.forEach((notch) => {
      const promiseId = spec.notches[notch.id];
      const promise = findPromiseDef(promiseId);
      if (!promise) return;
      links.push(evaluateSinglePromise(notch.id, promise, node.phaseType, applied));
    });

    const filledCount = links.length;
    const tensionLinks = links.filter((l) => !l.ok);
    const tensionCount = tensionLinks.length;
    const isBalanced = filledCount === 3 && tensionCount === 0;

    spec.isBalanced = isBalanced;
    spec.hasTensions = tensionCount > 0;
    if (!isBalanced && spec.flipped) {
      spec.flipped = false;
    }

    return {
      applied,
      spec,
      links,
      tensionLinks,
      filledCount,
      tensionCount,
      isBalanced
    };
  }

  function drawSpecifyCables(evalResult) {
    if (!els.specCablesSvg || !els.specNucleus || !evalResult) return;

    const svg = els.specCablesSvg;
    svg.innerHTML = "";

    const nucleusRect = els.specNucleus.getBoundingClientRect();
    if (nucleusRect.width === 0 || nucleusRect.height === 0) return;

    svg.setAttribute("viewBox", `0 0 ${nucleusRect.width} ${nucleusRect.height}`);

    const svgNS = "http://www.w3.org/2000/svg";

    evalResult.links.forEach((link) => {
      const sourceEl =
        link.anchorType === "load"
          ? els.specLoadAnchor
          : els.specArchChips.querySelector(`.spec-arch-chip[data-chip-id="${link.anchorId}"]`) ||
            els.specArchChips.querySelector(".spec-arch-chip");
      const targetEl = els.specNotchesRow.querySelector(`.promise-notch[data-notch="${link.notchId}"]`);
      if (!sourceEl || !targetEl) return;

      const sRect = sourceEl.getBoundingClientRect();
      const tRect = targetEl.getBoundingClientRect();

      const x1 = sRect.left + sRect.width / 2 - nucleusRect.left;
      const y1 = sRect.bottom - nucleusRect.top;
      const x2 = tRect.left + tRect.width / 2 - nucleusRect.left;
      const y2 = tRect.top - nucleusRect.top;
      const midY = (y1 + y2) / 2;

      const pathEl = document.createElementNS(svgNS, "path");
      pathEl.setAttribute("d", `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`);
      pathEl.setAttribute("class", `spec-cable-path ${link.ok ? "cable-ok" : "cable-tension"}`);
      pathEl.dataset.notch = link.notchId;
      pathEl.dataset.state = link.ok ? "ok" : "tension";
      svg.appendChild(pathEl);

      const dotStart = document.createElementNS(svgNS, "circle");
      dotStart.setAttribute("cx", String(x1));
      dotStart.setAttribute("cy", String(y1));
      dotStart.setAttribute("r", "4");
      dotStart.setAttribute("class", `spec-cable-dot ${link.ok ? "dot-ok" : "dot-tension"}`);
      svg.appendChild(dotStart);

      const dotEnd = document.createElementNS(svgNS, "circle");
      dotEnd.setAttribute("cx", String(x2));
      dotEnd.setAttribute("cy", String(y2));
      dotEnd.setAttribute("r", "4");
      dotEnd.setAttribute("class", `spec-cable-dot ${link.ok ? "dot-ok" : "dot-tension"}`);
      svg.appendChild(dotEnd);

      // Símbolo redundante sobre el cable (en t=0.76, despejado del callout central — Johnson Cap. 3)
      const t = 0.76;
      const mt = 1 - t;
      const bx = mt * mt * mt * x1 + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x2;
      const by = mt * mt * mt * y1 + 3 * mt * mt * t * midY + 3 * mt * t * t * midY + t * t * t * y2;
      const badgeCircle = document.createElementNS(svgNS, "circle");
      badgeCircle.setAttribute("cx", String(bx));
      badgeCircle.setAttribute("cy", String(by));
      badgeCircle.setAttribute("r", "9.5");
      badgeCircle.setAttribute("class", `spec-cable-badge-bg ${link.ok ? "badge-ok" : "badge-tension"}`);
      svg.appendChild(badgeCircle);

      const badgeText = document.createElementNS(svgNS, "text");
      badgeText.setAttribute("x", String(bx));
      badgeText.setAttribute("y", String(by + 4));
      badgeText.setAttribute("text-anchor", "middle");
      badgeText.setAttribute("class", "spec-cable-badge-text");
      badgeText.textContent = link.ok ? "✓" : "✕";
      svg.appendChild(badgeText);
    });
  }

  function buildFinalSpecPrompt(activeNode, applied, spec) {
    const wb = DECIDE_WORKBENCH[activeNode.phaseType];
    const archLines = applied.chipIds.map((chipId, idx) => {
      const chip = findDecideChip(activeNode.phaseType, chipId);
      const slotName = wb && wb.slots[idx] ? wb.slots[idx] : `Ranura ${idx + 1}`;
      return `- **${slotName}:** ${chip ? chip.name : chipId}`;
    });

    const promiseLines = PROMISE_NOTCHES.map((notch) => {
      const p = findPromiseDef(spec.notches[notch.id]);
      return `- **${notch.label}:** ${p ? p.label : "Sin definir"}`;
    });

    return [
      `# Contrato Técnico / Prompt Maestro — ${activeNode.name}`,
      ``,
      `## Contexto y Capacidad Validada`,
      `- **Componente:** ${activeNode.name}`,
      `- **Fase del pipeline:** ${activeNode.phaseType}`,
      `- **Capacidad efectiva validada:** ${formatEvs(applied.capacity)} (carga objetivo del flujo: ${formatEvs(state.loadEvs)})`,
      `- **Presupuesto de recursos:** ${applied.resourceCost} CPU/RAM`,
      ``,
      `## Arquitectura Interna Validada (Decidir)`,
      ...archLines,
      ``,
      `## Promesas Validadas sin Tensiones (Especificar)`,
      ...promiseLines,
      `- **Restricción de carga operativa:** Garantizar estabilidad frente al flujo objetivo de ${formatEvs(state.loadEvs)} sin degradar el presupuesto de ${applied.resourceCost} CPU/RAM.`
    ].join("\n");
  }

  function renderSpecifyView() {
    const activeNode = getActiveNode();
    if (!activeNode) {
      state.lastSpecEval = null;
      els.specEmptyState.hidden = false;
      els.specNeedsDecideState.hidden = true;
      els.specWorkspace.hidden = true;
      return;
    }

    const evalResult = evaluateSpecifyBoard(activeNode);
    if (!evalResult) {
      state.lastSpecEval = null;
      els.specEmptyState.hidden = true;
      els.specNeedsDecideState.hidden = false;
      els.specWorkspace.hidden = true;
      els.specGateCopy.innerHTML = `El componente <strong>${escapeHtml(activeNode.name)}</strong> (${escapeHtml(activeNode.phaseType)}) aún no tiene una configuración aplicada desde <strong>Decidir</strong>. Ensambla sus 3 ranuras internas y valida su diagnóstico antes de conectar promesas.`;
      return;
    }

    state.lastSpecEval = evalResult;
    const { applied, spec, links, tensionLinks, filledCount, tensionCount, isBalanced } = evalResult;
    const phaseType = activeNode.phaseType;
    const wb = DECIDE_WORKBENCH[phaseType];

    els.specEmptyState.hidden = true;
    els.specNeedsDecideState.hidden = true;
    els.specWorkspace.hidden = false;

    // 1. Barra compacta superior + contador minimalista
    els.specPhaseBadge.textContent = phaseType;
    els.specPhaseBadge.className = `phase-type-badge ${PHASE_CLASS_MAP[phaseType] || ""}`;
    els.specComponentName.textContent = activeNode.name;
    els.specCurrentCap.textContent = formatEvs(applied.capacity);
    els.specCurrentRes.textContent = `${applied.resourceCost} CPU/RAM`;
    els.specLoadAnchorText.textContent = `Objetivo: ${formatEvs(state.loadEvs)}`;

    if (isBalanced) {
      els.specBoardCounter.textContent = "✓ Contrato en equilibrio (3/3)";
      els.specBoardCounter.className = "board-status-pill is-balanced";
    } else if (tensionCount > 0) {
      els.specBoardCounter.textContent = `${filledCount}/3 promesas · ${tensionCount} ${tensionCount === 1 ? "tensión activa" : "tensiones activas"}`;
      els.specBoardCounter.className = "board-status-pill is-tense";
    } else {
      els.specBoardCounter.textContent = `${filledCount}/3 promesas`;
      els.specBoardCounter.className = "board-status-pill";
    }

    els.specFlipBtn.disabled = !isBalanced;
    els.specFlipBtn.textContent = spec.flipped ? "← Volver al tablero" : "Ver contrato / Prompt";
    els.specFlipCard.classList.toggle("is-flipped", Boolean(spec.flipped && isBalanced));

    els.specNucleus.classList.toggle("is-balanced", isBalanced);
    els.specNucleus.classList.toggle("is-tense", tensionCount > 0);

    // 2. Anclas superiores: 3 fichas de Decidir clicables hacia Descubrir + ancla de carga ev/s
    const culpritChipIds = new Set(links.filter((l) => !l.ok && l.anchorType === "chip").map((l) => l.anchorId));
    const supportingChipIds = new Set(links.filter((l) => l.ok && l.anchorType === "chip").map((l) => l.anchorId));
    const loadIsCulprit = links.some((l) => !l.ok && l.anchorType === "load");
    const loadIsSupporting = links.some((l) => l.ok && l.anchorType === "load");

    els.specLoadAnchor.classList.toggle("is-culprit", loadIsCulprit);
    els.specLoadAnchor.classList.toggle("is-supporting", !loadIsCulprit && loadIsSupporting);

    els.specArchChips.innerHTML = "";
    applied.chipIds.forEach((chipId, idx) => {
      const chip = findDecideChip(phaseType, chipId);
      if (!chip) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "spec-arch-chip";
      if (culpritChipIds.has(chipId)) btn.classList.add("is-culprit");
      else if (supportingChipIds.has(chipId)) btn.classList.add("is-supporting");
      btn.dataset.chipId = chipId;
      btn.dataset.keywordTarget = chip.keywordTarget;
      btn.title = `Ver concepto de "${chip.name}" en Descubrir`;
      btn.innerHTML = `
        <span class="spec-arch-chip-slot">${escapeHtml(wb.slots[idx])}</span>
        <span>${escapeHtml(chip.name)}</span>
      `;
      btn.addEventListener("click", () => {
        jumpFromSpecifyToDiscover(chip.keywordTarget);
      });
      els.specArchChips.appendChild(btn);
    });

    // 3. Etiquetas compactas de tensión en la zona intermedia de cables
    els.specTensionCallouts.innerHTML = "";
    tensionLinks.forEach((tLink) => {
      const callout = document.createElement("div");
      callout.className = "tension-callout";
      callout.dataset.notch = tLink.notchId;

      const textSpan = document.createElement("span");
      textSpan.className = "tension-callout-text";
      textSpan.textContent = tLink.clashText;
      callout.appendChild(textSpan);

      const linksWrap = document.createElement("div");
      linksWrap.className = "tension-callout-links";

      const decideBtn = document.createElement("button");
      decideBtn.type = "button";
      decideBtn.className = "tension-mini-link";
      decideBtn.textContent = "Ajustar en Decidir";
      decideBtn.addEventListener("click", () => {
        state.rightView = "decide";
        renderRightWorkspace();
      });
      linksWrap.appendChild(decideBtn);

      if (tLink.conceptTarget) {
        const discoverBtn = document.createElement("button");
        discoverBtn.type = "button";
        discoverBtn.className = "tension-mini-link is-discover";
        discoverBtn.textContent = "Ver en Descubrir";
        discoverBtn.addEventListener("click", () => {
          jumpFromSpecifyToDiscover(tLink.conceptTarget);
        });
        linksWrap.appendChild(discoverBtn);
      }

      callout.appendChild(linksWrap);
      els.specTensionCallouts.appendChild(callout);
    });

    // 4. 3 muescas magnéticas inferiores (Ritmo, Integridad, Resiliencia)
    els.specNotchesRow.innerHTML = "";
    PROMISE_NOTCHES.forEach((notch) => {
      const placedId = spec.notches[notch.id];
      const promise = findPromiseDef(placedId);
      const link = links.find((l) => l.notchId === notch.id);

      const notchEl = document.createElement("div");
      notchEl.className = "promise-notch";
      notchEl.dataset.notch = notch.id;
      if (link) {
        notchEl.classList.add(link.ok ? "is-coherent" : "is-tense");
      }

      const head = document.createElement("div");
      head.className = "notch-head";
      const notchStateHtml = link
        ? `<span class="notch-state-chip ${link.ok ? "is-ok" : "is-tension"}">${link.ok ? "✓ Coherente" : "✕ Tensión"}</span>`
        : "";
      head.innerHTML = `
        <div class="notch-title-wrap">
          <span class="col-num-badge">${notch.num}</span>
          <span class="notch-cat-icon" aria-hidden="true">${CHIP_ICON_SVGS[notch.icon] || CHIP_ICON_SVGS.box}</span>
          <span class="notch-title">${escapeHtml(notch.label)}</span>
          ${notchStateHtml}
        </div>
      `;

      if (promise) {
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "slot-remove-btn";
        removeBtn.title = `Retirar promesa de ${notch.label}`;
        removeBtn.setAttribute("aria-label", `Retirar ${promise.label}`);
        removeBtn.textContent = "✕";
        removeBtn.addEventListener("click", (event) => {
          event.stopPropagation();
          spec.notches[notch.id] = null;
          evaluateSpecifyBoard(activeNode);
          renderPipeline();
          renderSpecifyView();
        });
        head.appendChild(removeBtn);
      }
      notchEl.appendChild(head);

      if (!promise) {
        const empty = document.createElement("div");
        empty.className = "notch-empty";
        empty.textContent = `Arrastra una promesa de ${notch.label}`;
        notchEl.appendChild(empty);
      } else {
        const placed = document.createElement("div");
        placed.className = "notch-placed-chip";
        placed.dataset.notch = notch.id;
        placed.dataset.promiseId = promise.id;
        placed.innerHTML = `
          <div class="notch-placed-identity">
            <span class="chip-icon-wrap">${CHIP_ICON_SVGS[promise.icon] || CHIP_ICON_SVGS.box}</span>
            <span class="notch-placed-name">${escapeHtml(promise.label)}</span>
          </div>
          <span class="drag-grip" aria-hidden="true">⋮⋮</span>
        `;
        notchEl.appendChild(placed);
      }

      els.specNotchesRow.appendChild(notchEl);
    });

    // 5. Bandeja de fichas magnéticas agrupadas en 3 columnas alineadas con las muescas (1 · Ritmo, 2 · Integridad, 3 · Resiliencia)
    els.specPromiseTray.innerHTML = "";
    PROMISE_NOTCHES.forEach((notch) => {
      const colEl = document.createElement("div");
      colEl.className = "gestalt-chip-column";
      colEl.dataset.notch = notch.id;

      const colHead = document.createElement("div");
      colHead.className = "gestalt-col-header";
      colHead.innerHTML = `
        <span class="col-num-badge">${notch.num}</span>
        <span class="notch-cat-icon" aria-hidden="true">${CHIP_ICON_SVGS[notch.icon] || CHIP_ICON_SVGS.box}</span>
        <span class="gestalt-col-title">${escapeHtml(notch.label)}</span>
      `;
      colEl.appendChild(colHead);

      const colBody = document.createElement("div");
      colBody.className = "gestalt-col-stack";

      const colPromises = PROMISE_CATALOG.filter((p) => p.notch === notch.id);
      colPromises.forEach((promise) => {
        const isPlaced = spec.notches[promise.notch] === promise.id;

        const chipEl = document.createElement("div");
        chipEl.className = "promise-chip";
        if (isPlaced) chipEl.classList.add("is-placed");
        chipEl.dataset.promiseId = promise.id;
        chipEl.dataset.notch = promise.notch;
        chipEl.setAttribute("role", "button");
        chipEl.setAttribute("tabindex", "0");
        chipEl.setAttribute(
          "aria-label",
          `${promise.label} para muesca ${notch.num} (${notch.label}). Arrastra hacia la muesca superior.`
        );

        chipEl.innerHTML = `
          <span class="chip-icon-wrap">${CHIP_ICON_SVGS[promise.icon] || CHIP_ICON_SVGS.box}</span>
          <div class="promise-chip-copy">
            <span class="promise-chip-label">${escapeHtml(promise.label)}</span>
          </div>
          <span class="drag-grip" aria-hidden="true">⋮⋮</span>
        `;

        colBody.appendChild(chipEl);
      });

      colEl.appendChild(colBody);
      els.specPromiseTray.appendChild(colEl);
    });

    // 6. Reverso del tablero (Prompt Maestro / Contrato Técnico)
    els.copySpecBtn.disabled = !isBalanced;
    els.downloadSpecBtn.disabled = !isBalanced;
    if (isBalanced) {
      els.specPromptPreview.textContent = buildFinalSpecPrompt(activeNode, applied, spec);
    } else {
      els.specPromptPreview.textContent = "";
    }

    // 7. Trazar cables SVG sobre las coordenadas actuales tras el pintado
    requestAnimationFrame(() => {
      if (state.rightView === "specify" && !spec.flipped) {
        drawSpecifyCables(evalResult);
      }
    });
  }

  function setupSpecifyBoardInteractions() {
    if (typeof window.interact !== "function") return;

    // 1. Arrastrar ficha magnética desde la bandeja hacia su muesca
    window.interact(".promise-chip").draggable({
      inertia: false,
      listeners: {
        start(event) {
          const originEl = event.target;
          const promiseId = originEl.dataset.promiseId;
          const notchId = originEl.dataset.notch;
          const rect = originEl.getBoundingClientRect();

          const proxyEl = originEl.cloneNode(true);
          proxyEl.removeAttribute("id");
          proxyEl.classList.remove("is-dragging");
          proxyEl.classList.add("promise-drag-proxy");
          proxyEl.style.width = `${rect.width}px`;
          proxyEl.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
          document.body.appendChild(proxyEl);

          originEl.classList.add("is-dragging");

          const targetNotch = els.specNotchesRow.querySelector(`.promise-notch[data-notch="${notchId}"]`);
          if (targetNotch) targetNotch.classList.add("is-compatible-hint");
          const sourceCol = els.specPromiseTray.querySelector(`.gestalt-chip-column[data-notch="${notchId}"]`);
          if (sourceCol) sourceCol.classList.add("is-column-active");
          const colGuide = document.querySelector(`#spec-col-guides .gestalt-col-guide[data-notch="${notchId}"]`);
          if (colGuide) colGuide.classList.add("is-guide-active");

          state.specDragSession = {
            mode: "tray",
            promiseId,
            notchId,
            originEl,
            proxyEl,
            baseX: rect.left,
            baseY: rect.top,
            dx: 0,
            dy: 0
          };
        },

        move(event) {
          const session = state.specDragSession;
          if (!session || session.mode !== "tray") return;

          session.dx += event.dx;
          session.dy += event.dy;
          session.proxyEl.style.transform = `translate(${session.baseX + session.dx}px, ${session.baseY + session.dy}px)`;

          const targetNotch = els.specNotchesRow.querySelector(`.promise-notch[data-notch="${session.notchId}"]`);
          if (targetNotch) {
            const proxyRect = session.proxyEl.getBoundingClientRect();
            const overNotch = isPointerOrRectInZone(targetNotch, event.clientX, event.clientY, proxyRect, 14);
            targetNotch.classList.toggle("is-drop-hover", overNotch);
          }
        },

        end(event) {
          const session = state.specDragSession;
          if (!session || session.mode !== "tray") return;

          const targetNotch = els.specNotchesRow.querySelector(`.promise-notch[data-notch="${session.notchId}"]`);
          const proxyRect = session.proxyEl.getBoundingClientRect();
          const droppedOnNotch =
            targetNotch && isPointerOrRectInZone(targetNotch, event.clientX, event.clientY, proxyRect, 14);

          if (session.proxyEl && session.proxyEl.parentNode) {
            session.proxyEl.parentNode.removeChild(session.proxyEl);
          }
          session.originEl.classList.remove("is-dragging");
          if (targetNotch) targetNotch.classList.remove("is-compatible-hint", "is-drop-hover");
          const sourceCol = els.specPromiseTray.querySelector(`.gestalt-chip-column[data-notch="${session.notchId}"]`);
          if (sourceCol) sourceCol.classList.remove("is-column-active");
          const colGuide = document.querySelector(`#spec-col-guides .gestalt-col-guide[data-notch="${session.notchId}"]`);
          if (colGuide) colGuide.classList.remove("is-guide-active");

          const { promiseId, notchId } = session;
          state.specDragSession = null;

          if (droppedOnNotch) {
            const activeNode = getActiveNode();
            if (!activeNode) return;
            const spec = getOrCreateSpecDraft(activeNode);
            spec.notches[notchId] = promiseId;
            evaluateSpecifyBoard(activeNode);
            renderPipeline();
            renderSpecifyView();
          }
        }
      }
    });

    // 2. Arrastrar una ficha ya colocada fuera de su muesca para retirarla
    window.interact(".notch-placed-chip").draggable({
      inertia: false,
      listeners: {
        start(event) {
          const originEl = event.target;
          const notchId = originEl.dataset.notch;
          const rect = originEl.getBoundingClientRect();

          const proxyEl = originEl.cloneNode(true);
          proxyEl.removeAttribute("id");
          proxyEl.classList.remove("is-dragging");
          proxyEl.classList.add("promise-drag-proxy");
          proxyEl.style.width = `${rect.width}px`;
          proxyEl.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
          document.body.appendChild(proxyEl);

          originEl.classList.add("is-dragging");

          state.specDragSession = {
            mode: "notch",
            notchId,
            originEl,
            proxyEl,
            baseX: rect.left,
            baseY: rect.top,
            dx: 0,
            dy: 0
          };
        },

        move(event) {
          const session = state.specDragSession;
          if (!session || session.mode !== "notch") return;

          session.dx += event.dx;
          session.dy += event.dy;
          session.proxyEl.style.transform = `translate(${session.baseX + session.dx}px, ${session.baseY + session.dy}px)`;
        },

        end(event) {
          const session = state.specDragSession;
          if (!session || session.mode !== "notch") return;

          const homeNotch = els.specNotchesRow.querySelector(`.promise-notch[data-notch="${session.notchId}"]`);
          const proxyRect = session.proxyEl.getBoundingClientRect();
          const stillInsideHome =
            homeNotch && isPointerOrRectInZone(homeNotch, event.clientX, event.clientY, proxyRect, 8);

          if (session.proxyEl && session.proxyEl.parentNode) {
            session.proxyEl.parentNode.removeChild(session.proxyEl);
          }
          session.originEl.classList.remove("is-dragging");

          const { notchId } = session;
          state.specDragSession = null;

          if (!stillInsideHome) {
            const activeNode = getActiveNode();
            if (!activeNode) return;
            const spec = getOrCreateSpecDraft(activeNode);
            spec.notches[notchId] = null;
            evaluateSpecifyBoard(activeNode);
            renderPipeline();
            renderSpecifyView();
          }
        }
      }
    });
  }

  function copySpecPrompt() {
    const text = els.specPromptPreview.textContent;
    if (!text) return;

    const showCopied = () => {
      els.specCopyFeedback.hidden = false;
      if (state.specCopyTimer) clearTimeout(state.specCopyTimer);
      state.specCopyTimer = setTimeout(() => {
        els.specCopyFeedback.hidden = true;
        state.specCopyTimer = null;
      }, 2200);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(showCopied).catch(() => {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        showCopied();
      });
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showCopied();
    }
  }

  function downloadSpecMarkdown() {
    const activeNode = getActiveNode();
    const text = els.specPromptPreview.textContent;
    if (!activeNode || !text) return;

    const slug = activeNode.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const filename = `especificacion-${slug || "componente"}.md`;

    const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function renderDiscoverView(highlightCardId, isNewlyCreated) {
    const phaseType = getActivePhaseType();
    const activeNode = getActiveNode();
    const showReturnDecide = Boolean(
      state.returnToDecide && activeNode && state.returnToDecide.phaseType === activeNode.phaseType
    );
    const showReturnSpecify = Boolean(
      state.returnToSpecify && activeNode && state.returnToSpecify.phaseType === activeNode.phaseType
    );
    if (els.returnToDecideBtn) {
      els.returnToDecideBtn.hidden = !showReturnDecide;
    }
    if (els.returnToSpecifyBtn) {
      els.returnToSpecifyBtn.hidden = !showReturnSpecify;
    }

    if (!phaseType || !DISCOVER_CATALOG[phaseType]) {
      els.discoverPhaseBadge.textContent = "Sin fase activa";
      els.discoverPhaseBadge.className = "phase-type-badge";
      els.discoverSharedNote.textContent = "Arrastra un componente a la línea de pipeline para comenzar";
      els.discoverStats.textContent = "0 tarjetas";
      els.discoverIntroText.textContent =
        "Selecciona cualquier componente colocado en la línea del panel izquierdo para explorar su fase conceptual en el lienzo libre.";
      els.discoverEmptyState.hidden = false;
      els.discoverWorkspace.hidden = true;
      return;
    }

    const catalog = DISCOVER_CATALOG[phaseType];
    const phaseState = state.discoverByPhase[phaseType];
    const samePhaseCount = state.pipeline.filter((n) => n.phaseType === phaseType).length;

    els.discoverEmptyState.hidden = true;
    els.discoverWorkspace.hidden = false;

    els.discoverPhaseBadge.textContent = phaseType;
    els.discoverPhaseBadge.className = `phase-type-badge ${PHASE_CLASS_MAP[phaseType] || ""}`;
    els.discoverSharedNote.textContent =
      samePhaseCount > 1
        ? `Estado sincronizado entre las ${samePhaseCount} etapas de ${phaseType} en la línea`
        : `Estado compartido para todas las etapas de tipo ${phaseType}`;
    els.discoverStats.textContent = `${phaseState.canvasCards.length} en lienzo · ${phaseState.storedCardIds.length} en almacenaje`;
    els.discoverIntroText.textContent = catalog.intro;

    renderDiscoverCanvasCards(phaseType, catalog, phaseState, highlightCardId, isNewlyCreated);
    renderDiscoverStorageCards(phaseType, catalog, phaseState);
  }

  function buildCardBodyElement(segments, phaseState) {
    const paragraph = document.createElement("p");
    paragraph.className = "discover-card-body";

    segments.forEach((seg) => {
      if (typeof seg === "string") {
        paragraph.appendChild(document.createTextNode(seg));
      } else {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "keyword-chip";
        btn.dataset.keywordTarget = seg.target;
        btn.textContent = seg.label;

        const alreadyOpen =
          phaseState.canvasCards.some((c) => c.id === seg.target) ||
          phaseState.storedCardIds.includes(seg.target) ||
          phaseState.exploredKeywords.includes(seg.target);

        if (alreadyOpen) {
          btn.classList.add("is-explored");
        }

        btn.addEventListener("click", (event) => {
          event.stopPropagation();
          openKeywordConceptCard(seg.target, btn.closest(".discover-card"));
        });

        paragraph.appendChild(btn);
      }
    });

    return paragraph;
  }

  function clampCardCoords(x, y, cardW, cardH) {
    const canvasWidth = els.discoverCanvas.clientWidth;
    const canvasHeight = els.discoverCanvas.clientHeight;
    if (!canvasWidth || !canvasHeight) {
      return { x: Math.max(8, Math.round(x)), y: Math.max(8, Math.round(y)) };
    }
    const maxX = Math.max(8, canvasWidth - (cardW || 264) - 8);
    const maxY = Math.max(8, canvasHeight - (cardH || 280) - 8);
    return {
      x: Math.round(Math.min(maxX, Math.max(8, x))),
      y: Math.round(Math.min(maxY, Math.max(8, y)))
    };
  }

  function renderDiscoverCanvasCards(phaseType, catalog, phaseState, highlightCardId, isNewlyCreated) {
    els.discoverCanvas.innerHTML = "";

    phaseState.canvasCards.forEach((entry) => {
      const def = catalog.cards[entry.id];
      if (!def) return;

      const clamped = clampCardCoords(entry.x, entry.y, 264, 280);
      entry.x = clamped.x;
      entry.y = clamped.y;

      const card = document.createElement("article");
      card.className = "discover-card";
      card.dataset.cardId = entry.id;
      card.dataset.phaseType = phaseType;
      card.dataset.x = String(entry.x);
      card.dataset.y = String(entry.y);
      card.style.transform = `translate(${entry.x}px, ${entry.y}px)`;
      card.style.zIndex = String(entry.zIndex || 2);
      applyCardAccent(card, getDiscoverCardAccent(phaseType, entry.id));

      if (state.keywordJumpHighlightCardId === entry.id) {
        card.classList.add("is-keyword-jump-highlight");
      } else if (highlightCardId === entry.id) {
        card.classList.add(isNewlyCreated ? "is-new-card" : "is-focused-pulse");
      }

      const header = document.createElement("div");
      header.className = "discover-card-header";
      header.innerHTML = `
        <div class="discover-card-title-group">
          <span class="card-origin-dot" aria-hidden="true"></span>
          <h4 class="discover-card-title">${escapeHtml(def.title)}</h4>
        </div>
        <span class="drag-grip" aria-hidden="true">⋮⋮</span>
      `;

      card.appendChild(header);

      if (def.image) {
        const media = document.createElement("div");
        media.className = "discover-card-media";
        const img = document.createElement("img");
        img.className = "discover-card-img";
        img.src = def.image;
        img.alt = def.imageAlt || `Ilustración de ${def.title}`;
        img.draggable = false;
        media.appendChild(img);
        card.appendChild(media);
      }

      const body = buildCardBodyElement(def.segments, phaseState);
      card.appendChild(body);

      if (def.analogy) {
        const analogyBox = document.createElement("div");
        analogyBox.className = "discover-analogy-box";
        analogyBox.innerHTML = `
          <div class="discover-analogy-label">
            <svg class="discover-analogy-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M10 2.5C6.96 2.5 4.5 4.96 4.5 8C4.5 9.95 5.52 11.67 7.06 12.64C7.35 12.82 7.5 13.15 7.5 13.5V14.5C7.5 15.05 7.95 15.5 8.5 15.5H11.5C12.05 15.5 12.5 15.05 12.5 14.5V13.5C12.5 13.15 12.65 12.82 12.94 12.64C14.48 11.67 15.5 9.95 15.5 8C15.5 4.96 13.04 2.5 10 2.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
              <path d="M8.25 17.5H11.75" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            <span>Analogía</span>
          </div>
          <p class="discover-analogy-text">${escapeHtml(def.analogy)}</p>
        `;
        card.appendChild(analogyBox);
      }

      els.discoverCanvas.appendChild(card);
    });
  }

  function renderDiscoverStorageCards(phaseType, catalog, phaseState) {
    els.discoverStorageList.innerHTML = "";
    const count = phaseState.storedCardIds.length;
    els.storageCount.textContent = String(count);
    els.storageEmptyHint.hidden = count > 0;

    phaseState.storedCardIds.forEach((cardId) => {
      const def = catalog.cards[cardId];
      if (!def) return;

      const tile = document.createElement("div");
      tile.className = "stored-card";
      tile.dataset.cardId = cardId;
      tile.dataset.phaseType = phaseType;
      applyCardAccent(tile, getDiscoverCardAccent(phaseType, cardId));
      tile.setAttribute("role", "button");
      tile.setAttribute("tabindex", "0");
      tile.setAttribute("title", "Haz clic para expandir en el lienzo o arrastra para reordenar / restaurar");
      tile.innerHTML = `
        <span class="drag-grip" aria-hidden="true">⋮⋮</span>
        <span class="card-origin-dot" aria-hidden="true"></span>
        <span class="stored-card-title">${escapeHtml(def.title)}</span>
      `;

      tile.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          restoreCardFromStorage(phaseType, cardId);
        }
      });

      els.discoverStorageList.appendChild(tile);
    });
  }

  /* ------------------------------------------------------------------------
     Acciones de Descubrir: Abrir Palabras Clave, Almacenar, Restaurar, Reordenar
     ------------------------------------------------------------------------ */

  function computeNewCardPosition(phaseState, sourceCardEl) {
    const canvasWidth = els.discoverCanvas.clientWidth || 640;
    const canvasHeight = els.discoverCanvas.clientHeight || 420;
    const cardW = 264;
    const cardH = 280;
    const maxX = Math.max(16, canvasWidth - cardW - 16);
    const maxY = Math.max(16, canvasHeight - cardH - 16);

    let baseX = 48;
    let baseY = 176;

    if (sourceCardEl) {
      const sx = parseFloat(sourceCardEl.dataset.x || "24");
      const sy = parseFloat(sourceCardEl.dataset.y || "24");
      baseX = sx + 32;
      baseY = sy + 152;
    }

    const stepOffset = (phaseState.canvasCards.length % 5) * 24;
    let x = Math.min(maxX, Math.max(16, baseX + stepOffset));
    let y = Math.min(maxY, Math.max(16, baseY));

    // Evitar solapamiento exacto con tarjetas existentes
    for (let tries = 0; tries < 8; tries += 1) {
      const collides = phaseState.canvasCards.some(
        (c) => Math.abs(c.x - x) < 28 && Math.abs(c.y - y) < 28
      );
      if (!collides) break;
      x = Math.min(maxX, Math.max(16, (x + 42) % Math.max(48, maxX)));
      y = Math.min(maxY, Math.max(16, (y + 36) % Math.max(48, maxY)));
    }

    return { x: Math.round(x), y: Math.round(y) };
  }

  function triggerTemporaryJumpHighlight(cardId) {
    state.keywordJumpHighlightCardId = cardId;
    if (state.keywordJumpTimer) {
      clearTimeout(state.keywordJumpTimer);
    }

    const targetEl = els.discoverCanvas.querySelector(`.discover-card[data-card-id="${cardId}"]`);
    if (targetEl) {
      targetEl.classList.add("is-keyword-jump-highlight");
    }

    state.keywordJumpTimer = setTimeout(() => {
      state.keywordJumpHighlightCardId = null;
      state.keywordJumpTimer = null;
      const currentEl = els.discoverCanvas.querySelector(`.discover-card[data-card-id="${cardId}"]`);
      if (currentEl) {
        currentEl.classList.remove("is-keyword-jump-highlight");
      }
    }, 2000);
  }

  function openKeywordConceptCard(targetCardId, sourceCardEl, options) {
    const phaseType = getActivePhaseType();
    if (!phaseType) return;

    const catalog = DISCOVER_CATALOG[phaseType];
    const phaseState = state.discoverByPhase[phaseType];
    if (!catalog || !catalog.cards[targetCardId]) return;

    const jumpHighlight = Boolean(options && options.jumpHighlight);
    if (jumpHighlight) {
      state.keywordJumpHighlightCardId = targetCardId;
    }

    if (!phaseState.exploredKeywords.includes(targetCardId)) {
      phaseState.exploredKeywords.push(targetCardId);
    }

    // Si ya está abierta en el lienzo, solo elevarla y resaltarla sin duplicar
    const existingOnCanvas = phaseState.canvasCards.find((c) => c.id === targetCardId);
    if (existingOnCanvas) {
      phaseState.zCounter += 1;
      existingOnCanvas.zIndex = phaseState.zCounter;
      renderDiscoverView(targetCardId, false);
      if (jumpHighlight) triggerTemporaryJumpHighlight(targetCardId);
      return;
    }

    // Si está guardada en la zona de almacenaje, restaurarla sin duplicar
    if (phaseState.storedCardIds.includes(targetCardId)) {
      restoreCardFromStorage(phaseType, targetCardId);
      if (jumpHighlight) triggerTemporaryJumpHighlight(targetCardId);
      return;
    }

    // Crear nueva tarjeta relacionada en el lienzo
    const pos = computeNewCardPosition(phaseState, sourceCardEl);
    phaseState.zCounter += 1;
    phaseState.canvasCards.push({
      id: targetCardId,
      x: pos.x,
      y: pos.y,
      zIndex: phaseState.zCounter
    });
    phaseState.lastPositions[targetCardId] = { x: pos.x, y: pos.y };

    renderDiscoverView(targetCardId, true);
    if (jumpHighlight) triggerTemporaryJumpHighlight(targetCardId);
  }

  function moveCardToStorage(phaseType, cardId, insertIndex) {
    const phaseState = state.discoverByPhase[phaseType];
    if (!phaseState) return;

    const idx = phaseState.canvasCards.findIndex((c) => c.id === cardId);
    if (idx !== -1) {
      const removed = phaseState.canvasCards.splice(idx, 1)[0];
      phaseState.lastPositions[cardId] = { x: removed.x, y: removed.y };
    }

    if (!phaseState.storedCardIds.includes(cardId)) {
      if (typeof insertIndex === "number") {
        phaseState.storedCardIds.splice(insertIndex, 0, cardId);
      } else {
        phaseState.storedCardIds.push(cardId);
      }
    }

    renderDiscoverView();
  }

  function restoreCardFromStorage(phaseType, cardId, dropCoords) {
    const phaseState = state.discoverByPhase[phaseType];
    if (!phaseState) return;

    const storedIdx = phaseState.storedCardIds.indexOf(cardId);
    if (storedIdx !== -1) {
      phaseState.storedCardIds.splice(storedIdx, 1);
    }

    if (!phaseState.canvasCards.some((c) => c.id === cardId)) {
      const canvasWidth = els.discoverCanvas.clientWidth || 640;
      const canvasHeight = els.discoverCanvas.clientHeight || 420;
      const maxX = Math.max(16, canvasWidth - 258 - 12);
      const maxY = Math.max(16, canvasHeight - 140 - 12);

      const fallback = phaseState.lastPositions[cardId] || { x: 36, y: 36 };
      const rawX = dropCoords ? dropCoords.x : fallback.x;
      const rawY = dropCoords ? dropCoords.y : fallback.y;
      const x = Math.round(Math.min(maxX, Math.max(12, rawX)));
      const y = Math.round(Math.min(maxY, Math.max(12, rawY)));

      phaseState.zCounter += 1;
      phaseState.canvasCards.push({
        id: cardId,
        x,
        y,
        zIndex: phaseState.zCounter
      });
      phaseState.lastPositions[cardId] = { x, y };
    }

    renderDiscoverView(cardId, false);
  }

  function reorderStoredCard(phaseType, cardId, clientY) {
    const phaseState = state.discoverByPhase[phaseType];
    if (!phaseState) return;

    const currentIdx = phaseState.storedCardIds.indexOf(cardId);
    if (currentIdx === -1) return;

    const tiles = Array.from(els.discoverStorageList.querySelectorAll(".stored-card")).filter(
      (el) => el.dataset.cardId !== cardId
    );

    let targetIdx = tiles.length;
    for (let i = 0; i < tiles.length; i += 1) {
      const rect = tiles[i].getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) {
        targetIdx = i;
        break;
      }
    }

    phaseState.storedCardIds.splice(currentIdx, 1);
    phaseState.storedCardIds.splice(targetIdx, 0, cardId);
    renderDiscoverView();
  }

  /* ------------------------------------------------------------------------
     Integración Local de interact.js (Point & Drag + Zona de Almacenaje)
     ------------------------------------------------------------------------ */

  function isNearOrInsideStorageZone(cardEl, clientX, clientY) {
    const zoneRect = els.discoverStorageZone.getBoundingClientRect();
    const cardRect = cardEl.getBoundingClientRect();
    const proximityMargin = 28;

    const pointerInside =
      clientX >= zoneRect.left - proximityMargin &&
      clientX <= zoneRect.right + proximityMargin &&
      clientY >= zoneRect.top - proximityMargin &&
      clientY <= zoneRect.bottom + proximityMargin;

    const rectOverlap =
      cardRect.right >= zoneRect.left - proximityMargin &&
      cardRect.left <= zoneRect.right + proximityMargin &&
      cardRect.bottom >= zoneRect.top - proximityMargin &&
      cardRect.top <= zoneRect.bottom + proximityMargin;

    return pointerInside || rectOverlap;
  }

  function setupDiscoverInteractions() {
    if (typeof window.interact !== "function") return;

    // 1. Arrastre libre Point & Drag de tarjetas sobre el lienzo
    window.interact(".discover-card").draggable({
      ignoreFrom: ".keyword-chip, button",
      inertia: false,
      listeners: {
        start(event) {
          const cardEl = event.target;
          const phaseType = cardEl.dataset.phaseType;
          const cardId = cardEl.dataset.cardId;
          const phaseState = state.discoverByPhase[phaseType];

          state.activeCanvasDragDropHit = false;
          cardEl.classList.add("is-dragging-card");

          if (phaseState) {
            phaseState.zCounter += 1;
            const entry = phaseState.canvasCards.find((c) => c.id === cardId);
            if (entry) entry.zIndex = phaseState.zCounter;
            cardEl.style.zIndex = String(phaseState.zCounter + 30);
          }
        },

        move(event) {
          const cardEl = event.target;
          const phaseType = cardEl.dataset.phaseType;
          const cardId = cardEl.dataset.cardId;
          const phaseState = state.discoverByPhase[phaseType];

          const prevX = parseFloat(cardEl.dataset.x || "0");
          const prevY = parseFloat(cardEl.dataset.y || "0");
          const nextX = Math.max(0, prevX + event.dx);
          const nextY = Math.max(0, prevY + event.dy);

          cardEl.dataset.x = String(nextX);
          cardEl.dataset.y = String(nextY);
          cardEl.style.transform = `translate(${nextX}px, ${nextY}px)`;

          if (phaseState) {
            const entry = phaseState.canvasCards.find((c) => c.id === cardId);
            if (entry) {
              entry.x = Math.round(nextX);
              entry.y = Math.round(nextY);
              phaseState.lastPositions[cardId] = { x: entry.x, y: entry.y };
            }
          }

          // Compresión visual automática por proximidad a la Zona de Almacenaje
          const nearStorage = isNearOrInsideStorageZone(cardEl, event.clientX, event.clientY);
          cardEl.classList.toggle("is-compressing-preview", nearStorage);
          els.discoverStorageZone.classList.toggle("is-drop-active", nearStorage);
        },

        end(event) {
          const cardEl = event.target;
          const phaseType = cardEl.dataset.phaseType;
          const cardId = cardEl.dataset.cardId;
          const phaseState = state.discoverByPhase[phaseType];

          const nearStorage =
            state.activeCanvasDragDropHit ||
            cardEl.classList.contains("is-compressing-preview") ||
            isNearOrInsideStorageZone(cardEl, event.clientX, event.clientY);

          cardEl.classList.remove("is-dragging-card", "is-compressing-preview");
          els.discoverStorageZone.classList.remove("is-drop-active");
          state.activeCanvasDragDropHit = false;

          if (nearStorage) {
            moveCardToStorage(phaseType, cardId);
            return;
          }

          // Mantener la tarjeta dentro de los límites visibles del lienzo
          const canvasWidth = els.discoverCanvas.clientWidth || 640;
          const canvasHeight = els.discoverCanvas.clientHeight || 420;
          const cardWidth = cardEl.offsetWidth || 258;
          const cardHeight = cardEl.offsetHeight || 130;
          const maxX = Math.max(8, canvasWidth - cardWidth - 8);
          const maxY = Math.max(8, canvasHeight - cardHeight - 8);

          const clampedX = Math.round(Math.min(maxX, Math.max(8, parseFloat(cardEl.dataset.x || "0"))));
          const clampedY = Math.round(Math.min(maxY, Math.max(8, parseFloat(cardEl.dataset.y || "0"))));

          cardEl.dataset.x = String(clampedX);
          cardEl.dataset.y = String(clampedY);
          cardEl.style.transform = `translate(${clampedX}px, ${clampedY}px)`;

          if (phaseState) {
            const entry = phaseState.canvasCards.find((c) => c.id === cardId);
            if (entry) {
              entry.x = clampedX;
              entry.y = clampedY;
              phaseState.lastPositions[cardId] = { x: clampedX, y: clampedY };
              cardEl.style.zIndex = String(entry.zIndex || 2);
            }
          }
        }
      }
    });

    // 2. Zona de soltado formal interact.js para la Zona de Almacenaje
    window.interact("#discover-storage-zone").dropzone({
      accept: ".discover-card",
      overlap: 0.15,
      ondragenter(event) {
        els.discoverStorageZone.classList.add("is-drop-active");
        event.relatedTarget.classList.add("is-compressing-preview");
      },
      ondragleave(event) {
        els.discoverStorageZone.classList.remove("is-drop-active");
        event.relatedTarget.classList.remove("is-compressing-preview");
      },
      ondrop() {
        state.activeCanvasDragDropHit = true;
      }
    });

    // 3. Tarjetas comprimidas en la Zona de Almacenaje:
    //    clic para expandir, arrastre vertical para reordenar, arrastre al lienzo para restaurar
    window.interact(".stored-card").draggable({
      inertia: false,
      listeners: {
        start(event) {
          const tile = event.target;
          tile.dataset.dragDx = "0";
          tile.dataset.dragDy = "0";
          tile.dataset.totalDist = "0";
          tile.classList.add("is-dragging-stored");
        },

        move(event) {
          const tile = event.target;
          const dx = parseFloat(tile.dataset.dragDx || "0") + event.dx;
          const dy = parseFloat(tile.dataset.dragDy || "0") + event.dy;
          const dist = parseFloat(tile.dataset.totalDist || "0") + Math.hypot(event.dx, event.dy);

          tile.dataset.dragDx = String(dx);
          tile.dataset.dragDy = String(dy);
          tile.dataset.totalDist = String(dist);
          tile.style.transform = `translate(${dx}px, ${dy}px)`;

          const canvasRect = els.discoverCanvas.getBoundingClientRect();
          const overCanvas =
            event.clientX >= canvasRect.left &&
            event.clientX <= canvasRect.right &&
            event.clientY >= canvasRect.top &&
            event.clientY <= canvasRect.bottom;

          els.discoverCanvasPanel.classList.toggle("is-restore-target", overCanvas);
        },

        end(event) {
          const tile = event.target;
          const phaseType = tile.dataset.phaseType;
          const cardId = tile.dataset.cardId;
          const totalDist = parseFloat(tile.dataset.totalDist || "0");

          tile.classList.remove("is-dragging-stored");
          tile.style.transform = "";
          els.discoverCanvasPanel.classList.remove("is-restore-target");

          // Si el usuario simplemente hizo clic (sin arrastrar), expandir en el lienzo
          if (totalDist < 6) {
            restoreCardFromStorage(phaseType, cardId);
            return;
          }

          const canvasRect = els.discoverCanvas.getBoundingClientRect();
          const droppedOnCanvas =
            event.clientX >= canvasRect.left &&
            event.clientX <= canvasRect.right &&
            event.clientY >= canvasRect.top &&
            event.clientY <= canvasRect.bottom;

          if (droppedOnCanvas) {
            restoreCardFromStorage(phaseType, cardId, {
              x: event.clientX - canvasRect.left - 120,
              y: event.clientY - canvasRect.top - 24
            });
            return;
          }

          // Reordenar verticalmente dentro de la Zona de Almacenaje
          reorderStoredCard(phaseType, cardId, event.clientY);
        }
      }
    });

    // Asegurar restauración también mediante clic directo (ej. click sintético o tap rápido)
    els.discoverStorageList.addEventListener("click", (event) => {
      const tile = event.target.closest(".stored-card");
      if (!tile) return;
      const dist = parseFloat(tile.dataset.totalDist || "0");
      if (dist >= 6) {
        tile.dataset.totalDist = "0";
        return;
      }
      restoreCardFromStorage(tile.dataset.phaseType, tile.dataset.cardId);
    });
  }

  /* ------------------------------------------------------------------------
     Drag & Drop del Panel Izquierdo (Almacén -> Línea, Reordenar, Eliminar)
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
    const tplIdx = state.warehouse.findIndex((item) => item.id === templateId);
    if (tplIdx === -1) return;
    const tpl = state.warehouse[tplIdx];

    resetStressResults();

    // Almacén persistente: siempre clona una instancia independiente sin retirar el original
    // Si ya existe otro nodo con el mismo color en el pipeline, asignar un color distinto para diferenciarlos
    const usedPipelineColors = state.pipeline.map((n) => n.colorKey).filter(Boolean);
    const assignedColorKey =
      tpl.colorKey && !usedPipelineColors.includes(tpl.colorKey)
        ? tpl.colorKey
        : pickNextDistinctColorKey(usedPipelineColors);

    const newNode = {
      uid: `node-${nextUid++}`,
      templateId: tpl.id,
      name: tpl.name,
      phaseType: tpl.phaseType,
      capacity: tpl.capacity,
      resourceCost: Number.isFinite(tpl.resourceCost) ? tpl.resourceCost : estimateDefaultResourceCost(tpl.capacity),
      colorKey: assignedColorKey,
      isUncalibrated: Boolean(tpl.isUncalibrated),
      status: null
    };

    const index = typeof insertIndex === "number" ? insertIndex : state.pipeline.length;
    state.pipeline.splice(index, 0, newNode);

    if (!state.activeNodeUid) {
      state.activeNodeUid = newNode.uid;
    }

    renderPipeline();
    renderWarehouse();
    if (state.rightView === "discover") {
      renderRightWorkspace();
    }
  }

  function parkPipelineNodeToWarehouse(nodeUid, clientY) {
    const fromIndex = state.pipeline.findIndex((n) => n.uid === nodeUid);
    if (fromIndex === -1) return;

    const [removed] = state.pipeline.splice(fromIndex, 1);
    if (state.pendingDelete && state.pendingDelete.source === "pipeline" && state.pendingDelete.id === nodeUid) {
      state.pendingDelete = null;
    }

    const parkedItem = {
      id: `tpl-parked-${nextUid++}`,
      name: removed.name,
      phaseType: removed.phaseType,
      capacity: removed.capacity,
      resourceCost: Number.isFinite(removed.resourceCost)
        ? removed.resourceCost
        : estimateDefaultResourceCost(removed.capacity),
      colorKey: removed.colorKey || pickNextDistinctColorKey(state.warehouse.map((w) => w.colorKey)),
      isUncalibrated: Boolean(removed.isUncalibrated),
      origin: "parked"
    };

    const insertIdx = computeWarehouseDropIndex(clientY);
    state.warehouse.splice(insertIdx, 0, parkedItem);

    ensureActiveNodeValid();
    resetStressResults();
    renderPipeline();
    renderWarehouse();
    renderDeleteZone();
    renderRightWorkspace();
  }

  function computeWarehouseDropIndex(clientY, excludeId) {
    const cards = Array.from(els.warehouseList.querySelectorAll(".warehouse-item")).filter(
      (el) => !excludeId || el.dataset.templateId !== excludeId
    );
    if (cards.length === 0) return 0;

    for (let i = 0; i < cards.length; i += 1) {
      const rect = cards[i].getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) {
        return i;
      }
    }
    return cards.length;
  }

  function reorderWarehouseItem(itemId, clientY) {
    const fromIndex = state.warehouse.findIndex((w) => w.id === itemId);
    if (fromIndex === -1) return;

    const targetIndex = computeWarehouseDropIndex(clientY, itemId);
    const [moved] = state.warehouse.splice(fromIndex, 1);
    state.warehouse.splice(targetIndex, 0, moved);
    renderWarehouse();
  }

  function isPointerOrRectInZone(zoneEl, clientX, clientY, proxyRect, margin) {
    if (!zoneEl) return false;
    const m = margin || 0;
    const z = zoneEl.getBoundingClientRect();
    if (z.width === 0 || z.height === 0) return false;

    const pointerInside =
      clientX >= z.left - m &&
      clientX <= z.right + m &&
      clientY >= z.top - m &&
      clientY <= z.bottom + m;

    if (pointerInside) return true;
    if (!proxyRect) return false;

    const centerX = proxyRect.left + proxyRect.width / 2;
    const centerY = proxyRect.top + proxyRect.height / 2;
    return (
      centerX >= z.left - m &&
      centerX <= z.right + m &&
      centerY >= z.top - m &&
      centerY <= z.bottom + m
    );
  }

  function setupLeftPanelInteractions() {
    if (typeof window.interact !== "function") return;

    window.interact(".pipeline-node, .warehouse-item").draggable({
      ignoreFrom: ".node-edit-btn, button",
      inertia: false,
      listeners: {
        start(event) {
          const originEl = event.target;
          const isPipeline = originEl.classList.contains("pipeline-node");
          const source = isPipeline ? "pipeline" : "warehouse";
          const id = isPipeline ? originEl.dataset.nodeUid : originEl.dataset.templateId;
          const rect = originEl.getBoundingClientRect();

          const proxyEl = originEl.cloneNode(true);
          proxyEl.removeAttribute("id");
          proxyEl.classList.remove("is-dragging");
          proxyEl.classList.add("left-drag-proxy");
          proxyEl.style.width = `${rect.width}px`;
          proxyEl.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
          document.body.appendChild(proxyEl);

          originEl.classList.add("is-dragging");
          originEl.dataset.lastDragDist = "0";

          state.leftDragSession = {
            source,
            id,
            originEl,
            proxyEl,
            baseX: rect.left,
            baseY: rect.top,
            dx: 0,
            dy: 0,
            totalDist: 0,
            dropIndex: null
          };

          if (source === "pipeline") {
            els.deleteZone.classList.add("is-visible");
            els.deleteZone.setAttribute("aria-hidden", "false");
          }
        },

        move(event) {
          const session = state.leftDragSession;
          if (!session) return;

          session.dx += event.dx;
          session.dy += event.dy;
          session.totalDist += Math.hypot(event.dx, event.dy);

          const nextX = session.baseX + session.dx;
          const nextY = session.baseY + session.dy;
          session.proxyEl.style.transform = `translate(${nextX}px, ${nextY}px)`;

          const proxyRect = session.proxyEl.getBoundingClientRect();
          const overDelete =
            session.source === "pipeline" &&
            isPointerOrRectInZone(els.deleteZone, event.clientX, event.clientY, proxyRect, 6);
          const overWarehouse =
            !overDelete && isPointerOrRectInZone(els.warehouseZone, event.clientX, event.clientY, proxyRect, 6);
          const overPipeline =
            !overDelete &&
            !overWarehouse &&
            isPointerOrRectInZone(els.pipelineTrack, event.clientX, event.clientY, proxyRect, 6);

          els.deleteZone.classList.toggle("is-drag-over", overDelete);
          session.proxyEl.classList.toggle("is-delete-preview", overDelete);
          if (!state.pendingDelete) {
            els.deleteHelperText.textContent = overDelete
              ? "Suelta para confirmar"
              : "Suelta aquí el componente";
          }

          els.warehouseZone.classList.toggle("is-drop-active", overWarehouse);
          session.proxyEl.classList.toggle("is-compressing-preview", overWarehouse && session.source === "pipeline");

          els.pipelineTrack.classList.toggle("is-drag-over", overPipeline);
          if (overPipeline) {
            const nextIndex = computePipelineDropIndex(event.clientY);
            if (nextIndex !== session.dropIndex) {
              session.dropIndex = nextIndex;
              updateDropIndicator(nextIndex);
            }
          } else if (session.dropIndex !== null) {
            session.dropIndex = null;
            removeDropIndicator();
          }
        },

        end(event) {
          const session = state.leftDragSession;
          if (!session) return;

          const proxyRect = session.proxyEl.getBoundingClientRect();
          const overDelete =
            session.source === "pipeline" &&
            isPointerOrRectInZone(els.deleteZone, event.clientX, event.clientY, proxyRect, 6);
          const overWarehouse =
            !overDelete && isPointerOrRectInZone(els.warehouseZone, event.clientX, event.clientY, proxyRect, 6);
          const overPipeline =
            !overDelete &&
            !overWarehouse &&
            isPointerOrRectInZone(els.pipelineTrack, event.clientX, event.clientY, proxyRect, 6);

          const { source, id, originEl, proxyEl, totalDist, dropIndex } = session;
          originEl.dataset.lastDragDist = String(totalDist);

          if (proxyEl && proxyEl.parentNode) {
            proxyEl.parentNode.removeChild(proxyEl);
          }
          originEl.classList.remove("is-dragging");
          els.deleteZone.classList.remove("is-drag-over");
          els.warehouseZone.classList.remove("is-drop-active");
          els.pipelineTrack.classList.remove("is-drag-over");
          removeDropIndicator();
          state.leftDragSession = null;

          if (totalDist < 6) {
            if (!state.pendingDelete) {
              els.deleteZone.classList.remove("is-visible");
              els.deleteZone.setAttribute("aria-hidden", "true");
            }
            return;
          }

          if (overDelete) {
            state.pendingDelete = { source, id };
            renderPipeline();
            renderWarehouse();
            renderDeleteZone();
            els.confirmDeleteBtn.focus();
            return;
          }

          if (!state.pendingDelete) {
            els.deleteZone.classList.remove("is-visible");
            els.deleteZone.setAttribute("aria-hidden", "true");
            els.deleteHelperText.textContent = "Suelta aquí el componente";
          }

          if (overWarehouse) {
            if (source === "pipeline") {
              parkPipelineNodeToWarehouse(id, event.clientY);
            } else {
              reorderWarehouseItem(id, event.clientY);
            }
            return;
          }

          if (overPipeline) {
            const dropAt = dropIndex !== null ? dropIndex : computePipelineDropIndex(event.clientY);
            if (source === "pipeline") {
              reorderPipelineNode(id, dropAt);
            } else {
              addWarehouseItemToPipeline(id, dropAt);
            }
          }
        }
      }
    });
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

    els.deleteZone.addEventListener("dragover", (event) => {
      const payload = state.dragState;
      if (!payload || payload.source !== "pipeline") return;

      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "move";
      }
      els.deleteZone.classList.add("is-drag-over");
      if (!state.pendingDelete) {
        els.deleteHelperText.textContent = "Suelta para confirmar la eliminación";
      }
    });

    els.deleteZone.addEventListener("dragleave", (event) => {
      if (!els.deleteZone.contains(event.relatedTarget)) {
        els.deleteZone.classList.remove("is-drag-over");
        if (!state.pendingDelete) {
          els.deleteHelperText.textContent = "Arrastra aquí un componente para eliminarlo";
        }
      }
    });

    els.deleteZone.addEventListener("drop", (event) => {
      event.preventDefault();
      const payload = getPayloadFromEvent(event);

      els.deleteZone.classList.remove("is-drag-over");
      state.dragState = null;
      state.dropIndex = null;

      if (!payload || (payload.source !== "pipeline" && payload.source !== "warehouse")) {
        renderPipeline();
        return;
      }

      state.pendingDelete = { source: payload.source, id: payload.id };
      renderPipeline();
      renderWarehouse();
      renderDeleteZone();
      els.confirmDeleteBtn.focus();
    });

    els.confirmDeleteBtn.addEventListener("click", () => {
      if (!state.pendingDelete) return;
      const { source, id } = state.pendingDelete;
      state.pendingDelete = null;

      if (source === "pipeline") {
        const removed = state.pipeline.find((n) => n.uid === id);
        state.pipeline = state.pipeline.filter((n) => n.uid !== id);

        ensureActiveNodeValid();
        resetStressResults();
        renderPipeline();
        renderDeleteZone();
        renderRightWorkspace();

        if (removed) {
          showStressMessage(`Componente "${removed.name}" eliminado de la línea.`, "summary-info");
        }
        return;
      }

      const removedItem = state.warehouse.find((w) => w.id === id);
      state.warehouse = state.warehouse.filter((w) => w.id !== id);

      renderWarehouse();
      renderDeleteZone();

      if (removedItem) {
        showStressMessage(`Componente "${removedItem.name}" eliminado del almacén.`, "summary-info");
      }
    });

    els.cancelDeleteBtn.addEventListener("click", () => {
      state.pendingDelete = null;
      renderPipeline();
      renderWarehouse();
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
    state.stressActive = true;

    state.pipeline.forEach((node) => {
      node.status = null;
    });
    renderPipeline();

    showStressMessage(`Evaluando flujo a ${formatEvs(currentLoad)}...`, "summary-info");

    if (prefersReducedMotion()) {
      state.pipeline.forEach((node) => {
        node.status = node.capacity >= currentLoad ? "pass" : "fail";
      });
      state.stressRunning = false;
      renderPipeline();
      renderStressSummary(currentLoad);
      return;
    }

    els.pipelineTrack.classList.add("is-stress-running");
    const levels = getPipelineLevels();
    const stepDelay = 340;
    const evalDelay = 170;

    levels.forEach((level, levelIndex) => {
      const startAt = levelIndex * stepDelay;

      const tStart = setTimeout(() => {
        if (levelIndex > 0) {
          const prevConnector = els.pipelineList.querySelector(
            `.pipeline-connector[data-connector-index="${levelIndex - 1}"]`
          );
          if (prevConnector && !prevConnector.classList.contains("is-flowing") && !prevConnector.classList.contains("is-congested")) {
            prevConnector.classList.add("is-evaluating-flow");
          }
        }

        const levelEl = els.pipelineList.querySelector(`.pipeline-level[data-level-index="${levelIndex}"]`);
        if (levelEl) {
          const trackRect = els.pipelineTrack.getBoundingClientRect();
          const levelRect = levelEl.getBoundingClientRect();
          const centerTop = levelRect.top - trackRect.top + levelRect.height / 2 - 6;
          els.flowPacket.hidden = false;
          els.flowPacket.style.top = `${Math.max(4, centerTop)}px`;
        }

        level.nodes.forEach((node) => {
          const laneEl = els.pipelineList.querySelector(`.pipeline-flow-lane[data-branch-node-uid="${node.uid}"]`);
          if (laneEl) {
            laneEl.classList.remove("is-flowing", "is-congested");
            laneEl.classList.add("is-evaluating-flow");
          }
          const nodeEl = els.pipelineList.querySelector(`.pipeline-node[data-node-uid="${node.uid}"]`);
          if (nodeEl) {
            nodeEl.classList.add("is-evaluating");
          }
        });
      }, startAt);

      const tEval = setTimeout(() => {
        level.nodes.forEach((node) => {
          const passed = node.capacity >= currentLoad;
          node.status = passed ? "pass" : "fail";

          const laneEl = els.pipelineList.querySelector(`.pipeline-flow-lane[data-branch-node-uid="${node.uid}"]`);
          if (laneEl) {
            laneEl.classList.remove("is-evaluating-flow", "is-flowing", "is-congested", "connector-pass", "connector-fail");
            laneEl.classList.add(passed ? "is-flowing" : "is-congested");
            if (laneEl.classList.contains("pipeline-connector")) {
              laneEl.classList.add(passed ? "connector-pass" : "connector-fail");
            }
          }

          const nodeEl = els.pipelineList.querySelector(`.pipeline-node[data-node-uid="${node.uid}"]`);
          if (nodeEl) {
            nodeEl.classList.remove("is-evaluating", "is-congested-node");
            nodeEl.classList.add(passed ? "status-pass" : "status-fail");

            const existingCong = nodeEl.querySelector(".slot-congestion-wrap");
            if (existingCong) existingCong.remove();
            if (!passed) {
              nodeEl.classList.add("is-congested-node");
              const metricsRow = nodeEl.querySelector(".node-metrics-row");
              if (metricsRow) {
                metricsRow.insertAdjacentHTML("afterend", buildCongestionBarHtml());
              }
            }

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
        });

        const branchRow = els.pipelineList.querySelector(`.pipeline-branch-row[data-branch-level="${levelIndex}"]`);
        const anyPassed = level.nodes.some((n) => n.status === "pass");
        const allFailed = level.nodes.every((n) => n.status === "fail");
        if (branchRow) {
          branchRow.classList.remove("has-pass", "all-fail");
          if (anyPassed) branchRow.classList.add("has-pass");
          else if (allFailed) branchRow.classList.add("all-fail");
        }

        const levelEl = els.pipelineList.querySelector(`.pipeline-level[data-level-index="${levelIndex}"]`);
        const rec = buildLevelRecommendation(level, currentLoad);
        if (levelEl && rec) {
          const existingRec = levelEl.querySelector(".level-recommendation");
          if (existingRec) existingRec.remove();
          const recEl = document.createElement("div");
          recEl.className = `level-recommendation ${rec.tone}`;
          recEl.setAttribute("role", "status");
          recEl.textContent = rec.text;
          levelEl.appendChild(recEl);
        }

        const outConnector = els.pipelineList.querySelector(
          `.pipeline-connector[data-connector-index="${levelIndex}"]`
        );
        if (outConnector && !outConnector.dataset.branchNodeUid) {
          outConnector.classList.remove("is-evaluating-flow", "is-flowing", "is-congested", "connector-pass", "connector-fail");
          if (anyPassed) {
            outConnector.classList.add("connector-pass", "is-flowing");
          } else {
            outConnector.classList.add("connector-fail", "is-congested");
          }
        }

        if (levelIndex === levels.length - 1) {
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
    const uncalCount = state.pipeline.filter((n) => n.isUncalibrated).length;
    const uncalNote =
      uncalCount > 0
        ? ` · ${uncalCount} ${uncalCount === 1 ? "borrador sin calibrar (ajústalo en Decidir)" : "borradores sin calibrar (ajústalos en Decidir)"}.`
        : "";

    if (failedCount === 0) {
      showStressMessage(
        `✓ Aprobado a ${formatEvs(testedLoad)}: ${passedCount}/${total} componentes soportan la carga.${uncalNote}`,
        "summary-pass"
      );
    } else {
      showStressMessage(
        `✕ Sobrecarga a ${formatEvs(testedLoad)}: ${passedCount} soportan · ${failedCount} en sobrecarga.${uncalNote}`,
        "summary-fail"
      );
    }
  }

  /* ------------------------------------------------------------------------
     Definición de Componentes en Lenguaje Natural (Borradores Semilla)
     ------------------------------------------------------------------------ */

  const PHASE_ICON_SVGS = {
    Ingesta: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3.5 5.5H10.5M3.5 10H10.5M3.5 14.5H10.5M10.5 10H16.5M14 7.5L16.5 10L14 12.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    Streaming: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><rect x="3" y="4.5" width="14" height="3.2" rx="1.2" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="8.6" width="14" height="3.2" rx="1.2" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="12.7" width="14" height="3.2" rx="1.2" stroke="currentColor" stroke-width="1.5"/></svg>`,
    Procesamiento: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M11 2.5L4.5 11H9.8L8.8 17.5L15.5 9H10.2L11 2.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
    Almacenamiento: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><ellipse cx="10" cy="5.5" rx="6" ry="2.2" stroke="currentColor" stroke-width="1.5"/><path d="M4 5.5V14.5C4 15.7 6.7 16.7 10 16.7C13.3 16.7 16 15.7 16 14.5V5.5" stroke="currentColor" stroke-width="1.5"/><path d="M4 10C4 11.2 6.7 12.2 10 12.2C13.3 12.2 16 11.2 16 10" stroke="currentColor" stroke-width="1.5"/></svg>`
  };

  const DRAFT_BASE_CAPACITY = 5000;
  const DRAFT_BASE_RESOURCE = 30;

  function stripAccents(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function openChatView(focusMode) {
    state.chatDraftFocusMode = Boolean(focusMode);
    if (state.rightView !== "chat") {
      state.lastNonChatView = state.rightView;
      state.rightView = "chat";
    }
    renderRightWorkspace();
  }

  function triggerIntentBarPulse() {
    if (!els.chatIntentBar) return;
    els.chatIntentBar.classList.remove("is-highlighted");
    void els.chatIntentBar.offsetWidth;
    els.chatIntentBar.classList.add("is-highlighted");
  }

  function openNaturalComponentComposer() {
    openChatView(true);
    triggerIntentBarPulse();
    if (els.chatInput) {
      els.chatInput.focus();
    }
  }

  function exitChatToWorkspace() {
    state.chatDraftFocusMode = false;
    state.rightView = state.lastNonChatView || "discover";
    renderWarehouse();
    renderRightWorkspace();
  }

  const NL_PHASE_RULES = {
    Ingesta: [
      { re: /\bsensores?\b/i, w: 2.2 },
      { re: /\biot\b/i, w: 2.4 },
      { re: /\bapis?\b/i, w: 2.0 },
      { re: /\bwebhooks?\b/i, w: 2.4 },
      { re: /\brecib\w*/i, w: 2.0 },
      { re: /\bcaptur\w*/i, w: 2.2 },
      { re: /\brecolect\w*/i, w: 2.2 },
      { re: /\bcolector\w*/i, w: 2.0 },
      { re: /\borigen\w*/i, w: 1.6 },
      { re: /\bentrada\w*/i, w: 1.6 },
      { re: /\blogs?\b/i, w: 2.0 },
      { re: /\bemit\w*/i, w: 1.5 },
      { re: /\bingest\w*/i, w: 2.6 },
      { re: /\bdispositivos?\b/i, w: 1.8 },
      { re: /\beventos?\b/i, w: 0.6 }
    ],
    Streaming: [
      { re: /\bcolas?\b/i, w: 2.4 },
      { re: /\bbuffers?\b/i, w: 2.4 },
      { re: /\bkafka\b/i, w: 2.8 },
      { re: /\bbrokers?\b/i, w: 2.4 },
      { re: /\bpicos?\b/i, w: 1.8 },
      { re: /\bamortigu\w*/i, w: 2.4 },
      { re: /\bmensajer\w*/i, w: 2.4 },
      { re: /\bmensajes?\b/i, w: 1.2 },
      { re: /\btransport\w*/i, w: 2.0 },
      { re: /\bdesacopl\w*/i, w: 2.4 },
      { re: /\bretener\b|\bretencion\b/i, w: 2.0 },
      { re: /\bstreaming\b/i, w: 2.5 },
      { re: /\bno perder\b/i, w: 1.4 }
    ],
    Procesamiento: [
      { re: /\bfiltr\w*/i, w: 2.5 },
      { re: /\btransform\w*/i, w: 2.4 },
      { re: /\blimpi\w*/i, w: 2.2 },
      { re: /\bagreg\w*/i, w: 2.0 },
      { re: /\bdetect\w*/i, w: 2.2 },
      { re: /\banomali\w*/i, w: 2.6 },
      { re: /\benriquec\w*/i, w: 2.4 },
      { re: /\breglas?\b/i, w: 2.0 },
      { re: /\bventanas?\b/i, w: 2.0 },
      { re: /\bproces\w*/i, w: 2.4 },
      { re: /\bstream\b/i, w: 1.5 },
      { re: /\btiempo real\b/i, w: 1.8 }
    ],
    Almacenamiento: [
      { re: /\bguard\w*/i, w: 2.4 },
      { re: /\bpersist\w*/i, w: 2.4 },
      { re: /\bdiscos?\b/i, w: 2.0 },
      { re: /\bbase(?:s)? de datos\b|\bbd\b/i, w: 2.5 },
      { re: /\bhistoric\w*/i, w: 2.3 },
      { re: /\bconsult\w*/i, w: 2.0 },
      { re: /\banalitic\w*/i, w: 2.2 },
      { re: /\bdata\s*lake\b|\blake\b/i, w: 2.5 },
      { re: /\barchiv\w*/i, w: 1.8 },
      { re: /\bhdfs\b/i, w: 2.6 },
      { re: /\bparquet\b/i, w: 2.6 },
      { re: /\balmacen\w*/i, w: 2.6 }
    ]
  };

  function scoreClausePhases(clauseText) {
    const clean = stripAccents(clauseText).toLowerCase();
    const scores = {};
    PHASE_TYPES.forEach((phase) => {
      let total = 0;
      NL_PHASE_RULES[phase].forEach((rule) => {
        if (rule.re.test(clean)) total += rule.w;
      });
      scores[phase] = total;
    });
    return scores;
  }

  function detectPhaseFromClause(clauseText) {
    const scores = scoreClausePhases(clauseText);
    let bestPhase = null;
    let bestScore = 0;
    PHASE_TYPES.forEach((phase) => {
      if (scores[phase] > bestScore) {
        bestScore = scores[phase];
        bestPhase = phase;
      }
    });
    return bestScore >= 1.5 ? { phaseType: bestPhase, score: bestScore } : null;
  }

  function buildSuggestedSeedName(phaseType, clauseText) {
    const clean = stripAccents(clauseText).toLowerCase();

    if (phaseType === "Ingesta") {
      if (/\biot\b/.test(clean) && /\bsensor/.test(clean)) return "Ingesta Sensores IoT";
      if (/\biot\b/.test(clean)) return "Ingesta IoT";
      if (/\bsensor/.test(clean)) return "Ingesta de Sensores";
      if (/\bwebhook/.test(clean)) return "Receptor de Webhooks";
      if (/\bapi/.test(clean)) return "Ingesta de API";
      if (/\blog/.test(clean)) return "Ingesta de Logs";
      if (/\bdispositivo/.test(clean)) return "Colector de Dispositivos";
      return "Ingesta de Eventos";
    }

    if (phaseType === "Streaming") {
      if (/\bkafka\b/.test(clean)) return "Cola Kafka";
      if (/\bpico/.test(clean) || /\bamortigu/.test(clean)) return "Buffer de Picos";
      if (/\bcola/.test(clean) || /\bmensaj/.test(clean)) return "Cola de Mensajes";
      if (/\bbroker/.test(clean)) return "Broker Streaming";
      if (/\bdesacopl/.test(clean)) return "Bus de Desacople";
      return "Cola de Streaming";
    }

    if (phaseType === "Procesamiento") {
      if (/\banomali/.test(clean)) return "Filtro de Anomalías";
      if (/\bfiltr/.test(clean)) return "Filtro en Tiempo Real";
      if (/\blimpi/.test(clean)) return "Limpiador de Datos";
      if (/\benriquec/.test(clean)) return "Enriquecedor Stream";
      if (/\bagreg|\bventana/.test(clean)) return "Agregador de Ventanas";
      if (/\bregla/.test(clean)) return "Motor de Reglas";
      if (/\btransform/.test(clean)) return "Transformador Stream";
      return "Procesador en Tiempo Real";
    }

    if (phaseType === "Almacenamiento") {
      if (/\bhistoric/.test(clean)) return "Almacén Histórico";
      if (/\bdata\s*lake|\blake/.test(clean)) return "Data Lake Analítico";
      if (/\bparquet|\bhdfs/.test(clean)) return "Almacén Parquet / HDFS";
      if (/\bbase(?:s)? de datos|\bbd\b/.test(clean)) return "Base de Datos";
      if (/\bconsult|\banalitic/.test(clean)) return "Almacén de Consultas";
      return "Almacén de Datos";
    }

    return "Etapa de Pipeline";
  }

  function buildSeedRationale(phaseType) {
    switch (phaseType) {
      case "Ingesta":
        return "Corresponde a Ingesta porque captura y valida eventos desde fuentes externas hacia el flujo.";
      case "Streaming":
        return "Corresponde a Streaming porque amortigua picos, desacopla etapas y transporta mensajes sin pérdida.";
      case "Procesamiento":
        return "Corresponde a Procesamiento porque filtra, transforma o evalúa reglas sobre el flujo de eventos.";
      case "Almacenamiento":
        return "Corresponde a Almacenamiento porque persiste los datos para consulta histórica o analítica posterior.";
      default:
        return "Borrador inicial generado según la intención descrita.";
    }
  }

  function splitNaturalClauses(text) {
    const rough = text
      .split(/\s*(?:,|;|->|→|\by luego\b|\bluego\b|\bdespu[eé]s\b|\by finalmente\b|\bfinalmente\b)\s*/i)
      .map((c) => c.trim())
      .filter(Boolean);

    const refined = [];
    rough.forEach((segment) => {
      const yParts = segment.split(/\s+\by\b\s+/i).map((p) => p.trim()).filter(Boolean);
      if (yParts.length > 1) {
        const detected = yParts.map((p) => detectPhaseFromClause(p));
        const validPhases = new Set(detected.filter(Boolean).map((d) => d.phaseType));
        if (validPhases.size >= 2) {
          yParts.forEach((p) => refined.push(p));
          return;
        }
      }
      refined.push(segment);
    });

    return refined.length > 0 ? refined : [text];
  }

  function parseRefinementCommand(text) {
    const lastDraft = state.lastChatDraftId ? state.chatDraftsById[state.lastChatDraftId] : null;
    if (!lastDraft) return null;

    const clean = stripAccents(text).trim();

    // 1. Renombrar último borrador ("llámalo Colector Central", "renómbralo ...", "ponle ...")
    const renameMatch = text.match(
      /^(?:mejor\s+)?(?:ll[aá]mal[oa]|ren[oó]mbral[oa]|ponle(?:\s+de\s+nombre)?|n[oó]mbral[oa]|cambia(?:r)?(?:\s+el)?\s+nombre\s+a|que\s+se\s+llame)\s+["«'“]?([^"»'”\n.!?]{2,44})["»'”]?[.!?]*$/i
    );
    if (renameMatch) {
      const newName = renameMatch[1].trim();
      if (newName.length >= 2) {
        return { type: "rename", draftId: lastDraft.id, newName };
      }
    }

    // 2. Cambiar fase del último borrador ("cámbialo a almacenamiento", "pásalo a streaming", "que sea procesamiento")
    const phaseChangeMatch = clean.match(
      /^(?:mejor\s+)?(?:cambial[oa]\s+a|pasal[oa]\s+a|muevel[oa]\s+a|que\s+sea(?:\s+de)?|cambial[oa]\s+de\s+fase\s+a|fase(?:\s+de)?)\s+(?:la\s+fase\s+(?:de\s+)?)?(ingesta|streaming|procesamiento|almacenamiento|cola|almacen)\b/i
    );
    if (phaseChangeMatch) {
      const rawPhase = phaseChangeMatch[1].toLowerCase();
      let targetPhase = "Ingesta";
      if (rawPhase.startsWith("stream") || rawPhase === "cola") targetPhase = "Streaming";
      else if (rawPhase.startsWith("proces")) targetPhase = "Procesamiento";
      else if (rawPhase.startsWith("almacen")) targetPhase = "Almacenamiento";
      return { type: "rephase", draftId: lastDraft.id, newPhase: targetPhase };
    }

    return null;
  }

  function parseNaturalIntent(text) {
    const refinement = parseRefinementCommand(text);
    if (refinement) return refinement;

    const clauses = splitNaturalClauses(text);
    const detected = [];

    clauses.forEach((clause) => {
      const hit = detectPhaseFromClause(clause);
      if (!hit) return;
      const prev = detected[detected.length - 1];
      if (prev && prev.phaseType === hit.phaseType) return;
      detected.push({
        phaseType: hit.phaseType,
        clause,
        name: buildSuggestedSeedName(hit.phaseType, clause),
        rationale: buildSeedRationale(hit.phaseType)
      });
    });

    if (detected.length === 0) {
      return { type: "ambiguous", rawText: text };
    }

    return { type: "drafts", items: detected };
  }

  function createDraftObject({ name, phaseType, rationale, usedColors }) {
    const colorKey = pickNextDistinctColorKey([
      ...state.pipeline.map((n) => n.colorKey),
      ...state.warehouse.map((w) => w.colorKey),
      ...(usedColors || [])
    ]);
    const draft = {
      id: `draft-${nextUid++}`,
      name,
      phaseType,
      rationale: rationale || buildSeedRationale(phaseType),
      colorKey,
      addedPipelineUid: null,
      savedWarehouseId: null
    };
    state.chatDraftsById[draft.id] = draft;
    state.lastChatDraftId = draft.id;
    return draft;
  }

  function buildSeedDraftCardHtml(draft) {
    const accent = getCardAccent(draft.colorKey);
    const phaseClass = PHASE_CLASS_MAP[draft.phaseType] || "phase-ingesta";
    const phaseIcon = PHASE_ICON_SVGS[draft.phaseType] || PHASE_ICON_SVGS.Ingesta;
    const styleAttr = `--card-accent:${accent.accent};--card-accent-soft:${accent.soft};--card-accent-border:${accent.border};`;
    const isAdded = Boolean(draft.addedPipelineUid);
    const isSaved = Boolean(draft.savedWarehouseId);

    return `
      <div class="seed-draft-card ${isAdded ? "is-confirmed" : ""}" data-draft-id="${escapeHtml(draft.id)}" style="${styleAttr}">
        <div class="seed-draft-top">
          <div class="seed-draft-identity">
            <span class="seed-phase-icon" aria-hidden="true">${phaseIcon}</span>
            <strong class="seed-draft-name">${escapeHtml(draft.name)}</strong>
          </div>
          <span class="phase-type-badge ${phaseClass}">${escapeHtml(draft.phaseType)}</span>
        </div>

        <p class="seed-draft-rationale">${escapeHtml(draft.rationale)}</p>

        <div class="seed-draft-status-row">
          <span class="seed-draft-badge">Borrador base · sin calibrar</span>
          <span class="seed-draft-note">Su capacidad real (ev/s) y consumo se definirán al ensamblarla en Decidir.</span>
        </div>

        <div class="seed-draft-actions">
          <button type="button" class="btn btn-primary btn-sm" data-add-draft-pipeline="${escapeHtml(draft.id)}" ${isAdded ? "disabled" : ""}>
            ${isAdded ? "Añadido ✓" : "Añadir al pipeline"}
          </button>
          <button type="button" class="btn btn-secondary btn-sm" data-save-draft-warehouse="${escapeHtml(draft.id)}" ${isSaved ? "disabled" : ""}>
            ${isSaved ? "Guardado ✓" : "Guardar en almacén"}
          </button>
        </div>

        <div class="seed-draft-jump-row" ${isAdded ? "" : "hidden"}>
          <button type="button" class="btn-link seed-jump-link" data-jump-draft-discover="${escapeHtml(draft.id)}">
            Explorar en Descubrir →
          </button>
          <button type="button" class="btn-link seed-jump-link" data-jump-draft-decide="${escapeHtml(draft.id)}">
            Ir a Decidir →
          </button>
        </div>
      </div>
    `;
  }

  function addDraftToPipeline(draftId) {
    const draft = state.chatDraftsById[draftId];
    if (!draft || draft.addedPipelineUid) return null;

    resetStressResults();

    const newNode = {
      uid: `node-${nextUid++}`,
      templateId: draft.id,
      name: draft.name,
      phaseType: draft.phaseType,
      capacity: DRAFT_BASE_CAPACITY,
      resourceCost: DRAFT_BASE_RESOURCE,
      colorKey: draft.colorKey,
      isUncalibrated: true,
      status: null
    };

    state.pipeline.push(newNode);
    state.activeNodeUid = newNode.uid;
    draft.addedPipelineUid = newNode.uid;

    renderPipeline();
    updateSeedDraftCardDom(draft);
    updateBatchButtonForDraft(draft.id);
    showStressMessage(
      `Borrador "${newNode.name}" añadido al pipeline (sin calibrar · ajústalo en Decidir).`,
      "summary-info"
    );
    return newNode;
  }

  function saveDraftToWarehouse(draftId) {
    const draft = state.chatDraftsById[draftId];
    if (!draft || draft.savedWarehouseId) return null;

    const newItem = {
      id: `tpl-chat-${nextUid++}`,
      name: draft.name,
      phaseType: draft.phaseType,
      capacity: DRAFT_BASE_CAPACITY,
      resourceCost: DRAFT_BASE_RESOURCE,
      colorKey: draft.colorKey,
      isUncalibrated: true,
      origin: "chat"
    };

    state.warehouse.unshift(newItem);
    draft.savedWarehouseId = newItem.id;

    renderWarehouse();
    updateSeedDraftCardDom(draft);
    return newItem;
  }

  function bindSeedDraftCardEvents(containerEl) {
    containerEl.querySelectorAll("[data-add-draft-pipeline]").forEach((btn) => {
      btn.addEventListener("click", () => {
        addDraftToPipeline(btn.dataset.addDraftPipeline);
      });
    });

    containerEl.querySelectorAll("[data-save-draft-warehouse]").forEach((btn) => {
      btn.addEventListener("click", () => {
        saveDraftToWarehouse(btn.dataset.saveDraftWarehouse);
      });
    });

    containerEl.querySelectorAll("[data-jump-draft-discover]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const draft = state.chatDraftsById[btn.dataset.jumpDraftDiscover];
        if (draft && draft.addedPipelineUid) {
          state.activeNodeUid = draft.addedPipelineUid;
        }
        state.chatDraftFocusMode = false;
        state.rightView = "discover";
        renderPipeline();
        renderRightWorkspace();
      });
    });

    containerEl.querySelectorAll("[data-jump-draft-decide]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const draft = state.chatDraftsById[btn.dataset.jumpDraftDecide];
        if (draft && draft.addedPipelineUid) {
          state.activeNodeUid = draft.addedPipelineUid;
        }
        state.chatDraftFocusMode = false;
        state.rightView = "decide";
        renderPipeline();
        renderRightWorkspace();
      });
    });
  }

  function updateSeedDraftCardDom(draft) {
    const existingCard = els.chatMessages.querySelector(`.seed-draft-card[data-draft-id="${draft.id}"]`);
    if (!existingCard) return;
    const wrapper = document.createElement("div");
    wrapper.innerHTML = buildSeedDraftCardHtml(draft);
    const nextCard = wrapper.firstElementChild;
    existingCard.replaceWith(nextCard);
    bindSeedDraftCardEvents(nextCard);
  }

  function updateBatchButtonForDraft(draftId) {
    const card = els.chatMessages.querySelector(`.seed-draft-card[data-draft-id="${draftId}"]`);
    if (!card) return;
    const bubble = card.closest(".msg-bubble");
    if (!bubble) return;
    const batchBtn = bubble.querySelector("[data-add-all-drafts]");
    if (!batchBtn) return;
    const ids = (batchBtn.dataset.addAllDrafts || "").split(",").filter(Boolean);
    const allAdded = ids.every((id) => state.chatDraftsById[id] && state.chatDraftsById[id].addedPipelineUid);
    if (allAdded) {
      batchBtn.disabled = true;
      batchBtn.textContent = "Todas añadidas ✓";
    }
  }

  function appendSeedDraftProposalMessage(drafts, introHtml) {
    const batchBtnHtml =
      drafts.length > 1
        ? `
          <div class="seed-batch-bar">
            <button type="button" class="btn btn-primary btn-sm" data-add-all-drafts="${escapeHtml(drafts.map((d) => d.id).join(","))}">
              Añadir todas al pipeline (${drafts.length})
            </button>
          </div>
        `
        : "";

    const msgEl = appendChatMessage({
      sender: "assistant",
      label: drafts.length > 1 ? `Asistente · ${drafts.length} borradores propuestos` : "Asistente · Borrador propuesto",
      htmlContent: `
        <p>${introHtml}</p>
        <div class="seed-draft-list">
          ${drafts.map((d) => buildSeedDraftCardHtml(d)).join("")}
        </div>
        ${batchBtnHtml}
      `
    });

    bindSeedDraftCardEvents(msgEl);

    const batchBtn = msgEl.querySelector("[data-add-all-drafts]");
    if (batchBtn) {
      batchBtn.addEventListener("click", () => {
        const ids = (batchBtn.dataset.addAllDrafts || "").split(",").filter(Boolean);
        ids.forEach((id) => addDraftToPipeline(id));
        batchBtn.disabled = true;
        batchBtn.textContent = "Todas añadidas ✓";
      });
    }
  }

  function appendAmbiguousClarificationMessage(rawText) {
    state.pendingAmbiguousPhrase = rawText;

    const phaseChipsHtml = PHASE_TYPES.map((phase) => {
      const phaseClass = PHASE_CLASS_MAP[phase] || "";
      return `
        <button type="button" class="clarify-phase-chip ${phaseClass}" data-clarify-phase="${escapeHtml(phase)}">
          <span class="clarify-chip-icon" aria-hidden="true">${PHASE_ICON_SVGS[phase] || ""}</span>
          <span>${escapeHtml(phase)}</span>
        </button>
      `;
    }).join("");

    const msgEl = appendChatMessage({
      sender: "assistant",
      label: "Asistente · Aclaración breve",
      htmlContent: `
        <p>
          Necesito un poco más de detalle para proponer la etapa correcta: <strong>¿qué acción principal realizará sobre los datos?</strong> Elige una fase o descríbelo brevemente:
        </p>
        <div class="clarify-chips-row">
          ${phaseChipsHtml}
        </div>
      `
    });

    msgEl.querySelectorAll("[data-clarify-phase]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosenPhase = btn.dataset.clarifyPhase;
        const contextText = state.pendingAmbiguousPhrase || chosenPhase;
        state.pendingAmbiguousPhrase = null;

        appendChatMessage({
          sender: "user",
          label: "Tú",
          htmlContent: `<p>Enfocarlo como fase de <strong>${escapeHtml(chosenPhase)}</strong>.</p>`
        });

        const draft = createDraftObject({
          name: buildSuggestedSeedName(chosenPhase, contextText),
          phaseType: chosenPhase,
          rationale: buildSeedRationale(chosenPhase)
        });

        appendSeedDraftProposalMessage(
          [draft],
          `Perfecto, preparé este borrador inicial de <strong>${escapeHtml(chosenPhase)}</strong>. Si quieres cambiarle el nombre, solo dímelo (ej. <em>«llámalo Colector Central»</em>).`
        );
      });
    });
  }

  function processNaturalChatInput(rawMessage) {
    const message = String(rawMessage || "").trim();
    if (!message) return;

    appendChatMessage({
      sender: "user",
      label: "Tú",
      htmlContent: `<p>${escapeHtml(message)}</p>`
    });

    const parsed = parseNaturalIntent(message);

    if (parsed.type === "rename") {
      const draft = state.chatDraftsById[parsed.draftId];
      if (draft) {
        const previousName = draft.name;
        draft.name = parsed.newName;
        updateSeedDraftCardDom(draft);

        if (draft.addedPipelineUid) {
          const node = state.pipeline.find((n) => n.uid === draft.addedPipelineUid);
          if (node) {
            node.name = draft.name;
            renderPipeline();
          }
        }
        if (draft.savedWarehouseId) {
          const wh = state.warehouse.find((w) => w.id === draft.savedWarehouseId);
          if (wh) {
            wh.name = draft.name;
            renderWarehouse();
          }
        }

        appendChatMessage({
          sender: "assistant",
          label: "Asistente · Borrador actualizado",
          htmlContent: `<p>Listo, renombré el último borrador de <strong>${escapeHtml(previousName)}</strong> a <strong>${escapeHtml(draft.name)}</strong>.</p>`
        });
        return;
      }
    }

    if (parsed.type === "rephase") {
      const draft = state.chatDraftsById[parsed.draftId];
      if (draft) {
        const previousPhase = draft.phaseType;
        draft.phaseType = parsed.newPhase;
        draft.rationale = buildSeedRationale(parsed.newPhase);
        updateSeedDraftCardDom(draft);

        if (draft.addedPipelineUid) {
          const node = state.pipeline.find((n) => n.uid === draft.addedPipelineUid);
          if (node) {
            node.phaseType = draft.phaseType;
            resetStressResults();
            renderPipeline();
          }
        }
        if (draft.savedWarehouseId) {
          const wh = state.warehouse.find((w) => w.id === draft.savedWarehouseId);
          if (wh) {
            wh.phaseType = draft.phaseType;
            renderWarehouse();
          }
        }

        appendChatMessage({
          sender: "assistant",
          label: "Asistente · Fase actualizada",
          htmlContent: `<p>Actualicé <strong>${escapeHtml(draft.name)}</strong> de <strong>${escapeHtml(previousPhase)}</strong> a <strong>${escapeHtml(draft.phaseType)}</strong>.</p>`
        });
        return;
      }
    }

    if (parsed.type === "ambiguous") {
      appendAmbiguousClarificationMessage(parsed.rawText);
      return;
    }

    const usedColors = [];
    const drafts = parsed.items.map((item) => {
      const d = createDraftObject({
        name: item.name,
        phaseType: item.phaseType,
        rationale: item.rationale,
        usedColors
      });
      usedColors.push(d.colorKey);
      return d;
    });

    const introHtml =
      drafts.length > 1
        ? `Detecté <strong>${drafts.length} etapas en secuencia</strong>. Revisa los borradores propuestos y añádelos al pipeline o al almacén:`
        : `Propongo este borrador inicial según lo que describiste. Puedes añadirlo directo al pipeline o decirme cómo renombrarlo:`;

    appendSeedDraftProposalMessage(drafts, introHtml);
  }

  function handleChatSubmit(event) {
    event.preventDefault();
    const message = els.chatInput.value.trim();
    if (!message) return;
    els.chatInput.value = "";
    processNaturalChatInput(message);
  }

  /* ------------------------------------------------------------------------
     Eventos Generales e Inicialización
     ------------------------------------------------------------------------ */

  function bindEvents() {
    els.loadSlider.addEventListener("input", () => {
      state.loadEvs = parseInt(els.loadSlider.value, 10);
      renderLoadControl();

      // Re-evaluar tableros de Especificar activos frente al nuevo ev/s
      let anySpecChanged = false;
      state.pipeline.forEach((node) => {
        const existingSpec = state.specDraftByNode[node.uid];
        if (existingSpec && state.appliedDecideByNode[node.uid]) {
          const prevBalanced = existingSpec.isBalanced;
          const prevTense = existingSpec.hasTensions;
          evaluateSpecifyBoard(node);
          if (existingSpec.isBalanced !== prevBalanced || existingSpec.hasTensions !== prevTense) {
            anySpecChanged = true;
          }
        }
      });
      if (anySpecChanged) {
        renderPipeline();
      }

      if (state.rightView === "decide") {
        renderDecideView();
      } else if (state.rightView === "specify") {
        renderSpecifyView();
      }

      if (state.lastTestedLoad !== null && state.lastTestedLoad !== state.loadEvs && !state.stressRunning) {
        showStressMessage(
          `Carga cambiada a ${formatEvs(state.loadEvs)}. Pulsa "Ejecutar prueba de estrés" para reevaluar.`,
          "summary-info"
        );
      }
    });

    els.runStressBtn.addEventListener("click", runStressTest);

    // Controles de cabecera (colapsar / expandir panel izquierdo)
    els.toggleLeftPanelBtn.addEventListener("click", () => {
      setLeftPanelCollapsed(!state.leftCollapsed);
    });

    if (els.expandLeftPanelBtn) {
      els.expandLeftPanelBtn.addEventListener("click", () => {
        setLeftPanelCollapsed(false);
      });
    }

    // Botones de navegación del espacio derecho (Descubrir / Decidir / Especificar)
    els.navDiscoverBtn.addEventListener("click", () => {
      state.rightView = "discover";
      state.chatDraftFocusMode = false;
      state.returnToDecide = null;
      state.returnToSpecify = null;
      renderRightWorkspace();
    });

    els.navDecisionsBtn.addEventListener("click", () => {
      state.rightView = "decide";
      state.chatDraftFocusMode = false;
      state.returnToDecide = null;
      state.returnToSpecify = null;
      renderRightWorkspace();
    });

    els.navSpecifyBtn.addEventListener("click", () => {
      state.rightView = "specify";
      state.chatDraftFocusMode = false;
      state.returnToDecide = null;
      state.returnToSpecify = null;
      renderRightWorkspace();
    });

    els.specGoDecideBtn.addEventListener("click", () => {
      state.rightView = "decide";
      renderRightWorkspace();
    });

    els.returnToDecideBtn.addEventListener("click", () => {
      if (state.returnToDecide && state.returnToDecide.nodeUid) {
        const exists = state.pipeline.some((n) => n.uid === state.returnToDecide.nodeUid);
        if (exists) {
          state.activeNodeUid = state.returnToDecide.nodeUid;
        }
      }
      state.returnToDecide = null;
      state.rightView = "decide";
      renderPipeline();
      renderRightWorkspace();
    });

    els.returnToSpecifyBtn.addEventListener("click", () => {
      if (state.returnToSpecify && state.returnToSpecify.nodeUid) {
        const exists = state.pipeline.some((n) => n.uid === state.returnToSpecify.nodeUid);
        if (exists) {
          state.activeNodeUid = state.returnToSpecify.nodeUid;
        }
      }
      state.returnToSpecify = null;
      state.rightView = "specify";
      renderPipeline();
      renderRightWorkspace();
    });

    els.specFlipBtn.addEventListener("click", () => {
      const activeNode = getActiveNode();
      if (!activeNode) return;
      const spec = getOrCreateSpecDraft(activeNode);
      if (!spec.isBalanced) return;
      spec.flipped = !spec.flipped;
      renderSpecifyView();
    });

    els.specUnflipBtn.addEventListener("click", () => {
      const activeNode = getActiveNode();
      if (!activeNode) return;
      const spec = getOrCreateSpecDraft(activeNode);
      spec.flipped = false;
      renderSpecifyView();
    });

    els.copySpecBtn.addEventListener("click", copySpecPrompt);
    els.downloadSpecBtn.addEventListener("click", downloadSpecMarkdown);

    els.applyDecisionBtn.addEventListener("click", applyDecisionToActiveNode);

    els.decideConsultAnalogyBtn.addEventListener("click", () => {
      if (state.decideConsultTargetCardId) {
        jumpFromDecideToDiscover(state.decideConsultTargetCardId);
      }
    });

    // Alternar Chat general / definición desde cabecera DATAFORGE y pestaña colapsada
    const toggleChatHandler = () => {
      if (state.rightView === "chat") {
        exitChatToWorkspace();
      } else {
        openChatView(false);
      }
    };

    els.toggleChatBtn.addEventListener("click", toggleChatHandler);
    if (els.collapsedChatBtn) {
      els.collapsedChatBtn.addEventListener("click", toggleChatHandler);
    }

    if (els.exitChatBtn) {
      els.exitChatBtn.addEventListener("click", exitChatToWorkspace);
    }

    if (els.chatIntentBar) {
      els.chatIntentBar.querySelectorAll(".intent-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          const phrase = chip.dataset.intent || chip.textContent.trim();
          if (els.chatInput) els.chatInput.value = "";
          processNaturalChatInput(phrase);
          if (els.chatInput) els.chatInput.focus();
        });
      });
    }

    els.chatForm.addEventListener("submit", handleChatSubmit);

    window.addEventListener("resize", () => {
      if (state.rightView === "discover" && getActivePhaseType()) {
        renderDiscoverView();
      } else if (state.rightView === "specify" && state.lastSpecEval) {
        drawSpecifyCables(state.lastSpecEval);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (state.pendingDelete) {
        state.pendingDelete = null;
        renderPipeline();
        renderWarehouse();
        renderDeleteZone();
      } else if (state.rightView === "chat") {
        exitChatToWorkspace();
      }
    });
  }

  function init() {
    renderLoadControl();
    renderPipeline();
    renderDeleteZone();
    renderWarehouse();
    renderInitialConversation();
    renderRightWorkspace();
    setupDragZones();
    setupLeftPanelInteractions();
    setupDiscoverInteractions();
    setupDecideWorkbenchInteractions();
    setupSpecifyBoardInteractions();
    bindEvents();
  }

  init();
})();
