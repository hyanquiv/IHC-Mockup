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
          { value: '1', label: '1 (Secuencial)' },
          { value: '2', label: '2 fuentes' },
          { value: '4', label: '4 fuentes' },
          { value: '8', label: '8 fuentes' }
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
          { value: 'json', label: 'JSON' },
          { value: 'avro', label: 'Apache Avro' }
        ],
        help: 'JSON es legible; Apache Avro reduce ~45% el tamaño de red con esquema estricto.'
      },
      {
        key: 'compression',
        tier: 'core',
        label: 'Compresión en origen',
        control: 'chips',
        defaultValue: 'none',
        options: [
          { value: 'none', label: 'Sin compresión' },
          { value: 'lz4', label: 'LZ4' },
          { value: 'snappy', label: 'Snappy' }
        ],
        help: 'LZ4 y Snappy reducen el ancho de banda bajo cargas críticas (15k ev/s).'
      },
      {
        key: 'partitionKey',
        tier: 'advanced',
        label: 'Clave de reparto (key)',
        control: 'select',
        defaultValue: 'device_id',
        options: [
          { value: 'device_id', label: 'device_id (por sensor)' },
          { value: 'user_id', label: 'user_id (por usuario)' },
          { value: 'none', label: 'Sin clave (round-robin)' }
        ],
        help: 'Garantiza orden de eventos de una misma fuente al repartir entre particiones.'
      },
      {
        key: 'lingerMs',
        tier: 'advanced',
        label: 'Agrupación micro-lote (linger.ms)',
        control: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: '0 ms (envío inmediato)' },
          { value: '10', label: '10 ms (óptimo en picos)' },
          { value: '25', label: '25 ms (alto rendimiento)' }
        ],
        help: 'Agrupa mensajes en lotes compactos antes de enviarlos por red.'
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
          { value: '1', label: '1 partición' },
          { value: '3', label: '3 particiones' },
          { value: '6', label: '6 particiones' },
          { value: '12', label: '12 particiones' }
        ],
        help: 'Más particiones permiten mayor paralelismo de consumo bajo alta carga.'
      },
      {
        key: 'replication',
        tier: 'core',
        label: 'Factor de replicación',
        control: 'chips',
        defaultValue: '1',
        options: [
          { value: '1', label: 'x1 (sin réplica)' },
          { value: '2', label: 'x2' },
          { value: '3', label: 'x3 (tolerante a fallos)' }
        ],
        help: 'Réplicas del tópico entre brokers para no perder mensajes ante caídas.'
      },
      {
        key: 'consumerGroups',
        tier: 'core',
        label: 'Grupos de consumidores',
        control: 'select',
        defaultValue: '2_independent',
        options: [
          { value: '2_independent', label: '2 grupos independientes (RT + HDFS)' },
          { value: '1_shared', label: '1 grupo compartido (compiten)' }
        ],
        help: '2 grupos garantizan que Tiempo Real y HDFS reciban el 100% de los eventos.'
      },
      {
        key: 'topicName',
        tier: 'advanced',
        label: 'Nombre del tópico Kafka',
        control: 'select',
        defaultValue: 'eventos-plataforma',
        options: [
          { value: 'eventos-plataforma', label: 'eventos-plataforma' },
          { value: 'telemetria-iot', label: 'telemetria-iot' }
        ],
        help: 'Canal distribuido donde escriben los productores y leen los consumidores.'
      },
      {
        key: 'retentionHours',
        tier: 'advanced',
        label: 'Retención temporal en disco',
        control: 'chips',
        defaultValue: '24',
        options: [
          { value: '6', label: '6 horas' },
          { value: '24', label: '24 horas' },
          { value: '72', label: '72 horas' }
        ],
        help: 'Ventana de respaldo en disco para re-procesar eventos ante fallos.'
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
          { value: 'parquet', label: 'Parquet (columnar)' },
          { value: 'orc', label: 'ORC (columnar)' },
          { value: 'csv', label: 'CSV (texto plano)' }
        ],
        help: 'Parquet/ORC comprimen y aceleran consultas por columnas frente a CSV.'
      },
      {
        key: 'compression',
        tier: 'core',
        label: 'Compresión columnar',
        control: 'chips',
        defaultValue: 'snappy',
        options: [
          { value: 'none', label: 'Sin compresión' },
          { value: 'snappy', label: 'Snappy' },
          { value: 'zstd', label: 'Zstandard (Zstd)' }
        ],
        help: 'Zstd reduce hasta 35% el espacio replicado x3 en los DataNodes.'
      },
      {
        key: 'hdfsReplication',
        tier: 'core',
        label: 'Replicación HDFS (dfs.replication)',
        control: 'chips',
        defaultValue: '3',
        options: [
          { value: '1', label: 'x1 (sin respaldo)' },
          { value: '2', label: 'x2' },
          { value: '3', label: 'x3 (estándar HDFS)' }
        ],
        help: 'Copias de cada bloque en DataNodes distintos para tolerancia a fallos.'
      },
      {
        key: 'blockSizeMb',
        tier: 'advanced',
        label: 'Tamaño de bloque HDFS',
        control: 'chips',
        defaultValue: '128',
        options: [
          { value: '64', label: '64 MB' },
          { value: '128', label: '128 MB' },
          { value: '256', label: '256 MB' }
        ],
        help: '128 MB equilibra paralelismo de lectura en Spark Batch y memoria del NameNode.'
      },
      {
        key: 'partitionBy',
        tier: 'advanced',
        label: 'Particionado de directorios',
        control: 'select',
        defaultValue: 'fecha',
        options: [
          { value: 'fecha', label: 'Por fecha (/fecha=YYYY-MM-DD/)' },
          { value: 'fecha_tipo', label: 'Por fecha y tipo (/fecha=.../tipo=.../)' },
          { value: 'none', label: 'Sin particionado (carpeta única)' }
        ],
        help: 'Permite a Spark Batch leer solo los días necesarios sin escanear todo el histórico.'
      },
      {
        key: 'compactionTrigger',
        tier: 'advanced',
        label: 'Ventana de escritura / compactación',
        control: 'select',
        defaultValue: '1 minute',
        options: [
          { value: '10 seconds', label: '10 s (muchos archivos pequeños)' },
          { value: '1 minute', label: '1 minuto (equilibrado)' },
          { value: '5 minutes', label: '5 minutos (bloques óptimos 128 MB)' }
        ],
        help: 'Agrupar cada 5 min evita saturar al NameNode con miles de archivos diminutos.'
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
          { value: '5 seconds', label: '5 segundos' },
          { value: '10 seconds', label: '10 segundos' },
          { value: '30 seconds', label: '30 segundos' }
        ],
        help: 'Intervalo de agregación continua para emitir métricas y alertas en vivo.'
      },
      {
        key: 'watermark',
        tier: 'core',
        label: 'Watermark (eventos tardíos)',
        control: 'chips',
        defaultValue: '10 seconds',
        options: [
          { value: 'none', label: 'Sin watermark' },
          { value: '10 seconds', label: '10 segundos' },
          { value: '30 seconds', label: '30 segundos' }
        ],
        help: 'Sin watermark el estado en memoria crece indefinidamente hasta saturar el clúster.'
      },
      {
        key: 'shufflePartitions',
        tier: 'core',
        label: 'Paralelismo (shuffle.partitions)',
        control: 'chips',
        defaultValue: '3',
        options: [
          { value: '1', label: '1 tarea' },
          { value: '3', label: '3 tareas' },
          { value: '6', label: '6 tareas' },
          { value: '12', label: '12 tareas' }
        ],
        help: 'Alineado al número de particiones Kafka para evitar cuellos de botella en agregaciones.'
      },
      {
        key: 'outputMode',
        tier: 'advanced',
        label: 'Modo de escritura (outputMode)',
        control: 'chips',
        defaultValue: 'update',
        options: [
          { value: 'update', label: 'update' },
          { value: 'append', label: 'append' },
          { value: 'complete', label: 'complete' }
        ],
        help: 'update emite solo las ventanas modificadas con menor latencia de red.'
      },
      {
        key: 'checkpoint',
        tier: 'advanced',
        label: 'Checkpoint distribuido en HDFS',
        control: 'chips',
        defaultValue: 'enabled',
        options: [
          { value: 'enabled', label: 'Activado' },
          { value: 'disabled', label: 'Desactivado' }
        ],
        help: 'Permite reanudar el flujo exactamente donde quedó si un nodo falla.'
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
          { value: 'false', label: 'Desactivado (estático)' },
          { value: 'true', label: 'Activado (true)' }
        ],
        help: 'AQE balancea particiones desiguales automáticamente en agrupaciones históricas masivas.'
      },
      {
        key: 'partitionPruning',
        tier: 'core',
        label: 'Filtrado por partición de fecha',
        control: 'chips',
        defaultValue: 'date_range',
        options: [
          { value: 'date_range', label: 'Podado por rango de fecha' },
          { value: 'full_scan', label: 'Escaneo completo' }
        ],
        help: 'Lee únicamente las carpetas de fechas solicitadas ahorrando E/S en DataNodes.'
      },
      {
        key: 'outputFormat',
        tier: 'core',
        label: 'Formato del reporte (/data/gold/)',
        control: 'chips',
        defaultValue: 'parquet',
        options: [
          { value: 'parquet', label: 'Parquet' },
          { value: 'json', label: 'JSON' },
          { value: 'csv', label: 'CSV' }
        ],
        help: 'Formato final de las tablas consolidadas para el informe del equipo.'
      },
      {
        key: 'sourcePath',
        tier: 'advanced',
        label: 'Ruta origen en HDFS',
        control: 'select',
        defaultValue: 'hdfs://namenode:9000/data/raw/',
        options: [
          { value: 'hdfs://namenode:9000/data/raw/', label: 'hdfs://namenode:9000/data/raw/' },
          { value: 'hdfs://namenode:9000/data/raw/fecha=2025-05-01/', label: '.../data/raw/fecha=2025-05-01/' }
        ],
        help: 'Lee directamente los bloques distribuidos persistidos en la Etapa 03 (HDFS).'
      },
      {
        key: 'writeMode',
        tier: 'advanced',
        label: 'Modo de escritura destino',
        control: 'chips',
        defaultValue: 'overwrite',
        options: [
          { value: 'overwrite', label: 'overwrite' },
          { value: 'append', label: 'append' }
        ],
        help: 'Define si el reporte diario reemplaza la tabla destino o acumula registros.'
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
