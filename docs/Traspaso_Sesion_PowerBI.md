# Traspaso: montar el tablero QA-OMA en Power BI Desktop

Contexto para continuar en el PC Windows, en una sesión nueva de Claude con
control de la computadora. Adjunta este archivo y la guía
`Guia_Power_BI_Dashboard_QA.md`; esa guía es la fuente principal: trae el
modelo, el Power Query M, el DAX, las páginas y el tema.

## Objetivo

Reconstruir en Power BI Desktop el tablero web «Dashboard QA-OMA», con los
mismos indicadores y reglas, a partir de los Excel de control por año que ya
están en una carpeta del PC.

## Datos

- Carpeta en el PC: la que indique el usuario. Contiene solo los archivos
  `Control_Auditorias_<año>_SATENA_vN.xlsx`, uno por año, la versión vigente
  de cada uno. Para 2026 es la **v12**.
- El año se toma del nombre del archivo: posiciones 20–23, `Text.Middle([Name],19,4)`.
- Cada libro tiene las tablas `tblAuditorias` (hoja `AUDITORIAS_<año>`, A–M)
  y `tblHallazgos` (hoja `HALLAZGOS_<año>`, A–AS), además de la hoja Instrucciones.
- **No modificar los Excel** desde Power BI ni desde la sesión. Son la fuente de verdad.

## Reglas de negocio clave (detalle en la guía, sección 3)

- **Estatus (columna B):**
  - Por Ejecutar, Programada (pendiente con fecha confirmada) y En ejecución
    (iniciada, esperando la respuesta del auditado dentro del plazo) cuentan
    como **pendientes**.
  - Ejecutada y Ejecutada fuera de tiempo cuentan como **ejecutadas**.
    «Fuera de tiempo» además se cuenta aparte.
  - No Ejecutada y Cancelada.
- **Programada / No programada (columna C):** las no programadas son
  extraordinarias y suman solo al avance total.
- **Base del cronograma** = programadas − canceladas. Es el denominador del
  cumplimiento, del avance total, de la meta a hoy y de las barras de
  programadas por mes y por ubicación. Las No Ejecutadas **sí** quedan en la base.
- **Fecha de referencia:** la columna J (Ejecución Reprogramada) si tiene
  valor; si no, la I (Fecha Proyectada).
- **Cierre:** solo aplica a las ejecutadas. Manda la columna L; si está
  vacía, se calcula desde los hallazgos; sin hallazgos = Cerrada.
- **Hallazgos reales:** filas con tipo NC u OB. Las filas `N/A` se excluyen.

## Cifras de control (2026 v12, tipo Auditoría QA, sin filtros, corte 28-nov-2026)

| Indicador | Valor |
|---|---|
| Total registros | 100 (65 programados + 35 extraordinarios) |
| Base del cronograma | 53 (65 − 12 canceladas) |
| Ejecutadas | 61 (27 programadas + 34 extraordinarias) |
| Ejecutadas fuera de tiempo | 17 |
| Pendientes | 18 (3 Programada · 9 En ejecución · 6 Por Ejecutar) |
| No ejecutadas | 9 |
| Canceladas | 12 |
| % Cumplimiento del cronograma | 50,9 % |
| % Avance total | 115,1 % |
| Meta a hoy | 98,1 % |
| Auditorías cerradas / abiertas / cierre parcial | 38 / 17 / 6 |
| Hallazgos (NC + OB) | 57 · abiertos 34 (19 NC, 15 OB) · cierre parcial 8 |

## Orden de trabajo

1. Parámetro `CarpetaControl` con la ruta de la carpeta (guía 5.2).
2. Consultas `Auditorias` y `Hallazgos` en el Editor avanzado (5.3 y 5.4).
3. Tabla `Calendario` y relaciones (5.5 y 5.6).
4. Columna de cierre y medidas DAX (5.7 y 6).
5. Páginas y visuales (7).
6. Tema de colores (8).
7. Comparar con las cifras de control. Si no cuadran, seguir el orden de
   revisión de la sección 10 de la guía.

## Preferencias del usuario

- Comunicación en español.
- Como en el tablero web, no poner el nombre de la aerolínea en títulos ni
  textos visibles, salvo que el usuario lo pida.
- Confirmar antes de borrar o sobrescribir archivos. Guardar el proyecto
  como `.pbix` (o `.pbip`) en una carpeta aparte de la de los Excel.
