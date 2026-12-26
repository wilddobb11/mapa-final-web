# History

Finished documents, kept whole: the source specification, every design and work plan, the progress log up to 2026-12-24 and the accessibility audit. For how the app works today read [project.md](project.md); for the current state, [progress.md](progress.md).

The text is as it was written. Where two documents differ, the later one wins. Paths mentioned inside are the ones of that time, and states such as "pending" or "in progress" are those of their date.

## Contents

**Source specification**

- [Mapa de relaciones: especificación del proyecto](#source-spec)

**Designs**

- [Friends: relationship map — design](#2026-12-15-friends-design)
- [Friends: physical maps and timeline — design](#2026-12-17-maps-timeline-design)
- [Friends: no character cap and stability for large roles — design](#2026-12-17-optimization-design)
- [Friends: missions — design](#2026-12-19-missions-design)
- [Search, locate and accessibility: design](#2026-12-21-search-locate-design)
- [Physical maps: design (delivery 2 of 3)](#2026-12-22-maps-design)
- [Timeline and character statuses: design (delivery 1 of 3)](#2026-12-22-timeline-design)
- [Drawing tools: design (delivery 3, second part)](#2026-12-23-drawing-design)
- [Fog of war and player view: design (delivery 3, first part)](#2026-12-23-fog-design)
- [Friends: missions — design](#2026-12-23-missions-design)
- [Simpler interface: menu bar and redo (design)](#2026-12-24-interface-design)
- [Maps and layers panel: design](#2026-12-24-layers-panel-design)
- [Attributes with colored categories - design](#2026-12-26-attributes-design)
- [Search suggestions - design](#2026-12-26-search-suggestions-design)
- [Fading far relations - design](#2026-12-26-line-fading-design)
- [Drawing interface - design](#2026-12-26-drawing-interface-design)

**Work plans**

- [Friends Implementation Plan](#2026-12-15-friends-implementation)
- [No Character Cap and Stability for Large Roles Implementation Plan](#2026-12-20-optimization-implementation)
- [Search, Locate and Accessibility Implementation Plan](#2026-12-21-search-locate-implementation)
- [Physical Maps Implementation Plan](#2026-12-22-maps-implementation)
- [Timeline and Statuses Implementation Plan](#2026-12-22-timeline-implementation)
- [Drawing Tools Implementation Plan](#2026-12-23-drawing-implementation)
- [Fog of War and Player View Implementation Plan](#2026-12-23-fog-implementation)
- [Missions Implementation Plan](#2026-12-23-missions-implementation)
- [Interface plan: menu bar and redo](#2026-12-24-interface-implementation)
- [Maps and layers panel: work plan](#2026-12-24-layers-panel-implementation)
- [Attributes with colored categories - implementation plan](#2026-12-26-attributes-implementation)
- [Search suggestions: work plan (part 2 of 4)](#2026-12-26-search-suggestions-implementation)
- [Fading far relations: work plan (part 3 of 4)](#2026-12-26-line-fading-implementation)
- [Drawing interface: work plan (part 4 of 4)](#2026-12-26-drawing-interface-implementation)

**Progress log**

- [Progress log](#progress-log)

**Accessibility audit**

- [Accessibility audit (WCAG 2.2 AA), 2026-12-22](#accessibility-audit)

## Source specification

<a id="source-spec"></a>

*Originally `Mapa de relaciones especificación del proyecto.md`.*

### Mapa de relaciones: especificación del proyecto

Dec 15, 2026 · the user

> Especificación original. Se conserva como referencia; donde un diseño posterior de `docs/superpowers/specs/` diga otra cosa (por ejemplo, el límite de 300 personajes, el autoguardado, el formato del archivo o el tutorial), manda el posterior.

#### Objetivo

Un programa básico que crea un **diagrama de nodos a partir de una matriz de adyacencia de personajes**. Debe abrirse en teléfono y en PC, y por ahora solo guarda archivos de forma local.

Cada personaje aparece a la vez en las filas y en las columnas de la matriz. Los valores de cada casilla forman las conexiones del mapa. Ya existe un prototipo funcional en una sola página HTML; este documento sirve para rehacerlo como proyecto en Claude Code.

#### Conceptos básicos: matriz de adyacencia

Una matriz de adyacencia es una tabla cuadrada que dice **quién está conectado con quién**. Con *n* personajes mide *n × n*: los mismos nombres van arriba (columnas) y a la izquierda (filas). La casilla de la fila *i* y la columna *j* guarda el valor de la relación de *i* hacia *j*; 0 significa que no hay relación.

Ejemplo: Ana es amiga de Beto, Beto es amigo de Caro, y Ana y Caro no se conocen.

|  | Ana | Beto | Caro |
| --- | --- | --- | --- |
| **Ana** | — | 1 | 0 |
| **Beto** | 1 | — | 1 |
| **Caro** | 0 | 1 | — |

Propiedades que el programa debe respetar:

- **No dirigida:** la matriz es simétrica; si A se relaciona con B, B se relaciona con A igual.
- **Dirigida:** A→B puede ser distinto de B→A, así que la matriz no es simétrica.
- **Ponderada:** en vez de 1 se guarda un peso, que en este proyecto es la fuerza de la relación.
- **Diagonal:** un personaje consigo mismo no tiene valor, así que esas casillas quedan bloqueadas.
- **Costo:** saber si dos nodos están conectados toma tiempo constante, O(1), pero la matriz ocupa O(n²) de memoria.

#### Requisitos (criterios de aceptación)

Estos son los 12 criterios originales del encargo, en formato “Dado que… cuando… entonces…”. La casilla sirve para marcar cada uno cuando la nueva versión lo cumpla.

| # | Área | Criterio | Cumplido |
| --- | --- | --- | --- |
| 1 | Listas | Dado que uno quiera empezar a crear una lista de relaciones, cuando uno cree una lista, entonces debe aparecer una lista de personajes que aparecerán en la matriz de adyacencia. | ☑ |
| 2 | Personajes | Dado que uno añada un personaje, cuando uno lo presione en la lista, entonces debe poder asignársele un nombre, un color y propiedades. | ☑ |
| 3 | Matriz | Dado que uno quiera agregar un personaje, cuando agregue uno a la lista, entonces aparezca a ambos lados de la matriz (eje X e Y). | ☑ |
| 4 | Matriz | Dado que exista ya una matriz con personajes, cuando uno presione la casilla que relacione dos personajes, entonces uno pueda agregar un valor para el mapa de nodos y un tipo de relación. | ☑ |
| 5 | Mapa | Dado que uno quiera visualizar las relaciones, cuando se genere un mapa, entonces el programa cree un mapa de nodos con cercanías basadas en el peso asignado a los nodos. | ☑ |
| 6 | Mapa | Dado que uno quiera visualizar más detalles de los nodos que representan a cada personaje, al presionar un nodo de personaje, entonces se resalta este nodo y todas sus conexiones con sus valores y tipo de relaciones. | ☑ |
| 7 | Mapa | Dado que haya una matriz de adyacencia con varios valores, cuando se genere el mapa, entonces debe mostrarse visualmente la dispersión en la agrupación de los nodos: más agrupados donde existen mayores relaciones mutuas y más alejados los que tienen menos relaciones entre sí. | ☑ |
| 8 | Filtro | Dado que uno quiera volver a generar un mapa que muestre menos valores, al ir a la lista de personajes, debe existir una casilla para seleccionar o deseleccionar los personajes que serán visibles. | ☑ |
| 9 | Archivos | Dado que uno quiera guardar esta información, al apretar un botón de guardar, entonces debe crearse un archivo que tenga la información de los personajes y la matriz de adyacencia con sus valores. | ☑ |
| 10 | Archivos | Dado que uno quiera cargar la información de otra sesión, al apretar un botón de cargar, entonces debe poder seleccionarse un archivo que configure de nuevo la lista de personajes, la matriz de adyacencia y todos sus datos. | ☑ |
| 11 | Exportar | Dado que uno quiera exportar el mapa de nodos, cuando se apriete un botón de exportar, entonces debe crearse una imagen PNG con selección de nombre. | ☑ |
| 12 | Navegación | Dado que uno quiera hacer zoom in o zoom out, cuando uno utilice el mouse, uno debe poder navegar a través del mapa de nodos. | ☑ |

Nota: el criterio 10 original decía “botón de guardar”; aquí se interpreta como un botón de **cargar**.

Comentarios adicionales del encargo:

- Debe abrirse en **teléfono y PC**.
- Por ahora solo necesita **guardar archivos localmente**, sin servidor ni cuentas.
- Necesita un **botón de tutorial** que explique el funcionamiento a quien vaya a evaluarlo.

#### Modelo de datos y formato de archivo

El archivo guardado es un JSON con los personajes en orden y dos matrices del mismo orden: una de valores y otra de tipos. Así se puede leer como una matriz de adyacencia de verdad y se puede cargar sin pérdida.

```json
{
  "formato": "matriz-relaciones",
  "version": 1,
  "nombre": "Ejemplo",
  "personajes": [
    { "nombre": "Ana",  "color": "#e6261f", "visible": true,
      "propiedades": [ { "clave": "Edad", "valor": "30" } ] },
    { "nombre": "Beto", "color": "#0a5cff", "visible": true, "propiedades": [] },
    { "nombre": "Caro", "color": "#ffb400", "visible": false, "propiedades": [] }
  ],
  "matriz": [ [0, 8, 0], [8, 0, 5], [0, 5, 0] ],
  "tipos":  [ ["", "amigos", ""], ["amigos", "", "socios"], ["", "socios", ""] ],
  "posiciones": [ [-120, 40], [0, 0], [130, -20] ]
}
```

| Campo | Contenido |
| --- | --- |
| `personajes[i]` | Nombre, color hexadecimal, visible en el mapa y lista ordenada de propiedades clave–valor |
| `matriz[i][j]` | Peso de la relación de i hacia j; 0 = sin relación; negativo = rechazo |
| `tipos[i][j]` | Texto libre del tipo de relación (amigos, familia, rivales…) |
| `posiciones[i]` | Coordenadas del nodo en el mapa, opcional; si falta, se recalcula |

En memoria, el prototipo usa ids internos por personaje y guarda las relaciones como un diccionario `"idA|idB" → { v, t }`. Al guardar se convierte a matrices; al cargar se generan ids nuevos.

#### Algoritmo del mapa de nodos

El mapa usa un **diseño dirigido por fuerzas** (variante de Fruchterman–Reingold) en el que cada relación actúa como un resorte. Así se cumple el criterio 7: los grupos con relaciones fuertes y mutuas quedan juntos y los que casi no se relacionan quedan lejos.

1. Solo entran los personajes marcados como visibles.
2. Para cada par se calcula el peso mutuo: w = (valor A→B + valor B→A) / 2. Una relación de un solo sentido cuenta la mitad, y por eso las mutuas pesan más.
3. Se normaliza: w / máximo |w|.
4. Fuerzas en cada iteración, con k = 130 como distancia base:
   - Repulsión entre todos los pares: k² / d.
   - Atracción si w > 0: w · d² / k · 1,2.
   - Repulsión extra si w < 0 (rechazo): |w| · k² / d · 2,5.
   - Gravedad débil hacia el centro (0,08 · posición) para que los nodos aislados no se escapen.
5. Se hacen 600 iteraciones con “enfriamiento”: el paso máximo baja de 1,5k a casi 0.
6. La posición inicial es un círculo con una semilla aleatoria fija, así que el mismo mapa sale igual. “Reorganizar” cambia la semilla.
7. Al terminar, la cámara se ajusta para que todos los nodos quepan en pantalla.

Dibujo:

- El grosor de la línea depende de |w|. Los valores negativos se dibujan con línea roja punteada.
- El radio del nodo es 16 + 3·√(número de conexiones), y el nombre va debajo.
- Al seleccionar un nodo, el resto se atenúa, y sus aristas muestran etiquetas con valor y tipo (→ y ← si los sentidos difieren).

Con O(n²) por iteración funciona bien hasta unos cientos de personajes. Para más, convendría Barnes–Hut o una librería como d3-force.

#### Interfaz y plataformas

La forma más simple de cumplir “teléfono y PC” es una **aplicación web** que corre en el navegador; puede convertirse en PWA para instalarse y funcionar sin conexión.

| Zona | PC (≥ 900 px de ancho) | Teléfono |
| --- | --- | --- |
| Barra superior | Selector de lista, Nueva, Renombrar, Borrar, Tutorial, Deshacer, Guardar, Cargar, Exportar PNG | Igual, en varias filas |
| Personajes y Matriz | Panel izquierdo con pestañas | Pestañas a pantalla completa |
| Mapa | Siempre visible a la derecha | Tercera pestaña |

Controles del mapa:

- **PC:** rueda del mouse para zoom centrado en el cursor; arrastrar el fondo para moverse; arrastrar un nodo para reubicarlo; clic en un nodo para resaltarlo.
- **Teléfono:** pellizco para zoom, un dedo para moverse, toque para seleccionar. Hacen falta `touch-action: none` y eventos `pointer`.
- Botones +, − y Ajustar, porque no todos tienen rueda.

Archivos locales:

- **Guardar:** pide un nombre y descarga un `.json`.
- **Cargar:** abre un `<input type="file">` y lo agrega como lista nueva.
- **Exportar PNG:** dibuja el mapa en un lienzo aparte con fondo blanco a 2× de resolución, pide un nombre y lo descarga.
- **Autoguardado** en `localStorage` como respaldo entre visitas.

Tamaños mínimos: botones de 44 px de alto y campos de texto de 16 px, para que el teléfono no haga zoom al escribir.

#### Decisiones tomadas en el prototipo

El prototipo agregó algunas decisiones que no estaban en el encargo. Conviene mantenerlas o descartarlas de forma consciente.

| Decisión | Motivo |
| --- | --- |
| Varias listas a la vez, con un selector | “Crear una lista” sugiere que puede haber más de una |
| “Igual en ambos sentidos” viene marcado al editar una casilla | La mayoría de las relaciones son mutuas; desmarcarlo permite A→B ≠ B→A |
| Valores negativos = rechazo, alejan los nodos | Da una forma de mostrar enemistad sin un campo extra |
| La matriz muestra también a los personajes ocultos, atenuados | El filtro afecta solo al mapa, no a los datos |
| Ocultar o mostrar no reorganiza solo; se pulsa “Generar mapa” | El criterio 8 habla de *volver a generar* el mapa |
| Los nodos se pueden arrastrar y su posición se guarda | Permite ajustar el mapa a mano antes de exportar |
| Deshacer con botón y Ctrl+Z (60 pasos) | Evita perder trabajo al borrar por error |
| Tutorial de 7 pasos que se abre solo la primera vez | Para quien evalúe la app sin explicación previa |
| Lista “Ejemplo” con 8 personajes inventados | Permite probar el mapa sin cargar datos |
| Las casillas de la matriz se colorean según el valor (azul positivo, rojo negativo) | La matriz se lee de un vistazo |

Contenido del tutorial, en orden: qué es una matriz de adyacencia (con el ejemplo Ana, Beto y Caro), crear una lista, añadir personajes, llenar la matriz, generar el mapa, explorar, y guardar, cargar y exportar.

#### Preguntas abiertas

- [x] ¿Tecnología? Opciones: HTML + JavaScript sin librerías (como el prototipo), o React/Vite con d3-force. Para algo "básico", lo primero basta. **Respuesta:** JavaScript sin librerías, compilado con Vite a un solo `index.html`.
- [x] ¿PWA instalable y sin conexión, o basta con abrirla en el navegador? **Respuesta:** por ahora basta con abrirla en el navegador, en PC. El teléfono y la PWA quedan para después.
- [x] ¿Rango de valores permitido (por ejemplo, de −10 a 10) o cualquier número? **Respuesta:** enteros de −10 a 10.
- [x] ¿Los tipos de relación deben tener color propio en el mapa? **Respuesta:** no; son texto libre.
- [x] ¿Hace falta importar o exportar la matriz como CSV además de JSON? **Respuesta:** la matriz no; sí se importa la lista de personajes desde CSV.
- [x] ¿Cuántos personajes como máximo? Eso decide si basta el algoritmo O(n²). **Respuesta:** 300 por lista; basta el algoritmo O(n²).

#### Prompt inicial para Claude Code

Para empezar, se puede copiar este texto en Claude Code junto con este documento:

```text
Quiero construir una aplicación web que funcione en teléfono y PC y que guarde todo localmente (sin servidor).
Crea un diagrama de nodos a partir de una matriz de adyacencia de personajes.

Lee el documento de especificación adjunto. Las secciones "Requisitos" (12 criterios),
"Modelo de datos y formato de archivo", "Algoritmo del mapa de nodos" e "Interfaz y plataformas" son obligatorias.

Plan:
1. Propón la estructura del proyecto (HTML + JS sin dependencias, salvo que justifiques otra cosa).
2. Implementa primero el modelo de datos y guardar/cargar JSON, con pruebas.
3. Luego la lista de personajes y la matriz editable.
4. Luego el mapa con fuerzas, selección de nodo, zoom/pan con mouse y táctil, y exportar PNG.
5. Por último, el tutorial, deshacer y el diseño responsive.

Al terminar cada paso, revisa qué criterios de aceptación quedan cumplidos.
```

## Designs

<a id="2026-12-15-friends-design"></a>

*Originally `docs/superpowers/specs/2026-12-15-friends-design.md`.*

### Friends: relationship map — design

Date: 2026-12-15. Source spec: `Mapa de relaciones especificación del proyecto.md` (kept as the detailed reference for the data model, force algorithm and UI; this document records the decisions made on top of it).

This is the first design. Some of it changed later (for example the 300-character limit, the autosave, the file format and the tutorial, now 9 steps): "Added after delivery" and the newer designs win where they differ.

#### Intent

A single person keeps track of characters from games, mostly tabletop RPGs, mostly invented. They want to see how their own characters relate to other characters, and how the other characters relate to each other. The app turns an adjacency matrix of characters into a node map.

Single user, fully local, no server, no accounts.

#### Goals

- Everything in the 12 acceptance criteria of the source spec.
- Several independent **roles** (one per game or campaign). Each role has its own characters, matrix and map. Characters are never shared between roles; copying a character from one role to another is the only reuse.
- **CSV import** of a character list into the open role.
- Works on PC first. Phone support comes after the PC version works, but nothing built now may block it.
- Delivered as a single `index.html` that opens by double click (option B). Packaging as `.exe` was out of scope at first; added after delivery (see below).

#### Non-goals and anti-goals

- No distinction between the player's characters and other characters: all nodes are equal and differ only by color.
- No relation-type colors on the map (types are free text).
- No server, accounts, sync or cloud.
- No PWA yet (the `.exe` was added after delivery).
- No extra features beyond the spec and this document. Anything else is asked first.
- Anti-goal: losing user data silently (see Saving).

#### Constraints

- Maximum 300 characters per role.
- Matrix values are integers from −10 to 10. 0 means no relation, negative means rejection or enmity.
- Zero runtime dependencies. Dev dependencies only (Vite, a single-file build plugin, Vitest).
- The built `index.html` must work from `file://`. Chrome blocks ES modules loaded from separate files over `file://`, so the build must inline everything into one file.
- Follow `CLAUDE.md`: latest stable versions, no overengineering, simple structure, concise, simple README.

#### Approaches considered

1. **Single hand-written HTML file** (like the prototype). Simplest, but past ~2000 lines it is hard to maintain and test, and splitting into modules breaks under `file://`.
2. **Vite + plain JavaScript, built to one HTML file.** Small modules, automated tests, still one double-click file at the end, and the same code later serves a PWA or a Tauri/Electron wrapper. Needs Node only to build.
3. **React + Vite + d3-force.** Scales further, but heavier than a "basic" app needs; the force algorithm is already specified.

**Chosen: 2**, by the user. Node v26.14.0 and npm 11.21.3 are installed.

#### Decisions

Taken from the user's answers:

- All nodes equal; color only.
- Roles are fully independent.
- Maximum 300 characters.
- Option B delivery; `.exe` later and only if wanted.
- Vite + plain JS, single-file build.

Taken by the builder side, to be checked (marked **my call**):

- **my call:** values are integers −10..10.
- **my call:** relation types are free text with no color.
- **my call:** undo with button and Ctrl+Z (60 steps), and the 7-step tutorial that opens the first time, as in the prototype.
- **my call:** the force layout is written by hand following the source spec, without d3-force.

#### Data model and file format

As in the source spec (JSON, version 1: `personajes`, `matriz`, `tipos`, `posiciones`). One file per role. Field names stay as in the spec so the prototype's files remain loadable. Loading validates the file and refuses it with a clear message if it is malformed or has more than 300 characters.

#### CSV import

- One row per character, header row required.
- Column `nombre` is required; `color` is optional (hex, a random pleasant color otherwise).
- Every other column becomes a property (`clave` = column header, `valor` = cell). Empty cells are skipped.
- Names already in the role are skipped and reported, as are blank names. The import stops with a message if it would exceed 300 characters.
- The matrix for new characters starts empty (all 0).
- Accepts comma or semicolon separators and UTF-8 with or without BOM (Excel in Spanish locales exports with semicolons). Quoted fields with commas and line breaks are handled.
- CSV export (added 2026-12-21 at the user's request): "Exportar CSV" writes the active role's characters in the format above (`nombre`, `color`, one column per property key), semicolon-separated, UTF-8 with BOM so Excel reads the accents. Cells starting with `=`, `+`, `-`, `@`, tab or CR get a leading `'` so spreadsheets do not run them as formulas. The matrix is not exported.
- Content Security Policy (added 2026-12-21): `index.html` carries a `<meta>` policy that allows only its own inline script and style, `data:` and `blob:` images, and nothing else (no network).

#### Map and matrix

- Force layout as specified: Fruchterman–Reingold variant, k = 130, 600 iterations with cooling, fixed random seed, "Reorganizar" changes the seed, only visible characters.
- At 300 nodes the layout is about 27 million pair operations; it runs with a "generating…" indicator so the window does not freeze.
- The matrix is virtualized: only visible cells are rendered, since 300×300 is 90,000 cells.
- At high node counts node names are shown only when zoomed in or when a node is selected, so they do not overlap.
- Matrix shows hidden characters dimmed; the filter only affects the map.

#### Saving

- Save downloads the role as `.json`; Load opens a file as a new role; Export draws the map to a PNG at 2× and asks for a name.
- Autosave of all roles to `localStorage` as a backup between visits.
- The app shows when there are unsaved changes, because the browser can clear `localStorage`. The `.json` file is the safe copy.

#### Layout

PC first (≥ 900 px): top bar with role selector and actions, left panel with Characters / Matrix tabs, map on the right. The responsive phone layout (tabs, pinch zoom, 44 px buttons) is a later step; code must not hardcode mouse-only assumptions (use pointer events).

#### Left to the builder

Folder structure, module boundaries, matrix virtualization technique, exact tutorial wording, visual styling, test plan. Order of work follows the source spec's initial prompt, with CSV import added after save/load.

#### UI language

Decided by the user: all text shown in the app (UI, tutorial, messages) is in Spanish. Code, identifiers, comments, commit messages and docs stay in English.

#### Added after delivery

- **Dark mode**, requested by the user on 2026-12-16: follows the system setting until the top-bar button is pressed, then the choice is remembered. PNG export always uses the light palette.

- **Windows executable**, requested on 2026-12-16: a C# WinForms + WebView2 host in `desktop/` that embeds the built page. The web app keeps zero runtime dependencies; only the host uses the WebView2 package. Its data is separate from the browser version.

- **No character cap, large roles, timed autosave**, requested on 2026-12-17 and 2026-12-20: the 300-character limit was removed; undo stores per-edit entries instead of role copies; map generation, file loading, saving and CSV import show a loading screen (only map generation can be cancelled); layouts above 300 characters use a Barnes-Hut approximation (300 or fewer are identical to before); the autosave moved from `localStorage` to IndexedDB and runs on a timer (1 minute by default, adjustable or disabled in the Opciones dialog, only when something changed, not on close); map nodes have one fixed size. Details: `docs/superpowers/specs/2026-12-17-optimization-design.md`.
- **Search, locate and accessibility**, requested on 2026-12-21 and extended on 2026-12-22: a search box for names, properties and relations, "Localizar en el mapa", and a WCAG 2.2 AA audit (`docs/accessibility-audit.md`). Details: `docs/superpowers/specs/2026-12-21-search-locate-design.md`.
- **Timeline and character statuses**, approved on 2026-12-22: scenes per role with their own relations and statuses, "Ver cambios", file format version 2 (version 1 still loads). Details: `docs/superpowers/specs/2026-12-22-timeline-design.md`.
- **Physical maps** (delivery 2, built 2026-12-22 and 2026-12-23): maps with layers, places, characters, relations and groups per scene; file format version 3. Details: `docs/superpowers/specs/2026-12-22-maps-design.md`.
- **Fog of war and player view** (first part of delivery 3, approved on 2026-12-23): fog per layer and scene, "Oculto para jugadores", "Vista de jugadores"; file format version 4. Details: `docs/superpowers/specs/2026-12-23-fog-design.md`.
- **Drawing tools** (second part of delivery 3, approved on 2026-12-23): freehand drawing per layer and scene; file format version 5. Details: `docs/superpowers/specs/2026-12-23-drawing-design.md`.
- **Missions**, approved on 2026-12-24: something pending at a place of a physical map, with requirements and a result; file format version 6. Details: `docs/superpowers/specs/2026-12-23-missions-design.md`.

#### Status

Approved by the user on 2026-12-15, including the "my call" decisions.

<a id="2026-12-17-maps-timeline-design"></a>

*Originally `docs/superpowers/specs/2026-12-17-maps-timeline-design.md`.*

### Friends: physical maps and timeline — design

Date: 2026-12-17, **revised with the user on 2026-12-22 (all of it was later detailed and built from its own designs; kept as history)**. Builds on `docs/superpowers/specs/2026-12-15-friends-design.md`; the optimization and the search/locate projects it follows are complete. The drawing tools were designed and built too (`2026-12-23-drawing-design.md`).

**Delivery 1 (timeline and statuses) is designed in `2026-12-22-timeline-design.md` (approved; plan `docs/superpowers/plans/2026-12-22-timeline-implementation.md`); where the two differ, that one wins.** Delivery 2 (maps) is detailed in `2026-12-22-maps-design.md`, which wins where they differ. Fog of war and player view are detailed in `2026-12-23-fog-design.md`, which wins where they differ. The drawing tools are detailed in `2026-12-23-drawing-design.md` (approved 2026-12-23).

**Do not change already implemented, approved behavior without the user's authorization** (2026-12-22): the plan must list what existing behavior and files it modifies.

#### Intent

The user (often the game master of a tabletop RPG) wants to see **where** the characters are and **how their relations change over time**. Example: on day 1, A and B are friends in the square; on day 2 they are enemies.

Two additions to each role:

- **Physical maps**: simple 2D maps with marked places, on which the same characters of the role are placed.
- **Timeline**: ordered scenes. At each scene the matrix, the relation map and every physical map show the state of that moment.

#### Goals

##### Physical maps

- A role has **several maps** (for example "Ciudad 1", "Casa"), shown in their own tab. Each map has a name.
- Each map has **layers, and each layer is a level** (streets, buildings, underground). Layers can be shown overlaid, faded (opacity) or hidden. Work goes to the **active layer**. Markers and characters belong to a layer and follow its visibility.
- A layer's background is an optional PNG, or the user's own drawing with **basic drawing tools** (no need for other apps). The app does not interpret drawings: only the app's markers tell it where a character is.
- **Drawing tools** (agreed 2026-12-22), on the active layer: freehand brush (color, width), straight line, rectangle, circle and polygon (outline or filled), layer background color, text, eraser, undo, optional guide grid. A stroke or shape can be selected later to move or delete it whole. No textures, object stamps, editable curves or flood fill.
- 2D, seen from above. No 3D.
- Places are marked with three tools:
  - **Polygon**: click point by point, close, give a name and a color.
  - **Rectangle or circle**: drag to create.
  - **Pin**: a named point for a small place.
- Places can be moved, renamed, reshaped, recolored and deleted. They are stored as shapes, not as an image.
- Nesting is deduced from geometry: a place inside another belongs to it. When places overlap, the smallest one wins.
- The app deduces in which place each character is from where it stands, and labels it (for example "ubicación: taberna", including when the place is a pin).
- Characters are drawn as a circle with their color and name, like on the relation map.
- Dropping a character in a zone puts it in the next free cell of a grid fitted to that zone. When the zone is full, it shows a counter ("Sala (40)"); pressing it shows the list.
- Characters not placed on any map are not shown on any map. They are simply not important at that moment.
- Each map has its own hidden-characters control. It is a view setting and does not depend on the timeline.
- Each map can be exported to PNG (minor priority).
- **Search and "Localizar" also work on physical maps** (user, 2026-12-22): the search highlights characters there, and "Localizar" switches to the map and layer where the character is and centres on it.
- A background PNG may be up to 20 MB and is reduced automatically to 4096 px per side (user, 2026-12-22).
- **Relations on a map** (colored as on the relation map, characters of visible layers only):
  - Clicking a character offers **Ver relaciones** (only its lines) and **Iniciar grupo**.
  - Checkbox **"Ver todas las relaciones"**: every line.
  - Per character checkbox **"Mostrar siempre sus relaciones"**, independent of the general one.
  - The checkboxes are view settings: they stay when the scene changes.
- **Fog of war**: a separate cover per layer, apart from its drawings (drawing tools never change it). Its state belongs to the scene. The master chooses freely among three ways to remove it: an eraser brush (adjustable size), rectangles or polygons, and one click on a marker to reveal its area. The same tools can **put fog back** (mistakes, custom shapes), and there are "Cubrir todo" and "Destapar todo" for the active layer.
- **"Vista de jugadores"** (the players look at the master's screen at times): a button that hides the unrevealed areas completely and hides the master's panels. Relation lines are shown there only if the separate checkbox "Mostrar relaciones a los jugadores" (off at start) is on, then only those checked, and never to someone under fog.
  - Shown, only in revealed areas: drawings and backgrounds of visible layers, characters (circle and name), markers with their names, statuses. Never shown: the panels, the matrix, character properties, relations (except as above).
  - Checkbox **"Oculto para jugadores"** on each marker, character and status; the master still sees them, faded. **my call:** it belongs to the scene.
- **Groups**: one circle that stands for several characters, with name and member count ("Guardias (12)"). Members are added by dragging them onto the group or by picking them from a list. Moving the group moves everyone; pressing it shows the members, and a member can be taken out. A character is in at most one group. Groups exist only on physical maps (not on the relation map) and are temporary: they only move people together.

##### Timeline

- **One timeline per role**, shared by the matrix, the relation map and all physical maps, and visible on every screen. Choosing a scene shows everything at that moment.
- Time is a list of **scenes in order**, each with a name and a free label ("Día 1 mañana", "Día 1 tarde").
- **Each scene is a complete, independent page.** Editing changes only the scene on screen: nothing carries over to other scenes.
- Scenes can be added, **duplicated**, renamed, deleted and **moved**. A new scene starts as a copy of the current one. Moving or deleting a scene leaves every other scene untouched (the master's responsibility, like moving a page in a book).
- What belongs to a scene: the map itself (layers, backgrounds, drawings, markers), character positions (map, layer and point, or unplaced), relations (value and type), groups, statuses and fog.
- **Map changes only** (drawings, backgrounds, markers, layers) have an option **"Aplicar a las escenas siguientes"** (2026-12-22). Nothing else carries over. It touches only the element applied and is undoable; for each later scene where that element is already different, the app **asks** whether to overwrite or keep it (**my call:** the question offers "do the same for the rest"). **It ships in delivery 2** (user, 2026-12-22; it was in delivery 3): without it, a place added after several scenes exist would have to be drawn again in each one. In delivery 2 it covers backgrounds, markers and layers; delivery 3 extends it to drawings.
  - It runs **only on request** (a button on what was changed), never on its own or as a mode (user, 2026-12-22).
  - It can apply **one place, a whole layer (background and places) or a whole map** (user, 2026-12-22).
- Characters (name, color, properties) are common to all scenes; adding or deleting one applies to the whole role.
- Navigation: a **slider**, a **scene list** and **previous / next buttons**, all three available.
- Existing roles: their current matrix becomes scene 1. New roles start blank (no characters, one empty scene) with the tutorial.
- The example role includes a map and a few scenes, to try things out.
- Relation map: nodes do not move when changing scenes; only the lines change (color and thickness). "Generar mapa" relays them out for the current scene, as today.
- **"Ver cambios"** toggle: highlights what differs from the previous scene in the current order: matrix cells, relation-map lines, and characters that moved or changed status on physical maps. An **options tab** sets what is highlighted in each view.

##### Character statuses

- Each role has its own list of statuses: name, color and a short symbol (an emoji or a letter), for example "Enfermo 🤒", "Herido 🩹", "Prisionero ⛓".
- A status is set on a character in a scene; new scenes copy it until removed there.
- A character can have several statuses at once; their symbols are shown side by side next to the name in the matrix, the relation map and the physical maps.
- **"Muerto"** exists in every role from the start and also draws the character in gray with a cross (✝). Removing it in a scene "revives" the character in that scene.
- Dead characters keep their relations, which can still be edited.

#### Non-goals

- No recognition of drawings; no advanced drawing (only basic tools).
- No 3D.
- No automatic propagation of a change to other scenes (only the explicit map option above).
- No groups on the relation map, no characters in two groups, no permanent groups.
- No status lists shared between roles.
- No phone layout yet (still "PC first, nothing may block the phone": pointer events only).

#### Constraints

- `CLAUDE.md` rules: zero runtime dependencies, single `index.html` that works from `file://`, Spanish UI, English code and docs, no extra features without asking.
- Must stay within the performance budget of the optimization design with 1000 characters. Scene switching: the timeline design sets the target (under 100 ms up to about 100 characters and 150 scenes); it replaces the earlier figure of 1000 characters and 200 scenes.
- Never lose user data. Files of version 1 must keep loading; existing autosaved roles are converted on load, keeping the old copy until the new one is written.

#### Data model

Stays in `src/model`, pure and unit-tested, like today.

Role level: characters (name, color, properties, visibility checkbox), the list of maps, status definitions, per-map hidden characters, relation-map view settings and node positions (`role.positions`).

Scene level: see "Timeline".

**my call:** each scene behaves as a full snapshot; storage may share unchanged data between scenes to stay small (a dense role copied per scene would be too large), without that ever being visible. Autosave already runs in IndexedDB; delivery 1 changes it to write only changed scenes (authorized). Storing images apart from the role would be a new addition to it: measure first and ask the user.

Undo: the existing journal of edits. Adding, duplicating, moving and deleting scenes are undoable.

Geometry helpers (point in polygon, area, containing place, grid inside a zone) are pure functions with tests.

#### File format

Version 2 of `matriz-relaciones`, defined in the delivery 1 plan (scenes, sparse relation tables, statuses; version 1 still loads). Deliveries 2 and 3 add maps, layers, markers, groups, drawings and fog; backgrounds are stored inside the file, which stays one `.json` per role. Version 2 is already what delivery 1 writes: whether deliveries 2 and 3 need a new version number is to be decided when they are designed.

**my call (2026-12-22):** delivery 2 writes a new version number. The delivery 1 build accepts version 2 and ignores fields it does not know, so it would open a file with maps and drop them on the next save. Versions 1 and 2 keep loading.

#### Code structure

Follows the current split: pure logic in `src/model`, `src/layout`, `src/map`, unit-tested; a thin DOM layer in `src/ui`.

```
src/model/timeline.js   independent scenes: create, duplicate, move, delete
src/model/places.js     maps and zones, geometry, containing place
src/model/statuses.js   status definitions, "Muerto"
src/model/fileFormat.js version 2 + reading version 1
src/layout/grid.js      grid placement inside a zone, overflow count
src/ui/places.js        physical map canvas: zones, characters, groups, click menu, PNG export
src/ui/timeline.js      slider, scene list, previous/next
src/ui/statuses.js      status editor
src/ui/options.js       "Ver cambios" options tab
src/ui/matrix.js, map.js, characters.js   follow the current scene, show statuses and changes
src/ui/tutorial.js      new steps for maps, scenes and statuses
tests/*.test.js         one per logic module
```

Names may change in the plan; keep the split.

#### Approaches (delivery 1, chosen 2026-12-22)

- **A (chosen):** every scene is a complete, independent copy; the scene on screen behaves like today's role, so matrix, map, search and undo barely change; unchanged tables are shared between scenes.
- **B (fallback if measurements fail):** a common base plus differences per scene: small, but more logic and a fault in the base reaches every scene.
- **C (rejected):** share relations row by row: rewrites how relations are kept across the app.

**Authorized by the user (2026-12-22):** change the autosave so each scene is stored separately and only changed scenes are written. **Measure in the first phase** with a generated campaign of 300 characters and 150 scenes, before building the screen, and report the numbers. The file format must not repeat unchanged data and must not depend on how scenes are kept internally.

#### Suggested phases

The plan must follow the existing execution protocol (stop after each phase for the user's review, log in `docs/progress.md`).

**Agreed (2026-12-22):** three deliveries, each with its own plan: (1) timeline and statuses; (2) maps with layers, PNG backgrounds, markers, characters, relations, groups and "Aplicar a las escenas siguientes" (moved here from delivery 3 on 2026-12-22); (3) drawing tools, fog of war and player view. Delivery 1 is built first; deliveries 2 and 3 start in a new chat.

#### Decisions

From the user: the Goals and Non-goals above (2026-12-17 and 2026-12-22). The missions design (`2026-12-19-missions-design.md`) must be reviewed against independent scenes before planning it.

**my call** (to confirm with the user): data model, file format v2 details, code structure, characters outside any zone keep a free position.

Tabs "Relaciones" and "Mapas": built with these names.

#### Open questions

None on what gets built.

**my call:** a group belongs to one layer; moving it moves all its members, and adding a character from another layer brings that character to the group's layer.

#### Status

Delivery 1: designed, approved and built (2026-12-22; state in `docs/progress.md`). Delivery 2: built from `2026-12-22-maps-design.md` (file format version 3, tabs "Relaciones" and "Mapas"; state in `docs/progress.md`); the file format, code structure and tab names above are superseded by it. Delivery 3: fog and player view (`2026-12-23-fog-design.md`) and the drawing tools (`2026-12-23-drawing-design.md`) designed, approved and built (2026-12-23).

<a id="2026-12-17-optimization-design"></a>

*Originally `docs/superpowers/specs/2026-12-17-optimization-design.md`.*

### Friends: no character cap and stability for large roles — design

Date: 2026-12-20 (first draft 2026-12-17). Builds on `docs/superpowers/specs/2026-12-15-friends-design.md` and removes its "Maximum 300 characters per role" constraint. Built and closed: see "Status" at the end.

This project comes first. The maps-and-timeline project (`2026-12-17-maps-timeline-design.md`) builds on it.

#### Intent

A friend of the user suggested removing the 300-character cap. The user's wish (2026-12-20): **remove the cap so a role can be of any size.** They do not mind that generating the map takes longer, as long as the wait is not excessive and the app never crashes or freezes. Speed is not the goal; **never crashing, never freezing and never losing data** is.

Today a large role can bring the app down in three ways: undo keeps 60 full copies of the role (memory), "Generar mapa" blocks the window for seconds (the browser or the `.exe` then shows "not responding"), and autosave rewrites every role on every change into `localStorage` (about 5 MB quota). The work is to remove those risks by changing how the code works, not by changing language.

#### Goals

- No cap on characters. The counter shows "n personajes".
- Within the tested range (below) the app does not crash, the window never freezes for more than about 1 s without a loading screen, and no data is lost.
- A **loading screen** for any operation that can take noticeable time.
- Keep everything that works today: file format v1, undo, autosave, the 12 criteria, the existing tests.

#### Non-goals and anti-goals

- No rewrite in C, Rust or WebAssembly. The bottlenecks are in how the code works, and they behave the same in any language (discussed with the user, 2026-12-17).
- No speed targets or strict benchmark budgets. Slower is accepted; freezing and crashing are not.
- No new features beyond the loading screen and the Opciones dialog for the autosave interval. Visible behavior stays the same, except the cap, long waits that now show progress, autosave happening on a timer instead of after every change, and the map nodes having one fixed size (see below).
- No change to the file format here (version 2 belongs to the maps-and-timeline project).
- Anti-goal: silently losing data, or leaving the window frozen with no sign of life.
- "No limit" is literal only up to the computer's memory. If memory runs out, the app must show a message and keep the data, not close.

#### Constraints

- `CLAUDE.md` rules: zero runtime dependencies, single `index.html` that works from `file://` and in the `.exe`, latest stable dev tools, no overengineering, Spanish UI, English code and docs.
- Never lose the user's real lists (browser storage and `%LOCALAPPDATA%\friends`). Any storage migration keeps the old copy until the new one is written and read back.
- Tests and benchmarks use generated roles only and never touch real data.

#### Test range

Two generated profiles, used to measure and to check:

- **Dense:** 1000 characters, every pair has a value (about 1 million relations). Worst case.
- **Sparse large:** 5000 characters, about 20 relations each. A very large role.

The user's real use is not known to be this large; the range exists to prove there is no crash well beyond it.

#### Approaches considered

- **A. Remove the cap and harden only what can break** (chosen by the user, 2026-12-20): change undo, map generation and autosave; measure the rest and fix only what fails.
- **B. The original full proposal** with strict speed budgets and a strict benchmark. More work than needed for the goal.
- **C. Only remove the number 300.** Fastest, but a 1000-character role would exhaust memory through undo and the app would close.

#### Changes

##### 1. Remove the cap (`role.js`, `csv.js`, `fileFormat.js`, `characters.js`, tests)

Delete `MAX_CHARACTERS` and its messages; CSV import and file loading no longer refuse by size; the counter reads "n personajes". Update the tests that used the constant. Do this first, since the generators for the test range need it.

##### 2. Undo stores the edit, not the role (`store.js`, `history.js`, `role.js`, `map.js`)

Today `commit(fn)` clones the whole role before every edit, and `fn` is an arbitrary function, so the store cannot know what it changed. Data changes in only three ways: relations, the character list, and positions. The change:

- The model primitives record what they change and how to reverse it in an undo entry: `writeRelation` (key, previous value or absence), add / remove / update character (a removal keeps the character, its index, its relations and its position), and position writes (previous value).
- `commit(fn)` collects the entries produced while `fn` runs and stores them as one undo step. If `fn` throws, it applies the entries in reverse (this replaces today's snapshot rollback).
- Writes made directly by the UI (`r.positions = positions` and `r.positions[id] = ...` in `ui/map.js`) go through new primitives (`setPositions`, `setPosition`), so everything is recorded.
- Keep 60 steps and today's rules: renaming a role is not undoable; history is cleared when the active role changes.
- Memory then depends on the size of each edit, not of the role. The maps-and-timeline project records its edits the same way.

What each edit stores (examples):

- Cell Ana→Beto from 3 to 7: "cell Ana→Beto, was 3". A few bytes, whatever the size of the role. A mutual edit stores both cells.
- Moving a node: "node X, previous position (x, y)".
- Adding a character: its id only; undo removes it.
- CSV import: the ids of the added characters only.
- Deleting a character: the character, its relations and its position, so it can be restored. Proportional to that character, not to the role.
- Generating or reorganizing the map: the previous positions of all nodes. Proportional to the number of characters, not to the number of relations (5000 characters: about 5000 coordinate pairs).

##### 3. Map generation that never freezes the window (`force.js`, `map.js`, `ui/loading.js`)

- The layout runs in **slices**: a few iterations at a time (about 12 ms of work per turn), then yields to the browser so the window stays alive. No Web Worker: a worker built into a single `index.html` is riskier from `file://` and in the `.exe`. Use a worker only if slices prove not enough.
- The pure synchronous `computeLayout` stays, as the reference and for the tests; the sliced version must give the same result for the same input (a test checks it).
- Shows the loading screen with progress ("Generando mapa… 40 %") and a **Cancelar** button. Cancelling leaves the previous positions untouched and creates no undo step.
- **Barnes–Hut** quadtree for the repulsion **only above 300 nodes**, so maps of up to 300 characters come out exactly as today. The result above 300 is close to, not identical to, the exact one (a difference from the source spec's algorithm, accepted by this decision). Attraction and the negative-weight repulsion stay per link; k = 130, 600 iterations, cooling, gravity and seed are unchanged.
- `buildLinks` iterates `role.relations` once (cost proportional to the number of relations) instead of visiting every pair with string keys (cost n²).
- A dense 1000-character role still has about 500,000 links and may take many seconds to lay out. That is accepted, because the window stays alive and shows progress.

##### 4. Autosave in IndexedDB (`storage.js`, `main.js`)

- Move autosave from `localStorage` to IndexedDB (built into the browser and WebView2, no dependency; much larger quota).
- Store each role as one record in its in-memory form (`relations` keyed `from|to`, not dense v1), plus one record with the active role, the unsaved ids and a revision number. Write only the roles that changed.
- **Autosave runs on a timer, not on every change** (decision of the user, 2026-12-20: saving the user's own data is mostly the user's job through "Guardar"). Every `interval` minutes the app checks whether any role changed since the last write and, only if one did, writes the changed roles; with no changes nothing is written. The interval is 1 minute by default and never less than 1 minute. A new **Opciones** dialog (button in the top bar) lets the user raise it up to 60 minutes with a list of fixed choices: 1, 2, 5, 10, 15, 30 and 60 minutes, plus **Desactivado**, which turns the autosave off completely: nothing is written until the user turns it back on, and the changes made meanwhile are written at the first tick after it is turned on. The one-time migration of old data at startup still runs. The choice is kept in `localStorage` (key `friends:settings`, like the theme) and applies from the next tick.
- **Nothing is written when the page closes or is hidden** (decision of the user, 2026-12-20): the existing warning when closing with changes not saved to a file is enough, and it is up to the user whether the timed autosave plus remembering to use "Guardar" is sufficient. Changes made since the last tick are lost if the page closes or crashes before the next tick; the `.json` file is the safe copy.
- Another tab writing is detected by the revision number (replaces `lastSeen`); the current messages stay.
- Startup becomes asynchronous: read IndexedDB before deciding between the example role and the stored data (today `main.js` decides synchronously). The loading screen covers the read.
- **Migration:** on first start with no IndexedDB data, read the `localStorage` data, write it to IndexedDB, read it back and check it, then use IndexedDB. The `localStorage` copy is kept, never deleted.
- Keep today's behavior when storage is blocked, unreadable or full: backup copy where possible, a warning, and `.json` as the safe copy.
- Check that the `.exe` keeps IndexedDB in `%LOCALAPPDATA%\friends` like it keeps `localStorage` now.
- A role is written whole. If a 5000-character write is too slow or too large when measured, write it in pieces (for example one record per character row) or shorten the relation keys; decide from the measurement, not before.

##### 5. Loading screen (`src/ui/loading.js`)

One small component used by every long operation:

- Appears only if the operation lasts more than about 300 ms, so short operations do not flash it.
- Covers the app and blocks input while visible; text in Spanish with `role="status"` so screen readers announce it; follows light and dark mode.
- A progress bar when the progress is known (map generation, file loading, CSV import), otherwise an indeterminate one.
- A **Cancelar** button only where cancelling is safe (map generation).
- Used for: reading autosave at startup and the migration, generating the map, loading a `.json`, saving a `.json`, importing a CSV.

##### 6. Measure the rest, fix only what fails

Measure at the test range and fix only what freezes or crashes; do not optimize what is merely slow:

- Matrix scrolling and the cell editor (already virtualized).
- Map drawing with many links (if a frame is too slow, draw the links once to an offscreen canvas and reuse it while the view moves).
- The character list with 5000 rows (rendered whole today; virtualize only if it freezes).
- `removeCharacter` (scans all relations).
- Saving and loading `.json` v1 at the test range. v1 stores two n×n arrays, so a 5000-character file is very large (tens of millions of cells). If this breaks, report it to the user and do not change the format here: the sparse format of version 2 belongs to the maps-and-timeline project.
- Out-of-memory: wrap the heavy operations so a failure becomes a Spanish message and the data stays.

#### Success criteria

For both test profiles, in the browser version and in the `.exe`:

1. Add, edit and delete characters, edit cells, undo, hide and show, import a CSV: no crash and no freeze longer than about 1 s without the loading screen.
2. "Generar mapa" shows the loading screen with progress, can be cancelled without side effects, and finishes.
3. 60 undo steps do not make memory grow with the size of the role (measured and recorded).
4. After an autosave tick and a reload, the role is restored exactly; with no changes, or with the autosave disabled, nothing is written; data from `localStorage` migrates without loss.
5. Maps of up to 300 characters are identical to today's.
6. All existing tests pass; new tests cover the undo entries, sliced layout equal to the synchronous one, Barnes–Hut quality, the storage migration and the loading screen's timing rule.

#### Suggested phases

Follow the existing execution protocol (stop after each phase for the user's review, write the entry in `docs/progress.md` first). Record before and after numbers in `docs/progress.md`.

1. Remove the cap; generators for the two test profiles; `npm run bench` (not part of `npm test`); baseline numbers.
2. Undo by entries.
3. Loading screen; map generation in slices, Cancelar, Barnes–Hut above 300, `buildLinks` by relations.
4. Autosave in IndexedDB, asynchronous startup, migration, `.exe` check.
5. Measure and fix the rest (section 6).
6. Final check on both profiles, README and tutorial text if they mention 300.

#### Decisions

From the user (2026-12-17 and 2026-12-20): keep JavaScript and fix how the code works; this project before maps-and-timeline; remove the cap entirely; slower map generation is acceptable; approach A; a loading screen where needed; autosave by time instead of on every change (every X minutes, 1 minute minimum, adjustable in options up to 60 minutes, only when there are changes to save); no write when the page closes (the unsaved-changes warning is enough); an option to disable the autosave; **(2026-12-20, after testing a 500-character fully connected role) the size of a map node no longer grows with its number of relations: every node has the same fixed radius and the relations are shown only by the lines** (before: `16 + 3·√degree`, which made a role with hundreds of relations per character unreadable). This changes the look of existing maps too, on purpose.

**my call** (the user approved the design as a whole; these are details to check while reading):

- Undo entries recorded by the model primitives.
- Slices instead of a Web Worker; Barnes–Hut only above 300 nodes.
- IndexedDB with the timed autosave described above; the choice list (Desactivado, 1, 2, 5, 10, 15, 30, 60 minutes), the `friends:settings` key and the Opciones dialog; keep the `localStorage` copy.
- Loading screen threshold of about 300 ms and the list of operations that use it.
- Test profiles (1000 dense, 5000 sparse) and the criterion "no freeze longer than about 1 s".
- File format unchanged here, even if v1 files get very large at 5000 characters.

#### Left to the builder

Exact shape of the undo entries and of the IndexedDB records; the slice size and Barnes–Hut accuracy parameter; the look of the loading screen; benchmark script structure; whether a given measurement needs a fix.

#### Status

Written 2026-12-20 from the conversation and approved by the user. The autosave section was revised on 2026-12-20 at the user's request (timed autosave, Opciones dialog, option to disable, no write on close). All six phases built and approved by the user; the plan was closed on 2026-12-21 (the node size became fixed on 2026-12-20 at the user's request; the new `.exe` was built on 2026-12-21 and is checked by the user's own use). Progress and numbers: `docs/progress.md`; tasks: `docs/superpowers/plans/2026-12-20-optimization-implementation.md`.

<a id="2026-12-19-missions-design"></a>

*Originally `docs/superpowers/specs/2026-12-19-missions-design.md`.*

### Friends: missions — design

**Superseded by `2026-12-23-missions-design.md`; kept as history.**

Date: 2026-12-19. Third project. Requires `2026-12-17-optimization-design.md` and `2026-12-17-maps-timeline-design.md` to be done first, since missions use zones, positions per scene, the timeline and character properties. The implementation plan is not written yet: write it under `docs/superpowers/plans/` and agree it with the user before any code.

**Needs review before planning (noted 2026-12-22):** this draft assumes changes that carry from one scene to the next. The agreed timeline has independent scenes (`2026-12-22-timeline-design.md`), so a development that lasts several scenes and the mission state per scene must be designed again with the user. Also out of date since physical maps were built: the file format is version 5, not 2 (fog and drawings were added), and the geometry lives in `src/map/geometry.js`, not `src/model/places.js`.

#### Intent

The relation system was born in a narrative role without dice; the mission idea comes from a role that uses dice. Missions must serve both. A mission is a pending task tied to a place on a physical map. The app organizes the information; **the game master always decides**. Nothing is automated: no dice are rolled by the app, no success chance is computed, nothing is approved or failed on its own.

#### Goals

##### The mission

Each role has its own missions. A mission has:

- Name and description.
- A **target zone** on one of the role's physical maps: an existing zone, or one drawn for the mission with the same tools (polygon, rectangle/circle, pin).
- **Maximum participants**: a number, or empty for no limit.
- **Development length** in scenes: how long the participants stay in the place.
- **Evaluation mode**, chosen when creating it: "sin dados" or "con dados" (shows a field to write the roll). The app never rolls.
- **Required attributes** and **bonus attributes** (see below).
- A **secret** checkbox: when on, the mission card does not show the bonus attributes; they appear only during evaluation.

##### Attributes

Both kinds are conditions on the character's existing properties (key and value), for example "Fuerza ≥ 3" (number) or "Tribu = Fianna" (text).

- Keys are compared without case, and are picked from a list of the keys already used in the role, to avoid typos.
- **Required attributes are informative, not blocking.** The app shows who meets them; the master can still let anyone take part (three level-1 nurses may try a mission that asks for Medicina 4).
- **Bonus attributes** are only shown. For a team, each bonus attribute appears once (not repeated per character) with the values of the characters who have it, for example "Sigilo: Ana 3, Luis 2, Bea 1".
- No percentages, no cap, no computed totals.

##### Phases

Names chosen: **Asignación → Desarrollo → Desenlace**.

1. **Asignación**: a character arrives in the target zone (the app detects it from its position in that scene), or the master assigns it, and the app places it in the zone in the next scene as a normal timeline change. A group arriving counts as all its members.
2. **Desarrollo**, two steps:
   - **Candidates**: the app lists the characters in the zone or assigned, marking for each which required attributes it meets and which it does not, and which bonus attributes it has. The master moves who goes on to the next step. If the maximum participants is passed, the app warns but does not block.
   - **Evaluation**: shows the team's bonus attributes (once each, with values). With "con dados", the master writes the roll by hand ("1d100 → 37", "4 éxitos") and it is recorded. The master then approves or fails freely, whatever the roll says, or decides without rolling.
   - Participants stay fixed in the place during the development length.
3. **Desenlace**: the mission is recorded as **cumplida** or **fallida**, with the roll (if any) and a note. In the next scene the participants are free to move. Consequences (statuses, relations, positions) are handled by the master by hand.

##### Timeline

- Mission state (pending, in development, cumplida, fallida), participants, roll and note are timeline changes, so moving the slider shows each mission as it was.
- "Ver cambios" also highlights missions that changed phase in the current scene.

#### Non-goals

- No dice rolling, success percentages, bonus math or automatic approval.
- No automatic consequences of success or failure.
- No blocking by required attributes.

#### Data model

**my call:** missions live in the role (`role.missions`), with their definition (name, description, map, zone, maximum, length, mode, secret, required and bonus conditions) at role level, and their progress (phase, assigned, candidates, participants, roll, result, note) stored as timeline changes of a new kind `mission`. Condition evaluation (does a character meet "Fuerza ≥ 3"; which bonus attributes a team has) is a pure function with tests. Mission zones reuse the zone geometry of `src/model/places.js`.

#### File format

**my call:** a new field `misiones` in a new file version (version 2 is already what the timeline writes, without maps or missions). Older files keep loading with no missions.

#### Code structure

```
src/model/missions.js   definitions, conditions, phases, team bonus list
src/ui/missions.js      mission list and editor, candidates and evaluation views
src/ui/places.js        draws mission zones with their own style; click on a zone opens the mission
tests/missions.test.js
```

Names may change in the plan; keep the split between pure logic and UI.

#### Decisions

From the user (2026-12-19): everything under Goals and Non-goals, including the phase names, informative required attributes, the secret checkbox, no percentages, and the master's free decision.

**my call** (to confirm with the user): data model, file format field, code structure.

#### Open questions

1. **Deadline**: besides the development length, can a mission expire (for example "before scene X") and then be marked as fallida, or does the master close it by hand?
2. Besides properties, should conditions also allow **statuses** ("no Herido") or **relations** ("relación con X ≥ 5")?
3. Can a character take part in two missions in development at the same time? Proposal: no, since it is fixed in one place.
4. Can the master move a character during its development length (for example, it flees)? Proposal: yes, with a warning that it leaves the mission.
5. Where are missions listed: a "Misiones" tab in the left panel, on the map, or both?

#### Status

Draft from the conversation of 2026-12-19. Waiting for the user's answers to the open questions and approval.

<a id="2026-12-21-search-locate-design"></a>

*Originally `docs/superpowers/specs/2026-12-21-search-locate-design.md`.*

### Search, locate and accessibility: design

Requested by the user on 2026-12-21; design approved the same day. Builds on `2026-12-15-friends-design.md`.

#### Intent

With hundreds or thousands of characters it is hard to find one: in the list, and above all on the map after "Generar mapa" repositions everything. The user wants to (1) find where a character is on the map, (2) search characters by name or by property ("edad", "magia") with the matches lit up in the list and on the map, and (3) know the app is usable with a keyboard and a screen reader.

#### Goals

- **Locate:** right click on a character in the list gives "Localizar en el mapa": the map centers and zooms on the node and the node pulses briefly. A "Localizar" button in the character editor does the same for keyboard users.
- **Search bar** above the tabs (visible with the list and with the map), one text box.
- **Accessibility audit** against WCAG 2.2 AA: keyboard, focus, screen reader names, contrast, motion; a short report, then fix what is clear and cheap.

#### Search rules (user decisions, 2026-12-21, extended with relations 2026-12-22)

- Case and accent insensitive. The query is split on spaces and `:`; each piece is a word.
- **Characters:** a character matches when every word appears (as a substring) in `name`, or in `name + key + value` of one single property. `edad 30`, `edad: 30` and `Ana edad 30` find "edad" with "30" in the same property; "30" also finds 130 (accepted).
- **Relations:** a whole word of a relation type used in the list searches relations (types are split on spaces and punctuation; "de", "del", "con" and the type's own short words are then ignored). Gender and plural endings are ignored (`amigos` finds `amigas`, `rival` finds `rivales`). Words shorter than 3 letters are never type words.
- A number from -10 to 10 right after a type word is the exact value (`amigos 5`). The other words say whose: at least one of the two characters matches them (`Ana enemigos`, `magia amigos`).
- A query that is only a number from -10 to 10 (`-3`) finds characters as above and also relations with that value.
- A relation matches in either direction. The matches are then both characters of each matching relation.
- A name or property equal to a relation type is read as a relation (accepted limit).
- An empty query is no filter.
- Counter "12 de 400"; Esc clears; Enter moves the map to the next match.
- **List:** only the matches are shown. Adding a character clears the search.
- **Map:** while a search is active everything that does not match stays dimmed: non-matching characters and every line that is not a matching relation, even after clicking a character (its value and type labels show only on matching lines). Matches get a ring and show their name below the usual zoom, up to 50 matches. Without a search the map looks as before. The matrix is not filtered.
- Locating a character outside the filter centers and pulses it without lifting the filter. A hidden character is listed but not on the map.
- On very large roles the search waits briefly for the typing to stop.
- The search state is not saved and not part of undo or the autosave.

#### Non-goals and anti-goals

- No fuzzy search, no saved searches, no matrix filtering, no new file fields.
- Anti-goal: the search must not freeze the page at 2500 characters (it must feel instant); no write to the role or the autosave.

#### Constraints

- Zero runtime dependencies; vanilla JS; UI text in Spanish; code and docs in English.
- The 300-or-fewer layout stays identical; the map model rebuild must not run on every keystroke (the search only changes drawing).
- Right click must work in the browser; in the `.exe` the page's `contextmenu` event must still arrive although the native menu is suppressed for non-editable targets (the user checks it; the button is the fallback).

#### Approaches

One sensible way: a pure matcher module plus a small search state shared by the list and the map, both redraw from it. A matching engine inside the map or a precomputed index were rejected: the matcher is cheap (about 2500 characters times a few properties per keystroke) and an index adds code with no need.

#### Left to the builder

Exact look of the menu, the ring and the pulse; debounce (if any); how the viewport animates to the node; wording of the report.

#### Status

Approved by the user on 2026-12-21. Plan: `docs/superpowers/plans/2026-12-21-search-locate-implementation.md`.

<a id="2026-12-22-maps-design"></a>

*Originally `docs/superpowers/specs/2026-12-22-maps-design.md`.*

### Physical maps: design (delivery 2 of 3)

Brainstormed with the user and checked by an independent reviewer on 2026-12-22. **Approved by the user on 2026-12-22.** It details delivery 2 of `2026-12-17-maps-timeline-design.md` and builds on `2026-12-22-timeline-design.md`; where they differ, this one wins. Plan: `../plans/2026-12-22-maps-implementation.md`; built and merged into `master` (state in `../../progress.md`).

Items marked **(call)** were filled in by the designer, not asked for.

#### Intent

The user, a tabletop game master, wants to see **where** the characters are in each scene, on simple 2D maps seen from above, using the same characters and timeline as the relation map.

#### Goals

##### Screen

- Tabs "Relaciones" and "Mapas" over the right area. The left panel stays as it is.
- A role has several named maps. The "Mapas" tab chooses one and has controls for its layers and places.
- The scene bar works as today: the map shows the scene on screen.
- "Exportar PNG" exports what is on screen, relation map or physical map.

##### Maps and layers

- The list of maps is common to all scenes; the **content of each map belongs to each scene**. Deleting a map removes it from every scene, after a confirmation.
- A map has layers, each one a level. A layer can be shown, faded or hidden, and work goes to the active layer. Places and characters follow their layer's visibility. These are view settings: they stay when the scene changes. **(call)** Layers are content, so each scene has its own: adding, renaming, deleting and moving them up or down changes only the scene on screen. Only shown, faded, hidden and the active layer are common to all scenes (matched by layer id, saved with the role, no undo step).
- Deleting a layer leaves the characters and groups on it **unplaced**, after a confirmation that says how many (user, 2026-12-22). Deleting a map does the same. **(call)** The last layer of a map cannot be deleted.
- A layer's background is an optional PNG of up to 20 MB, reduced automatically to 4096 px per side. No drawing tools in this delivery.
- Changed with the user after the Phase 1 measurements: the reduced image is kept as WebP (quality 0.9, **(call)**) when that weighs less than PNG, and the backgrounds a list uses may add up to 300 MB; adding one beyond that is refused. Without this a list with many large backgrounds could not be saved to a file.
- **(call)** The map area has no fixed size. A background sits at the origin at its reduced size, so layers align at the top left corner.

##### Places

- Polygon (click point by point, close), rectangle or circle (drag), and pin (a named point). Name and color.
- They can be moved, renamed, reshaped, recolored and deleted, and are stored as shapes.
- Nesting comes from geometry: a place inside another belongs to it; when places overlap the smallest wins.
- **(call)** Moving or reshaping a place does not move the characters in it; their location is worked out again.

##### Characters

- Placed by dragging from the list; removed with right click, "Quitar del mapa". In one scene a character is in one place (a map, a layer, a point) or nowhere, and is then not shown.
- Drawn as a circle with color and name, with status symbols; a dead one in gray with ✝.
- The app labels where each one is ("ubicación: taberna", pins included). **(call)** Only places of the character's own layer count, and outside every place it keeps its free position.
- Dropped in a zone, it takes the next free cell of a grid fitted to the zone. A full zone shows a counter ("Sala (40)") that opens the list.
- Each map has its own list of hidden characters; a view setting. The existing checkbox in the character list stays **only for the relation map** and does not affect physical maps (user, 2026-12-22).

##### Relations on a map

- Colored as on the relation map, between characters of visible layers only.
- Clicking a character offers "Ver relaciones" (only its lines) and "Iniciar grupo". Checkbox "Ver todas las relaciones". Per character checkbox "Mostrar siempre sus relaciones". All are view settings.
- A character inside a group or behind a full zone's counter has **no lines**; search and "Localizar" highlight the group or counter and open its list (user, 2026-12-22). **(call)** "Ver cambios" highlights it the same way, without opening it.

##### Groups

- One circle standing for several characters, with name and count ("Guardias (12)"). Members are added by dragging onto it or from a list, and can be taken out. Moving it moves everyone; pressing it shows the members.
- A character is in at most one group. Groups exist only on physical maps, belong to the scene, and are only a way to move people together.
- **(call)** A group is in one layer; a member added from elsewhere comes to it. A member taken out stays beside the group. A group with no members disappears.

##### Apply to following scenes

- Runs only on request, from a button on what is selected: **one place, one layer (background and places) or a whole map**. It touches only the scenes after the one on screen. It never moves characters or groups; the one exception is that removing a layer there leaves those on it unplaced, and the question says how many.
- A later scene that lacks the element gets it. One that has a different version, or had it deleted, is **asked about**: overwrite or keep, with "do the same for the rest". Elements of a layer or map that exist only in the later scene are asked about the same way (keep or delete).
- **(call)** So that a deliberate deletion is not undone silently, a scene remembers what was deleted in it, and copies of the scene keep that memory.
- **(call)** Deleting a place offers "Borrar también en las escenas siguientes". Identical copies are deleted; changed ones are asked about (keep or delete).
- **(call)** Elements are matched across scenes by id, not by name. Applying a place to a scene without its layer creates the layer (name, no background); if the layer was deleted there, it asks first.
- **(call)** One question per conflict; "do the same for the rest" covers only the same kind, so overwriting never turns into deleting. Cancelling aborts the whole apply.
- One apply is one undo step.

##### Scenes, search, changes

- "Nueva" and "Duplicar" copy the maps and positions; moving or deleting a scene affects no other. Editing changes only the scene on screen.
- Search highlights characters on physical maps too. **(call)** The active tab decides what "Localizar" and Enter in the search box do: on "Relaciones", as today; on "Mapas", they switch to the character's map and layer and centre on it, or say that it is not placed.
- **(call)** "Exportar PNG" on a map exports the whole current map, not only the window, respecting hidden layers and characters.
- "Ver cambios" also highlights characters that moved or changed status on the maps, with its choice in Opciones.

##### Data, example, help

- Existing roles load unchanged, with no maps.
- The example role gets a map with places, characters and a move between scenes. Tutorial and README explain maps.

#### Non-goals and anti-goals

- No drawing tools, fog of war or player view (delivery 3). No missions.
- No 3D, no recognition of images, no groups on the relation map, no permanent groups, no phone layout.
- Anti-goals: an edit in one scene changing another without "Aplicar"; losing data during the upgrade; images copied once per scene.

#### Constraints

- `CLAUDE.md`: zero runtime dependencies, single `index.html` that works from `file://`, Spanish UI, English code and docs, no extra features without asking.
- Keyboard and screen reader access, light and dark themes, pointer events only. **(call)** Everything done by dragging or drawing also works by keyboard ("Poner en…" for characters, arrow keys to move and draw).
- Ordinary campaigns (about 100 characters, 150 scenes): switching scenes stays under 100 ms, maps included **(call)**. Long operations use the loading screen.

#### What changes in existing behavior

- **Screen:** the two tabs, the "Mapas" view, location in the character list or editor, a new "Ver cambios" option.
- **"Exportar PNG", search and "Localizar":** extended to physical maps as above.
- **File format:** a new version number, with images stored once inside the file. Versions 1 and 2 keep loading; older builds refuse the new one. Without the new number the delivery 1 build would open the file and drop the maps on the next save.
- **Autosave (authorized 2026-12-22):** a new place for images, so they are written only when added or changed. Interval and rules stay. Existing records are not rewritten destructively; a build from before cannot open the upgraded autosave **(call)**.
- **Undo:** also covers map edits and "Aplicar".
- **Deleting a character** also removes it from every scene's maps and groups.

#### Approaches

- **A (chosen by the user):** each scene has its own version of each map; identical ones share data until one is edited, as relation tables do today. Images are stored once and referred to. Proven and safe; editing one place stores another copy of that map's places.
- **B:** a base map plus differences per scene. Smallest, but much more logic, and a fault in the base reaches every scene.
- **C:** each place stored once with the scenes it appears in. "Aplicar" would be nearly instant, but it works unlike the rest of the app and every scene action would have to visit every place.

#### Phases

Stop after each one for the user's review and log it in `docs/progress.md`.

1. Model, geometry, file format and image storage (no screen), then **measure** with large backgrounds and 150 scenes: memory, file size, save, load, autosave write and switch times. Report before building the screen.
2. "Mapas" tab, maps, layers, backgrounds.
3. Places.
4. Characters on maps, location, search and "Localizar".
5. Relations and groups.
6. "Aplicar a las escenas siguientes".
7. "Ver cambios", PNG export, example, tutorial, README, final review.

#### Left to the builder

In-memory and database layout, field names (Spanish, like the existing ones), geometry helpers, look of controls and highlights, the list of a full zone or group.

#### Changes after the design (approved by the user, 2026-12-23)

- With nothing selected, the arrows move the view.
- Group circles and zone counters also say how many of theirs the map hides.

<a id="2026-12-22-timeline-design"></a>

*Originally `docs/superpowers/specs/2026-12-22-timeline-design.md`.*

### Timeline and character statuses: design (delivery 1 of 3)

Approved by the user on 2026-12-22. It details delivery 1 of `2026-12-17-maps-timeline-design.md`; where they differ, this one wins. Deliveries 2 (maps) and 3 (drawing, fog, player view) are planned later, in a new session.

#### Intent

The user is a tabletop game master with a campaign of over a month of game time (30 or more scenes, more when a day is split into morning, night, dream world and so on). They want to see **how characters and their relations stand at each moment**, move through those moments, and reorder them, without any risk of conflicts or corrupted data.

#### Goals

##### Scenes

- One timeline per role: an ordered list of scenes, each with a name and a free label ("Día 1 mañana").
- **Each scene is a complete, independent page.** An edit changes only the scene on screen; nothing carries over to any other scene.
- **Nueva:** copies the last scene, appends the copy at the end and shows it (advance the story).
- **Duplicar:** copies the scene on screen and places the copy right after it (insert in between).
- **Mover:** the scene takes its whole content to its new place; no other scene changes. Like moving a page of a book; the order is the master's responsibility.
- **Borrar** (with confirmation) and **Renombrar** (name and label). The last remaining scene cannot be deleted.
- A scene holds in this delivery: relations (value and type) and each character's statuses.
- Common to all scenes: characters (name, color, properties), the visibility checkbox, status definitions, and the node positions of the relation map. Adding a character adds it to every scene (without relations); deleting one removes it from every scene.

##### Screen

- A bar at the bottom of every screen: previous and next buttons, a slider, the name of the current scene, the **Ver cambios** toggle and an **Escenas** button that opens the scene list with its actions.
- The matrix, the relation map, the character list and the search all show the scene on screen.
- The relation map keeps its nodes still when the scene changes; only lines and statuses change. "Generar mapa" lays out with the relations of the scene on screen, and the positions apply to all scenes.
- Everything is reachable by keyboard and labelled for screen readers, in light and dark themes, UI text in Spanish.

##### Statuses

- Each role has its own list of statuses: name, color and a short symbol (emoji or letter), for example "Herido 🩹".
- A status is set or removed for a character in the scene on screen. A character can have several; their symbols show side by side by the name in the matrix and the relation map (**my call:** also in the character list).
- **"Muerto"** exists in every role and also draws the character in gray with ✝. Dead characters keep their relations, which can still be edited.
- **my call:** statuses are set in the character editor; the list of statuses is edited in a small dialog opened from there. Deleting a status definition removes it from every scene, after a confirmation.

##### Ver cambios

- Highlights what differs between the scene on screen and the one before it in the current order (nothing on the first): matrix cells, relation-map lines and characters whose statuses changed.
- The user chooses what is highlighted in each view. **my call:** as a section of the existing Opciones dialog; a removed relation shows as a faint marked line.

##### Existing data, example, help

- An existing role becomes a timeline with one scene holding its matrix.
- The example role gets a few scenes and statuses (its physical map comes with delivery 2).
- Tutorial and README explain scenes and statuses.

#### Non-goals and anti-goals

- No automatic propagation between scenes (no "apply to following scenes" in this delivery).
- No physical maps, groups, drawing, fog or player view (deliveries 2 and 3). No missions.
- No searching by status, no statuses in CSV, no status lists shared between roles, no phone layout.
- Anti-goal: an edit, move or delete in one scene changing another one; losing data during the upgrade.

#### Constraints

- `CLAUDE.md`: zero runtime dependencies, single `index.html` that works from `file://`, Spanish UI, English code and docs, no overengineering, no extra features without asking.
- **Do not change already implemented, approved behavior without the user's authorization.** The changes listed below are the ones this design needs.
- Version 1 files keep loading. No character or scene limit is imposed.
- Ordinary campaigns (up to about 100 characters and 150 scenes): switching scenes feels immediate (under 100 ms). Long operations use the existing loading screen.

#### What changes in existing behavior

- **Autosave (authorized 2026-12-22):** each scene is stored separately and only changed scenes are written. This upgrades the IndexedDB database; the old records are kept until the new ones are written and read back. A build from before this delivery cannot open the upgraded autosave.
- **File format:** version 2 of `matriz-relaciones`: scenes, sparse relations, status definitions, unchanged relation tables not repeated. Version 1 still loads. Older builds refuse version 2 files.
- **Undo:** one history per role covering scene edits and scene actions; undoing an edit made in another scene shows that scene. **my call.**
- **Screen:** the bottom bar, status symbols in matrix, map and list, the status section of the character editor, a new section in Opciones. The PNG export shows the scene on screen with its statuses.

#### Approaches

- **A (chosen by the user):** every scene is its own complete copy; the scene on screen behaves like today's role, so matrix, map, search and undo barely change; unchanged tables are shared to save space. Simplest and hardest to corrupt; large with many characters times many scenes.
- **B (fallback):** a common base plus differences per scene. Small, but more logic, and a fault in the base reaches every scene.
- **C (rejected):** relations shared row by row. Rewrites how the whole app keeps relations.

Estimates with A and relations changing in every one of 150 scenes: about 10 MB for 50 fully related characters, 25 MB for 300 characters with 20 relations each, 85 MB for 1000 with 20 (heavy to save and load).

#### Suggested phases

Follow the project protocol: stop after each phase for the user's review and log it in `docs/progress.md`.

1. Scene model and file format v2 (no screen), then **measure** with a generated campaign of 300 characters (about 20 relations each) and 150 scenes: memory, file size, save, load and switch times. Report the numbers to the user before building the screen; if they are bad, discuss B.
2. Autosave per scene and the upgrade of stored data.
3. Bottom bar, scene list and actions; views follow the scene; undo.
4. Statuses and "Muerto".
5. Ver cambios, example, tutorial, README, final review.

#### Left to the builder

In-memory shape of scenes and how sharing is done (an edit must never leak into another scene: test it), database layout, version 2 field names (Spanish, like the existing ones), look of the bar, the list and the highlights, how moving is offered in the list (it must work by keyboard).

#### Status

Builder check passed; approved by the user on 2026-12-22. Plan: `docs/superpowers/plans/2026-12-22-timeline-implementation.md`. Built; its state and known limits are in `docs/progress.md`.

<a id="2026-12-23-drawing-design"></a>

*Originally `docs/superpowers/specs/2026-12-23-drawing-design.md`.*

### Drawing tools: design (delivery 3, second part)

Brainstormed with the user on 2026-12-23. **Approved by the user on 2026-12-23.** Plan: `../plans/2026-12-23-drawing-implementation.md`. It details the drawing tools of `2026-12-17-maps-timeline-design.md` and builds on `2026-12-22-maps-design.md` and `2026-12-23-fog-design.md`; where they differ, this one wins.

Items marked **(call)** were filled in by the designer, not asked for.

#### Intent

The master wants to make a whole map by hand inside the app, layer by layer, without any other program. Drawing is preparation: it happens before the session, and the players only see the result. While drawing, the pointer only draws; leaving must give back everything else at once.

#### Goals

##### Drawing mode

- A button **"Dibujar"** on the maps tab, next to "Niebla", swaps the place and relation bars for the drawing bar. **"Listo"** or Esc leaves. **(call)** Esc first drops a shape, text or selection in progress; the next one leaves. "Dibujar" and "Niebla" are never on together.
- While it is on, the pointer acts only on the drawing: characters, groups and places are not moved, selected or edited. The tabs, the map chooser, "Capas", zoom and the scene bar keep working.
- The bar: the tools, color, width, "Relleno", "Cuadrícula", the layer's background color, a chooser of the active layer, and "Listo".
- **(call)** Going to the relation tab or to the player view leaves the mode. Entering again keeps the last tool, color, width and fill, until the app is closed.
- **(call)** A "Mover" tool drags the view, as in the fog bar.

##### Tools

All act on the active layer.

- **Brush** (freehand), **line**, **rectangle**, **circle** and **polygon**, with a color and a width. Rectangle, circle and polygon are outlined or filled.
- **Text:** click, type, confirm. **(call)** A few sizes; to change the words, delete it and write it again.
- **Eraser**, of adjustable width: it rubs out what it passes over, like on paper (user). It reaches only the drawing: never the background color, the background image, places, characters or fog. **(call)** What is rubbed out belongs to what was there: moving an element keeps its gaps, and later strokes are not affected.
- **Select:** click a stroke, shape or text to move it or delete it whole. **(call)** No resizing or recoloring.
- **Background color** of the layer, or **"Sin fondo"** (user), the default: with no color and no image the layer is transparent, and its lines lie over the layers below. **(call)** A color covers the whole layer however far it extends, so it hides the layers below; a map has no fixed size.
- **Guide grid**, optional. **(call)** A help while drawing only: no snapping, not saved with the list, not shown to players, not exported.
- Each stroke, shape, text, erase, move, delete and background change is one undo step, in the same history as the rest (button and Ctrl+Z).
- Everything also works by keyboard, as places and fog do. Pointer events only.
- **(call)** A hidden layer cannot be drawn on; a message says so.

##### Layers, scenes, apply

- Each layer has its own drawing, shown, faded or hidden with the layer. From the bottom: background color, background image, drawing, places. Characters are above, as today; fog covers the drawing like the rest of the layer.
- The drawing belongs to the scene. A new or duplicated scene starts with the drawing of the scene it copies. Editing changes only the scene on screen.
- "Aplicar capa / mapa a las siguientes" take the drawing and the background color along. **(call)** A layer's drawing is one thing for this: a scene without it gets it; a scene with a different one is asked about, once, to overwrite or keep. No new button.
- Deleting a layer or a map deletes its drawing; undo restores it.

##### Seeing and exporting

- The player view shows the drawing and background color of visible layers, under the same fog. No drawing tools there.
- "Exportar PNG" and "Ajustar" take the drawing into account.
- **(call)** Colors are drawn as chosen, in both themes. The default ink is a middle tone that reads on light and dark.

#### Non-goals

Textures, object stamps, editable curves, flood fill (from the draft). Drawing during play or in the player view. "Oculto para jugadores" on drawings (fog covers secrets). Recognizing what is drawn: the app still learns where a character is only from places. No phone layout.

#### Anti-goals

- A click while drawing moving a character or a place.
- A drawing lost by saving, loading, applying or opening a file.
- Anything under fog showing in the player view.

#### Constraints

- `CLAUDE.md`: zero runtime dependencies, one `index.html` that works from `file://`, Spanish UI, English code and docs, no extra features.
- **Do not change approved behavior without the user's authorization.** What this changes: a new button and bar on the maps tab; "Aplicar capa / mapa" also carry drawings; export and "Ajustar" count them; a new file version and autosave version, which older builds cannot open. Files of versions 1 to 4 and the current autosave keep loading.
- Switching scenes under 100 ms with about 100 characters and 150 scenes; moving the map stays fluid on a heavily drawn layer.
- The file and the autosave do not repeat a drawing that has not changed between scenes.

#### Approaches

Screen (chosen by the user):

- **A (chosen): a drawing mode like "Niebla".** Clear about what the pointer does and takes no room from the map; one click to get back.
- **B: all tools always visible.** No entering or leaving, but the bars would leave the map very small.
- **C: a floating palette.** Quick to switch, but covers part of the map and fits color and width badly.

Storage **(call)**:

- **A (chosen): the list of what was drawn**, replayed to paint it, as fog is. Small, sharp at any zoom, needed to select and move things. Risk: a very busy layer paints slowly; measure first and cache the painted layer.
- **B: a picture per layer and scene.** Constant speed, but heavy with many scenes, and nothing can be selected afterwards.

#### Phases

Stop after each for the user's review and log it in `docs/progress.md`.

1. Model, file, autosave and painting cache (no screen), then **measure** a heavily drawn campaign.
2. Drawing mode: brush, line, shapes, eraser, background color, undo; shown in the player view and the export.
3. Select, text and grid.
4. "Aplicar … a las siguientes".
5. Example, tutorial, README, final review.

#### Left to the builder

How actions are kept and strokes simplified; the colors, widths and text sizes offered; the look of the bar and of the selection.

<a id="2026-12-23-fog-design"></a>

*Originally `docs/superpowers/specs/2026-12-23-fog-design.md`.*

### Fog of war and player view: design (delivery 3, first part)

Brainstormed with the user on 2026-12-23 and checked by an independent reviewer. **Approved by the user on 2026-12-23.** It details the fog and player view of `2026-12-17-maps-timeline-design.md` and builds on `2026-12-22-maps-design.md`; where they differ, this one wins. Drawing tools, the other part of delivery 3, get their own design afterwards.

Items marked **(call)** were filled in by the designer, not asked for.

#### Intent

The user is usually the game master of a tabletop RPG, and the players look at the master's screen at times. The master wants to show a physical map without giving away what the characters have not found yet: cover it, uncover it as they explore, and switch to a view that is safe to show.

#### Goals

##### Fog

- A separate cover per layer of each map, independent of the layer's background and places. It belongs to the scene.
- A layer starts **uncovered**: existing maps look the same until the master covers them.
- Three ways to remove fog: an eraser brush of adjustable size, a rectangle or a polygon, and one click on a place to reveal its area. **(call)** A pin has no area: it reveals a circle of 100 map units around it.
- The same tools put fog back. "Cubrir todo" and "Destapar todo" act on the active layer.
- **(call)** "Cubrir todo" covers the whole layer however far it extends, not only its background: a map has no fixed size.
- Where a layer is covered, its fog hides that layer and everything under it; layers above are drawn over the fog (user). To show a lower floor, the master uncovers or hides the one above. Hidden layers put no fog. **(call)** A faded layer's fog is as opaque as any other.
- The master sees fog as a translucent shade and everything under it. In the player view it is opaque.
- Each brush stroke, shape, click or "todo" button is one undo step.
- Everything also works by keyboard, as drawing places does (arrows and Enter). Pointer events only.
- A new scene, and a duplicated one, start with the fog of the scene they copy.

##### Applying to later scenes

- Fog is applied only on request, to **one layer or a whole map**, and only to the scenes after the one on screen.
- It **adds** what is uncovered here to what is uncovered there; it never covers anything again.
- A layer with no fog here is skipped: applying never uncovers a whole layer elsewhere by accident (user).
- **(call)** It never asks, since no cover is removed beyond what was uncovered here; one apply is one undo step.
- **(call)** "Aplicar mapa/capa/lugar a las siguientes" keeps doing what it does today and does not touch fog.

##### Player view

- A button on the maps tab. It hides the master's panels and shows the current map with opaque fog. It is left with a button or Esc. It is never saved: the app always opens in the master's view.
- In it the master can move and zoom the map, change map and scene, choose the layer the fog tools act on, show or hide layers (saved, as in "Capas"), and uncover or cover fog. Characters, groups and places cannot be edited.
- "Deshacer" there, Ctrl+Z included, reverts only the fog changes made since the view was entered (user). It never reaches earlier edits, and layer visibility is not part of it.
- **(call)** "Exportar PNG" is not offered in the player view. In the master's view it exports as today, without fog.
- **(call)** Its bar shows no character or place names and no scene names or labels: scenes are changed with previous and next only. Map and layer names are shown, since they are needed to choose.
- Shown, only where not covered (by their own layer or one above): backgrounds and places of visible layers, place names, characters (circle and name), groups, zone counters, statuses.
- **(call)** A character or group is shown if the point where it stands is uncovered. A place is clipped by the fog, name included.
- Never shown: the panels, the matrix, character properties, "Ver cambios" rings, search highlights, selection.
- Relations: only with the checkbox **"Mostrar relaciones a los jugadores"** (**(call)** off every time the view is entered; never saved), then only those the map already draws with "Ver todas las relaciones" or "Mostrar siempre sus relaciones", and never to or from someone the players cannot see. **(call)** The lines of the character selected with "Ver relaciones" are not shown.
- **(call)** Groups and zone counters count only the members the players can see, and do not say that there are others. A group shows its name while at least one member is visible; to hide it, hide them all.
- **(call)** Whether a zone shows a counter is decided as in the master's view; the counter appears if its own point is uncovered and counts only visible members.
- **(call)** Characters hidden with the map's "Ocultar personajes" are not shown here either.

##### "Oculto para jugadores"

- A checkbox on each place, character and status; it belongs to the scene. The master still sees them, faded.
- **(call)** On a status it applies to that status of that character. A hidden "Muerto" shows the character to players as alive.
- **(call)** A hidden character is hidden on every map in that scene.
- **(call)** Hiding a place hides its shape and name, not the characters in it. A counter of a hidden place shows only the number.
- **(call)** "Aplicar … a las siguientes" takes the mark along with a place it adds or overwrites. A difference in the mark alone is not a conflict, and scenes that already have the place keep their own. Characters and statuses are marked scene by scene.
- **(call)** It affects the player view only, never the relation map, the matrix or the list.

#### Non-goals

No drawing tools (next design). No second window or separate screen for players. No automatic uncovering when a character moves. No line of sight or light. No fog on the relation map. No phone layout.

#### Anti-goals

- Anything covered or marked hidden appearing in the player view, even for one frame while switching.
- Fog or secrets lost by saving, loading, or opening a file.

#### Constraints

- `CLAUDE.md` rules: zero runtime dependencies, one `index.html` that works from `file://`, Spanish UI, English code and docs, no extra features.
- **Do not change approved behavior without the user's authorization**: the plan lists what it modifies.
- Never lose user data: files of versions 1 to 3 and the current autosave keep loading. A build without fog must not silently drop it from a file or an autosave, so this takes a new file version, as maps did.
- Switching scenes under 100 ms with about 100 characters and 150 scenes; moving the map stays fluid on a heavily explored layer.
- The file and the autosave do not repeat fog that has not changed between scenes.

#### Approaches (chosen 2026-12-23)

- **A (chosen): fog as the list of what was done** (cover or reveal, with its shape or stroke), replayed to draw it. Very small, sharp at any zoom, simple to undo and to apply to other scenes. Risk: thousands of strokes on one layer could slow drawing; **measure it in the first phase, before building the screen**, and cache the drawn mask if needed.
- **B: a picture per layer and scene.** Drawing speed never changes, but it is heavy with many scenes and swells the autosave and the files.
- **C: a grid of covered cells.** Simplest and light, but stair-shaped edges that do not suit free shapes.

#### Left to the builder

How the list of actions is kept and how "adds what is uncovered" is expressed in it; how strokes are simplified; the brush sizes and colors; the layout of the player bar; the split into phases, each stopping for the user's review and logged in `docs/progress.md`.

#### Decided after the build (user, 2026-12-23)

- A layer hidden and shown again from the player view gets back the state it had ("Atenuada" stays so).
- A layer keeps its fog after being deleted, also in the file: brought back to that scene, it is never uncovered by that.
- "Exportar PNG": stays as it is, without fog. A screenshot covers the case of an image exactly as on screen.

<a id="2026-12-23-missions-design"></a>

*Originally `docs/superpowers/specs/2026-12-23-missions-design.md`.*

### Friends: missions — design

Date: 2026-12-23. Replaces the draft `2026-12-19-missions-design.md`. Status: **approved by the user**; built, checked by a second reviewer and merged into `master` (2026-12-24). Plan: `../plans/2026-12-23-missions-implementation.md`.

#### Intent

A mission is a reminder that something is pending at a place. When characters are there, the app shows who meets what it asks for, and the game master records how it ended. The app organizes; the master decides. Keep it simple: more is added only when the user asks.

#### Goals

- A mission has a name, an optional description, one place and zero or more requirements.
- It is attached to an existing place (zone or pin) of a physical map.
- It does not depend on scenes: one definition and one state for the whole list.
- It reads the characters standing in its place in the scene on screen and shows, per requirement, who meets it.
- Requirements only inform. Nothing is blocked or decided by the app.
- The master records it as "Completada" or "Fallida", with an optional note; the record keeps who was there.
- Players never see missions.

#### Non-goals

Phases, duration, moving characters, maximum participants, bonus attributes, secret missions, dice or roll field, automatic consequences, highlighting in "Ver cambios", search.

#### Behavior

**Requirements.** Each one is a property name, a condition and a value: "al menos" (numbers, `>=`; a decimal comma is accepted) or "igual a" (text). Names and text are compared ignoring case and surrounding spaces. A character meets it if any of its properties with that name does; a missing property or a non-number for "al menos" does not. A mission without requirements shows the characters with no marks. **my call:** the name field suggests the property names already used in the list and accepts new ones.

**Who is there.** **my call:** every character standing inside the place's shape, on the place's layer, in the scene on screen. Places nested inside count; group members count at the group's position; hidden characters count. A pin uses its current radius.

**On the map.** A pending mission draws "❗" on its place (faded with its layer, not drawn when the layer is hidden). Pressing it opens the mission card; with several pending missions on one place it opens the list for that place. Pressing the place elsewhere does what it does today. The mark is not drawn or clickable in "Niebla", "Dibujar" or the player view, and is not in "Exportar PNG".

**List.** A "Misiones" button on the maps tab lists every mission of the list, pending first, with its map and place, and a state. From there: open, create, edit, delete. "Lugares" also offers "Nueva misión" on each place. Creating from "Misiones" asks for map and place.

**Card.** Name, description, requirements, the characters there with a mark per requirement, a note field, and "Completada" / "Fallida".

**Closing.** Stores the result, the note and the names of the characters there at that moment (names as text, so later deletions do not change the record). Closing with nobody there is allowed. The note is also kept when the card is closed without an outcome ("Cerrar" or Esc; changed with the user on 2026-12-24). A closed mission loses its "❗", shows its record and can be reopened, which discards the result and participants and keeps the note.

**Missing place.** If the place is not in the scene on screen (deleted, or the scene never had it), the mission stays in the list as "lugar no presente", with the last known place and map names, and reads nobody. It can be closed, edited to another place or deleted. Deleting a place or a map never deletes a mission. "Aplicar … a las siguientes" keeps place ids, so it brings the mission's place back.

**Undo.** Creating, editing, deleting, closing and reopening are each one undo step.

#### Data

```
role.missions = [{ id, name, description, mapId, placeId, mapName, placeName,
                   requirements: [{ key, op: 'min' | 'equals', value }],
                   status: 'pending' | 'done' | 'failed', note, participants: [name] }]
```

- **my call:** role level, saved with the role record in the autosave (no database upgrade), with a journal entry for undo.
- File format **version 6**, new field `misiones`; maps and places are referred to as the file already refers to them. Versions 1-5 still load, with no missions. Earlier builds cannot open a version 6 file.

#### Code

```
src/model/missions.js       create, edit, delete, close, reopen; who is there; requirement checks
src/model/fileMissions.js   missions in the file
src/ui/missions.js          list, editor and card
tests/                      missions, fileMissions, storage and undo cases
```

#### Changes to what is already approved

- Maps tab: a "Misiones" button and the "❗" mark. The toolbar must not wrap or move the map at 1366 px wide.
- "Lugares" dialog: a "Nueva misión" button per place.
- File version 6.
- **my call:** the example list gets one mission, and the tutorial and README one short mention.

#### Constraints

The rules of `CLAUDE.md`: no runtime dependencies, single `index.html`, Spanish UI, English code and docs, pointer and keyboard use, user text never through `innerHTML`.

#### Approaches

- **A (chosen by the user):** the mission is attached to an existing place. No new geometry tools. Places belong to scenes, so a scene can lack the place.
- **B:** the mission has its own zone, outside scenes. Never missing, but it duplicates the drawing of places and does not follow a place that moves.

Earlier, on scenes: a state per scene and a start-plus-duration model were dropped when the user cut the link with scenes.

#### Left to the builder

Layout of the card and list, the size and position of the mark, wording of messages.

<a id="2026-12-24-interface-design"></a>

### Simpler interface: menu bar and redo (design)

2026-12-24. State: approved by the user.

#### Intent

The interface has too many buttons at the same level: two rows at the top and up to four bars over a physical map. The user wants it simpler and friendlier, easy to understand like an office program, and adds "Rehacer".

#### Goals and non-goals

- One row at the top, one row of tools over a map (plus the bars that appear with a selection or a mode).
- Every action that exists today is still reachable, by mouse and keyboard.
- Not included: new features other than redo and Ctrl+S, the organization of the left panel, the scene bar, the phone layout, a change of colors or typography.

#### Approaches

- **Menus by object** (Lista, Archivo, Mapa): short, but unfamiliar.
- **Classic menu bar** (Archivo, Editar, Ver): familiar, but mixes the list with the map.
- **Chosen by the user:** the classic bar, with each menu grouped inside by what it acts on.

#### Top row

```
Mapa de relaciones   Archivo  Editar  Ver  Mapas  Ayuda    [Guardar] [↶] [↷]    Lista: [Ejemplo ▾]
Sin guardar en archivo
```

The list selector stays visible: it says what is being worked on. "Guardar", ↶ and ↷ repeat "Guardar", "Deshacer" and "Rehacer" as quick buttons.

#### Menus

A title in small text heads each group.

| Menu | Group | Items |
| --- | --- | --- |
| Archivo | Lista | Nueva…, Renombrar…, Borrar… |
| | Copia en archivo | Cargar…, Guardar… |
| | Personajes (CSV) | Importar…, Exportar… |
| | Imagen | Exportar PNG… |
| | Aplicación | Opciones… |
| Editar | | Deshacer (Ctrl+Z), Rehacer (Ctrl+Y) |
| Ver | Zoom | Acercar, Alejar, Ajustar |
| | En los mapas | Ver todas las relaciones (tick), Ocultar personajes… |
| | Jugadores | Vista de jugadores |
| Mapas | Este mapa | Nuevo…, Renombrar…, Borrar… |
| | Contenido | Capas…, Lugares…, Misiones… |
| | Escenas | Aplicar mapa a las siguientes |
| Ayuda | | Tutorial |

- "Opciones" holds the theme (claro / oscuro; the system one is followed until chosen), autosave and "Ver cambios".
- "Borrar" items are red. What cannot be done now is shown disabled.
- "Mapas" items act on the map on screen; chosen from the "Relaciones" tab, they first show the "Mapas" tab.
- Zoom acts on the tab on screen.

#### Over the maps

- "Relaciones" tab: `Generar mapa | Reorganizar`.
- "Mapas" tab, one row: `[map ▾] | Seleccionar Polígono Rectángulo Círculo Chincheta | Niebla Dibujar`.
- "+", "−" and "Ajustar" float at the bottom right of the drawing, on both tabs.
- "Misiones" and "Vista de jugadores" stay floating at the top right.
- With a place or a character selected, its bar appears as today ("Editar lugar", "Borrar lugar", "Aplicar lugar", relations of the character). The permanent third bar disappears.
- The "Niebla" and "Dibujar" bars keep their buttons. The player view keeps its bar and hides the menu bar.

#### Save shortcut

Ctrl+S does what "Guardar" does, also while typing (the field is applied first). It does nothing with a dialog open, during a loading screen or in the player view, where its file name prompt would show the list name.

#### Left panel

Lower rows and tighter spacing, without moving anything, so the 8 characters of the example show at 1366 x 768.

#### Right click on a map

Added by the user on 2026-12-24: on the ground of a map, "Nuevo mapa…" and "Nueva capa…"; on a list without maps, "Nuevo mapa…". Only with the place tools, never in the player view.

#### Redo

- Gives back, one by one, what "Deshacer" took away, returning to the scene where it happened.
- A new edit empties it. It is emptied too by changing or deleting the list in use, like undo, and it is not saved.
- Same reach as undo: not creating, deleting or renaming lists, nor how a map is looked at.
- Ctrl+Y and Ctrl+Shift+Z, except while typing in a field or with a dialog open.
- In the player view a "Rehacer" button joins "Deshacer"; both reach only what was done there.
- How: while a step is reverted, what it overwrites is written down as the opposite step, and kept on a second stack of the same size (60).

#### Behavior of the menu bar

Click or Enter opens a menu; with one open, pointing at another title opens it. Arrows move between menus and items, Enter chooses, Esc closes and returns the focus to the title. A click outside closes. It follows the WAI-ARIA menu bar pattern. On a narrow window the titles wrap to a second line.

#### What else changes

The tutorial texts, the README and the browser checks name the new places. New tests for redo: each kind of undo step, and the random campaigns also redoing.

#### Left to the builder

Spacing, the order of the code and the look of the menus, using the existing colors.

<a id="2026-12-24-layers-panel-design"></a>

### Maps and layers panel: design

2026-12-24. Asked by the user after the simpler interface: a menu on the right side, dropdown or fixed as chosen in the settings, showing each map and its layers, with their drawing order, reordering, hiding, opacity and the related functions.

#### Why

Layers can only be seen in the "Capas" window, which covers the map. After "Nueva capa…" nothing on screen shows that it exists.

#### Goals

- See every map and its layers without leaving the map, and see the effect of each change at once.
- Reorder, hide and set the opacity of layers; reorder maps.

#### Not included

- Several maps on screen at once: one map, its layers on top of each other (user's decision).
- Hiding a whole map. Dragging with touch (the phone layout is postponed).

#### Approaches

- **A (chosen by the user):** the panel replaces the "Capas" window. One place for everything, visible next to the map; the rows must fit a narrow column.
- B: panel for viewing plus the window for the rest. Two places doing similar things.
- C: panel only to view, hide and set opacity. Smallest, but no reorganizing.

#### The panel

On the "Mapas" tab, to the right of the map. Title "Mapas y capas".

```
Mapas y capas                 [Fijar] [×]
▾ Posada del Cruce              ▲ ▼  ⋯
     ● Planta alta              👁  ⋯
       ▲ ▼   Opacidad ▮▮▮▯ 75 %
     ○ Planta baja              👁  ⋯
       ▲ ▼   Opacidad ▮▮▮▮ 100 %
     [Añadir capa]
▸ Cueva                         ▲ ▼  ⋯
[Nuevo mapa]
```

- Maps in their list order. The one on screen is marked and open; pressing a map shows it; the triangle opens or closes its layers.
- Layers from top to bottom, the top one drawn over the others. The radio marks the layer worked on; choosing a layer of another map also shows that map.
- Eye: shown or hidden. Slider: opacity from 10 % to 100 % (hiding is the eye), applied to the layer's background, drawing, places and the characters on it, as "Atenuada" does today.
- ▲ ▼ and dragging with the mouse reorder layers within their map, and maps among themselves. A layer cannot be dragged to another map.
- Layer "⋯": rename, set or change background, remove background, apply to later scenes, delete. Map "⋯": rename, delete. Same confirmations and limits as today (the only layer of a map cannot be deleted).
- Unavailable actions are shown disabled.

#### Dropdown or fixed

Chosen in "Opciones" ("Panel de capas": "Desplegable", the default, or "Fijo"), and with the "Fijar" / "Soltar" button of the panel. Remembered like the theme.

- **Desplegable:** closed until asked for; it lies over the right side of the map; "×" or Esc closes it and the focus returns to what opened it.
- **Fijo:** its own column; the map gets narrower; no "×".
- A "Capas" button at the top right of the map (by "Misiones") and "Ver" > "Panel de capas" (ticked when open) open and close it. "Mapas" > "Capas…" and "Nueva capa…" from the right click open it and leave the focus on the layer.
- Below 900 px wide it goes under the map in both modes.
- It stays usable while drawing or editing fog. The player view never shows it.

#### Data

- Opacity and hidden belong to how a map is looked at, like "Atenuada" today: the same in every scene, outside "Deshacer", saved with the list.
- "Atenuada" disappears; a layer saved as faded loads at 35 % opacity.
- The `.json` format goes to version 7. Versions 1 to 6 still load; an older app cannot open a version 7 file.
- Reordering maps is new, undoable like the other map changes. Reordering layers stays as today (per scene, undoable).
- Player view and PNG export keep respecting opacity and hidden layers. The player view's own layer checkboxes keep working.

#### Also changes

The "Capas" window is removed. Tutorial, README, `docs/project.md`, the test guide and the browser checks name the panel.

#### Left to the builder

Module split, drag implementation, sizes and styles, and how the autosave upgrades.

<a id="2026-12-26-attributes-design"></a>

*Originally `docs/superpowers/specs/2026-12-26-attributes-design.md`.*

### Attributes with colored categories - design

Date: 2026-12-26. Status: approved by the user (2026-12-26). Branch: `attributes`.

#### Intent

See at a glance on the maps how the cast divides: pick an attribute (nationality, sex, side) and every character takes the color of their category. It must work for someone who starts with an empty list.

This is part 1 of 4 of this round. Parts 2 (search autocomplete), 3 (fading long relation lines) and 4 (drawing interface) get their own design and plan.

#### Goals

- A list has attributes; an attribute has categories; a category has a name and any color.
- A character has at most one category per attribute.
- "Colorear por" chooses between the character's own color and one attribute.
- A category can be renamed, recolored, split and reassigned in bulk.

#### Non-goals

- Categories that change from scene to scene.
- Turning existing free properties into attributes.
- Assigning by dragging, or a side panel.

#### Approaches

**Data.** A) A property that "has categories", reusing the texts already written. B) Attributes apart, created in their own window. The user chose **B**: one clear place for someone starting from zero.

**Own color.** A) Keep it as one more choice of the selector. B) Remove it. The user chose **A**.

**Screen.** A) A color box over the map plus a window to edit. B) A side panel like "Mapas y capas". The user chose **A**: smaller, and the meaning of the colors stays in sight.

#### Behavior

##### Data

- Attributes belong to the list. Categories belong to their attribute. A character's categories are the same in every scene.
- Names: not empty, unique among the attributes of a list and among the categories of an attribute, ignoring case.
- A new category gets a color from the default set; any color can be chosen.
- Deleting a category or an attribute leaves the characters without it. It asks first.
- Every edit of attributes, categories and assignments can be undone.

##### "Colorear por"

- Choices: "Color propio" (default) and each attribute. Remembered per list, saved in the autosave and the `.json`. Like layer visibility, it is a view setting: not an undo step, but it marks the list unsaved.
- Deleting the chosen attribute goes back to "Color propio".
- It colors the relation map, the physical maps, the dot in the character list, the player view and the PNG.
- Dead characters stay solid gray with their symbol, whatever is chosen.
- Without a category in the chosen attribute: a faint neutral fill with a dashed outline; in the list, a dashed ring.

##### Color box

Over both map tabs, top left, can be folded:

```
 Colorear por: [nacionalidad ▾]
  ● Chile Norte    3
  ● Venezolano     2
  ◌ Sin categoría  4
  [Editar atributos…]
```

With "Color propio" it shows only the selector and the button. Counts are of all the characters of the list. It is not shown in the player view nor in the PNG.

##### "Atributos" window

Opened from the color box and from a new "Atributos…" item in the menu bar ("Archivo"; the plan may move it if another menu fits better).

- Create, rename and delete attributes.
- In each attribute: add, rename, recolor and delete categories.
- "Personajes…" on a category: a checklist of all characters, showing the category each has now. Checking moves the character here; unchecking leaves it without category. This is how one category is split in two.

##### Character editor

A section "Atributos" with one selector per attribute ("Sin categoría" first) and a button "Editar atributos…". The own color control stays.

##### Elsewhere (proposals of Claude, to confirm)

- **Search** matches attribute and category names as it matches a property, so `chileno` or `nacionalidad chileno` finds them.
- **Missions** read attributes as properties: a requirement "nacionalidad igual a Chileno" works.
- **CSV import:** a column named like an existing attribute (ignoring case) assigns categories and creates the missing ones. Other columns stay free properties.
- **CSV export:** one column per attribute with the category name.
- **Player view** uses the same coloring as the master's screen. Choosing a secret attribute shows it to the players: switch before entering.
- **Example list** unchanged; tutorial and README explain attributes.

#### How (builder)

- `role.attributes`: `[{ id, name, categories: [{ id, name, color }] }]`, replaced on change, never mutated (one journal entry kind, like status definitions).
- `character.categories`: `{ attributeId: categoryId }`, replaced on change, through `updateCharacter`.
- `role.colorBy`: attribute id, or absent for the own color.
- One pure function gives a character's color or "none"; both map models and the list use it. One gives "properties plus attributes" to search and missions. A new model file, listed in the code map.
- File format 8; versions 1 to 7 still load. Loading checks every index and color. The autosave keeps its database version, as with layer opacity; lists without attributes need no migration.
- An older `.exe` cannot open a version 8 file.

#### Constraints

No new dependencies; UI in Spanish; keyboard usable, both themes; test first for the model; approved behavior changes only as written here.

#### Left to the builder

Exact styles and sizes, where the folded state of the box is kept, and the split into phases.

<a id="2026-12-26-search-suggestions-design"></a>

*Originally `docs/superpowers/specs/2026-12-26-search-suggestions-design.md`.*

### Search suggestions - design

Date: 2026-12-26. Status: approved by the user (2026-12-26). Part 2 of 4; built after attributes.

#### Intent

The user does not always remember what a list holds (property names, values). The search box must show it.

#### Goals

- Pressing the empty search box shows what the list has, without typing.
- Typing narrows the suggestions. Free typing keeps working as today.

#### Non-goals

A query builder, saved searches, changes to what a query matches (beyond attributes, part 1).

#### Approaches

A) List visible as soon as the box is pressed. B) Only while typing: less in the way, useless when nothing is remembered. The user chose **A**.

#### Behavior

- Empty box: three groups, "Atributos", "Propiedades" (names) and "Relaciones" (types). A group with nothing is not shown; with all three empty, no list.
- Choosing an attribute or a property writes its name and lists its values (categories), each with how many characters have it. Choosing a value writes name and value, and searches.
- Choosing a relation type writes it and searches. Types the search cannot find today (under 3 letters) are not offered.
- While typing: matching property names, values (as "facción: Rebeldes"), relation types and character names, ignoring case and accents. Choosing a character writes their name.
- Mouse, arrows and Enter; Esc closes the list, a second Esc clears as today. Enter with no suggestion highlighted jumps to the next match, as today.
- A long group scrolls; it never pushes the page.

#### Calls of Claude, to check

- A value contained in a longer one matches both ("Chile" also finds "Chile Norte"), as the search does today.
- Agreed with the user (2026-12-26): free properties with the same word as a relation type are found too, as attributes are, so that no suggestion comes out empty.
- Suggestions come from the scene on screen for relation types, as the search does.

#### How (builder)

A pure function in `model/` gives the suggestions for a role and a text; a new `ui/` file draws the list as an accessible combobox. Computed once per role revision. No new dependencies.

<a id="2026-12-26-line-fading-design"></a>

*Originally `docs/superpowers/specs/2026-12-26-line-fading-design.md`.*

### Fading far relations - design

Date: 2026-12-26. Status: approved by the user (2026-12-26). Part 3 of 4. Revised with the evaluation, approved with the plan (2026-12-26).

#### Intent

Long lines to far characters clutter the map. Keep the important ones in sight.

#### Goals

- An option that draws long, weak relations more transparent.
- On the relation map, strong relations, positive or negative, stay visible however long.

#### Non-goals

Hiding lines, changing the layout, filtering by value.

#### Approaches

A) Fade by length only: cleanest, but the layout puts enemies far apart, so strong enmities would vanish. B) Fade by length, less the stronger the relation. The user chose **B**.

#### Behavior

- A checkbox "Atenuar lejanas" (off at first) and a slider for how much.
- Fading grows with the length of the line on the map and shrinks with the strength: the stronger of the two directions. A relation of 10 or -10 never fades. A line with only a type (value 0) fades like the weakest.
- With a character selected, all their lines are drawn in full. Lines lit by a search are not faded.
- Zooming does not change what is faded.
- With "Ver cambios" on, the lines that changed are never faded; the others fade as usual (user, 2026-12-26).
- On a physical map only the distance between the characters on that map counts: strong relations, 10 or -10 included, fade too when far (user, 2026-12-26). The strength counts on the relation map only.

#### Calls of Claude, to check

- Each map tab, "Relaciones" and the physical maps, has its own control, with its own tick and slider: in the bar of "Relaciones", and floating at the bottom left of the physical maps, whose bar has no room at 1366 px.
- The choice belongs to the app, not to each list, like the theme.
- The PNG and the player view look like the screen.
- A faded line never disappears completely.

#### How (builder)

One pure function gives the opacity of a line from its length, value and the slider; length is measured between the short lines (10th percentile) and the long ones (90th) of the same map, on both kinds: against the usual length, two towns would fade nothing. Lines are still stroked in a few groups (opacity in steps), so large casts stay fast. The exact curve is left to the builder and adjusted with the user.

<a id="2026-12-26-drawing-interface-design"></a>

*Originally `docs/superpowers/specs/2026-12-26-drawing-interface-design.md`.*

### Drawing interface - design

Date: 2026-12-26. Status: approved by the user (2026-12-26). Part 4 of 4. Settled with the evaluation, approved with the plan (2026-12-26).

#### Intent

It must be obvious that a drawing or fog mode is on and how to leave it, and tools and sizes must be quick to change.

#### Goals

- A frame and a heading that show the mode, with a visible exit.
- A toolbox of small icon buttons.
- A size slider for brush and eraser.

#### Non-goals

New tools, changes to how drawings are stored, shortcuts per tool, a redesign of the fog tools.

#### Approaches

A) Vertical toolbox at the left of the map, as in drawing programs. B) Small buttons in the current top bar: covers nothing, but looks too much like normal mode. The user chose **A**.

#### Behavior

- **Drawing and fog modes:** a colored frame around the map and a strip "Modo dibujo" or "Modo niebla" with "Salir (Esc)". It replaces "Listo". Esc first cancels what is in progress or lets go of the tool, then leaves the mode: as today in drawing, new in fog (user, 2026-12-26). The frame and the strip are never shown in the player view.
- **Toolbox (drawing):** the nine current tools as icons, each with its name as tooltip and accessible name, then color and size. The chosen tool is clearly marked.
- **Size:** a slider with a preview of the thickness. Brush and shapes, eraser and text each remember their own, until the app closes, as tool settings do today.
- **Small top row:** layer, background, "Sin fondo", fill, grid and map selector.
- The color box of part 1 is hidden in both modes.
- "Borrar trazo" keeps floating over the map with a selection.

#### Calls of Claude, to check

- The fog tools stay in their current bar; the mode only gains the frame and the strip.
- Slider ranges include today's three sizes: brush 1 to 60, eraser 5 to 100, text 10 to 96.
- The toolbox always has two columns, since one does not fit at 1366 x 768, and scrolls on a low window.
- The strip and the toolbox float over the map, at the top left, so that opening them moves nothing.
- The preview of the size is a sample at the center of the map while the slider moves, as thick as the stroke will be at that zoom, with a number beside the slider.
- The frame is blue for drawing and orange for fog. "Niebla" stays pressed in its bar, as before; only "Listo" goes away.

#### How (builder)

Icons are inline SVG made for the app (no dependency). Mostly `ui/drawTools.js` and `styles.css`; the frame and strip in a small shared file used by both modes. Stored marks already hold any width, so the file format does not change.

## Work plans

<a id="2026-12-15-friends-implementation"></a>

*Originally `docs/superpowers/plans/2026-12-15-friends-implementation.md`.*

### Friends Implementation Plan

**Closed plan.** The step boxes below were not ticked while working; the phase table and `docs/progress.md` are the record of what was done. Later work may have changed what this plan describes.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A local relationship-map app: edit a character adjacency matrix per role, see it as a force-directed node map, save/load JSON, import characters from CSV, export PNG. Single `index.html` that opens by double click.

**Architecture:** Plain-JS modules split into a pure logic layer (`src/model`, `src/layout`, `src/map/viewport.js`), which is unit-tested, and a thin DOM layer (`src/ui`). A small store holds all roles and notifies the UI. Vite + `vite-plugin-singlefile` builds everything into one HTML file.

**Tech Stack:** Vite, Vitest (dev only), vanilla JavaScript (ES modules), Canvas 2D. No runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-15-friends-design.md` (decisions) and `Mapa de relaciones especificación del proyecto.md` (12 criteria, file format, force algorithm, UI details).

#### Documents (read in this order)

| Document | Purpose |
| --- | --- |
| `CLAUDE.md` | Working rules and project summary |
| `docs/progress.md` | Log of what was done after each phase and how (what is already built) |
| `docs/superpowers/specs/2026-12-15-friends-design.md` | Approved decisions (what and why) |
| `Mapa de relaciones especificación del proyecto.md` | Source spec: 12 criteria, file format, force algorithm, UI details |
| This plan | Phases, tasks, tests and checks (how) |

#### Phase status

Update this table when a phase is approved by the user.

| Phase | Name | Status |
| --- | --- | --- |
| 0 | Scaffold | ✔ approved by the user |
| 1 | Data model and JSON files | ✔ approved by the user |
| 2 | CSV import | ✔ approved by the user |
| 3 | Map layout | ✔ approved by the user |
| 4 | Roles, characters and matrix UI | ✔ |
| 5 | Map | ✔ |
| 6 | Files and autosave | ✔ |
| 7 | Tutorial, example and delivery | ✔ |
| 8 | Windows executable | ✔ |

Status values: ☐ pending, ◐ in progress, ✔ approved by the user.

#### Execution protocol

Execution method chosen by the user: **subagent-driven** (a fresh subagent implements each task, a fresh reviewer checks it before the next one).

Every phase follows the same cycle, with no exceptions:

1. Mark the phase ◐ in the status table.
2. Run its tasks in order with the subagent workflow (implement, then review, then next task).
3. Run the automated lines of the **Phase gate** and tick them only with real output in hand.
4. Append a log entry to `docs/progress.md` (template in that file).
5. **Stop.** Report to the user in Spanish: what was built, which gate lines passed, which manual lines the user must check, and where the log entry is. Do not start the next phase.
6. Continue only after the user approves. Then mark the phase ✔ and commit (the user's approval of the gate is the approval to commit).

If a task conflicts with the plan or the spec, stop and raise it before going on.

Each phase section below has the same shape: **Goal**, **Tasks** (with Files, Interfaces, Steps), **Phase gate**.

#### Global Constraints

- Latest stable versions of all dev tools; zero runtime dependencies.
- Built output is one `dist/index.html` that works from `file://` (no external script or stylesheet references).
- Max 300 characters per role. Matrix values are integers −10..10; 0 = no relation; negative = rejection; diagonal not editable.
- File format `matriz-relaciones`, version 1, fields `personajes`, `matriz`, `tipos`, `posiciones` exactly as in the source spec.
- Roles are fully independent; all nodes are equal (color only); relation types are free text with no color.
- Force layout: k = 130, 600 iterations with cooling (max step 1.5k → ~0), repulsion k²/d, attraction w·d²/k·1.2, negative-weight extra repulsion |w|·k²/d·2.5, gravity 0.08·position, fixed seed, only visible characters.
- All user-visible text in Spanish. Code, identifiers, comments, commit messages and docs in English.
- Never add features beyond the spec; ask first. Keep README simple. Do not commit until the user confirms the phase gate.
- PC first (≥ 900 px). Use pointer events and avoid mouse-only assumptions so the phone layout can follow later.

#### Review Focus

Inputs the spec implies but does not spell out, most likely to bite first:

1. CSV from Excel in a Spanish locale: semicolons, BOM, quoted fields, duplicate or blank names, empty file. Expect: imports what is valid, reports what was skipped, never crashes.
2. Loading a malformed or foreign JSON, or a matrix of the wrong size. Expect: clear Spanish message and existing data untouched.
3. Map with 0 or 1 visible characters, or all weights 0. Expect: no `NaN`, no crash, nodes simply placed.
4. Deleting a character that has relations, or is selected or hidden. Expect: relations and positions removed, matrix indices stay consistent.
5. Names with `<`, quotes or very long text; export filename with characters invalid on Windows. Expect: shown as plain text, filename sanitized.

#### File Structure

```
index.html            vite entry (Spanish UI shell)
vite.config.js        vite + singlefile plugin + vitest config
package.json
README.md             short: how to run, build, test
src/main.js           bootstrap: store, load autosave, mount UI
src/styles.css
src/model/role.js     role + character + relation operations (pure)
src/model/fileFormat.js  serializeRole / parseRole (JSON <-> role)
src/model/csv.js      parseCsv / importCharactersFromCsv
src/model/history.js  undo stack (60 snapshots)
src/model/storage.js  localStorage autosave
src/model/store.js    all roles, active role, subscribe, commit
src/layout/force.js   buildLinks / computeLayout
src/map/viewport.js   zoomAt / panBy / fitView (pure math)
src/ui/topbar.js      role selector + actions
src/ui/characters.js  character list, editor, visibility checkboxes
src/ui/matrix.js      virtualized matrix + cell editor
src/ui/map.js         canvas drawing, selection, drag, pan/zoom
src/ui/exportPng.js   PNG export
src/ui/theme.js       light / dark theme (added after delivery)
src/ui/tutorial.js    7-step tutorial
src/ui/example.js     example role with 8 invented characters
tests/*.test.js       one per logic module
```

#### Acceptance map (12 criteria → phases)

| # | Criterion | Phase |
| --- | --- | --- |
| 1 | Create a list → character list | 4 |
| 2 | Character name, color, properties | 4 |
| 3 | Character appears on both matrix axes | 4 |
| 4 | Click cell → value + relation type | 4 |
| 5 | Map with proximity from weights | 3 (logic), 5 (draw) |
| 6 | Click node → highlight + connections | 5 |
| 7 | Visible clustering | 3, 5 |
| 8 | Visibility checkbox filter | 4, 5 |
| 9 | Save file | 1 (logic), 6 (button) |
| 10 | Load file | 1 (logic), 6 (button) |
| 11 | Export PNG with chosen name | 5 |
| 12 | Zoom/navigate with mouse | 5 |

Extras in the spec: CSV import (2 logic, 6 button), undo (4), tutorial and example (7), autosave (6).

How checks work: each phase ends with a **Phase gate** checklist. Automated lines name the command and the expected output; manual lines are what must be seen in the browser. The phase is done only when every box is ticked and the user confirms.

---

#### Phase 0: Scaffold

**Goal:** an empty app builds to one HTML file that opens from `file://`.

##### Task 0: Project setup

**Files:** Create `package.json`, `vite.config.js`, `index.html`, `src/main.js`, `src/styles.css`, `README.md`, `.gitignore` (`node_modules`, `dist`).

**Interfaces:** Produces npm scripts `dev`, `build`, `test` (`vitest run`).

- [ ] **Step 1:** `npm init`, install latest `vite`, `vite-plugin-singlefile`, `vitest` as dev dependencies. Configure singlefile in `vite.config.js`.
- [ ] **Step 2:** `index.html` with Spanish title and a placeholder `<h1>Mapa de relaciones</h1>`, loaded through `src/main.js`.
- [ ] **Step 3:** Write `tests/smoke.test.js` asserting `1 + 1 === 2` so the test runner is proven.
- [ ] **Step 4:** Run `npm test` → 1 passed. Run `npm run build` → `dist/index.html` exists.

**Phase gate**
- [ ] `npm test` passes.
- [ ] `npm run build` succeeds and `dist/index.html` contains no `<script src=` or `<link rel="stylesheet"` pointing to a file.
- [ ] Double-clicking `dist/index.html` shows the heading, with no console errors.

---

#### Phase 1: Data model and JSON files

**Goal:** a role with characters and relations can be built, saved to the spec's JSON and loaded back losslessly. Covers the logic of criteria 9 and 10.

##### Task 1: Role operations

**Files:** Create `src/model/role.js`; Test `tests/role.test.js`.

**Interfaces:** Produces
- constants `MAX_CHARACTERS = 300`, `MIN_VALUE = -10`, `MAX_VALUE = 10`
- `class RoleError extends Error` (Spanish messages)
- `createRole(name: string): Role` where `Role = { id, name, characters: Character[], relations: Record<"idA|idB", {v:number, t:string}>, positions: Record<charId, [number, number]> }` and `Character = { id, name, color, visible, properties: {key, value}[] }`
- `addCharacter(role, {name, color?, properties?}): Character`
- `updateCharacter(role, id, patch): void`
- `removeCharacter(role, id): void`
- `setRelation(role, fromId, toId, {value, type}, mutual = false): void`
- `getRelation(role, fromId, toId): {v, t}` (`{v:0, t:""}` when none)

- [ ] **Step 1: Write failing tests.** `addCharacter` assigns unique ids and a default color; rejects empty or whitespace name and a duplicate name (case-insensitive) with `RoleError`; rejects the 301st character. `setRelation` stores `v`/`t`; `mutual = true` sets both directions, `false` sets only A→B; rejects non-integers, 11, −11, and `fromId === toId`; setting value 0 with empty type deletes the entry. `removeCharacter` deletes every relation and position involving that character.
- [ ] **Step 2:** `npx vitest run tests/role.test.js` → FAIL (module missing).
- [ ] **Step 3:** Implement the signatures above.
- [ ] **Step 4:** Same command → PASS.

##### Task 2: File format

**Files:** Create `src/model/fileFormat.js`; Test `tests/fileFormat.test.js`.

**Interfaces:** Consumes Task 1. Produces
- `serializeRole(role): object` → `{formato:"matriz-relaciones", version:1, nombre, personajes, matriz, tipos, posiciones}` (diagonal `0` and `""`)
- `parseRole(data: unknown): Role` (new ids). Throws `FileFormatError` (Spanish message) for: not an object, wrong `formato`, unsupported `version`, `matriz` or `tipos` not n×n, non-integer or out-of-range value, more than 300 characters, missing `nombre` on a character.

- [ ] **Step 1: Write failing tests.** Round trip: build a role with 3 characters (one hidden, one with properties), serialize, parse, serialize again → deep-equal ignoring ids. The spec's example JSON (Ana, Beto, Caro) parses and yields `getRelation(Ana→Beto).v === 8`. `posiciones` missing → parse succeeds with empty positions. Each error case above throws `FileFormatError`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.

**Phase gate**
- [ ] `npm test` shows role and fileFormat suites green.
- [ ] Parsing the exact JSON from the source spec works (covered by the test above).
- [ ] Review Focus 2 (malformed files) and 4 (delete cleans relations) have passing tests.

---

#### Phase 2: CSV import

**Goal:** a character list in CSV becomes characters in a role.

##### Task 3: CSV parsing and import

**Files:** Create `src/model/csv.js`; Test `tests/csv.test.js`.

**Interfaces:** Consumes `addCharacter`. Produces
- `parseCsv(text: string): string[][]` (detects `,` or `;`, strips BOM, handles quoted fields with separators, doubled quotes and line breaks, ignores blank lines)
- `importCharactersFromCsv(role, text): { added: number, skipped: {name: string, reason: string}[] }`. Throws `CsvError` (Spanish) if there is no `nombre` header or if the import would exceed 300 characters (then nothing is added).

- [ ] **Step 1: Write failing tests.** Semicolon file with BOM and accented names parses; a quoted field `"Ruiz, Ana"` stays one field. Import: `nombre,color,edad` creates characters with color (when valid hex) and a property `{key:"edad", value}`; empty cells produce no property; a name already in the role, a duplicate inside the file and a blank name appear in `skipped`; header-only file → `added: 0`; missing `nombre` column and 299+2 overflow throw `CsvError` without changing the role. Names containing `<b>` are stored verbatim.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.

**Phase gate**
- [ ] `npm test` green, including Review Focus 1 and the 300 limit.
- [ ] A sample `personajes.csv` saved from Excel (semicolons) imports correctly in the test.

---

#### Phase 3: Map layout

**Goal:** given a role, compute node positions where strongly related characters sit close and rejected or unrelated ones sit apart. Logic of criteria 5 and 7.

##### Task 4: Links and force layout

**Files:** Create `src/layout/force.js`; Test `tests/force.test.js`.

**Interfaces:** Consumes `Role`. Produces
- `buildLinks(role): { nodes: {id}[], links: {a, b, w}[] }` for visible characters only; `w = (vAB + vBA) / 2` divided by the maximum |w| (0 when the maximum is 0); pairs with `w === 0` omitted
- `computeLayout(nodes, links, {seed = 1, iterations = 600, k = 130} = {}): Record<id, [x, y]>`, deterministic for a given seed, initial positions on a circle, forces and cooling exactly as listed in Global Constraints

- [ ] **Step 1: Write failing tests.** Mutual 8/8 gives larger `w` than one-way 8/0 (one-way counts half). Hidden characters are absent from nodes. All weights 0 and a single node produce finite coordinates (no `NaN`); zero nodes returns `{}`. Same seed → identical output; different seed → different. Clustering: two triangles of strong links (w 10) joined by one weak link (w 1): the mean distance inside each triangle is less than half the mean distance between the triangles. A negative link (−10) between A and B ends farther apart than an unrelated pair in the same graph. 300 nodes with 1,000 random links finish in under 10 s.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.

**Phase gate**
- [ ] `npm test` green; clustering and negative-weight tests pass (criterion 7 logic).
- [ ] Review Focus 3 (0 or 1 visible, all zero) passes.
- [ ] The performance test passes on this machine.

---

#### Phase 4: Roles, characters and matrix UI

**Goal:** the user can create roles, edit characters, fill the matrix and filter visibility. Criteria 1, 2, 3, 4, 8, plus undo.

##### Task 5: Store, history, storage

**Files:** Create `src/model/history.js`, `src/model/store.js`; Test `tests/history.test.js`, `tests/store.test.js`.

**Interfaces:** Consumes `createRole`. Produces
- `createHistory(limit = 60): { record(snapshot), undo(): snapshot | null, canUndo(): boolean }` (`record` stores the state before a change; oldest dropped past the limit)
- `createStore(initial?): { getState(), activeRole(), addRole(name), renameRole(id, name), deleteRole(id), setActive(id), commit(fn: (role) => void), undo(), canUndo(), subscribe(listener): () => void }`; `commit` snapshots with `structuredClone`, runs `fn` on the active role, notifies subscribers. Deleting the last role creates a fresh empty one so there is always an active role.

- [ ] **Step 1: Write failing tests.** History keeps at most 60 snapshots; undo returns them newest first, then `null`. Store: `commit` notifies once; `undo` restores the previous role state; `deleteRole` of the active role activates another; deleting the last role leaves one empty role; unsubscribe stops notifications.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.

##### Task 6: Topbar and character panel

**Files:** Create `src/ui/topbar.js`, `src/ui/characters.js`; Modify `src/main.js`, `index.html`, `src/styles.css`.

**Interfaces:** Consumes the store. Produces `mountTopbar(el, store)` (role selector, Nueva, Renombrar, Borrar with confirmation, Deshacer) and `mountCharacters(el, store)` (list with visibility checkbox, add button, editor for name/color/properties, delete with confirmation). All text via `textContent`, never `innerHTML`, for user data. Ctrl+Z calls `store.undo()`.

- [ ] **Step 1:** Mount both and render from `store.subscribe`.
- [ ] **Step 2:** Errors from `RoleError` appear as a visible Spanish message, not an alert crash.
- [ ] **Step 3:** `npm run dev` and check the gate below.

##### Task 7: Virtualized matrix

**Files:** Create `src/ui/matrix.js`, `src/map/viewport.js` (only `visibleRange` here); Test `tests/viewport.test.js`.

**Interfaces:** Produces `visibleRange(scroll: number, viewport: number, cell: number, total: number, overscan = 3): [start, end]` and `mountMatrix(el, store)`. Cells are colored by value (blue positive, red negative), diagonal blocked, hidden characters dimmed, headers sticky. Clicking a cell opens an editor with value (−10..10), type (text) and "Igual en ambos sentidos" checked by default.

- [ ] **Step 1: Write failing tests** for `visibleRange`: at scroll 0 returns `[0, n]` covering the viewport plus overscan; clamps to `[0, total]`; with `total = 300`, `cell = 32`, viewport 600 it returns far fewer than 300 columns.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `visibleRange` and the matrix. **Step 4:** Run → PASS.

**Phase gate**
- [ ] `npm test` green (history, store, viewport).
- [ ] Manual, criterion 1: create a role "A" and a role "B"; switching shows independent lists.
- [ ] Manual, criteria 2–3: add "Ana", set color and a property "Edad: 30"; she appears as a row and a column.
- [ ] Manual, criterion 4: click the Ana–Beto cell, enter 8 and "amigos"; with "igual en ambos sentidos" both cells show 8; unchecked, only one does.
- [ ] Manual, criterion 8: unchecking a character dims it in the matrix.
- [ ] Manual: a character named `<b>x</b>` is shown as plain text. Deleting a character with relations removes its row and column.
- [ ] Manual: Ctrl+Z undoes the last edit; with 300 characters the matrix scrolls smoothly.

---

#### Phase 5: Map

**Goal:** generate and explore the node map, and export it. Criteria 5, 6, 7, 8 (visual), 11, 12.

##### Task 8: Viewport math

**Files:** Modify `src/map/viewport.js`; Test `tests/viewport.test.js`.

**Interfaces:** Produces `zoomAt(view, cursor: [x, y], factor): view`, `panBy(view, dx, dy): view`, `fitView(positions, size: [w, h], margin = 60): view` where `view = { x, y, scale }`, `scale` clamped to 0.02..8 (lowered from 0.1 so that 300 characters fit).

- [ ] **Step 1: Write failing tests.** `zoomAt` keeps the world point under the cursor fixed; scale is clamped; `fitView` of empty positions returns scale 1 (no `NaN`) and of one node centers it; of several nodes fits them all inside the size.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.

##### Task 9: Map drawing and interaction

**Files:** Create `src/ui/map.js`; Modify `src/main.js`.

**Interfaces:** Consumes `buildLinks`, `computeLayout`, viewport functions. Produces `mountMap(el, store)` returning `{ generate(reseed?: boolean), exportCanvas(): HTMLCanvasElement }`. Buttons: Generar mapa, Reorganizar (new seed), +, −, Ajustar. Behavior: wheel zoom at cursor; drag background pans; drag node moves it and stores its position in `role.positions`; click node selects it (rest dimmed, its edges labeled "valor tipo", arrows when directions differ); click empty area deselects. Line width by |w|; negative = red dashed; node radius `16 + 3·√connections`; names below nodes, hidden at low zoom unless selected. Shows "Generando…" while computing. Hiding or showing a character does not re-layout until Generar mapa.

- [ ] **Step 1:** Implement drawing from `role` + saved positions (compute only if positions are missing).
- [ ] **Step 2:** Implement pointer events (no mouse-only APIs) and the buttons.
- [ ] **Step 3:** Check the gate below.

##### Task 10: PNG export

**Files:** Create `src/ui/exportPng.js`.

**Interfaces:** Produces `sanitizeFileName(name: string): string` (removes `\ / : * ? " < > |`, trims, falls back to `mapa`) and `exportPng(canvas, suggestedName)` which asks for a name and downloads a PNG at 2× on a white background. Test `sanitizeFileName` in `tests/exportPng.test.js` (invalid characters removed, empty → `mapa`, extension not doubled).

- [ ] **Step 1:** Write failing test. **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.

**Phase gate**
- [x] `npm test` green (viewport, exportPng).
- [x] Manual, criteria 5 and 7: load the example from Phase 7 or enter a few characters; after Generar mapa, strongly related characters are visibly grouped and a negative pair is apart.
- [x] Manual, criterion 6: clicking a node highlights it and shows value and type on its edges.
- [x] Manual, criterion 8: hide a character, press Generar mapa, it disappears; the matrix still lists it.
- [x] Manual, criterion 12: wheel zooms around the cursor; dragging pans; +, −, Ajustar work; 300 characters generate with the indicator and no frozen window. (The user tested 100 characters; 300 was checked by subagents in a headless browser.)
- [x] Manual, criterion 11: Exportar PNG asks for a name and downloads a readable white-background image; a name like `a:b?` is accepted and sanitized.
- [x] Manual: roles with 0 or 1 visible character generate without errors.

---

#### Phase 6: Files and autosave

**Goal:** buttons for save, load, CSV import, autosave and unsaved-changes warning. Criteria 9 and 10 in the UI.

##### Task 11: Storage and file buttons

**Files:** Create `src/model/storage.js`; Modify `src/ui/topbar.js`, `src/model/store.js`; Test `tests/storage.test.js`.

**Interfaces:** Consumes `serializeRole`, `parseRole`, `importCharactersFromCsv`. Produces `saveAll(roles, activeId): void`, `loadAll(): { roles: Role[], activeId } | null` (returns `null` on missing or corrupt data, never throws), `store.dirty` flag set by `commit`, cleared by saving the role to a file. Topbar buttons: **Guardar** (asks for a name, downloads `<name>.json`), **Cargar** (file input, adds the file as a new role), **Importar CSV** (into the active role, then shows a Spanish summary of added and skipped). A failed load or import shows its message and leaves all data unchanged. `beforeunload` warns when `dirty`.

- [ ] **Step 1: Write failing tests** (with an in-memory `localStorage` stub): save then load returns equal roles; corrupt JSON in storage returns `null`; storage unavailable (throws) does not crash.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement and wire the buttons. **Step 4:** Run → PASS.

**Phase gate**
- [x] `npm test` green.
- [x] Manual, criterion 9: Guardar downloads a `.json` that opens as the spec format (names, matrix, types).
- [x] Manual, criterion 10: reloading the page and pressing Cargar with that file restores characters, matrix, types, visibility and node positions.
- [x] Manual: loading a random non-JSON file or a JSON of another shape shows a Spanish error and changes nothing.
- [x] Manual: Importar CSV with an Excel semicolon file adds characters and reports skipped ones.
- [x] Manual: closing the tab after edits and reopening restores the roles from autosave; closing with unsaved edits shows the browser warning.

---

#### Phase 7: Tutorial, example and delivery

**Goal:** first-run guidance, a ready example and a finished project.

##### Task 12: Example role and tutorial

**Files:** Create `src/ui/example.js`, `src/ui/tutorial.js`; Modify `src/main.js`, `src/ui/topbar.js`; Test `tests/example.test.js`.

**Interfaces:** Produces `createExampleRole(): Role` (8 invented characters with relations, at least one negative and two clusters; passes `serializeRole` and `parseRole`) and `startTutorial(): void` (7 steps in Spanish, in this order: what an adjacency matrix is with the Ana/Beto/Caro example, creating a role, adding characters, filling the matrix, generating the map, exploring, saving/loading/exporting). Opens automatically on first run only (flag in `localStorage`), and from a **Tutorial** button. First run with no saved data creates the example role.

- [ ] **Step 1: Write failing test:** the example has 8 characters, round-trips through the file format, and `buildLinks` on it gives at least one negative link. **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.

##### Task 13: Documentation and project requirements

**Files:** Modify `README.md`, `CLAUDE.md`.

- [ ] **Step 1:** README (short): what it is, `npm install`, `npm run dev`, `npm test`, `npm run build` and opening `dist/index.html`.
- [ ] **Step 2:** Check that the "Project requirements" section of `CLAUDE.md` (already written) still matches the finished project; update `docs/progress.md` "Current state" to "complete".
- [ ] **Step 3:** Tick the "Cumplido" column in the spec's table for each criterion verified in the gates.

**Phase gate (final)**
- [x] `npm test` all green; `npm run build` succeeds.
- [x] Manual: `dist/index.html` opened by double click in a fresh browser profile shows the tutorial and the example role, and all 12 criteria pass.
- [x] Manual: every Review Focus item behaves as described.
- [x] README is short and accurate. No unrequested features were added.

---

#### After delivery

A bug sweep and dark mode, both requested by the user. See `docs/progress.md`.

---

#### Phase 8: Windows executable

**Goal:** a ready-to-use `.exe` for this PC (requested by the user on 2026-12-16). The app is expected to grow; each expansion gets its own phase.

**Approach:** a small C# WinForms host with WebView2 (both already installed: .NET 10 SDK, WebView2 runtime) that embeds `dist/index.html` and publishes one self-contained file. Rejected: Electron (no `window.prompt`, which the app uses), Tauri (needs the Rust and MSVC toolchains).

##### Task 14: WebView2 host and `npm run build:exe`

**Files:** Create `desktop/`; Modify `package.json`, `.gitignore`, `README.md`.

- [x] Window titled "Mapa de relaciones"; page served from the embedded file under a fixed origin, so autosave survives moving the exe; data in `%LOCALAPPDATA%\friends`.
- [x] One instance at a time. Closing with unsaved changes asks for confirmation (Spanish).
- [x] Dialogs, file loading, JSON/PNG download and dark mode work as in the browser.
- [x] `npm run build:exe` produces `release/Mapa de relaciones.exe`.

**Phase gate**
- [x] `npm test` green; `npm run build:exe` succeeds.
- [x] Manual: double click opens the app with no terminal window; closing and reopening keeps the lists; Guardar, Cargar, Importar CSV and Exportar PNG work.

---

#### Later (not in this plan)

Phone layout (tabs, pinch zoom, 44 px controls), PWA. Each needs its own short plan when wanted.

<a id="2026-12-20-optimization-implementation"></a>

*Originally `docs/superpowers/plans/2026-12-20-optimization-implementation.md`.*

### No Character Cap and Stability for Large Roles Implementation Plan

**Closed plan.** The step boxes below were not ticked while working; the phase table and `docs/progress.md` are the record of what was done. Later work may have changed what this plan describes.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the 300-character cap and make large roles safe: the app never crashes, never freezes the window for more than about 1 s without a loading screen, and never loses data.

**Architecture:** Same split as today (pure logic in `src/model` and `src/layout`, thin DOM layer in `src/ui`). Undo stores per-edit entries recorded by the model primitives instead of role copies. Map generation runs in time slices behind a loading screen, with Barnes–Hut above 300 nodes. Autosave moves to IndexedDB and runs on a timer (every X minutes, 1 minute by default and minimum, adjustable up to 60 minutes in an Opciones dialog, only when something changed), migrating the old `localStorage` data without deleting it.

**Tech Stack:** Vite, Vitest (dev only), vanilla JavaScript, Canvas 2D, IndexedDB. New dev dependency: `fake-indexeddb` (tests only). No runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-17-optimization-design.md` (approved 2026-12-20). Also read `docs/progress.md` and `docs/superpowers/specs/2026-12-15-friends-design.md`.

#### Phase status

Update this table when a phase is approved by the user. Status values: ☐ pending, ◐ in progress, ✔ approved by the user.

| Phase | Name | Status |
| --- | --- | --- |
| 1 | Remove the cap, generators, benchmark baseline | ✔ approved by the user |
| 2 | Undo by entries | ✔ approved by the user |
| 3 | Loading screen, sliced map generation, Barnes–Hut | ✔ approved by the user |
| 4 | Autosave in IndexedDB | ✔ approved by the user |
| 5 | Measure and fix the rest | ✔ approved by the user |
| 6 | Final check | ✔ approved by the user |

#### Execution protocol

Same cycle as the first plan (`docs/superpowers/plans/2026-12-15-friends-implementation.md`), with no exceptions:

1. Mark the phase ◐. Run its tasks in order (implement, then review, then the next task).
2. Run the automated lines of the **Phase gate** and tick them only with real output in hand.
3. Append an entry to `docs/progress.md` using the template at the top of that file, with the before and after numbers.
4. **Stop.** Report to the user in Spanish: what was built, which gate lines passed, which manual lines the user must check. Do not start the next phase.
5. After the user approves, mark the phase ✔ and commit the docs (the approval of the gate is the approval to commit). **How commits work in practice (ruling 2026-12-20):** the work happens on the local branch `optimization`; each task is committed there by its implementer; `master` is only fast-forwarded to the branch after the user approves a phase gate; nothing is pushed unless the user asks.
6. Design changes the user asks for mid-plan (the timed autosave, the Opciones dialog, Task 9b) are written into the spec and this plan first, committed, and only then built.

If a task conflicts with the spec or this plan, stop and raise it before going on.

#### Global Constraints

- Zero runtime dependencies; dev dependencies only, latest stable versions.
- The built output is one `dist/index.html` that works from `file://` and in the `.exe` (no external script or stylesheet references).
- No cap on the number of characters. Matrix values stay integers −10..10; file format `matriz-relaciones` version 1 is unchanged.
- Force layout constants unchanged: k = 130, 600 iterations with cooling, repulsion k²/d, attraction w·d²/k·1.2, negative-weight extra repulsion |w|·k²/d·2.5, gravity 0.08·position, fixed seed. Maps of up to 300 characters must come out exactly as today.
- Undo keeps 60 steps; renaming a role is not undoable; history is cleared when the active role changes.
- Never lose user data: the `localStorage` copy is never deleted; a migration is verified by reading back before it is trusted; tests and benchmarks use generated roles only.
- All user-visible text in Spanish; code, identifiers, comments, commit messages and docs in English.
- No features beyond the spec (the loading screen is the only addition). Keep the README simple.
- PC first (≥ 900 px); pointer events only.

#### Review Focus

Inputs and failures the spec implies but does not spell out. Each has its pinning test in the owning task.

1. Undoing the removal of a character that had relations and a map position restores all of it (Task 3).
2. Cancelling map generation midway leaves positions and undo history untouched (Task 7).
3. Another tab saved newer data: this tab must not overwrite it (Task 10).
4. With the autosave disabled, or between two ticks, nothing is written; turning it back on writes the accumulated changes at the next tick (Tasks 11 and 11b).
5. Stored data that cannot be read is copied aside and never overwritten, and a failed migration keeps the `localStorage` copy usable (Tasks 10 and 11).

---

### Phase 1: Remove the cap, generators, benchmark baseline

**Goal:** Roles of any size can be created, and there is a repeatable way to generate the two test profiles and measure them.

##### Task 1: Remove the cap

**Files:**
- Modify: `src/model/role.js` (delete `MAX_CHARACTERS` and the check in `addCharacter`), `src/model/csv.js` (the size check near line 104), `src/model/fileFormat.js` (check near line 60), `src/ui/characters.js` (counter near line 180)
- Test: `tests/role.test.js`, `tests/csv.test.js`, `tests/fileFormat.test.js`

**Interfaces:**
- Produces: `MAX_CHARACTERS` no longer exists; nothing may import it.

- [ ] **Step 1: Write the failing tests.** In `tests/role.test.js`: replace the cap test (line ~58) with `it('adds more than 300 characters')` adding 301 names and asserting `role.characters.length === 301`. In `tests/csv.test.js`: replace the `MAX_CHARACTERS - 1` test with `it('imports a file that brings the role past 300 characters')` asserting `added === 301` and no error. In `tests/fileFormat.test.js`: replace any "more than 300" rejection test with `it('loads a file with 301 characters')` (build with `serializeRole` of a 301-character role, then `parseRole`; characters equal 301).
- [ ] **Step 2: Run** `npm test` — expect those three FAIL.
- [ ] **Step 3: Implement.** Remove the constant, the three checks and their messages; remove the imports. In `characters.js` the counter text is `1 personaje` when there is one character, otherwise `${n} personajes`.
- [ ] **Step 4: Run** `npm test` and `npm run build` — expect all PASS and `grep -r "MAX_CHARACTERS" src tests` finds nothing.

##### Task 2: Test-role generators and `npm run bench`

**Files:**
- Create: `bench/generate.js`, `bench/bench.js`, `tests/generate.test.js`
- Modify: `package.json` (script `"bench": "node bench/bench.js"`)

**Interfaces:**
- Produces: `createDenseRole(n: number): Role` (every ordered pair has a non-zero value from a seeded PRNG, some negative; about n·(n−1) relations); `createSparseRole(n: number, perCharacter: number, seed = 1): Role` (about `perCharacter` outgoing relations per character, to random other characters). Both return normal roles (`createRole`, ids and names `P0…`), with `positions` empty.

- [ ] **Step 1: Write the failing test** `tests/generate.test.js`: `createDenseRole(20)` has 20 characters and exactly 380 relations; `createSparseRole(200, 5)` has 200 characters and between 800 and 1000 relations (duplicates may reduce it); both are deterministic (same call twice gives the same relation keys); no relation key has equal ends.
- [ ] **Step 2: Run** `npx vitest run tests/generate.test.js` — expect FAIL (module missing).
- [ ] **Step 3: Implement the generators.** Write `role.relations` and `role.characters` directly instead of calling `setRelation` (it searches the character list on every call and would take hours at 1000 characters).
- [ ] **Step 4: Run** the test — expect PASS.
- [ ] **Step 5: Implement `bench/bench.js`.** For each profile (dense 1000, sparse 5000 × 20) print, one line each: generation time; `commit` of one `setRelation` (average of 20) and `undo`; heap used after 60 commits (`process.memoryUsage().heapUsed` delta, run with `--expose-gc` and `global.gc()` before reading when available); `buildLinks`; `computeLayout`; `serializeRole`; `JSON.stringify` size of that result. Each measurement runs in a `try/catch` and prints `FAILED: <message>` instead of stopping. Later phases add lines.
- [ ] **Step 6: Run the baseline** `npm run bench` and keep its output (a crash or `FAILED` here is the finding, not a problem). If Node runs out of memory, rerun that profile alone with `node --max-old-space-size=8192`.

##### Task 2b: Browser timing harness (added 2026-12-20 at the user's request)

**Files:**
- Create: `bench/browser/run.js`, `bench/browser/README.md` (3-5 lines)
- Modify: `package.json` (script `"bench:browser": "node bench/browser/run.js"`, dev dependency `puppeteer-core`, latest stable)

**Interfaces:**
- Produces: `npm run bench:browser [-- --profile <name>] [-- --target dist|exe]` prints one table (profile, action, ms or `FAILED: <message>`) for the built page `dist/index.html` opened from `file://` in the installed Chrome (`C:/Program Files/Google/Chrome/Application/chrome.exe`, no browser download), headless, with a fresh temporary user-data directory deleted afterwards (the user's real browser data is never touched). The profiles are the generator profiles of Task 2, saved as v1 `.json` files in a temporary directory.
- Actions measured per profile, each with a 10-minute timeout and its own try/catch: load the `.json` through the real file input (`Cargar`); `Generar mapa` (time to finish, and the longest main-thread block measured by a `requestAnimationFrame` gap probe injected into the page); edit one matrix cell through the real editor; `Deshacer`; pan and zoom the map (average frame time over 30 frames); scroll the matrix; reload the page and time until the role is back (autosave restore); hide and show one character. Also records the page's JS heap (`performance.memory`) after load and after the edits.
- Must run against the current build (`npm run build` first; the script builds if `dist/index.html` is missing). Later phases rerun it for before/after numbers and extend it (loading screen, cancel, migration).

- [ ] **Step 1:** Implement the harness driving the real UI with real mouse and keyboard events. Run it once on dense 200 and sparse 1000 to prove it works; then the full set once and keep the table.
- [ ] **Step 2:** `npm test` and `npm run build` still pass; `bench/browser` is not part of `npm test` or the built page.

##### Phase 1 gate

Automated: `npm test` passes; `npm run build` OK; `npm run bench` produced numbers (or `FAILED` lines) for both profiles. Log the baseline table in `docs/progress.md`.
Manual (user): add the 301st character in the app; the counter reads "301 personajes"; import a CSV that crosses 300.

---

### Phase 2: Undo by entries

**Goal:** Undo memory depends on the size of each edit, never on the size of the role.

##### Task 3: Journal and recording primitives

**Files:**
- Create: `src/model/journal.js`, `tests/journal.test.js`
- Modify: `src/model/role.js`

**Interfaces:**
- Produces in `journal.js`: `createJournal(): { entries: Entry[] }`; `recordInto(journal, fn): void` (runs `fn` with the journal active, restores the previous active journal even if `fn` throws); `note(entry): void` (no-op when no journal is active); `revert(role, entries): void` (applies the inverse of each entry, newest first, in place).
- Entry shapes: `{k:'rel', key, prev: {v,t} | undefined}`; `{k:'add', id}`; `{k:'remove', index, character, relations: [key, {v,t}][], position: [x,y] | undefined}`; `{k:'update', id, prev: object}` (a `structuredClone` of the old values of the patched fields only); `{k:'pos', id, prev: [x,y] | undefined}`; `{k:'positions', prev: Record<id,[x,y]>}` (the old object itself).
- Produces in `role.js`: `setPositions(role, positions): void` (replaces `role.positions`, notes `positions`); `setPosition(role, id, xy): void` (notes `pos`). `writeRelation`, `addCharacter`, `updateCharacter`, `removeCharacter` now call `note` before changing anything.

- [ ] **Step 1: Write the failing tests** in `tests/journal.test.js`, each running a role through `recordInto` then `revert` and comparing with a `structuredClone` taken before:
  - `reverts a relation set, changed and cleared` (three cases, including a mutual `setRelation` which notes two entries).
  - `reverts an added character`, `reverts a character update (name, color, visible, properties)`.
  - **Review Focus 1:** `reverts the removal of a character with relations in both directions and a map position` — the character returns at the same index with every relation and its position.
  - `reverts setPositions and setPosition in a mixed sequence` (setPosition, then setPositions, then setPosition; the final state equals the start).
  - `note outside a journal does nothing` and `recordInto restores the previous journal when fn throws`.
  - `randomised: 200 seeded random operations, each its own journal; reverting them newest first reproduces every earlier snapshot` (operations: add, update, remove, setRelation mutual or not, setPosition, setPositions).
  - `an entry's size does not depend on the role`: one `setRelation` in a role with 2000 characters and 20000 relations produces exactly one entry.
- [ ] **Step 2: Run** `npx vitest run tests/journal.test.js` — expect FAIL.
- [ ] **Step 3: Implement** `journal.js` and the changes in `role.js`. `removeCharacter` finds the character's index and collects its relations while it already scans `role.relations`.
- [ ] **Step 4: Run** `npm test` — expect all PASS (existing role tests unchanged).

##### Task 4: Store uses the journal; call sites; CSV preview

**Files:**
- Modify: `src/model/store.js`, `src/ui/map.js` (the two `commit` sites at lines ~254 and ~323), `src/ui/topbar.js` (CSV import), `src/model/csv.js`
- Test: `tests/store.test.js`, `tests/csv.test.js`

**Interfaces:**
- Consumes: `createJournal`, `recordInto`, `revert`, `setPositions`, `setPosition` (Task 3).
- Produces: `previewCsvImport(role, text): { added: number, skipped: {name, reason}[] }` in `csv.js` — the same summary `importCharactersFromCsv` would return, without changing the role. `createStore` keeps its public API; `commit`, `undo` behave as today.

- [ ] **Step 1: Write the failing tests.** In `tests/store.test.js`: `commit no longer clones the role` (spy on `globalThis.structuredClone`; expect it is not called during `commit` or `undo`); `commit rolls back with the journal when fn throws after partial edits` (the existing rollback test must still pass and the role keeps identity); `undo does not touch the role name` (rename, then undo an earlier edit: name stays). In `tests/csv.test.js`: `previewCsvImport returns the summary of importCharactersFromCsv and leaves the role untouched` (compare against a real import on a clone; also with duplicates and blank names).
- [ ] **Step 2: Run** the two files — expect the new tests FAIL.
- [ ] **Step 3: Implement.** `commit(fn)`: new journal, `recordInto(journal, () => fn(role))`; on a throw `revert(role, journal.entries)` and rethrow; otherwise `history.record(journal.entries)` (always, even if empty, as today). `undo()`: `revert(role, entries)`; remove `replaceContents` and the name workaround. In `map.js` use `setPositions(r, positions)` and `setPosition(r, node.id, [node.x, node.y])`. In `topbar.js` replace the `structuredClone(store.activeRole())` trial with `previewCsvImport` and only commit when `added > 0`.
- [ ] **Step 4: Grep every `store.commit(` callback** in `src/ui/*.js` (`characters.js`, `matrix.js`, `map.js`, `topbar.js`) and confirm each only mutates the role through the model primitives (`addCharacter`, `updateCharacter`, `removeCharacter`, `setRelation`, `setPositions`, `setPosition`, `importCharactersFromCsv`). Route any direct write through a primitive (add one to `role.js` with a journal entry and a test if needed) and list what you found in the progress entry.
- [ ] **Step 5: Run** `npm test` and `npm run build` — expect PASS.
- [ ] **Step 6: Extend `bench/bench.js`** with "heap after 60 commits" using the new store and `undo` timing; rerun `npm run bench` and compare with the baseline.

##### Phase 2 gate

Automated: `npm test`, `npm run build`, `npm run bench` (undo heap for 60 steps no longer grows with the role; record the numbers).
Manual (user): undo and Ctrl+Z after editing a cell, moving a node, adding, hiding and deleting a character (with relations), generating the map, and importing a CSV; each step returns exactly to the previous state.

---

### Phase 3: Loading screen, sliced map generation, Barnes–Hut

**Goal:** Generating the map on a large role shows progress, can be cancelled, and never freezes the window; maps up to 300 characters stay identical.

##### Task 5: Loading screen

**Files:**
- Create: `src/ui/loading.js`, `tests/loading.test.js`
- Modify: `src/styles.css` (overlay, colors from the existing theme variables), `src/main.js` (create it and pass it on)

**Interfaces:**
- Produces: `createOverlayTimer(delayMs, { show, hide }, timers = globalThis): { cancel(): void }` — calls `show` after `delayMs` unless `cancel()` came first; `cancel()` calls `hide` only if `show` ran. `createLoading(): { start(options?: { message?: string, cancellable?: boolean, delay?: number }): Task }` with default `delay` 300; `Task = { progress(fraction: number | null, message?: string): void, signal: AbortSignal, finish(): void }`; starting while another task is active throws `Error('Loading already active')`. `withLoading(loading, options, work: (task: Task) => Promise<T>): Promise<T>` — starts, yields one macrotask (so the page can paint), runs `work`, always finishes, and on a memory failure shows `describeFailure(error)` in an alert and rethrows. `describeFailure(error): string` — for `RangeError`, `QuotaExceededError` or a message containing `memory` returns `Se ha agotado la memoria. No se ha cambiado nada; usa «Guardar» para conservar tu trabajo.`, otherwise `No se ha podido completar la operación.`.
- Overlay DOM: one element `role="status"` `aria-live="polite"` appended to `document.body`, with the message, a `<progress>` (indeterminate when the fraction is `null`; shows "mensaje 40 %" otherwise), and a `Cancelar` button only when `cancellable` (calls the task's `AbortController`). While visible, every other child of `document.body` is set `inert` (so clicks and Ctrl+Z cannot reach the app) and restored on hide.

- [ ] **Step 1: Write the failing tests** with `vi.useFakeTimers()`: `shows nothing before the delay` (finish at 299 ms: `show` never called, `hide` never called); `shows after the delay and hides on cancel` (`show` at 300 ms, `hide` once on `cancel`); `cancel twice is harmless`; `describeFailure` maps `RangeError`, an error named `QuotaExceededError`, and a plain error to the three strings above.
- [ ] **Step 2: Run** `npx vitest run tests/loading.test.js` — expect FAIL.
- [ ] **Step 3: Implement** the pure parts first, then the DOM part (not unit-tested; checked in the gate). Wire `createLoading()` in `main.js` and pass it to `mountTopbar` and `mountMap` as the option `loading`.
- [ ] **Step 4: Run** `npx vitest run tests/loading.test.js` — expect PASS; `npm run build` OK.

##### Task 6: `buildLinks` by relations

**Files:**
- Modify: `src/layout/force.js`
- Test: `tests/force.test.js`

**Interfaces:**
- `buildLinks(role): { nodes, links }` — same signature and the same output as today, including link order (sorted by the visible-character index of `a`, then of `b`), computed in one pass over `role.relations` instead of every pair.

- [ ] **Step 1: Capture golden numbers before changing `force.js`.** Print, with the current code, `computeLayout` for two fixtures: (a) 40 nodes in a ring plus 10 chords, seed 1; (b) exactly 300 nodes, the same pattern, seed 7. Paste into the test file, rounded to 6 decimals, the first 5 nodes' coordinates and the sum of all x and all y of each fixture.
- [ ] **Step 2: Write the tests.** `golden: layouts up to 300 nodes are unchanged` (the pasted numbers; must pass before and after every change in this phase); `buildLinks equals the old all-pairs implementation` — keep the old implementation inside the test file as `referenceBuildLinks` and compare on 30 seeded random roles (mixed one-way, mutual, negative, cancelling pairs, hidden characters).
- [ ] **Step 3: Run** — the golden test passes, the equality test passes trivially against itself; then implement: build a `Map` from visible id to index, walk `Object.keys(role.relations)`, split each key once, add `v` to a numeric pair key (`low * visibleCount + high`) when both ends are visible; links are the sorted pair keys with sum ≠ 0, `w = sum / 2`, normalized by the maximum |w| as today.
- [ ] **Step 4: Run** `npm test` — expect PASS.

##### Task 7: Sliced layout

**Files:**
- Modify: `src/layout/force.js`
- Test: `tests/force.test.js`

**Interfaces:**
- Produces: `createLayout(nodes, links, options): { step(maxMs: number): boolean, progress(): number, result(): Record<id,[x,y]> }` — `step` runs whole iterations until `maxMs` of wall time has passed and returns `true` when all iterations are done; `progress()` is 0..1. `computeLayout(nodes, links, options)` keeps its signature and result (it runs `createLayout` to completion). `computeLayoutAsync(nodes, links, options, { onProgress, signal, sliceMs = 12 } = {}): Promise<Record<id,[x,y]>>` — loops `step(sliceMs)`, calls `onProgress(fraction)` after each slice, yields with `setTimeout(0)`, and rejects with `DOMException('Aborted', 'AbortError')` as soon as `signal` is aborted. `layoutIfUnplacedAsync(role, { signal, onProgress } = {}): Promise<void>` — as `layoutIfUnplaced`, assigning `role.positions` directly (no undo step), using `computeLayoutAsync`.

- [ ] **Step 1: Write the failing tests.** `computeLayoutAsync gives the same positions as computeLayout` (fixture (a) and a 400-node fixture, same seed); `reports increasing progress ending at 1`; **Review Focus 2:** `abort rejects with AbortError and leaves the input untouched` (abort after the first `onProgress`; the role used to build `nodes`/`links` is unchanged; no positions returned); `layoutIfUnplacedAsync does nothing when positions exist`.
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Refactor** the iteration loop into `createLayout` without changing the arithmetic; the golden test from Task 6 must keep passing.
- [ ] **Step 4: Run** `npm test` — expect PASS.

##### Task 8: Barnes–Hut above 300 nodes

**Files:**
- Modify: `src/layout/force.js`
- Test: `tests/force.test.js`

**Interfaces:**
- `computeLayout` / `createLayout` options gain `exactBelow = 300` and `theta = 0.8`. With `n <= exactBelow` the repulsion code is today's all-pairs loop, untouched. With `n > exactBelow` the repulsion comes from a quadtree rebuilt each iteration (center of mass and node count per cell; a cell is used as one body when `size / distance < theta`); attraction, negative-weight repulsion, gravity, cooling and the seed are unchanged.

- [ ] **Step 1: Write the failing tests.** `two cliques of 200 joined by one weak link: mean distance inside a clique is under half the mean distance between cliques` (the same test passes with `exactBelow: Infinity` as the reference); `350 nodes without links give finite coordinates`; `coincident initial positions stay finite above 300 nodes` (350 nodes, `iterations: 5`, with a hook-free approach: build nodes and links so several share a position by passing a tiny `k`, or call the exported tree builder directly if you export one for testing); `5000 nodes with 20 links each finish`: no time assertion, only that the result has 5000 finite pairs (use `iterations: 20` to keep the test short); the golden test still passes.
- [ ] **Step 2: Run** — expect the new tests FAIL.
- [ ] **Step 3: Implement** the quadtree with typed arrays (no per-node objects); cap the depth (about 40) and treat coincident points deterministically as the exact loop does.
- [ ] **Step 4: Run** `npm test` — expect PASS. Extend `bench/bench.js` with `computeLayout` at the dense 1000 profile (the attraction loop still visits about 500,000 links per iteration; a slow result is expected and accepted) and at sparse 5000; record both.

##### Task 9: Use the loading screen in the app

**Files:**
- Modify: `src/ui/map.js`, `src/ui/topbar.js`, `src/ui/characters.js` only if it shows the old "Generando…" text, `src/styles.css` (remove the old `busy` indicator rules)
- Test: manual (gate)

**Interfaces:**
- Consumes: `withLoading`, `computeLayoutAsync`, `layoutIfUnplacedAsync` (Tasks 5, 7).
- `generate(reseed)` flow: `withLoading(loading, { message: 'Generando mapa…', cancellable: true }, async (task) => { buildLinks; positions = await computeLayoutAsync(nodes, links, { seed }, { onProgress: (f) => task.progress(f), signal: task.signal }); store.commit(r => setPositions(r, positions)) })`. An `AbortError` is swallowed: no commit, `needsFit` unchanged, no message. If the active role changed while it ran, nothing is committed.
- File load (`topbar.js`): wrap read, `parseRoleFile` and `layoutIfUnplacedAsync` in `withLoading` with `'Cargando archivo…'` (not cancellable, indeterminate). Save: `'Guardando archivo…'`. CSV import: `'Importando CSV…'`.

- [ ] **Step 1: Implement** the three flows above; remove the old `busy` element and its CSS; keep the hint text logic.
- [ ] **Step 2: Run** `npm test`, `npm run build` — expect PASS.
- [ ] **Step 3: Drive the built page** in headless Chrome with a generated 1000-character dense role loaded through the real file input, and a sparse 5000 one: generation shows the overlay with a moving percentage, Cancelar leaves the map and Deshacer exactly as before, finishing places the nodes, Ctrl+Z during the overlay does nothing, a small role never flashes the overlay.

##### Task 9b: Fast file parsing and overlay before parsing (added 2026-12-20 after a diagnosis)

**Why:** the Task 9 browser run showed that loading a large file blocked the window for 49 s (dense 1000) and 117 s (sparse 2500), and sparse 5000 never loaded, with no overlay. The diagnosis found `parseRole` (`src/model/fileFormat.js`) called `setRelation` for every pair, and each call did two linear `findCharacter` lookups: O(n³). The overlay could not paint either, because the 300 ms timer cannot fire while the parse holds the thread.

**Files:** Modify `src/model/fileFormat.js`, `src/ui/topbar.js`; Test: `tests/fileFormat.test.js`.

**Done:** `parseRole` writes the stored relations directly (no per-pair lookup; same validation, same errors, same stored shape: a verbatim copy of the old path in the tests proves equal output on seeded random valid and corrupt files, and a guard test counts `Array.prototype.find` calls); `topbar.js` shows the overlay immediately (`delay: 0`) for files over 1 MB (`IMMEDIATE_OVERLAY_BYTES`) and keeps the 300 ms default for small files. Result: parse of dense 1000 5.7 s → 1.3 s, sparse 2500 122 s → 0.2 s, sparse 5000 never → 0.5 s.

**Left for later:** the `addCharacter` name check is O(n²) (about 1 s at 1000 characters): Phase 5 candidate. `saveAll` and `buildModel` costs: Phases 4 and 5.

##### Task 9c: Fixed node size (added 2026-12-20 at the user's request)

**Why:** with a role of 500 fully connected characters the node radius (`16 + 3·√degree` world units in `src/ui/map.js`) reached about 83, far above the layout spacing (k = 130), so nodes overlapped and nothing could be told apart. The user decided that the size must not depend on the number of relations; only the lines show them.

**Files:** Modify `src/ui/map.js` (where `n.r` is computed, and anything that reads `degree` only for the radius); Test: `tests/` for the map model builder if one exists (`buildModel` is exported?), otherwise a small unit test of the radius rule extracted as a named constant.

**Interfaces:** every node has `r = NODE_RADIUS` (a named constant, **20** world units: my call, between today's smallest, 16, and the usual 22 of a character with 4 relations). Hit-testing, name placement, the PNG export bounds and the label layout keep reading `n.r`, so they follow. The layout (`force.js`) never reads `r`: positions are unchanged.

- [ ] **Step 1:** write the failing test: all nodes of a role with different numbers of relations have the same `r`.
- [ ] **Step 2:** replace the formula by the constant; remove `degree` if nothing else uses it.
- [ ] **Step 3:** `npm test`, `npm run build`; compare screenshots of the example role before and after (the look changes only in node size) and of dense-500 (nodes now distinguishable).

##### Phase 3 gate

Automated: `npm test`, `npm run build`, `npm run bench`.
Manual (user): generate the map of the example role (no overlay flash, same map as before); load a large generated role and watch the progress, cancel once, let it finish once; the window never shows "no responde" in the browser or the `.exe` (`npm run build:exe`).

---

### Phase 4: Autosave in IndexedDB

**Goal:** Autosave scales with the edit, survives large roles, and the old data migrates safely.

##### Task 10: IndexedDB storage module

**Files:**
- Create: `src/model/storage.js` (new content), `src/model/legacyStorage.js` (the current `storage.js`, moved with `git mv`, keeping `loadAll` renamed `readLegacy` and `backupUnreadable` renamed `backupLegacyUnreadable`; `saveAll` is deleted), `tests/storage.test.js` (new), `tests/legacyStorage.test.js` (the old tests, trimmed to the read functions)
- Modify: `package.json` (`npm install -D fake-indexeddb`)

**Interfaces:**
- Produces: `openStorage({ name = 'friends' } = {}): Promise<Storage | null>` — `null` when IndexedDB is missing or fails to open. `Storage` has:
  - `load(): Promise<{status:'empty'} | {status:'unreadable'} | {status:'ok', roles: Role[], activeId: string, dirtyIds: string[]}>`
  - `save({ roles, activeId, dirtyIds, changedIds }): Promise<'saved' | 'conflict' | 'failed'>` — one readwrite transaction over the stores `roles` (key `id`, value `{ id, name, characters, relations, positions }`, the in-memory form, not v1) and `meta` (key `'state'`, value `{ order: id[], active, dirty: id[], revision: number }`); writes only the roles in `changedIds`, deletes stored roles that are no longer in `roles`, and compares `meta.revision` with the one this tab last read or wrote, returning `'conflict'` without writing when they differ; on success increments the revision and remembers it.
  - `backupUnreadable(): Promise<'kept' | 'failed'>` — copies the raw stored records into a `backup` store under a new key (`Date.now()`), never overwriting an earlier backup.
  - `close(): void`.
- `isStoredRole(x): boolean` (exported, used by `load`): `id` and `name` strings, `characters` an array of objects with string `id`, `name`, `color`, boolean `visible`, array `properties`; `relations` and `positions` plain objects. Any record failing it makes `load` return `unreadable`.

- [ ] **Step 1: Write the failing tests** (`import 'fake-indexeddb/auto'`, a fresh database name per test): `load on a new database is empty`; `save then load round-trips roles, active role and dirty ids exactly (generated 50-character role with relations and positions)`; `save writes only changedIds` (spy on the transaction's `put` count via a wrapper, or read back a role modified in memory but not listed: the stored copy is the old one); `a removed role is deleted from the store`; **Review Focus 3:** `a second connection that saved first makes this save return 'conflict' and leaves the stored data as the other tab wrote it`; **Review Focus 5:** `a stored role with a broken shape makes load return unreadable, and backupUnreadable keeps a copy that a later save does not overwrite`; `openStorage returns null when indexedDB is undefined` (temporarily delete `globalThis.indexedDB`).
- [ ] **Step 2: Run** `npx vitest run tests/storage.test.js` — expect FAIL.
- [ ] **Step 3: Implement.** Wrap `IDBRequest`/`IDBTransaction` in small promise helpers; every failure (quota, blocked, aborted) becomes `'failed'`, never an unhandled rejection.
- [ ] **Step 4: Run** `npm test` — expect PASS (the old tests now live in `legacyStorage.test.js`).

##### Task 11: Timed autosave, migration, asynchronous startup

**Files:**
- Create: `src/model/autosave.js`, `tests/autosave.test.js`, `src/model/migrate.js`, `tests/migrate.test.js`
- Modify: `src/model/store.js` (revision counters), `src/main.js`, `tests/store.test.js`

**Interfaces:**
- Produces in `store.js`: `store.revisionOf(id: string): number` — starts at 0 for a role, increases on every commit, undo, rename and when the role is added.
- Produces in `autosave.js`: `createAutosave(store, storage, { getIntervalMs, onProblem, timers = globalThis }): { reschedule(): void, stop(): void }` — **timed, not per change** (decision of the user, 2026-12-20). A tick fires every `getIntervalMs()` milliseconds (read again before scheduling each next tick); at a tick it calls `storage.save` with `changedIds` = roles whose `revisionOf` differs from what was last written (all roles on the first save) **only if at least one role changed**, otherwise it writes nothing. The store notifications do not trigger writes. `getIntervalMs()` returning 0 means the autosave is disabled: no tick is scheduled and nothing is written (revisions keep counting, so turning it on later writes everything that changed since the last write); there is **no write when the page closes or is hidden** (decision of the user); `reschedule()` restarts the countdown with the current interval (called when the user changes the setting); `onProblem('failed' | 'conflict')` is called once per kind; after `'conflict'` it stops writing; a save already running is waited for before the next starts.
- Produces in `migrate.js`: `migrateLegacy(storage, legacy): Promise<'migrated' | 'failed'>` — saves every legacy role with `changedIds` = all, then calls `storage.load()` and checks that each role's `serializeRole` JSON equals the legacy one; never touches `localStorage`.
- `main.js` startup, in this order: `openStorage()`; if it returned a storage, `load()`; if `empty`, `readLegacy()` and, when it returns data, `migrateLegacy` (when it returns `null` but the old key exists, `backupLegacyUnreadable()` copies it aside as today before anything is written); if `unreadable`, `backupUnreadable()` (a `'failed'` result turns autosave off, as today); if there is no stored data at all and nothing was backed up, create the example role as today. The whole startup runs under `withLoading(..., 'Cargando tus listas…')`. When `openStorage()` returns `null`, legacy data (if any) is still loaded read-only, autosave is off, and the existing "El autoguardado no está disponible…" message is shown once. Messages for `failed` and `conflict` stay as they are in `main.js` today. The one-time migration writes to IndexedDB even when the autosave is disabled. No `pagehide` or `visibilitychange` handler is registered.

- [ ] **Step 1: Write the failing tests** with `vi.useFakeTimers()` and `fake-indexeddb`: `a tick with no changes writes nothing`; `several commits inside one interval produce one save, at the tick`; `only roles whose revision changed are written`; `the interval is read again after each tick`; `reschedule restarts the countdown with the new interval`; **Review Focus 4:** `with getIntervalMs returning 0 nothing is written however many changes happen, and after reschedule() with a real interval the accumulated changes are written at the next tick`; `a conflict is reported once and later changes are not written`; `a failed save is reported once`; in `tests/store.test.js`: `revisionOf increases on commit, undo and rename and starts at 0`; in `tests/migrate.test.js`: `migrates a legacy payload and reads back equal roles`; **Review Focus 5:** `when the read-back differs (simulated by a storage whose load drops a role) it returns 'failed'` and the legacy data in `localStorage` is still there (fake `localStorage` object injected or `vi.stubGlobal`).
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement** the three pieces and rewrite the startup and the autosave block in `main.js`.
- [ ] **Step 4: Run** `npm test`, `npm run build` — expect PASS.
- [ ] **Step 5: Drive the built page in headless Chrome and Edge:** first run (example role), edit, wait for the tick (1 minute by default), reload (restored), two tabs (conflict message), a profile that has only the old `localStorage` payload (seed it by hand in the page before loading the new build) migrates and still shows all roles, blocked IndexedDB (override `indexedDB` before the app loads) shows the message and keeps the data in memory.

##### Task 11b: Autosave interval setting and the Opciones dialog (added 2026-12-20 at the user's request)

**Files:**
- Create: `src/model/settings.js`, `tests/settings.test.js`, `src/ui/options.js`
- Modify: `src/ui/topbar.js` (an `Opciones` button before the theme button), `src/main.js` (create the autosave with `getIntervalMs: () => getAutosaveMinutes() * 60000` and call `autosave.reschedule()` when the setting changes), `src/styles.css`

**Interfaces:**
- Produces in `settings.js`: `AUTOSAVE_CHOICES = [0, 1, 2, 5, 10, 15, 30, 60]` (minutes; `0` means disabled), `DEFAULT_AUTOSAVE_MINUTES = 1`; `getAutosaveMinutes(storage = globalThis.localStorage): number` — reads key `friends:settings` (JSON `{ autosaveMinutes }`); anything missing, unparsable, not in `AUTOSAVE_CHOICES` or unreadable (blocked storage) gives 1; `setAutosaveMinutes(minutes: number, storage = globalThis.localStorage): boolean` — false (nothing written) when `minutes` is not in `AUTOSAVE_CHOICES` or the write fails, true otherwise; it keeps other keys of the stored settings object.
- Produces in `options.js`: `mountOptions(button: HTMLButtonElement, { onAutosaveChange(minutes: number): void }): void` — clicking `button` opens a `<dialog>` (same styling and keyboard behavior as the tutorial dialog: Escape closes, focus returns to the button) titled `Opciones` with a labeled `<select>` `Autoguardar cada` whose options read `Desactivado`, `1 minuto`, `2 minutos`, `5 minutos`, `10 minutos`, `15 minutos`, `30 minutos`, `1 hora`, preselected with the stored value, the note `Solo se guarda si hay cambios y no se guarda al cerrar la página. Usa «Guardar» para tener un archivo.`, and a `Cerrar` button. Choosing a value calls `setAutosaveMinutes` and, when it returns true, `onAutosaveChange(minutes)`; when it returns false the select goes back to the stored value.

- [ ] **Step 1: Write the failing tests** in `tests/settings.test.js` with a small in-memory fake storage: `defaults to 1 minute when nothing is stored`; `returns a stored valid choice, including 0 (disabled)`; `falls back to 1 for 3, 61, -1, a string, null or broken JSON`; `setAutosaveMinutes rejects values outside the list and writes nothing`; `setAutosaveMinutes keeps other settings keys`; `returns 1 and false when storage throws`.
- [ ] **Step 2: Run** `npx vitest run tests/settings.test.js` — expect FAIL.
- [ ] **Step 3: Implement** `settings.js`, then `options.js`, the topbar button (Spanish label `Opciones`) and the wiring in `main.js`. The dialog works in light and dark mode (existing CSS variables).
- [ ] **Step 4: Run** `npm test`, `npm run build` — expect PASS. Drive the built page in headless Chrome: open Opciones, change to 5 minutes, reload, the select shows 5 minutes; with the default 1 minute and a fake clock (or `BENCH`-style page script that advances timers) confirm an edit is written at the tick and not before; with no edit nothing is written.

##### Task 12: Size check (the `.exe` was taken out by the user on 2026-12-20: it is built and checked once, in Phase 6)

**Files:**
- Modify: `bench/bench.js` only if useful; otherwise a throwaway page under the scratchpad

- [ ] **Step 1: In a headless browser** (not Node) generate the dense 1000 and sparse 5000 roles with the same generators, call `storage.save` with all roles changed, and record the time the main thread is blocked (a `requestAnimationFrame` gap probe) and the stored size (`navigator.storage.estimate()`).
- [ ] **Step 2: If the main thread is blocked more than 1 s, stop and report to the user** with the numbers and these options: a compact stored form (ids once, relations as typed arrays) or splitting a role into records. Do not implement either without asking. If it is under 1 s, record that and go on.
- [ ] **Step 3 (SKIPPED by the user, moved to Phase 6 Task 15):** Check the `.exe`. `npm run build:exe`, run `release/Mapa de relaciones.exe`, add a character, close, reopen: the data is back and `%LOCALAPPDATA%\friends` contains the IndexedDB files. Close any copy of the exe you started when you finish.

##### Phase 4 gate

Automated: `npm test`, `npm run build`. Manual (user): reload keeps everything; open the app with the data you had before this change (browser version only: the `.exe` is built at the very end, Phase 6): all your lists are there; make an edit, wait more than a minute, reload: the edit is there; make an edit and close the tab right away: the browser warns about unsaved changes, and the edit is NOT in the autosave (by design); open Opciones, choose another interval or Desactivado, reload: the choice is kept; with Desactivado, edit, wait several minutes, reload: the edit is gone; two tabs show the stale-tab message.

---

### Phase 5: Measure and fix the rest

**Goal:** Find what still freezes or crashes at the test range and fix only that.

##### Task 13: Measurements

**First, repair the browser harness (found stale at the Phase 4 gate):** `bench/browser/run.js` still reads `localStorage['friends:roles']` in its reload step and never waits for an autosave tick (it always fails with "autosave stored nothing"), and it looks for the file input right after `load`, before the asynchronous startup has created it. Make it wait for the input, shorten the timers (as the scratchpad scripts `task12/t12.mjs` and `task13/run13.mjs` do) or wait for a real tick, and check restore through the app instead of `localStorage`. Do this as the first step of Phase 5, with a test run on one small profile.

- [ ] **Step 1: Measure, in headless Chrome driving the built page with the two generated roles,** and write one table in `docs/progress.md` (action, dense 1000, sparse 5000, verdict "ok" or "fix"): scrolling the matrix and opening the cell editor; panning and zooming the map (frame time); opening the character list; `removeCharacter` of a character with many relations; `buildLinks` (it runs before the overlay can paint, so a block over 1 s is a "fix"); `Guardar` and `Cargar` of the `.json` v1 (time, file size, any failure); hide and show a character; CSV import of 1000 rows. Verdict is "fix" when a single action blocks the window for more than 1 s or fails.
- [ ] **Step 2: Save-file limit.** If `Guardar` or `Cargar` of the v1 file fails or exceeds 5 s at 5000 characters, do not change the format: report it to the user as the known limit that version 2 (maps-and-timeline project) solves.

##### Task 14: Fix what the table marks "fix"

Only the rows marked "fix" are done; each fix follows the same pattern: a failing test or a reproducible measurement first, then the smallest change, then the measurement again, recorded in the table. Pre-decided fixes:

- **Character list** (`src/ui/characters.js`): render only the visible rows using `visibleRange` from `src/map/viewport.js` (fixed row height); keyboard navigation and the selected row must keep working.
- **Map drawing** (`src/ui/map.js`): while panning or zooming draw the links once into an offscreen canvas and reuse it, redrawing at full quality when the view stops moving.
- **`buildLinks` over 1 s**: make it a slice-friendly generator consumed by `withLoading` between slices.
- **`removeCharacter`**: keep a per-role index only if the scan itself is over 1 s; otherwise leave it.
- **Memory failures**: make sure each heavy operation in `topbar.js` and `map.js` already goes through `withLoading` (so `describeFailure` applies); add the missing ones. Task 9's review noted that save, CSV import and file load alert twice on a memory failure (`withLoading` shows the message and the caller's catch shows another); `generate` already avoids it with `isMemoryFailure`.
- **Update (user, after testing the Phase 4 build, 2026-12-20):** loading the dense and the sparse sample files, zooming, clicking characters and panning the map no longer show the freezes. Hiding a character was re-tested afterwards and is also fine (the user judged the problem solved; reaction time is short even with 2500 characters). **The map-drawing asks below are therefore considered resolved by the user and are NOT to be built unless the Phase 5 measurements still mark a row "fix".** Before building any drawing fix, re-measure zoom, pan, click and hide/show in a real (non-headless) Chrome window on dense 500/1000 and sparse 2500/5000; only the rows that are still slow get the fix below.
- **Asked by the user after testing a 500-character fully connected role (2026-12-20), do these first in this phase:** zoom in/out freezes for about 2 s and hiding a character freezes for about 2 s in the user's window (headless measurements were 14 ms and 420 ms, so measure in a real, non-headless Chrome window with a temporary profile first). Fixes: (1) while zooming or panning, draw the map once into an offscreen canvas and show that image moved/scaled, redrawing sharp about 150 ms after the view stops; (2) a cheaper rebuild when hiding or showing a character (no full `buildModel`, and autosave serialization is already off this path after Phase 4); (3) only if still needed, simplified link drawing (no dashes, fewer strokes) above a link-count threshold, which must not change maps of 300 characters or fewer.
- **Found by the Phase 3 measurements (expected "fix" rows):** `map.js` `buildModel` (about 1.5 s at dense 1000, it also runs on every notify) and the map redraw of about 477,000 links at dense 1000 (every edit, Deshacer and show costs 2-26 s, and pan or zoom is about 25 s per frame); sparse 5000 blocks the window 31 s in Generar mapa and each edit costs about 30 s (same causes); `addCharacter`'s O(n²) name check (about 1 s of the dense 1000 load).

##### Phase 5 gate

Automated: `npm test`, `npm run build`, the measurement table complete with "ok" on every row. Manual (user): scroll and edit in a large generated role; nothing freezes.

---

### Phase 6: Final check

##### Task 15: Final verification and docs

- [x] **Step 1: Walk the spec's six success criteria** with both profiles in Chrome, Edge and the `.exe`, ticking each with output in hand; record in `docs/progress.md`.
- [x] **Step 2: Docs.** Update `README.md` and `src/ui/tutorial.js` only if they mention the 300 limit; add one line to `docs/superpowers/specs/2026-12-15-friends-design.md` under "Added after delivery" saying the cap was removed (link to the optimization design); update `CLAUDE.md` Handover with `npm run bench`; set the phase table above to ✔.
- [x] **Step 3: Final whole-branch review** by a fresh reviewer against the spec, with focus on the undo, migration and timed autosave paths; fix what it finds.

##### Phase 6 gate

Automated: `npm test`, `npm run build`, `npm run build:exe`, `npm run bench`. Manual (user): open your real lists in the browser version and in the `.exe`, edit, close, reopen.

---

#### Ideas for later (asked by the user, not scheduled, not part of this plan)

- **Locate the selected character on the map** (2026-12-20): with thousands of characters it is hard to find which node is the selected one after "Generar mapa" repositions everything. Something like highlighting or centering the selected character. Agree its design with the user before building it (it may fit the maps-and-timeline project).

<a id="2026-12-21-search-locate-implementation"></a>

*Originally `docs/superpowers/plans/2026-12-21-search-locate-implementation.md`.*

### Search, Locate and Accessibility Implementation Plan

**Closed plan.** The step boxes below were not ticked while working; the phase table and `docs/progress.md` are the record of what was done. Later work may have changed what this plan describes.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a search bar that lights up matching characters (by name or property) in the list and on the map, a "locate on the map" action, and an accessibility audit with fixes.

**Architecture:** A pure matcher (`src/model/search.js`) and a tiny search state (`src/ui/search.js`) shared by the characters list and the map; both only change what they show or draw, never the role. Locate is a pure view helper plus `map.locate(id)`.

**Tech Stack:** Vite, Vitest (node environment, no DOM library: UI is checked in headless Chrome with a temporary profile), vanilla JS, Canvas 2D. Zero runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-21-search-locate-design.md` (approved 2026-12-21). Also read `CLAUDE.md` and `docs/progress.md`.

#### Phase status

Update this table when a phase is approved by the user. Status values: ☐ pending, ◐ in progress, ✔ approved by the user.

| Phase | Name | Status |
| --- | --- | --- |
| 1 | Search: matcher, bar, list filter, map highlight | ✔ approved by the user |
| 2 | Locate on the map | ✔ approved by the user |
| 3 | Accessibility audit and fixes | ✔ approved by the user |
| 4 | Docs and final check | ✔ approved by the user |

#### Execution protocol

1. Mark the phase ◐. Run its tasks in order (implement, review, next).
2. At the end of each phase: write its entry in `docs/progress.md` first (what was built, tests, numbers, "approved by user: no"), then STOP and report to the user in Spanish. Do not start the next phase before the user approves.
3. After approval: set "approved by user: yes", mark the phase ✔, commit, fast-forward `master`. Push only when the user asks.
4. Work on a branch `search-locate` from `master`. Commits end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.
5. Browser checks use headless Chrome with a TEMPORARY profile only (`bench/browser/run.js` shows how). Never touch the user's real data or `%LOCALAPPDATA%\friends`; do not build or run the `.exe` (the user asks for it at the end).

#### Global Constraints

- Zero runtime dependencies; vanilla JS; UI text in Spanish, code, comments and docs in English.
- The search state is never saved, never part of undo or the autosave, and never changes a role. No `store.commit` from search or locate.
- Map layout and maps of 300 or fewer characters stay identical; the map model must not be rebuilt on a keystroke (only a redraw).
- Search must feel instant at 2500 characters (matching 2500 characters under 20 ms in Node).
- Accessible by keyboard and screen reader; follow the existing look (light and dark themes, `src/styles.css`).
- Do not add features beyond the spec; ask first.

#### Review Focus

- Query with only spaces or colons, or accents and capitals (`ÁNGEL`, `Edad:30`): behaves like the plain words.
- Relation words: gender and plural, a type of several words, a one-way relation, a type with value 0.
- A character with no properties, or a property with an empty key or value: no crash, matches only by name or the non-empty part.
- Search active while the role changes (character renamed, deleted, role switched): the list, counter and map stay consistent, and the search resets on role switch.
- Locate on a hidden character or one without a map position: a clear Spanish message, no crash.
- More than 50 matches: ring only, no names; 2500 characters stay responsive.

---

### Phase 1: Search

##### Task 1: Matcher

**Files:** Create `src/model/search.js`, `tests/search.test.js`.

**Interfaces:**
- `parseQuery(text): string[]` (lowercase, accents removed, split on whitespace and `:`).
- `matchCharacter(character, words): boolean`.
- `typeWords(role): Set<string>` (stems of the words of every relation type).
- `searchRole(role, text, types = typeWords(role)): null | { ids: Set<string>, relations: Set<string> }` (`relations` holds matching `"from|to"` keys; `null` for an empty query). Rules: the design's "Search rules".

- [ ] Failing tests, then implementation, `npm test`, commit.

##### Task 2: Search state, bar and list filter

**Files:**
- Create: `src/ui/search.js`, `tests/searchState.test.js`
- Modify: `index.html` (the bar above `.tabs`), `src/ui/characters.js`, `src/main.js`, `src/styles.css`

**Interfaces:**
- Consumes: `searchRole` (Task 1); `store.getState()`, `store.activeRole()`, `store.revisionOf(id)`, `store.subscribe(fn)`.
- Produces: `createSearch(store)` returning `{ set(text), get(): string, ids(): Set<string> | null, relations(): Set<string> | null, count(): number, subscribe(fn): () => void }`; the role's type words are cached by revision. `ids()` is recomputed only when the query, the active role id or its revision changed (cache key), and the query is reset to `''` when the active role changes. `mountSearch(el, search, { onNext })` renders the bar: an `input type="search"` with `aria-label="Buscar personajes"` and placeholder `Buscar por nombre o propiedad…`, a counter `role="status"` ("12 de 400", empty when no query, "Sin resultados" when 0), Esc clears, Enter calls `onNext()`; above 500 characters the input is applied after a 200 ms pause. Adding a character clears the search.
- `mountCharacters(el, store, { search })`: the list shows only the characters whose id is in `search.ids()` (all when null); the counter line says "12 de 400 personajes" while filtering; a selected character that is filtered out stays selected and its editor stays open.

- [ ] **Step 1: Write the failing tests** for `createSearch` with a fake store (object with `getState`, `activeRole`, `revisionOf`, `subscribe`): `ids()` null for an empty query; matching ids after `set('edad 30')`; `count()`; the cache is reused when nothing changed (spy on the matcher or count calls through a revision that does not move); a changed revision recomputes; switching the active role id resets the query to `''` and notifies subscribers; `subscribe` returns an unsubscribe function.
- [ ] **Step 2: Run** the test: FAIL.
- [ ] **Step 3: Implement** `createSearch` and `mountSearch`. Add the bar container in `index.html` above `.tabs` (inside `#panel`). In `characters.js`, skip rows not in the ids in `renderList` (the row reuse check must compare against the filtered list) and update the counter text. Wire in `main.js` (`createSearch(store)`, `mountSearch`, pass `search` to `mountCharacters`; `onNext` is a no-op until Task 3). Style the bar to match the inputs already in the panel, both themes.
- [ ] **Step 4: Run** `npm test` and `npm run build`; then in headless Chrome (temporary profile) load `realistic-400.json`-like data (generate with `bench/generate.js`: 400 characters with properties `edad`, `magia`) and check: typing `edad 30` filters the list and the counter, Esc clears, editing a character while a search is active keeps the list consistent, switching role clears the search.
- [ ] **Step 5: Commit.**

##### Task 3: Map highlight and Enter to next

**Files:**
- Modify: `src/ui/map.js`, `src/main.js`
- Test: extend `tests/mapModel.test.js` only if a pure helper is extracted.

**Interfaces:**
- Consumes: `search.ids()`, `search.subscribe`.
- Produces: `mountMap(el, store, { loading, search })` redraws when the search changes (`scheduleDraw`, never a model rebuild). `drawMap(ctx, model, view, { ..., matchIds, matchRelations })`: with `matchIds` non-null, nodes not in it and every line that is not a matching relation are drawn at `DIM_ALPHA` (also with a selected node, whose labels show only on matching lines); the matches get a ring (a stroke wider than the selected one, in `colors.selected`); with at most 50 matches their names are drawn whatever the zoom; the selected node keeps its outline. The returned object gains `nextMatch()`: moves the view so the next matching node (in model order, wrapping around, after the last one shown) is centered with a minimum scale of 1, and returns false when there is no match. `main.js` passes `onNext: () => map.nextMatch()`.
- The export (`exportCanvas`) never draws the search highlight.

- [ ] **Step 1:** Extract the "is this node dimmed or ringed" decision into a small pure function if that makes it testable; test it (no query, query with matches, selected node plus query).
- [ ] **Step 2:** Implement the drawing, the redraw subscription and `nextMatch` (use `view` math from `src/map/viewport.js`; a new pure `centerOn(view, [wx, wy], [width, height], minScale)` is added in Task 4, so here keep the centering inline and move it in Task 4).
- [ ] **Step 3: Run** `npm test`, `npm run build`; in headless Chrome with a generated 400-character role: generate the map, search `magia`, check by pixel sampling or a screenshot that matches are ringed and the rest dimmed, Enter moves to another match, Esc restores the normal look; with 2500 characters typing a query leaves the page responsive (measure the time of one draw).
- [ ] **Step 4: Commit.**

##### Phase 1 gate

Automated: `npm test`, `npm run build`. Manual (user): type `edad 30`, a name, a property key and a value; see the list filtered, the map lit, Enter jumping between matches, Esc clearing.

---

### Phase 2: Locate

##### Task 4: Locate on the map

**Files:**
- Modify: `src/map/viewport.js`, `tests/viewport.test.js`, `src/ui/map.js`, `src/ui/characters.js`, `src/main.js`, `src/styles.css`

**Interfaces:**
- Produces: `centerOn(view, [wx, wy], [width, height], minScale = 1): view` in `viewport.js` (world point to the center of the map area, scale at least `minScale`, clamped like `zoomAt`). `map.locate(id): 'ok' | 'hidden' | 'unplaced'` (selects the node, centers it, pulses a ring for about 700 ms with `requestAnimationFrame`, honoring `prefers-reduced-motion` by skipping the pulse; returns `'hidden'` for a character not shown, `'unplaced'` for one with no position). `mountCharacters(el, store, { search, onLocate })`: right click (`contextmenu`) on a row opens a small menu with one item "Localizar en el mapa"; the editor gets a "Localizar" button; both call `onLocate(id)` and show a Spanish message in the status line when the result is `'hidden'` ("Ese personaje está oculto: marca su casilla para verlo en el mapa.") or `'unplaced'` ("Pulsa «Generar mapa» para colocarlo.").
- Menu: `role="menu"` with a `role="menuitem"` button, opens at the pointer (or at the row for the keyboard Menu key / Shift+F10, which also raise `contextmenu`), closes on Esc, click outside, scroll or blur, returns focus to the row, never opens outside the window.

- [ ] **Step 1: Write the failing tests** for `centerOn` (centers the point, keeps a larger scale, raises a smaller one to `minScale`, respects the 0.02 to 8 clamp) in `tests/viewport.test.js`.
- [ ] **Step 2: Run** the tests: FAIL. **Step 3: Implement** `centerOn`, `map.locate`, the menu and the button; replace the inline centering of Task 3 with `centerOn`.
- [ ] **Step 4: Run** `npm test`, `npm run build`; in headless Chrome: generate a map, select a character far from the center, right click the row: the menu opens, "Localizar" centers and zooms on it and pulses; the button does the same; a hidden character and an unplaced one show the messages; Esc closes the menu; with `prefers-reduced-motion` emulated there is no pulse.
- [ ] **Step 5: Commit.**

##### Phase 2 gate

Manual (user): in the browser and, at the end with the `.exe`, right click a character in the list and locate it; check that the right click works in the `.exe` (otherwise use the button).

---

### Phase 3: Accessibility audit

##### Task 5: Audit and fixes

**Files:**
- Create: `docs/accessibility-audit.md` (short report)
- Modify: whatever the audit finds that is clear and cheap (`index.html`, `src/ui/*.js`, `src/styles.css`)

- [ ] **Step 1: Automated scan.** In a temporary folder OUTSIDE the repo install `axe-core` (`npm install axe-core` there, never in the project) and run it through headless Chrome (temporary profile) on the built page with a role of about 30 characters, in light and dark themes, with the Tutorial, Opciones, the loading overlay, the character editor and the context menu open. Record violations by WCAG criterion.
- [ ] **Step 2: Manual checks by keyboard and by reading the code:** every control reachable and operable with Tab, Enter, Space and Esc; visible focus in both themes; dialogs (tutorial, Opciones) trap focus and return it on close; names and roles of the topbar buttons, the tabs (`aria-selected`, arrow keys), the list rows, the matrix cells and headers, the search bar and counter; contrast of text, dimmed text and the node ring; `prefers-reduced-motion`; the map canvas, which is not operable by keyboard: state what it offers instead (the list and matrix carry the same information; the Localizar button) and whether a text alternative of the map is worth proposing.
- [ ] **Step 3: Write `docs/accessibility-audit.md`** (what was checked, by WCAG 2.2 criterion: pass, fixed, not fixed with the reason and the effort) in at most one page.
- [ ] **Step 4: Fix** the clear and cheap findings (labels, roles, focus order, contrast tokens, focus return). Anything that changes the look noticeably, or is a new feature (for example a keyboard-navigable map), is NOT done: list it in the report and in the phase entry for the user to decide.
- [ ] **Step 5: Run** `npm test`, `npm run build`, repeat the axe scan; commit.

##### Phase 3 gate

Manual (user): read the report; try Tab through the app and the right click menu with the keyboard.

---

### Phase 4: Docs and final check

##### Task 6: Docs, review, final check

- [ ] **Step 1: Docs.** README: the search bar and "Localizar" in the usage list (one line each). Tutorial (`src/ui/tutorial.js`): one short sentence in "Explorar el mapa" about search and Localizar. `docs/superpowers/specs/2026-12-15-friends-design.md`: one line under "Added after delivery" linking the new design. `CLAUDE.md` Handover: this plan concluded. `docs/progress.md`: final summary with the tests carried out.
- [ ] **Step 2: Final whole-branch review** by a fresh reviewer against the spec (focus: the Review Focus list, no role change from search or locate, no model rebuild per keystroke); fix what it finds in one wave and re-review that wave only.
- [ ] **Step 3: Final check:** `npm test`, `npm run build`, `npm run bench` unchanged for the layout and model (no regression), headless Chrome check with a 2500-character role.

##### Phase 4 gate

Manual (user): approve; then the user asks for the `.exe` (build only after asking before touching `%LOCALAPPDATA%\friends`), and for the push to GitHub.

---

#### Ideas for later (not part of this plan)

- A keyboard-navigable map or a text description of the map, if the audit recommends it.
- A multi-selection or "select all matches".

<a id="2026-12-22-maps-implementation"></a>

*Originally `docs/superpowers/plans/2026-12-22-maps-implementation.md`.*

### Physical Maps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Physical maps with layers, places, characters, relations and groups, per scene of the existing timeline, with "Aplicar a las escenas siguientes".

**Architecture:** Each scene gains `maps`, `spots` and `groups`. These are **never mutated, only replaced**, so scenes share them safely, undo is one journal entry holding the previous value, and storage writes only map contents it has not written yet. Images are immutable and kept once per role.

**Tech Stack:** Vite, plain JavaScript, Canvas 2D, IndexedDB, Vitest, fake-indexeddb. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-22-maps-design.md` (read it with this plan; it holds all behavior).

#### Phase status

**Closed plan.** The task boxes below were not ticked while working; this table is the state.

| Phase | Status (2026-12-24) |
| --- | --- |
| 1-5 | ✔ approved |
| 6-7 | ✔ approved |

#### Global Constraints

- Zero runtime dependencies; single `index.html` that works from `file://`; CSP in `index.html` unchanged (`img-src data: blob:` already allows the images).
- UI text in Spanish; code and docs in English.
- Backgrounds: PNG input only, up to 20 MB, reduced to 4096 px per side, stored as PNG or WebP (0.9), whichever is smaller; all backgrounds in use by a list at most 300 MB.
- Never lose user data: file versions 1 and 2 and database version 2 keep loading.
- Do not change approved behavior beyond the spec's "What changes in existing behavior".
- Pointer events only; everything done by dragging or drawing also works by keyboard; light and dark themes.
- Switching scenes under 100 ms for about 100 characters and 150 scenes, maps included.
- **Stop after each phase** for the user's review and write the `docs/progress.md` entry first. Commit after the user approves the phase. Push only when asked.
- Browser checks use a temporary profile only. Until the last phase is approved, the user tries the branch in a private window. Work on branch `maps`.

#### Review Focus

1. Data from delivery 1 (database version 2, files version 1 and 2): loads with no maps, nothing lost (Tasks 4, 5).
2. A broken or hostile file with maps (unknown image, non-PNG data URL, non-finite coordinate, bad shape): Spanish error, nothing added (Task 4).
3. A background that is not a PNG, is over 20 MB or cannot be decoded: message, nothing changes (Task 8).
4. Degenerate or concave shapes: not created when degenerate; grid cells always inside the zone (Task 1).
5. Scene or list changed while an image is being read or a shape is half drawn: it is dropped, never applied to another scene (Tasks 8, 9).

#### Shared shapes (all tasks)

```js
role.maps     = [{ id, name }]                       // replaced, never mutated
role.images   = { [imageId]: { dataUrl, width, height } }   // only grows in memory
role.mapViews = { [mapId]: { activeLayerId, layers: { [layerId]: 'faded' | 'hidden' },
                  hidden: [characterId], showAll: false, always: [characterId] } }  // not undoable

scene.maps   = { [mapId]: content }                  // replaced as a whole
content      = { id, layers: [{ id, name, imageId, places: [place] }], deleted: [id] }  // new content.id on every change
place        = { id, name, color, shape }
shape        = { type: 'polygon', points: [[x, y], …] } | { type: 'rect', x, y, w, h }
             | { type: 'circle', x, y, r } | { type: 'pin', x, y }
scene.spots  = { [characterId]: { mapId, layerId, x, y } }
scene.groups = [{ id, name, mapId, layerId, x, y, members: [characterId] }]
```

A character has a spot, or is a member of one group, or neither.

---

#### Phase 1: model, file and storage (no screen)

##### Task 1: Geometry

**Files:** Create `src/map/geometry.js`; test `tests/geometry.test.js`.

**Produces:** `PIN_RADIUS = 30`, `CELL = 50`, `isValidShape(shape): boolean`, `contains(shape, [x, y]): boolean`, `area(shape): number` (pin: 0), `bounds(shape): {x, y, w, h}`, `placeAt(places, [x, y]): place | null` (smallest area that contains the point; a pin contains within `PIN_RADIUS`), `zoneCells(shape): [[x, y]]` (row by row, centres of `CELL` squares of the bounds that are inside the shape; `[]` for a pin).

- [ ] **Step 1: Failing test**

```js
const rect = { type: 'rect', x: 0, y: 0, w: 200, h: 100 };
const L = { type: 'polygon', points: [[0,0],[200,0],[200,50],[50,50],[50,200],[0,200]] };
expect(contains(L, [25, 150])).toBe(true);
expect(contains(L, [150, 150])).toBe(false);
expect(isValidShape({ type: 'polygon', points: [[0,0],[1,1]] })).toBe(false);
expect(isValidShape({ type: 'rect', x: 0, y: 0, w: 0, h: 10 })).toBe(false);
expect(isValidShape({ type: 'circle', x: NaN, y: 0, r: 5 })).toBe(false);
expect(zoneCells(rect)).toHaveLength(8);
expect(zoneCells(rect)[0]).toEqual([25, 25]);
expect(zoneCells(L).every((p) => contains(L, p))).toBe(true);
const inner = { id: 'i', shape: { type: 'rect', x: 10, y: 10, w: 20, h: 20 } };
expect(placeAt([{ id: 'o', shape: rect }, inner], [15, 15]).id).toBe('i');
expect(placeAt([inner], [500, 500])).toBeNull();
```

- [ ] **Step 2:** `npx vitest run tests/geometry.test.js` fails (module not found).
- [ ] **Step 3:** Implement (ray casting for polygons, shoelace area).
- [ ] **Step 4:** Test passes.

##### Task 2: Maps, layers and places

**Files:** Create `src/model/maps.js`; modify `src/model/timeline.js` (defaults in `ensureTimeline`, copies in `insertCopy`), `src/model/role.js` (`createRole` starts with empty maps, images, mapViews), `src/model/journal.js`, `src/model/store.js` (`setMapView`); tests `tests/maps.test.js`, `tests/store.test.js`.

**Consumes:** `isValidShape` (Task 1).

**Produces** (all throw `RoleError` with Spanish text):
`addMap(role, name): map` (every scene gets the same content with one layer "Capa 1"), `renameMap(role, mapId, name)`, `deleteMap(role, mapId)` (every scene),
`contentOf(role, mapId): content` (scene on screen), `addLayer(role, mapId, name): layer`, `renameLayer(role, mapId, layerId, name)`, `moveLayer(role, mapId, layerId, toIndex)`, `deleteLayer(role, mapId, layerId)` (not the last one),
`addImage(role, {dataUrl, width, height}): imageId`, `setBackground(role, mapId, layerId, imageId | null)`,
`addPlace(role, mapId, layerId, {name, color, shape}): place`, `updatePlace(role, mapId, layerId, placeId, patch)`, `removePlace(role, mapId, layerId, placeId)`,
`setContent(role, sceneId, mapId, content)` (used by Task 14),
`setMapView(role, mapId, patch)`, and `store.setMapView(mapId, patch)` (bumps revision, marks unsaved, no undo step).
Journal entries: `{k:'board', scene, maps, spots, groups}` (previous references of one scene) and `{k:'mapList', maps}`.
Removed layers and places add their id to `content.deleted`.

- [ ] **Step 1: Failing tests**

```js
const role = createRole('R');
const map = addMap(role, 'Ciudad');
const layer = contentOf(role, map.id).layers[0];
newScene(role);
const shared = contentOf(role, map.id);
const pub = addPlace(role, map.id, layer.id, { name: 'Taberna', color: '#aa0000', shape: { type: 'rect', x: 0, y: 0, w: 100, h: 100 } });
expect(role.scenes[0].maps[map.id]).toBe(shared);                 // the other scene is untouched
expect(contentOf(role, map.id).id).not.toBe(shared.id);
removePlace(role, map.id, layer.id, pub.id);
expect(contentOf(role, map.id).deleted).toContain(pub.id);
expect(() => deleteLayer(role, map.id, layer.id)).toThrow('No se puede borrar la única capa del mapa.');
expect(() => addMap(role, '  ')).toThrow(RoleError);
expect(() => addPlace(role, map.id, layer.id, { name: 'x', color: '#000000', shape: { type: 'circle', x: 0, y: 0, r: 0 } })).toThrow(RoleError);
```

```js
// store: undo restores maps of every scene; view settings are not undone
store.commit((r) => addMap(r, 'A'));
const mapId = store.activeRole().maps[0].id;
store.setMapView(mapId, { showAll: true });
expect(store.isDirty()).toBe(true);
store.undo();
expect(store.activeRole().maps).toEqual([]);
expect(store.activeRole().scenes.every((s) => Object.keys(s.maps).length === 0)).toBe(true);
expect(store.canUndo()).toBe(false);
```

- [ ] **Step 2:** `npx vitest run tests/maps.test.js tests/store.test.js` fails.
- [ ] **Step 3:** Implement. One helper replaces the content of one map of one scene, noting the `board` entry; every operation goes through it.
- [ ] **Step 4:** `npm test` passes.

##### Task 3: Characters on maps and groups

**Files:** Create `src/model/placement.js`; modify `src/model/role.js` (`removeCharacter`), `src/model/maps.js` (deleting a layer or map unplaces), `src/model/journal.js`; test `tests/placement.test.js`.

**Consumes:** `placeAt`, `zoneCells`, `CELL`.

**Produces:** `placeCharacter(role, id, {mapId, layerId, x, y})` (inside a zone, snaps to the free cell nearest to the first in row order; with no free cell, keeps x, y; leaves any group), `unplaceCharacter(role, id)`, `locationOf(role, id): {mapId, layerId, place} | null`, `zoneOccupants(role, mapId, layerId): Map<placeId, id[]>`, `createGroup(role, name, characterId): group` (at the character's spot), `addToGroup(role, groupId, characterId)`, `removeFromGroup(role, groupId, characterId)` (spot at `x + CELL, y`; an empty group disappears), `moveGroup(role, groupId, {layerId, x, y})`, `renameGroup(role, groupId, name)`, `placedOn(role, sceneId, mapId, layerId?): number` (characters, group members included).

- [ ] **Step 1: Failing tests** (helper `setup()` returns role, map, layer, two characters and a 100x100 rect place)

```js
placeCharacter(role, ana, { mapId, layerId, x: 80, y: 80 });
placeCharacter(role, beto, { mapId, layerId, x: 80, y: 80 });
expect(role.spots[ana]).toMatchObject({ x: 25, y: 25 });
expect(role.spots[beto]).toMatchObject({ x: 75, y: 25 });
expect(locationOf(role, ana).place.name).toBe('Taberna');
const g = createGroup(role, 'Guardias', ana);
addToGroup(role, g.id, beto);
expect(role.spots).toEqual({});
expect(role.groups[0].members).toEqual([ana, beto]);
removeCharacter(role, ana);
expect(role.groups[0].members).toEqual([beto]);
removeFromGroup(role, g.id, beto);
expect(role.groups).toEqual([]);
addLayer(role, mapId, 'Sótano');
deleteLayer(role, mapId, layerId);
expect(role.spots).toEqual({});
```

Also: a journalled `removeCharacter` reverted with `revert` restores spots and groups of every scene.
`role.spots` and `role.groups` are aliases of the scene on screen, set by `showScene`, like `role.statuses`.

- [ ] **Step 2:** `npx vitest run tests/placement.test.js` fails.
- [ ] **Step 3:** Implement; spots and groups objects are replaced, never mutated.
- [ ] **Step 4:** `npm test` passes.

##### Task 4: File format version 3

**Files:** Modify `src/model/fileFormat.js`, `tests/fileFormat.test.js`; test `tests/fileMaps.test.js`.

**Produces:** `serializeRole` writes `version: 3` with: `imagenes: [{datos, ancho, alto}]` (only referenced), `mapas: [{nombre, vista: {capaActiva, capas, ocultos, verTodas, siempre}}]`, `contenidos: [{capas: [{id, nombre, imagen, lugares: [{id, nombre, color, forma}]}], borrados}]` (each shared content once), and per scene `mapas: {mapIndex: contentIndex}`, `ubicaciones: {charIndex: [mapIndex, layerId, x, y]}`, `grupos: [{nombre, mapa, capa, x, y, miembros}]`. `imagen` is an index or null; `forma` is the shape as is. Layer and place ids are kept, so elements still match after loading. `parseRole` accepts 1, 2 and 3.

- [ ] **Step 1: Failing tests**

```js
const data = serializeRole(roleWithMaps());          // 3 scenes, 2 sharing a content, one image in use and one not
expect(data.version).toBe(3);
expect(data.contenidos).toHaveLength(2);
expect(data.imagenes).toHaveLength(1);
expect(serializeRole(parseRole(data))).toEqual(data);
expect(parseRole(VERSION_2_SAMPLE).maps).toEqual([]);
for (const breakIt of [
  (d) => (d.imagenes[0].datos = 'data:text/html;base64,AAAA'),
  (d) => (d.contenidos[0].capas[0].imagen = 9),
  (d) => (d.contenidos[0].capas[0].lugares[0].forma = { type: 'polygon', points: [] }),
  (d) => (d.escenas[0].ubicaciones = { 0: [0, 'x', null, 1] }),
  (d) => (d.escenas[0].grupos = [{ nombre: 'g', mapa: 0, capa: 'x', x: 0, y: 0, miembros: [99] }]),
]) {
  const bad = structuredClone(data);
  breakIt(bad);
  expect(() => parseRole(bad)).toThrow(FileFormatError);
}
```

- [ ] **Step 2:** `npx vitest run tests/fileMaps.test.js` fails.
- [ ] **Step 3:** Implement. Update the existing version 2 assertions to 3.
- [ ] **Step 4:** `npm test` passes.

##### Task 5: Storage, database version 3

**Files:** Modify `src/model/storage.js`; test `tests/storageMaps.test.js`.

**Produces:** new stores `contents` (key `[roleId, id]`) and `images` (key `[roleId, id]`). Scene records hold `maps: {mapId: contentId}`; the role record holds no `images`. Contents and images are written only when their id is not stored yet, and deleted when no scene refers to them. `backupUnreadable` and `clear` cover the new stores. The upgrade from 2 only creates stores; no record is rewritten. `save` and `load` signatures unchanged.

- [ ] **Step 1: Failing tests** (spy on `IDBObjectStore.prototype.put` to count writes per store)

```js
await storage.save(state([role]));                    // 1 image, 2 contents
expect(puts('images')).toBe(1);
resetPuts();
store.renameScene(...);                                // unrelated change
await storage.save(state([role]));
expect(puts('images')).toBe(0);
expect(puts('contents')).toBe(0);
const loaded = await (await open(name)).load();
expect(serializeRole(loaded.roles[0])).toEqual(serializeRole(role));
```

Also: a database written with the version 2 layout (create it in the test with `indexedDB.open(name, 2)`) loads with `status: 'ok'` and `maps: []`; removing a background then undoing and saving restores the stored image.

- [ ] **Step 2:** `npx vitest run tests/storageMaps.test.js` fails.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` and `npm run build` pass.

##### Task 6: Measure

**Files:** Modify `bench/generate.js` (`createMapCampaign(characters, scenes, {maps, layers, places, imageBytes})`), `bench/bench.js`; `docs/progress.md`.

- [ ] **Step 1:** Profiles: 100 characters, 150 scenes, 3 maps of 3 layers with 30 places, every character placed, with images of 0, 2 MB and 10 MB per layer. Measure memory, file size, save, load, `showScene`, and the autosave write of one edit (fake-indexeddb in Node, then the built page in headless Chrome with a temporary profile).
- [ ] **Step 2:** Report the table to the user in `docs/progress.md`. If the autosave write or the file size is bad, stop and discuss before Phase 2. **Phase gate.**

---

#### Phase 2: the "Mapas" tab, maps, layers, backgrounds

##### Task 7: Tabs and map canvas

**Files:** Create `src/model/boardView.js`, `src/ui/places.js`; modify `index.html`, `src/main.js`, `src/styles.css`, `src/ui/topbar.js` (no change to its API); test `tests/boardView.test.js`.

**Produces:** `buildBoard(role, mapId): { layers: [{id, name, imageId, opacity, places}], nodes, counters, groups, edges }` (hidden layers omitted; faded `opacity: 0.35`; nodes, counters, groups and edges are `[]` until Tasks 10, 12 and 13); `mountPlaces(el, store, {search, changes, loading}) -> {redraw}`.

- [ ] **Step 1:** Test: hidden layer is absent, faded one has 0.35, unknown `mapId` gives empty lists.
- [ ] **Step 2:** It fails. **Step 3:** Implement `buildBoard`, then the UI: tab list "Relaciones" / "Mapas" above the right area with the same keyboard pattern as the panel tabs in `main.js`; map selector with "Nuevo mapa", "Renombrar", "Borrar" (confirm: `¿Borrar el mapa "X" de todas las escenas? Sus personajes quedarán sin colocar.`); canvas with pan, wheel zoom, +, −, "Ajustar" using `src/map/viewport.js`; empty message "Crea un mapa para empezar.". The relation map is redrawn correctly after switching back.
- [ ] **Step 4:** Test passes; headless check: create, rename, delete, undo, switch tabs and scenes, 320 px, no page errors.

##### Task 8: Layers and backgrounds

**Files:** Create `src/ui/layers.js` (dialog "Capas"), `src/ui/imageImport.js`; modify `src/ui/places.js`; test `tests/imageImport.test.js`.

**Produces:** `checkImageFile({type, size}): string | null` (Spanish error), `fitSize(width, height, max = 4096): [w, h]`, `smallerImage(png, webp): dataUrl`, `readBackground(file): Promise<{dataUrl, width, height}>`, `activeLayerOf(role, mapId): layer`; `setBackground` refuses past the 300 MB total.

- [ ] **Step 1: Failing test**

```js
expect(checkImageFile({ type: 'image/jpeg', size: 10 })).toBe('El fondo debe ser una imagen PNG.');
expect(checkImageFile({ type: 'image/png', size: 20 * 1024 * 1024 + 1 })).toBe('La imagen supera los 20 MB.');
expect(checkImageFile({ type: 'image/png', size: 10 })).toBeNull();
expect(fitSize(8192, 4096)).toEqual([4096, 2048]);
expect(fitSize(100, 50)).toEqual([100, 50]);
```

- [ ] **Step 2:** It fails. **Step 3:** Implement. Reading runs under `withLoading`; a decode failure shows "No se ha podido leer la imagen."; if the list or scene changed meanwhile, nothing is committed. Dialog: per layer show / faded / hidden, active layer, "Añadir", "Renombrar", "Subir", "Bajar", "Borrar" (confirm with `placedOn` count), "Fondo…", "Quitar fondo". The canvas caches one `Image` per imageId.
- [ ] **Step 4:** Test passes; headless check with a real PNG, a JPEG and a truncated PNG. **Phase gate.**

---

#### Phase 3: places

##### Task 9: Place tools and list

**Files:** Create `src/ui/placeTools.js`, `src/ui/placeList.js` (dialog "Lugares"); modify `src/ui/places.js`.

**Consumes:** `addPlace`, `updatePlace`, `removePlace`, `isValidShape`, `placeAt`.

- [ ] **Step 1:** Test in `tests/geometry.test.js` for `moveShape(shape, dx, dy)` and `resizeShape(shape, handleIndex, [x, y])` (rect corners, circle radius, polygon vertex), added to `geometry.js`; a resize that gives an invalid shape returns the original.
- [ ] **Step 2:** It fails. **Step 3:** Implement: tools "Polígono" (click points, click the first point or Enter to close, Esc cancels), "Rectángulo", "Círculo" (drag), "Chincheta" (click); name and color asked on finish; select to move, reshape by handles, rename, recolor, delete. Keyboard: with a tool active the canvas is focusable, arrows move a cursor (Shift: larger step), Enter places a point; with a place selected, arrows move it. The "Lugares" dialog lists places with their parent place and offers rename, recolor, delete. A half-drawn shape is dropped when the map, layer, scene or list changes.
- [ ] **Step 4:** Headless check: each tool by mouse and by keyboard, undo, other scenes unchanged. **Phase gate.**

---

#### Phase 4: characters, search, locate

##### Task 10: Characters on maps

**Files:** Modify `src/model/boardView.js`, `src/ui/places.js`, `src/ui/characters.js`, `src/ui/map.js` (export `drawLabel`, no behavior change), `src/main.js`; test `tests/boardView.test.js`.

**Produces:** `buildBoard` nodes `{id, name, color, x, y, r, layerId, opacity, statuses?, dead?}` and counters `{placeId, name, x, y, ids}` (only when occupants exceed `zoneCells`; those characters have no node).

- [ ] **Step 1: Failing test:** a 100x100 zone holds 4; with 5 occupants `nodes` is empty and `counters[0].ids` has 5; hidden characters (`mapViews[mapId].hidden`) and hidden layers are left out; `visible: false` characters are still shown.
- [ ] **Step 2:** It fails. **Step 3:** Implement, then the UI: drag a row from the character list onto the canvas; context menu "Poner en…" (map, layer, place) and "Quitar del mapa"; drag nodes; counter drawn as `Sala (5)` opening its list; "Ocultar personajes" control per map; the editor shows `Ubicación: Taberna` (or the map name, or "sin colocar").
- [ ] **Step 4:** Test passes; headless check by mouse and keyboard.

##### Task 11: Search and "Localizar"

**Files:** Modify `src/ui/places.js`, `src/main.js`, `src/ui/characters.js` (messages per tab), `src/ui/search.js` (no API change); test `tests/boardView.test.js`.

**Produces:** `matchSequence(role): [{mapId, layerId, id}]` in `boardView.js` (placed characters, by map then layer then name order of the list); `mountPlaces(...)` returns also `{locate(id): 'ok' | 'unplaced', nextMatch()}`.

- [ ] **Step 1:** Test the order of `matchSequence`, grouped members included.
- [ ] **Step 2:** It fails. **Step 3:** Implement: on "Mapas", search dims non-matches, Enter cycles matches switching map and layer, "Localizar" switches, centres and pulses; unplaced message "Ese personaje no está colocado en ningún mapa.". A hidden layer or hidden character is shown again by locating. On "Relaciones", everything as today.
- [ ] **Step 4:** Headless check on both tabs. **Phase gate.**

---

#### Phase 5: relations and groups

##### Task 12: Relations on maps

**Files:** Modify `src/model/boardView.js`, `src/ui/places.js`, `src/ui/map.js` (export `strokeEdges`, `drawEdgeLabel`); test `tests/boardView.test.js`.

**Produces:** `boardEdges(role, nodes, {selectedId, showAll, always}): edge[]` with the edge shape of `buildModel`.

- [ ] **Step 1:** Test: no edges by default; `always: [a]` gives only a's; `showAll` gives all pairs among nodes; grouped and counted characters have none.
- [ ] **Step 2:** It fails. **Step 3:** Implement; click on a character offers "Ver relaciones" and "Iniciar grupo"; checkboxes "Ver todas las relaciones" and, for the selected character, "Mostrar siempre sus relaciones", saved with `store.setMapView`.
- [ ] **Step 4:** Test passes; headless check.

##### Task 13: Groups

**Files:** Create `src/ui/groups.js` (member dialog); modify `src/model/boardView.js`, `src/ui/places.js`; test `tests/boardView.test.js`.

- [ ] **Step 1:** Test: `groups` items `{id, name, x, y, layerId, opacity, ids, label: 'Guardias (2)'}`; members hidden on the map are not counted.
- [ ] **Step 2:** It fails. **Step 3:** Implement: "Iniciar grupo" asks the name; drop on the circle adds; dragging the circle moves the group; pressing it lists members with "Sacar del grupo" and "Añadir…"; keyboard equivalents in the same menus.
- [ ] **Step 4:** Headless check; search and "Localizar" highlight and open the group. **Phase gate.**

---

#### Phase 6: "Aplicar a las escenas siguientes"

##### Task 14: Apply model

**Files:** Create `src/model/apply.js`; test `tests/apply.test.js`.

**Consumes:** `setContent`, `placedOn`.

**Produces:** `planApply(role, {mapId, layerId?, placeId?}): change[]` and `planPlaceDeletion(role, {mapId, layerId, placeId}): change[]` with `change = {sceneId, element: 'layer' | 'place', id, layerId, name, kind: 'add' | 'overwrite' | 'restore' | 'delete', ask: boolean, placed: number}`; `applyChanges(role, target, changes)` (only the changes passed; one journalled edit inside `store.commit`).

Rules: scenes after the one on screen only. Missing and not in `deleted`: `add`, `ask: false`. Missing and in `deleted`: `restore`, ask. Different: `overwrite`, ask (a layer differs by name or background). Only in the later scene, for layer or map scope: `delete`, ask. A place whose layer is missing adds the layer (name, no background) first; if the layer is in `deleted`: `restore`, ask. In `planPlaceDeletion` an identical copy is `delete` with `ask: false`.

- [ ] **Step 1: Failing tests**, one per rule, plus:

```js
const plan = planApply(role, { mapId });
expect(plan.every((c) => role.scenes.findIndex((s) => s.id === c.sceneId) > 0)).toBe(true);
applyChanges(role, { mapId }, plan.filter((c) => !c.ask));
expect(role.spots).toEqual(spotsBefore);
// removing a layer in a later scene unplaces those on it, and `placed` says how many
```

- [ ] **Step 2:** `npx vitest run tests/apply.test.js` fails. **Step 3:** Implement. **Step 4:** `npm test` passes.

##### Task 15: Apply screen

**Files:** Create `src/ui/applyDialog.js`; modify `src/ui/places.js`, `src/ui/layers.js`, `src/ui/placeList.js`.

- [ ] **Step 1:** Test `decide(changes, answer)` in `apply.js`: "same for the rest" answers only the same `kind`; cancel returns null.
- [ ] **Step 2:** It fails. **Step 3:** Implement: "Aplicar a las siguientes" on the selected place, on each layer and on the map; one question per conflict with scene name, element, "Sobrescribir"/"Borrar"/"Recuperar", "Dejar como está", "Hacer lo mismo con las demás", "Cancelar"; the count of characters that would be unplaced; all answers are collected before the single commit. Deleting a place offers "Borrar también en las escenas siguientes". With nothing to do: "Las escenas siguientes ya están así.".
- [ ] **Step 4:** Headless check with 30 scenes: apply, conflicts, cancel, one undo. **Phase gate.**

---

#### Phase 7: changes, export, example, docs

##### Task 16: "Ver cambios" on maps

**Files:** Modify `src/model/changes.js`, `src/model/settings.js` (view `places`), `src/ui/options.js` (label "Mapas físicos"), `src/ui/places.js`; tests `changes`, `settings`.

- [ ] **Step 1:** Test: `sceneChanges(role).moved` has ids whose spot or group (membership, layer, position) differ from the scene before; empty on the first scene; `getChangeViews().places` defaults to true.
- [ ] **Step 2:** It fails. **Step 3:** Implement; rings as on the relation map for `moved` and `characters`, on the group or counter when inside one. **Step 4:** Tests pass.

##### Task 17: PNG export

**Files:** Modify `src/ui/places.js`, `src/main.js` (`onExport` by active tab).

- [ ] **Step 1:** Test `exportArea(board, images)` in `boardView.js`: the union of backgrounds, places and nodes plus a 40 px margin; null when empty.
- [ ] **Step 2:** It fails. **Step 3:** Implement with the size limits of `exportCanvas` in `map.js`; hidden layers and characters are left out. **Step 4:** Headless: export both tabs.

##### Task 18: Example, tutorial, docs, final check

**Files:** Modify `src/ui/example.js`, `src/ui/tutorial.js`, `README.md`, `tests/example.test.js`, `CLAUDE.md` (handover), `docs/README.md`, `docs/testing.md`, `docs/conversations.md`, `docs/progress.md`.

- [ ] **Step 1:** Test: the example role has one map with at least two places and two characters placed, and one of them is elsewhere in scene 2.
- [ ] **Step 2:** It fails. **Step 3:** Implement the example, a tutorial step "Mapas" and README lines.
- [ ] **Step 4:** `npm test`, `npm run build`, `npm run bench`, `npm run bench:browser`; earlier phase checks again; axe scan of the new screens; switching scenes under 100 ms on the campaign profile.
- [ ] **Step 5:** One independent review of the whole branch; fix with a failing check first. **Phase gate.** `npm run build:exe` and merging only when the user asks.

<a id="2026-12-22-timeline-implementation"></a>

*Originally `docs/superpowers/plans/2026-12-22-timeline-implementation.md`.*

### Timeline and Statuses Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give each role a timeline of independent scenes, with character statuses and "Ver cambios".

**Architecture:** Every scene owns its relations table and statuses; `role.relations` and `role.statuses` are the very objects of the scene on screen, so matrix, map, search and file code keep reading what they read today. Scenes that have not changed their relations share one table, copied on the first write.

**Tech Stack:** Vite, Vitest (node, `fake-indexeddb`; UI checked in headless Chrome with a temporary profile), vanilla JS, IndexedDB, Canvas 2D. Zero runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-22-timeline-design.md` (approved 2026-12-22). Also read `CLAUDE.md` and `docs/progress.md`.

#### Phase status

Update when a phase is approved. Values: ☐ pending, ◐ in progress, ✔ approved by the user.

| Phase | Name | Tasks | Status |
| --- | --- | --- | --- |
| 1 | Scene model, file format v2, measurement | 1-4 | ✔ approved |
| 2 | Store, undo and autosave per scene | 5-6 | ✔ approved |
| 3 | Bottom bar, scene list, views follow the scene | 7-8 | ✔ approved |
| 4 | Statuses and "Muerto" | 9 | ✔ approved |
| 5 | Ver cambios, example, docs, final review | 10-11 | ✔ approved |

#### Execution protocol

1. Work on branch `timeline` from `master`. **`master` is fast-forwarded only after Phase 5 is approved** (a half-built version must never become the one in use). Push only when the user asks.
2. At the end of each phase: write its entry in `docs/progress.md` ("approved by user: no"), STOP and report in Spanish.
3. **The user tests only in a private window** until Phase 5: every page opened from `file://` shares the autosave, and a new build upgrades it. Say this in every phase report.
4. Never touch the user's data or `%LOCALAPPDATA%\friends`; do not build or run the `.exe` unless asked.
5. Following `CLAUDE.md`, a phase is committed only after the user approves it; the "commit" steps in the tasks are done then. Commits end with the attribution lines given by the session.

#### Global Constraints

- Zero runtime dependencies; single `index.html` from `file://`; UI text in Spanish; code and docs in English.
- An edit, move or delete in one scene never changes another scene.
- Do not change approved behavior beyond what the spec's "What changes in existing behavior" lists; raise anything else with the user first.
- Version 1 files keep loading. No character or scene limit.
- Up to about 100 characters and 150 scenes: switching scenes under 100 ms. Long operations use the existing loading screen.
- Keyboard and screen reader access, light and dark themes.

#### Review Focus

- A table shared by several scenes is edited: only the scene on screen may change (Task 2).
- The matrix editor or a dialog is open while the scene changes: nothing may be saved into the wrong scene (Task 8).
- The database upgrade fails or an older tab is open: the old data stays readable (Task 6).
- A damaged version 2 file (table or status index out of range): a Spanish message, nothing loaded (Task 3).
- Undo after switching scenes, or of an edit made in a scene that was then deleted (Task 5).

---

### Phase 1: Model, format, measurement

##### Task 1: Scene operations

**Files:** Create `src/model/timeline.js`, `tests/timeline.test.js`. Modify `src/model/role.js` (`createRole`), `src/model/journal.js`.

**Interfaces (produces):**
- Role fields: `scenes: Scene[]`, `sceneId`, `statusDefs: {id,name,color,symbol}[]` (always holds `{id:'muerto', name:'Muerto', color:'#777777', symbol:'✝'}`), `statuses`.
- `Scene = {id, name, label, tableId, relations, statuses}`; `statuses` is `{characterId: statusId[]}`.
- Invariant: `role.relations === current.relations` and `role.statuses === current.statuses`.
- `ensureTimeline(role): role` (adds one scene "Escena 1" around existing relations), `currentScene(role)`, `showScene(role, id)` (not recorded), `newScene(role): Scene` (copies the last, appends, shows), `duplicateScene(role, id): Scene` (inserts after, shows), `moveScene(role, id, toIndex)`, `deleteScene(role, id)` (throws `RoleError` on the last one; shows the previous one), `renameScene(role, id, {name, label})`.

- [x] Failing tests: `createRole` has one scene "Escena 1"; `newScene` after showing scene 1 of 3 copies scene 3 and appends; `duplicateScene` inserts after the given one; `moveScene` changes only the order (deep equal of every scene before and after); deleting the current scene shows the previous (the next for the first); the last scene cannot be deleted; `revert` of each operation restores order, content and `sceneId`; copies share `tableId` and the table object.
- [x] Implement; `npm test`; commit.

##### Task 2: Edits stay in their scene

**Files:** Modify `src/model/role.js`, `src/model/journal.js`; test in `tests/timeline.test.js`.

**Interfaces:**
- `setRelation` (same signature) first makes the current table its own: new `tableId`, shallow copy, assigned to the scene and to `role.relations`.
- `setStatus(role, characterId, statusId, on)`, `saveStatusDef(role, {id?, name, color, symbol})`, `removeStatusDef(role, id)` (removes it from every scene; `'muerto'` cannot be removed or renamed).
- `removeCharacter` clears the character from every table and every scene's statuses; its undo restores all, keeping the sharing.

- [x] Failing tests: duplicate, edit a relation in the copy, the original is unchanged (and the reverse); a status set in one scene is absent from the others; undo of a relation edit; remove a character present in 3 scenes and undo (all restored, shared tables still shared); removing a status definition and undo; empty name or symbol throws `RoleError` in Spanish.
- [x] Implement; `npm test`; commit.

##### Task 3: File format version 2

**Files:** Modify `src/model/fileFormat.js`; test `tests/fileFormat.test.js`.

**Format:** `{formato, version: 2, nombre, personajes, posiciones, estados: [{nombre, color, simbolo, muerto?}], tablas: [[[de, a, valor, tipo]]], escenas: [{nombre, etiqueta, tabla, estados: {"<personaje>": [<estado>]}}], escenaActual}`; `de`, `a`, `tabla`, statuses and `escenaActual` are indexes. Each distinct `tableId` is written once.

- [x] Failing tests: round trip of a role with 3 scenes (2 sharing a table) keeps content and sharing; a version 1 file loads as one scene with its matrix; a table, character, status or scene index out of range, a value outside -10..10, a missing or empty `escenas`, or `version: 3` throw `FileFormatError` with a Spanish message.
- [x] Implement `serializeRole` (version 2) and `parseRole` (1 and 2); update the callers' tests (`migrate`, `legacyStorage`, golden files stay version 1 inputs); `npm test`; commit.

##### Task 4: Measure a large campaign

**Files:** Modify `bench/generate.js` (`createCampaign(characters, perCharacter, scenes, seed)`: every scene changes at least one relation), `bench/bench.js`.

- [x] Test the generator (counts, every scene with its own table).
- [x] Measure 50 fully related, 100×20, 300×20 and 1000×20 characters with 150 scenes: heap, file size, serialize, parse, duplicate a scene, switch scenes, remove a character. One profile at a time.
- [x] **Stop.** Report the numbers. If 100×20 is not under 100 ms to switch, or 300×20 cannot save or load, discuss approach B before Phase 2.

---

### Phase 2: Store and autosave

##### Task 5: Store

**Files:** Modify `src/model/store.js`, `src/model/history.js` only if needed; test `tests/store.test.js`.

**Interfaces (produces):**
- `store.commit(fn)` records the scene it ran in; `store.undo()` shows that scene, then reverts.
- `store.showScene(sceneId)`: changes view only (bumps `revisionOf`, notifies, not dirty, not undoable, keeps history).
- Scene actions go through `commit`: `commit((r) => newScene(r))`.
- **Changed while building (2026-12-22):** the store keeps no per-scene revisions. `storage` compares each scene and table with what it last wrote (tables by object and by a write stamp, `touch`/`stampOf` in `timeline.js`), so only changed records are written; `storage.save` keeps its signature and `autosave.js` and `main.js` are unchanged. This replaces the `sceneRevision`, `tableRevision`, `changedScenes` and `changedTables` of the first version of this plan.

- [x] Failing tests: undo after switching scenes reverts in the right scene and shows it; undo of delete scene, then of an edit made in it; `showScene` leaves `isDirty` false and `canUndo` unchanged; a relation edit bumps only the current table's revision; removing a character bumps every table that held it.
- [x] Implement; `npm test`; commit.

##### Task 6: Autosave per scene (authorized change)

**Files:** Modify `src/model/storage.js`, `src/model/autosave.js`, `src/main.js`; tests `storage`, `autosave`, `migrate`.

**Interfaces:**
- Database version 2: `roles` holds the role without scene bodies (`sceneOrder`), new stores `scenes` (`[roleId, sceneId]`) and `tables` (`[roleId, tableId]`).
- `storage.save({roles, activeId, dirtyIds, changedIds})` as before; for each changed role it writes the role record and the changed scenes and tables, and deletes the ones no longer referenced, in one transaction.
- `storage.load()` returns complete roles with sharing restored.

- [x] Failing tests: round trip with 3 scenes and a shared table; editing one scene puts only its record and table (spy on `put`); deleting a scene or role removes its records; a version 1 database opens, its roles become one-scene timelines, and the raw old records are copied to `backup` inside the upgrade and never deleted; a failing upgrade leaves version 1 intact; stale-tab conflict unchanged.
- [x] Implement; `npm test`, `npm run build`; headless Chrome: build from `master`, save data, open the new build in the same temporary profile, everything is there; commit.

---

### Phase 3: Screen

##### Task 7: Bottom bar and scene list

**Files:** Create `src/ui/timeline.js`, `src/model/sceneNav.js` (pure), `tests/sceneNav.test.js`; modify `index.html`, `src/main.js`, `src/styles.css`.

**Interfaces:** `stepScene(role, delta): sceneId` (stops at the ends); `mountTimeline(el, store)`.

**Behavior:** bar under the whole layout: "◀" "▶" (labels "Escena anterior", "Escena siguiente"), a range input, "Name · label (3 de 30)", button "Escenas". The button opens a dialog with the list: select a scene to show it; "Nueva", "Duplicar", "Renombrar", "Subir", "Bajar", "Borrar" (confirm; disabled for the last one). "Ver cambios" is added in Task 10.

- [x] Failing tests for `stepScene`; implement; `npm test`, build.
- [x] Headless Chrome: every action by mouse and keyboard, focus returns, both themes, 320 px width without horizontal scroll, 150 scenes. Commit.

##### Task 8: Views follow the scene

**Files:** Modify `src/ui/matrix.js`, `src/ui/map.js`, `src/ui/topbar.js` as needed.

- [x] Headless Chrome first (expected to fail where noted): switch scene with the matrix editor open (**the editor must close**); start "Generar mapa" and switch scene (nothing is committed); search active while switching (list, counter and map follow); node positions identical in every scene; "Guardar" then "Cargar" keeps all scenes; CSV import adds characters to every scene.
- [x] Fix; `npm test`, build; commit.

---

### Phase 4: Statuses

##### Task 9: Statuses on screen

**Files:** Create `src/model/statusView.js` (`statusSymbols(role, characterId): string`, `isDead(role, characterId): boolean`), `src/ui/statuses.js` (dialog "Estados"); modify `src/ui/characters.js`, `src/ui/matrix.js`, `src/ui/map.js`, `src/styles.css`; test `tests/statusView.test.js`.

**Behavior:** character editor section "Estados en esta escena" with one checkbox per definition and a button "Editar estados…" (dialog: add, rename, color, symbol, delete with confirmation). Symbols by the name in the list, matrix headers and map labels (also in the PNG); dead characters drawn gray with ✝; their relations stay editable. Accessible names include the status names.

- [x] Failing tests (order of symbols = order of definitions; no status gives ''); implement; `npm test`, build; headless Chrome; commit.

---

### Phase 5: Changes, example, close

##### Task 10: Ver cambios

**Files:** Create `src/model/changes.js`, `tests/changes.test.js`; modify `src/ui/timeline.js`, `matrix.js`, `map.js`, `characters.js`, `options.js`, `src/model/settings.js`.

**Interfaces:** `sceneChanges(role): {relations: Set<"from|to">, removed: Set<"from|to">, characters: Set<id>}` compared with the previous scene in the current order (empty on the first; `characters` = statuses changed). Settings: which of matrix, map and list highlight (all on).

- [x] Failing tests: changed value, changed type, added, removed, status added and removed, first scene, result follows a move.
- [x] Toggle "Ver cambios" in the bar (not saved); highlights in each view, removed relations as faint marked lines; checkboxes in Opciones. `npm test`, build, headless Chrome; commit.

##### Task 11: Example, docs, final check

**Files:** `src/ui/example.js`, `src/ui/tutorial.js`, `README.md`, `CLAUDE.md`, `docs/progress.md`, `tests/example.test.js`.

- [x] Example role: 3 scenes with relation changes and statuses (failing test first). Tutorial step and README lines for scenes and statuses.
- [x] Final whole-branch review by a fresh reviewer; fix in one wave.
- [x] `npm test`, `npm run build`, `npm run bench`; accessibility scan of the new screens. Commit (waits for approval).

<a id="2026-12-23-drawing-implementation"></a>

*Originally `docs/superpowers/plans/2026-12-23-drawing-implementation.md`.*

### Drawing Tools Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Closed plan.** The step boxes below were not ticked while working; the phase table and `docs/progress.md` are the record of what was done.

**Goal:** Draw a whole map by hand, layer by layer, inside the maps tab.

**Architecture:** A layer of a map content gets an optional `drawing`: a background color and a list of marks. Drawing and marks are immutable, replaced with a new id on every change, and written once in the file and the autosave, as fog is. Living inside the layer, a drawing follows the layer through scenes, apply, deletion and undo.

**Tech Stack:** Vite 8, plain JavaScript, canvas 2D (`Path2D`), IndexedDB, Vitest + fake-indexeddb. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-23-drawing-design.md`

#### Global Constraints

- Zero runtime dependencies; one `index.html` that works from `file://`; UI text in Spanish; code and docs in English; no extra features.
- **Do not change approved behavior without the user's authorization.** What this plan modifies: a button and bar on the maps tab; "Aplicar capa / mapa" also carry drawings; export and "Ajustar" count them; file format 4 -> 5; autosave database 4 -> 5 (older builds open neither). Files of versions 1 to 4 and the current autosave keep loading.
- Switching scenes under 100 ms with about 100 characters and 150 scenes; panning stays fluid (under 16 ms a frame) on a layer with 1000 marks.
- An unchanged drawing is never repeated in the file or the autosave.
- Browser checks use a temporary profile only. Tests never touch the user's real data.
- Work on branch `draw`. Commit per task. No push unless the user asks.

#### Review Focus

1. A brush press that does not move: it paints a dot, as one undo step (Task 1).
2. The eraser over nothing: no undo step, no new ids (Task 1).
3. A later scene whose drawing was cleared on purpose: applying asks, it is not silently drawn again (Task 9).
4. A hostile file (mark index out of range, coordinates like 1e12, endless text, unknown kind): refused with a Spanish message, nothing loaded (Task 2).
5. A mark moved after being erased: its gaps move with it; what is drawn later is not erased (Tasks 1, 4).

#### Phase status

| Phase | Name | Tasks | Status |
| --- | --- | --- | --- |
| 1 | Model, file, autosave, painting, measurement | 1-4 | ✅ approved 2026-12-23 |
| 2 | Drawing mode | 5-6 | ✅ approved 2026-12-23 |
| 3 | Select, text, grid | 7-8 | ✅ approved 2026-12-23 |
| 4 | Apply to later scenes | 9 | ✅ approved 2026-12-23 |
| 5 | Docs and final review | 10 | ✅ approved 2026-12-23 |

At the end of each phase: write its entry in `docs/progress.md` ("approved by user: no"), update `docs/testing.md` and `docs/conversations.md`, then stop and report in Spanish.

#### Data

```js
layer.drawing  // absent: never drawn
  = { id, fill: '#rrggbb' | null, marks: Mark[] }   // marks: [] means cleared on purpose
Mark = { id, kind: 'stroke', color, width, points }            // brush and line; points [[x, y]]
     | { id, kind: 'shape', color, width, filled, shape }      // rect, circle, polygon as places use
     | { id, kind: 'text', color, size, x, y, text }           // text: 1..200 characters
// any mark may carry: dx, dy (moved), gaps: [{ r, points }] (erased, in the mark's own coordinates)
```

---

### Phase 1: Model, file, autosave, painting, measurement

##### Task 1: Drawing model

**Files:** Create `src/model/drawing.js`, `tests/drawing.test.js`. Modify `src/model/maps.js` (export what `drawing.js` needs to replace a content without the `JSON.stringify` comparison of `edit`).

**Interfaces — Produces:**
- `drawingOf(role, mapId, layerId)` -> drawing | null
- `addMark(role, mapId, layerId, mark)` (without id) -> id
- `eraseMarks(role, mapId, layerId, { r, points })`
- `moveMark(role, mapId, layerId, markId, dx, dy)`, `removeMark(role, mapId, layerId, markId)`
- `setFill(role, mapId, layerId, colorOrNull)`
- `hitMark(marks, point, tolerance)` -> id | null (topmost; erased parts do not count)
- `markBounds(mark)` -> `{x, y, w, h}`; `drawingBounds(drawing)` -> box | null (text width estimated as `length * size * 0.6`)
- `isMark(mark)` -> boolean

- [ ] **Step 1: Failing tests:** `a mark is added and undone`; `a one-point stroke is kept`; `eraser over nothing makes no undo step`; `eraser gives a gap only to the marks it touches, keeping the points near each`; `a mark drawn after erasing has no gap`; `moving keeps the gaps with the mark`; `removing the last mark leaves marks: []`; `a fill alone makes a drawing; setting the same fill adds no step`; `hitMark takes the topmost and skips erased parts`; `an edit in one scene leaves the drawing of the others`; `invalid marks are refused` (bad kind, color, width, coordinates, empty or 201-character text).
- [ ] **Step 2:** `npx vitest run tests/drawing.test.js` -> FAIL.
- [ ] **Step 3:** Implement. Strokes go through `makeStroke` of `fog.js` (with `r = width / 2`) for thinning, rounding and the 2000-point limit; colors through `normalizeColor`; errors are `RoleError` in Spanish. Each change builds a new content, layer, drawing and changed mark; the rest are the same objects.
- [ ] **Step 4:** `npm test` -> all pass. Commit `feat: drawing model`.

##### Task 2: File format version 5

**Files:** Create `src/model/fileDrawing.js`, `tests/fileDrawing.test.js`. Modify `src/model/fileMaps.js`, `src/model/fileFormat.js`, tests that assert version 4.

**Interfaces — Produces:** `serializeDrawings()` -> `{ layer(layer) -> {} | { dibujo: index }, fields() -> { figuras, dibujos } }`; `parseDrawings(data, fail)` -> `(layerEntry) -> drawing | undefined`. File: `version: 5`; `figuras` (each mark once), `dibujos: [{ fondo, figuras: [index] }]`; a layer in `contenidos` carries `dibujo`.

- [ ] **Step 1: Failing tests:** `round trip keeps fill, the three kinds, offsets and gaps`; `a drawing shared by many scenes is written once`; `a mark shared by two drawings is written once`; `a cleared drawing stays cleared`; `versions 1 to 4 load with no drawing`; `a hostile file is refused` (one case each: index out of range, coordinate 1e12, 201-character text, unknown kind, `__proto__`).
- [ ] **Step 2:** `npx vitest run tests/fileDrawing.test.js` -> FAIL.
- [ ] **Step 3:** Implement, with field names in Spanish like the rest of the file; validate with `isMark`.
- [ ] **Step 4:** `npm test`. Commit `feat: drawings in the file format`.

##### Task 3: Autosave

**Files:** Modify `src/model/storage.js`; create `tests/storageDrawing.test.js`.

**Interfaces:** database `VERSION = 5`; stores `drawings` (key `[roleId, id]`: fill and mark ids) and `marks` (key `[roleId, id]`), both written only when not stored yet, as `fogs` and `strokes`; a stored content holds the drawing id.

- [ ] **Step 1: Failing tests:** `save and load keep drawings and their sharing`; `a second save after one stroke writes one mark, one drawing and one content`; `a version 4 database opens and keeps its lists`.
- [ ] **Step 2:** run -> FAIL. **Step 3:** implement. **Step 4:** `npm test`. Commit `feat: drawings in the autosave`.

##### Task 4: Painting and measurement

**Files:** Create `src/ui/drawPaint.js`. Modify `src/ui/fogPaint.js` (`createFogCache(paint = paintFog)`, so both use one cache), `bench/generate.js` (`createDrawCampaign(n, scenes, { marks = 1000 })`), `bench/bench.js`.

**Interfaces — Produces:** `paintDrawing(canvas, marks, view, size, unused, dpr, from)` with the signature of `paintFog`. A mark with gaps is painted and cut on a spare canvas, copying only its own box.

- [ ] **Step 1:** Implement the painter and the campaign (every layer of every map with `marks` strokes, shapes and texts, one in ten partly erased, grown scene by scene).
- [ ] **Step 2:** `npm run bench` with the new profile (file size, save, load, switch) and a headless Chrome script: first paint, pan frame, one more mark, autosave write, at 1366 x 768 with 1000 and 5000 marks.
- [ ] **Step 3:** If panning is over 16 ms or switching over 100 ms at 1000 marks, stop and report before going on. Commit `feat: paint drawings; measure`.

---

### Phase 2: Drawing mode

##### Task 5: The "Dibujar" bar

**Files:** Create `src/ui/drawTools.js`. Modify `src/ui/places.js` (the `fogOn` flag becomes `mode: 'places' | 'fog' | 'draw'`; drawing in `drawGround`; `stopDrawing()` in the returned object), `src/main.js` (call it when the relation tab is shown), `src/styles.css`.

**Interfaces — Consumes:** Task 1 and Task 4. **Produces:** `createDrawTools({ store, mapId, view, center, redraw, onChange, shown, focusMap, leave })` with the shape of `createFogTools` (`bar, tool, hint, sync, reset, down, move, up, cancel, click, key, draw`).

Bar, in order: "Mover", "Pincel", "Línea", "Rectángulo", "Círculo", "Polígono", "Goma"; color (`<input type="color">`, default `#808080`); width "Fino / Medio / Grueso" = 3 / 8 / 20 map units (eraser radius 10 / 25 / 60); "Relleno"; "Fondo" (color and "Sin fondo", default); "Capa" (chooser that sets `activeLayerId`); "Listo".

Behavior: "Dibujar" sits next to "Niebla"; entering one leaves the other. While on, no character, group or place is hit, moved or selected, and the relation bar is hidden. Entering the player view leaves the mode, and leaving that view does not restore it. Entering again keeps tool, color, width and fill. Esc drops what is in progress, else leaves, wherever the focus is (not with a dialog open, not on key repeat). "Listo" and Esc give the focus to "Dibujar". A hidden layer shows the existing message. Each layer paints: fill (whole visible area), image, drawing, places, fog.

- [ ] **Step 1:** Failing tests in `tests/drawing.test.js` for the mark each tool makes from its points (`markFrom(tool, points, style)` -> mark | null, in `drawing.js`: line is a two-point stroke; rect, circle and polygon too small give null).
- [ ] **Step 2:** Implement `markFrom`, then the bar and the mode. Pointer and keyboard as in `fogTools.js`.
- [ ] **Step 3:** `npm test`, `npm run build`. Headless Chrome: every tool by mouse and by keyboard; eraser opens a gap in a wall; fill and "Sin fondo" over a lower layer; faded and hidden layer; a press over a character draws and does not move it; Listo, Esc, tab switch; undo and Ctrl+Z; earlier map and fog checks; both themes; 320, 360 and 768 px high; no page errors. Commit `feat: drawing mode`.

##### Task 6: Seeing and exporting

**Files:** Modify `src/model/boardView.js` (layers carry `drawing`; `exportArea` adds `drawingBounds`), `src/ui/places.js` (`fit`, `exportCanvas`); tests `boardView`, `playerBoard`.

- [ ] **Step 1: Failing tests:** `layers carry their drawing`; `a hidden layer gives none`; `players get the drawing of visible layers`; `the export area includes the drawing`; `a board with only a drawing is not empty`.
- [ ] **Step 2:** Implement; the export fills each layer's background color over its whole area.
- [ ] **Step 3:** `npm test`. Headless: player view with a drawing under fog, from its first frame; export with fill, faded layer and fog absent; "Ajustar". Commit `feat: drawings in the player view and the export`.

---

### Phase 3: Select, text, grid

##### Task 7: "Seleccionar"

**Files:** Modify `src/ui/drawTools.js`.

A press takes the topmost mark (`hitMark`); dragging moves it, one undo step on release; "Borrar" (red) and the Delete key remove it. Keyboard: arrows move a cursor, Enter picks what is under it, arrows then move the mark (a held arrow is one undo step, as `placeTools.js` does), Esc lets go. A mark hidden by a scene change or undo is let go.

- [ ] **Step 1:** Implement. **Step 2:** `npm test`; headless: move and delete each kind by mouse and keyboard, a gap moves with its mark, a press on an erased part selects nothing, one undo per move. Commit `feat: select, move and delete marks`.

##### Task 8: "Texto" and "Cuadrícula"

**Files:** Modify `src/ui/drawTools.js`, `src/ui/places.js`.

"Texto": click or Enter at the cursor, `window.prompt('Texto:')`, sizes "Pequeño / Mediano / Grande" = 16 / 28 / 48 in the same chooser as the widths. "Cuadrícula": lines every 50 map units over the map while drawing; not saved, not exported, not in the player view, no snapping.

- [ ] **Step 1:** Implement. **Step 2:** `npm test`; headless: text placed, cancelled and empty (nothing added), long text refused with a message, grid absent from export and player view. Commit `feat: text and grid`.

---

### Phase 4: Apply to later scenes

##### Task 9: Drawings in "Aplicar"

**Files:** Modify `src/model/apply.js`, `src/ui/applyDialog.js`, `tests/apply.test.js`.

**Interfaces:** `planApply` gives, for a layer present in both scenes and only for a layer or map target, a change `{ element: 'drawing', id: layerId, layerId, name, kind: 'add' | 'overwrite' | 'delete' }` (`ask` false only for `add`). Equal means same fill and marks, ids aside. A missing layer brings its drawing with it. A single place never touches drawings.

- [ ] **Step 1: Failing tests:** `a scene without a drawing gets it unasked`; `a different one is asked about once`; `a cleared one is asked about`; `a drawing only in the later scene is asked about (keep or delete)`; `equal drawings made apart are not a change`; `applying a place leaves drawings`; `one apply is one undo`; `refusing to recover a layer asks nothing about its drawing`; `scenes that shared a content still share it`.
- [ ] **Step 2:** run -> FAIL. **Step 3:** implement; the question reads "En «…», el dibujo de la capa «…» es distinto" / "solo está en esa escena".
- [ ] **Step 4:** `npm test`; headless with 30 scenes: apply layer and map, the questions, one undo. Commit `feat: apply drawings to the later scenes`.

---

### Phase 5: Docs and final review

##### Task 10: Example, tutorial, README, review

**Files:** Modify `src/ui/example.js` (a few walls and a label on the example map), `src/ui/tutorial.js` (a drawing paragraph in the "Mapas" step), `README.md` (one line), `tests/example.test.js`, the documents.

- [ ] **Step 1:** Failing test `the example map has a drawing`; implement; tutorial and README.
- [ ] **Step 2:** `npm test`, `npm run build`, `npm run bench`, `npm run bench:browser`, axe on the drawing bar in both themes, all earlier headless checks.
- [ ] **Step 3:** One independent reviewer reads the whole branch; fix what it finds, each with a test seen failing first.
- [ ] **Step 4:** Documents (`progress.md`, `testing.md`, `conversations.md`, `README.md` of docs, `CLAUDE.md` handover). Commit `docs: drawing tools`.

<a id="2026-12-23-fog-implementation"></a>

*Originally `docs/superpowers/plans/2026-12-23-fog-implementation.md`.*

### Fog of War and Player View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Closed plan.** The step boxes below were not ticked while working; the phase table and `docs/progress.md` are the record of what was done.

**Goal:** Fog of war per layer and scene, "Oculto para jugadores" marks and a player view that is safe to show.

**Architecture:** Fog is the list of what was done to a layer (cover or reveal a shape). Like map contents, a layer's fog is never mutated, only replaced, and each action is immutable and written once in the file and in the autosave. The player view is the same canvas built from a filtered board, with the fog opaque.

**Tech Stack:** Vite 8, plain JavaScript, canvas 2D (`Path2D`), IndexedDB, Vitest + fake-indexeddb. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-23-fog-design.md`

#### Global Constraints

- Zero runtime dependencies; one `index.html` that works from `file://`; CSP unchanged. UI in Spanish, code and docs in English.
- **Do not change approved behavior without the user's authorization.** What this plan modifies: file format 3 -> 4; autosave database 3 -> 4 (an older build cannot open it afterwards); `makeScene`, `setBoard` and scene copies carry two more fields; `validPlace` keeps the new mark; `buildBoard` takes options; `store` can restrict undo. Nothing else behaves differently while no fog or mark is used.
- Never lose user data: versions 1-3 and databases 1-3 keep loading; old records are never rewritten by the upgrade.
- In the player view nothing covered or marked hidden appears, not for one frame.
- Switching scenes under 100 ms (about 100 characters, 150 scenes); the file and autosave do not repeat unchanged fog.
- Each phase ends with its entry in `docs/progress.md`, `docs/testing.md` and `docs/conversations.md`, and a stop for the user's review. Commits per task on branch `fog`, as in the maps plan. No push, merge or `.exe` unless asked.

#### Phase status

| Phase | Name | Tasks | Status |
| --- | --- | --- | --- |
| 1 | Model, file, autosave, measurement | 1-4 | ✔ approved |
| 2 | Fog on the master's screen | 5-6 | ✔ approved |
| 3 | Hidden marks and player view | 7-9 | ✔ approved |
| 4 | Docs and final review | 10 | ✔ approved |

#### Review Focus

1. A file or autosave from before this delivery (version 3, database 3) opens unchanged and can be saved (Tasks 3, 4).
2. Ctrl+Z pressed repeatedly in the player view never reaches an edit made before entering it (Task 8).
3. Applying fog twice, or from a scene where something was covered again, never covers anything in a later scene (Task 2).
4. Deleting a character, a status, a layer or a map that has marks or fog, then undoing, restores them; the file then saves and reloads (Tasks 1, 3).
5. A character behind a full zone's counter, in a group or with a hidden "Muerto" reveals nothing extra to players (Task 7).

---

#### Phase 1: Model, file, autosave, measurement

##### Task 1: Scene data and fog model

**Files:** Create `src/model/fog.js`, `tests/fog.test.js`. Modify `src/model/timeline.js`, `src/model/journal.js`, `src/model/maps.js`, `src/model/role.js`.

**Interfaces (produces):**
- Scene fields `fog` = `{ [mapId]: { [layerId]: Fog } }` and `secrets` = `{ [characterId]: { self?: true, statuses?: string[] } }`, never mutated; aliases `role.fog`, `role.secrets`. `makeScene(name, label, tableId, relations, statuses, maps, spots, groups, fog = {}, secrets = {})`.
- `Fog = { id, ops: Op[] }`; `Op = { id, cover: boolean, shape, except?: shape[] }`; a reveal does not touch what its `except` shapes hold. Shapes: `rect`, `circle`, `polygon` as places; `{ type: 'stroke', r, points }`; `{ type: 'all' }`.
- `fogOf(role, mapId, layerId): Fog | null`
- `addFog(role, mapId, layerId, cover, shape)`; `coverAll(role, mapId, layerId)` (the list becomes one `all` cover); `revealAll(role, mapId, layerId)` (removes the entry). A reveal on a layer with no fog, and any call that changes nothing, records nothing.
- `isCovered(ops, [x, y]): boolean`
- `shapeFromPlace(shape)`: the place's shape; a pin gives a circle of `PIN_REVEAL = 100`.
- `makeStroke(points, r)`: drops points closer than `r / 4` to the last kept one (first and last stay); at most 2000 points.

- [ ] **Step 1: Failing tests** in `tests/fog.test.js`:
  - `starts uncovered`: `fogOf` is null, `isCovered([], [0,0])` false.
  - `the last action on a point decides`: cover all, reveal a rect, cover a circle inside it: centre of circle true, rest of rect false, outside true.
  - `a stroke covers what lies within its radius`: points `[[0,0],[100,0]]`, r 10: `[50,9]` true, `[50,11]` false.
  - `a new or duplicated scene keeps the fog and editing one leaves the other`.
  - `undo restores fog` (through `createStore`), and `revealAll then undo`.
  - `deleting a map drops its fog and undo brings it back`.
  - `revealing an uncovered layer records nothing` (`store.commit` with `ifChanged`: `canUndo()` false).
- [ ] **Step 2:** `npm test -- fog` -> fails (module missing).
- [ ] **Step 3:** Implement. `setBoard` and the `board` journal entry also hold `fog` and `secrets`; `ensureTimeline` defaults both to `{}`; `insertCopy` passes them; `showBoard` sets the aliases; `deleteMap` drops the map's fog. `isCovered` walks `ops` from last to first: a shape op containing the point returns its `cover`; unless one of its `except` shapes contains it; default false.
- [ ] **Step 4:** `npm test` -> all pass.
- [ ] **Step 5:** Commit `feat: fog of a layer per scene`.

##### Task 2: Apply fog to later scenes

**Files:** Modify `src/model/fog.js`, `tests/fog.test.js`.

**Interfaces:** `applyFog(role, { mapId, layerId }): number` of scenes changed; without `layerId`, every layer of the map. For each later scene that has fog on the layer, append the reveals made here (with the later covers as `except`), skipping those already there with nothing covered since. Scenes that shared a `Fog` object share the result. What was never covered here is not spread. (Changed while building: the first form, a nested reference to the fog here, doubled in size when applied scene after scene.)

- [ ] **Step 1: Failing tests:** `adds what is uncovered here` (both reveals visible there); `never covers again` (here reveals A then covers it; there had A revealed: stays); `a layer with no fog here is left alone there`; `applying twice adds one op`; `one undo step for all scenes`; `scenes that shared fog still share it`.
- [ ] **Step 2:** fail. **Step 3:** implement. **Step 4:** `npm test` pass. **Step 5:** commit `feat: apply fog to the following scenes`.

##### Task 3: File format version 4 and marks on places

**Files:** Create `src/model/fileFog.js`. Modify `src/model/fileFormat.js`, `src/model/fileMaps.js`, `src/model/maps.js`, `src/model/apply.js`, `src/model/timeline.js`, `src/model/role.js`; `tests/fileFog.test.js`, `tests/apply.test.js`, `tests/maps.test.js`, `tests/fileFormat.test.js`.

**Interfaces:**
- Place: optional `secret: true`. Character and status marks: `setSecret(role, characterId, on, statusId?)` in `placement.js`; `isSecret(role, characterId, statusId?)`. `withoutCharacter` also returns `secrets`.
- File: `version: 4`; top level `trazos` (each op once, with `salvo` for its exceptions) and `nieblas` (lists of op indexes); each scene `niebla: { mapIndex: { layerId: nieblaIndex } }` and `secretos: { characterIndex: { propio, estados: [statusIndex] } }`; places `oculto: true`.
- `serializeFog(role, characterIndex, statusIndex)` / `parseFog(role, data, characterIds, statusIds, fail)`, shaped like `serializeMaps` / `parseMaps`.

- [ ] **Step 1: Failing tests:** `round trip keeps fog, exceptions and marks`; `an op shared by many scenes is written once`; `versions 2 and 3 load with no fog and no marks`; `a hostile file is refused` (bad shape, coordinate beyond `MAX_COORDINATE`, stroke over 2000 points, index out of range); `fog of a layer the scene lacks is dropped`; `saves after deleting a status that was marked`; in apply tests: `a mark alone is not a conflict` and `an added or overwritten place takes the mark`; in maps tests: `updatePlace keeps the mark`.
- [ ] **Step 2:** fail.
- [ ] **Step 3:** Implement. In `parseTimeline` maps are parsed for `version >= 3` (today `=== VERSION`) and fog for 4. `samePlace` ignores `secret`; `validPlace` keeps it (only when true).
- [ ] **Step 4:** `npm test` pass. **Step 5:** commit `feat: file format 4 with fog and hidden marks`.

##### Task 4: Autosave and measurement

**Files:** Modify `src/model/storage.js`, `bench/generate.js`, `bench/bench.js`; create `tests/storageFog.test.js`, `src/ui/fogPaint.js`.

**Interfaces:**
- Database version 4: stores `fogs` (`[roleId, id]`, `{ ops: opId[] }`) and `strokes` (`[roleId, id]`, one op). Scene records hold `fog` as ids.
- `paintFog(ctx, ops, view, size, color)`: paints the covered area of a canvas of `size` CSS pixels; `Path2D` per op in world units, cached in a `WeakMap`; an op with `except` is painted on its own canvas, the exceptions cut out, before it is used; ops outside the view are skipped.
- `createFogCache().mask(key, ops, view, size, color, dpr)`: the painted fog with a 256 px margin, reused while panning; new actions are painted over it. The screen uses this.
- `createFogCampaign(n, scenes, { strokes })` in `bench/generate.js`, on top of `createMapCampaign`.

- [ ] **Step 1: Failing tests** in `tests/storageFog.test.js`: `fog and marks come back after save and load`; `an unchanged op is not written again`; `a version 3 database loads and saves` (create it with `indexedDB.open(name, 3)` and the version 3 stores); `deleted fog leaves no records`; `a missing op record makes the data unreadable and a copy is kept`.
- [ ] **Step 2:** fail.
- [ ] **Step 3:** Implement. `onupgradeneeded` must create `contents` and `images` only when `oldVersion < 3` (today it always does, which would fail from version 3). Add both stores to `DATA_STORES`, `writeRole`, the role deletion and `backupUnreadable`. `splitRole` leaves out `role.fog` and `role.secrets`.
- [ ] **Step 4:** `npm test` pass; `npm run build` OK.
- [ ] **Step 5: Measure** and write the figures in the progress entry: (a) 100 characters, 150 scenes, 9 layers, fog growing to 1000 strokes per layer: file size, save, load, first autosave, autosave after one stroke, scene switch; (b) headless Chrome, `paintFog` at 1366 x 768 while panning, 1000 and 5000 strokes. Expected: scene switch < 100 ms; a paint of 1000 strokes < 16 ms. If painting misses it, cache the mask while the fog and scale are unchanged, measure again, and tell the user.
- [ ] **Step 6:** Commit; progress entry; **stop for the user's review**.

---

#### Phase 2: Fog on the master's screen

##### Task 5: Draw the fog and work on it

**Files:** Create `src/ui/fogTools.js`. Modify `src/ui/places.js`, `src/styles.css`.

**Interfaces:** `createFogTools({ store, mapId, view, center, redraw, onChange, shown, players })` with the same methods `places.js` calls on `createPlaceTools` (`down`, `move`, `up`, `cancel`, `click`, `key`, `draw`, `sync`, `flush`, `hint`); `players()` true limits "Lugar" to places without `secret`.

- A toolbar button "Niebla" swaps the place bar for the fog bar: "Destapar" / "Cubrir" (pressed state), "Pincel", "Rectángulo", "Polígono", "Lugar", brush size "Pequeño / Mediano / Grande" (radius 25 / 60 / 150 map units), "Cubrir todo", "Destapar todo".
- `drawGround` paints each layer's fog right after that layer, so it hides that layer and those under it; alpha 0.5 for the master. Characters are drawn above, as today. "Exportar PNG" passes no fog.
- While the fog bar is up, a press on a character works the fog; it does not move the character. A hidden working layer refuses, with the message the place tools use.
- Keyboard: arrows move the cursor, Enter marks (brush: starts and ends a stroke; polygon: adds a point, closes on the last one; "Lugar": reveals the place under the cursor). Esc cancels the draft, then leaves the tool.

- [ ] **Step 1: Failing test** for the only new pure function, `fogShape(tool, points, r, places)` exported by `src/model/fog.js`: rect from two corners, polygon needs 3 points, stroke from `makeStroke`, place gives `shapeFromPlace` of the innermost place, else null.
- [ ] **Step 2:** fail. **Step 3:** implement function and screen. **Step 4:** `npm test`, `npm run build`.
- [ ] **Step 5: Headless check** (temporary profile): cover all, reveal with each of the four tools by mouse and by keyboard, undo, switch scene, hide a layer, two layers stacked (upper fog hides the lower ground), 320 px, both themes, no page errors.
- [ ] **Step 6:** Commit `feat: fog tools on the maps tab`.

##### Task 6: Apply fog from the screen

**Files:** Modify `src/ui/places.js`.

- [ ] In the fog bar: "Aplicar niebla de la capa a las siguientes" and "Aplicar niebla del mapa a las siguientes" call `applyFog`; the status line says "Niebla aplicada a las escenas siguientes." or "No había nada que destapar en las siguientes."
- [ ] Headless check: 30 scenes, apply layer and map, one "Deshacer", no page errors. `npm test`, `npm run build`.
- [ ] Commit; progress entry; **stop for the user's review**.

---

#### Phase 3: Hidden marks and player view

##### Task 7: The players' board and the marks

**Files:** Modify `src/model/boardView.js`, `tests/boardView.test.js`, `src/ui/placeList.js`, `src/ui/characters.js`, `src/ui/places.js`.

**Interfaces:** `buildBoard(role, mapId, { players = false } = {})`; same result shape. Master: places, nodes and statuses that are marked carry `secret: true` (drawn at half opacity). Players: filtered as the spec says.

- [ ] **Step 1: Failing tests:** `players get no character standing under fog of its layer or one above`; `hidden characters and map-hidden ones are left out`; `a hidden Muerto reads alive` (no `dead`, no symbol); `a hidden place is not listed but its characters are`; `a counter is decided by all, counts only the seen, needs its own point uncovered, and has only the number on a hidden place`; `a group counts only the seen and says nothing of others`; `a hidden layer puts no fog`; `no edge reaches someone unseen` (via `boardEdges`); `without players nothing changes` (existing tests stay green).
- [ ] **Step 2:** fail. **Step 3:** implement, using `isCovered` over the fog of the point's layer and of every visible layer above it.
- [ ] **Step 4:** Checkbox "Oculto para jugadores": in the place name/color dialog, in the character editor, and next to each status that is on. `npm test`, `npm run build`; headless check of the three checkboxes, undo and scene switch.
- [ ] **Step 5:** Commit `feat: hidden for players`.

##### Task 8: Undo restricted to the view

**Files:** Modify `src/model/store.js`, `tests/store.test.js`.

**Interfaces:** `store.restrictUndo(on)`: while on, `undo()` and `canUndo()` reach only steps recorded since it was turned on.

- [ ] **Step 1: Failing tests:** `undo stops where the restriction began`; `steps made while restricted can be undone, also past 60`; `lifting it gives the whole history back`; `changing list lifts nothing` (still restricted, history empty).
- [ ] **Step 2:** fail. **Step 3:** count steps recorded while restricted. **Step 4:** pass. **Step 5:** commit.

##### Task 9: Player view

**Files:** Create `src/ui/playerView.js` (the bar). Modify `src/ui/places.js`, `src/main.js`, `src/styles.css`, `index.html`.

- "Vista de jugadores" on the maps toolbar adds `players` to `body` (CSS hides top bar, side panel, search, tabs, scene bar and the normal toolbars), calls `store.restrictUndo(true)` and **draws synchronously**, so no unfiltered frame is painted.
- Player bar: map selector, working layer selector, one "visible" checkbox per layer (saved as in "Capas"), fog tools of Task 5, "Deshacer", "Escena anterior" / "Escena siguiente" (no names or labels), "Mostrar relaciones a los jugadores" (off on every entry, never saved), "Salir".
- In this view: fog alpha 1; no selection, search, "Ver cambios", pulse, context menu, character or group presses, place tools, dialogs of characters, groups or places; "Delete" does nothing. Esc cancels a fog draft, else leaves. Never saved: the app opens in the master's view.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Headless leak check** with a role whose secrets have unique colors (covered character, hidden character, hidden place, covered place): enter the view and count those colors on the canvas after the first synchronous draw: all 0; no scene or character name in the visible DOM text; repeat after switching scene, map and layer; leave with Esc and see them again. See the check fail with the filter turned off.
- [ ] **Step 3:** Headless: Ctrl+Z stops at entry; keyboard only; 320 px; both themes; axe on the player bar. `npm test`, `npm run build`.
- [ ] **Step 4:** Commit; progress entry; **stop for the user's review**.

---

#### Phase 4: Docs and final review

##### Task 10: Docs, example, review

**Files:** `README.md`, `src/ui/tutorial.js`, `src/ui/example.js`, `tests/example.test.js`, `docs/*`, `CLAUDE.md`.

- [ ] README "Use": one line on fog, hidden marks and the player view. Tutorial: add to the "Mapas" step how to cover, uncover and open the player view. Example role: its first map starts with no fog (test stays as is).
- [ ] `npm test`, `npm run build`, `npm run bench`, `npm run bench:browser`, earlier headless checks, axe on the fog bar.
- [ ] One independent review of the whole branch (Opus or lower), with this plan's Review Focus; fix Critical and Important, test first.
- [ ] Documents up to date; commit; report; **stop for the user's review**.

<a id="2026-12-23-missions-implementation"></a>

*Originally `docs/superpowers/plans/2026-12-23-missions-implementation.md`.*

### Missions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax.

**Closed plan.** The step boxes below were not ticked while working; `docs/progress.md` is the record of what was done. All three phases were approved and merged into `master` (2026-12-24). Later changes: the "❗" stands off its corner at any zoom (not the fixed pin offset of Task 4), and the note is also kept when the card is closed.

**Goal:** Pending missions attached to places of the physical maps, showing who there meets their requirements and recording them as done or failed.

**Architecture:** `role.missions` lives at role level, replaced and never mutated, undone by one journal entry. Pure logic in `src/model/missions.js`; dialogs in `src/ui/missions.js`; the maps tab only draws the mark and opens them.

**Tech Stack:** Vite, plain JavaScript, Vitest, puppeteer-core (`e2e/run.js`).

**Spec:** `docs/superpowers/specs/2026-12-23-missions-design.md`

#### Global Constraints

- Zero runtime dependencies; single `index.html`; Spanish UI, English code and docs; pointer and keyboard use.
- User text never through `innerHTML`.
- Do not change other approved behavior. The toolbars must not wrap or move the map at 1366 px wide.
- File format version 6, field `misiones`; versions 1-5 still load. No database upgrade.
- Missions never appear in the player view or in "Exportar PNG", and are independent of scenes.
- Work by phases (Tasks 1-2, 3-4, 5): stop after each, write the `docs/progress.md` entry, and commit only after the user approves. Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.
- Never touch the user's real lists; browser checks use temporary profiles.

#### Review Focus

1. A property that is not a clean number ("4,5", " 4 ", "alto") or a repeated property: numbers are read, text does not meet "al menos", any repetition that meets counts. Test in Task 1.
2. A place renamed, then missing in the scene on screen: the mission shows the latest name any scene has. Task 1.
3. A damaged or hostile file (wrong types, `__proto__` as place id, unknown state): refused with a file error, nothing loaded. Task 2.
4. Undo or a character deleted while there are missions: closed records keep their names; undo restores the mission exactly. Tasks 1 and 2.
5. The card open while its mission disappears (Ctrl+Z): it closes without an error. Task 3.

---

#### Phase 1: model and file (no screen)

##### Task 1: Mission model

**Files:**
- Create: `src/model/missions.js`, `tests/missions.test.js`
- Modify: `src/model/journal.js` (entry `{ k: 'missions', missions }`), `src/model/timeline.js` (`ensureTimeline` adds `role.missions ??= []`)

**Interfaces (produces):**
```
Mission: { id, name, description, mapId, placeId, mapName, placeName,
           requirements: [{ key, op: 'min'|'equals', value: string }],
           status: 'pending'|'done'|'failed', note, participants: string[] }
addMission(role, { name, description, mapId, placeId, requirements }) -> Mission
updateMission(role, id, sameFields)
deleteMission(role, id)
closeMission(role, id, result: 'done'|'failed', note)
reopenMission(role, id)
missionSite(role, mission) -> { present: boolean, mapName, placeName, layerId: string|null }
presentAt(role, mission) -> characterId[]   // order of role.characters
meets(character, requirement) -> boolean
propertyKeys(role) -> string[]              // unique ignoring case, first spelling
```
Errors are `RoleError` with: `El nombre de la misión no puede estar vacío.`, `Elige un lugar para la misión.`, `Cada requisito necesita una propiedad y un valor.`, `«al menos» necesita un número.`, `La misión no existe.`
`addMission` and `updateMission` require the place to exist in the scene on screen, except an update that keeps `mapId` and `placeId`. Names and requirement texts are trimmed. An update that changes nothing records nothing.

- [ ] **Step 1: Write the failing tests.** Fixture: map "Ciudad", rect place "Bodega" 0,0,200,200 with a pin inside; Ana (`Fuerza`="4"), Beto (`fuerza`="2"), Caro outside.
```js
expect(meets(ana, { key: 'FUERZA ', op: 'min', value: '3' })).toBe(true);
expect(meets(beto, { key: 'Fuerza', op: 'min', value: '3' })).toBe(false);
expect(meets(withProps(['Fuerza', ' 4,5 ']), min4)).toBe(true);
expect(meets(withProps(['Fuerza', 'alto']), min4)).toBe(false);
expect(meets(withProps(['Fuerza', '1'], ['Fuerza', '5']), min4)).toBe(true);
expect(meets(withProps(['Tribu', 'fianna ']), { key: 'tribu', op: 'equals', value: 'Fianna' })).toBe(true);
expect(presentAt(role, mission)).toEqual([ana.id, beto.id]);   // one on the nested pin, not Caro
```
and, each as its own `it`: group members and characters hidden on the map are present; a character on another layer is not; `closeMission` stores `status: 'done'`, the note and `['Ana','Beto']`, and the record survives `removeCharacter`; `reopenMission` gives `pending`, `participants: []` and the same note; after `removePlace`, `missionSite` is `{ present: false }` with the stored names and `presentAt` is `[]`; a place renamed in an earlier scene and deleted in this one reports the new name; every edit is reverted by one `revert` of its journal; the errors above.

- [ ] **Step 2:** `npx vitest run tests/missions.test.js` — FAIL (module missing).
- [ ] **Step 3: Implement.** "Inside" is `contains(place.shape, [x, y])` from `geometry.js` on the place's layer (not `placeAt`, which gives only the innermost). A group counts at its own point. Every change does `note({ k: 'missions', missions: role.missions })` and assigns a new array.
- [ ] **Step 4:** `npx vitest run tests/missions.test.js` — PASS.

##### Task 2: File format 6 and autosave

**Files:**
- Create: `src/model/fileMissions.js`, `tests/fileMissions.test.js`
- Modify: `src/model/fileFormat.js` (`VERSION = 6`, accept 1-6); version assertions in `tests/{fileFormat,fileMaps,fileFog,fileDrawing}.test.js`; `tests/storageMaps.test.js` (one case)

**Interfaces:**
- Consumes: the `Mission` shape of Task 1.
- Produces: `serializeMissions(role) -> object[]`, `parseMissions(list, maps, fail) -> Mission[]` (`maps` is `role.maps` in file order).

File entry: `{ nombre, descripcion, mapa: index|null, lugar: placeId, nombreMapa, nombreLugar, requisitos: [{ clave, condicion: 'min'|'igual', valor }], estado: 'pendiente'|'cumplida'|'fallida', nota, participantes: [string] }`. `mapa: null` when the map was deleted. Mission ids are new on load.

- [ ] **Step 1: Write the failing tests:** round trip of a pending, a done and a failed mission, one with its map deleted (same fields except ids, `presentAt` equal); a version 5 file loads with `missions: []`; `version` is 6; each of these throws `FileFormatError`: `misiones` not a list, no name, `lugar: '__proto__'`, `mapa: 99`, `estado: 'otra'`, `condicion: 'otra'`, `participantes: [1]`. In `storageMaps`: a saved role with a mission loads with it.
- [ ] **Step 2:** `npx vitest run tests/fileMissions.test.js` — FAIL.
- [ ] **Step 3: Implement.** Reuse the id rule of `fileMaps.js` for `lugar` (export `isId`). The autosave needs no change (`splitRole` keeps other role fields in the role record).
- [ ] **Step 4:** `npm test` — all PASS.
- [ ] **Step 5: Phase 1 close:** progress entry, stop for approval, then commit `feat: mission model and file format 6`.

#### Phase 2: screen

##### Task 3: List, editor and card

**Files:**
- Create: `src/ui/missions.js`
- Modify: `src/ui/places.js` ("Misiones" button), `src/ui/placeList.js` ("Nueva misión"), `src/styles.css`, `e2e/run.js`

**Interfaces (produces):**
```
openMissionList(store, { opener, only? /* mission ids */ })
openMissionCard(store, missionId, { returnFocus })
openMissionEditor(store, { missionId?, mapId?, placeId?, returnFocus })
```

- The button floats over the map with "Vista de jugadores" (one wrapper), enabled when the list has maps or missions, hidden in "Niebla", "Dibujar" and the player view.
- List: pending first, each with map, place, state (`Pendiente`, `Completada`, `Fallida`), `lugar no presente` when missing; `Nueva misión`, `Editar`, `Borrar` (confirm, class `danger`), `Cerrar`. `aria-label`s name the mission.
- Editor: Nombre (maxLength 100), Descripción (2000), Mapa and Lugar selects (places of every layer of the scene on screen; with none: `No hay lugares en este mapa. Crea uno primero.`), requirement rows (property input with a `datalist` of `propertyKeys`, `al menos` / `igual a`, value, `Quitar`), `Añadir requisito`, `Cancelar`, `Aceptar`. Model errors are shown with `window.alert` and the dialog stays open. A missing place keeps the current one unless another is chosen.
- Card: name, description, requirements, one row per present character with `✔` / `✘` per requirement (each with a text alternative `cumple` / `no cumple`), `Nadie en el lugar.` when empty, Nota (2000), `Completada`, `Fallida`; when closed, the record and `Reabrir`. It redraws on store changes and closes when its mission is gone.
- One dialog at a time: each closes before opening the next, and focus returns to the opener.

- [ ] **Step 1: Write the failing browser group** "missions: create, read who is there, close, reopen, undo": with a role built in the script (Fixture of Task 1, uploaded as `.json`), open "Misiones", create "Rescate" with `Fuerza` al menos 3, assert the card lists Ana `cumple` and Beto `no cumple`, type a note, press "Completada", assert the list shows `Completada`, reopen, press "Deshacer" and assert it shows `Completada` again; create from "Lugares"; open the card and press Ctrl+Z past its creation, assert no dialog and no page errors.
- [ ] **Step 2:** `npm run test:browser` — the new group FAILS (no "Misiones" button).
- [ ] **Step 3: Implement**, following the dialog helpers of `characterDialogs.js`; every edit goes through `store.commit(fn, { ifChanged: true })`.
- [ ] **Step 4:** `npm run test:browser` — all groups pass.

##### Task 4: The mark on the map

**Files:**
- Modify: `src/model/boardView.js`, `src/ui/places.js`, `e2e/run.js`
- Test: `tests/boardView.test.js`

**Interfaces (produces):** `missionMarks(role, mapId) -> [{ placeId, layerId, ids, x, y, opacity }]`, one per place with pending missions, at the top right corner of its bounds (a pin: `x + 20`, `y - 20`).

- [ ] **Step 1: Write the failing tests:** one mark with two `ids` for two pending missions on a place; none for closed missions, hidden layers or places missing in the scene; `opacity` 0.35 on a faded layer.
- [ ] **Step 2:** `npx vitest run tests/boardView.test.js` — FAIL.
- [ ] **Step 3: Implement** the function; in `places.js` draw "❗" in a circle after the characters, only when `mode === 'places'`, and hit-test it before characters only with the selection tool. A click opens the card (one mission) or the list with `only` (several); a drag from it pans the map.
- [ ] **Step 4: Browser check** added to the group: the mark opens the card; no "❗" drawn in the player view, "Niebla", "Dibujar" or the exported PNG; at 1366 x 768 the map's top is where it was.
- [ ] **Step 5:** `npm test && npm run test:browser` — PASS.
- [ ] **Step 6: Phase 2 close:** progress entry, `docs/pending-checks.md`, stop for approval, commit `feat: missions on the maps tab`.

#### Phase 3: example, documents, review

##### Task 5: Example, help and final review

**Files:**
- Modify: `src/ui/example.js`, `tests/example.test.js`, `src/ui/tutorial.js`, `README.md`, `tests/random.test.js`, `docs/{progress,testing,pending-checks,conversations,README}.md`, `CLAUDE.md`

- [ ] **Step 1: Failing test** in `example.test.js`: the example has one pending mission, on "Taberna", with one requirement that some of its four occupants meet and some do not. Use "La llave del sótano", `Clase` igual a `Pícaro`.
- [ ] **Step 2:** run it — FAIL; add the mission with `addMission`; run — PASS.
- [ ] **Step 3:** tutorial step "Mapas", one paragraph: `«Misiones» apunta algo pendiente en un lugar: muestra quién está allí y cumple lo que pide, y se cierra como «Completada» o «Fallida».` One README line under "Use".
- [ ] **Step 4:** add mission edits to the random campaigns of `tests/random.test.js` (undo, file and autosave give the list back).
- [ ] **Step 5:** `npm test`, `npm run build`, `npm run test:browser` — PASS.
- [ ] **Step 6: Second reviewer** (requested by the user): one fresh subagent on Opus, never Fable, reads the whole branch against the spec and this plan. Fix findings, each seen failing first; rerun Step 5.
- [ ] **Step 7:** documents up to date, progress entry, stop for approval, commit. Merge and push only when the user asks.

<a id="2026-12-24-interface-implementation"></a>

### Interface plan: menu bar and redo

**Spec:** `docs/superpowers/specs/2026-12-24-interface-design.md`. Branch `interface`. Approved by the user on 2026-12-24.

**Your answers (2026-12-24), written into the spec before Phase 1:** Ctrl+S and a visible "Guardar" button; ↶ ↷ stay visible; the "Mapa" menu is called "Mapas"; the left panel is made more compact, without moving anything.

**How we work:** I implement in this session, tests first for the logic. I stop after each phase for your review, record it in `docs/progress.md` and commit once you approve. One independent reviewer at the end. No new dependencies. Merge and push only when you ask.

#### Phase 1: redo (logic only, no screen)

- `revert(role, entries)` in `src/model/journal.js` also returns the opposite step, for every kind of entry.
- `src/model/store.js` gains `redo()` and `canRedo()` with a second stack of 60; a new edit or a list change empties it.
- Tests: each kind of step there and back, creating and deleting scenes, the player view limit, random campaigns that also redo.

#### Phase 2: top row and menu bar

- New `src/ui/menuBar.js`: titled groups, ticks, disabled items, mouse and keyboard (WAI-ARIA menu bar).
- One row: title, "Archivo", "Editar", "Ayuda", "Guardar", ↶ ↷, list selector. The unsaved notice stays below the title.
- "Modo oscuro" moves into "Opciones"; Ctrl+S, Ctrl+Y and Ctrl+Shift+Z added.
- Ctrl+S saves even while typing (the field is applied first); with a dialog open it does nothing.
- Left panel: lower rows and tighter spacing, so all 8 example characters show at 1366 x 768.
- Browser checks updated to use the menus, plus new ones for the menu keyboard and redo.

#### Phase 3: "Ver", "Mapas" and the bars over the maps

- Both new menus, acting on the tab on screen or opening "Mapas" first.
- "Mapas" keeps one row: map selector, place tools, "Niebla", "Dibujar". Selection bars appear only when needed.
- Zoom floats at the bottom right on both tabs.
- "Rehacer" in the player view; nothing else of the master's menus is reachable there.
- Browser checks for every moved action, at 1366 x 768 and at 360 px wide.

#### Phase 4: texts and closing

- Tutorial, README and `docs/project.md` name the new places.
- Screenshots of every screen in both themes, accessibility scan of the menus, independent review and its fixes.
- `.exe` rebuilt. You try it; unchecked items go to `docs/pending-checks.md`.
- Finished design and plan move into `docs/history.md`.

#### Watch closely

- Redoing a scene deletion must leave a scene that exists on screen.
- Redo in the player view must never reach what was undone before entering it.
- Ctrl+Y while typing or with a dialog open must not change the list.
- Ctrl+S in the player view must do nothing: its file name prompt would show the list name to the players.
- An open menu when the data or scene changes must not act on something that is gone.
- On a narrow window menus must not fall outside the screen.

<a id="2026-12-24-layers-panel-implementation"></a>

### Maps and layers panel: work plan

**Spec:** `docs/superpowers/specs/2026-12-24-layers-panel-design.md` (approved), on branch `layers`. On your go it is committed with a copy of this plan in `docs/superpowers/plans/`.

**How we work:** I implement in this session, tests first for the logic. I stop after each phase for your review, record it in `docs/progress.md` and commit once you approve. One independent reviewer at the end. No new dependencies. Merge and push only when you ask.

#### Phase 1: data (no screen change)

- Layer opacity (10 to 100 %) in each map's view, next to hidden; "faded" is read as 35 %, in files and in the autosave.
- File format 7; versions 1 to 6 still load.
- `moveMap` in `src/model/maps.js`, undoable and redoable.
- Board, player view and PNG use the opacity. The "Capas" window keeps working until Phase 2.
- Tests: old files and autosaves, hostile values, map order with undo and redo, random campaigns.

#### Phase 2: the panel replaces "Capas"

- New `src/ui/layersPanel.js`: maps and layers, active layer, eye, opacity slider, ▲ ▼, "⋯" actions, "Añadir capa", "Nuevo mapa".
- Dropdown or fixed: "Fijar" / "Soltar", "Opciones", the "Capas" button, "Ver" > "Panel de capas"; below 900 px it goes under the map.
- "Mapas" > "Capas…" and "Nueva capa…" open it on that layer. `src/ui/layers.js` is removed.
- Browser checks for every action, keyboard, both modes, 1366 and 360 px.

#### Phase 3: dragging with the mouse

- Drag layers within their map, and maps among themselves; ▲ ▼ remain for the keyboard. Browser checks.

#### Phase 4: texts and closing

- Tutorial, README, `docs/project.md`, test guide and `docs/pending-checks.md`.
- Screenshots in both themes, accessibility scan, independent review and its fixes, `.exe` rebuilt for you to try.
- Design and plan move into `docs/history.md`.

#### Watch closely

- One drag of the slider must not redraw the panel under the pointer or save dozens of times.
- A map or layer removed (undo, scene change) while its "⋯" menu is open or it is being dragged must not be acted on.
- The player view must never show the panel, nor show a hidden layer by opening or closing it.
- With the panel fixed at 1366 px wide the toolbar over the map may take a second line; the map must not jump when selecting.
- A list opened in an older `.exe` after saving with this one will not load: save your lists before trying it.

<a id="2026-12-26-attributes-implementation"></a>

*Originally `docs/superpowers/plans/2026-12-26-attributes.md`.*

### Attributes with colored categories - implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans (the user chose inline implementation with one reviewer at the end). Steps use checkbox (`- [x]`) syntax.

**Goal:** lists get attributes with colored categories, and the maps can be colored by one of them.

**Architecture:** a new model file owns attributes, assignment and the two derived values (a character's color, and its properties plus attributes). Painters, search, missions, CSV and files read through those. Screens: one dialog and one color box.

**Tech stack:** Vite, plain JavaScript, Vitest, `e2e/run.js` (headless Chrome).

**Spec:** [2026-12-26-attributes-design.md](#2026-12-26-attributes-design)

#### Global constraints

- No new runtime dependencies. UI text in Spanish; code and documents in English.
- Every source file starts with a comment; new files go in the code map of `docs/project.md`.
- Approved behavior changes only as the spec says. Keyboard usable, light and dark.
- Stop after each phase: entry in `docs/progress.md`, then the user's review. Commit when approved; push only when asked.
- Never touch the user's real data.

#### Review focus

1. A free property named like an attribute: CSV export then import loses and duplicates nothing.
2. The chosen attribute deleted, and the deletion undone: no stale color on any view.
3. A hand-edited file (unknown index, bad color, repeated name): a clear message, never a half list.
4. Thousands of characters assigned at once: one undo step, no frozen window.
5. Long names and many categories: the color box scrolls and stays inside the map.

---

#### Phase 1: data

##### Task 1: model and undo

**Files:** create `src/model/attributes.js`, `tests/attributes.test.js`; modify `src/model/journal.js`, `timeline.js` (`ensureTimeline` sets `role.attributes ??= []`), `store.js`.

**Interfaces (produces):**
- `addAttribute(role, name)` and `addCategory(role, attributeId, name, color?)` return the new object; `renameAttribute(role, id, name)`, `removeAttribute(role, id)`, `updateCategory(role, attributeId, categoryId, {name, color})`, `removeCategory(role, attributeId, categoryId)`.
- `assign(role, characterIds, attributeId, categoryId | null)`
- `categoryCounts(role, attributeId)` -> `{ byId: {categoryId: n}, none: n }`
- `colorOf(role, character)` -> `string | null`
- `propertiesOf(role, character)` -> `[{key, value}]`, free properties first
- `store.setColorBy(attributeId | null)`
- Data: `role.attributes = [{id, name, categories: [{id, name, color}]}]`, `character.categories = {attributeId: categoryId}`, `role.colorBy`. Objects are replaced, never mutated. Errors are `RoleError` with Spanish text.

- [x] Write failing tests: empty or repeated name (ignoring case) throws; `colorOf` gives the own color with no or unknown `colorBy`, the category color, and `null` without category; removing a category or attribute leaves characters without it; bulk `assign` is one undo step; undo and redo of every edit; `setColorBy` adds no undo step, marks the list unsaved and bumps its revision.
- [x] `npx vitest run tests/attributes.test.js`: fails.
- [x] Implement. One journal kind `attributes` holds the previous list; assignments go through `updateCharacter`. Default colors cycle those of `role.js`.
- [x] Run again: passes. `npm test` passes.

##### Task 2: file and autosave

**Files:** create `src/model/fileAttributes.js`, `tests/fileAttributes.test.js`; modify `src/model/fileFormat.js`; test `tests/storage.test.js`.

**Interfaces:** file version 8: `atributos: [{nombre, categorias: [{nombre, color}]}]`, `personajes[i].categorias: {attributeIndex: categoryIndex}`, `colorearPor: attributeIndex` (absent for the own color).

- [x] Failing tests: a round trip keeps attributes, assignments and `colorearPor`; versions 1 to 7 load with `attributes` empty; unknown index, bad color and repeated name each throw `FileFormatError`; the autosave gives all three back after reload.
- [x] Run: fails. Implement; the autosave database keeps version 5 (the role record already carries the new fields).
- [x] `npm test` and `npm run build` pass. Extend the random campaigns of `tests/random.test.js` with attribute edits.

#### Phase 2: editing

##### Task 3: "Atributos" window and character editor

**Files:** create `src/ui/attributes.js`; modify `src/ui/topbar.js` ("Archivo" > "Atributos…"), `src/ui/characters.js`, `src/styles.css`, `e2e/run.js`.

**Interfaces:** consumes Task 1. Produces `openAttributesDialog(store, opener)`, built with `modal` and `make` from `ui/dom.js`.

- [x] Add a failing browser group: create "nacionalidad" with "Chileno" and "Venezolano"; assign in the editor; add "Chile Sur" and move one character with "Personajes…"; rename "Chileno"; one "Deshacer" returns a bulk move; the same by keyboard only; Esc closes and the focus returns.
- [x] Implement the window (attributes, categories with color input, "Personajes…" checklist showing each one's current category) and the editor section "Atributos" (one select per attribute, "Sin categoría" first, "Editar atributos…"). Deleting asks first.
- [x] `npm run test:browser` passes.

#### Phase 3: colors

##### Task 4: painting

**Files:** modify `src/ui/map.js` (`buildModel`), `src/model/boardView.js` (`buildBoard`), `src/ui/placesPaint.js`, `characters.js`, `theme.js`; test `tests/boardView.test.js`, `tests/mapModel.test.js`.

**Interfaces:** node `color` is `colorOf(role, character)`; `null` is painted with a faint neutral fill and a dashed outline. Dead wins and stays solid gray.

- [x] Failing tests: both models give the category color, `null` without one, the own color by default, and keep `dead`.
- [x] Implement; the list dot gets a dashed ring class. `npm test` passes.

##### Task 5: color box

**Files:** create `src/ui/colorBox.js`; modify `src/ui/map.js`, `places.js`, `src/model/settings.js`, `styles.css`, `e2e/run.js`.

**Interfaces:** `createColorBox(store)` -> `{ el, sync() }`, one per map tab. `getColorBoxFolded()` / `setColorBoxFolded(on)` in settings.

- [x] Failing browser group: pixel colors on both maps, the list dot, the player view and the PNG; change "Colorear por"; delete the chosen attribute and undo; counts; folded state survives a reload; not shown to players nor in the PNG; 30 long categories scroll; both themes; 360 px.
- [x] Implement: top left, "Colorear por" ("Color propio" first), categories with counts, "Sin categoría", "Editar atributos…". `npm run test:browser` passes.

#### Phase 4: the rest of the app

##### Task 6: search and missions

**Files:** modify `src/model/search.js`, `missions.js`, `src/ui/missions.js`; test `tests/search.test.js`, `tests/missions.test.js`.

**Interfaces:** `matchCharacter` and `meets` receive a character whose `properties` come from `propertiesOf`; `propertyKeys(role)` includes attribute names.

- [x] Failing tests: `chileno` and `nacionalidad chileno` find the character; "nacionalidad igual a chileno" is met; attribute names are offered as mission keys.
- [x] Implement. `npm test` passes.

##### Task 7: CSV

**Files:** modify `src/model/csv.js`, `tests/csv.test.js`.

- [x] Failing tests: a column named like an attribute (ignoring case) assigns and creates the missing categories; only the first such column does, later ones stay free properties; export writes one column per attribute, even if empty, before the property columns; export then import into a list with the same attributes adds the same data, with a free property of the same name kept; the preview changes nothing.
- [x] Implement. `npm test` passes.

#### Phase 5: closing

##### Task 8: documents and review

**Files:** `src/ui/tutorial.js`, `README.md`, `docs/project.md` (features, code map), `docs/testing.md` (guide section 11, CRLF endings), `docs/pending-checks.md`, `docs/conversations.md`.

- [x] Update the texts; `npm test`, `npm run test:browser`, `npm run bench` with no failed step.
- [x] One reviewer subagent on the whole branch (not Fable); fix what it finds, tests first.
- [ ] `npm run build:exe`; after approval, move spec and plan into `docs/history.md`.

<a id="2026-12-26-search-suggestions-implementation"></a>

*Originally `docs/superpowers/plans/2026-12-26-search-suggestions.md`.*

### Search suggestions: work plan (part 2 of 4)

Spec: [2026-12-26-search-suggestions-design.md](#2026-12-26-search-suggestions-design). Approved by the user (2026-12-26). New branch `suggestions`, from `master`.
Each phase is tests first, gets an entry in `docs/progress.md`, stops for your review and is committed when you approve it.
I implement it myself, with one reviewer subagent at the end. No new dependencies, UI in Spanish, nothing pushed unless you ask.

#### Phase 1: data (no new screen, but the search improves)
- [x] Save this plan in the project, correct the lines that say attributes are not on `master`, and write in the designs what you decided on 2026-12-26:
  - Lines: with "Ver cambios" on, the lines that changed are never faded; the others fade as usual.
  - Lines on the physical map: "far" is the distance between the characters on that map, compared with the usual length of its lines. With the option on, only distance counts: strong relations (10 or -10) fade too.
  - Lines on the relation map: as designed, the stronger the relation the less it fades, and 10 or -10 never does.
  - Fog: a second Esc leaves the mode, as in "Dibujar"; the frame is never shown in the player view.
- [x] `src/model/search.js`: a free property with the same word as a relation type is found, as attributes already are. `facción aliados` gives those characters; `aliados` alone gives them and the relations.
- [x] New `src/model/suggestions.js`, a pure function from a list and a text to what to offer:
  - Empty text: "Atributos", "Propiedades" and "Relaciones"; an empty group is left out.
  - A chosen attribute or property: its values, each with how many characters have it.
  - Text being typed: names of properties, values, relation types and characters, ignoring case and accents.
- [x] Relation types come from the scene on screen; those the search cannot find (under 3 letters) are not offered.

#### Phase 2: the list on screen
- [x] New `src/ui/suggestions.js`, joined to the box in `src/ui/search.js`. It floats over the page, so nothing moves, and scrolls when long.
- [x] Mouse, arrows and Enter. The first Esc closes the list, the second clears. Enter with nothing highlighted goes to the next match, as today.
- [x] Choosing a property writes its name and opens its values; choosing a value, a relation type or a character writes it and searches.
- [x] It closes when leaving the box or changing list, and is announced to screen readers.
- [x] Browser checks: mouse, keyboard only, both themes, 360 px wide.

#### Phase 3: closing
- [x] Tutorial, README, `docs/project.md`, test guide and pending checks.
- [x] Independent review and its fixes, full tests, `.exe` and desktop zip rebuilt.

#### Cases I will test on purpose
- Every suggestion offered finds at least one character or relation when chosen.
- An attribute and a free property with the same name: offered once, with the values of both.
- Values with spaces, colons, accents, only numbers or very long; empty values are not offered.
- Undo, a scene change or an edit while the list is open: it never offers what no longer exists.
- 2500 characters with thousands of different values: typing stays fluid and the list shows a limited number.
- Ctrl+Z, dialogs and the player view behave as before with the list open.

<a id="2026-12-26-line-fading-implementation"></a>

*Originally `docs/superpowers/plans/2026-12-26-line-fading.md`.*

### Fading far relations: work plan (part 3 of 4)

Spec: [2026-12-26-line-fading-design.md](#2026-12-26-line-fading-design). Approved by the user (2026-12-26), with the three changes below. New branch `fading`, from `master`.
Each phase is tests first, gets an entry in `docs/progress.md`, stops for the user's review and is committed when approved. Implemented inline, with one reviewer subagent at the end. No new dependencies, UI in Spanish, nothing pushed unless asked. The list file and the autosave do not change.

#### What the evaluation changes in the design (approved)

1. **One control per map tab**, each with its own tick and slider, instead of one in "Relaciones" for both: fading can be on in the physical maps only.
2. **What "far" means.** The design compares with the usual spacing (relation map) or usual length (physical). Neither works: the nearest neighbour is at 20-139 units while the median line is 179-589, so almost every line would fade; and with two towns of 5 people, 25 of the 45 lines go between towns, so the usual length is the long one and nothing would fade. Instead, each map is measured between its own short lines (10th percentile) and long ones (90th).
3. **Strength is the stronger of the two directions**, not their average: 10 one way and -10 the other average 0 and would fade as the weakest.

Also found: a relation with only a type (value 0 both ways) has no line today, so there is nothing to fade; that stays.

#### The rule (`src/model/fading.js`, new)

- `lineScale(edges) -> { near, far }`: 10th and 90th percentile of the lengths; `null` without edges.
- `farness(length, scale) -> 0..1`: `(length - near) / max(far - near, near)`, clamped; 0 when the divisor is 0. Similar lengths therefore barely fade, and a single line never does.
- `lineOpacity(edge, scale, { amount, byStrength }) -> 0.1..1`: `1 - amount * farness * (byStrength ? 1 - strength / 10 : 1)`, rounded to tenths so lines are still stroked in few groups. `strength = max(|ab.v|, |ba.v|)`.
- `amount` goes from 0.1 to 0.9 (slider 10-90 %, 70 % at first), so a line never disappears by fading alone.

#### Phase 1: the rule and the "Relaciones" map

Files: create `src/model/fading.js`, `src/ui/fadeControl.js`, `tests/fading.test.js`; modify `src/model/settings.js`, `src/ui/map.js`, `src/styles.css`, `tests/settings.test.js`, `e2e/run.js`.

- [x] Write the three points above in the design, and this plan's approval.
- [x] Failing tests of the rule: 10 and -10 stay at 1 with `byStrength` and fade without it; 10/-10 in opposite directions stay at 1; at equal length, weaker is never more opaque; longer is never more opaque; two towns of 5: lines inside 1, between towns `1 - amount`; one line, equal lengths, and everyone on one spot: 1, never NaN; result never under 0.1.
- [x] Failing tests of the settings: `getFading(tab)` / `setFading(tab, { on, amount })`, `tab` being `'map'` or `'places'`; off and 0.7 at first; each tab apart; damaged values give the defaults.
- [x] Implement both.
- [x] `createFadeControl(tab, onChange)`: tick "Atenuar lejanas" and, only while ticked, a slider "Cuánto se atenúan" (with its label for screen readers). In the toolbar of "Relaciones", after "Reorganizar".
- [x] `drawMap` takes `fading`. In full: every line of the selected character, lines lit by a search, changed lines with "Ver cambios". Lines already dimmed by a selection or search stay as today.
- [x] The scale is worked out once per model, not per frame: zooming never changes it and dragging a character changes only their lines. The PNG uses the same setting.
- [x] Browser check, seen failing first: tick and slider change the canvas; a selected character's lines are in full; the choice survives a reload; the exported image fades too.
- [x] `npm test`, all browser groups, screenshots in both themes. With fading off the canvas must be identical to `master`'s. Entry in `progress.md`; stop.

#### Phase 2: physical maps

Files: modify `src/ui/places.js`, `src/ui/placesExport.js`, `src/model/boardView.js`, `tests/boardView.test.js`, `e2e/run.js`.

- [x] The same control on the physical maps, with its own setting (floating at the bottom left: the bar had no room at 1366 px). Only distance counts (`byStrength: false`).
- [x] The scale uses all the lines between the characters drawn on that map, even those not shown, so "Mostrar siempre sus relaciones" does not change how the others look. Kept until the list, the map or the player view changes.
- [x] Failing tests of the scale: the same with one or all characters showing lines; hiding a layer updates it; no lines, no error.
- [x] The opacity multiplies that of the layers, as now. Same exceptions as in phase 1.
- [x] The player view and "Exportar PNG" follow the setting of the physical maps. The player bar gets no control.
- [x] Browser check: two groups far apart; near lines in full, far ones fainter, a 10 included; player view and image the same; at 1366 px with the panel fixed the bar does not grow taller than today by more than one line.
- [x] Time per frame with 200 characters all related and 1000 x 20, fading on and off, on both maps. If it adds more than a third, reduce the opacity steps.
- [x] Tests, entry, stop.

#### Phase 3: closing

- [x] Adjust the curve and the first value of the slider with the user, if they ask after trying it.
- [x] Tutorial, README, `docs/project.md` (code map included), test guide section 13, `pending-checks.md`, `testing.md`, `conversations.md`.
- [x] One reviewer subagent over the whole branch; fix what matters, tests first.
- [x] `.exe` and desktop zip rebuilt; the page inside checked against `dist/index.html`.
- [x] Entry, stop. After approval: commit, archive the design and this plan in `history.md`.

#### Review focus

Several towns of different sizes; one character very far from everyone; everyone on one spot; a list of two; "Ver cambios" with a removed relation (its dotted line stays as it is).

<a id="2026-12-26-drawing-interface-implementation"></a>

*Originally `docs/superpowers/plans/2026-12-26-drawing-interface.md`.*

### Drawing interface: work plan (part 4 of 4)

Spec: [2026-12-26-drawing-interface-design.md](#2026-12-26-drawing-interface-design). Approved by the user (2026-12-26), with the five points below. New branch `draw-interface`, from `master`.
Each phase is tests first, gets an entry in `docs/progress.md`, stops for the user's review and is committed when approved. Implemented inline, with one reviewer subagent at the end. No new dependencies, UI in Spanish, nothing pushed unless asked. Drawings, files and autosave do not change.

#### What the evaluation settles in the design (approved)

1. **The toolbox always has two columns.** At 1366 x 768 the map is about 500 px high: nine buttons in one column, with color and size, need about 550. One arrangement for every window, and it scrolls on a lower one.
2. **The strip and the toolbox float over the map**, at the top left (free in both modes, since the color box hides), so opening them moves nothing. Today "Dibujar" takes 81 px of map: a second line of bar (52) and the help line (29). The bar goes back to one line; the help line stays.
3. **The preview of the size shows on the map**: while the slider moves, a sample at the center, as thick as it will be at the current zoom, and a number beside the slider. A box in the toolbox cannot show an eraser 200 units wide.
4. **Two colors:** blue frame for drawing, orange for fog.
5. **"Niebla" keeps its button pressed in its bar**, as today, besides the exit of the strip. Only "Listo" goes away.

Found on the way: the Esc that leaves the player view must not also leave the fog mode the master had on before; it gets its own test. Any width up to 1000 is already valid in stored drawings. Rubbing out with radius 100 over 1000 marks took no longer than with 25 (under 40 ms on a trial stroke).

#### Phase 1: the frame, the strip and Esc, in both modes

Files: create `src/ui/modeFrame.js`; modify `src/ui/places.js`, `src/ui/drawTools.js`, `src/styles.css`, `e2e/run.js`.

- [x] Write the five points above in the design.
- [x] Browser checks, seen failing first: strip and frame show in each mode with its name, and in neither without it; "Salir (Esc)" leaves and the focus goes to the button of the mode; the player view shows neither, entered from drawing or from fog; leaving it with Esc returns to the fog mode with its frame, and one more Esc leaves that.
- [x] `createModeFrame({ leave })` -> `{ el, set(mode) }`, `mode` being `'draw'`, `'fog'` or `null`: strip "Modo dibujo" / "Modo niebla" with the button "Salir (Esc)". The frame is a border over the map that takes no clicks.
- [x] Fog: Esc cancels what is in progress, then lets go of the tool, then leaves. A held Esc never goes from one to the next. Drawing: as today. An Esc used by a menu, dialog or panel leaves nothing.
- [x] "Listo" goes away; the checks that used it use the strip.
- [x] `npm test`, all browser groups, screenshots in both themes and at 360 px. Entry; stop.

#### Phase 2: the toolbox and the size

Files: create `src/ui/drawToolbox.js` (icons, buttons, color, size); modify `src/ui/drawTools.js`, `src/ui/places.js`, `src/styles.css`, `e2e/run.js`; create `tests/drawToolbox.test.js`.

- [x] Failing tests of the size: `createSizes()` keeps one value for brush and shapes, one for the eraser and one for text; ranges 1-60, 5-100 and 10-96; they start at today's middle ones (8, 25 and 28); a value out of range is brought inside.
- [x] Browser checks, seen failing first: the nine tools by name and tooltip, the chosen one marked; a stroke drawn with the slider at 1 and at 60 has that thickness; the eraser and the text use theirs; each remembers its own on changing tools and on leaving and entering the mode.
- [x] Nine inline SVG icons in the color of the text. Buttons of 44 px, each with its tooltip and accessible name.
- [x] Color and slider under the tools. "Mover" and "Seleccionar" turn the slider off.
- [x] The sample on the map while the slider moves, by mouse or arrows; it goes away by itself and never gets into the drawing or the image.
- [x] The bar keeps map selector, layer, background, "Sin fondo", "Relleno" and "Cuadrícula", on one line at 1366 px.
- [x] "Borrar trazo" moves to the right of the toolbox. A check that nothing covers anything at 1366 x 768, with the layers panel fixed at 1366 and 1100, in a low window (450 px) and at 360 px.
- [x] Drawing that starts next to the toolbox and passes under it goes on without a cut.
- [x] By keyboard: Tab goes through the toolbox, choosing a tool returns the focus to the map, and the arrows on the slider do not move the map.
- [x] Tests, screenshots in both themes, entry, stop.

#### Phase 3: closing

- [x] Adjust icons, colors and order with the user, if they ask after trying it.
- [x] Tutorial, README, `docs/project.md` (code map included), test guide (section 5 corrected, new section 14), `pending-checks.md`, `testing.md`, `conversations.md`.
- [x] One reviewer subagent over the whole branch; fix what matters, tests first.
- [x] `.exe` and desktop zip rebuilt; the page inside checked against `dist/index.html`.
- [x] Entry, stop. After approval: commit, archive the design and this plan in `history.md`, `master` when the user says so.

#### Review focus

Esc with a menu, a dialog or the layers panel open; the player view entered from each mode; changing list, map or tab with a mode on; the working layer hidden; low and narrow windows; undo while drawing.

## Progress log

<a id="progress-log"></a>

*Originally `docs/progress.md`.*

### Progress log

What has been built, phase by phase, and how. Read this first to know the current state of the project. First plan: `docs/superpowers/plans/2026-12-15-friends-implementation.md`; later plans are beside it.

**Current state (2026-12-24):** Everything planned so far is complete, approved, checked by hand by the user and on `master` (pushed to GitHub): the first plan (Phases 0-8), optimization, search, locate and accessibility, timeline and statuses (delivery 1 of 3), physical maps (delivery 2), and delivery 3 (fog of war with the player view, drawing tools). Audited on 2026-12-23; the four faults found are fixed (`docs/testing.md`) and the `.exe` was rebuilt afterwards. Touch, a second screen and accessibility with real tools are not checked and are to be left aside (user, 2026-12-24). Missions are complete, tried by the user and on `master` (PR #2). The note of a mission is also kept on closing (merged 2026-12-24). No work is in progress. Where the work differs from its plans (documented in the entries), it stays as approved (user, 2026-12-24). The `.exe` was last rebuilt on 2026-12-24 and includes all of it. Phone layout: postponed (user, 2026-12-24). Open minor points: the two "Pending" sections about looks and minor faults below, `docs/accessibility-audit.md`, and the notes left in some older entries (for example, search Phase 4 and optimization "Known limits").

#### Entry template

Append one entry per phase, newest at the bottom. Keep it factual and short.

```markdown
## Phase N: <name> — <date> — <approved by user: yes/no>

**Built:** files created or changed (one line each, with purpose).
**How:** key implementation decisions and anything that differs from the plan.
**Public interfaces:** exact signatures other code relies on (only if new or changed).
**Checks:** commands run and their result; manual checks and who confirmed them.
**Criteria covered:** list of the 12 criteria now met (numbers).
**Pending / notes:** known gaps, follow-ups, deviations to review.
```

#### Entries

#### Phase 0: Scaffold — 2026-12-15 — approved by user: yes

**Built:** `package.json` (scripts dev/build/test, dev dependencies only), `vite.config.js` (vite-plugin-singlefile), `index.html` (Spanish title and h1 "Mapa de relaciones"), `src/main.js`, `src/styles.css`, `README.md`, `.gitignore` (node_modules, dist, .superpowers), `tests/smoke.test.js`.
**How:** Vite 8.4.4, vite-plugin-singlefile 2.3.4, Vitest 5.1.2 (all latest at install time, dev only; zero runtime dependencies). The build inlines script and CSS into one `dist/index.html` (1.07 kB).
**Public interfaces:** none yet.
**Checks:** `npm test` → 1 passed. `npm run build` → OK, `dist/index.html` has 0 matches for `<script src=` / `<link rel="stylesheet"`. Task review (subagent): spec compliant, approved, no Critical/Important issues. Manual double-click check on file:// confirmed by the user when approving the phase.
**Criteria covered:** none yet (scaffold only).
**Pending / notes:** committed after user approval (first commit of the repo).

#### Phase 1: Data model and JSON files — 2026-12-15 — approved by user: yes

**Built:** `src/model/role.js` (role, character and relation operations), `src/model/fileFormat.js` (JSON <-> role), `tests/role.test.js` (14 tests), `tests/fileFormat.test.js` (35 tests).
**How:** roles are mutated in place (the store will snapshot with `structuredClone` in Phase 4). Relations are a dictionary `"idA|idB" -> {v, t}`; positions are keyed by character id. `parseRole` validates everything first and builds a new role with new ids, so a bad file never leaves partial data. Every validation error is Spanish (`RoleError`, `FileFormatError`). Duplicate names are rejected case-insensitively after trimming.
**Public interfaces:**
- `role.js`: `MAX_CHARACTERS=300`, `MIN_VALUE=-10`, `MAX_VALUE=10`, `RoleError`, `createRole(name)`, `addCharacter(role, {name, color?, properties?})`, `updateCharacter(role, id, patch)`, `removeCharacter(role, id)`, `setRelation(role, fromId, toId, {value, type}, mutual=false)`, `getRelation(role, fromId, toId)` -> `{v, t}`.
- `fileFormat.js`: `FileFormatError`, `serializeRole(role)` -> object (`formato`, `version`, `nombre`, `personajes`, `matriz`, `tipos`, `posiciones`), `parseRole(data)` -> Role.
**Checks:** `npm test` -> 3 files, 50 tests passed. TDD RED/GREEN seen by each implementer. Task reviews (subagent): both approved, no Critical or Important. Review Focus 2 (malformed files) and 4 (delete cleans relations) are covered by passing tests.
**Criteria covered:** logic of 9 and 10 (save/load format). The buttons come in Phase 6.
**Pending / notes (Minor, parked):** `updateCharacter` strips `id` from patches but no test asserts it; patch fields like `color` are not validated; relation `type` is not validated as a string; a save drops all positions if any character lacks one (they are recalculated on load); diagonal values in files are ignored; role `nombre` empty is accepted.

#### Phase 2: CSV import — 2026-12-15 — approved by user: yes

**Built:** `src/model/csv.js` (CSV parsing and import), `tests/csv.test.js` (15 tests).
**How:** the import parses first, plans the additions after de-duplication, and only then adds, so a fatal error (no `nombre` header, empty file, more than 300 characters) leaves the role untouched. The separator (`;` or `,`) is detected from the header line ignoring quoted text; BOM, CRLF and lone CR are handled; quoted fields keep separators, doubled quotes and line breaks. `color` is used only when it is a valid hex, otherwise the default color is assigned. Other columns become properties and empty cells are skipped. Existing names, names repeated in the file and blank names are reported in `skipped` with Spanish reasons. `role.js` was not modified; characters are added through `addCharacter`.
**Public interfaces:** `CsvError`, `parseCsv(text): string[][]`, `importCharactersFromCsv(role, text): { added: number, skipped: {name, reason}[] }`.
**Checks:** `npm test` -> 4 files, 65 tests passed. TDD RED/GREEN seen. Task review (subagent): approved, no Critical or Important; adversarial inputs (unterminated quote, only separators, ragged rows, 5 MB cell, lone CR) did not crash. Review Focus 1 (Excel CSV) is covered by passing tests.
**Criteria covered:** none of the 12 directly (CSV is an extra of the design). The Importar CSV button comes in Phase 6.
**Pending / notes (Minor, parked):** 3-digit hex colors like `#abc` are stored as given (also in `fileFormat.js`); `<input type=color>` needs `#rrggbb`, so normalize colors at the model layer in Phase 4 before binding the color editor (shared `normalizeColor`, update tests). `parseCsv(undefined)` throws a raw TypeError (the UI always passes a string). An unterminated quote swallows the rest of the file into one cell without a warning. No test for overflow that dedup brings back under 300.

#### Phase 3: Map layout — 2026-12-15 — approved by user: yes

**Built:** `src/layout/force.js` (link building and force layout), `tests/force.test.js` (11 tests).
**How:** Fruchterman–Reingold variant with the spec's constants (k=130, 600 iterations, repulsion k²/d, attraction w·d²/k·1.2, extra repulsion for negative weights |w|·k²/d·2.5, gravity 0.08, step cap from 1.5k to almost 0). Initial positions on a circle with jitter from a seeded PRNG (mulberry32), so the same seed gives the same map. Coincident nodes are separated deterministically; output coordinates are always finite. `role.js` was not modified.
**Public interfaces:** `buildLinks(role): { nodes: {id}[], links: {a, b, w}[] }` (visible characters only; `w = (vAB+vBA)/2` normalized by max |w|; zero-weight pairs omitted) and `computeLayout(nodes, links, { seed = 1, iterations = 600, k = 130 } = {}): Record<id, [x, y]>`.
**Checks:** `npm test` -> 5 files, 76 tests passed. 300 nodes / 1,000 links lay out in about 355 ms. Task review (subagent): approved, no Critical or Important. Measured margins over 7 seeds: triangle clustering ratio 0.214–0.215 (threshold 0.5); negative pair about 800–1,050 units farther than an unrelated pair, always the farthest pair of the graph. Review Focus 3 (0 or 1 visible, all-zero weights) is covered by passing tests.
**Criteria covered:** logic of 5 and 7 (proximity from weights, visible clustering). Drawing comes in Phase 5.
**Pending / notes (Minor):** with the literal spec constants the layout spreads over about 1,000–2,000 units, so the map camera (`fitView`, Phase 5) must fit that scale. The negative-link test compares against one unrelated pair only (stronger: compare with the max). The 0.001 step floor means the last steps are not exactly 0 (matches "almost 0").

#### Phase 4: Roles, characters and matrix UI — 2026-12-15 — approved by user: yes (2026-12-16)

**Built:**
- `src/model/history.js`, `src/model/store.js` (+ tests): undo stack (60) and the store of roles.
- `src/model/role.js`, `csv.js`, `fileFormat.js`: new `normalizeColor` (fixes the Phase 2 note: `#abc` -> `#aabbcc`), used by character add/update, CSV import and file parsing.
- `src/ui/topbar.js`: role selector, Nueva, Renombrar, Borrar, Deshacer, Ctrl+Z.
- `src/ui/characters.js`: character list with visibility checkbox, add, editor (name, color, properties), delete, "N / 300" counter, Spanish error line.
- `src/ui/matrix.js` + `src/map/viewport.js` (`visibleRange`) + `tests/viewport.test.js`: virtualized matrix with the cell editor.
- `index.html`, `src/main.js`, `src/styles.css`: PC-first shell (top bar, left panel with tabs Personajes / Matriz, right area reserved for the map).
**How:** all role edits go through `store.commit`, so undo covers them; `commit` snapshots with `structuredClone` and rolls back if the edit throws. The character panel updates rows and editor in place (so keyboard focus and the first click on another row are not lost) and resets a field from the model when a commit fails. The matrix renders only the visible cells on both axes (128 DOM cells with 300 characters, not 90,000) and builds its editor once per pair. Role creation, rename and deletion are not undoable; undo history is cleared when the active role changes. User text is never inserted with `innerHTML`.
**Public interfaces:** `createHistory(limit=60)`, `createStore(initial?)` -> `{ getState, activeRole, addRole, renameRole, deleteRole, setActive, commit, undo, canUndo, subscribe }`, `normalizeColor(color)`, `visibleRange(scroll, viewport, cell, total, overscan=3)`, `mountTopbar(el, store)`, `mountCharacters(el, store)`, `mountMatrix(el, store)`.
**Checks:** `npm test` -> 8 files, 101 tests passed. `npm run build` OK, `dist/index.html` has no external script/stylesheet references. Task reviews (subagent): Tasks 5, 6 and 7 approved (Task 6 after two fix rounds). Subagents drove the built page in headless Chrome with real key and mouse events and confirmed: Tab order and focus, one-click row selection after an edit, duplicate/empty names revert with a Spanish error, mutual and one-way relations in the matrix, hidden characters dimmed, `<b>x</b>` shown as text, delete with relations, Ctrl+Z, invalid values rejected, matrix visible when opening its tab after adding characters. The user then checked it by hand (see below).
**Criteria covered (verified by the user):** 1, 2, 3, 4, 8 (matrix dimming; the map filter comes in Phase 5).
**Fix after the user's manual check (criterion 8):** the user reported that unchecking a character changed nothing in the matrix. Root cause: the toggle did reach the matrix (the `dim` class was applied and undo removed it), but `opacity: 0.35` on white cells with light-grey dashes was imperceptible, and it made the sticky headers translucent. Fix: hidden characters now get an opaque grey header with an italic struck-through name, and their cells a grey base with a dark hatch (also over colored value cells); titles and `aria-label` say "(oculto en el mapa)". Changed `src/styles.css` and `src/ui/matrix.js`. `npm test` 101 passed, build OK; before/after screenshots viewed. Awaiting the user's re-check.
**Second report on criterion 8 (same day):** the user said characters still did not show in the matrix. Not reproducible: with the Chrome DevTools protocol, real mouse/keyboard events, Chrome, Edge and Opera GX (the user's browser, opening `dist/index.html` directly) at widths 600–1920 px, characters appear and the hidden one is hatched. Working hypothesis (not confirmed by the user): there is no autosave until Phase 6, so reloading the page to pick up a new build empties the role, and the Matriz tab then showed a blank grid with no message. Added the empty state (message in Spanish "Aún no hay personajes. Añádelos en la pestaña «Personajes» para ver la matriz.", grid hidden) in `src/ui/matrix.js` and `src/styles.css`; verified by running (fresh load, add, hide, undo, delete all, new role, reload). `npm test` 101 passed. Note: reloading still empties everything until Phase 6.
**Layout change requested by the user (same day):** on screens >= 900 px the layout is now fixed to the window height: top bar and map stay in place, the left panel does not grow the page, the character list scrolls inside itself (own scrollbar) with counter and add row fixed above and the character editor pinned below (max 45% of the tab, scrolls internally); below 900 px the stacked layout still scrolls normally. CSS only (`src/styles.css`). Verified by running in Chrome (1366x768, 1280x600, 800 wide) and in Opera GX (screenshot viewed).
**Temporary test data (removed):** `src/tmp-seed.js` (role "Prueba 40", 40 characters, ~60 relations) was used for the user's manual check of the scrolling layout and has been deleted together with its two lines in `src/main.js`.
**Manual tests performed by the user (all passed, 2026-12-16):** criteria 1-4 (roles, characters, add/edit/delete, colors); criterion 8 matrix part (hidden characters shown grey/hatched in the matrix; the map part is verified in Phase 5); plain-text rendering of `<b>x</b>`; undo (button and Ctrl+Z); many characters scrolling in the matrix; fixed-height layout with the character list scrolling inside its own panel, editor pinned below, map area fixed, with 40 characters.
**Final checks at close:** `npm test` 8 files / 101 tests passed; `npm run build` OK after removing the temporary seed.
**Pending / notes (Minor, deferred):** the matrix editor can sit off-screen on small screens; Guardar closes the editor (unspecified); h1 is outside `#topbar`; Ctrl+Z is skipped also in checkbox/color inputs; `e.key.toLowerCase()` without optional chaining; role rename is not undoable but undo snapshots include `role.name`; text typed is lost after a failed commit; Enter during IME composition; `forceSync` reset not in a `finally`; store test gaps (undo of relations/positions at store level, 61 commits, unsubscribe during notify).

#### Phase 5: Map — 2026-12-16 — approved by user: yes

**Built:**
- `src/map/viewport.js`: `zoomAt`, `panBy`, `fitView` (scale 0.02..8), with tests.
- `src/ui/map.js`: canvas map with Generar mapa, Reorganizar, +, −, Ajustar; wheel zoom, pan, node drag, selection with edge labels.
- `src/ui/exportPng.js` + `tests/exportPng.test.js`: `sanitizeFileName`, `exportPng`; "Exportar PNG" button in the top bar.

**How:** the map draws the characters that have a saved position. "Generar mapa" lays out the visible ones and removes the positions of the others (one undo step), so hiding, showing or adding a character changes the map only at the next generate; deletion is immediate. One line per pair: width from the average of both directions, red dashed if negative, thin gray if the average is 0. Dragging a node saves its position (one undo step).
**Public interfaces:** `mountMap(el, store)` -> `{ generate(reseed?), exportCanvas() }`, `sanitizeFileName(name)`, `exportPng(canvas, suggestedName)`, `mountTopbar(el, store, { onExport })` (replaces the Phase 4 signature).
**Plan deviation:** minimum scale lowered from 0.1 to 0.02: 300 characters spread about 15,000 units and did not fit.
**Checks:** `npm test` -> 9 files, 115 tests passed; `npm run build` OK. Task reviews (subagent) approved (Task 9 after one fix round: a click or drag was lost right after editing a text field). Subagents drove the built page in headless Chrome with real mouse events (generate, select, drag, zoom, pan, buttons, hide + generate, undo, 0/1/300 characters, PNG export with the name `a:b?` -> `ab.png`, cancel, empty map). The user then checked it by hand (see below).
**Criteria covered (verified by the user):** 5, 6, 7, 8 (map), 11, 12.
**Manual tests by the user (passed):** the Phase 5 gate list, plus a temporary role with 100 characters and random relations (removed afterwards). The 300-character limit was only checked by subagents in a headless browser.
**Pending / notes (Minor, deferred):** at the 300-character fit the nodes are about 1 px dots (zoom in to read); very large maps export below 2x (capped at 8000 px per side and about 40 MP); `mapa.png.` still doubles the extension; `fitView` in a container no larger than twice the margin drops to the minimum scale; a device pixel ratio change and real touch input are unverified.

#### Phase 6: Files and autosave — 2026-12-16 — approved by user: yes

**Built:**
- `src/model/storage.js` + `tests/storage.test.js`: autosave of all roles to `localStorage`.
- `src/ui/topbar.js`: Guardar (downloads `<name>.json`), Cargar (adds a new role), Importar CSV, "Sin guardar en archivo" indicator; `beforeunload` warning while any role has unsaved changes.

**How:** the autosave stores each role in the file format (so it is validated on load) plus which roles are unsaved. Stored data that cannot be read is copied to a second key before it is overwritten. A tab whose view of the autosave is stale (another tab wrote it) does not overwrite it and says so. CSV files are decoded as UTF-8 with a Windows-1252 fallback (Excel in Spanish). `posiciones` now holds `null` for characters without a position (before, one missing position dropped them all). A file without positions gets a generated map with no undo step.
**Checks:** `npm test` -> 157 tests passed; `npm run build` OK. Task review approved, one fix round (unsaved indicator required by the design doc; unsaved state kept across reloads; second tab overwriting the autosave; undo step after loading). Subagents checked in headless Chrome and Edge: save/load round trip, bad and foreign JSON, Windows-1252 CSV, autosave restore, beforeunload, two tabs, blocked and full storage. The user then checked it by hand (see below).
**Criteria covered (verified by the user):** 9, 10.
**Manual tests by the user (passed):** the Phase 6 gate list (Guardar, Cargar, wrong file, CSV import, reload, close warning).
**Pending / notes (Minor, deferred):** a cancelled download still counts as saved (not detectable from the page); switching role in a second tab makes the first one stale; after the stale-tab alert nothing on screen shows that autosave is off; large files without positions freeze briefly on load (no "Generando…"); autosave serializes all roles on every change (about 90 ms per 300-character role); browsers only show the close warning after the page has been used.

#### Phase 7: Tutorial, example and delivery — 2026-12-16 — approved by user: yes

**Built:**
- `src/ui/example.js` + `tests/example.test.js`: the "Ejemplo" role (8 invented characters, two clusters, negative and one-way relations), with its map laid out.
- `src/ui/tutorial.js`: 7-step tutorial dialog; "Tutorial" button in the top bar.
- README updated; the 12 "Cumplido" boxes ticked in the source spec.

**How:** the example is created only when the autosave has nothing stored, and is not marked unsaved. The tutorial opens once (flag in `localStorage`), so people who already have data also see it once. The character order of the example sets a wide layout so names show in small windows.
**Final review:** whole-project review found no Critical or Important issues. Fixed afterwards: undo keeps the list name; "Reorganizar" no longer changes the seed of other lists; an open matrix cell editor refreshes after undo or rename instead of rewriting old values.
**Checks:** `npm test` -> 163 tests passed; `npm run build` OK. Subagents checked in headless Chrome. The user then checked the Phase 7 list by hand and approved.
**Pending / notes (Minor, deferred):** with a dense 300-character role, 60 undo snapshots can take about 1 GB of memory and each edit about 0.2 s; several 300-character roles can fill the `localStorage` quota (the .json file is the safe copy); blocked storage gave an empty "Rol 1" instead of the example (fixed in the bug sweep); "Reorganizar" may hide names in short windows.

#### Post-delivery: bug sweep — 2026-12-16 — approved by user: yes

**Built:** fixes in `src/model/csv.js`, `fileFormat.js`, `src/ui/{characters,matrix,map,topbar,exportPng,tutorial}.js`, `src/main.js`, `src/styles.css`, `index.html`; 7 new tests.
**How:** fixed: keyboard access to the character editor and matrix cells, Ctrl+Z on checkboxes, layout jump on the first edit, touch taps moving nodes, CSV quotes swallowing rows, Windows-1252 JSON, blank list name, `mapa.png.`, matrix editor below the fold, IME Enter, long names, blocked storage without the example.
**Checks:** `npm test` -> 170 passed; `npm run build` OK; headless Chrome and Edge (mouse, keyboard, touch, file inputs).
**Manual tests by the user (passed):** keyboard opening of a character and a matrix cell (Tab, Enter); Ctrl+Z on the visibility checkbox; no header jump on the first change; cell editor buttons in view; CSV with an unterminated quote rejected; `mapa.png.` saved as `mapa.png`. Touch, blocked storage and Windows-1252 were checked only by automated and browser tests.
**Pending / notes:** no pinch zoom; map nodes not reachable by keyboard; no on-screen sign that a stale tab stopped autosaving; dense 300-character roles stay slow (0.3-0.45 s per edit, about 470 MB of undo); physical touch, real IME and second monitor untested. The full table is a local working file (`.superpowers/`, not in the repository).

#### Post-delivery: dark mode — 2026-12-16 — approved by user: yes

**Built:** `src/ui/theme.js` + `tests/theme.test.js`; color variables in `src/styles.css`; pre-paint script in `index.html`; "Modo oscuro" / "Modo claro" button.
**How:** follows the system until the button is pressed; the choice is kept in `localStorage`. PNG export always uses the light palette. To reach 4.5:1, matrix value shades and some light grays changed slightly, and light node outlines are a bit darker.
**Checks:** `npm test` -> 185 passed; `npm run build` OK; headless Chrome and Edge with emulated `prefers-color-scheme`. The user then confirmed by hand that dark mode works.

#### Phase 8: Windows executable — 2026-12-16 — approved by user: yes

**Built:** `desktop/` (C# WinForms + WebView2 host), script `npm run build:exe` -> `release/Mapa de relaciones.exe` (about 47 MB, self-contained, git-ignored).
**How:** the exe embeds `dist/index.html` and serves it from a fixed origin, so autosave does not depend on where the exe is; data in `%LOCALAPPDATA%\friends`, separate from the browser version. One instance at a time; closing with unsaved changes asks first. The web app is unchanged.
**Checks:** `npm test` -> 185 passed; subagents drove the real exe (persistence, close warning, dialogs, CSV import, load, downloads, second instance, crashes). Review approved, one fix round. The user then checked it by hand and approved.
**Pending / notes:** unsigned (SmartScreen may warn on another PC); app icon `desktop/app.ico` (added at the user's request); the file dialog follows Windows language; closing while a page dialog is open asks "not responding" after 5 s; a matrix value not confirmed with "Guardar" is discarded on close.

#### Optimization, Phase 1: Remove the cap, generators, benchmark baseline — 2026-12-20 — approved by user: yes

**Built:** `src/model/role.js`, `csv.js`, `fileFormat.js`, `src/ui/characters.js` (the 300 cap and its messages removed; counter reads "n personajes"); `bench/generate.js` (`createDenseRole`, `createSparseRole`), `bench/bench.js` (`npm run bench`, Node-level, one child process per profile), `bench/browser/run.js` (`npm run bench:browser`, real built page in headless Chrome with `puppeteer-core`, temporary profile), tests for the generators.
**How:** generators write `role.characters` and `role.relations` directly (`setRelation` searches the character list on every call and would take hours at 1000 characters). Profiles: dense 200/500/1000 (every pair has a value) and sparse 1000/2500/5000 with 20 relations per character. The browser harness drives the real UI (file input, matrix editor, map mouse events) and measures the longest main-thread block with a frame-gap probe.
**Checks:** `npm test` -> 13 files, 189 tests passed; `npm run build` OK, `dist/index.html` has no external script or stylesheet. Task reviews (subagent) approved after one fix round each (commit measurement edits spread across the role with create/clear/change mix; pan and zoom split, idle wait, 3-minute step wait).

**Baseline before the optimization (Node, `npm run bench`):**

| Profile | commit (avg 20) | heap after 60 commits | buildLinks | computeLayout (600 it) | serializeRole | v1 JSON |
| --- | --- | --- | --- | --- | --- | --- |
| dense 200 | 40 ms | 220 MB | 14 ms | 0.5 s | 16 ms | 0.2 MB |
| dense 500 | 353 ms | 1.5 GB | 90 ms | 3.3 s | 147 ms | 1.3 MB |
| dense 1000 | 1.7 s | 6.1 GB | 0.5 s | 14.2 s | 0.6 s | 5.2 MB |
| sparse 1000 x 20 | 22 ms | 122 MB | 0.6 s | 3.0 s | 0.5 s | 4.8 MB |
| sparse 2500 x 20 | 57 ms | 373 MB | 4.6 s | 17.0 s | 4.0 s | 30 MB |
| sparse 5000 x 20 | 129 ms | 747 MB | 20.8 s | 66.4 s | 34.5 s | 120 MB |

Undo itself costs about 0 ms (it swaps in a stored copy); its cost is the memory and the clone made on every commit.

**Baseline before the optimization (real page in Chrome, `npm run bench:browser`):**

| Profile | Cargar | Generar mapa (longest block) | edit cell | Deshacer | pan frame | reload and restore |
| --- | --- | --- | --- | --- | --- | --- |
| dense 200 | 1.1 s | 0.6 s (0.6 s) | 99 ms | 385 ms | 4 ms | 0.6 s |
| dense 500 | 8.6 s | 4.1 s (4.1 s) | 745 ms | 440 ms | 15 ms | 7.5 s |
| dense 1000 | 48 s | 24.5 s (24.5 s) | 4.0 s | 25.5 s | FAILED: about 25 s per frame, 10 min not enough for 30 | FAILED: autosave stored nothing (quota), alert shown |
| sparse 1000 x 20 | 10.5 s | 4.3 s (4.2 s) | 711 ms | 1.1 s | 3 ms | 6.7 s |
| sparse 2500 x 20 | 120 s | 26.1 s (26.1 s) | 7.3 s | 7.3 s | 7 ms | FAILED: autosave stored nothing (quota), alert shown |
| sparse 5000 x 20 | FAILED: not loaded after 10 minutes | not reached | | | | |

**Findings (the baseline confirms the spec):** dense 1000 and sparse 2500 cannot autosave (the 5 MB `localStorage` quota); every edit at 1000+ dense blocks the window for seconds; Generar mapa blocks the window for 24 s with no sign of life; a 5000-character role does not even load in 10 minutes (buildLinks and the v1 file are the first bottlenecks). Matrix scrolling stays fast at every size (virtualized).
**Pending / notes (Minor, deferred):** the bench's small-profile timings are noisy (e.g. 63 vs 385 ms for the same Deshacer); the browser harness does not cancel a timed-out action (it can contaminate the next one); `--target exe` is not implemented in the browser harness. Full minor list in the local ledger (`.superpowers/`).

#### Optimization, Phase 2: Undo by entries — 2026-12-20 — approved by user: yes

**Built:** `src/model/journal.js` (`createJournal`, `recordInto`, `note`, `revert`); `src/model/role.js` (the primitives record journal entries; new `setPositions` and `setPosition`); `src/model/store.js` (`commit`/`undo` use the journal, no `structuredClone`); `src/model/csv.js` (`previewCsvImport`); `src/ui/map.js` and `src/ui/topbar.js` (call sites).
**How:** an edit no longer clones the whole role. Each primitive records small entries (what it changed and the old value) and undo reverts them in reverse order. Map generation, autosave and the file format are unchanged.
**Public interfaces:** `journal.js`: `createJournal()`, `recordInto(journal, entry)`, `note(...)`, `revert(role, entries)`; `role.js`: `setPositions(role, positions)`, `setPosition(role, id, pos)`; `csv.js`: `previewCsvImport`.
**Checks:** `npm test` -> 14 files, 204 tests passed. `npm run build` OK, `dist/index.html` 51.54 kB (gzip 18.97 kB), 0 matches for `<script src=` / `<link rel="stylesheet"`. `npm run bench` (Node, one profile at a time) and `npm run bench:browser` (dense 200, 500, 1000 and sparse 1000 x 20; sparse 2500 and 5000 skipped, their load takes minutes and this phase does not change it).

**Node, before (Phase 1) -> after:**

| Profile | commit (avg of 20) | heap delta after 60 commits | undo |
| --- | --- | --- | --- |
| dense 200 | 40 ms -> 0.0 ms | 220 MB -> -0.0 MB | ~0 -> 0.0 ms |
| dense 500 | 353 ms -> 0.1 ms | 1.5 GB -> -0.1 MB | ~0 -> 0.0 ms |
| dense 1000 | 1.7 s -> 0.1 ms | 6.1 GB -> -0.3 MB | ~0 -> 0.0 ms |
| sparse 1000 x 20 | 22 ms -> 0.0 ms | 122 MB -> -0.3 MB | ~0 -> 0.0 ms |
| sparse 2500 x 20 | 57 ms -> 0.1 ms | 373 MB -> -0.9 MB | ~0 -> 0.0 ms |
| sparse 5000 x 20 | 129 ms -> 0.2 ms | 747 MB -> -1.8 MB | ~0 -> 0.0 ms |

**Browser, before (Phase 1) -> after:**

| Profile | edit one matrix cell | Deshacer | hide + show one character (after) | heap after edits (after) |
| --- | --- | --- | --- | --- |
| dense 200 | 99 -> 52 ms | 385 -> 51 ms (JS; 368 ms to the painted frame) | hide 50 ms, show 45 ms (JS) | 14.3 MB |
| dense 500 | 745 -> 415 ms | 440 -> 419 ms (JS) | hide 417 ms, show 419 ms (JS) | 54.7 MB |
| dense 1000 | 4.0 s -> 2.2 s | 25.5 s -> 25.7 s (same) | hide 4.4 s, show 25.7 s | 313.4 MB |
| sparse 1000 x 20 | 711 -> 718 ms (same) | 1.1 s -> 1.1 s (same) | hide 910 ms, show 1123 ms | 80.0 MB |

Phase 1 did not record "hide + show" or the browser heap after edits, so those two columns have no "before". The Node `commit`, heap and `undo` rows come from the journal change, as intended.

**Rows that did NOT change, and why:** Node `generate`, `buildLinks`, `computeLayout`, `serializeRole` and the browser Cargar, Generar mapa, pan, zoom and reload-and-restore rows are the same as the baseline within noise. Map generation, load, map drawing and autosave belong to later phases. At dense 1000 every browser edit, Deshacer and show still costs 2-25 s because each edit redraws the map's 477,000 links (map drawing is Phase 5) and re-serializes everything for autosave (Phase 4). dense 1000 still fails pan (about 25 s per frame), zoom and autosave (5 MB quota, alert shown), as in the baseline.

**Measurement correction (diagnosis, 2026-12-20):** the first Phase 2 measurement showed browser Deshacer at dense 500 going from 440 ms to 3830 ms. It was not a regression: Deshacer does not regenerate the map. The harness waited for a late painted frame that sometimes arrives about 3.8 s after the click, in the old and the new build alike (3 runs each; the page's own JS took about 450 ms). The harness now waits for the page to be idle first, reports the JS time and the time to the painted frame separately, and takes the median of 3 for actions under 1 second. The table above uses those corrected numbers (JS time, median of 3). Notes: `.superpowers/sdd/.../phase2-deshacer-diagnosis.md` (local).
**Criteria covered:** none new (memory and commit cost of undo).
**Pending / notes (Minor, deferred):** position arrays are kept by reference in journal entries (always assign fresh arrays); no store-level test undoes a mixed sequence of removal + `setPositions` + update; the CSV is parsed twice in the topbar.

#### Optimization, Phase 3: Loading screen and fast layout — 2026-12-20 — approved by user: yes

**Built (Tasks 5-9b):**
- Task 5: loading screen (overlay with message, progress and `Cancelar`; the rest of the page is `inert` while it shows).
- Task 6: `buildLinks` works from the relations instead of testing every pair.
- Task 7: layout computed in slices, so the window stays responsive and the task can be cancelled.
- Task 8: Barnes-Hut approximation above 300 nodes; maps of 300 characters or fewer give the identical layout as before.
- Task 9: loading screen wired to generate map, open file, save and CSV import.
- Task 9b (added after the Task 9 browser run, not in the first plan): `parseRole` went from O(n^3) to O(n^2) (found by a diagnosis; this was the cause of the 120 s load) and the overlay is painted before parsing files over 1 MB.

- Task 9c (added at the user's request after testing dense-500): every map node has the same fixed radius (20) instead of `16 + 3*sqrt(degree)`; relations are shown only by the lines. The look of every map changes on purpose; positions do not.

**Findings from the user's manual test (2026-12-20), with `dense-500.json` (500 characters, every pair related, a synthetic worst case):** not a regression (the baseline build looks and loads the same). The nodes overlapped because the radius grew with the degree (fixed by Task 9c) and a fully connected role collapses into a disc about 400 units wide (about 16 units per node). The user then saw 2-second freezes on zoom in/out and on hiding a character (the headless harness measured about 14 ms per zoom frame and about 420 ms per hide, so the real window needs a measurement of its own). The user agreed to do this at the start of Phase 5: draw the map into a cached image while zooming or panning, a cheaper rebuild when hiding a character, simplified links for very large roles. A realistic sample (`realistic-400.json`, 400 characters, about 6 relations each) loads in 0.75 s, generates in 0.7 s and edits in 94 ms.

**Design change during this phase (user, 2026-12-20):** the autosave will be timed instead of per change: every X minutes (1 minute default and minimum, up to 60 in a new Opciones dialog, or disabled), only when something changed, and nothing is written when the page closes. It is written in the spec and the plan (Tasks 11 and 11b of Phase 4) and not built yet.
**Checks:** `npm test` -> 15 files, 240 tests passed. `npm run build` OK, `dist/index.html` 58.18 kB (gzip 21.54 kB), 0 matches for `<script src=` / `<link rel="stylesheet"`. `npm run bench` (Node, one profile at a time, `node --expose-gc`) and `npm run bench:browser` for dense 500, dense 1000, sparse 2500 x 20 and sparse 5000 x 20 (`BENCH_STEP_TIMEOUT_MS=60000`); dense 1000 stopped at the pan step (about 25 s per frame, outer 580 s bound), so its pan, zoom, scroll, hide/show, reload rows are missing.

**Node, before (Phase 1) -> after:**

| Profile | buildLinks | computeLayout (600 it) | serializeRole |
| --- | --- | --- | --- |
| dense 200 | 14 -> 23 ms | 0.5 -> 0.45 s | 16 -> 15 ms |
| dense 500 | 90 -> 167 ms | 3.3 -> 2.8 s | 147 -> 150 ms |
| dense 1000 | 0.5 -> 0.84 s | 14.2 -> 10.7 s | 0.6 -> 0.69 s |
| sparse 1000 x 20 | 0.6 s -> 16 ms | 3.0 -> 1.3 s | 0.5 -> 1.2 s (noisy) |
| sparse 2500 x 20 | 4.6 s -> 44 ms | 17.0 -> 3.7 s | 4.0 -> 8.7 s (noisy) |
| sparse 5000 x 20 | 20.8 s -> 95 ms | 66.4 -> 8.6 s | 34.5 -> 36.7 s |

Dense buildLinks is the same within noise (every pair has a relation, 477k links at 1000). Serialize did not change in this phase (Phase 4).

**Browser, before (Phase 1) -> after:**

| Profile | Cargar | Generar mapa total (longest block) | edit one cell (JS) |
| --- | --- | --- | --- |
| dense 500 | 8.6 -> 5.2 s | 4.1 s (4.1 s) -> 9.0 s (0.45 s) | 745 -> 420 ms |
| dense 1000 | 48 -> 18.8 s | 24.5 s (24.5 s) -> 43.9 s (2.1 s) | 4.0 -> 2.1 s |
| sparse 2500 x 20 | 120 -> 13.3 s | 26.1 s (26.1 s) -> 12.5 s (6.7 s) | 7.3 -> 7.2 s |
| sparse 5000 x 20 | not loaded in 10 min -> 45 s | not reached -> 44.0 s (31.4 s) | 30.4 s |

Pan/zoom/scroll frames stay fast (dense 500 14 ms, sparse 2500 8 ms, sparse 5000 13 ms). Reload and restore still fails for sparse 2500 and 5000 (autosave quota alert), as in the baseline; dense 500 restores in 4.2 s (2.7 MB autosave).

**What improved:** loading big files (sparse 2500 120 s -> 13 s; sparse 5000 now loads in 45 s); buildLinks and computeLayout for sparse roles; the freeze during Generar mapa for dense 500/1000 (longest block 24.5 s -> 2.1 s at dense 1000) and sparse 2500 (26.1 s -> 6.7 s). Dense Generar mapa takes longer in total because the work is sliced so the window can repaint (dense 1000 43.9 s vs 24.5 s).
**What remains slow, and the phase that fixes it:**
- Autosave serialization (sparse 5000 36 s, sparse 2500 8.7 s) and the quota failure (dense 1000, sparse 2500, sparse 5000): Phase 4.
- Dense 1000 map redraw of about 477k links, `buildModel` (about 1.5 s) and notifying subscribers; this also explains the 2-30 s of every edit / Deshacer at 1000+ and the 31 s longest block of sparse 5000 and 6.7 s of sparse 2500 in Generar mapa: Phase 5.
- `addCharacter` O(n^2) name check: Phase 5 candidate.
**Not measured:** the browser harness does not report whether the overlay appears nor the time until the app is usable after the load beyond "Cargar"; responsiveness under the overlay is only inferred from the longest main-thread block. The `.exe` was not tested.

**Manual checks for the user (Phase 3 gate):**
1. Generate the map of the example role: no overlay flash, same map as before.
2. Open a large role and watch the progress; cancel once; let it finish once. Sample files (not in git, regenerate with the one-liner below): `C:/Users/user/AppData/Local/Temp/claude/s/170886756643/scratchpad/samples/dense-500.json` (1.4 MB) and `.../samples/sparse-2500.json` (31 MB). `bench/out` is not git-ignored, so they were not written there. There is no npm script that writes a role file; to make one, from the project folder: `node -e "import('./bench/generate.js').then(async g=>{const f=await import('./src/model/fileFormat.js');require('fs').writeFileSync('sparse-2500.json',JSON.stringify(f.serializeRole(g.createSparseRole(2500,20))))})"` (use `createDenseRole(500)` for the dense one).
3. The window never shows "no responde" in the browser, nor in the `.exe` built with `npm run build:exe`.
**Criteria covered:** none new.

#### Optimization, Phase 4: Timed autosave in IndexedDB — 2026-12-20 — approved by user: yes

**Built (Tasks 10, 11, 11b, 12):**
- Task 10: IndexedDB storage module (`src/model/storage.js`): one atomic transaction per save, one record per role plus a `meta` record, and a revision number that detects a second tab having written in between (stale-tab conflict).
- Task 11: timed autosave (`src/model/autosave.js`, wired in `src/main.js`): a tick every X minutes that writes only if something changed; nothing is written when the page closes. Migration from the old `localStorage` copy: the data is written to IndexedDB and verified by reading it back; the old copy is never deleted or changed; if the read-back fails, IndexedDB is cleared so the next start still finds the old copy. Startup is asynchronous, under the loading screen ("Cargando tus listas…").
- Task 11b: `Opciones` dialog (`src/ui/options.js`) with the autosave interval: Desactivado, 1, 2, 5, 10, 15, 30 minutes and 1 hour (default 1 minute).
- Task 12: size and write-time measurements in real Chrome (below).

**Design decisions / changes the user asked for in this phase:** autosave is timed instead of per change (1 minute default and minimum, up to 1 hour, or disabled); nothing is written when the page closes (the browser's "unsaved changes" warning stays for the file); the edit path no longer serializes any role; the `.exe` build is left to the end (after all phases). Storage moved from `localStorage` (5 MB quota) to IndexedDB so large roles can be kept.
**Checks:** `npm test` -> 20 files, 287 tests passed. `npm run build` OK, `dist/index.html` 65.26 kB (gzip 23.58 kB), 0 matches for `<script src=` / `<link rel="stylesheet"`. The `.exe` was not built or run.

**Autosave, before (Phase 1/3) -> after (headless Chrome, temporary profile, timers shortened 10x so the real tick fires; `task13/t13.mjs`, derived from Task 12):**

| Profile | Autosave write (before) | Write -> commit (after) | Longest main-thread block in the write | Stored size | Reload and restore (before -> after) |
| --- | --- | --- | --- | --- | --- |
| dense 500 | per change, 2.7 MB in localStorage | 334 ms | 313 ms | 7.0 MB | 7.5 s (Phase 1) / 4.2 s (Phase 3) -> 0.64 s |
| dense 1000 | FAILED, quota alert | 1.7 s (mostly off the main thread) | none above 150 ms | 38 MB | no autosave -> 22.4 s |
| sparse 1000 x 20 | per change | 24 ms | none above 150 ms | 0.7 MB | 6.7 s -> 0.12 s |
| sparse 2500 x 20 | FAILED, quota alert | 62 ms | none above 150 ms | 2.1 MB | no autosave -> 0.24 s |
| sparse 5000 x 20 | serialize 36 s, never loaded | 139 ms | none above 150 ms | 4.3 MB | no autosave -> 0.60 s |

No alert or dialog appeared in any run. Restore time is measured from `page.reload` until the characters counter shows the full count. Each profile was run once.

**Edit cost (browser harness, real page; autosave no longer on the edit path), before Phase 4 -> now (JS time, median of 3):**

| Profile | edit one matrix cell | Deshacer |
| --- | --- | --- |
| dense 500 | 420 ms (Phase 3) -> 280 ms | 419 ms (Phase 2) -> 281 ms (painted frame about 3.8 s, the late-frame effect already documented in Phase 2) |
| sparse 1000 x 20 | 718 ms (Phase 2) -> 28 ms | 1.1 s (Phase 2) -> 25 ms |

Same run: dense 500 Cargar 4.8 s, Generar mapa 8.4 s (longest block 0.29 s), pan 15 ms/frame, zoom 21 ms avg (max 224 ms), hide + show about 0.3 s JS each; sparse 1000 Cargar 2.2 s, Generar mapa 2.5 s, pan 4 ms, zoom 3 ms, hide + show 32/36 ms JS. The remaining 280 ms at dense 500 is the map redraw and `buildModel` (Phase 5).

**What remains slow, and the phase that fixes it:**
- Dense 1000 reload and restore (22 s): it is the app building its in-memory form from the stored 38 MB, not IndexedDB; same cause as the load of big files. Phase 5.
- Map redraw, `buildModel` and notifying subscribers on every edit, hide and Deshacer at dense sizes (dense 500 about 0.3 s, dense 1000 seconds); the 2 s freezes on zoom and on hiding a character reported by the user: Phase 5.

**Not measured:** the `.exe`; two real tabs (the stale-tab check is covered by tests, not by the headless run); the real browser profile of the user (migration from their real `localStorage` data); the interval options other than the shortened default; sparse 2500 restore in a private window with the 31 MB sample file (the numbers above use a generated role of the same shape).
**Stale harness (pending note, `bench/browser/run.js` not edited):** (1) the `reload and restore` step still reads `localStorage['friends:roles']` and fails with "autosave stored nothing"; it should wait for an autosave tick (shorten timers as `t13.mjs` does or use the 1-minute interval), read the IndexedDB `roles` store size and then reload. (2) The step `loadFile` looks up the file input right after `load`; with the asynchronous startup the input does not exist yet and the run fails with "Cannot read properties of null (reading 'uploadFile')", so it must wait for the selector. For this entry a patched copy outside the repo (`task13/run13.mjs`) was used for the edit/Deshacer rows.
**Pending / notes (Minor, deferred, from the local ledger):**
- Task 10: `onblocked` resolves null but the pending open request can later succeed on an unheld connection (close it in `onsuccess`; matters if VERSION > 1); `put`/`delete` inside request callbacks could be wrapped in try/catch + `tx.abort()` to keep the console clean; redundant `const result = await run; return result` (`storage.js` about 292-323) and function-scope `keys`; missing tests: invalid meta / order mismatch -> unreadable, save before load on a non-empty store -> conflict, open onblocked/onerror. Note: `save` never writes a role that is in `roles`, not in `changedIds` and not yet stored, so the caller passes all ids on the first save and on migration; a save before any load on a non-empty store returns conflict (startup always loads first).
- Task 11: migration failure shows the generic "autosave unavailable" message; the `inFlight` chain grows if a save never settles; `clear()` guard gap (a second tab that wrote between this tab's save and its load can pass the guard, a window of milliseconds); `undo()` ignores `clear()`'s result (a double failure can leave data hiding the legacy copy); `vi.unstubAllGlobals` not in `finally` in the `stop()` test.
- Task 11b: the `Cerrar` button of Opciones is left-aligned (reused `.tutorial-actions button:first-child{margin-right:auto}`) unlike the tutorial dialog; the topbar wraps "Modo claro" to a second row at 1200 px; `button('Opciones',()=>{})` + `mountOptions` handler is roundabout; no tests for stored array/string settings; the `dialog[open]` guard also blocks opening Opciones while the tutorial is open.

**Manual checks for the user (Phase 4 gate):**
1. SAFETY FIRST: before opening the new build with the real lists, press `Guardar` on each real list to keep a file copy. The migration never deletes the old copy in the browser storage, but a file copy is the safest.
2. Open `dist/index.html` in the same browser you normally use for the app. All your lists are there (migrated from the old storage). On the first start the loading screen "Cargando tus listas…" shows briefly.
3. Make an edit. The badge "Sin guardar en archivo" is unchanged. Wait more than 1 minute and reload: the edit is still there.
4. Make an edit and close the tab right away: the browser warns about unsaved changes (file). By design, that edit is NOT in the autosave.
5. Open `Opciones`, choose another interval and reload: the choice is kept. Choose `Desactivado`, edit, wait 3 minutes and reload: the edit is gone. Set 1 minuto again: within the next minute the pending edit is saved (reload to confirm).
6. Open two tabs of the app at once. Edit in one, wait a minute, then edit in the other: the stale-tab message appears.
7. Large file: in a PRIVATE window open `C:/Users/user/AppData/Local/Temp/claude/s/170886756643/scratchpad/samples/sparse-2500.json` (31 MB). Before it failed to autosave (alert); now it should save after the first minute without any alert, and a reload restores it quickly (measured with a generated sparse 2500 x 20 role: 0.24 s after reload).
8. The `.exe` is not part of this gate (it is built after Phase 6).

#### Optimization, Phase 5: Measure and fix the rest — 2026-12-20 — approved by user: yes

**Built (Tasks 13a, 13, 14):**
- Task 13a: the browser harness (`bench/browser/run.js`) repaired for the asynchronous startup (waits for the file input) and for the IndexedDB restore check (reads the stored record instead of `localStorage`); added an "app ready" row.
- Task 13: measurements of every action on dense 1000 and sparse 5000 x 20 in the built page (table below).
- Task 14: `buildModel` walks the relations once without splitting every key; the map model is not rebuilt when the notify did not change the role (for example after `Guardar`).

**Not needed (rows measured "ok"):** drawing the map into a cached image while panning/zooming, rendering only the visible rows of the character list, and a faster `removeCharacter`/`buildLinks`. The user, testing the Phase 4 build, also reported zoom, clicking, panning and hiding characters fine with the dense and sparse samples.
**Checks:** `npm test` -> 20 files, 294 tests passed. `npm run build` OK, `dist/index.html` 65.64 kB (gzip 23.72 kB); CSS and JS are inline (the only `rel="stylesheet"` match is the inlined style tag; 0 `<link>` and 0 `<script src=`). The `.exe` was not built.

**Before (Task 13) -> after (Task 14), dense 1000 in the built page:**

| Action | Before | After |
| --- | --- | --- |
| Hide a character | 1329 ms | 677 ms |
| Show a character | 1351 ms | 661 ms |
| Edit one cell | 1350 ms | 672 ms |
| Deshacer | 1340 ms | 714 ms |
| Remove a character | 1852 ms | 1208 ms |
| CSV import, 1000 rows | 1526 ms | 851 ms |
| Guardar | 2100 ms | 781 ms |
| Last block of Generar mapa | 1312 ms | 666 ms |

Node: `buildModel` dense 1000 about 1.5 s -> 0.8 s; sparse 5000 x 20 187 -> 86 ms. Sparse 5000 rows were already "ok" except `Guardar`.

**Rows that are NOT "ok" after the phase (the gate says "ok on every row"; stated plainly):**
1. Remove a character at dense 1000: 1.2 s, slightly above the 1 s rule. The sample is a synthetic fully connected role (999,000 relations); the cost is the rebuild (0.8 s) plus the scan in `removeCharacter` (0.54 s in Node).
2. `Guardar` of sparse 5000: about 30 s and 119.7 MB. This is the known limit of the v1 file format (two n×n arrays) and was not changed, by decision; version 2 of the maps-and-timeline project is to solve it. `Cargar` of that file works (1.4 s).
3. Dense 1000 hide, show, edit and Deshacer are still about 0.7 s: under the rule, but not instant.
4. The dense 1000 restore after reloading takes about 22 s (rebuilding from a 38 MB record behind the loading screen), unchanged: it is layout/model work behind the overlay.

**Known and left as is:** `Cargar` and `Generar mapa` totals at dense 1000 (18-21 s) are work behind the loading screen, not a single blocking action.

**Pending / notes (Minor, deferred, from the local ledger):**
- Task 13a: the restore check proves a record with the right character count exists, not that it holds the latest edit; the harness accepts the `beforeunload` dialog.
- Task 14: the `indexOf` key split lacks a `cut<0` guard (theoretical, ids are UUIDs); `MAX_LABEL` is duplicated in tests; the split-count guard could be brittle; no test of the `mountMap` subscriber on `markSaved` mid-press (only the tracker unit tests). Also noted: the skip applies only after `markSaved` (hide/show change the drawn map, so they must rebuild); `markSaved` mid-drag no longer cancels the drag.

**Manual checks for the user (Phase 5 gate):**
1. Run `npm run build`, open `dist/index.html` in a PRIVATE window and use `Cargar` with `C:/Users/user/AppData/Local/Temp/claude/s/170886756643/scratchpad/samples/dense-500.json`, then (in turn) `C:/Users/user/AppData/Local/Temp/claude/s/170886756643/scratchpad/samples/sparse-2500.json`.
2. Scroll the matrix, edit a cell, press `Deshacer`, hide and show a character, remove a character: each reacts within about a second (dense 500) or instantly (sparse 2500).
3. Pan, zoom and click characters on the map.
4. Import a CSV of many rows (any CSV you already have will do).
5. Press `Guardar` on `sparse-2500.json`, then `Cargar` the saved file to check it works (it takes a while; the file is about 31 MB).
6. With the realistic sample `C:/Users/user/AppData/Local/Temp/claude/s/170886756643/scratchpad/samples/realistic-400.json` everything is immediate.

##### Measurements (Task 13)

Measured 2026-12-20 on branch `optimization` (HEAD d8b154b), built `dist/index.html`, headless Chrome with a temporary profile (headed Chrome gave the same numbers for pan, zoom, scroll, list and hide). Times are medians of 3 unless the action is slower than 1 s (then one run). "fix" = one action blocks the window for more than 1 s or fails.

| Action | dense 1000 | sparse 5000 x 20 | Verdict | What dominates (fix rows) |
| --- | --- | --- | --- | --- |
| Scroll matrix (30 steps, frame time) | 6.6 ms avg, max 9 | 6.3 ms avg, max 8 | ok | |
| Open cell editor | 0.9 ms JS, 18 ms painted | 0.7 ms JS, 7 ms painted | ok | |
| Pan map (30 steps, frame time) | 112 ms avg, max 192 (headed 114 / 188) | 16 ms avg, max 28 (headed 15 / 24) | ok (dense is choppy, about 9 frames/s) | |
| Zoom map (30 steps) | 47 ms avg, max 54 (headed 48 / 67) | 15 ms avg, max 22 (headed 14 / 18) | ok | |
| Open Personajes tab (all characters) / select a row | 33 ms / 27 ms painted (1000 rows) | 88 ms / 70 ms painted (5000 rows) | ok | |
| Remove a character with many relations (UI, 1998 / 63 relations) | 1.85 s JS, 1.90 s painted | 304 ms JS, 336 ms painted | fix (dense) | `buildModel` 1.1 s + `removeCharacter` scan 0.54 s |
| `removeCharacter` alone (Node) | 543 ms | 46 ms | ok | |
| `buildLinks` (Node) | 880 ms (3 runs 872-903) | 95-108 ms | ok (dense is close to the limit) | |
| `buildLinks` in the app before the overlay can paint (Generar mapa) | block 0-856 ms, overlay appears 871 ms after the click | block 0-108 ms, overlay 354 ms after the click | ok (dense 86% of the 1 s limit) | |
| Guardar (.json v1) | 2.1 s block, 5.3 MB | 30.2 s block, 119.7 MB, no failure | fix (dense); sparse = known v1 limit | dense: `buildModel` 1.16 s (markSaved notify) + `serializeRole.relation` 0.55 s; sparse: `serializeRole.relation` 28.6 s of 31.8 s (50 M key lookups) |
| Cargar of that file back | 2.4 s, 999 characters | 1.4 s, 4999 characters, no failure | ok (overlay is up) | |
| Hide one character | 1.33 s JS, 1.38 s painted | 200 ms JS, 224 ms painted | fix (dense) | `buildModel` 1.1 s per notify (2.2 s in hide + show), `getRelation` 0.2 s |
| Show one character | 1.35 s JS, 1.40 s painted | 201 ms JS, 229 ms painted | fix (dense) | same |
| CSV import of 1000 rows | 1.5 s to the new count, 3.1 s to idle (first run), 1.6 s (profiled run) | 0.44 s | fix (dense) | `buildModel` in the store subscriber 1.16 s; the 1000 new characters have no position, so the model does not change |
| Harness: Cargar | 17.8 s (longest blocks 1.86, 1.33 s) | 13.6 s (longest block 1.0 s) | ok (user: loads fine) | layout; overlay is shown |
| Harness: Generar mapa | 20.7 s total, longest block 1.70 s | 13.5 s total, longest block 0.25 s | fix (dense) | the last block after the layout: commit then `buildModel` + redraw (1.3-1.4 s); layout `iterate` 11 s is spread over slices |
| Harness: edit one cell | 1.35 s JS, 1.40 s painted | 158 ms JS, 177 ms painted | fix (dense) | `buildModel` 1.07 s + `getRelation` 0.22 s |
| Harness: Deshacer | 1.34 s JS, 1.39 s painted | 156 ms JS, 171 ms painted | fix (dense) | same (`buildModel` in the notify) |
| Harness: reload and restore | 5.4 s to usable | 0.54 s to usable | ok | |

Not a "fix" by the 1 s rule but worth knowing: dense 1000 pan at 112 ms/frame is the map redraw of 477,310 links (the user judged pan and zoom fine in their real window).

**Rows marked "fix" (all dense 1000, one root cause):** remove a character, Guardar, hide, show, CSV import, Generar mapa (last block), edit one cell, Deshacer. Every one of them runs the map subscriber in `src/ui/map.js`, which calls `buildModel(role)` on every store notify. At dense 1000 `buildModel` walks 999,000 relation keys (`split`, two `getRelation` calls, a string `seen` set) and costs 1.1-1.4 s each time (CPU profile, self time). Sparse 5000 has no fix row except the Guardar limit below.

**Known v1 limit:** `Guardar` of sparse 5000 takes 30 s (119.7 MB file, 25 M cells in `matriz` and again in `tipos`), no failure. The profile puts 28.6 s in `serializeRole`'s `relation(a, b)` closure (a template-string key per cell, 50 M lookups). `Cargar` of the same file works (1.4 s, 4999 characters, no failure). It exceeds 5 s, so it is the known v1 limit that version 2 (maps-and-timeline project) solves; the format is not touched.

The full report with the CPU profiles was a local, git-ignored file that was not kept.

#### Optimization, Phase 6: Final verification (Task 15 Step 1) — 2026-12-21 — approved by user: yes

Verified on branch `optimization`, HEAD 92549b8 (code last changed in 6d8532e; `npm run build` re-run first: `dist/index.html` 65.64 kB). No product code changed, nothing committed. Browser version only: Chrome (headless, temporary profile deleted afterwards) and, where stated, Edge (same rule). The `.exe` was not built or run. Scratch scripts and logs: `C:/Users/user/AppData/Local/Temp/claude/s/170886756643/scratchpad/phase6/` (`m3.mjs` = Task 13b driver plus an "add a character" step; `t4.mjs` = restore and migration checks with generated roles; the Task 9 `drive.mjs`, Task 11 `t11.mjs` and Task 11b scripts were reused).

| # | Criterion | Result | Evidence | Notes |
| --- | --- | --- | --- | --- |
| 1 | Add, edit, delete, edit cells, undo, hide/show, CSV import: no crash, no single blocking action over about 1 s without the loading screen | met with note | `npm run bench:browser -- --profile "dense 500"`: edit 147 ms, Deshacer 141 ms, hide 155 / show 141 ms, reload and restore 589 ms; `"sparse 1000 x 20"`: edit 18 ms, Deshacer 15 ms, hide 21 / show 19 ms, restore 120 ms. `m3.mjs` (quiet machine), dense 1000: add 740 ms, edit 713, Deshacer 702, hide 681, show 719, CSV import (1000 rows) 932 ms; remove a character 1309 ms (run 1). Sparse 5000 x 20: add 195 ms, edit 91, Deshacer 100, hide 117, show 124, remove 237, CSV 372 ms; no crash, no page error in any run. Edge, sparse 2500 x 20: add 98 ms, edit 38, Deshacer 40, hide 56, remove 115, CSV 226 ms. Phase 5 numbers (still current) agree. | Over 1 s, as already documented: remove a character at dense 1000 (1.2-1.3 s, fully connected 999,000-relation sample); `Guardar` of sparse 5000 about 30 s (measured 41.9 s in `npm run bench`, `serializeRole`; known v1 file limit, not changed). In one noisy first dense 1000 run (another script was running) add took 1.26 s and hide/show 0.8-1.0 s; the quiet re-run (`dense1000-run2.log`) gave the 0.7 s values above, so those rows sit at 0.7 s but are not instant. Loads (18 s dense, 14 s sparse) are behind the loading screen; the longest single block while loading was 1.8-2.0 s dense and 1.07 s sparse. |
| 2 | Generar mapa shows the overlay with a moving percentage, Cancelar changes nothing, it finishes | met | `drive.mjs` dense 1000: overlay "Generando mapa… 5 %" -> 10 % -> 15 %; after Cancelar: overlay gone, Deshacer state same, map canvas hash same, Generar button enabled; second run finished after 18.1 s, overlay gone, map changed, Deshacer enabled; Ctrl+Z during the overlay did nothing. Sparse 2500 x 20: 13 % -> 25 % -> 38 % -> 50 %; same Cancelar result; finished in 6.8 s. No dialogs. | The load overlay is indeterminate ("Cargando archivo…"), by design. |
| 3 | 60 undo steps do not make memory grow with the role size | met | `node --expose-gc bench/bench.js --only "dense 1000"`: heap delta after 60 commits -0.3 MB; `--only "sparse 5000 x 20"`: -1.8 MB (same as Phase 2). Commit 0.1 ms, undo 0.0 ms at both sizes. | |
| 4 | Autosave restores exactly; no change = no write; Desactivado = no write; `localStorage` migrates without loss | met | `t4.mjs`, Chrome and Edge, 13/13 each: a generated sparse 1000 x 20 role (1000 characters, 19,824 non-zero cells) and a dense 200 role (39,800 cells) are loaded, an autosave tick passes (timers divided by 10), the page is reloaded; the role is shown again and `Guardar` before vs after the reload gives the same fingerprint (name, characters, matrix, types, positions) and equals the generated role. Migration: v1 payload in `friends:roles` built with `serializeRole` from generated roles (300, 80 and 50 characters; 2958 / 6320 / 236 cells): all three in IndexedDB, active role shown, each role identical to its source, `friends:roles` byte-identical after migration and after a reload. `t11.mjs` 17/17 in Chrome and 17/17 in Edge (first tick, edit + tick + reload, no write before the tick, two-tab conflict message, blocked IndexedDB). Task 11b script (`d11b.mjs`, Chrome and Edge): no edit over 8 s = 0 writes; Desactivado, edit, 20 s (3 ticks) = no write (null); back to 1 minute = the edit is written at the next tick (5.99 s). Harness reload at dense 500 and sparse 1000 restored the same role name and count. | Restore at dense 1000 / sparse 5000 was measured in Phase 5 (5.4 s / 0.54 s to usable; harness dense 1000 about 22 s in the Phase 4 entry); the byte-exact fingerprint check used the two smaller profiles. Edit then immediate reload is not restored by design (the unsaved-changes warning fires). |
| 5 | Maps up to 300 characters identical to today's | met | `npx vitest run tests/force.test.js`: 34 passed, including `golden: layouts up to 300 nodes are unchanged` (40 nodes seed 1, 300 nodes seed 7). `git archive 3d651d5 src` into a temp folder: the example role (8 characters, 16 links) laid out by the branch-start `computeLayout` and by HEAD: position values equal (`JSON.stringify` of the values identical; the character ids differ only because `createExampleRole` generates random ids). | The golden numbers were recorded from the branch-start code, so they also cover seeds and sizes the example does not. |
| 6 | All tests pass; new tests cover the listed areas | met | `npm test`: 20 files, 294 tests passed. Coverage: undo entries `tests/journal.test.js` (9), `tests/store.test.js` (31), `tests/history.test.js` (4); sliced layout equals sync `tests/force.test.js` (`computeLayoutAsync`, `createLayout`: "gives the same positions as computeLayout (40 and 400 nodes)", "computeLayoutAsync equals computeLayout with theta and exactBelow options"); Barnes-Hut quality `tests/force.test.js` (`Barnes-Hut above 300 nodes`: two cliques stay apart, finite coordinates at 350 and 5000 nodes, "within 10% for 95% of nodes at theta 0.8, equal at theta 0"); storage migration `tests/migrate.test.js` (9), `tests/legacyStorage.test.js` (11), `tests/storage.test.js` (16), `tests/autosave.test.js` (16); loading screen timing rule `tests/loading.test.js` (`createOverlayTimer`, `withLoading overlay timing`, 12). | |

**Not verified:** the `.exe` (not built, by instruction); migration of the user's real browser data (only generated roles were used; the real `friends:roles` and `%LOCALAPPDATA%\friends` were never touched); two real tabs with a real user (the two-tab conflict was driven by two pages of one temporary profile); Edge for dense 1000 and sparse 5000 (Edge ran sparse 2500, autosave, migration and conflict checks only; `npm run bench:browser` supports Chrome only); exact byte-level restore at dense 1000 and sparse 5000 (count-level restore was measured in Phase 5).

**Not met:** none of the six criteria is outright unmet. Two documented exceptions to criterion 1: removing a character at dense 1000 takes 1.2-1.3 s, and `Guardar` of sparse 5000 takes 30-42 s (known v1 limit).

**Final whole-branch review (Task 15 Step 3, most capable reviewer model, 2026-12-21):** verdict "ready after fixes"; no path that loses or corrupts data. It compared the layout, `buildLinks`, the file parser and the serializer against the commit the branch started from (3d651d5) with scripts: equal up to 300 characters, v1 file format byte-identical. A mixed undo sequence (remove with relations, positions, update, CSV import, hide/show, rename, a throwing commit) restores the exact role.
- **Fixed (commit `3b3ba2e`, scoped re-review approved):** `Guardar` of a role with more than 500 characters froze the window with no overlay (the 300 ms timer cannot fire during the synchronous serialization); now the overlay is painted first (sparse 2500: overlay visible when the work starts, save about 7 s; the example role never flashes it). The autosave passes a copy of the roles array. A comment in `journal.js` says position arrays are kept by reference.
- **Open, decision of the user:** if the user keeps using an old copy of the app in the same browser profile after the migration, the new build shows the older migrated snapshot without a warning (nothing is deleted). Options: no code (press `Guardar` on each list in the old copy and `Cargar` in the new one, delete leftover test roles) or a code change (store a fingerprint of the old copy at migration and warn once at startup when it differs).
- **Minor, kept as notes:** the "Sin guardar en archivo" flag comes back after a reload even after `Guardar` (safe side); startup mounting at dense 1000 has no overlay (about 0.8 s); the tutorial does not mention the autosave interval; double alert on memory failure; `requestAnimationFrame` has no timeout fallback for a hidden tab; the deferred minors of every task (local ledger) were triaged by the reviewer: none must be fixed before use.
**Left for the end (by the user):** the `.exe` (`npm run build:exe`, and its check against `%LOCALAPPDATA%\friends`, asking the user first), and the user's own test with their real lists (press `Guardar` on each list first).

**Phase 6 closing (2026-12-21):** the user approved Phase 6 and closed the optimization plan. Decision on the one open review item: **no code** for the "old and new build in one browser profile" case; the recommendation stands (press `Guardar` on each list in the old copy, `Cargar` it in the new build, delete leftover test roles). The new `.exe` was built with `npm run build:exe` (`release/Mapa de relaciones.exe`, 49.7 MB); it was NOT run, so `%LOCALAPPDATA%\friends` was not touched. Its checks (IndexedDB persistence under WebView2, first migration of the old data) are left to the user's own use.

#### Optimization: concluded — 2026-12-21 — approved by user: yes

Summary of the work (plan `docs/superpowers/plans/2026-12-20-optimization-implementation.md`, design `docs/superpowers/specs/2026-12-17-optimization-design.md`, branch `optimization`):

| Area | Result |
| --- | --- |
| 300-character cap | removed; roles of 1000 dense and 5000 sparse characters work |
| Undo | journal of entries; 60 steps do not grow with role size (heap change about 0 at dense 1000) |
| Map generation | sliced, with progress and Cancelar (no side effects); Barnes–Hut above 300 characters; maps of 300 or fewer identical to before (golden tests) |
| Loading screen | map generation, loading and saving files, CSV import, startup |
| Autosave | timed (1 minute default, up to 60 or Desactivado), IndexedDB, writes only when something changed, nothing on close; migration from the old `localStorage` copy that never deletes it |
| Node size | fixed radius (user decision) |
| Known limits | removing a character at dense 1000 takes 1.2 s; `Guardar` of a 5000-character role takes 30-42 s (v1 file format, 120 MB) |

**Tests carried out (all recorded above with numbers):**
- Automated: `npm test` 299 tests in 21 files at the end (golden layout tests, sliced = sync layout, Barnes–Hut, journal and undo, storage, migration, timed autosave, loading screen, parser); `npm run build` (single `dist/index.html`, 65.9 kB, no external requests).
- Node benchmark (`npm run bench`): parse, layout, model, undo and memory at dense 1000 and sparse 5000.
- Browser benchmark (`npm run bench:browser`, Chrome with a temporary profile; Edge for sparse 2500, autosave, migration and two-tab checks): every action timed per phase (Phases 1-5) and the six success criteria walked in Phase 6.
- Equivalence checks against the commit where the branch started (layout, links, parser, serializer): byte-identical up to 300 characters.
- Reviews: a task review for each task, and a final whole-branch review (one fix wave, `3b3ba2e`, and a scoped re-review, both approved).
- User checks: dense and sparse samples in the browser (zoom, click, pan, hide, undo), real use of the timings in Phases 3-5.
- Not verified: the `.exe`, the user's real data migration, two real tabs at once, byte-exact restore at dense 1000 and sparse 5000 (counts only).

#### Standards review (web and security) — 2026-12-21 — approved by user: yes (2026-12-22)

Checked against OWASP ASVS and the Web Frontend Security cheat sheet, Microsoft's WebView2 security guidance and the local-first principles (Ink & Switch), by reading the code:
- **Met:** no network requests in `src` (no `fetch`, WebSocket or external URLs) and nothing is sent anywhere; no `innerHTML`, `eval` or `document.write`; imported files are validated and a file with `__proto__` keys is rejected (tested, no pollution); no CSV export, so no formula injection; the `.exe` blocks navigation outside its own address, blocks new windows, disables DevTools, browser shortcuts, SmartScreen lookups and the browser menu, exposes no host objects or web messages, serves only the embedded page, and recovers when the page process fails; no encryption in client code (as advised); data stays on the device, saved as an open, documented JSON file with import from JSON and CSV (no lock-in), and the user keeps the file copy.
- **Gaps (not built, to decide with the user):** (1) no Content Security Policy in `index.html` (fixed the same day, see the entry below); (2) no CSV export (fixed the same day, see below); (3) no accessibility audit yet (the loading screen announces itself, but a full WCAG check was not done; done on 2026-12-22, `docs/accessibility-audit.md`); (4) the data on disk is not encrypted (acceptable for a local app; the OS account protects it); (5) the WebView2 runtime comes from Windows (Evergreen), so it updates itself.

#### Post-optimization: Content Security Policy and CSV export — 2026-12-21 — approved by user: yes (2026-12-22)

Both asked for by the user after the standards review.
- **Content Security Policy:** a `<meta http-equiv="Content-Security-Policy">` in `index.html`: `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'` (the single-file build needs inline script and style; nothing else is allowed, so the page cannot make requests). It also applies inside the `.exe`, which serves the same page.
- **Exportar CSV** (button in the top bar, my design call: the character list, not the matrix): columns `nombre`, `color` and one per property key, separator `;`, UTF-8 with BOM, cells that start with `= + - @`, tab or CR get a leading `'` (formula injection guard; such a name keeps the apostrophe if re-imported). `src/model/csv.js` `exportCharactersToCsv`, `src/ui/topbar.js`. README and tutorial mention it.
- **Tests:** `npm test` 302 tests in 21 files (3 new: format, formula guard, round trip through the importer). Built page in headless Chrome with a temporary profile: loading a 400-character role, Exportar CSV, Guardar, Opciones, Tutorial, Generar mapa and Exportar PNG produced 0 CSP violations or page errors; the CSV had the BOM and 401 lines (header plus 400). The `.exe` was rebuilt with both changes and not run.

#### Search and locate, Phase 1: Search — 2026-12-22 — approved by user: yes

**Built:** `src/model/search.js` (matcher for characters and relations), `src/ui/search.js` (search state and bar), `src/ui/characters.js` (filtered list; adding a character clears the search), `src/ui/map.js` (dimming, rings, matching lines, Enter to the next match), `index.html`, `src/main.js`, `src/styles.css`; tests `search`, `searchState`, `mapSearch`.
**How:** relation search was added to the design with the user on 2026-12-22 (rules in the design doc). Differences from the plan: filtered rows are hidden, not rebuilt; the next-match centering stays inline until Phase 2.
**Public interfaces:** `parseQuery`, `matchCharacter`, `typeWords`, `searchRole(role, text, types?)` -> `{ ids, relations } | null`; `createSearch(store)` -> `{ set, get, ids, relations, count, subscribe }`; `mountSearch(el, store, search, { onNext })`; `edgeMatches`, `nextMatchNode`; `mountMap(el, store, { loading, search })` also returns `nextMatch()`.
**Checks:** `npm test` -> 24 files, 323 tests passed; `npm run build` OK (71.23 kB). Headless Chrome with a temporary profile: 400 characters (`edad 30`, `magia`, `amigos`, `P0 amigos`, no results, Enter, Esc, add, role switch), the example role (click on a character during `Lira enemigas`), 2500 characters (each query applied within the 200 ms pause plus under about 80 ms); no page errors.
**Pending / notes:** not checked in the `.exe` or in light theme; with thousands of lines the dimmed ones still add up to a visible background (same opacity as selection); CSV import does not clear the search.

#### Search and locate, Phase 2: Locate — 2026-12-22 — approved by user: yes

**Built:** `src/map/viewport.js` (`centerOn`), `src/ui/map.js` (`locateStatus`, `locate`, pulse), `src/ui/contextMenu.js` (new), `src/ui/characters.js` (right click on a row, `Localizar` button in the editor, messages), `src/main.js`, `src/styles.css`; tests in `viewport` and `mapSearch`.
**How:** a character unchecked since the last generate is still drawn, so it is located as normal; "hidden" is reported only when it is not on the map. The pulse is two rings for 700 ms, skipped with `prefers-reduced-motion`.
**Public interfaces:** `centerOn(view, [wx, wy], [width, height], minScale = 1)`, `locateStatus(model, role, id)`, `map.locate(id)` -> `'ok' | 'hidden' | 'unplaced'`, `openContextMenu({ x, y, items, returnFocus })` -> close function, `mountCharacters(el, store, { search, onLocate })`.
**Checks:** `npm test` -> 24 files, 327 tests passed; `npm run build` OK (74.22 kB). Headless Chrome with a temporary profile (400 characters): right click, Esc, click outside, Shift+F10 then Enter, editor button, unplaced and hidden messages, menu kept inside the window, no pulse with reduced motion; no page errors.
**Pending / notes:** right click not checked in the `.exe` (the user checks it at the end; the button is the fallback).

#### Search and locate, Phase 3: Accessibility audit — 2026-12-22 — approved by user: yes

**Built:** `docs/accessibility-audit.md`; fixes in `index.html`, `src/main.js` (tab keyboard pattern), `src/ui/characters.js` (`aria-current`), `src/ui/map.js` (canvas label), `src/ui/tutorial.js` (table corner), `src/styles.css` (`--field-border`).
**How:** axe-core installed outside the repo; keyboard, focus, reflow and contrast checked by scripts in headless Chrome with a temporary profile.
**Checks:** `npm test` -> 24 files, 327 tests passed; `npm run build` OK (74.69 kB); accessibility assertions 8/8 (7 failed before the fixes); axe leaves one best-practice note (context menu outside a landmark).
**Pending / notes:** gaps left for the user to decide are listed in the report (dragging on the map, matrix grid navigation); no real screen reader was used.

#### Search and locate, Phase 4: Docs and final check — 2026-12-22 — approved by user: yes

**Built:** README, tutorial step "Explorar el mapa", design and `CLAUDE.md` handover; fixes from the final review in `src/model/search.js`, `src/ui/{search,map,characters}.js`.
**How:** one independent reviewer (subagent) read the whole branch and then the fix commit. Fixed: types with short words, three-letter plurals, punctuation inside types, connectors, slow redraws while searching a dense role, a pending search surviving a role change, the menu outliving its character, Enter not scrolling to the map in narrow windows.
**Checks:** `npm test` -> 24 files, 334 tests passed; `npm run build` OK; `npm run bench` in line with earlier figures (layout and model code unchanged); headless Chrome with a temporary profile, 2500 characters and the fixed cases, no page errors.
**Left open:** Enter says nothing when no match is on the map; after Ctrl+Z with the context menu open the focus goes to the page; hiding a character during a search on a fully connected 1000-character role takes about 1.4 s (0.7 s without a search); the accessibility gaps in `docs/accessibility-audit.md`; the `.exe` is not rebuilt.

#### Timeline, Phase 1: Scene model, file format v2, measurement — 2026-12-22 — approved by user: yes

**Built:** `src/model/timeline.js` (new, scenes); `src/model/role.js` (copy-on-write, statuses, removing a character from every scene), `src/model/journal.js` (undo entries for scenes, sharing and statuses), `src/model/fileFormat.js` (version 2, version 1 still loads), `src/model/store.js` (roles without scenes get one); `bench/{generate,bench}.js` (campaign profiles); tests `timeline` (new), `fileFormat`, `generate`.
**How:** `role.relations` and `role.statuses` are the objects of the scene on screen, so the views are unchanged. A shared table is copied on the first write that changes a value. No screen for scenes yet.
**Public interfaces:** `ensureTimeline`, `currentScene`, `showScene(role, id)`, `newScene(role)`, `duplicateScene(role, id)`, `moveScene(role, id, toIndex)`, `deleteScene(role, id)`, `renameScene(role, id, {name, label})`, `setStatus(role, characterId, statusId, on)`, `saveStatusDef(role, def)`, `removeStatusDef(role, id)`.
**Checks:** `npm test` -> 25 files, 371 tests passed; `npm run build` OK (78.99 kB). Campaigns of 150 scenes, every scene with its own table (Node):

| Characters | Memory | Save file | Save / load file | Copy whole role / one scene | Remove a character |
| --- | --- | --- | --- | --- | --- |
| 50, all related | 15 MB | 4.6 MB | 0.22 / 0.18 s | 127 / 2 ms | 141 ms |
| 100 x 20 | 15 MB | 3.6 MB | 0.18 / 0.15 s | 114 / 1 ms | 103 ms |
| 300 x 20 | 58 MB | 12 MB | 0.56 / 0.51 s | 384 / 4 ms | 294 ms |
| 1000 x 20 | 116 MB | 43 MB | 2.1 / 2.0 s | 1360 / 16 ms | 1090 ms |

**Pending / notes:** switching scenes costs nothing in the model; the screen redraw can only be measured in Phase 3. The autosave still writes the whole role until Phase 2 (the last column but one shows why it changes). Approach B is not needed. Until Phase 5, try builds of this branch only in a private window. `tests/generate.test.js` was overwritten by mistake during the work and restored from git before the checks above.

#### Timeline, Phase 2: Undo and autosave per scene — 2026-12-22 — approved by user: yes

**Built:** `src/model/store.js` (`showScene`; undo returns to the scene of the edit), `src/model/storage.js` (database version 2: `roles`, `scenes`, `tables`; upgrade from version 1), `src/model/{timeline,role,journal}.js` (write stamps on tables); tests `storageScenes` (new), `store`.
**How:** differs from the plan: storage itself finds what changed, so `autosave.js`, `main.js` and the `save` signature stay as they were. The upgrade copies the old role records to `backup` inside its own transaction and never deletes them.
**Public interfaces:** `store.showScene(sceneId)`, `touch(table)`, `stampOf(table)`.
**Checks:** `npm test` -> 26 files, 383 tests passed; `npm run build` OK (81.92 kB). Headless Chrome, temporary profile: data saved by the `master` build (2 roles) opened with this build, same characters, relations and positions, old records in `backup`, autosave and reload fine, no page errors. The `master` build opened afterwards says autosave is not available and does not change the data.
**Pending / notes:** save and load times of a large timeline not measured in the browser (Phase 1 figures are from Node). No screen for scenes yet. Until Phase 5, try this branch only in a private window.

#### Timeline, Phase 3: Scene bar and views — 2026-12-22 — approved by user: yes

**Built:** `src/ui/timeline.js` (bar at the bottom: previous, next, slider, name, "Escenas" dialog with Nueva, Duplicar, Renombrar, Subir, Bajar, Borrar), `src/model/sceneNav.js`, `index.html`, `src/main.js`, `src/styles.css`. Fixes so the views follow the scene: the matrix editor closes when the scene changes, and "Generar mapa" commits nothing if the scene changes while it runs.
**How:** "Renombrar" asks for the name and then the label. Unavailable buttons use `aria-disabled`, so keyboard focus stays on them. The bar stays visible while the page scrolls on narrow windows.
**Public interfaces:** `mountTimeline(el, store)`, `stepScene(role, delta)`, `sceneCaption(role)`.
**Checks:** `npm test` -> 27 files, 387 tests passed; `npm run build` OK (87.47 kB). Headless Chrome, temporary profile: every action by mouse, open/choose/close and the slider by keyboard with focus returning, an edit stays in its scene and undo goes back to it, search follows the scene, same node positions in every scene, save and load keep the scenes, CSV import adds to every scene, no horizontal scroll at 320 px, dark and light screenshots. 100 characters x 20 relations, 150 scenes, matrix tab: switching takes 20 ms (median), 21 ms (worst), screen redraw included. No page errors.
**Pending / notes:** not tried with a screen reader. Statuses, "Ver cambios", the tutorial and README lines come in Phases 4 and 5. Until Phase 5, try this branch only in a private window.

#### Timeline, Phase 4: Statuses on screen — 2026-12-22 — approved by user: yes

**Built:** `src/model/statusView.js`, `src/ui/statuses.js` (dialog "Estados"); statuses in the character editor, list, matrix headers and map (also the PNG) in `src/ui/{characters,matrix,map}.js`, `src/styles.css`; test `statusView`.
**How:** the color of a status underlines its symbol. "Muerto" offers no edit or delete in the dialog. Matrix cells also name the statuses for screen readers. Like the name, the symbols are hidden when the map is zoomed far out; a dead node stays gray.
**Public interfaces:** `statusesOf(role, characterId)`, `statusSymbols`, `isDead`, `nameWithStatuses(role, character)`, `statusBadges(statuses)`, `openStatusDialog(store, opener)`.
**Checks:** `npm test` -> 28 files, 391 tests passed; `npm run build` OK (94.34 kB). Headless Chrome, temporary profile: add, edit and delete a status by mouse and keyboard with focus returning, empty name message, statuses stay in their scene, list, matrix and map show them, gray node in the PNG only in that scene, relations of a dead character editable, undo, save and load, 320 px, dark and light screenshots. The Phase 3 checks pass again. No page errors.
**Pending / notes:** not tried with a screen reader. In a 44 px matrix column only about two symbols fit; the header's tooltip names them all. "Ver cambios", the example, tutorial and README lines come in Phase 5. Until Phase 5, try this branch only in a private window.

#### Timeline, Phase 5: Ver cambios, example, docs, final review — 2026-12-22 — approved by user: yes (2026-12-22)

**Built:** `src/model/changes.js`, `src/ui/changeView.js`, "Ver cambios" in the bar, its view checkboxes in Opciones, highlights in matrix, list and map; example role with 3 scenes; tutorial step "Escenas y estados"; README lines.
**How:** the choice of highlighted views is saved; whether "Ver cambios" is on is not. The PNG export has no highlights. The bar takes two rows below 900 px.
**Public interfaces:** `sceneChanges(role)`, `createChangeView(store, getViews)`, `getChangeViews`, `setChangeView`, `unlinedChanges(relations, pairs, edges)`.
**Final review** (fresh reviewer, whole branch): 1 critical, 2 important, 7 minor. Fixed, each with a check that failed first: undoing "Borrar escena" lost the scene and left the history out of step; the slider jumped while dragged because its width followed the scene name; Ctrl+Z did nothing with the slider focused. Also fixed (raised from minor): focus invisible on a removed relation, change ring hard to see on red cells, a new type-only relation drawn as removed.
**Checks:** `npm test` -> 29 files, 403 tests passed; `npm run build` OK (100.08 kB). Headless Chrome, temporary profile: Phase 3, 4 and 5 checks and the review fixes pass; axe scan of the new screens; dark and light; 320 px; no page errors. `npm run bench` (before the fixes): 100 x 20 save 166 ms, 3.6 MB; 1000 x 20 save 2.1 s, 43 MB.
**Pending / notes:** not tried with a screen reader, nor in the `.exe`. Minors after the user's decisions: (1) browsing scenes in a second tab stops autosave in the tab being edited, with the usual alert: kept, it avoids write conflicts; (2) at 320 px the scene caption cuts off the position and the slider is about 70 px: left for now; (3) saving an unchanged status added an empty undo step: fixed (`isSameStatusDef`, test first); (4) saving a file does not skip a relation to a missing character: left, no path to one remains (see the stress tests).

##### Deep review and final stress tests — 2026-12-22

Asked for by the user. All documents and plans read and compared with the code: stale status lines fixed here, in `CLAUDE.md`, the two older design docs and the accessibility audit; the three closed plans say their step boxes were never ticked. The source spec is left as written (later designs override it).

One gap against the timeline design found and fixed, test first: saving a long timeline froze the page without the loading screen (500 characters x 150 scenes: 1.5 s), because only the number of characters was counted.

**Final results** (`npm test` -> 29 files, 405 tests passed; `npm run build` OK, 100.34 kB; Phase 3, 4 and 5 browser checks and the upgrade from the previous database pass; temporary profiles only):
- `npm run bench` and `npm run bench:browser`, all profiles (dense 200-1000, sparse 1000-5000, campaigns of 150 scenes): no failures or page errors; times as recorded before or better.
- Random model test: 600 runs, 7,637 undos (including deleting the shown scene), 14,218 autosaves reloaded and compared: no difference, no relation or status left for a missing character.
- Built page with 150 scenes, 100 / 300 / 1000 characters x 20 relations: switching scenes 17-52 ms median (112 ms worst, one first draw of a matrix), edit, undo, duplicate, delete and undo under 50 ms; save 0.3 / 0.8 / 2.9 s (the file reloads with all scenes); restore from autosave 0.3 / 0.7 / 2.0 s.

**Known limits** (beyond the ordinary campaign of the design, about 100 characters and 150 scenes): the first autosave after loading a whole campaign pauses the window once without a loading screen (500 x 150: 1.2 s; 1000 x 150: 2.5 s); restoring 1000 x 150 at startup blocks for 1.7 s. Dense 1000 characters: about 0.7 s per edit, as before.

#### Maps, Phase 1: Model, file format v3, storage, measurement — 2026-12-22 — approved by user: yes (2026-12-22)

**Built:** `src/map/geometry.js` (shapes, containment, zone cells), `src/model/maps.js` (maps, layers, places), `src/model/placement.js` (characters and groups), `src/model/fileMaps.js` (maps in the file), `src/model/{timeline,role,journal,store,fileFormat,storage}.js`, `bench/{generate,bench}.js`; tests `geometry`, `maps`, `placement`, `fileMaps`, `storageMaps`. No screen yet.
**How:** each scene has `maps`, `spots` and `groups`, never mutated, only replaced. File format version 3; database version 3 adds `contents` and `images`, each written once. The upgrade from version 2 only creates the two stores.
**Public interfaces:** as in the plan, plus `placeCells(places, place)` (the cells a zone can fill), `withoutCharacter` and `unplaceWhere` in `timeline.js`.
**Checks:** `npm test` -> 34 files, 447 tests passed; `npm run build` OK (107.60 kB). Independent review of the phase: no critical issues, 5 important ones, all fixed test first (a drop could land in a nested place or a pin; a hostile file could stop the autosave or produce a file that did not reopen; a thin shape could freeze the page; positions could exceed what the file accepts). Its random test found undo, scene isolation, autosave and the upgrade from databases 1 and 2 correct.
**Measurements** (100 characters, 150 scenes, 3 maps of 3 layers, one background per layer; file and save in Node, the rest in headless Chrome with a temporary profile):

| | no images | 9 x 2 MB | 9 x 10 MB |
| --- | --- | --- | --- |
| `.json` file | 1.5 MB | 25.5 MB | 121.5 MB |
| Prepare the file | 17 ms | 94 ms | 360 ms |
| Load the file | 0.1 s | 0.2 s | 0.5 s |
| First autosave | 35 ms | 70 ms | 161 ms |
| Autosave after a small change | 7 ms | 8 ms | 7 ms |
| Restore at startup | 0.1 s | 0.1 s | 0.2 s |

Switching scenes was measured without maps on screen (there is no screen yet).

**Pending / notes:**
- By calculation, not tested: a list whose backgrounds add up to about 380 MB (some 20 images of 20 MB) could not be saved to a file (the browser's text size limit). The autosave is not affected.
- Task 8 must check type and size before `addImage`; Task 14 must unplace those on a layer that `setContent` removes, or the saved file is refused.
- A zone with no cell of its own (very small) takes free positions and never shows a counter (Task 10).
- Deferred minors: nearly flat polygons are accepted (Task 9); members taken out of a group stack on one point (Task 13); edits that change nothing add an undo step; an invalid color in `updatePlace` turns gray; hostile files with huge point lists give a generic error, and ids such as `constructor` are accepted; one missing stored image makes the autosave unreadable (a copy is kept).

#### Maps, Phase 2: "Mapas" tab, maps, layers, backgrounds — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/model/boardView.js`, `src/ui/{places,layers,imageImport}.js`, tabs "Relaciones" / "Mapas" in `index.html` and `src/main.js`, `src/styles.css`; `activeLayerOf` and the background budget in `src/model/maps.js`; WebP accepted in `src/model/fileMaps.js`; tests `boardView`, `imageImport`.
**How:** maps are created, renamed and deleted from the tab; "Capas" shows the layers from top to bottom (show, fade, hide, active, add, rename, move, delete, set or remove the background). Changed with the user after Phase 1: a background is stored as PNG or WebP (0.9), whichever is smaller, and those in use by a list add up to at most 300 MB.
**Checks:** `npm test` -> 36 files, 456 tests passed; `npm run build` OK (121 kB). Headless Chrome, temporary profile: create, rename, delete, undo, both tabs, 320 px; a JPEG and a truncated PNG are refused with a message; no page errors. With synthetic 2048 px images: flat map 0.26 MB PNG -> 0.05 MB stored; textured 5.33 MB -> 1.88 MB (both as text in the file).
**Pending / notes:** not tried with a real map image, nor in the `.exe`; search and "Localizar" still work on the relation map only and bring its tab forward (Task 11); "Exportar PNG" still exports the relation map on both tabs (Task 17); places drawn from a loaded file show, but cannot be created until Phase 3.

#### Maps, Phase 3: places — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/ui/placeTools.js`, `src/ui/placeList.js`; `moveShape`, `handles`, `resizeShape`, `parentOf` in `src/map/geometry.js`; second toolbar and status line in `src/ui/places.js`.
**How:** "Polígono", "Rectángulo", "Círculo" and "Chincheta" draw on the active layer and ask name and color; a selected place is moved and reshaped by mouse or keyboard; "Lugares" lists them with the place they are in. Polygons practically flat are now refused (deferred minor of Phase 1).
**Checks:** `npm test` -> 36 files, 461 tests passed; `npm run build` OK. Headless Chrome: see `testing.md`. Found and fixed there: the first place on an empty map moved the view, and on a phone the two toolbars left the map 160 px high (now 385 px at 360x700; only the maps tab grows).
**Pending / notes:** only the selected place is dragged, so panning over a large zone never moves it; touch not tried on a real device.

#### Maps, Phase 4: characters, search, locate — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** characters and zone counters in `src/model/boardView.js`, `matchSequence`; `placeInto` in `src/model/placement.js`; `src/ui/characterDialogs.js`; drag from the list, "Poner en…", "Quitar del mapa" and "Ubicación" in `src/ui/characters.js`; drawing, dragging, search and "Localizar" in `src/ui/places.js`; `src/main.js` acts on the tab on screen.
**How:** a character is dragged from the list to the active layer or put with "Poner en…" (map, layer, place); a zone without room shows "Sala (5)", which opens its list; "Ocultar personajes" is per map and independent of the list checkboxes. On "Mapas", search dims the rest, Enter walks the matches across maps and "Localizar" shows the map, layer and character; on "Relaciones" nothing changes. The context menu now moves with the arrow keys.
**Checks:** `npm test` -> 36 files, 467 tests passed; `npm run build` OK (145 kB). Headless Chrome: see `testing.md`.
**Pending / notes:** by touch only the color dot of a row drags; characters on a pin stack on one point; relations and groups are Phase 5.

#### Maps, Phase 5: relations and groups — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `boardEdges` and groups in `src/model/boardView.js`; `src/model/edges.js` (line pairing moved out of `src/ui/map.js`, same behavior); `src/ui/groups.js`; relation bar, lines and group circles in `src/ui/places.js`; "Mover grupo…" in `src/ui/characterDialogs.js`; `pointIn` and spacing in `src/model/placement.js`.
**How:** no lines by default; a click on a character offers "Ver relaciones" and "Iniciar grupo"; "Ver todas las relaciones" and "Mostrar siempre sus relaciones" are saved with the list. A group is a circle with name and count: drop a character on it to add it, drag it to move everyone, press it to see, take out, add or move. On the maps tab the list's right-click menu offers the same. Grouped and counted characters have no lines.
**Checks:** `npm test` -> 36 files, 472 tests passed; `npm run build` OK (152 kB). Headless Chrome: see `testing.md`.
**Pending / notes:** at approval the user asked to rename groups: added as "Renombrar" in the group dialog. On a 768 px high screen the three bars leave the map about 280 px.

#### Maps, Phase 6: apply to the following scenes — 2026-12-23 — approved by user: yes (2026-12-23, after their checks)

**Built:** `src/model/apply.js` (`planApply`, `planPlaceDeletion`, `applyChanges`, `decide`), `src/ui/applyDialog.js`; buttons in the third bar of the maps tab (map and selected place) and in "Capas" (each layer); deleting a place offers the later scenes too.
**How:** only the scenes after the one on screen; what is missing is added without asking; a different, deleted or extra element is asked about, one at a time, with "Hacer lo mismo con las demás" for that kind; "Cancelar" changes nothing; one apply is one undo step; characters never move.
**Calls made:** the order of layers is not propagated (a missing layer goes above the one below it in the source); accepting only deletions never leaves a map without layers.
**Checks:** `npm test` -> 37 files, 486 tests passed; `npm run build` OK (158 kB). Headless Chrome: see `testing.md`.
**Pending / notes:** a failure while starting is swallowed by `main().catch` and leaves an empty page with nothing in the console (existing behavior, not changed).

#### Maps, Phase 7: changes, export, example, docs — 2026-12-23 — approved by user: yes (2026-12-23, after their checks)

**Built:** `moved` in `src/model/changes.js` and the "Mapas físicos" view of "Ver cambios"; `exportArea` in `src/model/boardView.js` and "Exportar PNG" on the maps tab; a map in the example; a ninth tutorial step "Mapas"; README.
**How:** dashed rings mark who moved or changed status, on the group or counter when inside one; the export holds the visible layers, places, characters and the lines the view asks for.
**Final review (independent, Opus; a first try on Fable stopped for lack of usage credits):** nothing critical. Fixed, each with a failing check first: "the rest" no longer answers for a change that leaves characters unplaced; a held arrow is one undo step (it could push out the whole history); "Poner en…" lands inside a narrow place; the name field keeps the focus after drawing a pin or polygon; deleting a map says how many characters are left unplaced; a huge polygon from a file no longer breaks drawing; a drag interrupted by Ctrl+Z is dropped instead of reaching another scene. Also four accessible names that did not contain their visible text.
**Minor findings, fixed afterwards at the user's request:** "Ver todas las relaciones" after deleting the selected character; the message for a too small shape drawn by keyboard; the counter of a full zone with a group; drawing on a hidden layer; a message when applying only adds. Also the ones deferred in Phase 1: map edits that change nothing add no undo step; an invalid color keeps the old one; ids such as `constructor` in a file are refused; a stored background that has gone missing no longer makes the whole autosave unreadable (the list loads without it and says so).
**Checks:** `npm test` -> 37 files, 500 tests passed; `npm run build` OK (163 kB); benchmarks and headless Chrome: see `testing.md`.

#### Audit of code and documents — 2026-12-23

**Asked by the user:** check the stable code for inconsistencies, against the documents, and that the documents are current (independent reviewer, Opus). Nothing critical.
**Fixed (no approved behavior changes):** the loading screen shows over the "Capas" dialog; the PNG of a map holds long place and counter names; the focus stays in the page after "Borrar personaje", "Quitar" and "Borrar lugar"; every "Capas" button names its layer; the question about deleting later has its own title; the maps tab redraws when the screen's pixel ratio changes; the tutorial says the list checkbox is for the relation map; stale comments; documents brought up to date.
**Note:** commits of Phases 6 and 7 and of these fixes are on branch `maps` before approval, so that each step can be checked and undone; nothing of them is pushed.
**Then approved by the user and changed:** "Ajustar" on a map counts characters, groups and counters; saving a matrix cell unchanged adds no undo step; the CSV export keeps repeated properties (one column each); the arrows pan a map when nothing is selected; group circles and zone counters say how many are hidden ("Guardias (2, 1 oculto)"); on a Windows shutdown the `.exe` shows a warning when there are changes not saved to a file, without asking or holding the shutdown back (the page tells it; the user's choice); Opciones says "Relaciones" and "Mapas" like the tabs; every "Borrar" button is red.
**`.exe` rebuilt on 2026-12-23 at the user's request** (includes maps; not run). **Not tried:** a real Windows shutdown with it.

#### Fog, Phase 1: model, file v4, autosave, measurement — 2026-12-23 — approved by user: yes (2026-12-23, including that only revealed areas spread)

**Built:** `src/model/fog.js` (fog per layer and scene, apply to later scenes), `src/model/fileFog.js`, `src/ui/fogPaint.js` (painting and its cache), `setSecret` / `isSecret` in `src/model/placement.js`; `src/model/{timeline,journal,maps,role,fileFormat,fileMaps,storage}.js`, `bench/{generate,bench}.js`; tests `fog`, `fileFog`, `storageFog`. No screen yet.
**How:** fog is the list of what was done; file format version 4 writes each action once; database version 4 adds `fogs` and `strokes`. A build from before cannot open either.
**Changed from the plan:** applying appends the reveals made here instead of nesting the whole fog (nesting doubled when applied scene after scene); only what was actively revealed spreads, never what was simply not covered; stroke points are rounded to whole map units; the painted fog is cached because repainting while panning missed 16 ms.
**Checks:** `npm test` -> 40 files, 538 tests passed; `npm run build` OK (169 kB). Headless Chrome, temporary profile: an autosave written by the `maps` build opens, saves and reloads in this one.
**Measurements** (100 characters, 150 scenes, 3 maps of 3 layers, 1000 strokes of 30 points per layer: a heavy case):

| | |
| --- | --- |
| `.json` file (1.5 MB without fog) | 7.6 MB; prepared in 139 ms, loaded in 123 ms (Node) |
| First autosave / after one stroke / restore | 1.0 s / 48 ms / 0.45 s (Chrome) |
| Switch scene (model) | under 1 ms |
| Fog of one layer, 1000 strokes, 1366 x 768 | first paint 27-36 ms; panning 2-10 ms a frame; one more stroke 1-10 ms |
| Same, 5000 strokes | first paint 170-340 ms; panning about 6 ms a frame |

**Pending / notes:** zooming repaints (27-36 ms at 1000 strokes); switching scenes with fog on screen is measured in Phase 2.

#### Fog, Phase 2: fog on the master's screen — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/ui/fogTools.js` (the fog bar), `fogShape` in `src/model/fog.js`, fog drawn in `src/ui/places.js`, a fog color per theme.
**How:** "Niebla" swaps the place and relation bars for the fog bar: "Destapar" / "Cubrir", "Mover", "Pincel", "Rectángulo", "Polígono", "Lugar", brush size, "Cubrir todo", "Destapar todo" and the two apply buttons. The master sees the fog as a shade; characters are not dragged while the bar is up. "Exportar PNG" has no fog.
**Differs from the plan:** a "Mover" tool was added, or there would be no way to drag the map with a tool on; the "Niebla" button sits in the tools bar, because in the top one it pushed the toolbar to a second line; the apply buttons read "Aplicar niebla de la capa" / "del mapa".
**Checks:** `npm test` -> 40 files, 541 tests passed; `npm run build` OK (179 kB). Headless Chrome: see `testing.md`.
**Pending / notes:** not tried by touch or with a screen reader; no player view yet (Phase 3).

#### Fog, Phase 3: hidden marks and player view — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** "Oculto para jugadores" on places (name dialog), characters and each status they have (editor), faded on the master's map; the players' board in `src/model/boardView.js`; `store.restrictUndo`; `src/ui/playerView.js` (the player bar) and the view itself in `src/ui/places.js`.
**How:** "Vista de jugadores", next to "Niebla", leaves the map, the player bar and the fog tools, with opaque fog. Undo there reaches only what was done in the view. "Salir" or Esc leaves.
**Notes:** with a fog tool on, the first Esc goes back to "Mover" and the next one leaves. The marks belong to the scene: marking a character does not mark it in the others. The view hides the app, not the window: the browser's address bar and tabs are still there.
**Fixed during the checks:** the player bar was not on screen; "Vista de jugadores" wrapped the relation bar and moved the map; focus was lost when "Deshacer" disabled itself; the view had no heading.
**Checks:** `npm test` -> 41 files, 552 tests passed; `npm run build` OK (185 kB). Headless Chrome: see `testing.md`.
**Pending / notes:** not tried by touch, with a screen reader or on a second screen; README, tutorial and the independent review are Phase 4.

#### Fog, Phase 4: docs and final review — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** fog and player view in the README and the tutorial; an independent review of the whole `fog` branch (Opus subagent).
**Review:** nothing Critical, no data loss found. Fixed, each seen failing first: a repeated Enter on "◀", "▶" or "Deshacer" left the player view (focus jumped to "Salir"); Esc with the focus off the map left it with a shape or tool active; a self-crossing fog polygon showed characters on top of it; a shaky brush click painted nothing but counted as revealed.
**Also fixed:** "Vista de jugadores" wrapped the tools bar and moved the map when a place was selected; it now floats over the top right of the map.
**Left for the user to decide (unchanged, not decided at approval):**
- Hiding and showing an "Atenuada" layer from the player bar leaves it "Visible".
- A deleted layer brought back with "Aplicar mapa a las siguientes" keeps its old fog until the list is saved and reloaded, then returns uncovered.
- "Exportar PNG" draws what is hidden from players faded, as the master's screen does; the design says it exports "as today".
**Checks:** `npm test` -> 41 files, 554 tests passed; `npm run build` OK (185 kB); `npm run bench` and `npm run bench:browser` finished without errors; see `testing.md`.
**Pending / notes:** not tried by touch, with a screen reader, on a second screen or as `.exe`.

#### Fog, decisions on the open points — 2026-12-23

**Done:** the player bar gives a layer back its "Atenuada"; the fog of a deleted layer is saved with its scene (`src/model/fileFog.js`).
**Open at that moment (closed below):** "Exportar PNG". The user asked for it to be exactly as the view is configured; today it differs only in leaving out the fog and the "Ver relaciones" lines (and it covers the whole map, in light colors). Waiting for the answer about the fog.
**Checks:** `npm test` -> 41 files, 555 tests passed; `npm run build` OK; headless Chrome: a faded layer stays faded after hiding and showing it in the player view.


**Closed (user, 2026-12-23):** "Exportar PNG" stays as it is; a screenshot is enough. Deleting a whole map still drops its fog, left as is for now.

#### Drawing, Phase 1: model, file v5, autosave, painting, measurement — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/model/drawing.js` (marks and background color of a layer), `src/model/fileDrawing.js`, `src/ui/drawPaint.js`; `putLayer` in `src/model/maps.js`; `src/model/{fileMaps,fileFormat,storage}.js`, `src/ui/fogPaint.js` (the cache takes a painter), `bench/{generate,bench}.js`; tests `drawing`, `fileDrawing`, `storageDrawing`. No screen yet.
**How:** a drawing lives in its layer, so scenes, apply, deletion and undo already carry it. The eraser cuts the marks it meets, so its gaps move with them. File format version 5; database version 5 adds `drawings` and `marks`. A build from before cannot open either.
**Note:** the model and its tests were written together, not test first; seven rules were then broken on purpose and every break was caught. The file and the autosave were test first.
**Checks:** `npm test` -> 44 files, 574 tests passed; `npm run build` OK (189 kB). Headless Chrome, temporary profile: an autosave written by the `fog` build opens, saves and reloads in this one.
**Measurements** (100 characters, 150 scenes, 3 maps of 3 layers, 1000 marks per layer, one in ten partly erased):

| | |
| --- | --- |
| `.json` file | 9.4 MB; prepared in 165 ms, loaded in 139 ms (Node) |
| First autosave / after one stroke / restore | 1.1 s / 53 ms / 0.46 s (Chrome) |
| One layer, 1366 x 768 | first paint 46 ms; panning about 9 ms a frame (one frame of 20 ms); one more mark 10 ms |
| One layer of 5000 marks | first paint 74-240 ms; panning about 10 ms a frame |
| Changing scene with 3 drawn layers on screen | 30 ms close up, 65 ms (76 ms worst) with the whole map |

**Checked afterwards at the user's question:** pixels of what is painted (eraser gap, shapes, dot, moving, zoom, painting only the new marks). Found and fixed, test first: the width of a text was guessed, so the eraser and picking missed the end of a wide one; the painter now measures it (575 tests).
**Pending / notes:** nothing can be drawn yet (Phase 2). Measured in headless Chrome; the `.exe` and touch were not tried.

#### Drawing, Phase 2: drawing mode, player view, export — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/ui/drawTools.js` ("Dibujar": Mover, Pincel, Línea, Rectángulo, Círculo, Polígono, Goma, color, width, fill, background or "Sin fondo", layer, "Listo"); `markFrom` in `src/model/drawing.js`; `src/ui/places.js` (`mode` instead of `fogOn`; drawings on screen and in the PNG), `src/model/boardView.js`, `src/main.js`, `src/styles.css`.
**Checks:** `npm test` -> 44 files, 583 tests passed; `npm run build` OK (202 kB). Headless Chrome, temporary profile: every tool by mouse and keyboard, eraser, background, undo, Esc and "Listo", tab switch, faded and hidden layer, a press over a character, player view under fog, PNG; earlier map and fog checks.
**Note:** the change in `boardView.js` was written before its tests; they were then seen failing against the previous file.
**Seen, not changed (for the user to decide):** (1) with a place selected, the place bar now takes a second row at 1366 px and the map moves down about 50 px; one earlier check clicked a fixed point and needed it moved. (2) Since before this delivery: at 1366 px wide and under about 450 px high the map has no height, in places, fog and drawing alike.
**Not tried:** the `.exe`, touch, a real screen.

#### Drawing, Phase 3: select, text, grid — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** in `src/ui/drawTools.js`: "Seleccionar" (drag or arrows to move, "Borrar" or Supr to delete), "Texto" (16 / 28 / 48 in the width chooser), "Cuadrícula" (every 50 map units, while drawing only, not drawn when its lines would be closer than 6 px); `moveMark` returns the new id; `src/ui/places.js`.
**Checks:** `npm test` -> 44 files, 584 tests passed; `npm run build` OK (205 kB). Headless Chrome, temporary profile: picking (not on an erased part), moving and deleting by mouse and keyboard, one undo per move, text placed, blank, cancelled and too long, grid absent from PNG and player view.
**Note:** the screen part has no unit tests; only the returned id was test first.
**Not tried:** the `.exe`, touch, a real screen.

#### Pending: looks, for a future update (user, 2026-12-23)

1. With a place selected, the place bar takes a second row at 1366 px wide and the map moves down about 50 px.
2. At 1366 px wide and under about 450 px high the map has no height (older than the drawing tools).

#### Pending: minor faults, not fixed (audit and reviews, 2026-12-23)

Reported by the reviewers and not rechecked by Claude unless said:

1. Fog applied to other scenes can make the file very large with hundreds of strokes.
2. A background image that cannot be decoded gives no warning and breaks "Exportar PNG".
3. Entering the same name again adds an empty undo step.
4. A small new map opens zoomed out, without names.
5. A very long eraser scribble over 1000 marks takes up to 0.8 s on release (measured).

From the missions review (2026-12-23):

6. Very long words overflow the mission dialogs, as in "Lugares".
7. A hand-edited file can hold a non-number "al menos", or participants on a pending mission.
8. The focus goes to the page after deleting the last mission in a list with no maps.
9. Mission marks cost about 2 ms a frame at 2000 characters, even without missions.

#### Drawing, Phase 4: drawings in "Aplicar" — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/model/apply.js` (one change per layer drawing: added unasked, asked if different, cleared or only there), `src/ui/applyDialog.js` (its sentence); tests in `tests/apply.test.js` (seen failing first).
**Call, confirmed by the user:** "Hacer lo mismo con las demás" said of places or layers does not decide about drawings, nor the other way round. Removing a drawing by applying leaves it cleared, so a later apply asks before drawing there again.
**Checks:** `npm test` -> 44 files, 592 tests passed; `npm run build` OK (206 kB). Headless Chrome, temporary profile, 30 scenes: added unasked, the question, keep, overwrite, one undo, the layer button with "the rest"; switching scene 35 ms.
**Not tried:** the `.exe`, a real screen. What the user has not tried is listed in [pending-checks.md](pending-checks.md).

#### Drawing, Phase 5: example, tutorial, README, final review — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** walls and the label «Entrada» on the example map (`src/ui/example.js`), a "Dibujar" paragraph in the tutorial, the README line.
**Review:** one independent reviewer (Opus) read the whole branch: no critical findings. Fixed, each seen failing first or checked in the browser: (1) a brush stroke of more than 2000 pointer moves was lost on release; (2) the eraser did nothing when its centre was on an erased part; (3) white could not be picked as the first background: pressing "Sin fondo" off now gives the color in the swatch; (4) a selected mark could be deleted on a hidden layer; (5) the middle of a filled self-crossing shape could not be picked or erased; (6) an eraser path past the coordinate limit made a file that would not open; (7) a background color written as a list in a file was accepted.
**Deferred:** a very long scribble of the eraser over a layer of 1000 marks takes up to 0.8 s on release (5000 marks: 3.7 s); short erases take under 10 ms.
**Checks:** `npm test` -> 44 files, 598 tests passed; `npm run build` OK; `npm run bench` and `npm run bench:browser`, no errors; axe on the drawing bar in both themes, no violations; earlier browser checks rerun (three scripts of mine adjusted to the new example), no page errors.
**Not tried:** the `.exe`, touch, a screen reader, a real screen: [pending-checks.md](pending-checks.md).

#### Missions, Phase 1: model and file — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/model/missions.js` (missions, requirements, who is there, close and reopen), `src/model/fileMissions.js`; `src/model/{fileFormat,fileMaps,journal,timeline}.js`; tests `missions`, `fileMissions`, one autosave case in `storageMaps`. No screen yet.
**How:** `role.missions` is of the whole list, replaced and never mutated. File format version 6 (`misiones`); a build from before cannot open it. The autosave needed no change: the missions travel in the role record.
**Public interfaces:** as in the plan.
**Checks:** `npm test` -> 47 files, 666 tests passed; `npm run build` OK (209 kB); `npm run test:browser` 18/18 groups.
**Pending / notes:** nothing to try by hand yet. The second reviewer comes at the end of Phase 3.

#### Missions, Phase 2: screen — 2026-12-23 — approved by user: yes (2026-12-23)

**Built:** `src/ui/missions.js` (list, form, card); "Misiones" button floating beside "Vista de jugadores" and the "❗" mark in `src/ui/places.js`; "Nueva misión" in `src/ui/placeList.js`; `missionMarks` in `src/model/boardView.js`; styles; a browser group in `e2e/run.js`.
**How:** the card opens after creating or editing a mission. The mark keeps its size at any zoom and is drawn only with the place tools. Undo is blocked while a dialog is open, as everywhere in the app (the plan expected the card to close on Ctrl+Z).
**Checks:** `npm test` -> 47 files, 668 tests; `npm run test:browser` 19/19 groups; screenshots of form, card and map at 1366 x 768 (dark).
**Pending / notes:** not tried by touch, with a screen reader, in light theme or as `.exe`. Example, tutorial, README and the second reviewer are Phase 3.

#### Missions, Phase 3: example, help, final review — 2026-12-23 — approved by user: yes (2026-12-24)

**Built:** a mission in the example (`src/ui/example.js`), a tutorial line, a README line, mission edits in the random campaigns.
**Review:** one independent reviewer (Opus) read the whole branch: nothing critical, two important, both fixed and seen failing first: (1) the "❗" took the mouse from the place's corner handle and from a character on a pin; it now stands off the corner (`markCentre`); (2) a renamed and then removed place or map showed its old name; `store.commit` now keeps the latest names.
**How:** the random campaigns' fog-apply edit now reveals before applying and counts only when a later scene changed; it happened too rarely to be sure of.
**Checks:** `npm test` -> 47 files, 678 tests; `npm run build` OK; `npm run test:browser` 19/19; `RANDOM_SCALE=50` on the random campaigns (before the fixes) and 20 (after), no failure.
**Pending (minor, not fixed; the first one was fixed the next day, see the next entry):** a note typed on a pending card is lost on "Cerrar" or Esc; very long words overflow the mission dialogs, as in "Lugares"; a hand-edited file can hold a non-number "al menos"; focus goes to the page after deleting the last mission in a list with no maps; marks cost about 2 ms a frame at 2000 characters even without missions.

#### Missions: note kept on closing — 2026-12-24 — approved by user: yes (2026-12-24)

**Asked by the user** after trying missions (everything checked and approved, merged by PR #2): the note must be saved whether or not an outcome is recorded.
**Built:** on branch `mission-note`, merged into `master` and pushed the same day: closing a pending card ("Cerrar" or Esc) keeps the note, as one undo step (`setMissionNote`). Text typed and not yet closed is lost if the whole app is closed with the card open.
**Checks:** `npm test` 47 files, 680 tests; `npm run test:browser` 19/19; random campaigns 20 times longer, no failure. The `.exe` was rebuilt with it; tried by the user (2026-12-24).

#### Vite update — 2026-12-24 — approved by user: yes (2026-12-24)

**Asked by the user.** On branch `vite-update`: Vite 8.4.4 to the latest, 8.4.6.
**Checks:** `npm test` 47 files, 680 tests; `npm run test:browser` 19/19; `npm audit` no vulnerabilities; the `.exe` rebuilt with it (not run).

## Accessibility audit

<a id="accessibility-audit"></a>

*Originally `docs/accessibility-audit.md`.*

### Accessibility audit (WCAG 2.2 AA), 2026-12-22

**Method:** axe-core on the built page in headless Chrome (list and editor, search, context menu, matrix editor, tutorial, options, loading screen; light and dark), scripted keyboard, focus and reflow checks, and reading the code. **Not tested:** a real screen reader, Windows high contrast, 200 % text-only zoom, the `.exe`.

#### Passes

- Keyboard: every control in the top bar, panel, matrix and dialogs works with Tab, Enter, Space and Esc, in a logical order; every matrix cell is reachable; the context menu opens with Shift+F10 (2.1.1, 2.4.3).
- Dialogs keep the focus and return it; visible focus in both themes (2.4.7).
- Text contrast, names and labels, language, landmarks, status and error messages (1.4.3, 3.1.1, 3.3.2, 4.1.3).
- Reflow at 320 px without horizontal scrolling (1.4.10); target size, by spacing for checkboxes (2.5.8).
- Negative lines are dashed, not only red (1.4.1); the locate pulse respects reduced motion.
- Map lines and node rings are above 3:1. Dimmed items are faint on purpose; the list carries the same result.

#### Fixed

| Criterion | Problem | Fix |
| --- | --- | --- |
| 2.1.1 (tab pattern) | Tabs ignored the arrow keys | Arrows, Home and End; one Tab stop |
| 4.1.2 | The selected character was only shown by color | `aria-current` on its name |
| 1.1.1 | The map had a bare name | Its label says where the same information is |
| 1.4.11 | Text field borders at 1.9:1 (light), 2.7:1 (dark) | New `--field-border`, at least 3:1 |
| 1.3.1 | Empty header cell in the tutorial table | Plain cell |

#### Not fixed (your decision)

| Criterion | Gap | Effort |
| --- | --- | --- |
| 2.1.1, 2.5.7 | Moving a node needs dragging; no keyboard or one-click way | Medium: move the selected node with arrow keys and buttons |
| 2.1.1, 2.5.7 | Panning the relation map needs dragging ("Localizar", Enter in the search and "Ajustar" cover most cases) | Small: arrow keys and buttons |
| 1.1.1 | No text version of the drawn layout (who is near whom) | Large, little value: matrix and search give the relations |
| Usability | The matrix is one Tab stop per cell (870 with 30 characters) | Medium: arrow-key grid with one Tab stop |
| 1.3.1 | Matrix headers are not exposed as a table (each cell names both characters) | Medium, with the grid above |
| Best practice | The context menu is outside a landmark (not a WCAG failure) | None needed |

#### Timeline screens, 2026-12-22

Same method on the scene bar, the scene list, the status section and dialog, "Ver cambios" (list in both themes, matrix) and the new Opciones section: axe reports no violations; scene and status actions work by keyboard and give focus back; no horizontal scroll at 320 px. Fixed after the final review: focus was invisible on a removed relation, the change ring was hard to see on red cells, and Ctrl+Z did nothing on the scene slider. Known: at 320 px the scene caption cuts off the position and the slider is short (left as is by the user's decision). Not tested: a real screen reader.

#### Maps screens, 2026-12-23

Same method (axe on the maps tab and its dialogs, both themes): four accessible names that did not contain their visible text were fixed, and later every "Capas" button was given the name of its layer and the focus was kept after deleting a character, a property or a place. The arrows pan a map when nothing is selected. Left: the context menu is outside a landmark, as before. Not tested: a real screen reader, touch.

#### Player view, 2026-12-23

axe on the player view, both themes: no violations after adding a heading only screen readers get. Its buttons work by keyboard and focus stays on the bar when one disables itself. Phase 4 scanned the fog bar, the character editor and the place dialog: no violations. Not tested: a real screen reader, touch.

#### Missions screens, 2026-12-24

Not audited: no axe scan of the list, the form or the card. The "❗" on the map is reached only by pointer; "Misiones" opens the same cards by keyboard. Not tested: a real screen reader, touch, the light theme.
