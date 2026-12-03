# Checklist Rápido de Auditoría UX/UI (Capítulos 1 al 8)

Versión directa y sin tecnicismos de [checklist_auditoria_ux.md](checklist_auditoria_ux.md), basada en *Designing with the Mind in Mind* (Jeff Johnson). Pensada para auditar pantallas a primera vista.

**Uso rápido**: Marca `[x]` solo si la pantalla cumple el criterio. Si no aplica, anota **N/A**.

**Índice**: [1. Percepción](#1-nuestra-percepción-está-sesgada) · [2. Estructura visual](#2-vemos-estructura-automáticamente) · [3. Orden y escaneo](#3-buscamos-orden-para-escanear) · [4. Color](#4-nuestra-visión-del-color-es-limitada) · [5. Visión periférica](#5-vemos-borroso-fuera-del-centro) · [6. Lectura](#6-leer-cuesta-esfuerzo) · [7. Atención y memoria](#7-atención-corta-y-memoria-imperfecta) · [8. Metas y acción](#8-pensamos-y-actuamos-según-metas) · [Top 15](#auditoría-express-top-15)

---

## 1. Nuestra percepción está sesgada

**En simple**: Vemos lo que esperamos ver según nuestra experiencia previa, el contexto inmediato y la meta que perseguimos.

### Checklist
- [ ] **Sin elementos ambiguos**: Verifica con usuarios que cada icono, etiqueta o aviso se interprete de una sola forma.
- [ ] **Apóyate en convenciones**: Si algo visual puede confundir, usa patrones conocidos o da contexto previo (ej. sombras desde arriba).
- [ ] **Botones siempre fijos**: Mantén controles iguales en el mismo lugar en todas las pantallas (ej. "Atrás" y "Siguiente").
- [ ] **Mismo aspecto siempre**: Usa igual color, forma y estilo para botones que hacen lo mismo (ej. botón "Enviar").
- [ ] **Elementos esperables visibles**: Incluye los bloques típicos del sitio donde la gente los busca (ej. menú, buscador, carrito).
- [ ] **Alertas sin abuso**: Evita repetir avisos o confirmaciones todo el tiempo para que no se cierren sin leer (habituación).
- [ ] **Sin ráfagas rápidas**: Deja varios segundos entre avisos o imágenes clave; nunca menos de medio segundo (parpadeo atencional).
- [ ] **Contexto bien alineado**: Asegúrate de que textos cercanos, gráficos y audio comuniquen exactamente el mismo mensaje.
- [ ] **Visible según la meta**: Coloca la información clave bien destacada y con palabras que coincidan con lo que busca el usuario.

### Red flags
- Intercambiar "Atrás" y "Siguiente" en el último paso de un formulario.
- Mostrar "¿Está seguro?" en cada acción rutinaria hasta que nadie lo lea.
- Esconder avisos importantes en una esquina ajena a la tarea actual.

---

## 2. Vemos estructura automáticamente

**En simple**: El ojo agrupa y completa formas de inmediato buscando orden visual antes de leer detalles (leyes de Gestalt).

### Checklist
- [ ] **Agrupa con espacio**: Acerca controles relacionados y sepáralos del resto con espacio en blanco, sin abusar de recuadros (proximidad).
- [ ] **Etiqueta pegada al control**: Pon cada etiqueta claramente más cerca de su campo o casilla que del siguiente (ej. botones de opción).
- [ ] **Iguales si son iguales**: Da el mismo estilo visual a elementos del mismo estado o tipo (ej. negrita en no leídos).
- [ ] **Controles continuos coherentes**: Mantén alineados controles de rango y evita colores extremos que los partan en dos (ej. barras deslizantes).
- [ ] **Objetos parciales entendibles**: Muestra un elemento frontal completo con bordes detrás para sugerir una pila o colección (cierre).
- [ ] **Datos en tablas simétricas**: Ordena información repetitiva o comparable en filas y columnas alineadas en vez de texto corrido (simetría).
- [ ] **Primer plano claro**: Separa visualmente el contenido principal del fondo para que no haya dudas de qué mirar (figura/fondo).
- [ ] **Superposiciones con contexto**: Muestra menús o avisos temporales encima de la pantalla actual sin borrar lo que había detrás.
- [ ] **Movimiento sincronizado**: Mueve juntos los elementos relacionados cuando se arrastran o animan (ej. arrastrar varios archivos).
- [ ] **Sin grupos accidentales**: Revisa la pantalla completa para confirmar que ninguna cercanía o estilo igual sugiera una relación falsa.

### Red flags
- Dibujar recuadros alrededor de un solo campo o usar líneas divisorias innecesarias.
- Dejar etiquetas a igual distancia entre dos opciones, causando clics equivocados.
- Reemplazar toda la pantalla por un aviso breve haciendo perder el contexto.

---

## 3. Buscamos orden para escanear

**En simple**: En pantallas casi nadie lee palabra por palabra; escaneamos rápido buscando títulos, listas y bloques cortos.

### Checklist
- [ ] **Listas, no párrafos**: Muestra datos clave, pasos u opciones en esquemas o viñetas, no en texto corrido (ej. datos de vuelo).
- [ ] **Sin texto repetido**: Quita palabras idénticas en listas o resultados y pon enlace solo en lo que cambia.
- [ ] **Etiquetas en orden natural**: Coloca cada etiqueta arriba o a la izquierda de su número, nunca debajo ni lejos.
- [ ] **Jerarquía visual clara**: Divide pantallas y formularios en secciones con títulos más grandes arriba y subsecciones debajo.
- [ ] **Títulos accesibles en código**: Marca secciones y subsecciones con encabezados reales para que lectores de pantalla puedan saltar entre ellos.
- [ ] **Números largos en bloques**: Muestra códigos extensos separados en grupos cortos para leerlos y revisarlos fácil (ej. tarjetas o teléfonos).
- [ ] **Campos que aceptan separadores**: Permite escribir espacios o guiones en números largos, agrégalos solos o usa casillas separadas.
- [ ] **Controles para cada dato**: Usa calendarios o selectores específicos para datos con formato fijo y así evitar errores (ej. fechas).

### Red flags
- Enterrar opciones o datos importantes dentro de párrafos largos de prosa.
- Rechazar espacios o guiones al escribir números de tarjeta o teléfono.
- Mostrar formularios largos sin secciones ni títulos que guíen la vista.

---

## 4. Nuestra visión del color es limitada

**En simple**: Percibimos contrastes más que colores exactos, distinguimos peor el azul fino y muchas personas confunden ciertos pares de colores.

### Checklist
- [ ] **Colores bien diferenciables**: Usa rojo, verde, amarillo, azul, blanco y negro cuando necesites distinguir categorías rápido.
- [ ] **Sin choques vibrantes**: No pongas colores opuestos muy intensos juntos o encima del otro (ej. rojo sobre verde).
- [ ] **Distinguible en grises**: Asegúrate de que dos colores con distinto significado sigan diferenciándose en escala de grises.
- [ ] **Muestras grandes y nítidas**: Evita colores muy pálidos, líneas finas o cuadraditos diminutos al codificar datos (ej. leyendas de gráficos).
- [ ] **Enlaces visitados evidentes**: Diferencia bien enlaces ya abiertos sin depender solo de dos tonos parecidos de azul.
- [ ] **Apto para daltonismo**: Evita pares confusos (ej. rojo oscuro/negro, azul/morado) y revisa la pantalla con un simulador.
- [ ] **Nunca solo color**: Acompaña cada color importante con forma, negrita, texto o etiqueta accesible (ej. icono + color).
- [ ] **Legible en cualquier pantalla**: Comprueba que los contrastes funcionen bajo sol, modo oscuro, filtro nocturno y distintos monitores.

### Red flags
- Marcar el paso actual solo con un color pastel casi igual al fondo.
- Usar únicamente puntos de distinto color en un gráfico sin cambiar su forma.
- Diferenciar enlaces visitados y nuevos solo cambiando ligeramente el tono de azul.

---

## 5. Vemos borroso fuera del centro

**En simple**: Solo vemos nítido el centro exacto de la mirada (1–2 cm); alrededor vemos borroso, pero detectamos movimiento y contrastes fuertes.

### Checklist
- [ ] **Avisos donde se mira**: Muestra errores o confirmaciones cerca del botón o campo activo, no en una esquina lejana.
- [ ] **Error y campo resaltados**: Haz el mensaje bien visible y señala directamente qué campo o control falló.
- [ ] **Icono junto al error**: Incluye siempre un símbolo claro de alerta o error además del texto y el color.
- [ ] **Rojo reservado para errores**: Evita títulos o adornos rojos cerca de formularios para que un error rojo destaque de inmediato.
- [ ] **Haz saltar lo importante**: Usa color, negrita, forma distinta o movimiento leve para que lo urgente se vea sin leer todo.
- [ ] **Iconos de silueta distinta**: Da a cada icono un color y forma general propios, sin recargarlos con detalles diminutos.
- [ ] **Menús en orden fijo**: Nunca muevas ni reordenes automáticamente las opciones de menús, listas o barras.
- [ ] **Ventanas bloqueantes solo críticas**: Reserva ventanas emergentes bloqueantes para riesgo real de perder datos, no para errores simples.
- [ ] **Sin depender de sonidos**: No uses pitidos como único aviso porque molestan en oficinas o se pierden con el audio silenciado.
- [ ] **Movimiento breve y raro**: Si sacudes o parpadeas un aviso para atraer la vista, que dure menos de medio segundo y úsalo poco.

### Red flags
- Mostrar un error de inicio de sesión arriba de la página, lejos del botón.
- Reordenar menús automáticamente impidiendo que el usuario memorice dónde está cada opción.
- Bloquear la pantalla con una ventana emergente por olvidar llenar un campo simple.

---

## 6. Leer cuesta esfuerzo

**En simple**: Leer no es innato y exige atención; cualquier traba visual o texto de más frena al usuario o lo hace abandonar.

### Checklist
- [ ] **Palabras simples y cotidianas**: Cambia jerga técnica o legal por términos que entienda cualquiera (ej. "Entrar de nuevo").
- [ ] **Fuentes claras, sin mayúsculas**: Usa tipografías legibles y evita bloques en TODO MAYÚSCULAS que frenan la lectura.
- [ ] **Tamaño cómodo de leer**: Nunca achiques la letra al extremo solo para meter más texto en poco espacio.
- [ ] **Fondo limpio bajo texto**: Evita colocar letras encima de fotos, tramas o fondos con ruido visual.
- [ ] **Contraste mínimo de 4.5:1**: Asegura alto contraste en todo texto, incluso subtítulos y avisos secundarios (ej. evita gris sobre gris).
- [ ] **Párrafos alineados al inicio**: Alinea textos de varias líneas a la izquierda (en español) y centra solo títulos o elementos sueltos.
- [ ] **Opciones sin frases repetidas**: Evita repetir el mismo inicio en cada fila para que la diferencia salte a la vista.
- [ ] **Texto fácil de escanear**: Divide el contenido con títulos, viñetas, tablas y negritas en las palabras clave.
- [ ] **Corta todo texto sobrante**: Quita bienvenidas, rodeos e instrucciones largas; deja lo mínimo y ofrece más detalle solo si se pide.
- [ ] **CAPTCHAs legibles con alternativa**: Si usas verificación visual, asegúrate de que se lea bien y permita pedir otra o usar audio.
- [ ] **Textos probados con personas**: Valida los mensajes clave con usuarios reales y reescribe o acorta todo lo que genere dudas.

### Red flags
- Escribir mensajes en jerga técnica (ej. "Su sesión expiró, reautentique").
- Poner texto gris claro sobre fondo gris o párrafos largos centrados.
- Escribir bloques extensos de bienvenida o instrucciones que nadie va a leer.

---

## 7. Atención corta y memoria imperfecta

**En simple**: Solo retenemos 3 a 5 cosas a la vez y se borran fácil (memoria de trabajo); además, a largo plazo olvidamos o confundimos detalles.

### Checklist
- [ ] **Muestra siempre el estado**: Deja visible en pantalla qué eligió el usuario y qué está pasando para que no deba recordarlo.
- [ ] **Conserva lo que buscó**: Mantén visibles las palabras buscadas dentro de la página de resultados.
- [ ] **Sin modos ocultos**: Evita que un mismo control haga cosas distintas según el estado; si existe un modo, muéstralo siempre.
- [ ] **Un botón principal claro**: Pon una sola acción protagonista por pantalla o por meta, sin botones compitiendo entre sí.
- [ ] **Flujos limpios sin distracciones**: Cuando el usuario inicia un trámite o compra, quita enlaces ajenos hasta que termine.
- [ ] **Menús cortos con ruta**: Prefiere pocos niveles de navegación y muestra una ruta visible si bajas más de dos niveles (migas de pan).
- [ ] **Mensajes de voz cortos**: En asistentes de voz, da respuestas breves, máximo 4 o 5 opciones y apóyate en la pantalla si existe.
- [ ] **Claves y seguridad recordables**: Evita reglas absurdas de PIN o preguntas cerradas difíciles; deja elegir preguntas propias con respuesta única.
- [ ] **Mismo funcionamiento en todo**: Haz que acciones parecidas operen igual en toda la app para que el usuario memorice menos reglas.
- [ ] **Ayudas para no memorizar**: Ofrece historiales, listas guardadas y recordatorios para que el sistema recuerde datos por el usuario.

### Red flags
- Borrar la palabra buscada apenas aparecen los resultados de búsqueda.
- Tener pantallas llenas de botones principales compitiendo o flujos de pago con enlaces distractores.
- Exigir reglas imposibles de PIN o preguntas de seguridad ambiguas que obligan a anotarlas.

---

## 8. Pensamos y actuamos según metas

**En simple**: Como la atención es escasa, seguimos pistas literales hacia nuestra meta, ignoramos cambios fuera de foco y olvidamos pasos finales.

### Checklist
- [ ] **Interfaz que no estorba**: Haz que la herramienta sea obvia para que el usuario piense en su tarea, no en cómo usarla.
- [ ] **Destaca cambios importantes**: Si una acción cambia un dato en otra zona (ej. precio al cambiar fecha), resáltalo para que se note.
- [ ] **Marca lo ya completado**: Diferencia visualmente lo hecho de lo pendiente (ej. mensajes leídos, pasos terminados, enlaces visitados).
- [ ] **Deja marcar el progreso**: Permite tildar, etiquetar, colorear o mover ítems para que el usuario lleve control de su trabajo.
- [ ] **Etiquetas literales y exactas**: Escribe botones y opciones con palabras que nombren la acción real (ej. "Sí, cancelar" en vez de "OK").
- [ ] **Camino obvio con atajos**: Guía sin esfuerzo desde el inicio y muestra atajos rápidos para usuarios frecuentes (ej. teclas rápidas).
- [ ] **Inicio claro por meta**: Muestra puntos de partida evidentes en la pantalla inicial para las tareas principales.
- [ ] **Acciones en lenguaje real**: Organiza pasos y conceptos según la tarea del usuario, nunca según cómo funciona el sistema por dentro.
- [ ] **Progreso y marcha atrás**: Muestra cuánto falta para terminar (ej. barra de pasos) y deja volver atrás si algo salió mal.
- [ ] **Cierres automáticos o recordados**: Avisa o resuelve pasos finales fáciles de olvidar al terminar (ej. cerrar sesión o salir de un modo especial).

### Red flags
- Cambiar el precio total silenciosamente en otra esquina al modificar una opción.
- Usar botones "OK" y "Cancelar" dentro de una ventana para confirmar una cancelación.
- Dejar modos especiales o procesos pendientes sin avisar ni revertir al terminar la tarea.

---

## Auditoría Express (Top 15)

| Prioridad | Qué revisar en la pantalla | Cap. | Estado |
| :---: | :--- | :---: | :---: |
| **P1** | **Contraste mínimo 4.5:1**: Todo texto se lee fácil sobre fondos limpios sin ruido. | [6](#6-leer-cuesta-esfuerzo) | ☐ |
| **P1** | **Errores donde el usuario mira**: Aparecen cerca del botón/campo, con icono y rojo reservado. | [5](#5-vemos-borroso-fuera-del-centro) | ☐ |
| **P1** | **Nunca solo color**: Cada estado usa también forma o texto y funciona en grises y daltonismo. | [4](#4-nuestra-visión-del-color-es-limitada) | ☐ |
| **P1** | **Botones literales y claros**: Cada etiqueta dice la acción real sin "OK/Cancelar" confusos. | [8](#8-pensamos-y-actuamos-según-metas) | ☐ |
| **P1** | **Todo consistente**: Controles iguales ocupan el mismo lugar, se ven igual y actúan igual. | [1](#1-nuestra-percepción-está-sesgada) · [7](#7-atención-corta-y-memoria-imperfecta) | ☐ |
| **P1** | **Cambios imposibles de ignorar**: Si algo cambia en otra zona (ej. precio), se resalta claro. | [8](#8-pensamos-y-actuamos-según-metas) | ☐ |
| **P2** | **Agrupado por espacio**: Elementos relacionados están cerca y cada etiqueta junto a su control. | [2](#2-vemos-estructura-automáticamente) | ☐ |
| **P2** | **Orden escaneable y accesible**: Títulos claros (también en código), listas cortas y sin repetición. | [3](#3-buscamos-orden-para-escanear) | ☐ |
| **P2** | **Sin modos ocultos**: Si un control cambia de efecto según el modo, el modo es siempre visible. | [7](#7-atención-corta-y-memoria-imperfecta) | ☐ |
| **P2** | **Poco texto y sin jerga**: Lenguaje simple, sin párrafos centrados ni bloques en mayúsculas. | [6](#6-leer-cuesta-esfuerzo) | ☐ |
| **P2** | **Una acción protagonista**: Sin botones compitiendo ni enlaces distractores en medio de un flujo. | [7](#7-atención-corta-y-memoria-imperfecta) | ☐ |
| **P2** | **Progreso, búsqueda y retroceso**: Muestra qué falta, qué se buscó, qué se hizo y deja volver atrás. | [8](#8-pensamos-y-actuamos-según-metas) · [7](#7-atención-corta-y-memoria-imperfecta) | ☐ |
| **P3** | **Bloques y controles por dato**: Números largos separados y fechas con selector específico. | [3](#3-buscamos-orden-para-escanear) | ☐ |
| **P3** | **Menús fijos y alertas dosificadas**: Sin menús que se mueven solos ni abuso de ventanas o parpadeos. | [5](#5-vemos-borroso-fuera-del-centro) · [1](#1-nuestra-percepción-está-sesgada) | ☐ |
| **P3** | **Cierres seguros y rutas claras**: Recuerda o automatiza pasos finales y muestra ruta en niveles profundos. | [8](#8-pensamos-y-actuamos-según-metas) · [7](#7-atención-corta-y-memoria-imperfecta) | ☐ |
