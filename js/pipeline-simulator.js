/**
 * DATAFORGE — Evaluador de Carga, Cuellos de Botella y Salida de Verificación
 * Evalúa cada etapa (01–05) bajo escenarios 1k, 5k, 10k y 15k ev/s a partir de
 * sus asunciones reales y genera vista previa ejecutable + mejora óptima en 1 clic.
 */

const PipelineSimulator = {
  LOAD_PRESETS: [
    { rate: 1000, shortLabel: '1k ev/s', tag: 'Baja' },
    { rate: 5000, shortLabel: '5k ev/s', tag: 'Normal' },
    { rate: 10000, shortLabel: '10k ev/s', tag: 'Alta' },
    { rate: 15000, shortLabel: '15k ev/s', tag: 'Crítica' }
  ],

  formatInt(num) {
    return Math.round(num || 0).toLocaleString('en-US');
  },

  formatRateShort(rate) {
    const num = parseInt(rate, 10) || 5000;
    if (num >= 1000 && num % 1000 === 0) return `${num / 1000}k ev/s`;
    return `${this.formatInt(num)} ev/s`;
  },

  buildVerificationChecks(stageId, p, metrics, upstreamContext = {}) {
    const rateShort = this.formatRateShort(metrics.loadRate);
    const topic = upstreamContext.topicName || p.topicName || 'eventos-plataforma';
    const upstreamFmt = (upstreamContext.fileFormat || 'parquet').toUpperCase();
    const latencyOk = metrics.latencyMs <= metrics.slaTargetMs;
    const checks = [];

    if (stageId === '01') {
      const producers = parseInt(p.producers, 10) || 2;
      const fmtLabel = p.format === 'avro' ? 'Apache Avro' : 'JSON';
      const linger = parseInt(p.lingerMs, 10) || 0;

      if (producers < 2) {
        checks.push({
          status: 'error',
          text: `Solo 1 productor secuencial activo en formato ${fmtLabel} (se requieren ≥ 2 fuentes concurrentes)`
        });
      } else if (p.partitionKey === 'none') {
        checks.push({
          status: 'warn',
          text: `Formato ${fmtLabel} y ${producers} productores definidos, pero sin clave de partición por fuente`
        });
      } else {
        checks.push({
          status: 'ok',
          text: `Formato ${fmtLabel}, ${producers} productores concurrentes y clave de partición ${p.partitionKey} definidos`
        });
      }

      if (p.compression !== 'none' && linger >= 10) {
        checks.push({
          status: 'ok',
          text: `Compresión ${p.compression.toUpperCase()} y micro-lotes linger.ms=${linger} activos hacia el tópico «${topic}»`
        });
      } else if (p.compression !== 'none') {
        checks.push({
          status: 'ok',
          text: `Compresión ${p.compression.toUpperCase()} habilitada hacia «${topic}» (envío inmediato linger.ms=${linger})`
        });
      } else if (metrics.loadRate >= 15000) {
        checks.push({
          status: 'warn',
          text: `Sin compresión ni micro-lotes (linger.ms=${linger}): activa LZ4 y linger 10 ms para picos de ${rateShort}`
        });
      } else {
        checks.push({
          status: 'ok',
          text: `Conexión de ingesta validada hacia «${topic}» con entrega confiable (acks='all')`
        });
      }

      checks.push({
        status: latencyOk ? 'ok' : 'error',
        text: `Latencia estimada: ${metrics.latencyMs} ms bajo ${rateShort} (objetivo ≤ ${metrics.slaTargetMs} ms)`
      });
    } else if (stageId === '02') {
      const parts = parseInt(p.partitions, 10) || 3;
      const repl = parseInt(p.replication, 10) || 1;
      const twoGroups = p.consumerGroups === '2_independent';

      if (parts === 1) {
        checks.push({
          status: 'error',
          text: `Tópico «${p.topicName}» con 1 sola partición: impide el paralelismo (usa ≥ 3 particiones)`
        });
      } else if (metrics.loadRate >= 15000 && parts < 6) {
        checks.push({
          status: 'warn',
          text: `Tópico «${p.topicName}» con ${parts} particiones queda corto bajo ${rateShort} (recomendado ≥ 6)`
        });
      } else {
        checks.push({
          status: 'ok',
          text: `Tópico «${p.topicName}» con ${parts} particiones paralelas y retención de ${p.retentionHours} h`
        });
      }

      if (!twoGroups) {
        checks.push({
          status: 'error',
          text: `1 solo grupo compartido hace competir a Tiempo Real y HDFS (configura 2 grupos independientes)`
        });
      } else if (repl >= 3) {
        checks.push({
          status: 'ok',
          text: `Replicación x${repl} configurada para tolerancia a fallos y 2 grupos independientes (Tiempo Real y HDFS)`
        });
      } else if (metrics.loadRate >= 15000) {
        checks.push({
          status: 'warn',
          text: `2 grupos independientes activos, pero replicación x${repl} es vulnerable bajo carga alta (subir a x3)`
        });
      } else {
        checks.push({
          status: 'ok',
          text: `2 grupos independientes (Tiempo Real y HDFS) configurados con replicación x${repl}`
        });
      }

      checks.push({
        status: latencyOk ? 'ok' : 'error',
        text: `Latencia estimada: ${metrics.latencyMs} ms bajo ${rateShort} (objetivo ≤ ${metrics.slaTargetMs} ms)`
      });
    } else if (stageId === '03') {
      const repl = parseInt(p.hdfsReplication, 10) || 3;
      const blockMb = parseInt(p.blockSizeMb, 10) || 128;
      const fmtMap = { parquet: 'Parquet', orc: 'ORC', csv: 'CSV' };
      const fmtLabel = fmtMap[p.fileFormat] || 'Parquet';
      const comp = p.compression || 'snappy';
      const partBy = p.partitionBy || 'fecha';
      const trigger = p.compactionTrigger || '1 minute';

      if (p.fileFormat === 'csv') {
        checks.push({
          status: 'error',
          text: `Formato CSV sin columnas multiplica el espacio en HDFS (cambia a Parquet u ORC)`
        });
      } else if (partBy === 'none') {
        checks.push({
          status: 'warn',
          text: `Formato columnar ${fmtLabel} (${comp}) definido, pero sin particionado por fecha`
        });
      } else {
        const partLabel = partBy === 'fecha_tipo' ? 'fecha y tipo' : 'fecha';
        checks.push({
          status: 'ok',
          text: `Formato columnar ${fmtLabel} (${comp}) y directorios particionados por ${partLabel} definidos`
        });
      }

      if (repl >= 3) {
        checks.push({
          status: 'ok',
          text: `Replicación x${repl} y bloques de ${blockMb} MB configurados para tolerancia a fallos en HDFS`
        });
      } else {
        checks.push({
          status: 'warn',
          text: `Replicación x${repl} en bloques de ${blockMb} MB (se recomienda x3 para tolerancia a fallos)`
        });
      }

      if (trigger === '10 seconds' || (metrics.loadRate >= 15000 && trigger !== '5 minutes')) {
        checks.push({
          status: 'warn',
          text: `Latencia estimada: ${metrics.latencyMs} ms bajo ${rateShort} · escritura cada ${trigger} presiona el NameNode`
        });
      } else {
        checks.push({
          status: latencyOk ? 'ok' : 'error',
          text: `Latencia estimada: ${metrics.latencyMs} ms bajo ${rateShort} · volumen replicado ${metrics.hdfsGbPerHour} GB/h`
        });
      }
    } else if (stageId === '04') {
      const shuffle = parseInt(p.shufflePartitions, 10) || 3;
      const hasWatermark = p.watermark !== 'none';
      const hasCkpt = p.checkpoint === 'enabled';

      if (hasWatermark) {
        checks.push({
          status: 'ok',
          text: `Ventanas de ${p.windowDuration} con watermark de ${p.watermark} configurados para eventos tardíos`
        });
      } else {
        checks.push({
          status: 'error',
          text: `Ventanas de ${p.windowDuration} sin watermark: el estado en RAM crecerá sin límite`
        });
      }

      if (!hasCkpt) {
        checks.push({
          status: 'warn',
          text: `Checkpoint distribuido en HDFS desactivado (${shuffle} tareas · modo ${p.outputMode})`
        });
      } else if (metrics.loadRate >= 15000 && shuffle < 6) {
        checks.push({
          status: 'warn',
          text: `Checkpoint activo, pero ${shuffle} tareas de paralelismo saturan bajo ${rateShort} (subir a ≥ 6)`
        });
      } else {
        checks.push({
          status: 'ok',
          text: `Paralelismo de ${shuffle} tareas, modo ${p.outputMode} y checkpoint en HDFS configurados`
        });
      }

      checks.push({
        status: latencyOk ? 'ok' : 'error',
        text: `Latencia estimada: ${metrics.latencyMs} ms bajo ${rateShort} (objetivo ≤ ${metrics.slaTargetMs} ms)`
      });
    } else if (stageId === '05') {
      const aqe = p.aqeEnabled === 'true';
      const prune = p.partitionPruning === 'date_range';
      const outFmt = (p.outputFormat || 'parquet').toUpperCase();

      if (prune) {
        checks.push({
          status: 'ok',
          text: `Lectura distribuida desde HDFS (${upstreamFmt}) con podado por rango de fecha activo`
        });
      } else {
        checks.push({
          status: 'error',
          text: `Escaneo completo sin podado por fecha sobre HDFS (${upstreamFmt})`
        });
      }

      if (aqe) {
        checks.push({
          status: 'ok',
          text: `Ejecución adaptativa (AQE) activada y reporte consolidado en ${outFmt} (modo ${p.writeMode})`
        });
      } else if (metrics.loadRate >= 15000) {
        checks.push({
          status: 'warn',
          text: `AQE desactivado bajo ${rateShort}: actívalo para equilibrar particiones en ${outFmt}`
        });
      } else {
        checks.push({
          status: 'ok',
          text: `Salida consolidada en /data/gold/ en formato ${outFmt} (modo ${p.writeMode})`
        });
      }

      checks.push({
        status: latencyOk ? 'ok' : 'error',
        text: `Latencia estimada: ${metrics.latencyMs} ms bajo ${rateShort} (objetivo ≤ ${metrics.slaTargetMs} ms)`
      });
    }

    return checks;
  },

  evaluateStage(stageId, params, loadRate = 5000, customAssumptions = [], upstreamContext = {}) {
    const rate = parseInt(loadRate, 10) || 5000;
    const p = { ...(window.CodeTemplates ? CodeTemplates.getDefaultParams(stageId) : {}), ...(params || {}) };
    const topic = upstreamContext.topicName || p.topicName || 'eventos-plataforma';
    const customBoost = (Array.isArray(customAssumptions) && customAssumptions.length > 0) ? 1.08 : 1.0;

    // Tamaño promedio de evento y replicación HDFS efectiva
    const fmt01 = stageId === '01' ? p.format : (upstreamContext.ingestFormat || 'json');
    const comp01 = stageId === '01' ? p.compression : (upstreamContext.ingestCompression || 'none');
    const fmt03 = stageId === '03' ? p.fileFormat : (upstreamContext.fileFormat || 'parquet');
    const comp03 = stageId === '03' ? p.compression : (upstreamContext.hdfsCompression || 'snappy');
    const repl03 = parseInt(stageId === '03' ? p.hdfsReplication : (upstreamContext.hdfsReplication || '3'), 10) || 3;

    let bytesPerEvent = fmt01 === 'avro' ? 290 : 512;
    if (comp01 === 'lz4' || comp01 === 'snappy') bytesPerEvent *= 0.68;

    let hdfsStorageFactor = 1.0;
    if (fmt03 === 'parquet') hdfsStorageFactor = 0.55;
    else if (fmt03 === 'orc') hdfsStorageFactor = 0.52;
    else if (fmt03 === 'csv') hdfsStorageFactor = 1.35;

    if (comp03 === 'zstd') hdfsStorageFactor *= 0.65;
    else if (comp03 === 'snappy') hdfsStorageFactor *= 0.82;

    const hdfsMbPerMin = Math.round(((rate * bytesPerEvent * hdfsStorageFactor * 60 * repl03) / (1024 * 1024)) * 10) / 10;
    const hdfsGbPerHour = Math.round(((hdfsMbPerMin * 60) / 1024) * 100) / 100;

    let latencyMs = 35;
    let slaTargetMs = 180;
    const issues = [];
    let optimalFix = null;
    let previewLines = [];
    let previewTitle = 'Salida de verificación';

    if (stageId === '01') {
      slaTargetMs = 150;
      const producers = parseInt(p.producers, 10) || 2;
      const linger = parseInt(p.lingerMs, 10) || 0;
      const capacity = producers * 3200 * (p.compression !== 'none' ? 1.45 : 1.0) * (linger >= 10 ? 1.35 : 1.0) * (p.format === 'avro' ? 1.3 : 1.0) * customBoost;
      const ratio = rate / Math.max(1200, capacity);
      latencyMs = Math.round(18 * (ratio > 1.0 ? Math.pow(ratio, 1.95) * 3.8 : Math.max(0.55, ratio)));

      if (producers < 2) {
        issues.push('Un solo productor secuencial incumple el requisito de múltiples fuentes concurrentes y genera cola.');
        latencyMs = Math.max(latencyMs, 210);
      }
      if (p.partitionKey === 'none') {
        issues.push('Sin clave de partición (device_id), los eventos de un mismo sensor pierden su orden cronológico.');
      }
      if (rate >= 15000 && (p.compression === 'none' || linger < 10 || producers < 4)) {
        issues.push(`A ${this.formatInt(rate)} ev/s sin compresión LZ4 ni micro-lotes (linger.ms), la red de ingesta se satura.`);
        latencyMs = Math.max(latencyMs, 245);
      }

      if (issues.length > 0 || latencyMs > slaTargetMs) {
        optimalFix = {
          label: 'Aplicar mejora óptima (4 productores + LZ4 + linger 10 ms)',
          patch: { producers: '4', compression: 'lz4', lingerMs: '10', partitionKey: 'device_id' },
          summary: 'Activar 4 productores concurrentes, clave device_id, compresión LZ4 y linger.ms=10.'
        };
      }

      previewTitle = `Muestra de eventos emitidos (${p.format.toUpperCase()} · ${producers} fuentes)`;
      previewLines = [
        `[OK] Conectado a kafka-broker:9092 · tópico="${topic}" · compresión=${p.compression}`,
        `{"${p.partitionKey === 'none' ? 'source_id' : p.partitionKey}": "src-1", "ts": "2025-05-01T14:22:01Z", "valor": 42.5, "tipo": "sensor"}`,
        `{"${p.partitionKey === 'none' ? 'source_id' : p.partitionKey}": "src-2", "ts": "2025-05-01T14:22:01Z", "valor": 67.1, "tipo": "web_log"}`,
        `Lote enviado: ${this.formatInt(rate)} reg/s (${this.formatInt(rate * 60)} reg/min) · linger_ms=${linger}`
      ];
    } else if (stageId === '02') {
      slaTargetMs = 150;
      const parts = parseInt(p.partitions, 10) || 3;
      const repl = parseInt(p.replication, 10) || 1;
      const twoGroups = p.consumerGroups === '2_independent';
      const capacity = parts * 2600 * (twoGroups ? 1.0 : 0.65) * customBoost;
      const ratio = rate / Math.max(1500, capacity);
      latencyMs = Math.round(22 * (ratio > 1.0 ? Math.pow(ratio, 2.05) * 4.2 : Math.max(0.55, ratio)));

      if (parts === 1) {
        issues.push('Con partitions=1 todo el tráfico pasa por un solo carril; Kafka no puede paralelizar consumidores.');
        latencyMs = Math.max(latencyMs, rate >= 10000 ? 340 : 215);
      } else if (rate >= 15000 && parts < 6) {
        issues.push(`En ${this.formatInt(rate)} ev/s con ${parts} particiones la cola acumula lag y supera el límite (${slaTargetMs} ms).`);
        latencyMs = Math.max(latencyMs, 268);
      }
      if (!twoGroups) {
        issues.push('Usar 1 solo grupo compartido hace que Tiempo Real y HDFS compitan por mensajes (pérdida de cobertura).');
        latencyMs = Math.max(latencyMs, 195);
      }
      if (rate >= 15000 && repl < 3) {
        issues.push(`Factor de replicación x${repl} deja el tópico vulnerable a pérdida de datos bajo carga crítica.`);
      }

      if (issues.length > 0 || latencyMs > slaTargetMs) {
        optimalFix = {
          label: 'Aplicar mejora óptima (6 particiones + replicación x3 + 2 grupos)',
          patch: { partitions: '6', replication: '3', consumerGroups: '2_independent' },
          summary: 'Escalar tópico a 6 particiones, replicación x3 y 2 grupos independientes (RT y HDFS).'
        };
      }

      previewTitle = `Estado del tópico Kafka "${p.topicName}"`;
      const partList = Array.from({ length: Math.min(parts, 6) }, (_, i) => `P${i}`).join(', ') + (parts > 6 ? `…P${parts - 1}` : '');
      previewLines = [
        `Topic: ${p.topicName} | Particiones: ${parts} (${partList}) | Replicación: x${repl} | Retención: ${p.retentionHours}h`,
        twoGroups
          ? `Consumer Group [grupo-tiempo-real] → lag: ${latencyMs > slaTargetMs ? '4,820 msgs' : '0 msgs'} (activo hacia Etapa 04)`
          : `Consumer Group [grupo-unico-compartido] → ADVERTENCIA: compite entre Tiempo Real y HDFS`,
        twoGroups
          ? `Consumer Group [grupo-hdfs]        → lag: ${latencyMs > slaTargetMs ? '3,190 msgs' : '12 msgs'} (activo hacia Etapa 03)`
          : `Recomendación: separar grupo-tiempo-real y grupo-hdfs para duplicar flujo sin interferencia`
      ];
    } else if (stageId === '03') {
      slaTargetMs = 200;
      const repl = parseInt(p.hdfsReplication, 10) || 3;
      const blockMb = parseInt(p.blockSizeMb, 10) || 128;
      const fmt = p.fileFormat || 'parquet';
      const comp = p.compression || 'snappy';
      const partBy = p.partitionBy || 'fecha';
      const trigger = p.compactionTrigger || '1 minute';

      const formatMult = fmt === 'csv' ? 0.55 : 1.25;
      const triggerMult = trigger === '5 minutes' ? 1.45 : (trigger === '1 minute' ? 1.0 : 0.55);
      const compMult = comp === 'zstd' ? 1.25 : (comp === 'snappy' ? 1.1 : 0.85);
      const capacity = 9500 * formatMult * triggerMult * compMult * customBoost;
      const ratio = rate / capacity;
      latencyMs = Math.round(42 * (ratio > 1.0 ? Math.pow(ratio, 1.85) * 3.5 : Math.max(0.6, ratio)));

      if (fmt === 'csv') {
        issues.push('Guardar en CSV sin formato columnar multiplica x2.4 el volumen en HDFS y ralentiza Spark Batch.');
        latencyMs = Math.max(latencyMs, 240);
      }
      if (repl < 3) {
        issues.push(`dfs.replication=${repl} reduce la tolerancia a fallos distribuida (recomendado x3 en HDFS).`);
      }
      if (partBy === 'none') {
        issues.push('Sin particionado por fecha, Spark Batch tendrá que escanear todo el histórico en cada reporte.');
      }
      if (trigger === '10 seconds' || (rate >= 15000 && trigger !== '5 minutes')) {
        issues.push(`A ${this.formatInt(rate)} ev/s escribir cada ${trigger} genera demasiados archivos pequeños y presiona al NameNode.`);
        latencyMs = Math.max(latencyMs, 255);
      }

      if (issues.length > 0 || latencyMs > slaTargetMs) {
        optimalFix = {
          label: 'Aplicar mejora óptima (Parquet + Zstd + replicación x3 + 5 min)',
          patch: { hdfsReplication: '3', blockSizeMb: '128', fileFormat: 'parquet', compression: 'zstd', partitionBy: 'fecha', compactionTrigger: '5 minutes' },
          summary: 'Compactar cada 5 min en Parquet + Zstd, bloques de 128 MB, replicación x3 y partición por fecha.'
        };
      }

      const dirSample = partBy === 'none'
        ? `/data/raw/part-00000.${fmt}`
        : (partBy === 'fecha_tipo' ? `/data/raw/fecha=2025-05-01/tipo=sensor/part-00000.${fmt}` : `/data/raw/fecha=2025-05-01/part-00000.${fmt}`);
      previewTitle = `hdfs dfs -ls /data/raw/ (bloques ${blockMb} MB · réplicas x${repl})`;
      previewLines = [
        `drwxr-xr-x  - spark hdfs   0 B     /data/raw/${partBy === 'none' ? '' : 'fecha=2025-05-01/'}`,
        `-rw-r--r--  ${repl} spark hdfs ${blockMb} MB  ${dirSample} (${comp})`,
        `Escritura efectiva replicada (x${repl}): ${hdfsMbPerMin} MB/min (${hdfsGbPerHour} GB/hora) · compactación=${trigger}`
      ];
    } else if (stageId === '04') {
      slaTargetMs = 180;
      const shuffle = parseInt(p.shufflePartitions, 10) || 3;
      const hasWatermark = p.watermark !== 'none';
      const hasCkpt = p.checkpoint === 'enabled';
      const upstreamParts = parseInt(upstreamContext.partitions || '3', 10) || 3;

      const effectiveParallel = Math.min(shuffle, Math.max(shuffle, upstreamParts));
      const capacity = effectiveParallel * 2600 * (hasWatermark ? 1.0 : 0.45) * customBoost;
      const ratio = rate / Math.max(1200, capacity);
      latencyMs = Math.round(46 * (ratio > 1.0 ? Math.pow(ratio, 1.9) * 3.4 : Math.max(0.55, ratio)));

      if (!hasWatermark) {
        issues.push('Ventana sin watermark: Spark retiene indefinidamente el estado en RAM hasta producir OutOfMemory.');
        latencyMs = Math.max(latencyMs, 295);
      }
      if (rate >= 15000 && shuffle < 6) {
        issues.push(`Con spark.sql.shuffle.partitions=${shuffle} bajo ${this.formatInt(rate)} ev/s la latencia RT (${Math.max(latencyMs, 264)} ms) supera el límite (${slaTargetMs} ms).`);
        latencyMs = Math.max(latencyMs, 264);
      }
      if (!hasCkpt) {
        issues.push('Sin checkpoint en HDFS, cualquier caída pierde las ventanas en curso y duplica alertas.');
      }

      if (issues.length > 0 || latencyMs > slaTargetMs) {
        const targetShuffle = String(Math.max(6, upstreamParts));
        optimalFix = {
          label: `Aplicar mejora óptima (watermark 10 s + shuffle=${targetShuffle} + checkpoint)`,
          patch: { watermark: '10 seconds', shufflePartitions: targetShuffle, checkpoint: 'enabled', outputMode: 'update' },
          summary: `Activar watermark de 10 s, shuffle.partitions=${targetShuffle}, outputMode=update y checkpoint en HDFS.`
        };
      }

      const winSec = parseInt(p.windowDuration, 10) || 5;
      const eventsInWin = rate * winSec;
      previewTitle = `Salida en vivo (ventana ${p.windowDuration} · modo ${p.outputMode})`;
      previewLines = [
        `+---------------------+--------+---------+----------+---------+`,
        `| ventana             | tipo   | eventos | promedio | alerta  |`,
        `| 14:22:00 - 14:22:0${winSec < 10 ? winSec : '0'} | sensor | ${this.formatInt(Math.round(eventsInWin * 0.62)).padStart(7)} | 48.32    | ${latencyMs > slaTargetMs ? 'ALTO LAG' : 'NORMAL  '} |`,
        `| 14:22:00 - 14:22:0${winSec < 10 ? winSec : '0'} | web    | ${this.formatInt(Math.round(eventsInWin * 0.38)).padStart(7)} | 61.15    | OK      |`,
        `+---------------------+--------+---------+----------+---------+`
      ];
    } else if (stageId === '05') {
      slaTargetMs = 250;
      const aqe = p.aqeEnabled === 'true';
      const prune = p.partitionPruning === 'date_range';
      const capacity = 9200 * (aqe ? 1.85 : 1.0) * (prune ? 1.45 : 0.65) * customBoost;
      const ratio = rate / capacity;
      latencyMs = Math.round(68 * (ratio > 1.0 ? Math.pow(ratio, 1.8) * 3.1 : Math.max(0.55, ratio)));

      if (!prune) {
        issues.push('Escaneo completo sin podado por fecha lee todo el histórico en HDFS y sobrecarga los ejecutores.');
        latencyMs = Math.max(latencyMs, 285);
      }
      if (rate >= 15000 && !aqe) {
        issues.push(`Bajo volumen histórico equivalente a ${this.formatInt(rate)} ev/s sin AQE, las particiones desbalanceadas saturan un ejecutor.`);
        latencyMs = Math.max(latencyMs, 310);
      }

      if (issues.length > 0 || latencyMs > slaTargetMs) {
        optimalFix = {
          label: 'Aplicar mejora óptima (Activar AQE + podado por fecha + Parquet)',
          patch: { aqeEnabled: 'true', partitionPruning: 'date_range', outputFormat: 'parquet' },
          summary: 'Activar spark.sql.adaptive.enabled=true, filtrado por fecha y salida consolidada en Parquet.'
        };
      }

      previewTitle = `Tabla consolidada en /data/gold/ (${p.outputFormat.toUpperCase()} · modo ${p.writeMode})`;
      previewLines = [
        `+------------+--------+---------------+----------+------+`,
        `| fecha      | tipo   | total_eventos | promedio | pico |`,
        `| 2025-05-01 | sensor | ${this.formatInt(rate * 2160).padStart(13)} | 47.90    | 98.4 |`,
        `| 2025-05-01 | web    | ${this.formatInt(rate * 1440).padStart(13)} | 60.45    | 99.1 |`,
        `+------------+--------+---------------+----------+------+`
      ];
    }

    let status = 'healthy';
    if (latencyMs > slaTargetMs || issues.some(i => i.includes('Sin watermark') || i.includes('partitions=1') || i.includes('secuencial') || i.includes('1 solo grupo'))) {
      status = 'bottleneck';
    } else if (issues.length > 0 || latencyMs > slaTargetMs * 0.8) {
      status = 'degraded';
    }

    const healthLabel = status === 'healthy'
      ? 'Óptimo'
      : (rate >= 10000 ? 'Requiere ajuste bajo carga alta' : 'Requiere ajuste en configuración');

    const checks = this.buildVerificationChecks(
      stageId,
      p,
      { loadRate: rate, latencyMs, slaTargetMs, hdfsGbPerHour },
      upstreamContext
    );

    return {
      stageId,
      loadRate: rate,
      processedPerSec: rate,
      processedPerMin: rate * 60,
      latencyMs,
      slaTargetMs,
      hdfsMbPerMin,
      hdfsGbPerHour,
      hdfsReplication: repl03,
      status,
      healthLabel,
      checks,
      issues,
      optimalFix,
      previewTitle,
      previewLines,
      executedAt: new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    };
  }
};

window.PipelineSimulator = PipelineSimulator;
