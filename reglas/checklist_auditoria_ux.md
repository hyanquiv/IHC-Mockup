# Checklist de Auditoría UX/UI — *Designing with the Mind in Mind* (Capítulos 1 al 8)

Guía práctica de evaluación heurística y perceptual para auditar interfaces digitales (sitios web, aplicaciones móviles, software de escritorio, prototipos y sistemas interactivos), basada estrictamente en los principios cognitivos, perceptuales y reglas de diseño expuestos en los capítulos 1 al 8 de *Designing with the Mind in Mind* (Jeff Johnson).

---

## Índice

- [Guía de uso y puntuación](#guía-de-uso-y-puntuación)
- [Capítulo 1: Our Perception is Biased (Nuestra percepción está sesgada)](#capítulo-1-our-perception-is-biased-nuestra-percepción-está-sesgada)
- [Capítulo 2: Our Vision is Optimized to See Structure (Nuestra visión está optimizada para ver estructura)](#capítulo-2-our-vision-is-optimized-to-see-structure-nuestra-visión-está-optimizada-para-ver-estructura)
- [Capítulo 3: We Seek and Use Visual Structure (Buscamos y usamos la estructura visual)](#capítulo-3-we-seek-and-use-visual-structure-buscamos-y-usamos-la-estructura-visual)
- [Capítulo 4: Our Color Vision is Limited (Nuestra visión del color es limitada)](#capítulo-4-our-color-vision-is-limited-nuestra-visión-del-color-es-limitada)
- [Capítulo 5: Our Peripheral Vision is Poor (Nuestra visión periférica es pobre)](#capítulo-5-our-peripheral-vision-is-poor-nuestra-visión-periférica-es-pobre)
- [Capítulo 6: Reading is Unnatural (Leer no es natural)](#capítulo-6-reading-is-unnatural-leer-no-es-natural)
- [Capítulo 7: Our Attention is Limited; Our Memory is Imperfect (Nuestra atención es limitada; nuestra memoria es imperfecta)](#capítulo-7-our-attention-is-limited-our-memory-is-imperfect-nuestra-atención-es-limitada-nuestra-memoria-es-imperfecta)
- [Capítulo 8: Limits on Attention Shape Our Thought and Action (Los límites de la atención moldean nuestro pensamiento y acción)](#capítulo-8-limits-on-attention-shape-our-thought-and-action-los-límites-de-la-atención-moldean-nuestro-pensamiento-y-acción)
- [Auditoría Express (Top 15)](#auditoría-express-top-15)

---

## Guía de uso y puntuación

### Cómo ejecutar la auditoría
1. **Define el alcance y las metas reales del usuario**: Selecciona las pantallas o flujos críticos a evaluar (inicio de sesión, búsqueda, formularios, compra, configuración) teniendo presente qué objetivo intenta cumplir el usuario en cada pantalla.
2. **Evalúa pantalla por pantalla**: Marca cada casilla `- [x]` únicamente si la interfaz cumple de forma observable el criterio de **Pasa**. Si el criterio no aplica al tipo de producto (p. ej., reglas de VUI en una app sin voz), regístralo como **N/A** y exclúyelo del cálculo.
3. **Inspecciona las *Red Flags***: Revisa la lista de errores comunes de cada capítulo como detección rápida de antipatrones presentes en la interfaz.
4. **Valida condiciones reales**: Cuando el criterio lo indique, verifica la interfaz en escala de grises, con simulador de daltonismo, con lector de pantalla o mediante pruebas con usuarios representativos.

### Sistema de puntuación sugerido
Calcula el porcentaje de cumplimiento excluyendo los ítems **N/A**:

$$\text{Cumplimiento (\%)} = \left(\frac{\text{Reglas aprobadas (Pasa)}}{\text{Total de reglas aplicables}}\right) \times 100$$

| Rango | Nivel de madurez UX | Acción recomendada |
| :--- | :--- | :--- |
| **90% – 100%** | Óptimo | Ajustes menores y monitoreo continuo con usuarios. |
| **75% – 89%** | Aceptable con fricción | Corregir fallos en reglas críticas y *Red Flags* detectadas antes del lanzamiento. |
| **50% – 74%** | Deficiente | Rediseño focalizado en los capítulos con menor puntaje; alto riesgo de error humano. |
| **< 50%** | Crítico | Bloquear liberación; replantear estructura, legibilidad, retroalimentación y flujos principales. |

---

## Capítulo 1: Our Perception is Biased (Nuestra percepción está sesgada)

### Principio cognitivo clave
La percepción humana no es una copia fiel de la pantalla: está sesgada simultáneamente por la experiencia pasada (*priming*, *frames* perceptuales, habituación y *attentional blink*), el contexto inmediato (influencia *top-down* y *bottom-up*, incluso entre sentidos) y los objetivos actuales del usuario, que dirigen la mirada y filtran preconsciousmente todo lo que parece irrelevante.

### Checklist de reglas de diseño
- [ ] **Ausencia de pantallas o controles ambiguos**: ¿Todos los elementos visuales, etiquetas e indicadores admiten una única interpretación clara, verificada con usuarios para confirmar que todos entienden lo mismo? *(Pasa si no existen interpretaciones divergentes).*
- [ ] **Resolución de ambigüedad mediante convenciones o *priming***: Cuando un recurso gráfico pueda resultar ambiguo (p. ej., sombras proyectadas que asumen una fuente de luz superior para indicar relieve), ¿se apoya en convenciones conocidas por la audiencia objetivo o prepara contextualmente (*prime*) al usuario hacia la lectura correcta? *(Pasa si la convención es compartida por los usuarios o el contexto desambigua el elemento).*
- [ ] **Ubicación consistente de controles equivalentes**: ¿Los controles y paneles con la misma función (p. ej., "Atrás" y "Siguiente" en asistentes multipaso/*wizards*, navegación o buscador) ocupan exactamente la misma posición en todas las pantallas donde aparecen? *(Pasa si no cambian de ubicación ni se invierten en ningún paso).*
- [ ] **Apariencia visual consistente de controles equivalentes**: ¿Los botones y controles con idéntica función (p. ej., "Enviar") mantienen el mismo color, forma, tipografía y sombreado en todo el sistema para coincidir con el *frame* perceptual del usuario? *(Pasa si no existen variaciones arbitrarias entre formularios o secciones).*
- [ ] **Correspondencia con los *frames* perceptuales del dominio**: ¿La interfaz incluye los componentes que el usuario espera encontrar en ese tipo de servicio (p. ej., logo/nombre, barra de navegación y buscador en un sitio web; carrito y proceso de pago en comercio electrónico) en ubicaciones esperables? *(Pasa si la estructura coincide con el modelo mental estándar del dominio).*
- [ ] **Prevención de la habituación en mensajes y alertas**: ¿Los mensajes de error y confirmaciones ("¿Está seguro?") se reservan únicamente para casos justificados y diferenciados, evitando repeticiones frecuentes que hagan que el usuario los cierre por reflejo sin leerlos? *(Pasa si no aparecen diálogos repetitivos o alertas constantes ante acciones rutinarias).*
- [ ] **Control del ritmo temporal contra el *attentional blink***: ¿Se evita presentar estímulos, imágenes o notificaciones importantes en ráfagas rápidas (intervalos menores a 0.45 segundos entre eventos), manteniendo cada elemento relevante visible durante varios segundos? *(Pasa si ningún dato clave aparece inmediatamente tras otro evento captador de atención en menos de medio segundo).*
- [ ] **Coherencia del contexto visual y multisensorial**: ¿El texto circundante, la disposición gráfica y las señales de otros sentidos (p. ej., audio y video sincronizados) refuerzan la misma interpretación sin provocar lecturas erróneas ni ilusiones perceptuales? *(Pasa si el contexto local y multisensorial no contradice ni distorsiona el mensaje).*
- [ ] **Información disponible, prominente y mapeada a las metas del usuario**: En cada paso de la interacción, ¿la información y las acciones necesarias para los distintos objetivos del usuario están visibles, son prominentes y usan palabras o rasgos alineados con dichas metas? *(Pasa si un usuario enfocado en su objetivo localiza los elementos clave al escanear sin que su filtrado perceptual los descarte).*

### Errores comunes a detectar (Red Flags)
- Invertir la posición de botones habituales (como intercambiar "Atrás" y "Siguiente" en el último paso de un asistente/*wizard*), haciendo que los usuarios hagan clic por inercia en el botón equivocado.
- Cambiar la forma o el color de un botón recurrente (como "Enviar") en un formulario aislado respecto al resto del sitio, volviéndolo invisible para el usuario.
- Abusar de diálogos repetitivos de confirmación ("¿Está seguro?"), mensajes de error idénticos o banners parpadeantes que inducen habituación y cierre reflejo sin lectura.
- Colocar información relevante en zonas desconectadas de la meta activa del usuario (p. ej., un aviso importante en una esquina mientras el usuario busca enlaces académicos), quedando filtrada por completo.
- Mostrar secuencias rápidas de imágenes o avisos sucesivos donde el primer estímulo importante desencadena *attentional blink* y oculta los siguientes.

---

## Capítulo 2: Our Vision is Optimized to See Structure (Nuestra visión está optimizada para ver estructura)

### Principio cognitivo clave
El sistema visual humano es holístico y está neurológicamente optimizado para imponer estructura y percibir formas u objetos completos antes que líneas o bordes aislados. Esta organización automática responde a siete principios de la Gestalt: Proximidad, Similitud, Continuidad, Cierre, Simetría, Figura/Fondo y Destino Común.

### Checklist de reglas de diseño
- [ ] **Agrupación mediante Proximidad sin recuadros innecesarios**: ¿Los controles y datos relacionados se agrupan acercándolos entre sí (incluso jerárquicamente en grupos y subgrupos) y separándolos de otros bloques mediante espacio en blanco, evitando *group boxes* y líneas divisorias redundantes? *(Pasa si el espaciado define los grupos sin saturación de bordes).*
- [ ] **Proximidad clara entre cada etiqueta y su control**: ¿Cada etiqueta de campo, casilla o botón de opción (*radio button*) está visiblemente más cerca del control que describe que de cualquier otro control adyacente? *(Pasa si resulta inmediato distinguir qué etiqueta corresponde a cada control sin ambigüedad).*
- [ ] **Agrupación intencional por Similitud**: ¿Los elementos que pertenecen a una misma categoría o comparten estado usan rasgos visuales similares y distintivos (p. ej., texto en negrita para correos no leídos frente a texto regular para leídos, o formas/iconos consistentes para elementos equivalentes)? *(Pasa si la similitud visual coincide con relaciones reales del sistema).*
- [ ] **Respeto al principio de Continuidad en controles y alineaciones**: ¿Los elementos alineados y controles continuos (como barras deslizantes/*sliders* o pistas de rango) mantienen alineación y cohesión visual para percibirse como un único objeto continuo, sin contrastes bruscos que dividan visualmente el rango? *(Pasa si el control se percibe como una sola trayectoria u objeto continuo).*
- [ ] **Uso efectivo del Cierre (*Closure*) en representaciones parciales**: Cuando se representan colecciones o pilas de objetos (p. ej., documentos o mensajes apilados), ¿se muestra el objeto frontal completo junto con bordes parciales detrás para sugerir el conjunto completo sin sobrecargar la pantalla? *(Pasa si los elementos parcialmente ocluidos se reconocen como objetos completos).*
- [ ] **Simetría (*Prägnanz*) para simplificar datos complejos**: ¿Los conjuntos de datos estructurados o comparables se presentan en disposiciones simples y simétricas (como tablas alineadas en filas y columnas) en lugar de bloques irregulares o prosa? *(Pasa si la disposición simétrica permite escanear y extraer valores con rapidez).*
- [ ] **Separación inequívoca entre Figura y Fondo (*Figure/Ground*)**: ¿El contenido de atención principal (figura) se separa con claridad del fondo (ground), usando tamaño relativo y contraste adecuado sin ambigüedades perceptuales sobre qué está en primer plano? *(Pasa si el usuario distingue al instante el área activa del fondo contextual).*
- [ ] **Superposiciones Figura/Fondo para conservar contexto**: ¿Los avisos temporales, paneles desplegables o acciones emergentes se superponen sobre la pantalla actual (que pasa a segundo plano como fondo) en lugar de reemplazar completamente la vista previa? *(Pasa si el usuario mantiene referencia visual de dónde se encuentra en la interacción).*
- [ ] **Uso de Destino Común (*Common Fate*) en elementos en movimiento**: Cuando varios elementos relacionados se animan o manipulan en conjunto (p. ej., arrastrar múltiples archivos seleccionados o animar series de datos), ¿se desplazan en sincronía —reforzado por similitud de resaltado— para evidenciar su vínculo? *(Pasa si el movimiento sincronizado representa únicamente relaciones reales).*
- [ ] **Revisión integral contra agrupaciones Gestalt accidentales**: Al auditar la pantalla con los siete principios de Gestalt combinados, ¿se confirma que ninguna cercanía, similitud visual o alineación accidental sugiere relaciones inexistentes entre controles? *(Pasa si todas las relaciones percibidas son intencionales).*

### Errores comunes a detectar (Red Flags)
- Colocar un recuadro de agrupación (*group box*) alrededor de un solo control o añadir bordes y líneas divisorias redundantes cuando la proximidad ya agrupa los elementos.
- Espaciar mal las etiquetas de *radio buttons* o controles de formulario, dejándolas equidistantes o más cercanas al botón contiguo y provocando selecciones erróneas.
- Dar un estilo casi idéntico a controles independientes (p. ej., dos menús desplegables no relacionados), haciendo que por Similitud parezcan formar un grupo lógico.
- Usar colores excesivamente contrastantes a cada lado del manejador de un *slider* (p. ej., gris frente a rojo intenso) que tensan o rompen la percepción de un rango continuo.
- Sustituir toda la pantalla por una vista temporal en lugar de mostrar la información emergente como figura sobre el fondo contextual.

---

## Capítulo 3: We Seek and Use Visual Structure (Buscamos y usamos la estructura visual)

### Principio cognitivo clave
En software y sitios web, las personas no leen detenidamente cada palabra sino que escanean con rapidez en busca de información útil para su objetivo. La presentación concisa, la jerarquía visual e informacional y la fragmentación de datos (*chunking*) aprovechan la búsqueda humana de estructura y se ajustan a la capacidad limitada de la memoria a corto plazo.

### Checklist de reglas de diseño
- [ ] **Presentación esquemática y concisa en lugar de prosa**: ¿La información operativa (detalles de reserva, resúmenes, listas de opciones o pasos) se presenta mediante esquemas, listas con viñetas o listas numeradas en lugar de párrafos de prosa continua? *(Pasa si los datos clave pueden localizarse de un vistazo sin leer oraciones largas).*
- [ ] **Eliminación de repetición y ruido en listas y resultados**: ¿Las listas de enlaces y los resultados de búsqueda factorizan palabras repetitivas y metadatos redundantes, marcando como enlace únicamente los términos que diferencian cada opción? *(Pasa si las palabras clave distintivas sobresalen sin quedar enterradas en texto repetido).*
- [ ] **Alineación etiqueta-valor acorde al orden de lectura**: En tablas y resúmenes de resultados (p. ej., calculadoras o totales), ¿cada etiqueta aparece encima o a la izquierda de su valor correspondiente y claramente más próxima a este que al valor siguiente? *(Pasa si la correspondencia etiqueta-valor se percibe sin análisis consciente).*
- [ ] **Jerarquía visual clara en pantallas informativas y paneles de control**: ¿Tanto el contenido de lectura como los formularios y cuadros de diálogo están divididos en secciones y subsecciones bien etiquetadas, con encabezados más grandes/prominentes para niveles superiores y contenido prioritario ubicado más arriba en la página? *(Pasa si el usuario puede saltar inmediatamente las secciones irrelevantes para su meta).*
- [ ] **Jerarquía de información accesible para lectores de pantalla**: ¿Las secciones, subsecciones y áreas de formularios o diálogos están marcadas con niveles de encabezado semánticos adecuados (conforme a WCAG 2.0) para que usuarios ciegos o con baja visión puedan navegar directamente entre encabezados? *(Pasa si un lector de pantalla reconoce la jerarquía de encabezados sin obligar a recorrer linealmente todo el contenido).*
- [ ] **Fragmentación (*chunking*) en la visualización de datos largos**: ¿Los datos numéricos o códigos extensos (teléfonos, tarjetas de crédito, números de serie) se muestran divididos visualmente en bloques (*chunks*) manejables? *(Pasa si los números largos no aparecen como una cadena continua difícil de verificar).*
- [ ] **Soporte de *chunking* durante la entrada de datos**: ¿Los campos para ingresar teléfonos, tarjetas u otros códigos permiten escribir espacios, guiones o puntuación (o los insertan automáticamente al teclear), o bien proveen campos segmentados por bloque? *(Pasa si el usuario puede verificar fácilmente los dígitos que escribió sin ser penalizado por incluir separadores).*
- [ ] **Controles específicos por tipo de dato (*data-specific controls*)**: Para valores con formato estructurado (p. ej., fechas de vuelo o fechas de nacimiento), ¿se utilizan controles específicos o híbridos (campo de texto + calendario, menús de Mes/Día/Año o combinaciones) que previenen errores de formato? *(Pasa si el control impide o minimiza la entrada de valores con formato inválido).*

### Errores comunes a detectar (Red Flags)
- Presentar datos críticos (horarios de vuelo, requisitos u opciones de trámite) dentro de bloques densos de prosa sin viñetas ni estructura tabular.
- Listas de enlaces o resultados de búsqueda plagados de frases idénticas y metadatos repetidos que ocultan la información diferencial.
- Resúmenes numéricos donde las etiquetas aparecen debajo de sus cifras o con el mismo espaciado respecto al valor superior y al inferior.
- Cuadros de diálogo y formularios complejos presentados como una masa plana de controles sin secciones jerárquicas ni encabezados reconocibles por lectores de pantalla.
- Campos de tarjeta de crédito o teléfono que prohíben espacios o guiones, impidiendo el *chunking* y dificultando comprobar errores tipográficos.

---

## Capítulo 4: Our Color Vision is Limited (Nuestra visión del color es limitada)

### Principio cognitivo clave
Nuestros tres tipos de conos retinianos tienen sensibilidades desiguales y superpuestas (con muy baja sensibilidad a azules y violetas) y el cerebro procesa sus señales por sustracción en tres canales oponentes (rojo-verde, azul-amarillo y blanco-negro). Por ello somos sensibles al contraste y bordes, no a valores absolutos, y nuestra discriminación cromática se ve limitada por el tamaño, la palidez, la separación, el daltonismo y las condiciones externas de pantalla e iluminación.

### Checklist de reglas de diseño
- [ ] **Uso de colores altamente distintivos (canales oponentes)**: Cuando se codifican categorías o estados con color, ¿se priorizan los seis colores más distinguibles (rojo, verde, amarillo, azul, blanco y negro), que activan con fuerza un único canal oponente? *(Pasa si las categorías críticas evitan matices intermedios confusos).*
- [ ] **Separación de colores oponentes fuertes**: ¿Se evita colocar colores oponentes saturados directamente uno sobre otro o adyacentes (p. ej., rojo intenso sobre verde o azul puro sobre amarillo) que produzcan vibración visual (*shimmering*)? *(Pasa si ninguna combinación genera efecto vibrante o fatiga visual en bordes).*
- [ ] **Contraste por saturación y brillo verificable en escala de grises**: ¿Los colores que indican significados distintos se diferencian también en brillo y saturación, manteniéndose claramente distinguibles al convertir la interfaz a escala de grises? *(Pasa si la diferencia sobrevive intacta en una vista en escala de grises).*
- [ ] **Saturación, tamaño y proximidad suficientes en parches de color**: ¿Los indicadores de color, textos coloreados y muestras en leyendas de gráficos tienen saturación suficiente, tamaño grande (evitando cuadraditos diminutos) y separación razonable para compararlos sin dificultad? *(Pasa si el color no se aplica en trazos demasiado finos, tonos muy pálidos o áreas diminutas/lejanas).*
- [ ] **Distinción clara entre enlaces visitados y no visitados**: ¿Los enlaces ya visitados se distinguen claramente de los no visitados sin depender únicamente de dos tonos sutiles de azul (rango al que el ojo es menos sensible)? *(Pasa si ambos estados son distinguibles de inmediato).*
- [ ] **Ausencia de pares problemáticos para daltonismo**: ¿Se evitan combinaciones que personas con daltonismo rojo-verde (~8% de hombres y ~0.5% de mujeres) no pueden distinguir —como rojo oscuro vs. negro, rojo oscuro vs. verde oscuro, azul vs. púrpura, verde claro vs. blanco, o rojos/azules/violetas oscuros sobre fondos oscuros— validando la interfaz con un simulador de daltonismo? *(Pasa si el simulador de deuteranopía y otras deficiencias conserva todas las distinciones clave).*
- [ ] **Uso redundante del color con otras señales**: ¿Cada significado transmitido por color se refuerza simultáneamente con otro recurso (forma distinta, negrita, borde grueso, etiqueta textual y texto `ALT` para lectores de pantalla)? *(Pasa si la información sigue siendo 100% comprensible eliminando por completo el color).*
- [ ] **Resiliencia ante dispositivos, modo oscuro y luz ambiental**: ¿Los contrastes y diferencias cromáticas se mantienen legibles frente a variaciones entre monitores/proyectores, pantallas en escala de grises, filtros nocturnos (menos azul), *dark mode*, ángulos de visión LCD y luz solar o reflejos? *(Pasa si la interfaz no depende de calibraciones ideales de oficina para entenderse).*

### Errores comunes a detectar (Red Flags)
- Señalar el paso activo de un flujo únicamente rellenando un círculo con un verde muy pálido casi indistinguible del blanco.
- Gráficos de datos con leyendas de parches de color diminutos o paletas que mezclan azul con púrpura y verde con caqui.
- Enlaces visitados y no visitados diferenciados solo por dos matices muy próximos de azul.
- Combinaciones directas de colores oponentes saturados (como rojo sobre verde) que producen sensación molesta de vibración en los bordes.
- Usar color como único indicador de estado o categoría (p. ej., puntos azules vs. puntos verdes del mismo tamaño y forma) sin señalización redundante ni texto alternativo.

---

## Capítulo 5: Our Peripheral Vision is Poor (Nuestra visión periférica es pobre)

### Principio cognitivo clave
A diferencia de una cámara digital, solo el 1% central de la retina (la fóvea, ~1–2 cm en pantalla a distancia normal) ofrece alta resolución espacial y cromática; el 99% periférico equivale a ceguera legal (20/200) y existe además un punto ciego. La visión periférica no lee detalles: sirve para ver con poca luz, detectar movimiento y guiar la fóvea hacia objetivos que generan *pop-out* (color, peso, forma global o movimiento).

### Checklist de reglas de diseño
- [ ] **Ubicación de mensajes y errores dentro o cerca de la zona fóveal**: ¿Los mensajes de error, alertas y resultados de una acción aparecen junto al lugar donde el usuario está mirando (cerca del botón pulsado, del puntero o del campo editado, en vez de barras distantes)? *(Pasa si el aviso se encuentra en la zona de atención inmediata del usuario).*
- [ ] **Marcado prominente del error y del campo afectado**: ¿El mensaje de error es suficientemente grande y visible, y señala claramente el campo o control específico donde ocurrió el problema? *(Pasa si tanto la causa como el control erróneo se localizan al instante).*
- [ ] **Inclusión de símbolos de error reconocibles**: ¿Los mensajes de error o advertencia incorporan un icono o símbolo estándar de error además del texto y el color? *(Pasa si el error es identificable visualmente incluso antes de leer el texto).*
- [ ] **Uso exclusivo del color rojo para errores y alertas**: ¿Se reserva el color rojo para errores, peligros o alertas evitando que títulos u elementos decorativos rojos cercanos camuflen la aparición de un error en la visión periférica (o, si el rojo es color corporativo/cultural, se utiliza otro color distintivo más símbolos)? *(Pasa si un error rojo crea un contraste nuevo e inequívoco en la pantalla).*
- [ ] **Uso de *pop-out* periférico para acelerar la búsqueda visual**: ¿Los elementos críticos, encabezados y estados de alerta emplean rasgos detectables en visión periférica —color distintivo, peso tipográfico/negrita, forma global o movimiento— para lograr búsqueda visual no lineal? *(Pasa si los objetivos prioritarios "saltan" a la vista sin obligar a leer linealmente cada ítem).*
- [ ] **Iconos diferenciables por color y silueta global**: En barras o paletas de iconos, ¿cada icono presenta un color predominante y una forma general suficientemente distintos para ser detectado en la periferia, evitando excesivo detalle fino? *(Pasa si los iconos siguen siendo reconocibles como siluetas/manchas diferenciadas).*
- [ ] **Posiciones fijas en menús, listas y paletas**: ¿Todos los elementos en menús de texto, listas y barras de herramientas mantienen siempre una ubicación estable sin reordenarse dinámicamente? *(Pasa si no existen "menús dinámicos" que impidan aprender la posición espacial y fuercen búsquedas lineales permanentes).*
- [ ] **Uso estrictamente limitado de *pop-ups* modales**: ¿Se evitan cuadros emergentes modales para mensajes menores o validaciones simples de formulario, reservando los modales de aplicación para riesgo de pérdida de datos y los modales de sistema solo para fallos críticos (sin depender de ventanas *pop-up* bloqueables en navegadores)? *(Pasa si no se interrumpe al usuario innecesariamente con diálogos bloqueantes).*
- [ ] **Restricción del uso de sonido para alertas**: ¿Se evita depender de pitidos o señales sonoras para avisar de errores en entornos compartidos (oficinas, aulas), ruidosos o donde los usuarios suelen tener el audio silenciado? *(Pasa si ninguna alerta esencial depende exclusivamente del sonido, salvo contextos específicos como juegos).*
- [ ] **Animaciones de atención breves (0.25–0.5 s) y dosificadas**: Si se utiliza movimiento o parpadeo para atraer la fóvea (p. ej., sacudir brevemente un diálogo ante error de login o un parpadeo único al elegir una opción de menú), ¿dura entre un cuarto y medio segundo y se usa con extrema moderación para no distraer, afectar a personas con dificultades atencionales ni generar habituación? *(Pasa si no existen elementos con parpadeo persistente ni uso abusivo de movimiento).*

### Errores comunes a detectar (Red Flags)
- Desplegar errores de inicio de sesión o formularios en una barra superior lejana o en texto diminuto fuera de la zona fóveal respecto al botón presionado.
- Usar rojo en encabezados o elementos decorativos de la misma pantalla donde el rojo señaliza errores, haciendo que la periferia no registre ningún cambio cuando surge el error.
- Implementar "menús dinámicos" que cambian de lugar las opciones según frecuencia o contexto, impidiendo la memoria espacial del usuario.
- Utilizar cuadros de diálogo emergentes (*pop-ups*) modales intrusivos para validaciones menores como un campo obligatorio omitido.
- Incluir avisos que parpadean continuamente o abusar de *pop-ups*, sonidos y animaciones hasta provocar habituación ("el cuento del lobo").

---

## Capítulo 6: Reading is Unnatural (Leer no es natural)

### Principio cognitivo clave
El cerebro humano está predispuesto para el lenguaje hablado, pero no para la lectura: leer es una habilidad artificial entrenada solo en la fóvea y perifóvea mediante saltos oculares (*saccades*) y reconocimiento automático *bottom-up* de rasgos y letras (apoyado por contexto *top-down*). Un mal diseño tipográfico o el exceso de texto degrada la lectura automática a un proceso consciente que satura la memoria de trabajo y excluye a lectores menos hábiles.

### Checklist de reglas de diseño
- [ ] **Vocabulario sencillo, consistente y libre de jerga (*plain language*)**: ¿Se evitan tecnicismos informáticos (*geek speak*, p. ej., "reautenticar") y palabras poco frecuentes o legalistas, usando términos cotidianos y consistentes para el público objetivo? *(Pasa si cualquier usuario previsto comprende los términos sin detenerse a deducirlos).*
- [ ] **Tipografías familiares y sin bloques en MAYÚSCULAS (*ALL CAPS*)**: ¿El texto usa tipografías claras y fáciles de distinguir (sin estilos decorativos ni de contorno/*outline*) y evita frases o párrafos en MAYÚSCULAS sostenidas (que reducen la velocidad de lectura un 10–15%)? *(Pasa si el cuerpo textual usa mayúsculas y minúsculas estándar en tipografía legible).*
- [ ] **Tamaño de fuente adecuado para la audiencia**: ¿Todo texto relevante (instrucciones, estados, términos clave) tiene un tamaño fácilmente resoluble por el sistema visual del usuario, evitando fuentes diminutas comprimidas para ahorrar espacio? *(Pasa si no existen bloques de texto diminutos que obliguen a esforzar la vista).*
- [ ] **Fondos limpios sin patrones ni ruido visual**: ¿El texto se presenta siempre sobre fondos uniformes y limpios, evitando texturas, imágenes complejas o patrones que interfieran con el reconocimiento de rasgos y letras? *(Pasa si no existe ruido visual detrás o alrededor de los caracteres).*
- [ ] **Relación de contraste texto-fondo mínima de 4.5:1**: ¿Todo texto —incluyendo subtítulos, tiempos estimados y etiquetas secundarias— alcanza al menos una relación de contraste de 4.5:1 contra su fondo (especialmente crítico para adultos mayores de 50 años)? *(Pasa si no aparece texto gris claro sobre gris o combinaciones de bajo contraste).*
- [ ] **Alineación uniforme en el borde de inicio (sin párrafos centrados)**: ¿Los párrafos y textos multilínea están alineados al margen de inicio de lectura (izquierda en escrituras occidentales, derecha en escrituras RTL), reservando el centrado únicamente para elementos cortos e independientes? *(Pasa si ningún párrafo multilínea está centrado ni tiene borde inicial irregular que desoriente los *saccades*).*
- [ ] **Eliminación de repetición textual que dificulta distinguir líneas**: ¿Las listas de opciones o configuraciones evitan repetir el mismo texto línea tras línea, permitiendo identificar de inmediato la diferencia esencial entre cada opción? *(Pasa si el usuario distingue qué cambia en cada opción sin releer texto idéntico).*
- [ ] **Formato escaneable con jerarquía visual**: ¿El texto está estructurado mediante encabezados, listas con viñetas, tablas y énfasis visual en palabras clave para apoyar el escaneo rápido? *(Pasa si el usuario puede extraer la información que busca sin leer párrafos completos).*
- [ ] **Minimización drástica del texto innecesario**: ¿Se han eliminado párrafos de bienvenida, explicaciones redundantes y descripciones largas en prosa, ofreciendo solo el texto mínimo necesario para cumplir la meta (con detalles adicionales bajo demanda) y reduciendo pasos manuales cuando la tecnología permite automatizarlos? *(Pasa si no existe texto superfluo que el usuario ignorará o que lo intimidará).*
- [ ] **CAPTCHAs legibles con alternativa accesible (si aplican)**: En caso de incluir CAPTCHAs textuales, ¿son lo suficientemente claros para que las personas puedan leerlos y ofrecen siempre la opción de recargar otro reto o cambiar a un desafío no visual? *(Pasa si el reto no bloquea al usuario humano ni carece de alternativa).*
- [ ] **Validación de comprensión textual con usuarios reales**: ¿Se ha probado el texto esencial con usuarios reales (desde prototipos hasta antes del lanzamiento), reescribiendo, acortando o reemplazando por gráficos cualquier texto que cause dudas? *(Pasa si existe validación real de que el público objetivo entiende los textos rápidamente).*

### Errores comunes a detectar (Red Flags)
- Mensajes de error redactados en jerga técnica (*geek speak*, p. ej., *"Your session has expired. Please reauthenticate"*) o vocabulario jurídico rebuscado.
- Texto gris sobre fondo gris o con contraste inferior a 4.5:1 (como indicadores de descarga casi invisibles) o texto colocado sobre fondos estampados.
- Párrafos multilínea centrados, tipografías de contorno (*outline*), fuentes diminutas (p. ej., 7 pt) o bloques extensos escritos en MAYÚSCULAS.
- Párrafos de bienvenida e instrucciones largas en prosa cuando bastarían viñetas mínimas, un solo campo o un botón directo (p. ej., geolocalización automática en lugar de instrucciones extensas).
- Opciones de compra o configuración repetitivas que esconden el único dato relevante (como el idioma de un teclado) entre frases idénticas.

---

## Capítulo 7: Our Attention is Limited; Our Memory is Imperfect (Nuestra atención es limitada; nuestra memoria es imperfecta)

### Principio cognitivo clave
La memoria de trabajo no es un depósito separado sino el foco activo y volátil de la atención, limitado aproximadamente a 3–5 elementos o detalles simultáneos (~4±1). La memoria a largo plazo (semántica, episódica y procedimental), aunque vasta, almacena patrones de rasgos comprimidos que pierden detalle con el desuso, se distorsionan con emociones y se alteran cada vez que se recuperan.

### Checklist de reglas de diseño
- [ ] **Visibilidad continua del estado y acciones previas**: ¿La interfaz muestra en pantalla el estado actual del sistema y los datos o selecciones realizadas, evitando exigir que el usuario los retenga en su memoria de trabajo entre pantallas o momentos? *(Pasa si el usuario nunca necesita recordar qué hizo en el paso anterior).*
- [ ] **Persistencia de los términos de búsqueda en los resultados**: ¿La pantalla de resultados de búsqueda mantiene visibles los términos exactos ingresados por el usuario para facilitar la evaluación y ajuste de la consulta? *(Pasa si el término buscado se conserva visible junto a los resultados).*
- [ ] **Eliminación de modos o retroalimentación de modo fuerte y continua**: ¿El sistema evita diseños con modos donde un mismo control produce efectos distintos según el contexto; y si los modos son inevitables, provee un indicador persistente e inequívoco del modo activo? *(Pasa si se previenen errores de modo sin depender de que el usuario recuerde qué modo activó).*
- [ ] **Un solo llamado a la acción (*Call to Action*) dominante por pantalla o meta**: ¿Cada página o pantalla evita múltiples llamados a la acción en competencia, priorizando un único CTA principal (o uno claramente diferenciado para cada meta legítima del usuario)? *(Pasa si la atención del usuario no se fragmenta entre peticiones rivales).*
- [ ] **Uso de embudos de proceso (*process funnels*) sin distracciones**: Una vez que el usuario ha elegido su objetivo (p. ej., iniciar un proceso de compra o trámite), ¿se eliminan enlaces y llamados a la acción ajenos que puedan desviar su atención limitada? *(Pasa si el flujo guía limpiamente hasta completar la meta).*
- [ ] **Jerarquías de navegación anchas y poco profundas con *breadcrumbs***: ¿Los menús, pantallas y cuadros de diálogo priorizan estructuras anchas y superficiales en lugar de anidamientos profundos, e incluyen rutas de navegación (*breadcrumbs*) siempre que la profundidad supere los dos niveles? *(Pasa si el usuario sabe en todo momento dónde está y de dónde vino sin saturar su memoria de trabajo).*
- [ ] **Brevedad, límite de ítems y apoyo visual en interfaces de voz (VUI)**: Si el producto incluye voz, ¿las emisiones habladas son cortas y divididas en turnos breves, las listas verbales se limitan a un máximo de 4–5 ítems (salvo ítems muy familiares) y se complementan con salida en pantalla o luces cuando el dispositivo las posee? *(Pasa si el audio no satura la memoria a corto plazo).*
- [ ] **Autenticación y seguridad compatibles con la memoria a largo plazo**: ¿Los mecanismos de PIN, contraseñas y recuperación evitan reglas arbitrarias imposibles de recordar y permiten opciones memorables (como crear una pregunta de seguridad propia con respuesta única en lugar de forzar solo preguntas predefinidas ambiguas)? *(Pasa si el diseño no empuja a los usuarios a anotar contraseñas en notas adhesivas o depender de soporte).*
- [ ] **Consistencia operativa entre funciones y objetos**: ¿Las distintas funciones y objetos del sistema operan de manera consistente y con mínimas excepciones, reduciendo la cantidad de reglas específicas que el usuario debe almacenar y recuperar de la memoria a largo plazo? *(Pasa si lo aprendido en una parte del sistema se transfiere de forma predecible al resto).*
- [ ] **Herramientas integradas que aumenten la memoria del usuario**: ¿El sistema ofrece apoyos externos (historiales visibles, listas, registros de actividad, recordatorios) en lugar de exigir recordar hechos arbitrarios o procedimientos poco frecuentes? *(Pasa si la interfaz descarga la carga memorística en el sistema).*

### Errores comunes a detectar (Red Flags)
- Páginas de resultados de búsqueda que limpian el campo de consulta y ocultan qué buscó el usuario.
- Modos activos sin indicación clara y persistente, causando *mode errors* cuando el usuario olvida que el sistema está en un modo especial.
- Pantallas saturadas de múltiples llamados a la acción en competencia o flujos críticos llenos de enlaces distractores que rompen el *process funnel*.
- Navegación estrecha y excesivamente profunda (muchos niveles de menús o cuadros de diálogo encadenados) sin *breadcrumbs*.
- Flujos de registro que exigen PINs con restricciones contradictorias (llegando a sugerir escribirlos en papel) o preguntas de seguridad cerradas cuyas respuestas el usuario no recuerda o tienen múltiples respuestas válidas.

---

## Capítulo 8: Limits on Attention Shape Our Thought and Action (Los límites de la atención moldean nuestro pensamiento y acción)

### Principio cognitivo clave
La escasez extrema de atención y memoria de trabajo moldea siete patrones predecibles de conducta: nos enfocamos en metas (no en la herramienta), sufrimos *inattentional blindness* y *change blindness*, dependemos de ayudas externas de memoria, seguimos literalmente el "rastro de información" (*information scent*), preferimos rutas familiares en piloto automático, operamos bajo el ciclo *Meta–Ejecutar–Evaluar* y olvidamos pasos de cierre (*closure slips*) al concluir el objetivo principal.

### Checklist de reglas de diseño
- [ ] **Herramienta transparente centrada en la meta ("Don't Make Me Think")**: ¿La interfaz pasa a segundo plano evitando llamar la atención sobre sí misma o exigir al usuario descifrar cómo funciona, de modo que pueda concentrarse en su tarea sin perder el hilo? *(Pasa si el usuario no debe interrumpir su objetivo para resolver problemas de la propia interfaz).*
- [ ] **Cambios críticos altamente salientes contra el *change blindness***: Cuando una acción del usuario altera información en otra parte de la pantalla (p. ej., cambia el precio al modificar una fecha de viaje o surge un error), ¿el cambio se destaca de forma evidente (resaltado temporal, animación breve o señalización prominente) para que no pase desapercibido? *(Pasa si ningún cambio relevante ocurre de manera silenciosa fuera del foco actual).*
- [ ] **Visibilidad automática de lo realizado frente a lo pendiente**: ¿La interfaz actúa como ayuda externa de memoria marcando claramente qué ha completado o revisado el usuario (p. ej., enlaces visitados, mensajes leídos vs. no leídos, pasos finalizados vs. en progreso)? *(Pasa si el usuario identifica de un vistazo en qué punto dejó su trabajo).*
- [ ] **Capacidad del usuario para marcar u organizar elementos en progreso**: En sistemas con múltiples ítems o tareas, ¿se permite al usuario marcar, asignar etiquetas/colores, tildar elementos o mover objetos entre estados/carpetas para llevar seguimiento de su progreso? *(Pasa si las listas o colecciones pueden marcarse para no depender de la memoria a corto plazo).*
- [ ] **Rastro de información (*information scent*) fuerte y literal en cada decisión**: Al aplicar un recorrido cognitivo (*cognitive walkthrough*) por cada decisión, ¿existen opciones claras para todas las metas probables y las etiquetas reflejan literalmente la acción real (evitando confirmaciones confusas como "OK / Cancelar" al cancelar una operación)? *(Pasa si las palabras de botones, menús y enlaces guían sin ambigüedad hacia la meta correcta).*
- [ ] **Rutas intuitivas desde la primera pantalla con atajos visibles para expertos**: ¿La pantalla inicial conduce sin esfuerzo cognitivo hacia las rutas principales (priorizando menos pensamiento sobre menos pulsaciones en software de uso ocasional), y a la vez muestra atajos o aceleradores (p. ej., atajos de teclado en menús) para que usuarios experimentados aceleren su trabajo? *(Pasa si novatos avanzan en piloto automático y expertos descubren rutas más rápidas).*
- [ ] **Soporte a la fase Meta (*Goal*) del ciclo de acción**: ¿La interfaz ofrece puntos de partida evidentes y rutas claras desde el inicio para cada objetivo principal que soporta el sistema? *(Pasa si el usuario sabe inmediatamente cómo empezar su tarea).*
- [ ] **Soporte a la fase Ejecutar (*Execute*) basado en el dominio de la tarea**: ¿Los objetos, conceptos y acciones de la interfaz corresponden al lenguaje de la tarea del usuario y no a la implementación técnica, sin exigir pasos que parezcan alejarlo de su objetivo? *(Pasa si el usuario no necesita traducir su tarea a conceptos técnicos del sistema).*
- [ ] **Soporte a la fase Evaluar (*Evaluate*) con progreso visual y salida segura**: ¿El sistema muestra retroalimentación clara del avance hacia la meta (indicadores visuales de pasos o medidores de progreso como fortaleza de contraseña) y permite retroceder o salir de acciones que no acercan al objetivo? *(Pasa si el usuario puede comprobar si se acerca a su meta y deshacer pasos erróneos).*
- [ ] **Prevención de olvidos de cierre (*closure slips*)**: Para tareas con pasos finales de limpieza o cierre tras cumplir la meta principal (p. ej., salir de sesiones públicas, esperar procesos en segundo plano antes de cerrar, desactivar un modo especial), ¿el sistema avisa de lo pendiente o lo resuelve automáticamente (p. ej., revertir modos por tiempo de espera o mediante controles mantenidos/*spring-loaded*)? *(Pasa si no se deja al usuario expuesto a olvidar pasos posteriores a su objetivo principal).*

### Errores comunes a detectar (Red Flags)
- Actualizar un dato crítico en otra zona de la pantalla (como el precio al cambiar la fecha de un viaje) sin resaltado ni llamada de atención, provocando *change blindness*.
- Diálogos de confirmación con botones literales engañosos (como "OK" para cancelar una transacción y "Cancelar" para abortar la cancelación), generando un *information scent* confuso.
- Menús o pantallas de selección donde distintas opciones comparten palabras clave ambiguas o esconden tareas frecuentes bajo etiquetas genéricas como "Otros servicios".
- Flujos multipaso sin indicador visual de progreso ni mecanismo sencillo para retroceder cuando una decisión no lleva a la meta esperada.
- Modos especiales, sesiones o procesos en segundo plano que no se revierten automáticamente ni advierten al usuario al finalizar la tarea principal, ocasionando *closure slips*.

---

## Auditoría Express (Top 15)

Resumen de las 15 verificaciones de mayor impacto transversal para realizar una evaluación rápida de alto valor en cualquier interfaz:

| Prioridad | Criterio a revisar | Capítulo de origen | Estado |
| :---: | :--- | :--- | :---: |
| **P1 — Crítica** | **Contraste texto-fondo ≥ 4.5:1 y fondos sin ruido visual**: Todo texto informativo y secundario cumple contraste mínimo 4.5:1 sobre fondos limpios sin patrones ni texturas. | [Capítulo 6](#capítulo-6-reading-is-unnatural-leer-no-es-natural) | ☐ Pendiente |
| **P1 — Crítica** | **Errores visibles en la zona fóveal con símbolo y rojo reservado**: Los mensajes de error aparecen donde mira el usuario, señalan el campo afectado, incluyen icono de error y no compiten con otros elementos rojos cercanos. | [Capítulo 5](#capítulo-5-our-peripheral-vision-is-poor-nuestra-visión-periférica-es-pobre) | ☐ Pendiente |
| **P1 — Crítica** | **Uso redundante del color y compatibilidad con daltonismo**: Ninguna información depende solo del color; las distinciones sobreviven en escala de grises y en simuladores de daltonismo rojo-verde. | [Capítulo 4](#capítulo-4-our-color-vision-is-limited-nuestra-visión-del-color-es-limitada) | ☐ Pendiente |
| **P1 — Crítica** | **Rastro de información (*information scent*) fuerte y literal**: En cada punto de decisión y confirmación, las etiquetas de botones y opciones coinciden literalmente con la meta real del usuario (sin "OK/Cancelar" engañosos). | [Capítulo 8](#capítulo-8-limits-on-attention-shape-our-thought-and-action-los-límites-de-la-atención-moldean-nuestro-pensamiento-y-acción) | ☐ Pendiente |
| **P1 — Crítica** | **Consistencia de ubicación, aspecto y operación de controles**: Botones y acciones equivalentes mantienen exactamente la misma posición, estilo visual y comportamiento en toda la interfaz. | [Capítulo 1](#capítulo-1-our-perception-is-biased-nuestra-percepción-está-sesgada) y [Capítulo 7](#capítulo-7-our-attention-is-limited-our-memory-is-imperfect-nuestra-atención-es-limitada-nuestra-memoria-es-imperfecta) | ☐ Pendiente |
| **P1 — Crítica** | **Cambios importantes altamente salientes (sin *change blindness*)**: Cuando una acción modifica precios, estados o mensajes en otra zona de la pantalla, el cambio se destaca claramente para atraer la atención. | [Capítulo 8](#capítulo-8-limits-on-attention-shape-our-thought-and-action-los-límites-de-la-atención-moldean-nuestro-pensamiento-y-acción) | ☐ Pendiente |
| **P2 — Alta** | **Agrupación limpia por Proximidad (Gestalt)**: Controles relacionados están agrupados por espacio en blanco (sin *group boxes* redundantes) y cada etiqueta está inequívocamente pegada a su control. | [Capítulo 2](#capítulo-2-our-vision-is-optimized-to-see-structure-nuestra-visión-está-optimizada-para-ver-estructura) | ☐ Pendiente |
| **P2 — Alta** | **Jerarquía visual e informacional accesible**: El contenido y los paneles usan secciones con encabezados visuales y semánticos (WCAG), listas escaneables y cero repetición ruidosa. | [Capítulo 3](#capítulo-3-we-seek-and-use-visual-structure-buscamos-y-usamos-la-estructura-visual) | ☐ Pendiente |
| **P2 — Alta** | **Prevención de errores de modo (*mode errors*)**: Se evitan modos ocultos o se muestra retroalimentación continua e inconfundible del modo activo. | [Capítulo 7](#capítulo-7-our-attention-is-limited-our-memory-is-imperfect-nuestra-atención-es-limitada-nuestra-memoria-es-imperfecta) | ☐ Pendiente |
| **P2 — Alta** | **Lenguaje sencillo (*plain language*) y recorte de prosa innecesaria**: Se elimina jerga técnica (*geek speak*), bloques en MAYÚSCULAS, párrafos centrados y muros de texto que nadie lee. | [Capítulo 6](#capítulo-6-reading-is-unnatural-leer-no-es-natural) | ☐ Pendiente |
| **P2 — Alta** | **Un único CTA dominante y *process funnels* sin distracciones**: Cada pantalla evita llamados a la acción en competencia y los flujos en curso eliminan enlaces que distraen de la meta. | [Capítulo 7](#capítulo-7-our-attention-is-limited-our-memory-is-imperfect-nuestra-atención-es-limitada-nuestra-memoria-es-imperfecta) | ☐ Pendiente |
| **P2 — Alta** | **Visibilidad de progreso, estado y salida segura (*Evaluate*)**: El sistema indica claramente lo ya realizado vs. pendiente (enlaces visitados, pasos visuales de progreso, términos buscados) y permite retroceder. | [Capítulo 8](#capítulo-8-limits-on-attention-shape-our-thought-and-action-los-límites-de-la-atención-moldean-nuestro-pensamiento-y-acción) y [Capítulo 7](#capítulo-7-our-attention-is-limited-our-memory-is-imperfect-nuestra-atención-es-limitada-nuestra-memoria-es-imperfecta) | ☐ Pendiente |
| **P3 — Media** | ***Chunking* y controles específicos por tipo de dato**: Números largos se visualizan e ingresan en bloques (*chunks*) y datos estructurados (fechas) usan controles específicos que previenen errores. | [Capítulo 3](#capítulo-3-we-seek-and-use-visual-structure-buscamos-y-usamos-la-estructura-visual) | ☐ Pendiente |
| **P3 — Media** | **Posiciones fijas en menús y uso moderado de alertas intrusivas**: No existen menús dinámicos que reordenen opciones, y *pop-ups* modales, sonidos o parpadeos (0.25–0.5 s) se dosifican para evitar habituación. | [Capítulo 5](#capítulo-5-our-peripheral-vision-is-poor-nuestra-visión-periférica-es-pobre) y [Capítulo 1](#capítulo-1-our-perception-is-biased-nuestra-percepción-está-sesgada) | ☐ Pendiente |
| **P3 — Media** | **Prevención de *closure slips* y navegación superficial con *breadcrumbs***: El sistema recuerda o automatiza pasos de cierre tras la meta principal y provee *breadcrumbs* en jerarquías de más de dos niveles. | [Capítulo 8](#capítulo-8-limits-on-attention-shape-our-thought-and-action-los-límites-de-la-atención-moldean-nuestro-pensamiento-y-acción) y [Capítulo 7](#capítulo-7-our-attention-is-limited-our-memory-is-imperfect-nuestra-atención-es-limitada-nuestra-memoria-es-imperfecta) | ☐ Pendiente |
