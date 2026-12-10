# Archivo de ramas retiradas (09/12/2026)

Respaldo: misericordia-viveiro-ARCHIVO-2026-12-09.bundle (privado; SHA-256 b7bf3f3987d55f3314428a675bf3e9075b8a8532573ba68800fbdb618f697a72).

| Rama | Commit | PR abierta (base) | Último commit |
|---|---|---|---|
| auditoria-integral-pack24 | afc5a1062a91e196b6fe1446ddf2549ea69cdd03 | #17 open → cofradia-manager-v2; | 2026-12-09 Pack 24: documentación de la auditoría (docs/auditoria/pa |
| cofradia-manager-v2 | 1ca6cb2c34ce74ec7429443c4b6177675313f55c | #16 open → cofradia-manager; | 2026-12-08 Jueves Santo: aviso en la decisión de salida cuando ningú |
| cofradia-manager | c019b78dc0b0457fb498a01ca1f24224f40e0b6a | #15 open → juegos-trivial; | 2026-12-07 Cofradía Manager — Misericordia (pack 19): simulador de  |
| cofradia-manager-v1 | c019b78dc0b0457fb498a01ca1f24224f40e0b6a | — | 2026-12-07 Cofradía Manager — Misericordia (pack 19): simulador de  |
| juegos-trivial | 6b9ccf368b2fa451f9d6728dd398d642708dd64e | #14 open → pie-e-historia; | 2026-12-07 Trivial: descarga del banco con credenciales del mismo orig |
| museo-digital | 2ab9eb8dbb56f40e47a734b7d575e87d3db29cea | #18 open → main; | 2026-12-09 Museo: vista previa sin comportamiento propio de JavaScript |
| pie-e-historia | 5c3a0605c1c77b76210bcf86b197a978a35a746e | #12 open → diseno-portada; | 2026-12-07 Portada: Enlaces de interés sin repetir lo que ya está en |
| diseno-portada | 38a9a774216d8c858bfa74ac0807cb9dcdf4d51e | #11 open → documentacion-oficial; | 2026-12-07 Portada y Noticias con el estilo de las webs de hermandades |
| documentacion-oficial | fedb6c2cb18d1e989cabdba5e9134ad9c7bdb408 | #10 open → archivo-historico; | 2026-12-07 Documentación oficial: Estatutos, Reglamento, formularios  |
| accesibilidad-portada | 9d0b7aad09d7e3f83bd5f7b5dd5014722f38011f | #7 open → main; | 2026-12-07 VID-09 solo en Chromium: WebKit de Playwright en Linux no g |
| cmv3-integracion | ad0c658b880120ded9c001e7bb635cb892f82903 | — | 2026-12-09 Migración 2.0 → carrera V3: módulo, interfaz de importa |
| cmv3-aislado | 5886565333fc0db6584bc19be1922161fe2e1d55 | — | 2026-12-09 Docs: matriz actualizada |
| cmv3-publicar | b9958f20440f326bba3b800b77c9e72fe1e7aed7 | #19 closed → main; | 2026-12-09 Pruebas del Evangelio: partir del archivo del 08/12 al simu |

Cadena de PR: #7 accesibilidad-portada→main; #8 datos-verificados→accesibilidad-portada; #9 archivo-historico→datos-verificados; #10 documentacion-oficial→archivo-historico; #11 diseno-portada→documentacion-oficial; #12 pie-e-historia→diseno-portada; #14 juegos-trivial→pie-e-historia; #15 cofradia-manager→juegos-trivial; #16 cofradia-manager-v2→cofradia-manager; #17 auditoria-integral-pack24→cofradia-manager-v2; #18 museo-digital→main. Al retirar una rama, GitHub cierra sus PR (no las borra) y las que la usaban como base.

## Recuperar
```
git clone misericordia-viveiro-ARCHIVO-2026-12-09.bundle recuperado && cd recuperado
git fetch ../misericordia-viveiro-ARCHIVO-2026-12-09.bundle '+refs/remotes/origin/*:refs/remotes/archivo/*' '+refs/prs/*:refs/prs/*'
git push <repositorio-privado> refs/remotes/archivo/<rama>:refs/heads/<rama>   # nunca al repositorio público sin limpiar antes
git bundle verify misericordia-viveiro-ARCHIVO-2026-12-09.bundle
```

Aviso: aunque se retiren las ramas, GitHub mantiene accesibles los commits por SHA y por refs/pull/N/head. Para retirarlos del todo hay que pedir purga a GitHub Support o hacer el repositorio privado.
