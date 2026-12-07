# Revisión documental y jurídica (pack 16, 7-12-2026)

Revisión de los cinco documentos internos que entregó la Cofradía y de su uso en la web. **No es asesoramiento
jurídico**: señala riesgos y propone textos para que los valide la Cofradía (y, si lo cree oportuno, un profesional o el
Obispado). No se ha modificado ninguna norma de la Cofradía.

**Estado: B5 y la revisión jurídica siguen abiertos.** Faltan el NIF, la decisión sobre el marco de protección de datos
y el visto bueno a los formularios (ver «Pendiente» al final).

## 1. Documentos recibidos

| Documento | Formato | Qué se ha hecho | ¿Se publica? |
|---|---|---|---|
| Estatutos (`Estatutos_definitivos_boletín.doc`) | Word, 15 págs., castellano | PDF fiel con LibreOffice; metadatos borrados | Sí, vigente |
| Reglamento de Régimen Interno (`regulamento_de_réxime_interno.doc`) | Word, 11 págs., castellano pese al nombre del archivo | PDF fiel; metadatos borrados | Sí, identificado por su fecha (30-12-2007) y con aviso |
| Solicitud de inscripción (`SOLICITUDE_DE_INSCRIPCIÓN_.pdf`) | PDF, 1 pág., gallego | Revisada; propuesta nueva en castellano y gallego | **No** el original (lleva la cuenta bancaria); la propuesta, tras aprobación |
| Autorización de llevadores menores (`AUTORIZACIÓN_LLEVADORES_MENORES.pdf`) | PDF, 2 págs., castellano | Revisada; propuesta nueva en castellano y gallego | **No** el original; la propuesta, tras aprobación |
| Circular y programación 2026 (`asablea_2026.pdf`) | PDF, 2 págs., castellano | Solo la página 2 (programación), sin cambios | Página 2 sí; la carta no |

Los originales **no** se guardan en el repositorio (es público): quedan fuera, sin modificar. Ninguno estaba relleno ni
firmado. Los Word llevaban en sus propiedades el nombre de quien los editó por última vez y el de un centro
(«CEFIR VIVEIRO»); la circular, el título de un documento de la Cofradía de Pescadores de Celeiro. Todo eso se ha borrado
de las copias públicas (`scripts/documentos.py`; lo comprueba DOC-02).

## 2. Protección de datos en los formularios originales

**Solicitud de inscripción (gallego)**

1. **Cuenta bancaria impresa** (IBAN de ABANCA). Decisión del responsable: no se publica; los datos se dan en secretaría.
2. **Sin información de protección de datos** (art. 13 RGPD): no dice quién trata los datos, para qué, con qué base, cuánto
   tiempo ni cómo ejercer los derechos.
3. **Datos religiosos** (art. 9 RGPD): los Estatutos exigen el certificado de Bautismo (art. 4), que revela creencias. La
   base adecuada es el art. 9.2.d (asociación religiosa sin ánimo de lucro, datos de sus miembros, sin comunicarlos fuera
   sin consentimiento). La solicitud no pedía el certificado ni explicaba esto.
4. **Domiciliación bancaria**: el formulario mezcla la solicitud con una autorización de cobro que **no es un mandato SEPA
   válido**: falta el identificador de acreedor SEPA de la Cofradía, la referencia única del mandato, el tipo de pago
   (recurrente) y el texto legal del mandato. Además, quien domicilia puede no ser el solicitante. Propuesta: sacar la
   domiciliación a una **orden SEPA aparte** que se entrega en secretaría cuando exista el identificador de acreedor
   (lo asigna el banco a partir del NIF → depende del NIF pendiente).
5. Habla de «Xunta Directiva» y lo firman «Confreire Maior» y «Secretario»; los Estatutos dicen «Junta de Gobierno»,
   «Cofrade Mayor» y «Canciller» (que es el secretario, art. 12). Errata: «Confradía».
6. No recoge el proceso del art. 4 (aspirante, iniciado, admisión definitiva) y su casilla de «Admisión» da a entender
   que la admisión es inmediata.
7. No prevé solicitantes menores de edad (el art. 4 permite admitirlos a petición de padres o representantes).

**Autorización de llevadores menores (castellano)**

1. **Datos de salud** (art. 9 RGPD): la casilla mezcla la declaración con el consentimiento y no deja claro que es
   **explícito** ni separado. Propuesta: casilla propia de consentimiento expreso y pedir solo lo necesario para la
   seguridad.
2. **Base jurídica**: cita «gestión organizativa interna», que no es una base del art. 6. Propuesta: consentimiento del
   representante (6.1.a), consentimiento explícito para salud (9.2.a) e interés vital en una urgencia (6.1.d y 9.2.c).
3. **Responsable sin datos de contacto** y **sin derecho a reclamar ante la AEPD** (art. 13.2.d).
4. **Conservación indefinida** («el tiempo imprescindible»). Propuesta: hasta el final de la Semana Santa del año; los de
   salud se destruyen entonces.
5. **Destinatarios**: cita «aseguradoras». Si la Cofradía tiene seguro que cubra a los llevadores, hay que nombrarlo; si
   no, quitarlo (la propuesta lo quita). **Pendiente de confirmar.**
6. **Edad**: no indica la mínima. Se añade «16 años cumplidos» (confirmación del responsable).
7. No pide teléfonos de urgencia aunque autoriza a llamarlos; no recoge la conformidad del menor (16-17 años pueden
   consentir por sí mismos el tratamiento de sus datos desde los 14, art. 7 LOPDGDD; aquí se pide la firma del
   representante y la conformidad del menor).
8. Habla de «Estatutos vigentes» antes de que existieran los de 2023 en su forma actual: correcto hoy.

## 3. Propuestas de formularios (castellano y gallego)

En `documentos/`: `solicitud-inscripcion-es.pdf`, `solicitud-inscripcion-gl.pdf`,
`autorizacion-llevadores-menores-es.pdf`, `autorizacion-llevadores-menores-gl.pdf`. Se generan con
`python3 scripts/formularios.py` (texto completo en ese archivo) y llevan la marca «PROPUESTA · NO OFICIAL» en cada página.
**No se enlazan ni se publican** mientras `publicado` sea `false` en `datos/documentos.json` (DOC-02 y `empaquetar.py` lo
impiden).

Cambios principales: información de protección de datos por capas (responsable, finalidad, base, destinatarios,
conservación, derechos y AEPD); requisitos y etapas del art. 4; apartado para menores; formas de pago sin cuenta impresa y
con la orden de domiciliación aparte; comunicaciones por correo o WhatsApp solo con consentimiento; espacio reservado a la
Cofradía con las fechas de aspirante, iniciado y admisión definitiva; en la autorización, edad mínima, vestimenta y
horario del Reglamento, salud con consentimiento expreso separado, teléfonos de urgencia y conservación limitada.

Gallego: traducción propia según la normativa de la RAG (decisión del responsable: la revisa Claude). Se mantiene en
castellano la denominación oficial de la Cofradía, que es la de sus Estatutos.

**Para aprobarlos** (basta el visto bueno del responsable, confirmado el 7-12-2026): `python3 scripts/formularios.py
--oficial AAAA-MM-DD` (quita la marca y pone la fecha de aprobación en el pie), y en `datos/documentos.json`
`"publicado": true`, `"aprobado": "AAAA-MM-DD"` y `"estado": "vigente"` con su `estado_txt`.

## 4. Marco de protección de datos: decisión pendiente

Las entidades de la Iglesia católica en España pueden regirse por el **Decreto General de la Conferencia Episcopal
Española sobre protección de datos** (2018), que la LOPDGDD reconoce. Los formularios propuestos citan el RGPD y la
LOPDGDD, como el original; si la diócesis de Mondoñedo-Ferrol aplica el Decreto General, conviene revisar las referencias
y el órgano de reclamación. **Preguntar en el Obispado.**

También: el correo de contacto es una cuenta de Gmail y la lista de difusión usa WhatsApp; ambos son servicios de
empresas de EE. UU. Conviene mencionarlo en la información de privacidad completa cuando se redacte.

## 5. Estatutos de 2023 frente al Reglamento de 2007

El art. 1 de los Estatutos dice que el Reglamento **completa** los Estatutos y necesita el visto bueno del Obispo. El
Reglamento es de 2007 (el Word se modificó por última vez en 2017) y no se ha adaptado. Diferencias:

| Tema | Estatutos (2023) | Reglamento (2007) |
|---|---|---|
| Composición de la Junta | Cofrade Mayor, Teniente, Canciller, Vice Canciller, Ecónomo, Vice Ecónomo(s) y hasta 4 diputados, uno de ellos prioste (art. 9) | Cofrade Mayor, Vice-Cofrade Mayor, Secretario, Tesorero y vocales (regla 8); «cinco vocalías conforme a los Estatutos» (regla 27) |
| Reuniones de la Junta | Bimensuales (art. 9) | Al menos cuatro al año (regla 8) |
| Consejo de Asuntos Económicos | Ecónomo y dos cofrades elegidos por la Asamblea (art. 14) | Cofrade Mayor, Secretario, Tesorero y dos asistentes (regla 22) |
| Admisión | Bautismo y Confirmación, certificado, aspirante 1 año, iniciado 3, admisión definitiva (art. 4) | Solicitud, pago de la cuota y aceptación de la Junta (regla 5) |
| Bajas | Por decisión con causa justa; expulsión solo tras amonestar y oír, recurrible ante el Obispo (art. 6) | Baja automática por impago de dos cuotas (regla 6) |
| Candidatos a Cofrade Mayor | Más de 8 años de antigüedad desde que fue iniciado (art. 10) | Más de 25 años de edad y 10 de antigüedad, sin bajas (regla 40) |
| Sustitución del Cofrade Mayor | Teniente de Cofrade Mayor (art. 11) | Secretario, Tesorero, vocales, asistentes, Capellán (reglas 14 y 42) |
| Sacerdote | Padre Consiliario, nombrado por el Obispo, con voz y sin voto (art. 15) | Capellán, que puede llegar a dirigir la Cofradía (regla 42) y aprueba las actividades (regla 35) |
| Intervención extraordinaria | Comisario designado por el Obispo (art. 16) | El Capellán dirige la Cofradía (regla 42) |
| Voto en la Asamblea | Solo miembros de pleno derecho; nadie por delegación (arts. 7 y 8) | La Junta se abstiene (regla 12) |
| Modificación del Reglamento | Lo aprueba la Junta (art. 9) / lo aprueba la Asamblea para presentarlo al Obispo (art. 7) | 2/3 en Asamblea Extraordinaria (disposición final) |
| Remisiones | — | Regla 29.b cita «artículos 7 y 17 de los Estatutos», que eran los anteriores |
| Código postal | — | 27850 (regla 1), el general de Viveiro; la sede usa 27861, el del barrio (confirmado por el responsable) |

La web explica las normas siguiendo los Estatutos y cita el Reglamento solo donde no hay contradicción (símbolos,
procesiones). Recomendación: que la Junta adapte el Reglamento a los Estatutos y lo presente al Obispo. Faltan además las
figuras del anexo del Reglamento (escudo, blasón con volutas y medalla).

## 6. Contradicciones dentro de los Estatutos

1. **Voto en la Asamblea.** El art. 8 da voto a «miembros de pleno derecho, iniciados y precofrades»; el art. 5 niega el
   voto a los iniciados y el art. 7 dice que la Asamblea la forman los miembros de pleno derecho. «Precofrade» no se
   define (el art. 4 habla de «aspirante»).
2. **Quién aprueba el Reglamento.** El art. 7 (Asamblea, para presentarlo al Obispo), el art. 9 (Junta de Gobierno) y el
   art. 1 (visto bueno del Obispo).
3. **Nombre de la Cofradía.** Título: «… de su Santa Virginal Madre y Señora Nuestra María Santísima de la Clemencia de la
   Muy Noble y Muy Leal Ciudad de Viveiro»; art. 1: «… de su Santa Virginal Madre María Santísima de la Clemencia». La web
   usa la del art. 1.
4. **Fecha de aprobación.** El texto no lleva fecha ni decreto; consta la erección en otoño de 2023 (18-10-2023 según el
   archivo histórico). Falta el decreto.
5. El art. 8 exige 2/3 de asistencia en primera convocatoria, igual que el Reglamento: correcto, solo se anota.

## 7. Otras observaciones

- La programación de 2026 fecha el «II Domingo de Pascua» el sábado 11 de abril (probablemente la misa vespertina del
  sábado); no se corrige porque es un documento histórico.
- La circular cita una «Misa de las 18:30» el sábado 24 de enero; la web anuncia la Eucaristía de los sábados a las 19:00.
  Confirmar el horario (VER-02).
- La entrada del blog de 2009 habla de donación anónima de la Clemencia; los Estatutos nombran al donante. La web no
  publica su nombre.
- La circular lista cuatro teléfonos particulares: no se publican (CON-02 lo impide).

## Pendiente

- **NIF** de la Cofradía (aviso legal, formularios e identificador de acreedor SEPA).
- Marco de protección de datos: RGPD/LOPDGDD o Decreto General de la CEE.
- Seguro que cubra a los llevadores, si existe.
- Edad mínima: ¿16 años cumplidos el día de la procesión?
- Visto bueno de los cuatro formularios propuestos.
- Decreto de erección y aprobación de los Estatutos; adaptación del Reglamento.
- Composición completa de la Junta de Gobierno.
