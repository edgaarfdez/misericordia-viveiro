# Reputación y asamblea V3 (CMV3-11)

Módulo `manager-reputacion.js` (porción `reputaciones`, propietario «evaluacion»). Pruebas: `node scripts/pruebas_reputacion.mjs` → 5/5 (T11-01..03 + REP-A01, A03, A04).

- **Ejes**: confianza, solvencia, reconocimiento cultural, capacidad organizativa, 0–100, independientes, sin medir fe. Desconocido = null (no 0). Se fijan al evaluar, con desglose que suma el valor.
- **Valoración anual** (pesos 30/25/20/15/10; fuente `evaluacion.json`): rúbrica candidata (propuesta técnica, NO el Pack 9 original). Submétricas 0–100 aportadas por el integrador; null = no aplica ⇒ se repondera; nunca 100 por no programar. Nota en centésimas (0–10000), redondeo determinista. Informe inmutable (un ejercicio, una evaluación), reproducible (el invariante recalcula).
- **Suspensión responsable** (`registrar-suspension` con preparación correcta): se excluye la coordinación del acto; sin penalización, crisis, dinero, acciones ni XP.
- **Asamblea**: balance (tesorería/libre), cargos ficticios, objetivos (id, métrica, umbral, plazo, recompensa catalogada opcional), compromisos que NO son pagos; objetivos se resuelven una vez; recompensa no se paga aquí.
- **Recuperación**: advertencia → saneamiento (ventanas de 26 semanas). Tormenta, suspensión, inversión, evento, ejercicio aislado y antigüedad no computan. Destitución: ≥2 ventanas completas, proceso (proponer → confirmar expresamente) y `ctx.config.destitucionHabilitada === true`; por defecto NO habilitada (condiciones originales no disponibles).
- **Final**: carrera terminal (solo lectura); `nuevaCarrera` crea otra carrera sin heredar caja y conserva historial en `carrerasAnteriores`; el perfil se exporta con `ManagerProgresion.exportarPerfil`.
- **Elecciones**: solo dificultad avanzada y fechas de un calendario aprobado aportado por `ctx.elecciones.fechas`.
- **Lectura pura**: `records` (con cómo se obtuvo), `tarjetaInforme` (sin identificadores ni telemetría), `compararInformes` (comparación manual entre amigos).

## Pendiente
Criterios internos originales del Pack 9 y anclas cuantitativas; cálculo de las submétricas desde los módulos (integrador); condiciones exactas de destitución; calendario de elecciones; catálogo de recompensas/reconocimientos; pantallas y tarjetas visuales (13).
