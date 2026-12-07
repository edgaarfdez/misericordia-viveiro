# Verificación de datos históricos y patrimoniales

Revisión del 6 de diciembre de 2026 (punto 35 de la auditoría). Fuente principal: el blog antiguo de la Cofradía, https://misericordiaviveiro.wordpress.com (páginas publicadas en marzo de 2026), y la solicitud de inscripción en PDF que enlazaba.

Estados: **Respaldado** (fuente de la Cofradía), **Corregido** (se ajustó el texto a lo que dice la fuente), **Pendiente** (sin fuente; se muestra como provisional o se ha retirado).

| Afirmación en la web | Fuente | Estado |
|---|---|---|
| Fundada en 2006 por jóvenes de Viveiro que estudiaban en Santiago de Compostela | Blog, /historia/ | Respaldado |
| Primera Procesión de la Misericordia en 2007 | Blog, /historia/ | Respaldado |
| Santísimo Ecce-Homo: talla anónima del siglo XVII, ya venerada en la Capilla | Blog, /historia/ y /titulares/ | Respaldado |
| Nuestra Señora de la Clemencia se incorpora en 2010 | Blog, /historia/ y /titulares/ | Respaldado |
| Banda Nuestra Señora de la Misericordia fundada en 2008, vinculada a la Cofradía | Blog, /bandas/ | Respaldado |
| Bandas del cortejo (Gaitas de Ortegal, Banda N. S. de la Misericordia, CCTT Naval) | Blog, /bandas/ (2026) | Respaldado para 2026; 2027 pendiente |
| Devoción en toda la comarca, sobre todo el primer viernes de marzo («Tres Gracias») | Blog, /titulares/ | Respaldado |
| Marineros de Viveiro y Celeiro le encomiendan su protección «antes de salir a faenar» | Blog, /titulares/ dice que «han dirigido sus oraciones a esta imagen» | Corregido (se quita «antes de salir a faenar») |
| «Hoy supera los 600 hermanos» | Blog, /historia/: «superando en la actualidad los seiscientos» (página de marzo de 2026) | Corregido: «en marzo de 2026 superaba los 600» |
| Capilla «en pleno centro de Viveiro» | Blog, /sede/: «situada en el corazón de la ciudad» | Corregido a la expresión de la Cofradía |
| La Capilla guarda imágenes y enseres de valor histórico y espiritual | Blog, /sede/ | Respaldado |
| Dirección: Rúa Misericordia, s/n, 27861 Viveiro (Lugo) | Blog, /sede/ | Respaldado |
| Cientos de velas «durante todo el año»; devoción que «se hace multitud» | Solo fotografías | Corregido: se describen las velas de los devotos, sin cifras ni frecuencia |
| Clemencia procesiona con San Juan y Santa María Magdalena | Fotografías del paso (María Simón) | Respaldado por imagen |
| Su paso bajo la Puerta de Carlos V es «uno de los momentos más esperados» | Sin fuente | Retirado |
| La procesión recorre «el casco histórico» | Blog, /itinerario/ cita Puente de la Misericordia, Travesía da Mariña, Avenida Cervantes, Plaza Mayor y calle María Sarmiento «entre otras» | Corregido: se citan calles de la fuente |
| Recorrido completo y en orden: Capilla, Puente de la Misericordia, Travesía da Mariña, Avenida Cervantes, Plaza Mayor y calle María Sarmiento, Puerta de Carlos V, Puente y regreso a la Capilla | Trazado marcado por el responsable de la web el 6-12-2026; coincide con el blog (/itinerario/, 2026) y con el programa de la Xunta de Cofradías de 2023 | Respaldado. Plano en /procesion/ (`datos/recorrido.json`) |
| Hora 23:45 (2026) | Blog, /dia-y-hora/ e /itinerario/ | Respaldado para 2026; 2027 pendiente |
| Tres Gracias 2027 el 5 de marzo | Deducido: primer viernes de marzo (en 2026 fue el 6 de marzo, blog /avisos/) | Pendiente de confirmación (marcado «por confirmar») |
| Cuota anual de 20 € | Ni el blog ni la solicitud indican importe; la solicitud dice que las cuotas las fija la Asamblea Xeral | Pendiente: se muestra «Importe pendiente de confirmación oficial» (`cuota_confirmada` en `datos/sitio.json`) |
| Actividades del grupo joven (preparar la Semana Santa, reuniones…) | El blog solo tiene el apartado, sin texto | Retirado; se mantiene que existe y cómo contactar |
| Nombre de la entidad | Solicitud de inscripción: «Confraría da Misericordia de Viveiro» | Útil para el aviso legal; falta NIF/CIF |
| Escritura «Ecce-Homo» / «Eccehomo» | El blog usa ambas formas | Pendiente de que la Cofradía elija |

## Pendiente de la Cofradía

- Importe actual de la cuota.
- Número de hermanos con fecha de referencia actualizada.
- Confirmar si «Dolorosa» de la galería (`clemencia-rostro.jpg`) es Nuestra Señora de la Clemencia.
- Autor de las cinco fotos sin autor identificado y autorización de uso de todas las fotografías.


## Registro de verificación (`datos/verificacion.json`)

Desde diciembre de 2026 cada dato oficial tiene una entrada con: `estado` (confirmado, previsto, historico, pendiente, sin_respaldo), `fuente`, fecha `verificado`, fecha `revisar`, `caduca` (obligatoria en las previsiones), `responsable` (un **cargo**, nunca un nombre) y `requiere_junta`.

- **Cómo se confirma un dato**: la Junta lo acuerda (acta o mensaje escrito) → en un pull request se cambia la entrada a `confirmado` con su `fuente` y fecha → solo entonces se pone a `true` la bandera correspondiente de `sitio.json` (`procesion.confirmada`, `cuota_confirmada`).
- **VER-01 (bloqueante)**: entradas completas, estados válidos, previsiones con caducidad, campos existentes, nada que parezca un DNI, NIE, correo o cuenta bancaria, y ninguna bandera «confirmada» sin entrada confirmada con fuente.
- **VER-02 (aviso)**: revisiones vencidas, previsiones caducadas y datos publicados sin respaldo. Hoy avisa de la Eucaristía semanal de los sábados, que se publica sin fuente.
- Un dato de un año anterior es `historico`: nunca confirma el año siguiente.
- El archivo no se publica en la web (queda fuera del paquete), pero el repositorio es público: no guardar actas, firmas ni datos personales.
