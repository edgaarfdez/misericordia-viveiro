# Futuras versiones y puntos de ampliación (CMV3-17)

Documento de hoja de ruta. **No se ha implementado nada anticipado** (sin cambios de código), no se ha contratado, publicado ni activado ningún servicio, y la numeración es orientativa, no un compromiso cerrado. Fuentes: kit 17 (`02_ESPECIFICACIONES`, §25, §53).

## 1. Hoja de ruta orientativa (ninguna idea se pierde al cambiarla de versión)
| Versión | Contenido |
|---|---|
| V3.0 | Simulador de gestión completo: economía, progresión, patrimonio, instalaciones, procesión gestionable, identidad inicial de Viveiro |
| V3.1 | Más realismo cofrade, proveedores, ornamentación, documentación, enciclopedia ampliada, fotos y particularidades (ver `realismo-v3.md`: 31 ideas propuestas) |
| V3.2 | Mapa general, planos documentados, ambiente estacional, animaciones mejoradas (3 ideas propuestas) |
| V4 | Procesión directamente jugable: control de tronos, levantás, giros, roles |
| V5 | Modelos 3D, escaneo/reconstrucción de imágenes y tronos, edificios, calles, carpa, capilla, casa hermandad |
| Posteriores | Exploración libre, instalaciones visitables, tiendas móviles, app móvil, Google Play/App Store, posible monetización (solo con decisión expresa) |

## 2. Puntos de ampliación ya existentes en V3 (verificados en el repositorio)
| Ampliación (§53) | Dónde se engancha hoy | Estado |
|---|---|---|
| Nuevas adquisiciones | catálogo por `ctx.catalogo` + `manager-tienda.js` (`cotizar-articulo`/`confirmar-compra`); datos, no código | listo; catálogo real pendiente |
| Nuevos logros / niveles | `manager-progresion.js`, fuentes de XP por `ctx.config.fuentesXp` | listo; catálogo de logros pendiente |
| Nuevos acontecimientos | `manager-eventos.js` (datos externos) | listo; catálogo pendiente |
| Nuevas actividades | `ctx.actividades` en `manager-agenda.js` | listo; catálogo pendiente |
| Nuevos edificios / planos reales | `manager-instalaciones.js` + `manager-plano.js` (reglas de plano, unidades de plano, no GPS) | parcial; planos reales y recreaciones pendientes |
| Modificaciones económicas | parámetros por contexto en `manager-economia.js`/`manager-financiacion.js`; importes en céntimos | listo |
| Objetos decorativos, ilustraciones, personalización | inventario de recursos (`manager-identidad.js`, 35 pendientes) con representación neutral | listo; recursos sin autorización |
| Nuevos mapas | grafo del recorrido (`manager-procesion.js` `crearGrafo`), datos en `datos/recorrido.json` | solo recorrido; mapa general no existe |
| Procesión jugable, roles | ver §3; hoy el motor valida avances con límites y no hay control directo | no existe (V4) |
| Exploración libre / app móvil / tiendas | nada anticipado; ver §4 | no existe |

## 3. Separación de la procesión para sustituir 2D por 3D (§53)
`manager-procesion.js` ya separa lógica de representación, de modo que un modelo 3D pueda sustituir la miniatura 2D con la misma distancia lógica (la lógica trabaja en distancia sobre el grafo, no en píxeles):
| Aspecto | Dónde está hoy |
|---|---|
| Geometría | `crearGrafo` (siete aristas, polilíneas en unidades de plano) |
| Posición y dirección | `posicion`/`posiciones`: arista, x, y y `rumbo` derivados de la distancia lógica |
| Movimiento y ritmo | comando `avanzar` y `limites` {separacionMin, separacionMax, avanceMax} |
| Estado del participante / del trono | `secciones` (cabeza/largo) y `estado` de la procesión |
| Incidencias y decisiones | `generar-pronostico`, `comprobar-incidencia`, `decidir`, `resolver-incidencia` |
| Representación visual | `capas`, `animacion`, `descripcionAccesible` (salidas de lectura; no escriben estado) |
| Sonidos | **no existe**; pendiente (solo habría que añadir una salida de lectura) |
| Animaciones | `SUBFASES`/`avanzar-animacion` (Carlos V) como estado; la animación visual queda fuera |
Contrato para renderizar (futuro): recibe geometría, posición, rumbo, ritmo, estado y efectos; **no escribe economía**. Un control directo (V4) debería solicitar comandos validados al motor (mismo `ManagerContratos.ejecutar`) y funcionar con teclado, ratón y táctil, **sin relevos**. Ningún dato queda atado a coordenadas de una imagen concreta: son unidades de plano.

## 4. Fotografías, escaneos, plataformas y monetización
- Fotos y escaneos futuros requieren permisos, escala y evidencia; **no se promete reconstrucción exacta desde una foto**. Hasta entonces, representación neutral rotulada (ver `identidad-v3.md`).
- PWA/Capacitor: exigen prueba local, de actualización y de migración de guardados (hoy `manager-guardado.js` migra y conserva); **no** se añade servidor por defecto.
- Un archivo importado es transporte manual entre dispositivos, **no sincronización remota**.
- No se crean cuentas de tienda, no se pagan cuotas, no se activan APIs, publicidad, analítica ni compras, no se recopilan datos. Comprobado: ningún módulo `manager-*.js` de V3 hace peticiones de red (`fetch`/XHR/WebSocket/beacon); el único `fetch` es de `manager-ui.js`, de la versión 2.0, a recursos del mismo origen.
- Google Play/App Store y monetización: decisión expresa, revisión de requisitos vigentes en ese momento y **sin fijar precios antiguos como actuales**. Preparación ya disponible: recursos estáticos, persistencia portable y navegación táctil modelada (`interfaces-v3.md`, objetivo táctil 44 px).
- Explorar solo tras estabilidad del núcleo y criterios de lanzamiento.

## 5. Mapa de ideas no implementadas y motivo
| Idea | Versión propuesta | Motivo de no implementarla ahora |
|---|---|---|
| Mapa general interactivo, Viveiro por estación | V3.2 | requiere planos y gráficos sin datos |
| Proveedores/artesanos, flores/altares, contratos ficticios, álbum ampliado | V3.1 | ampliaciones candidatas; no bloquean V3.0 |
| Planos reales, 3D, exploración | V5+ | sin planos ni permisos |
| Control directo de tronos | V4 | requiere núcleo estable y diseño de roles |
| Tiendas móviles, publicación, monetización | posteriores | decisión expresa pendiente |
| 130 medidas numeradas del §23 | — | **no recuperadas**: solo 40 ideas con `original_measure_id` null |

## Pruebas del kit 17 (revisión documental)
- **T17-01 Alcance**: la revisión de «futuro 3D» queda documentada en §3 y §5; `git diff` de `secciones/` vacío para este commit (ver evidencia en el informe).
- **T17-02 Servicios**: hoja de ruta de tiendas móviles en §4 y §5 sin contratar, publicar ni activar analítica; comprobación de red negativa en módulos V3.
