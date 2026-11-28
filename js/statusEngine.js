/**
 * js/statusEngine.js — Estado real de cada auditoría y de cada hallazgo
 * ============================================================================
 * Desde la fuente de datos 2026 (hoja AUDITORIAS_2026), el estado de cada
 * auditoría ya NO se infiere de evidencia de archivos: viene directo de la
 * columna "Estatus", mantenida a mano por el equipo QA (fuente de verdad).
 * Este módulo solo normaliza ese valor a una constante interna y calcula
 * agregados derivados (bucket de la dona, rollup de cierre por auditoría a
 * partir de sus hallazgos vinculados).
 *
 * Estados posibles de auditoría (QA.statusEngine.ESTADOS):
 *   POR_EJECUTAR, PROGRAMADA, EN_EJECUCION, EJECUTADA, NO_EJECUTADA, CANCELADA
 *   PROGRAMADA = pendiente con fecha confirmada: es un subestado de "Por
 *   Ejecutar" (cuenta dentro de sus KPIs, brecha y próximos 30 días — ver
 *   esPendiente) pero se distingue en tarjetas, tablas y el gráfico de estado.
 *   EN_EJECUCION = iniciada, esperando la respuesta del auditado dentro del
 *   plazo otorgado (p. ej. remotas a OMAs del exterior): también pendiente.
 *   "Ejecutada fuera de tiempo" en el Excel = EJECUTADA + fueraDeTiempo=true:
 *   cuenta como ejecutada en todo y además se puede contar/filtrar aparte.
 *
 * Estados posibles de cierre (hallazgo individual, o rollup de auditoría):
 *   ABIERTO, CERRADO, CIERRE_PARCIAL
 *
 * Reglas CENTRALIZADAS aquí para poder ajustarlas sin tocar kpiEngine/
 * charts/tables, que solo consumen "estadoCalculado" / "cierreRollup".
 */

window.QA = window.QA || {};

QA.statusEngine = (function () {
  const u = QA.utils;
  const ESTADOS = { POR_EJECUTAR: "POR_EJECUTAR", PROGRAMADA: "PROGRAMADA", EN_EJECUCION: "EN_EJECUCION", EJECUTADA: "EJECUTADA", NO_EJECUTADA: "NO_EJECUTADA", CANCELADA: "CANCELADA" };
  const CIERRE = { ABIERTO: "ABIERTO", CERRADO: "CERRADO", CIERRE_PARCIAL: "CIERRE_PARCIAL" };

  const ESTATUS_TEXT_TO_ESTADO = {
    "POR EJECUTAR": ESTADOS.POR_EJECUTAR,
    "PROGRAMADA": ESTADOS.PROGRAMADA,
    "EN EJECUCION": ESTADOS.EN_EJECUCION,
    "EJECUTADA": ESTADOS.EJECUTADA,
    "EJECUTADA FUERA DE TIEMPO": ESTADOS.EJECUTADA,
    "NO EJECUTADA": ESTADOS.NO_EJECUTADA,
    "CANCELADA": ESTADOS.CANCELADA,
  };

  function computeEstado(audit) {
    return ESTATUS_TEXT_TO_ESTADO[u.normalize(audit.estatus)] || ESTADOS.POR_EJECUTAR;
  }

  /** Estatus "Ejecutada fuera de tiempo": ejecutada en un mes posterior al
   * del cronograma original (criterio del equipo QA, marcado a mano). */
  function computeFueraDeTiempo(audit) { return u.normalize(audit.estatus) === "EJECUTADA FUERA DE TIEMPO"; }

  /** Pendiente de ejecutar: "Por Ejecutar", "Programada" (fecha confirmada)
   * o "En ejecución" (esperando respuesta del auditado). */
  function esPendiente(estado) { return estado === ESTADOS.POR_EJECUTAR || estado === ESTADOS.PROGRAMADA || estado === ESTADOS.EN_EJECUCION; }

  const CIERRE_TEXT_TO_CONST = {
    "ABIERTO": CIERRE.ABIERTO,
    "CERRADO": CIERRE.CERRADO,
    "CIERRE PARCIAL": CIERRE.CIERRE_PARCIAL,
  };

  /** Estado de cierre de UN hallazgo individual (columna "ESTADO" del Excel). */
  function computeCierreHallazgo(finding) {
    return CIERRE_TEXT_TO_CONST[u.normalize(finding.estadoHallazgo)] || null;
  }

  /** Cierre escrito a mano en la columna "Cierre" de AUDITORIAS_2026 (o en
   * el formulario): tolera Abierta/Abierto, Cerrada/Cerrado, Cierre Parcial. */
  function computeCierreManual(texto) {
    const t = u.normalize(texto);
    if (!t) return null;
    if (t.startsWith("ABIERT")) return CIERRE.ABIERTO;
    if (t.startsWith("CERRAD")) return CIERRE.CERRADO;
    if (t.includes("PARCIAL")) return CIERRE.CIERRE_PARCIAL;
    return null;
  }

  /**
   * Cierre a nivel Auditoría. Solo aplica a auditorías EJECUTADAS (las demás
   * no tienen nada que "cerrar" todavía → null, no entran en el gráfico).
   *   1. Si el equipo lo escribió a mano (columna "Cierre"), manda.
   *   2. Si no, se calcula desde sus hallazgos vinculados: Cerrada si todos
   *      cerrados, Abierta si todos abiertos, Cierre Parcial si hay mezcla
   *      (o si alguno ya está en Cierre Parcial).
   *   3. Una auditoría ejecutada SIN hallazgos está Cerrada: no hay nada
   *      pendiente. (Antes quedaba Abierta hasta confirmarlo; ahora esa
   *      excepción se marca a mano con Cierre = Abierta.)
   */
  function computeAuditoriaRollup(estadoCalculado, hallazgosDeLaAuditoria, cierreManualTexto) {
    if (estadoCalculado !== ESTADOS.EJECUTADA) return null;
    const manual = computeCierreManual(cierreManualTexto);
    if (manual) return manual;
    const cierres = (hallazgosDeLaAuditoria || []).map(computeCierreHallazgo).filter(Boolean);
    if (!cierres.length) return CIERRE.CERRADO;
    if (cierres.some(c => c === CIERRE.CIERRE_PARCIAL)) return CIERRE.CIERRE_PARCIAL;
    const todosCerrados = cierres.every(c => c === CIERRE.CERRADO);
    const todosAbiertos = cierres.every(c => c === CIERRE.ABIERTO);
    if (todosCerrados) return CIERRE.CERRADO;
    if (todosAbiertos) return CIERRE.ABIERTO;
    return CIERRE.CIERRE_PARCIAL;
  }

  /**
   * Bucket para el gráfico de dona "Estado del Programa": refleja
   * directamente el vocabulario del Excel (Estatus), separando aparte las
   * extraordinarias/no programadas (que pueden estar en cualquier Estatus).
   */
  function computeDonutBucket(audit) {
    if (audit.esExtraordinaria) return "Extraordinarias";
    if (audit.fueraDeTiempo) return "Ejecutada fuera de tiempo";
    const labels = { POR_EJECUTAR: "Por Ejecutar", PROGRAMADA: "Programada", EN_EJECUCION: "En ejecución", EJECUTADA: "Ejecutada", NO_EJECUTADA: "No Ejecutada", CANCELADA: "Cancelada" };
    return labels[audit.estadoCalculado] || "Por Ejecutar";
  }

  /**
   * Fecha principal de referencia de una auditoría (para filtros de Año/Mes,
   * el gráfico mensual y "Próximos 30 días"): columna J "Ejecucion
   * Reprogramada" (fechaEjecucionReal) si tiene valor — reemplaza a la
   * columna I; si J está en blanco, se mantiene la columna I "Fecha
   * Proyectada" (fechaProgramada). Regla del usuario, aplica a TODAS las
   * auditorías (programadas y extraordinarias por igual).
   */
  function computeFechaReferencia(audit) {
    return audit.fechaEjecucionReal || audit.fechaProgramada || null;
  }

  /**
   * Aplica el motor de estado a todas las auditorías (in-place + devuelve
   * el arreglo). `findingsByAuditId` es un Map<auditoria_id, hallazgo[]>
   * (ver app.js#attachFindingsToAudits) para calcular el rollup de cierre.
   */
  function applyAll(audits, findingsByAuditId) {
    audits.forEach((audit) => {
      audit.estadoCalculado = computeEstado(audit);
      audit.fueraDeTiempo = computeFueraDeTiempo(audit);
      audit.donutBucket = computeDonutBucket(audit);
      audit.cierreRollup = computeAuditoriaRollup(audit.estadoCalculado, findingsByAuditId ? findingsByAuditId.get(audit.id) : null, audit.cierreManual);
      audit.fechaReferencia = computeFechaReferencia(audit);
      audit.diasParaVencer = audit.fechaReferencia ? u.daysBetween(new Date(), new Date(audit.fechaReferencia)) : null;
    });
    return audits;
  }

  return { ESTADOS, CIERRE, esPendiente, computeEstado, computeFueraDeTiempo, computeCierreHallazgo, computeCierreManual, computeAuditoriaRollup, computeDonutBucket, computeFechaReferencia, applyAll };
})();
