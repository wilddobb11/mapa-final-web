# Guía de pruebas de «Mapa de relaciones»

Marca cada línea al probarla y anota lo que viste cuando algo sea distinto.

**Estado (2026-12-24):** secciones 1 a 5 y 7 comprobadas. La sección 6 se omitió.

## Antes de empezar

El nuevo `.exe` usa los mismos datos que el anterior y los actualiza. Después, un `.exe` antiguo ya no puede abrirlos.

1. Abre el nuevo `.exe` y comprueba que están tus listas.
2. Elige cada una de tus listas y pulsa **Guardar**. Conserva esos archivos `.json` en un lugar seguro.
3. Haz las pruebas con los archivos de ejemplo, no con tus listas.

Archivos de ejemplo: `prueba-mapa.json` (se abre con **Cargar**) y `prueba-personajes.csv` (se abre con **Importar CSV**).

## 1. Los cuatro fallos recién corregidos

- [x] **Localizar en una zona llena.** **Cargar** `prueba-mapa.json`, abre la pestaña **Mapas**, clic derecho en «Guardia 2» en la lista, **Localizar en el mapa**. Esperado: una ventana muestra los cinco guardias.
- [x] **Guardar y cerrar.** Añade un personaje, pulsa **Guardar**, cierra la aplicación enseguida y ábrela de nuevo. Esperado: el personaje sigue ahí y no aparece «Sin guardar en archivo». (El autoguardado debe estar activado en **Opciones**.)
- [x] **CSV dos veces.** Pulsa **Nueva** y luego **Importar CSV** con `prueba-personajes.csv`. Esperado: 5 personajes, llamados Íñigo Peña, -5, =Sombra, @Corvus y Marta. Pulsa **Exportar CSV** e importa el archivo que acabas de exportar. Esperado: 0 añadidos.
- Un autoguardado dañado no se puede provocar a mano; se comprobó solo en el navegador.

## 2. El `.exe`

- [x] Se abre, muestra tus listas, y **Guardar** y **Cargar** funcionan.
- [x] El clic derecho en un personaje permite localizarlo.
- [x] Con cambios sin guardar, al cerrar la ventana pregunta antes.
- [x] Con cambios sin guardar, al apagar Windows avisa. Hazlo solo con tu trabajo guardado en otro sitio.

## 3. Mapas y escenas (lista de ejemplo «Prueba», pestaña **Mapas**)

- [x] Arrastra un personaje de un lugar a otro; **Deshacer** lo devuelve.
- [x] **◀ ▶** cambian de escena. En «La alarma» un guardia aparece muerto.
- [x] **Ver cambios** rodea a quienes cambiaron respecto a la escena anterior.
- [x] En la primera escena mueve un lugar y pulsa **Aplicar mapa a las siguientes**. Esperado: pregunta antes de sobrescribir, y un solo **Deshacer** lo revierte todo.
- [x] Borra un lugar y acepta borrarlo también en las escenas siguientes.
- [x] **Exportar PNG** en las dos pestañas: la imagen muestra lo que se ve en pantalla.

## 4. Niebla y vista de jugadores

- [x] **Niebla**: cubre y destapa con cada herramienta.
- [x] **Vista de jugadores**. Esperado: no aparece «Espía secreta» ni «Pasadizo secreto», ni nada bajo la niebla. **Salir** vuelve.
- [x] En la segunda escena («La alarma») la niebla cubre la «Celda». Esperado: los jugadores no ven ni la celda ni sus guardias, y siguen viendo el «Patio», a Ana y a Bruno.

## 5. Dibujo (**Dibujar**)

- [x] Pincel, línea, rectángulo, círculo, polígono y goma; color, grosor y relleno.
- [x] Un trazo de pincel muy largo, sin soltar, se queda al soltar.
- [x] **Seleccionar** mueve y borra un trazo; **Texto**; **Cuadrícula**.
- [x] Un color de fondo, y **Sin fondo** para ver la capa de abajo. En una capa sin fondo, pulsar **Sin fondo** le pone el color de la casilla (así se consigue el blanco).
- [x] El dibujo se ve en la vista de jugadores, se oculta bajo la niebla y sale en el PNG.
- [x] Con mucho dibujado, mover el mapa y cambiar de escena sigue fluido.
- [x] Pon como fondo una imagen de un mapa real en **Capas**.

## 6. Otros dispositivos (si los tienes)

- [ ] Pantalla táctil: mapas, niebla y dibujo.
- [ ] Vista de jugadores en una segunda pantalla.
- [ ] Un lector de pantalla, el contraste alto de Windows y el texto ampliado al 200 %.

## 7. Misiones (pestaña **Mapas**)

- [x] **Misiones**: crear, editar y borrar; **Nueva misión** desde **Lugares**.
- [x] La ficha muestra quién está en el lugar y quién cumple cada requisito; **Completada**, **Fallida** y **Reabrir**.
- [x] «❗» en el mapa abre la ficha; no se ve en la vista de jugadores ni en el PNG.
- [x] Con el lugar borrado, o en una escena que no lo tiene, dice «lugar no presente».
- [x] Escribe una nota y cierra con **Cerrar** o Esc sin marcar resultado. Esperado: al volver a abrir, la nota sigue ahí.
