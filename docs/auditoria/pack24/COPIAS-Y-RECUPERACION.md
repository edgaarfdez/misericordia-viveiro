# Copias de seguridad y prueba real de recuperación — Pack 24

El procedimiento diario está en `docs/guia-responsable.md` §11. Aquí van la estrategia completa y el simulacro hecho el
8-12-2026.

## 1. Qué hay que poder recuperar y dónde está

| Elemento | Dónde vive | ¿Lo cubre el paquete `.bundle`? |
|---|---|---|
| Código, plantilla, scripts, pruebas, workflows | Repositorio | Sí (todas las ramas e historial) |
| Contenidos JSON (noticias, archivo, Evangelio, juegos, derechos) | `datos/` | Sí |
| Fotografías originales y sus versiones | `img/` | Sí (≈27 MB) |
| Documentos PDF publicados | `documentos/` | Sí |
| Documentación e inventarios | `docs/`, `datos/derechos.json` | Sí |
| Versiones estables | Ramas (`main`, `cofradia-manager-v1`, …) y PR | Sí (todas las ramas que existan en el clon) |
| Vídeo de portada | YouTube (Xunta de Cofradías) | **No**: no es nuestro; solo el identificador |
| Modelos 3D | No hay | — |
| Dependencias de pruebas (`node_modules`, Playwright) | Se reinstalan con versión fijada | No (se reinstalan: `npm ci`, `pip -r requisitos-pruebas.txt`) |
| Configuración de GitHub (Pages, permisos, issues, reglas) | GitHub | **No**: anotada en la guía del responsable |
| Autorizaciones firmadas, contratos, datos personales | **Fuera del repositorio** (almacenamiento que autorice la Junta) | **No y no debe** |

GitHub solo no es una copia: una cuenta perdida, un borrado de rama o un fallo de la plataforma se lo llevarían todo.

## 2. Estrategia (3-2-1)

1. **Paquete completo mensual y antes de cada publicación importante**: `python3 scripts/copia_seguridad.py crear`
   (≈36 MB; huella sha256 y ficha `.txt` al lado). Antes, traer todas las ramas: `git fetch origin '+refs/heads/*:refs/heads/*'`
   (si alguna rama local tiene trabajo sin subir, súbelo antes).
2. **Dos destinos distintos de GitHub**, autorizados por la Junta (p. ej. una unidad de la Cofradía y un disco
   externo guardado en la sede). **Pendiente: no hay destino autorizado** (dependencia D-5). No se ha configurado ningún
   servicio externo ni de pago.
3. **Verificación** de cada copia: `python3 scripts/copia_seguridad.py verificar ARCHIVO`, y cada 6 meses un
   simulacro completo como el de abajo.
4. Las copias con información privada (autorizaciones) van aparte, cifradas, en el almacenamiento institucional.

## 3. Simulacro de recuperación (8-12-2026)

Escenario: se pierde el acceso al repositorio y solo queda el archivo de copia.

| Paso | Resultado | Tiempo |
|---|---|---|
| Copia usada | `misericordia-viveiro-2026-12-08.bundle` (36,3 MB, sha256 `22fef376…`), con las 18 ramas, incluidas `main`, `cofradia-manager-v1`, toda la cadena de PR y esta rama | creación 5 s |
| Verificación integrada (`verificar`) | Huella correcta, Git valida el paquete, se restaura en una carpeta temporal, `main` = `bcd75de`, genera páginas y pasa las comprobaciones sin navegador | 3 s |
| Clon aislado solo desde el archivo (`GIT_ALLOW_PROTOCOL=file`, sin remoto) en `/tmp/recuperacion` | 19 referencias; rama candidata `auditoria-integral-pack24` restaurada | 2 s |
| Fotografías | 304 archivos en `img/`; 7 PDF en `documentos/` | — |
| Regenerar la web | 69 páginas; **byte a byte igual** a la del repositorio (0 diferencias en Git) | 3 s |
| Dependencias de pruebas | `npm ci` de axe-core desde el `package-lock.json` restaurado (necesita conexión) | 1 s |
| Pruebas en la copia | Trivial 23/23, motor del Manager 24/24, Evangelio todas, y en navegador CMG-NAV, JUE-NAV y otras 3: 5/5 | 41 s |

**Tiempo total observado**: menos de 1 minuto desde el archivo hasta una web regenerada y comprobada (sin contar la
reinstalación de Playwright, que ya estaba en la máquina). No se tocó producción.

Quedó fuera: la configuración de GitHub (Pages, permisos, avisos), el vídeo de YouTube y las dependencias
(se reinstalan con versión fijada). Errores: ninguno. Ajuste hecho antes del simulacro: la copia de esta máquina no
tenía 9 ramas remotas; se trajeron todas para que el paquete las incluyera.

## 4. Volver a publicar desde la copia en otra cuenta

1. Crear un repositorio vacío en la cuenta nueva (autorizado por la Junta).
2. `git clone misericordia-viveiro-AAAA-MM-DD.bundle web && cd web && git remote set-url origin <nuevo>` y
   `git push origin --all`.
3. En GitHub → Settings → Pages: «GitHub Actions». La dirección cambiará si cambia la cuenta: hay que avisar en redes y
   actualizar `datos/sitio.json` y los enlaces canónicos (`scripts/paginas.mjs`).
