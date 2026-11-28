# Dashboard QA-OMA → Power BI Desktop

Guía para reconstruir en Power BI Desktop el tablero web «Dashboard QA-OMA»
(este repositorio) con las mismas fuentes, reglas e indicadores. Está escrita
para usarse paso a paso: primero entender cómo está montado el tablero web
(secciones 1 a 4) y luego replicarlo en Power BI (secciones 5 a 10).

> Versión de referencia: tablero web a 28-nov-2026 y archivo
> `Control_Auditorias_2026_SATENA_v11.xlsx`. Las cifras de la sección 10 son
> las que debe dar Power BI con ese archivo para saber que el modelo quedó bien.

---

## 1. Cómo está montado el tablero web

| Capa | Archivo | Qué hace |
|---|---|---|
| Lectura del Excel | `js/excelParser.js` | Lee las hojas `AUDITORIAS_<año>` y `HALLAZGOS_<año>` **por posición de columna** (no por nombre). |
| Importación | `js/excelImport.js` | Une auditorías y hallazgos de cada vigencia (año), traduce la clasificación a una categoría canónica y marca programada / no programada. |
| Vínculo hallazgo → auditoría | `js/matching.js` | Primero por **ID** (`ID AUDITORIA` = `ID` de la auditoría); si no hay ID único, por nombre del auditado. |
| Estado | `js/statusEngine.js` | Traduce la columna **Estatus** a un estado interno y calcula el **cierre** de cada auditoría a partir de sus hallazgos. |
| Indicadores | `js/kpiEngine.js` | Calcula todos los KPI y agregaciones de los gráficos. |
| Gráficos y tablas | `js/charts.js`, `js/tables.js` | Chart.js y DataTables. |
| Comparativo de vigencias | `js/comparativo.js` | Pone lado a lado los años cargados. |
| Almacenamiento | `js/dataService.js` | Guarda lo importado en el navegador (IndexedDB), por vigencia. |
| Configuración | `data.js` | Categorías canónicas, paleta de colores, nombres cortos. |

Flujo: **Excel → parser → importación (por año) → vínculo de hallazgos →
motor de estado → KPI → gráficos**. En Power BI el equivalente es:
**Power Query (carga y limpieza) → modelo (relaciones) → columnas
calculadas (estado) → medidas DAX (KPI) → visuales**.

---

## 2. Fuente de datos

Un libro por año: `Control_Auditorias_<año>_SATENA_vN.xlsx` (hoy 2024 v5,
2025 v5 y 2026 v11). Todos tienen la misma estructura:

| Hoja | Tabla de Excel | Contenido |
|---|---|---|
| `Instrucciones` | — | Reglas de diligenciamiento (no se carga). |
| `AUDITORIAS_<año>` | `tblAuditorias` | Un registro por auditoría o inspección. |
| `HALLAZGOS_<año>` | `tblHallazgos` | Un registro por hallazgo (NC u OB). |

### 2.1 `tblAuditorias` (columnas A–M)

| Col | Encabezado | Uso en el tablero |
|---|---|---|
| A | ID | Llave única: `AUD-<año>-NNN` (auditoría) o `INS-<año>-NNN` (inspección). |
| B | Estatus | Por Ejecutar · Programada · En ejecución · Ejecutada · Ejecutada fuera de tiempo · No Ejecutada · Cancelada. |
| C | Programada | `Programada` (estaba en el cronograma original) o `No programada` (extraordinaria). |
| D | Tipo | `Auditoria QA` o `Inspección`. El tablero separa siempre los dos tipos. |
| E | Clasificacion | Categoría del auditado (ver 2.3). |
| F | Area o Proveedor | Nombre del auditado. |
| G | Lugar | Ciudad (gráficos «por ubicación»). |
| H | Modalidad | Presencial / Remota. |
| I | Fecha Proyectada | Fecha del plan. Ubica la barra «Programadas» del gráfico mensual y la «meta a hoy». |
| J | Ejecucion Reprogramada | Fecha real de ejecución o la nueva fecha acordada. |
| K | Servicios | Texto libre. |
| L | Cierre | Opcional: Abierta / Cerrada / Cierre Parcial. Si se llena, manda sobre el cálculo. |
| M | ID Anterior | Trazabilidad del identificador previo (no se usa en cálculos). |

### 2.2 `tblHallazgos` (columnas A–AS)

Columnas que usa el tablero (las demás se conservan para consulta):

| Col | Encabezado | Uso |
|---|---|---|
| A | ID AUDITORIA | Llave hacia `tblAuditorias[ID]`. |
| B | N° REPORTE | Consecutivo del hallazgo dentro de la auditoría. |
| C | TIPO AUDITORIA | Externa / Interna. |
| G | NOMBRE AUDITADO | Debe coincidir con «Area o Proveedor». |
| K, L, M | AUDITOR LIDER / OBSERVADOR / APOYO | Equipo auditor. |
| N, O | FECHA INICIO / TERMINACION | Fecha de la auditoría. |
| U | FECHA NOTIFICACION | Fecha de emisión del hallazgo (tendencia mensual «Emitidos»). |
| V | CONSECUTIVO NOTIFICACION | Radicado del informe. |
| W | FECHA LIMITE RESP. INFORME | Plazo del plan de acción. |
| AH | CONDICION | `NC` u `OB`. Las filas `N/A` **no son hallazgos** y se excluyen. |
| AI | REQUISITO | Fundamento normativo. |
| AJ | DESCRIPCION | Tema, descripción y evidencia objetiva. |
| AK | CLASIFICACION REPORTE (causa raíz) | `INT-NN Categoría` o `EXT-NN Categoría` (ver 2.4). |
| AM, AN, AO | PROBABILIDAD / SEVERIDAD / COMBINACION | Valoración del riesgo. |
| AP | FECHA LIMITE CUMPLIMIENTO | |
| AQ | FECHA CIERRE REPORTE | Fecha de cierre (tendencia mensual «Cerrados»). |
| AR | ESTADO | Abierto / Cerrado / Cierre Parcial (estado de cada hallazgo). |
| AS | ID AUDITORIA ANTERIOR | Trazabilidad. |

### 2.3 Categorías de auditado (columna E)

| Categoría | Interno / Externo | Tipo amplio |
|---|---|---|
| Organización de Mantenimiento Aprobada (OMA) | Externo | Proveedor |
| OMA - Exterior (T.A.R.E) | Externo | Proveedor |
| Otros Proveedores | Externo | Proveedor |
| Laboratorio de Calibración | Externo | Proveedor |
| Mantenimiento Equipo ETAA | Externo | Proveedor |
| Centro de Instrucción de Aeronáutica Civil (CIAC) | Externo | Proveedor |
| Áreas y Talleres Internos | Interno | Área Interna |
| Aumento de Capacidades | Interno | Área Interna |
| Inspección de Actividades de Mantenimiento | Interno | Inspección |

### 2.4 Clasificación del hallazgo (columna AK)

Formato `<INT|EXT>-<NN> <Categoría>`; el prefijo dice si el hallazgo es de un
proceso interno o de un proveedor externo:

01 Documentación y registros · 02 Competencia, entrenamiento y autorizaciones ·
03 Dotación de personal · 04 Cumplimiento de procedimientos y programas ·
05 Infraestructura, herramientas y equipos · 06 Almacenamiento, inventarios y
cajas de herramientas · 07 Trazabilidad, identificación, vida límite y
calibración · 08 Seguridad y salud en el trabajo, orden y aseo · 09 Control y
evaluación de proveedores · 10 SMS · 11 Alcance y lista de capacidades ·
12 Seguimiento y eficacia de acciones correctivas.

---

## 3. Reglas de negocio (lo que hay que replicar exactamente)

### 3.1 Estado de la auditoría (columna B)

| Estatus en Excel | Estado interno | ¿Ejecutada? | ¿Pendiente? |
|---|---|---|---|
| Por Ejecutar | POR_EJECUTAR | No | Sí |
| Programada | PROGRAMADA (fecha confirmada) | No | Sí |
| En ejecución | EN_EJECUCION (esperando respuesta del auditado dentro del plazo) | No | Sí |
| Ejecutada | EJECUTADA | Sí | No |
| Ejecutada fuera de tiempo | EJECUTADA + marca *fuera de tiempo* | Sí | No |
| No Ejecutada | NO_EJECUTADA | No | No (penaliza) |
| Cancelada | CANCELADA | No | No (sale de la base) |

- **Pendientes** = Por Ejecutar + Programada + En ejecución.
- **Ejecutada fuera de tiempo** cuenta como ejecutada en todos los indicadores
  y además se cuenta aparte. Criterio: se ejecutó en un **mes posterior** al
  mes del cronograma original (SAT-F611 CRONOGRAMA_QA_2026). Lo marca a mano
  el equipo QA en el Excel.
- Comparar el texto sin tildes ni mayúsculas (`En ejecución` = `EN EJECUCION`).
  Un texto no reconocido se trata como Por Ejecutar.

### 3.2 Programada vs. extraordinaria (columna C)

- `No programada` ⇒ **extraordinaria**: suma al «Avance total», nunca al
  «Cumplimiento del cronograma».

### 3.3 Base del cronograma

**Base = Programadas − Canceladas.** Una cancelada es una modificación del
programa: sale del denominador del cumplimiento, del avance, de la meta a hoy
y de la barra «Programadas». Las **No Ejecutadas sí quedan en la base**
(penalizan).

### 3.4 Fecha de referencia

`Fecha de referencia = J (Ejecucion Reprogramada) si tiene valor; si no, I
(Fecha Proyectada)`. Se usa para filtros de mes, la barra «Ejecutadas» del
gráfico mensual y «Próximos 30 días».

### 3.5 Cierre de la auditoría (solo ejecutadas)

1. Si la columna L (Cierre) tiene valor, manda.
2. Si no, según sus hallazgos reales (AR ESTADO): sin hallazgos ⇒ **Cerrada**;
   alguno en Cierre Parcial ⇒ **Cierre Parcial**; todos Cerrado ⇒ **Cerrada**;
   todos Abierto ⇒ **Abierta**; mezcla ⇒ **Cierre Parcial**.

### 3.6 Hallazgos reales

Solo `CONDICION` = NC u OB. Las filas `N/A` se excluyen de todo conteo.

---

## 4. Indicadores y gráficos del tablero web

Todos se calculan **por separado para Auditorías QA y para Inspecciones**
(columna D), por vigencia, y respetan los filtros globales (Clasificación,
Modalidad, Ubicación, Estatus, Programación, mes).

| Indicador | Fórmula |
|---|---|
| Total de registros | Filas de `tblAuditorias` |
| Programados / Extraordinarios | Por columna C |
| Base del cronograma | Programados − Cancelados programados |
| Ejecutados | Estado EJECUTADA (incluye fuera de tiempo y extraordinarios) |
| Ejecutados programados | Ejecutados con C = Programada |
| Ejecutadas fuera de tiempo | Estatus = Ejecutada fuera de tiempo |
| Por ejecutar (pendientes) | Por Ejecutar + Programada + En ejecución |
| No ejecutadas / Canceladas | Por estado |
| **% Cumplimiento del cronograma** | Ejecutados programados ÷ Base (≤ 100 %) |
| **% Avance total** | (Ejecutados programados + Extraordinarios ejecutados) ÷ Base (puede superar 100 %) |
| Meta a hoy | Base con Fecha Proyectada (I) ≤ hoy ÷ Base |
| Brecha | % Cumplimiento − Meta a hoy (negativo = atrasado) |
| Próximos 30 días | No ejecutadas con fecha de referencia entre hoy y hoy + 30 |
| Auditorías cerradas / abiertas / cierre parcial | Regla 3.5 |
| Hallazgos totales, NC, OB, abiertos, cerrados, cierre parcial | Hallazgos reales por AH y AR |
| % hallazgos cerrados | Cerrados ÷ Total |
| Hallazgos por auditoría ejecutada | Total hallazgos ÷ Ejecutados |
| Hallazgos internos / externos | Prefijo INT / EXT de la columna AK |

| Pestaña | Visuales |
|---|---|
| Resumen ejecutivo | Franja de 6 tarjetas clave (cumplimiento, avance, ejecutadas, pendientes, auditorías sin cerrar, hallazgos abiertos); 2 medidores «real vs. meta a hoy» (con y sin no programadas); dona «Estado del programa»; dona «Auditorías por cierre»; columnas «Programadas vs. ejecutadas por mes»; bloque equivalente para inspecciones. |
| Auditorías | Tarjetas; barras por clasificación, modalidad y ubicación; tabla detallada. |
| Inspecciones | Medidores, gráfico mensual, barras por clasificación y ubicación, tabla. |
| Hallazgos | Dona por estado; dona Interno / Externo; barras apiladas por categoría (01–12) × proceso; línea mensual emitidos vs. cerrados; tabla. |
| FAA – Self Evaluation | Avance de las categorías de auto-evaluación FAA. |
| Comparativo de vigencias | Tabla con todos los indicadores por año y Δ último vs. anterior; gráficos por año. |

Cada barra o porción abre el detalle de los registros que la componen
(en Power BI: *drill-through* o *tooltip page*).

---

## 5. Paso a paso en Power BI Desktop

### 5.1 Preparar la carpeta

Crea en tu PC una carpeta, por ejemplo `C:\QA\Control_Auditorias\`, y copia ahí
los libros vigentes (uno por año). Deja **solo la última versión de cada año**;
si guardas versiones anteriores, muévelas a una subcarpeta `Historico`.

### 5.2 Parámetro de la carpeta

*Inicio → Transformar datos → Administrar parámetros → Nuevo*:
`CarpetaControl` (Texto) = `C:\QA\Control_Auditorias\`.

### 5.3 Consulta `Auditorias` (Power Query, Editor avanzado)

```m
let
    Origen = Folder.Files(CarpetaControl),
    SoloExcel = Table.SelectRows(Origen, each Text.StartsWith([Name], "Control_Auditorias_")
        and [Extension] = ".xlsx" and not Text.Contains([Folder Path], "Historico")),
    ConAnio = Table.AddColumn(SoloExcel, "Año", each Number.From(Text.Middle([Name], 19, 4)), Int64.Type),
    ConTabla = Table.AddColumn(ConAnio, "Datos", each
        Excel.Workbook([Content], true){[Item = "tblAuditorias", Kind = "Table"]}[Data]),
    Expandida = Table.ExpandTableColumn(Table.SelectColumns(ConTabla, {"Año", "Datos"}), "Datos",
        {"ID","Estatus","Programada","Tipo","Clasificacion","Area o Proveedor","Lugar","Modalidad",
         "Fecha Proyectada","Ejecucion Reprogramada","Servicios","Cierre","ID Anterior"}),
    SinVacias = Table.SelectRows(Expandida, each [ID] <> null and Text.Trim(Text.From([ID])) <> ""),
    Tipos = Table.TransformColumnTypes(SinVacias, {
        {"ID", type text}, {"Estatus", type text}, {"Programada", type text}, {"Tipo", type text},
        {"Clasificacion", type text}, {"Area o Proveedor", type text}, {"Lugar", type text},
        {"Modalidad", type text}, {"Fecha Proyectada", type date}, {"Ejecucion Reprogramada", type date},
        {"Servicios", type text}, {"Cierre", type text}, {"ID Anterior", type text}}),
    // Normaliza el estatus (sin tildes, mayúsculas) para que «En ejecución» = «EN EJECUCION»
    Norm = (t as nullable text) as text =>
        Text.Upper(Text.Trim(Text.Combine(List.Transform(Text.ToList(if t = null then "" else t), each
            if List.Contains({"á","Á"}, _) then "A" else if List.Contains({"é","É"}, _) then "E"
            else if List.Contains({"í","Í"}, _) then "I" else if List.Contains({"ó","Ó"}, _) then "O"
            else if List.Contains({"ú","Ú"}, _) then "U" else _)))),
    Estado = Table.AddColumn(Tipos, "Estado", each
        let e = Norm([Estatus]) in
        if e = "PROGRAMADA" then "Programada"
        else if e = "EN EJECUCION" then "En ejecución"
        else if e = "EJECUTADA" or e = "EJECUTADA FUERA DE TIEMPO" then "Ejecutada"
        else if e = "NO EJECUTADA" then "No Ejecutada"
        else if e = "CANCELADA" then "Cancelada"
        else "Por Ejecutar", type text),
    FueraTiempo = Table.AddColumn(Estado, "Fuera de tiempo", each Norm([Estatus]) = "EJECUTADA FUERA DE TIEMPO", type logical),
    EsProg = Table.AddColumn(FueraTiempo, "Es programada", each Norm([Programada]) <> "NO PROGRAMADA", type logical),
    EsPend = Table.AddColumn(EsProg, "Es pendiente", each List.Contains({"Por Ejecutar","Programada","En ejecución"}, [Estado]), type logical),
    EnBase = Table.AddColumn(EsPend, "En base cronograma", each [Es programada] and [Estado] <> "Cancelada", type logical),
    FechaRef = Table.AddColumn(EnBase, "Fecha referencia", each
        if [Ejecucion Reprogramada] <> null then [Ejecucion Reprogramada] else [Fecha Proyectada], type date),
    TipoReg = Table.AddColumn(FechaRef, "Tipo registro", each if Norm([Tipo]) = "INSPECCION" then "Inspección" else "Auditoría", type text),
    Proceso = Table.AddColumn(TipoReg, "Proceso", each
        if List.Contains({"Áreas y Talleres Internos","Aumento de Capacidades","Inspección de Actividades de Mantenimiento"}, [Clasificacion])
        then "Interno" else "Externo", type text),
    Dona = Table.AddColumn(Proceso, "Estado programa (dona)", each
        if not [Es programada] then "Extraordinarias"
        else if [Fuera de tiempo] then "Ejecutada fuera de tiempo" else [Estado], type text)
in
    Dona
```

> Si un libro antiguo no trae la columna «ID Anterior», quítala de la lista de
> `Table.ExpandTableColumn` (Power Query la llenará con `null`).

### 5.4 Consulta `Hallazgos`

```m
let
    Origen = Folder.Files(CarpetaControl),
    SoloExcel = Table.SelectRows(Origen, each Text.StartsWith([Name], "Control_Auditorias_")
        and [Extension] = ".xlsx" and not Text.Contains([Folder Path], "Historico")),
    ConAnio = Table.AddColumn(SoloExcel, "Año", each Number.From(Text.Middle([Name], 19, 4)), Int64.Type),
    ConTabla = Table.AddColumn(ConAnio, "Datos", each
        Excel.Workbook([Content], true){[Item = "tblHallazgos", Kind = "Table"]}[Data]),
    Columnas = {"ID AUDITORIA","N° REPORTE","TIPO AUDITORIA","MODALIDAD","CLASIFICACION","NOMBRE AUDITADO",
        "AUDITOR LIDER","AUDITOR OBSERVADOR","AUDITOR APOYO","FECHA INICIO","FECHA TERMINACION",
        "FECHA NOTIFICACION","CONSECUTIVO NOTIFICACION","FECHA LIMITE RESP. INFORME","CONDICION","REQUISITO",
        "DESCRIPCION","CLASIFICACION REPORTE (causa raíz)","PROBABILIDAD","SEVERIDAD","COMBINACION PROB-SEVERIDAD",
        "FECHA LIMITE CUMPLIMIENTO","FECHA CIERRE REPORTE","ESTADO"},
    Expandida = Table.ExpandTableColumn(Table.SelectColumns(ConTabla, {"Año", "Datos"}), "Datos", Columnas),
    SoloReales = Table.SelectRows(Expandida, each List.Contains({"NC","OB"}, Text.Upper(Text.Trim(Text.From([CONDICION] ?? ""))))),
    Tipos = Table.TransformColumnTypes(SoloReales, {
        {"ID AUDITORIA", type text}, {"FECHA INICIO", type date}, {"FECHA TERMINACION", type date},
        {"FECHA NOTIFICACION", type date}, {"FECHA LIMITE RESP. INFORME", type date},
        {"FECHA LIMITE CUMPLIMIENTO", type date}, {"FECHA CIERRE REPORTE", type date},
        {"COMBINACION PROB-SEVERIDAD", Int64.Type}}),
    Renombrada = Table.RenameColumns(Tipos, {{"CLASIFICACION REPORTE (causa raíz)", "Clasificación reporte"}}),
    Proc = Table.AddColumn(Renombrada, "Proceso", each
        let p = Text.Start(Text.From([Clasificación reporte] ?? ""), 3) in
        if p = "INT" then "Interno" else if p = "EXT" then "Externo" else "Sin proceso", type text),
    Cat = Table.AddColumn(Proc, "Categoría", each
        let t = Text.From([Clasificación reporte] ?? "") in
        if Text.Length(t) > 7 and Text.At(t, 3) = "-" then Text.Trim(Text.Middle(t, 7)) else t, type text),
    CodCat = Table.AddColumn(Cat, "Código categoría", each Text.Middle(Text.From([Clasificación reporte] ?? ""), 4, 2), type text),
    FechaEmision = Table.AddColumn(CodCat, "Fecha emisión", each [FECHA NOTIFICACION] ?? [FECHA INICIO], type date)
in
    FechaEmision
```

### 5.5 Tabla `Calendario` (DAX: *Modelado → Nueva tabla*)

```dax
Calendario =
ADDCOLUMNS (
    CALENDAR ( DATE ( 2024, 1, 1 ), DATE ( 2027, 12, 31 ) ),
    "Año", YEAR ( [Date] ),
    "Mes", FORMAT ( [Date], "mmm", "es-CO" ),
    "Mes Nº", MONTH ( [Date] ),
    "Año-Mes", FORMAT ( [Date], "yyyy-mm" )
)
```

Marca la tabla como tabla de fechas (*Herramientas de tabla → Marcar como
tabla de fechas*) y ordena `Mes` por `Mes Nº`.

### 5.6 Relaciones (vista Modelo)

| Desde | Hacia | Cardinalidad | Activa |
|---|---|---|---|
| `Hallazgos[ID AUDITORIA]` | `Auditorias[ID]` | Muchos a uno | Sí |
| `Auditorias[Fecha referencia]` | `Calendario[Date]` | Muchos a uno | Sí |
| `Auditorias[Fecha Proyectada]` | `Calendario[Date]` | Muchos a uno | **No** (se activa con `USERELATIONSHIP`) |
| `Hallazgos[Fecha emisión]` | `Calendario[Date]` | Muchos a uno | Sí |
| `Hallazgos[FECHA CIERRE REPORTE]` | `Calendario[Date]` | Muchos a uno | **No** |

Dirección de filtro: única (de la dimensión hacia los hechos). Los ID ya son
únicos entre años (`AUD-2026-029` ≠ `AUD-2025-029`), así que no hace falta una
llave compuesta con el año.

> Para filtrar los hallazgos por vigencia, usa `Auditorias[Año]` (o
> `Hallazgos[Año]`) como segmentador, **no** `Calendario[Año]`: un hallazgo
> emitido en enero puede pertenecer a una auditoría del año anterior.

### 5.7 Columna calculada de cierre (tabla `Auditorias`)

```dax
Cierre auditoría =
VAR Manual = UPPER ( TRIM ( Auditorias[Cierre] ) )
VAR NHall = COUNTROWS ( RELATEDTABLE ( Hallazgos ) )
VAR NCerr = COUNTROWS ( FILTER ( RELATEDTABLE ( Hallazgos ), Hallazgos[ESTADO] = "Cerrado" ) )
VAR NAbie = COUNTROWS ( FILTER ( RELATEDTABLE ( Hallazgos ), Hallazgos[ESTADO] = "Abierto" ) )
VAR NParc = COUNTROWS ( FILTER ( RELATEDTABLE ( Hallazgos ), Hallazgos[ESTADO] = "Cierre Parcial" ) )
RETURN
    IF ( Auditorias[Estado] <> "Ejecutada", BLANK (),
        SWITCH ( TRUE (),
            LEFT ( Manual, 6 ) = "ABIERT", "Abierta",
            LEFT ( Manual, 6 ) = "CERRAD", "Cerrada",
            CONTAINSSTRING ( Manual, "PARCIAL" ), "Cierre Parcial",
            COALESCE ( NHall, 0 ) = 0, "Cerrada",
            COALESCE ( NParc, 0 ) > 0, "Cierre Parcial",
            NCerr = NHall, "Cerrada",
            NAbie = NHall, "Abierta",
            "Cierre Parcial"
        )
    )
```

---

## 6. Medidas DAX

Crea una tabla vacía `_Medidas` (*Inicio → Especificar datos → Cargar*) y
guarda ahí las medidas. Formato: enteros sin decimales, porcentajes con 1
decimal.

```dax
-- Programa
Total registros = COUNTROWS ( Auditorias )
Programadas = CALCULATE ( [Total registros], Auditorias[Es programada] = TRUE () )
Extraordinarias = CALCULATE ( [Total registros], Auditorias[Es programada] = FALSE () )
Base cronograma = CALCULATE ( [Total registros], Auditorias[En base cronograma] = TRUE () )
Canceladas = CALCULATE ( [Total registros], Auditorias[Estado] = "Cancelada" )
Canceladas programadas = CALCULATE ( [Canceladas], Auditorias[Es programada] = TRUE () )

-- Ejecución
Ejecutadas = CALCULATE ( [Total registros], Auditorias[Estado] = "Ejecutada" )
Ejecutadas programadas = CALCULATE ( [Ejecutadas], Auditorias[Es programada] = TRUE () )
Extraordinarias ejecutadas = CALCULATE ( [Ejecutadas], Auditorias[Es programada] = FALSE () )
Ejecutadas fuera de tiempo = CALCULATE ( [Ejecutadas], Auditorias[Fuera de tiempo] = TRUE () )
Pendientes = CALCULATE ( [Total registros], Auditorias[Es pendiente] = TRUE () )
Programada fecha confirmada = CALCULATE ( [Total registros], Auditorias[Estado] = "Programada" )
En ejecución = CALCULATE ( [Total registros], Auditorias[Estado] = "En ejecución" )
No ejecutadas = CALCULATE ( [Total registros], Auditorias[Estado] = "No Ejecutada" )

-- Cumplimiento (sobre la base del cronograma)
% Cumplimiento cronograma = DIVIDE ( [Ejecutadas programadas], [Base cronograma] )
% Avance total = DIVIDE ( [Ejecutadas programadas] + [Extraordinarias ejecutadas], [Base cronograma] )
Meta a hoy =
DIVIDE (
    CALCULATE ( [Base cronograma], Auditorias[Fecha Proyectada] <= TODAY () ),
    [Base cronograma]
)
Brecha cronograma = [% Cumplimiento cronograma] - [Meta a hoy]
Brecha avance total = [% Avance total] - [Meta a hoy]
% Ejecutadas a tiempo = 1 - DIVIDE ( CALCULATE ( [Ejecutadas fuera de tiempo], Auditorias[Es programada] = TRUE () ), [Ejecutadas programadas] )
Próximos 30 días =
CALCULATE (
    [Total registros],
    Auditorias[Estado] <> "Ejecutada",
    Auditorias[Fecha referencia] >= TODAY (),
    Auditorias[Fecha referencia] <= TODAY () + 30
)

-- Gráfico mensual (eje: Calendario[Mes])
Programadas del mes =
CALCULATE (
    [Base cronograma],
    USERELATIONSHIP ( Auditorias[Fecha Proyectada], Calendario[Date] )
)
Ejecutadas programadas del mes = [Ejecutadas programadas]      -- usa la relación activa (Fecha referencia)
Extraordinarias ejecutadas del mes = [Extraordinarias ejecutadas]

-- Cierre de auditorías ejecutadas
Auditorías cerradas = CALCULATE ( [Total registros], Auditorias[Cierre auditoría] = "Cerrada" )
Auditorías abiertas = CALCULATE ( [Total registros], Auditorias[Cierre auditoría] = "Abierta" )
Auditorías cierre parcial = CALCULATE ( [Total registros], Auditorias[Cierre auditoría] = "Cierre Parcial" )
Auditorías sin cerrar = [Auditorías abiertas] + [Auditorías cierre parcial]

-- Hallazgos (solo NC/OB: el filtro ya se aplicó en Power Query)
Hallazgos = COUNTROWS ( Hallazgos )
NC = CALCULATE ( [Hallazgos], Hallazgos[CONDICION] = "NC" )
OB = CALCULATE ( [Hallazgos], Hallazgos[CONDICION] = "OB" )
Hallazgos abiertos = CALCULATE ( [Hallazgos], Hallazgos[ESTADO] = "Abierto" )
Hallazgos cerrados = CALCULATE ( [Hallazgos], Hallazgos[ESTADO] = "Cerrado" )
Hallazgos cierre parcial = CALCULATE ( [Hallazgos], Hallazgos[ESTADO] = "Cierre Parcial" )
% Hallazgos cerrados = DIVIDE ( [Hallazgos cerrados], [Hallazgos] )
Hallazgos por auditoría ejecutada = DIVIDE ( [Hallazgos], [Ejecutadas] )
Hallazgos internos = CALCULATE ( [Hallazgos], Hallazgos[Proceso] = "Interno" )
Hallazgos externos = CALCULATE ( [Hallazgos], Hallazgos[Proceso] = "Externo" )
Hallazgos cerrados en el mes =
CALCULATE ( [Hallazgos cerrados], USERELATIONSHIP ( Hallazgos[FECHA CIERRE REPORTE], Calendario[Date] ) )

-- Comparativo de vigencias (Δ último año vs. anterior; úsalo con Auditorias[Año] en filas o columnas)
Δ % Cumplimiento =
VAR UltimoAnio = MAX ( Auditorias[Año] )
VAR Actual = CALCULATE ( [% Cumplimiento cronograma], Auditorias[Año] = UltimoAnio )
VAR Anterior = CALCULATE ( [% Cumplimiento cronograma], Auditorias[Año] = UltimoAnio - 1 )
RETURN Actual - Anterior
```

> Los KPI del tablero web se ven **siempre por tipo de registro**. En Power BI
> pon `Auditorias[Tipo registro] = "Auditoría"` como filtro de página en las
> páginas de auditorías, y `"Inspección"` en la página de inspecciones.

---

## 7. Páginas y visuales sugeridos

| Página | Visual | Campos / medidas |
|---|---|---|
| **Resumen** | 6 tarjetas (nuevas *Card* con valor de referencia) | % Cumplimiento cronograma (ref.: Meta a hoy), % Avance total, Ejecutadas (ref.: Ejecutadas fuera de tiempo), Pendientes (ref.: En ejecución), Auditorías sin cerrar, Hallazgos abiertos |
| | 2 medidores | Valor: % Cumplimiento / % Avance total; Objetivo: Meta a hoy; Máximo: 1 |
| | Dona «Estado del programa» | Leyenda: `Auditorias[Estado programa (dona)]`; Valores: Total registros |
| | Dona «Cierre» | Leyenda: `Auditorias[Cierre auditoría]`; Valores: Total registros |
| | Columnas agrupadas + apiladas «Programadas vs. ejecutadas por mes» | Eje: Calendario[Mes]; Programadas del mes; Ejecutadas programadas del mes + Extraordinarias ejecutadas del mes |
| **Auditorías** | Barras | Por `Clasificacion`, `Modalidad`, `Lugar` |
| | Tabla | ID, Estatus, Programada, Clasificación, Auditado, Lugar, Fecha Proyectada, Fecha referencia, Cierre auditoría |
| **Inspecciones** | Igual que Resumen + Auditorías con filtro de página Tipo registro = Inspección | |
| **Hallazgos** | Dona por `ESTADO`; dona por `Proceso` | Hallazgos |
| | Barras apiladas horizontales | Eje: Categoría (orden por Código categoría); Leyenda: Proceso |
| | Líneas «Emitidos vs. cerrados por mes» | Eje: Calendario[Mes]; Hallazgos; Hallazgos cerrados en el mes |
| | Tabla | ID AUDITORIA, NOMBRE AUDITADO, CONDICION, Clasificación reporte, ESTADO, FECHA LIMITE CUMPLIMIENTO |
| **Comparativo** | Matriz | Filas: indicadores (medidas en filas con *Cambiar valores a filas*); Columnas: Auditorias[Año] |
| **Detalle (drill-through)** | Tabla de auditorías / hallazgos | Campo de obtención de detalles: ID, Estado, Clasificación |

**Segmentadores** (panel izquierdo o superior): `Auditorias[Año]`,
`Clasificacion`, `Modalidad`, `Lugar`, `Estatus`, `Programada`, `Calendario[Mes]`.
Sincronízalos entre páginas (*Ver → Sincronizar segmentaciones*).

---

## 8. Tema de colores (paleta institucional)

Guarda esto como `tema_qa_oma.json` y cárgalo en *Ver → Temas → Examinar temas*:

```json
{
  "name": "QA-OMA institucional",
  "dataColors": ["#12304B", "#156082", "#0F9ED5", "#F2D532", "#196B24", "#9E1E24", "#7D6A00", "#5B6B7B", "#0B6E96"],
  "background": "#FFFFFF",
  "foreground": "#12304B",
  "tableAccent": "#156082",
  "good": "#196B24",
  "neutral": "#F2D532",
  "bad": "#9E1E24",
  "maximum": "#12304B",
  "center": "#0F9ED5",
  "minimum": "#DDF2FB"
}
```

Colores por estado (ponerlos a mano en cada visual, *Formato → Colores*):

| Estado | Color |
|---|---|
| Por Ejecutar | #156082 |
| Programada | #0F9ED5 |
| En ejecución | #0B6E96 |
| Ejecutada | #196B24 |
| Ejecutada fuera de tiempo | #7D6A00 |
| No Ejecutada | #9E1E24 |
| Cancelada | #5B6B7B |
| Extraordinarias | #F2D532 |
| Cerrada / Abierta / Cierre Parcial | #196B24 / #9E1E24 / #7D6A00 |

Tintes de fondo para tarjetas: azul #E2E8EF, acero #DCEBF2, celeste #DDF2FB,
amarillo #FDF7D1, rojo #F6E2E3, verde #E1EFE3, gris #EDF0F4, borde #D2D9E1.

---

## 9. Actualización mensual

1. Copia la nueva versión del Excel del año en la carpeta y mueve la anterior a
   `Historico`.
2. En Power BI: *Inicio → Actualizar*.
3. Revisa la página Resumen contra la sección 10 (o contra el tablero web) la
   primera vez, para confirmar que las reglas están bien.

---

## 10. Cifras de control (2026 v11, tipo Auditoría QA, sin filtros, corte 28-nov-2026)

| Indicador | Valor |
|---|---|
| Total registros | 100 (65 programados + 35 extraordinarios) |
| Base del cronograma | 54 (65 − 11 canceladas) |
| Ejecutadas | 61 |
| Ejecutadas programadas | 27 |
| Extraordinarias ejecutadas | 34 |
| Ejecutadas fuera de tiempo | 17 |
| Pendientes | 19 (5 Programada · 7 En ejecución · 7 Por Ejecutar) |
| No ejecutadas | 9 |
| Canceladas | 11 |
| % Cumplimiento del cronograma | 50,0 % |
| % Avance total | 113,0 % |
| Meta a hoy | 98,1 % |
| Auditorías cerradas / abiertas / cierre parcial | 38 / 17 / 6 |
| Hallazgos (NC + OB, todos los tipos) | 57 · abiertos 34 (19 NC, 15 OB) · cierre parcial 8 |

Si Power BI da otra cifra, revisa en este orden: (1) filtro de página por tipo
de registro, (2) normalización del estatus (tildes), (3) que las canceladas
salgan de la base, (4) que las filas `N/A` estén excluidas de Hallazgos.
