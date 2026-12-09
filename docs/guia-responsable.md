# Guía para la persona responsable de la web

Para quien se haga cargo de la web sin ser programador. Todo se puede hacer desde el navegador, en github.com, sin
instalar nada. La parte técnica está en `LEEME.md` y en `docs/`.

## 0. Lo esencial en un minuto

- **La web**: https://edgaarfdez.github.io/misericordia-viveiro/ (o el dominio propio, cuando lo haya).
- **El repositorio** (donde vive todo): https://github.com/edgaarfdez/misericordia-viveiro
- **Cómo se publica**: cualquier cambio que llega a la rama `main` pasa unas 60 comprobaciones automáticas. Si todas
  van bien, se publica solo en unos 15 minutos. Si alguna falla, **no se publica nada** y la web sigue como estaba. No
  hay forma de romper la web pública con un error de escritura.
- **El Evangelio del día** se actualiza solo varias veces al día. No hay que hacer nada.
- **Los avisos** llegan como un *issue* titulado «Avisos de la web» en la pestaña *Issues* del repositorio. Si está
  cerrado, todo va bien.
- **Regla de oro**: los cambios se hacen en una **rama nueva** con un *pull request*, no directamente en `main`.
  Así las comprobaciones revisan el cambio antes de publicarlo.

### Cómo se hace un cambio (vale para todo lo de abajo)

1. En el repositorio, abre el archivo (por ejemplo `datos/noticias.json`) y pulsa el lápiz ✏️ («Edit this file»).
2. Haz el cambio.
3. Pulsa **Commit changes…**, elige **«Create a new branch for this commit and start a pull request»** y confirma.
4. En la página del *pull request*, espera a que las comprobaciones terminen (unos 15 minutos):
   - todas en verde ✅: pulsa **Merge pull request** y se publica;
   - alguna en rojo ❌: pulsa **Details**. El mensaje dice qué falla (por ejemplo «fecha no válida en …»). Corrígelo en
     la misma rama (vuelve a editar el archivo y guarda en esa rama) y espera otra vez.
5. A los 10-15 minutos de fusionar, el cambio está en la web.

## 1. Publicar una noticia

Archivo: `datos/noticias.json`. Las noticias van de la más reciente a la más antigua. Copia este bloque **al principio**
de la lista, justo después del primer `[`, y cambia los textos:

```json
  {
    "id": "cabildo-2027",
    "fecha": "2027-02-20",
    "img": "noticia-cabildo.jpg",
    "es": { "t": "Título en castellano", "r": "Resumen de una o dos frases.", "c": ["Primer párrafo.", "Segundo párrafo."] },
    "gl": { "t": "Título en galego", "r": "Resumo dunha ou dúas frases.", "c": ["Primeiro parágrafo.", "Segundo parágrafo."] }
  },
```

- `id`: minúsculas, números y guiones, sin tildes. Forma la dirección: `/noticias/cabildo-2027/`. **No lo cambies
  una vez publicada**: romperías los enlaces compartidos.
- `fecha`: siempre `AAAA-MM-DD`.
- `img` es opcional. Si se pone, la foto tiene que estar en `img/` (ver el punto 3). Sin foto, se borra esa línea.
- Las comillas `"` y las comas entre bloques son obligatorias. Si falta una, la comprobación lo dirá («noticias.json no es válido»).
- Los dos idiomas son obligatorios. Si aún no hay traducción, se puede repetir el texto en castellano, pero conviene pedírsela a alguien.

## 2. Actualizar horarios y actos

Archivo: `datos/sitio.json`.

| Quiero cambiar… | Dónde |
|---|---|
| La Eucaristía semanal | `semanal`: `"dia"` (0 domingo, 1 lunes … 6 sábado) y `"hora": "19:00"` |
| Un sábado sin Eucaristía | `sin_culto`: `["2027-04-03"]` |
| La procesión del año | `procesion`: `inicio` y `fin` con la hora de Viveiro: `"2027-03-25T23:45:00+01:00"`. En invierno es **+01:00** y en verano (desde el último domingo de marzo) **+02:00**. |
| Confirmar la procesión | `"confirmada": true` **solo cuando la Junta lo haya confirmado**. Con `false`, la web dice «hora prevista» y nunca anuncia que la procesión está en la calle ni que ha terminado. |
| Otro acto (Tres Gracias, novena…) | `agenda`: un bloque con `fecha`, `hora` (opcional), `es`, `gl`, `lugar` y `"pendiente": true` mientras no esté confirmado |
| La cuota | `cuota` y `cuota_confirmada` (con `false` aparece «pendiente de confirmación») |

**Cada año, después de Semana Santa**: pon la fecha de la siguiente procesión con `"confirmada": false` y revisa la
agenda. Si cambia el recorrido, avisa a quien lleve la parte técnica: el plano se dibuja con coordenadas.

## 3. Añadir fotografías

**Antes de nada, los permisos**: solo se publican fotos de las que se conoce al autor y se tiene su autorización.
Nunca se publican fotos de menores reconocibles sin autorización de sus familias. Anota el autor en `autor`.

1. En el repositorio, entra en la carpeta `img/galeria/` → **Add file → Upload files**. Arrastra la foto. Nombre:
   minúsculas y guiones, sin espacios ni tildes, por ejemplo `cruz-de-guia-2027.jpg`. Guarda eligiendo **«Create a
   new branch…»** y anota el nombre de la rama (por ejemplo `fotos-marzo`).
2. En esa **misma rama**, edita `datos/galeria.json` y añade la foto donde quieras que aparezca:
   ```json
   { "archivo": "cruz-de-guia-2027.jpg", "cat": "procesion", "titulo": ["Cruz de Guía, 2027", "Cruz de Guía, 2027"],
     "alt": ["Cruz de Guía avanzando por la Plaza Mayor entre nazarenos con hachones", "Cruz de Guía avanzando pola Praza Maior entre nazarenos con fachóns"],
     "autor": "Nombre Apellido" },
   ```
   `alt` es lo que oye una persona ciega: describe lo que se ve, en una frase (no «foto 1»).
3. Ve a **Actions → Preparar fotos → Run workflow**, elige **tu rama** y pulsa el botón verde. La tarea quita los datos
   ocultos de la foto (lugar GPS, cámara), crea las versiones ligeras y regenera las páginas en tu rama.
4. Abre el *pull request* de tu rama. Cuando todo esté en verde, **Merge**.

## 4. Corregir un error

- **Un dato** (teléfono, horario, noticia, pie de foto): está en `datos/`. Ver los puntos 1 a 3.
- **Un texto fijo** (historia, aviso legal, explicaciones): está en `plantilla.html`. Busca la frase con la lupa de
  GitHub (tecla `t` o la caja de búsqueda del repositorio). Cada texto aparece dos veces, `<span class="es">…</span>` y
  `<span class="gl">…</span>`: corrige los dos. **No toques nada fuera de los textos**; si dudas, pide ayuda.
- **Si después de fusionar algo no se publicó**: el *issue* «Avisos de la web» o la pestaña Actions dirán qué falló.
  La web sigue con la versión anterior; corrige y vuelve a intentarlo.

## 5. Revisar el Evangelio

- Se obtiene de Vatican News, y el texto sale siempre de la Biblia de Torres Amat guardada en la web. Se guardan
  **7 días por adelantado**: aunque falle un día, la web sigue mostrando el correcto.
- **Comprobarlo**: abre la web y mira que la fecha del Evangelio sea la de hoy. Si muestra «Último evangelio
  disponible», lleva varios días sin actualizarse.
- **Si falta**: Actions → **Publicar web → Run workflow** (rama `main`). Si Vatican News no responde, no hay nada que
  hacer: se reintenta solo varias veces al día. Para publicar una noticia urgente sin esperar al Evangelio, marca
  «saltar_evangelio».
- `datos/evangelio.json` **no se edita a mano**.

## 6. Ver el estado de GitHub Actions

Pestaña **Actions** del repositorio.

- ✅ verde: bien. ❌ rojo: falló algo (no se publicó; la web sigue como estaba). 🟡 amarillo: en marcha.
- «Publicar web» tiene varios pasos. Los importantes:
  - «Generar y comprobar» y «Comprobar en chromium/firefox/webkit»: si fallan, **no se publica**;
  - «Verificar la web pública» y «Pruebas sobre la web publicada»: confirman que lo publicado es lo aprobado.
- Las ejecuciones grises («skipped») de madrugada son normales: la tarea mira la web, ve que ya está al día y termina.
- **Una vez por semana** basta con mirar que haya ejecuciones verdes recientes y que el *issue* de avisos esté cerrado.
- Si GitHub desactiva las tareas programadas (lo hace en repositorios sin actividad durante 60 días), aparece un aviso
  amarillo en Actions con el botón **Enable workflow**: púlsalo.

## 7. Volver a una versión anterior

- **Deshacer un cambio concreto**: en **Pull requests → Closed**, abre el que lo introdujo y pulsa **Revert**. GitHub crea
  un *pull request* que lo deshace: fusiónalo cuando esté en verde.
- **Recuperar un archivo antiguo**: abre el archivo → **History** → elige la versión → botón `…` → **View file** → copia el
  contenido y guárdalo como un cambio normal (punto 0).
- **Volver a publicar sin cambios** (por ejemplo, si la web pública se ve mal): Actions → Publicar web → Run workflow.
- Todo queda en el historial: **nunca se pierde nada** que se haya guardado alguna vez en `main`.

## 8. Dominio propio y su renovación

(Todavía no hay dominio. Procedimiento completo en el informe de SEO, apartado 10.)

- **A nombre de la Cofradía**, con el NIF de la Cofradía y un correo institucional, **nunca** a nombre de una persona.
- **Renovación automática activada** y un método de pago de la Cofradía. Anota en el calendario de la Junta la fecha de
  caducidad y revísala un mes antes. Si el dominio caduca, la web deja de verse y otro puede comprarlo.
- Al menos **dos personas de la Junta** con acceso a la cuenta del registrador.
- Conectarlo: en el registrador, los registros DNS de GitHub Pages; en GitHub, Settings → Pages → Custom domain y
  «Enforce HTTPS»; verificar el dominio en la cuenta u organización de GitHub (protege contra que otro lo use). Después,
  cambiar `SITIO` al principio de `scripts/paginas.mjs` (lo hace quien lleve la parte técnica).

## 9. Ante un problema de seguridad

Señales: la web muestra algo que nadie ha escrito, hay commits que nadie reconoce o GitHub avisa de un acceso extraño.

1. **No borres nada todavía.** Haz capturas de pantalla.
2. Cambia la contraseña de GitHub y comprueba que la verificación en dos pasos está activada.
3. Settings → **Collaborators** y Settings → **Deploy keys**: quita lo que no reconozcas. En tu perfil →
   Settings → **Applications** y **Sessions**: revoca lo desconocido.
4. Deshaz los cambios no autorizados (punto 7, **Revert**) y vuelve a publicar.
5. Comprueba en Actions que «Verificar la web pública» sale en verde.
6. Avisa a la Junta de Gobierno. Si hubo datos personales afectados (por ejemplo, de hermanos), la Cofradía puede tener
   que notificarlo a la Agencia Española de Protección de Datos en 72 horas.
7. Detalle técnico en `docs/seguridad.md`.

## 10. Traspasar la responsabilidad de la web

Lista para el traspaso, entre la persona saliente y la entrante, con alguien de la Junta presente:

- [ ] La persona entrante tiene cuenta de GitHub con verificación en dos pasos.
- [ ] Se le da acceso de administración: lo ideal es que el repositorio esté en una **organización de GitHub de la
      Cofradía** con al menos dos propietarios de la Junta. Si aún está en una cuenta personal, se transfiere a la
      organización (Settings → Transfer). **Ojo**: con la dirección `github.io`, la dirección pública cambia al transferir.
      Con dominio propio, no. Hazlo antes de difundir la dirección, o después de tener dominio.
- [ ] Acceso al **registrador del dominio**, a la cuenta de **Google Search Console** (de la Cofradía), al **WhatsApp**
      de contacto y a las **redes sociales**.
- [ ] Se entrega la **copia de seguridad** más reciente (punto 11) y se comprueba que se puede verificar.
- [ ] La persona entrante hace un cambio de prueba (una noticia de prueba en una rama, sin fusionar) y revisa
      Actions con la saliente.
- [ ] Se retiran los accesos de la persona saliente (repositorio, dominio, Search Console) y se anota la fecha.
- [ ] Se actualiza el apartado «Contactos y cuentas» de abajo.

## 11. Copia de seguridad y restauración

**Qué se copia**: todo el repositorio con su historial (textos, datos, fotos originales, programas, tareas automáticas,
documentación). Con eso se puede volver a publicar la web desde cero.
**Qué no se copia** y hay que anotar aparte: la configuración de GitHub (Pages, permisos), los *issues*, el dominio y las
cuentas de redes.

**Crear la copia** (en un ordenador con Git y Python, o pídeselo a quien lleve la parte técnica):

    git clone https://github.com/edgaarfdez/misericordia-viveiro && cd misericordia-viveiro
    python3 scripts/copia_seguridad.py crear
    python3 scripts/copia_seguridad.py verificar copias/misericordia-viveiro-AAAA-MM-DD.bundle

Se generan tres archivos en `copias/`: la copia (`.bundle`), su huella (`.sha256`) y una ficha (`.txt`). Guarda los tres
en **dos sitios distintos de la Cofradía** (por ejemplo, la nube institucional y un disco externo). **Cada trimestre y
antes de cada Semana Santa.** «Verificar» comprueba la huella, que el archivo está completo, y además lo restaura en una
carpeta aparte y regenera y comprueba la web: si dice ✔, la copia sirve.

**Restaurar** (si se perdiera el repositorio o la cuenta):

1. Crea un repositorio nuevo vacío en GitHub (en la organización de la Cofradía), sin README.
2. En un ordenador con Git:
   `git clone copias/misericordia-viveiro-AAAA-MM-DD.bundle web && cd web && git remote set-url origin https://github.com/<cuenta>/<repositorio> && git push origin --all && git push origin --tags`
3. En el repositorio nuevo: Settings → Pages → Source: **GitHub Actions**. Settings → Actions → General: permitir las
   acciones. Settings → Environments: debe existir `github-pages`, que se crea solo la primera vez.
4. Si el nombre del repositorio o de la cuenta cambió, cambia `SITIO` en `scripts/paginas.mjs` y la dirección de
   `scripts/decidir_publicacion.py` en `.github/workflows/publicar.yml`.
5. Actions → Publicar web → Run workflow. Cuando «Verificar la web pública» salga en verde, la web está restaurada.
6. Si había dominio propio, apúntalo al repositorio nuevo (punto 8).

## 12. Calendario

| Cuándo | Qué |
|---|---|
| Cada semana (2 minutos) | Actions en verde y el *issue* «Avisos de la web» cerrado |
| Cada mes | La tarea «Prueba de las pruebas» del día 3 en verde |
| Cada trimestre | Copia de seguridad verificada, guardada en dos sitios |
| Después de Semana Santa | Procesión del año siguiente con `"confirmada": false`, agenda, cuota y noticias |
| Cuando la Junta confirme | `"confirmada": true`, bandas y recorrido del año |
| Un mes antes de que caduque el dominio | Comprobar la renovación automática y el método de pago |
| Una vez al año | Comprobaciones manuales de `docs/pruebas.md` (lectores de pantalla, móviles reales) y revisar quién tiene acceso a cada cuenta |

## Contactos y cuentas (rellenar y mantener al día)

| Qué | Titular / quién tiene acceso | Desde |
|---|---|---|
| Repositorio de GitHub | | |
| Dominio (registrador) | | |
| Google Search Console | | |
| WhatsApp de contacto | | |
| Instagram / Facebook / X | | |
| Ubicación de las copias de seguridad | | |

- **Archivo histórico de noticias**: cómo se importa, qué se publica y cómo se mantiene, en [archivo-historico.md](archivo-historico.md). El inventario completo y las decisiones viven en el archivo privado, fuera de GitHub: inclúyelo en las copias de seguridad.
