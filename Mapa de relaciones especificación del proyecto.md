# Mapa de relaciones: especificación del proyecto

Dec 15, 2026 · the user

> Especificación original. Se conserva como referencia; donde un diseño posterior de `docs/superpowers/specs/` diga otra cosa (por ejemplo, el límite de 300 personajes, el autoguardado, el formato del archivo o el tutorial), manda el posterior.

## Objetivo

Un programa básico que crea un **diagrama de nodos a partir de una matriz de adyacencia de personajes**. Debe abrirse en teléfono y en PC, y por ahora solo guarda archivos de forma local.

Cada personaje aparece a la vez en las filas y en las columnas de la matriz. Los valores de cada casilla forman las conexiones del mapa. Ya existe un prototipo funcional en una sola página HTML; este documento sirve para rehacerlo como proyecto en Claude Code.

## Conceptos básicos: matriz de adyacencia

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

## Requisitos (criterios de aceptación)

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

## Modelo de datos y formato de archivo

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

## Algoritmo del mapa de nodos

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

## Interfaz y plataformas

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

## Decisiones tomadas en el prototipo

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

## Preguntas abiertas

- [x] ¿Tecnología? Opciones: HTML + JavaScript sin librerías (como el prototipo), o React/Vite con d3-force. Para algo "básico", lo primero basta. **Respuesta:** JavaScript sin librerías, compilado con Vite a un solo `index.html`.
- [x] ¿PWA instalable y sin conexión, o basta con abrirla en el navegador? **Respuesta:** por ahora basta con abrirla en el navegador, en PC. El teléfono y la PWA quedan para después.
- [x] ¿Rango de valores permitido (por ejemplo, de −10 a 10) o cualquier número? **Respuesta:** enteros de −10 a 10.
- [x] ¿Los tipos de relación deben tener color propio en el mapa? **Respuesta:** no; son texto libre.
- [x] ¿Hace falta importar o exportar la matriz como CSV además de JSON? **Respuesta:** la matriz no; sí se importa la lista de personajes desde CSV.
- [x] ¿Cuántos personajes como máximo? Eso decide si basta el algoritmo O(n²). **Respuesta:** 300 por lista; basta el algoritmo O(n²).

## Prompt inicial para Claude Code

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
