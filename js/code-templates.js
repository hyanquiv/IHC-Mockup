/**
 * DATAFORGE — Motor Reactivo Asunción → Código Real Big Data
 * Genera código real sintácticamente resaltado (Python, Kafka CLI, PySpark HDFS/Streaming/Batch)
 * con mapeo exacto de líneas afectadas por cada asunción editable (resaltado ~450 ms).
 */

const CodeTemplates = {
  STAGE_ORDER: ['01', '02', '03', '04', '05'],

  STAGE_META: {
    '01': {
      id: '01',
      filename: '01_producer.py',
      language: 'python',
      langLabel: 'Python · Productor',
      roleLabel: 'Ingesta de Eventos',
      shortTitle: '01 | Ingesta (Productores)',
      railTitle: 'Ingesta de eventos',
      dependencyHint: 'Etapa inicial: emite eventos estructurados hacia el broker de streaming.'
    },
    '02': {
      id: '02',
      filename: '02_kafka_setup.sh',
      language: 'bash',
      langLabel: 'Bash · Apache Kafka',
      roleLabel: 'Mensajería / Streaming',
      shortTitle: '02 | Mensajería (Kafka)',
      railTitle: 'Mensajería / Streaming',
      dependencyHint: 'Requiere Etapa 01 verificada. Desacopla emisores hacia HDFS (03) y Tiempo Real (04).'
    },
    '03': {
      id: '03',
      filename: '03_hdfs_ingest.py',
      language: 'python',
      langLabel: 'PySpark · HDFS',
      roleLabel: 'Almacenamiento Distribuido',
      shortTitle: '03 | Almacenamiento (HDFS)',
      railTitle: 'Almacenamiento HDFS',
      dependencyHint: 'Disponible tras Etapa 02 (en paralelo con Etapa 04). Persiste histórico para Batch (05).'
    },
    '04': {
      id: '04',
      filename: '04_spark_streaming.py',
      language: 'python',
      langLabel: 'PySpark · Structured Streaming',
      roleLabel: 'Procesamiento Tiempo Real',
      shortTitle: '04 | Tiempo Real (Streaming)',
      railTitle: 'Procesamiento Tiempo Real',
      dependencyHint: 'Disponible tras Etapa 02 (en paralelo con Etapa 03). Emite alertas en vivo.'
    },
    '05': {
      id: '05',
      filename: '05_spark_batch.py',
      language: 'python',
      langLabel: 'PySpark · Spark Batch',
      roleLabel: 'Procesamiento Batch',
      shortTitle: '05 | Análisis Batch (Spark)',
      railTitle: 'Procesamiento Batch',
      dependencyHint: 'Requiere Etapa 03 (HDFS) y Etapa 04 (Tiempo Real) verificadas antes de ejecutar reportes históricos.'
    }
  },

  // Esquema de asunciones editables por etapa (controles directos por tipo de dato — Cap. 3)
  ASSUMPTION_SCHEMAS: {
    '01': [
      {
        key: 'producers',
        tier: 'core',
        label: 'Productores concurrentes',
        control: 'chips',
        defaultValue: '2',
        options: [
          {
            value: '1',
            label: '1 (Secuencial)',
            detail: 'Un único proceso lee y envía todas las fuentes en serie.',
            implication: 'Flujo simple de depurar, pero todo el tráfico espera en un solo hilo.'
          },
          {
            value: '2',
            label: '2 fuentes',
            detail: 'Dos hilos/procesos independientes separan telemetría IoT y logs web.',
            implication: 'Paralelismo básico adecuado para cargas bajas o medias (1k–5k ev/s).'
          },
          {
            value: '4',
            label: '4 fuentes',
            detail: 'Cuatro productores emiten en paralelo hacia Kafka repartiendo E/S.',
            implication: 'Evita bloqueos por un único emisor y aprovecha múltiples particiones.'
          },
          {
            value: '8',
            label: '8 fuentes',
            detail: 'Ocho procesos concurrentes maximizan la tasa de escritura al cluster.',
            implication: 'Máxima capacidad de ingesta en picos extremos; requiere suficiente ancho de banda.'
          }
        ],
        help: 'Número de fuentes simultáneas (sensores IoT + logs web) enviando eventos.'
      },
      {
        key: 'format',
        tier: 'core',
        label: 'Formato de serialización',
        control: 'chips',
        defaultValue: 'json',
        options: [
          {
            value: 'json',
            label: 'JSON',
            detail: 'Formato de texto legible humano que repite nombres de campo en cada mensaje.',
            implication: 'Fácil de leer en pruebas, pero ocupa ~45% más ancho de banda y CPU al parsear.'
          },
          {
            value: 'avro',
            label: 'Apache Avro',
            detail: 'Formato binario compacto con esquema tipado separado del payload.',
            implication: 'Reduce drásticamente el tamaño en red y evita errores de esquema aguas abajo.'
          }
        ],
        help: 'Cómo se codifica cada evento antes de viajar por la red hacia Kafka.'
      },
      {
        key: 'compression',
        tier: 'core',
        label: 'Compresión en origen',
        control: 'chips',
        defaultValue: 'none',
        options: [
          {
            value: 'none',
            label: 'Sin compresión',
            detail: 'Envía cada byte sin comprimir directo al socket de red.',
            implication: 'Cero consumo de CPU en emisor, pero satura red y disco en cargas altas.'
          },
          {
            value: 'lz4',
            label: 'LZ4',
            detail: 'Algoritmo de compresión en memoria de muy baja latencia y altísima velocidad.',
            implication: 'Reduce tráfico de red con sobrecarga mínima de CPU; ideal para streaming en vivo.'
          },
          {
            value: 'snappy',
            label: 'Snappy',
            detail: 'Compresor rápido diseñado para equilibrar ratio de compresión y velocidad.',
            implication: 'Buen balance entre tamaño de paquete y uso de procesador en productores.'
          }
        ],
        help: 'Reduce el volumen de bytes enviados por red agrupados en el buffer del productor.'
      },
      {
        key: 'partitionKey',
        tier: 'advanced',
        label: 'Clave de reparto (key)',
        control: 'select',
        defaultValue: 'device_id',
        options: [
          {
            value: 'device_id',
            label: 'device_id (por sensor)',
            detail: 'Hashea el ID del sensor para enviarlo siempre a la misma partición Kafka.',
            implication: 'Preserva el orden cronológico por dispositivo para alertas en tiempo real.'
          },
          {
            value: 'user_id',
            label: 'user_id (por usuario)',
            detail: 'Agrupa todos los eventos de una misma sesión/usuario en una partición fija.',
            implication: 'Mantiene orden por usuario; en IoT puro puede crear particiones desbalanceadas.'
          },
          {
            value: 'none',
            label: 'Sin clave (round-robin)',
            detail: 'Distribuye mensajes por turnos entre todas las particiones sin afinidad.',
            implication: 'Balancea volumen, pero rompe el orden secuencial de eventos de un mismo sensor.'
          }
        ],
        help: 'Define cómo Kafka asigna cada evento a una partición específica.'
      },
      {
        key: 'lingerMs',
        tier: 'advanced',
        label: 'Agrupación micro-lote (linger.ms)',
        control: 'select',
        defaultValue: '0',
        options: [
          {
            value: '0',
            label: '0 ms (envío inmediato)',
            detail: 'Despacha cada mensaje apenas se produce sin esperar más eventos.',
            implication: 'Menor retardo individual, pero multiplica llamadas de red e invalida compresión por lote.'
          },
          {
            value: '10',
            label: '10 ms (óptimo en picos)',
            detail: 'Espera hasta 10 ms para empaquetar decenas de eventos en una sola petición.',
            implication: 'Mejora fuertemente el throughput y la eficiencia de LZ4/Snappy con latencia casi imperceptible.'
          },
          {
            value: '25',
            label: '25 ms (alto rendimiento)',
            detail: 'Acumula micro-lotes más grandes antes de transmitir al broker.',
            implication: 'Maximiza compresión por red, añadiendo hasta 25 ms extra de latencia en origen.'
          }
        ],
        help: 'Tiempo máximo de espera del buffer para agrupar mensajes en un lote compacto.'
      }
    ],

    '02': [
      {
        key: 'partitions',
        tier: 'core',
        label: 'Número de particiones',
        control: 'chips',
        defaultValue: '3',
        options: [
          {
            value: '1',
            label: '1 partición',
            detail: 'Todo el tópico es una única cola secuencial almacenada en un solo broker líder.',
            implication: 'Impide leer en paralelo: solo 1 consumidor activo por grupo, generando cuello de botella.'
          },
          {
            value: '3',
            label: '3 particiones',
            detail: 'Divide el tópico en 3 carriles independientes distribuidos entre brokers.',
            implication: 'Permite hasta 3 lectores paralelos por grupo; suficiente hasta ~5k–10k ev/s.'
          },
          {
            value: '6',
            label: '6 particiones',
            detail: 'Crea 6 carriles paralelos de lectura y escritura en el tópico.',
            implication: 'Soporta cargas de hasta 15k ev/s repartiendo el procesamiento entre 6 tareas.'
          },
          {
            value: '12',
            label: '12 particiones',
            detail: 'Alta fragmentación en 12 carriles para escalado horizontal intenso.',
            implication: 'Gran concurrencia si Spark tiene suficientes ejecutores; consume más descriptores en brokers.'
          }
        ],
        help: 'Unidad de paralelismo en Kafka: define cuántos consumidores leen simultáneamente.'
      },
      {
        key: 'replication',
        tier: 'core',
        label: 'Factor de replicación',
        control: 'chips',
        defaultValue: '1',
        options: [
          {
            value: '1',
            label: 'x1 (sin réplica)',
            detail: 'Cada partición existe en un solo broker sin copias de respaldo.',
            implication: 'Menor latencia de escritura, pero la caída de un nodo provoca pérdida de datos.'
          },
          {
            value: '2',
            label: 'x2',
            detail: 'Mantiene 1 líder y 1 réplica seguidora en brokers distintos.',
            implication: 'Tolera la caída de 1 nodo; exige al menos 2 brokers disponibles.'
          },
          {
            value: '3',
            label: 'x3 (tolerante a fallos)',
            detail: 'Mantiene 1 líder y 2 réplicas sincronizadas (estándar en producción).',
            implication: 'Alta disponibilidad real ante fallos sin detener el pipeline, con triple uso de disco en broker.'
          }
        ],
        help: 'Número de copias de cada partición repartidas entre nodos del cluster Kafka.'
      },
      {
        key: 'consumerGroups',
        tier: 'core',
        label: 'Grupos de consumidores',
        control: 'select',
        defaultValue: '2_independent',
        options: [
          {
            value: '2_independent',
            label: '2 grupos independientes (RT + HDFS)',
            detail: 'Cada ruta (Spark Streaming y el escritor HDFS) lleva su propio puntero de lectura (offset).',
            implication: 'Garantiza arquitectura Lambda: ambos sistemas reciben el 100% de los eventos sin interferirse.'
          },
          {
            value: '1_shared',
            label: '1 grupo compartido (compiten)',
            detail: 'Tiempo Real y HDFS comparten el mismo consumer group y se reparten los mensajes.',
            implication: 'Cada evento va a uno OR otro destino, perdiendo ~50% de eventos en alertas o histórico.'
          }
        ],
        help: 'Determina si los consumidores reciben copias completas del flujo o se reparten eventos.'
      },
      {
        key: 'topicName',
        tier: 'advanced',
        label: 'Nombre del tópico Kafka',
        control: 'select',
        defaultValue: 'eventos-plataforma',
        options: [
          {
            value: 'eventos-plataforma',
            label: 'eventos-plataforma',
            detail: 'Canal unificado para eventos de plataforma y sensores en producción.',
            implication: 'Centraliza el bus de mensajería siguiendo la convención estándar del proyecto.'
          },
          {
            value: 'telemetria-iot',
            label: 'telemetria-iot',
            detail: 'Canal específico orientado únicamente a tramas de sensores IoT.',
            implication: 'Útil si separas fuentes IoT del tráfico web en tópicos dedicados.'
          }
        ],
        help: 'Identificador lógico del canal donde publican productores y leen las dos rutas.'
      },
      {
        key: 'retentionHours',
        tier: 'advanced',
        label: 'Retención temporal en disco',
        control: 'chips',
        defaultValue: '24',
        options: [
          {
            value: '6',
            label: '6 horas',
            detail: 'Conserva mensajes en el log de Kafka durante 6 horas antes de purgarlos.',
            implication: 'Bajo uso de disco, pero deja poco margen de recuperación si HDFS cae por mantenimiento.'
          },
          {
            value: '24',
            label: '24 horas',
            detail: 'Ventana diaria de retención en disco para re-consumir eventos.',
            implication: 'Permite recuperar fallos ocurridos durante la jornada laboral completa.'
          },
          {
            value: '72',
            label: '72 horas',
            detail: 'Retiene 3 días de eventos en los discos de Kafka.',
            implication: 'Resiliencia de fin de semana frente a caídas prolongadas de almacenamiento; requiere más disco.'
          }
        ],
        help: 'Cuánto tiempo guarda Kafka los mensajes por si algún consumidor necesita re-leerlos.'
      }
    ],

    '03': [
      {
        key: 'fileFormat',
        tier: 'core',
        label: 'Formato de archivo en HDFS',
        control: 'chips',
        defaultValue: 'parquet',
        options: [
          {
            value: 'parquet',
            label: 'Parquet (columnar)',
            detail: 'Almacena datos por columnas con estadísticas min/max y compatibilidad nativa con Spark.',
            implication: 'Ahorra ~70% de espacio y acelera Spark Batch leyendo solo las columnas consultadas.'
          },
          {
            value: 'orc',
            label: 'ORC (columnar)',
            detail: 'Formato columnar altamente optimizado para el ecosistema Hadoop/Hive.',
            implication: 'Excelente compresión y saltos por índice; muy sólido para cargas analíticas pesadas.'
          },
          {
            value: 'csv',
            label: 'CSV (texto plano)',
            detail: 'Guarda cada registro como texto separado por comas sin esquema ni tipos.',
            implication: 'Fácil de inspeccionar manualmente, pero multiplica espacio x3 y obliga a escanear todo el archivo.'
          }
        ],
        help: 'Define cómo se estructuran físicamente los bytes dentro de los DataNodes de HDFS.'
      },
      {
        key: 'compression',
        tier: 'core',
        label: 'Compresión columnar',
        control: 'chips',
        defaultValue: 'snappy',
        options: [
          {
            value: 'none',
            label: 'Sin compresión',
            detail: 'Persiste columnas sin compresión adicional en los bloques.',
            implication: 'Rápido al escribir, pero desperdicia espacio replicado x3 y ancho de banda de disco.'
          },
          {
            value: 'snappy',
            label: 'Snappy',
            detail: 'Compresión columnar rápida optimizada para lectura veloz en Spark.',
            implication: 'Equilibrio clásico entre bajo consumo de CPU y reducción notable de almacenamiento.'
          },
          {
            value: 'zstd',
            label: 'Zstandard (Zstd)',
            detail: 'Compresor moderno con ratio superior manteniendo alta velocidad de descompresión.',
            implication: 'Reduce hasta ~35% extra de disco frente a Snappy; excelente para históricos replicados x3.'
          }
        ],
        help: 'Compresión interna de cada bloque almacenado en HDFS.'
      },
      {
        key: 'hdfsReplication',
        tier: 'core',
        label: 'Replicación HDFS (dfs.replication)',
        control: 'chips',
        defaultValue: '3',
        options: [
          {
            value: '1',
            label: 'x1 (sin respaldo)',
            detail: 'Guarda 1 sola copia de cada bloque en un único DataNode.',
            implication: 'Cualquier falla de disco o reinicio provoca pérdida permanente de histórico.'
          },
          {
            value: '2',
            label: 'x2',
            detail: 'Replica cada bloque en 2 DataNodes distintos del cluster.',
            implication: 'Tolera caída de 1 nodo con menor costo de almacenamiento que x3.'
          },
          {
            value: '3',
            label: 'x3 (estándar HDFS)',
            detail: 'Copia cada bloque en 2 nodos del mismo rack y 1 de otro rack distinto.',
            implication: 'Resistencia estándar de Hadoop frente a fallo simultáneo de nodos o switch de rack.'
          }
        ],
        help: 'Número de copias físicas de cada bloque distribuidas en los DataNodes.'
      },
      {
        key: 'blockSizeMb',
        tier: 'advanced',
        label: 'Tamaño de bloque HDFS',
        control: 'chips',
        defaultValue: '128',
        options: [
          {
            value: '64',
            label: '64 MB',
            detail: 'Divide archivos en bloques más pequeños de 64 MB.',
            implication: 'Genera el doble de metadatos en el NameNode que 128 MB bajo volúmenes grandes.'
          },
          {
            value: '128',
            label: '128 MB',
            detail: 'Tamaño estándar moderno de HDFS para equilibrar tareas Map/Spark.',
            implication: 'Evita fragmentar metadatos en el NameNode y da una unidad ideal de lectura a Spark Batch.'
          },
          {
            value: '256',
            label: '256 MB',
            detail: 'Bloques grandes orientados a archivos históricos muy masivos.',
            implication: 'Reduce metadatos al mínimo; con poco volumen puede reducir el número de tareas paralelas.'
          }
        ],
        help: 'Tamaño de cada fragmento físico administrado por el NameNode.'
      },
      {
        key: 'partitionBy',
        tier: 'advanced',
        label: 'Particionado de directorios',
        control: 'select',
        defaultValue: 'fecha',
        options: [
          {
            value: 'fecha',
            label: 'Por fecha (/fecha=YYYY-MM-DD/)',
            detail: 'Organiza los archivos en subcarpetas por día calendario.',
            implication: 'Permite a Spark Batch saltar carpetas completas cuando filtra por rango de fechas.'
          },
          {
            value: 'fecha_tipo',
            label: 'Por fecha y tipo (/fecha=.../tipo=.../)',
            detail: 'Subdivide cada día por categoría de evento.',
            implication: 'Acelera filtros por tipo, aunque aumenta riesgo de muchos archivos pequeños si hay pocos eventos/tipo.'
          },
          {
            value: 'none',
            label: 'Sin particionado (carpeta única)',
            detail: 'Mezcla todos los días históricos dentro de un único directorio raíz.',
            implication: 'Obliga a Spark Batch a leer el 100% del histórico incluso si solo pides los datos de ayer.'
          }
        ],
        help: 'Estructura de carpetas en HDFS que habilita o bloquea el podado de particiones.'
      },
      {
        key: 'compactionTrigger',
        tier: 'advanced',
        label: 'Ventana de escritura / compactación',
        control: 'select',
        defaultValue: '1 minute',
        options: [
          {
            value: '10 seconds',
            label: '10 s (muchos archivos pequeños)',
            detail: 'Cierra y abre archivos nuevos en HDFS cada 10 segundos.',
            implication: 'Crea el "Small Files Problem" que agota la RAM del NameNode y frena Spark.'
          },
          {
            value: '1 minute',
            label: '1 minuto (equilibrado)',
            detail: 'Agrupa eventos durante 60 s antes de consolidar un archivo Parquet.',
            implication: 'Balance práctico entre visibilidad pronta en histórico y tamaño saludable de archivo.'
          },
          {
            value: '5 minutes',
            label: '5 minutos (bloques óptimos 128 MB)',
            detail: 'Acumula 5 minutos de streaming para acercarse al bloque completo de 128 MB.',
            implication: 'Óptimo para salud del NameNode y velocidad máxima de lectura en análisis Batch.'
          }
        ],
        help: 'Frecuencia con la que se cierran archivos nuevos dentro de HDFS.'
      }
    ],

    '04': [
      {
        key: 'windowDuration',
        tier: 'core',
        label: 'Ventana temporal (window)',
        control: 'chips',
        defaultValue: '5 seconds',
        options: [
          {
            value: '5 seconds',
            label: '5 segundos',
            detail: 'Calcula promedios, conteos y alertas cada 5 segundos de tiempo de evento.',
            implication: 'Detección casi instantánea; exige buena paralelización para procesar a tiempo en picos.'
          },
          {
            value: '10 seconds',
            label: '10 segundos',
            detail: 'Agrupa eventos en bloques de 10 segundos para métricas en vivo.',
            implication: 'Estabiliza ráfagas de red y reduce presión de escritura frente a 5 segundos.'
          },
          {
            value: '30 seconds',
            label: '30 segundos',
            detail: 'Ventana más amplia de medio minuto por cálculo de alerta.',
            implication: 'Menor carga de cálculo por micro-batch, a costa de avisar anomalías hasta 30 s después.'
          }
        ],
        help: 'Intervalo de tiempo de evento usado para agrupar métricas y disparar alertas.'
      },
      {
        key: 'watermark',
        tier: 'core',
        label: 'Watermark (eventos tardíos)',
        control: 'chips',
        defaultValue: '10 seconds',
        options: [
          {
            value: 'none',
            label: 'Sin watermark',
            detail: 'Mantiene abiertas en RAM todas las ventanas históricas indefinidamente.',
            implication: 'Riesgo crítico de OutOfMemoryError al crecer el estado sin límite con el paso de las horas.'
          },
          {
            value: '10 seconds',
            label: '10 segundos',
            detail: 'Tolera retrasos de red de hasta 10 s y luego limpia el estado viejo de memoria.',
            implication: 'Equilibrio seguro entre precisión de alertas y memoria RAM acotada y estable.'
          },
          {
            value: '30 seconds',
            label: '30 segundos',
            detail: 'Espera hasta 30 s eventos retrasados de sensores móviles antes de cerrar la ventana.',
            implication: 'Captura mayor porcentaje de tramas tardías, reteniendo 3× más ventanas activas en RAM.'
          }
        ],
        help: 'Límite de tolerancia temporal tras el cual Spark descarta estado antiguo de RAM.'
      },
      {
        key: 'shufflePartitions',
        tier: 'core',
        label: 'Paralelismo (shuffle.partitions)',
        control: 'chips',
        defaultValue: '3',
        options: [
          {
            value: '1',
            label: '1 tarea',
            detail: 'Ejecuta toda la agregación de streaming en un único hilo.',
            implication: 'Satura rápidamente la CPU y genera retrasos crecientes (lag) cuando Kafka envía desde varias particiones.'
          },
          {
            value: '3',
            label: '3 tareas',
            detail: 'Reparte las agregaciones por clave en 3 tareas concurrentes.',
            implication: 'Alineado con tópicos de 3 particiones; buen balance en cargas de 1k–5k ev/s.'
          },
          {
            value: '6',
            label: '6 tareas',
            detail: 'Paraleliza el shuffle de estado en 6 tareas simultáneas.',
            implication: 'Ideal cuando Kafka opera con 6 particiones o en ráfagas de hasta 15k ev/s.'
          },
          {
            value: '12',
            label: '12 tareas',
            detail: 'Divide el estado de ventana en 12 tareas paralelas.',
            implication: 'Máxima concurrencia en nodos multi-core; añade pequeño overhead de coordinación si la carga es mínima.'
          }
        ],
        help: 'Número de tareas usadas en Spark al agrupar por ventana o dispositivo.'
      },
      {
        key: 'outputMode',
        tier: 'advanced',
        label: 'Modo de escritura (outputMode)',
        control: 'chips',
        defaultValue: 'update',
        options: [
          {
            value: 'update',
            label: 'update',
            detail: 'Emite únicamente las filas de ventanas cuyos contadores cambiaron en este micro-lote.',
            implication: 'Minimiza tráfico de salida e integra con alertas en tiempo real sin reenviar todo.'
          },
          {
            value: 'append',
            label: 'append',
            detail: 'Emite cada ventana una sola vez cuando su watermark expira y ya no cambiará.',
            implication: 'Garantiza resultados definitivos sin duplicados, aunque retrasa la alerta hasta cerrar watermark.'
          },
          {
            value: 'complete',
            label: 'complete',
            detail: 'Reescribe toda la tabla completa acumulada desde el inicio en cada tick.',
            implication: 'Imposible de sostener bajo alto volumen porque el tráfico de salida crece sin fin.'
          }
        ],
        help: 'Controla qué resultados de las ventanas se escriben hacia el tablero o servicio de alertas.'
      },
      {
        key: 'checkpoint',
        tier: 'advanced',
        label: 'Checkpoint distribuido en HDFS',
        control: 'chips',
        defaultValue: 'enabled',
        options: [
          {
            value: 'enabled',
            label: 'Activado',
            detail: 'Guarda offsets procesados y estado de ventanas en HDFS de forma atómica.',
            implication: 'Permite recuperar el cálculo exactamente donde quedó si un worker de Spark cae.'
          },
          {
            value: 'disabled',
            label: 'Desactivado',
            detail: 'No persiste offsets ni estado entre reinicios del job.',
            implication: 'Cualquier reinicio pierde las ventanas abiertas y rompe la garantía exactly-once.'
          }
        ],
        help: 'Mecanismo de recuperación ante fallos para Spark Structured Streaming.'
      }
    ],

    '05': [
      {
        key: 'aqeEnabled',
        tier: 'core',
        label: 'Ejecución Adaptativa (AQE)',
        control: 'chips',
        defaultValue: 'false',
        options: [
          {
            value: 'false',
            label: 'Desactivado (estático)',
            detail: 'Usa el plan físico fijo decidido antes de conocer el tamaño real de las particiones.',
            implication: 'Vulnerable a "data skew": si un día o sensor tiene 10× más datos, esa tarea frena todo el job.'
          },
          {
            value: 'true',
            label: 'Activado (true)',
            detail: 'Re-optimiza planes en tiempo de ejecución: fusiona particiones pequeñas y divide las desbalanceadas.',
            implication: 'Evita cuellos de botella por datos desiguales en reportes históricos masivos.'
          }
        ],
        help: 'Adaptive Query Execution de Spark 3 para ajustar el plan durante la corrida.'
      },
      {
        key: 'partitionPruning',
        tier: 'core',
        label: 'Filtrado por partición de fecha',
        control: 'chips',
        defaultValue: 'date_range',
        options: [
          {
            value: 'date_range',
            label: 'Podado por rango de fecha',
            detail: 'Lee únicamente las subcarpetas /fecha=.../ que coinciden con el filtro SQL/DataFrame.',
            implication: 'Reduce lectura de disco HDFS en órdenes de magnitud al consultar solo semanas o meses.'
          },
          {
            value: 'full_scan',
            label: 'Escaneo completo',
            detail: 'Abre y procesa absolutamente todos los archivos históricos existentes en /data/raw/.',
            implication: 'Desperdicia red, CPU y DataNodes I/O; los reportes diarios se vuelven cada vez más lentos.'
          }
        ],
        help: 'Estrategia de acceso sobre los directorios históricos persistidos en HDFS.'
      },
      {
        key: 'outputFormat',
        tier: 'core',
        label: 'Formato del reporte (/data/gold/)',
        control: 'chips',
        defaultValue: 'parquet',
        options: [
          {
            value: 'parquet',
            label: 'Parquet',
            detail: 'Persiste el agregado final Gold en formato columnar comprimido con metadatos.',
            implication: 'Listo para herramientas BI, consultas SQL ultrarrápidas y mínimo espacio.'
          },
          {
            value: 'json',
            label: 'JSON',
            detail: 'Genera archivos de texto JSON por cada registro agregado.',
            implication: 'Compatible con APIs web simples, pero lento para herramientas analíticas masivas.'
          },
          {
            value: 'csv',
            label: 'CSV',
            detail: 'Exporta tabla plana en texto separado por comas.',
            implication: 'Útil solo para hojas de cálculo pequeñas; pierde tipos numéricos y compresión columnar.'
          }
        ],
        help: 'Formato analítico de salida donde se publican los KPIs consolidados del equipo.'
      },
      {
        key: 'sourcePath',
        tier: 'advanced',
        label: 'Ruta origen en HDFS',
        control: 'select',
        defaultValue: 'hdfs://namenode:9000/data/raw/',
        options: [
          {
            value: 'hdfs://namenode:9000/data/raw/',
            label: 'hdfs://namenode:9000/data/raw/',
            detail: 'Apunta a la raíz del lago crudo para filtrar dinámicamente múltiples fechas.',
            implication: 'Permite calcular acumulados multi-día o semanales aprovechando partition pruning.'
          },
          {
            value: 'hdfs://namenode:9000/data/raw/fecha=2025-05-01/',
            label: '.../data/raw/fecha=2025-05-01/',
            detail: 'Fija la lectura estrictamente a la carpeta de una única fecha puntual.',
            implication: 'Útil para reprocesar un día aislado sin tocar el resto del histórico.'
          }
        ],
        help: 'Ubicación física en HDFS desde donde Spark Batch ingiere el histórico.'
      },
      {
        key: 'writeMode',
        tier: 'advanced',
        label: 'Modo de escritura destino',
        control: 'chips',
        defaultValue: 'overwrite',
        options: [
          {
            value: 'overwrite',
            label: 'overwrite',
            detail: 'Reemplaza los resultados de la partición destino garantizando idempotencia al re-ejecutar.',
            implication: 'Evita filas duplicadas si lanzas el reporte dos veces por error.'
          },
          {
            value: 'append',
            label: 'append',
            detail: 'Añade nuevos archivos encima de los ya existentes en la carpeta destino.',
            implication: 'Puede duplicar métricas históricas si se reintenta un job fallido sin limpieza previa.'
          }
        ],
        help: 'Comportamiento al guardar el resumen diario en /data/gold/.'
      }
    ]
  },

  getDefaultParams(stageId) {
    const schema = this.ASSUMPTION_SCHEMAS[stageId] || [];
    const params = {};
    schema.forEach(item => {
      params[item.key] = item.defaultValue;
    });
    return params;
  },

  // Genera líneas estructuradas: [{ text, tags: string[] }]
  buildCodeLines(stageId, params, customAssumptions = [], upstreamContext = {}) {
    const p = { ...this.getDefaultParams(stageId), ...(params || {}) };
    const topic = upstreamContext.topicName || p.topicName || 'eventos-plataforma';
    const upstreamFormat = upstreamContext.fileFormat || 'parquet';
    const lines = [];
    const add = (text, tags = []) => lines.push({ text, tags });

    if (stageId === '01') {
      const numProd = parseInt(p.producers, 10) || 2;
      const isAvro = p.format === 'avro';
      const hasKey = p.partitionKey !== 'none';
      const compArg = p.compression !== 'none' ? `'${p.compression}'` : 'None';

      add('# Etapa 01 — Productor concurrente de eventos en Python (01_producer.py)', ['meta']);
      add('import json, time, uuid', ['format']);
      if (isAvro) {
        add('import io, fastavro  # Serialización binaria Apache Avro con esquema validado', ['format']);
      }
      add('from concurrent.futures import ThreadPoolExecutor', ['producers']);
      add('from kafka import KafkaProducer', ['meta']);
      add('');
      if (isAvro) {
        add("AVRO_SCHEMA = {'type': 'record', 'name': 'Evento', 'fields': [{'name': 'id', 'type': 'string'}, {'name': 'valor', 'type': 'double'}]}", ['format']);
        add('def encode_payload(ev):', ['format']);
        add('    buf = io.BytesIO(); fastavro.schemaless_writer(buf, AVRO_SCHEMA, ev); return buf.getvalue()', ['format']);
      } else {
        add("encode_payload = lambda ev: json.dumps(ev).encode('utf-8')", ['format']);
      }
      add('');
      add('producer = KafkaProducer(', ['meta']);
      add("    bootstrap_servers=['kafka-broker:9092'],", ['meta']);
      add(
        hasKey
          ? "    key_serializer=lambda k: str(k).encode('utf-8'),"
          : '    key_serializer=None,  # Envío round-robin sin clave de partición',
        ['partitionKey']
      );
      add('    value_serializer=encode_payload,', ['format']);
      add(`    compression_type=${compArg},`, ['compression']);
      add(`    linger_ms=${parseInt(p.lingerMs, 10) || 0},`, ['lingerMs']);
      add("    acks='all'", ['meta']);
      add(')');
      add('');
      add('def emitir_fuente(fuente_id):', ['producers']);
      add(`    evento = {'${hasKey ? p.partitionKey : 'source_id'}': f'src-{fuente_id}', 'ts': time.time(), 'valor': 42.5, 'tipo': 'sensor'}`, ['partitionKey', 'format']);
      add(
        hasKey
          ? `    producer.send('${topic}', key=evento['${p.partitionKey}'], value=evento)`
          : `    producer.send('${topic}', value=evento)`,
        ['partitionKey', 'upstream']
      );
      add('');
      add(`with ThreadPoolExecutor(max_workers=${numProd}) as pool:  # ${numProd} productor(es) en paralelo`, ['producers']);
      add(`    list(pool.map(emitir_fuente, range(1, ${numProd + 1})))`, ['producers']);
      add('producer.flush()', ['meta']);
    } else if (stageId === '02') {
      const parts = parseInt(p.partitions, 10) || 3;
      const repl = parseInt(p.replication, 10) || 1;
      const retHours = parseInt(p.retentionHours, 10) || 24;
      const retMs = retHours * 3600 * 1000;
      const twoGroups = p.consumerGroups === '2_independent';

      add('# Etapa 02 — Configuración de tópico y consumo en Apache Kafka (02_kafka_setup.sh)', ['meta']);
      add(`kafka-topics.sh --create --if-not-exists \\`, ['meta']);
      add(`  --bootstrap-server kafka-broker:9092 \\`, ['meta']);
      add(`  --topic ${p.topicName} \\`, ['topicName']);
      add(`  --partitions ${parts} \\`, ['partitions']);
      add(`  --replication-factor ${repl} \\`, ['replication']);
      add(`  --config retention.ms=${retMs}  # Retención: ${retHours} horas`, ['retentionHours']);
      add('');
      add('# Definición de grupos de consumidores en Python (kafka-python)', ['consumerGroups']);
      if (twoGroups) {
        add(`# Dos grupos independientes: ambos reciben el 100% de los eventos sin bloquearse`, ['consumerGroups']);
        add(`rt_consumer = KafkaConsumer('${p.topicName}', group_id='grupo-tiempo-real', bootstrap_servers=['kafka-broker:9092'])`, ['consumerGroups', 'topicName']);
        add(`hdfs_consumer = KafkaConsumer('${p.topicName}', group_id='grupo-hdfs', bootstrap_servers=['kafka-broker:9092'])`, ['consumerGroups', 'topicName']);
      } else {
        add(`# Advertencia: 1 solo grupo compartido reparte eventos entre RT y HDFS (cada ruta ve solo la mitad)`, ['consumerGroups']);
        add(`shared_consumer = KafkaConsumer('${p.topicName}', group_id='grupo-unico-compartido', bootstrap_servers=['kafka-broker:9092'])`, ['consumerGroups', 'topicName']);
      }
      add(`# Capacidad paralela activa: ${parts} particiones · replicación x${repl}`, ['partitions', 'replication']);
    } else if (stageId === '03') {
      const repl = parseInt(p.hdfsReplication, 10) || 3;
      const blockMb = parseInt(p.blockSizeMb, 10) || 128;
      const blockBytes = blockMb * 1024 * 1024;
      const fmt = p.fileFormat || 'parquet';
      const comp = p.compression || 'snappy';
      const partBy = p.partitionBy || 'fecha';
      const trigger = p.compactionTrigger || '1 minute';

      add('# Etapa 03 — Ingesta distribuida y persistencia en HDFS (03_hdfs_ingest.py)', ['meta']);
      add(`# Comando previo HDFS: hdfs dfs -mkdir -p /data/raw && hdfs dfs -setrep -w ${repl} /data/raw`, ['hdfsReplication']);
      add('from pyspark.sql import SparkSession', ['meta']);
      add('from pyspark.sql.functions import col, to_date, from_json', ['partitionBy']);
      add('');
      add('spark = (SparkSession.builder.appName("DataForge-HDFS-Sink")', ['meta']);
      add(`    .config("spark.hadoop.dfs.replication", "${repl}")`, ['hdfsReplication']);
      add(`    .config("spark.hadoop.dfs.blocksize", "${blockBytes}")  # ${blockMb} MB por bloque`, ['blockSizeMb']);
      add('    .getOrCreate())', ['meta']);
      add('');
      add('raw_stream = (spark.readStream.format("kafka")', ['upstream']);
      add('    .option("kafka.bootstrap.servers", "kafka-broker:9092")', ['meta']);
      add(`    .option("subscribe", "${topic}")`, ['upstream']);
      add('    .option("kafka.group.id", "grupo-hdfs").load())', ['upstream']);
      add('');
      add('writer = (raw_stream.selectExpr("CAST(value AS STRING) AS payload", "to_date(timestamp) AS fecha")', ['partitionBy']);
      add(`    .writeStream.format("${fmt}")`, ['fileFormat']);
      add(`    .option("compression", "${comp}")`, ['compression']);
      add('    .option("path", "hdfs://namenode:9000/data/raw/")', ['meta']);
      add('    .option("checkpointLocation", "hdfs://namenode:9000/checkpoints/hdfs-sink/")', ['meta']);
      if (partBy === 'fecha') {
        add('    .partitionBy("fecha")', ['partitionBy']);
      } else if (partBy === 'fecha_tipo') {
        add('    .partitionBy("fecha", "tipo")', ['partitionBy']);
      } else {
        add('    # Sin .partitionBy() — todos los archivos se mezclan en /data/raw/', ['partitionBy']);
      }
      add(`    .trigger(processingTime="${trigger}")`, ['compactionTrigger']);
      add('    .start())', ['meta']);
    } else if (stageId === '04') {
      const win = p.windowDuration || '5 seconds';
      const wm = p.watermark || '10 seconds';
      const mode = p.outputMode || 'update';
      const shuffle = parseInt(p.shufflePartitions, 10) || 3;
      const ckpt = p.checkpoint === 'enabled';

      add('# Etapa 04 — Procesamiento continuo en Spark Structured Streaming (04_spark_streaming.py)', ['meta']);
      add('from pyspark.sql import SparkSession', ['meta']);
      add('from pyspark.sql.functions import window, col, count, avg', ['windowDuration']);
      add('');
      add('spark = (SparkSession.builder.appName("DataForge-Realtime")', ['meta']);
      add(`    .config("spark.sql.shuffle.partitions", "${shuffle}")`, ['shufflePartitions', 'upstream']);
      add('    .getOrCreate())', ['meta']);
      add('');
      add('rt_df = (spark.readStream.format("kafka")', ['meta']);
      add('    .option("kafka.bootstrap.servers", "kafka-broker:9092")', ['meta']);
      add(`    .option("subscribe", "${topic}")`, ['upstream']);
      add('    .option("kafka.group.id", "grupo-tiempo-real").load())', ['upstream']);
      add('');
      if (wm !== 'none') {
        add(`alertas = (rt_df.withWatermark("timestamp", "${wm}")`, ['watermark']);
      } else {
        add('alertas = (rt_df  # Sin withWatermark: riesgo de desbordar memoria de estado', ['watermark']);
      }
      add(`    .groupBy(window(col("timestamp"), "${win}"), col("tipo"))`, ['windowDuration']);
      add('    .agg(count("*").alias("eventos"), avg("valor").alias("promedio")))', ['windowDuration']);
      add('');
      add('query = (alertas.writeStream', ['meta']);
      add(`    .outputMode("${mode}")`, ['outputMode']);
      if (ckpt) {
        add('    .option("checkpointLocation", "hdfs://namenode:9000/checkpoints/realtime/")', ['checkpoint']);
      } else {
        add('    # Sin checkpointLocation: ante reinicios se pierde el estado de ventanas', ['checkpoint']);
      }
      add('    .format("console").option("truncate", "false").start())', ['meta']);
    } else if (stageId === '05') {
      const srcPath = p.sourcePath || 'hdfs://namenode:9000/data/raw/';
      const aqe = p.aqeEnabled === 'true';
      const prune = p.partitionPruning === 'date_range';
      const mode = p.writeMode || 'overwrite';
      const outFmt = p.outputFormat || 'parquet';

      add('# Etapa 05 — Análisis histórico masivo en Apache Spark Batch (05_spark_batch.py)', ['meta']);
      add('from pyspark.sql import SparkSession', ['meta']);
      add('from pyspark.sql.functions import col, avg, count, max as spark_max', ['meta']);
      add('');
      add('spark = (SparkSession.builder.appName("DataForge-Batch-Analytics")', ['meta']);
      add(`    .config("spark.sql.adaptive.enabled", "${aqe ? 'true' : 'false'}")`, ['aqeEnabled']);
      add(`    .config("spark.sql.adaptive.coalescePartitions.enabled", "${aqe ? 'true' : 'false'}")`, ['aqeEnabled']);
      add('    .getOrCreate())', ['meta']);
      add('');
      add(`df_hist = spark.read.format("${upstreamFormat}").load("${srcPath}")`, ['sourcePath', 'upstream']);
      if (prune) {
        add('df_filtrado = df_hist.filter((col("fecha") >= "2025-05-01") & col("valor").isNotNull())', ['partitionPruning']);
      } else {
        add('df_filtrado = df_hist.filter(col("valor").isNotNull())  # Escaneo completo sin podado por fecha', ['partitionPruning']);
      }
      add('');
      add('reporte = (df_filtrado.groupBy("fecha", "tipo")', ['meta']);
      add('    .agg(count("*").alias("total_eventos"), avg("valor").alias("promedio"), spark_max("valor").alias("pico")))', ['meta']);
      add('');
      add(`(reporte.write.mode("${mode}")`, ['writeMode']);
      add(`    .format("${outFmt}")`, ['outputFormat']);
      add('    .save("hdfs://namenode:9000/data/gold/reporte_consolidado/"))', ['outputFormat']);
    }

    // Añadir asunciones personalizadas del estudiante al final del script y mapearlas
    if (Array.isArray(customAssumptions) && customAssumptions.length > 0) {
      add('');
      add('# Parámetros adicionales definidos por el estudiante:', ['custom']);
      customAssumptions.forEach((item, idx) => {
        const clean = String(item || '').replace(/\r?\n/g, ' ').trim();
        if (clean) {
          add(`# [Asunción +${idx + 1}] ${clean}`, ['custom', `custom:${idx}`]);
        }
      });
    }

    return lines;
  },

  generateStageCode(stageId, params, customAssumptions = [], upstreamContext = {}, changedKeys = []) {
    const lineObjs = this.buildCodeLines(stageId, params, customAssumptions, upstreamContext);
    const keySet = new Set(Array.isArray(changedKeys) ? changedKeys : (changedKeys ? [changedKeys] : []));
    const affectedLines = [];

    lineObjs.forEach((line, idx) => {
      const lineNum = idx + 1;
      if (line.tags && line.tags.some(t => keySet.has(t))) {
        affectedLines.push(lineNum);
      }
    });

    const rawCode = lineObjs.map(l => l.text).join('\n');
    return {
      lines: lineObjs,
      rawCode,
      affectedLines
    };
  },

  // Resaltado sintáctico ligero sin dependencias externas (WCAG AA >= 4.5:1 en Claro y Oscuro)
  highlightLine(rawText, language = 'python') {
    const esc = (s) => String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const text = String(rawText || '');
    if (!text) return '&nbsp;';

    // Separar comentario al final de la línea (respetando comillas)
    let commentIdx = -1;
    let inSingle = false;
    let inDouble = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === "'" && !inDouble) inSingle = !inSingle;
      else if (ch === '"' && !inSingle) inDouble = !inDouble;
      else if (ch === '#' && !inSingle && !inDouble) {
        commentIdx = i;
        break;
      }
    }

    const codePart = commentIdx >= 0 ? text.slice(0, commentIdx) : text;
    const commentPart = commentIdx >= 0 ? text.slice(commentIdx) : '';

    let html = '';
    const tokens = [];
    // Tokenizar strings primero para no colorear palabras clave dentro de cadenas
    const strRegex = /('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g;
    let lastIndex = 0;
    let match;
    while ((match = strRegex.exec(codePart)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({ type: 'code', value: codePart.slice(lastIndex, match.index) });
      }
      tokens.push({ type: 'str', value: match[0] });
      lastIndex = strRegex.lastIndex;
    }
    if (lastIndex < codePart.length) {
      tokens.push({ type: 'code', value: codePart.slice(lastIndex) });
    }

    const pyTokenRegex = /\b(import|from|def|return|with|as|lambda|if|else|for|in|and|or|not|None|True|False)\b|\b([A-Za-z_][A-Za-z0-9_]*)(?=\s*\()|\b(\d+(?:\.\d+)?)\b/g;
    const bashTokenRegex = /\b(kafka-topics\.sh|hdfs|dfs|export)\b|(--[a-zA-Z0-9-]+)|\b([A-Za-z_][A-Za-z0-9_]*)(?=\s*\()|\b(\d+(?:\.\d+)?)\b/g;

    tokens.forEach(tok => {
      if (tok.type === 'str') {
        html += `<span class="tok-str">${esc(tok.value)}</span>`;
      } else {
        const seg = esc(tok.value);
        if (language === 'bash') {
          html += seg.replace(bashTokenRegex, (m, cmd, flag, fn, num) => {
            if (cmd) return `<span class="tok-kw">${cmd}</span>`;
            if (flag) return `<span class="tok-flag">${flag}</span>`;
            if (fn) return `<span class="tok-fn">${fn}</span>`;
            if (num) return `<span class="tok-num">${num}</span>`;
            return m;
          });
        } else {
          html += seg.replace(pyTokenRegex, (m, kw, fn, num) => {
            if (kw) return `<span class="tok-kw">${kw}</span>`;
            if (fn) return `<span class="tok-fn">${fn}</span>`;
            if (num) return `<span class="tok-num">${num}</span>`;
            return m;
          });
        }
      }
    });

    if (commentPart) {
      html += `<span class="tok-cmt">${esc(commentPart)}</span>`;
    }
    return html;
  }
};

window.CodeTemplates = CodeTemplates;
