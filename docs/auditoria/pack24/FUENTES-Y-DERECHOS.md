# Registro de fuentes y derechos — Pack 24

## Qué se ha hecho

- **`datos/derechos.json`**: inventario público con 77 fichas (fotos de la galería y de la web, documentos PDF,
  vídeo, texto bíblico, datos litúrgicos, tipografías, cartografía, noticias del blog, escudo, contenido de los juegos,
  música y modelos 3D). Campos: identificador, título, tipo, autor, procedencia, fuente, fecha, titular, estado, alcance,
  crédito, fecha de revisión, observaciones y referencia privada.
- **`scripts/inventario_derechos.py`**: lo genera a partir de los datos de la web (conserva lo editado a mano) y con
  `--comprobar` falla si una foto o un documento nuevo no tiene ficha, si un estado no es válido o si un archivo no
  existe.

## Estados

| Estado | Significado | Fichas |
|---|---|---|
| `documentada` | Autorización por escrito, guardada fuera del repositorio | 0 |
| `comunicada` | Autorización comunicada (por Edgar o la Cofradía) pero sin constancia escrita | 60 |
| `dominio-publico` | Dominio público | 1 (Biblia de Torres Amat) |
| `licencia` | Licencia reutilizable | 1 (tipografías, OFL 1.1) |
| `propia` | Obra propia de la web | 2 (plano, juegos) |
| `desconocidos` | Derechos desconocidos | 7 (5 fotos sin autor, vídeo, datos de Vatican News) |
| `pendiente-aprobacion` | Publicación pendiente de aprobación | 6 (formularios, música, 3D) |

## Reglas

1. Comprar una foto o encargar un reportaje no concede por sí solo todos los derechos (web, redes, impresos, juegos,
   museo virtual). El alcance debe constar por escrito.
2. Los documentos de autorización, firmas, contratos y datos personales **no** van al repositorio público ni a
   servicios externos sin autorización. En la ficha solo va una referencia opaca (`ref_privada`, p. ej. `AUT-2027-003`)
   que permite encontrarlos en el archivo de la Cofradía.
3. Al pasar una ficha a `documentada`, apuntar la fecha de revisión y el alcance real.

## Pendiente (Edgar / Junta)

- Documentar por escrito la cesión de María Simón (60 fichas en `comunicada`) y su alcance: web, redes, juegos y el
  futuro museo virtual.
- Identificar a los autores de las 5 fotos sin autor y de las fotos del archivo de 2007 y 2008.
- Confirmar el permiso de la Xunta de Cofradías para insertar su vídeo.
- Revisión jurídica de las condiciones de uso de Vatican News para el nombre litúrgico y la cita.
- Elegir el almacenamiento privado autorizado para las autorizaciones.
