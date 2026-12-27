// Nine-step tutorial in a modal dialog. Button and tab names must match the rest of the UI.

import { IN_PROGRAM } from '../cloud/config.js';
import { make } from './dom.js';
const SEEN_KEY = 'friends:tutorial-seen';

const p = (text) => make('p', { textContent: text });

function exampleTable() {
  const rows = [
    ['', 'Ana', 'Beto', 'Caro'],
    ['Ana', '—', '1', '0'],
    ['Beto', '1', '—', '1'],
    ['Caro', '0', '1', '—'],
  ];
  return make(
    'table',
    {},
    ...rows.map((row, i) =>
      make('tr', {}, ...row.map((text, j) => make(text && (i === 0 || j === 0) ? 'th' : 'td', { textContent: text }))),
    ),
  );
}

const STEPS = [
  {
    title: 'Qué es una matriz de adyacencia',
    body: () => [
      p('Es una tabla que dice quién está conectado con quién: los mismos nombres van arriba y a la izquierda. La casilla de una fila y una columna guarda la relación de la fila hacia la columna; 0 significa que no hay relación.'),
      p('Ejemplo: Ana es amiga de Beto, Beto es amigo de Caro, y Ana y Caro no se conocen.'),
      exampleTable(),
      p('La diagonal queda bloqueada: nadie se relaciona consigo mismo.'),
    ],
  },
  {
    title: 'Tus roles',
    body: () => [
      p('Cada rol tiene sus propios personajes, relaciones y mapas. «‹ Mis roles», arriba a la derecha, te lleva a las tarjetas de todos: pulsa una para abrirla o «Crear rol» para empezar otro.'),
      p('En «⋯», en cada tarjeta, puedes cambiar su nombre, duplicarlo, exportarlo o eliminarlo.'),
      p('Los botones ↶ y ↷, o el menú «Editar», deshacen y rehacen los últimos cambios del rol abierto (Ctrl+Z y Ctrl+Y, si no estás escribiendo en un campo). No cambian su nombre ni deshacen crear o eliminar roles.'),
    ],
  },
  {
    title: 'Añadir personajes',
    body: () => [
      p('La lista está a la izquierda. Pulsa «+», escribe un nombre y pulsa «Añadir» (o Intro). Con «‹» pliegas la lista y el mapa gana sitio.'),
      p('Pulsa un personaje de la lista y se abre su ficha a la derecha: su nombre, su color, sus estados, «Añadir propiedad» o «Borrar personaje». Ciérrala con «×» o Esc, o pulsa «Fijar» para dejarla al lado del mapa. El ojo junto al nombre decide si sale en el mapa de relaciones.'),
      p('Con «Atributos…», en «Archivo», repartes a los personajes en categorías con color (por ejemplo, un atributo «bando» con «Aliado» y «Enemigo»). En «Aspecto», sobre el mapa, «Colorear por» elige qué atributo da el color, y al desmarcar una categoría sus personajes lo pierden.'),
      p('En «Archivo», «Personajes (CSV)»: «Importar…» añade varios a la vez desde un archivo con una columna «nombre», y «Exportar…» guarda los personajes en un archivo que puedes abrir en Excel.'),
    ],
  },
  {
    title: 'Llenar la matriz',
    body: () => [
      p('Arriba, en «Matriz», pulsa una casilla: es la relación del personaje de la fila hacia el de la columna.'),
      p('Pon un valor de -10 a 10 (negativo es rechazo) y un tipo de relación, como «amigos» o «rivales», y pulsa el «Guardar» de ese editor. «Quitar relación» la deja vacía.'),
      p('«Igual en ambos sentidos» viene marcado; desmárcalo para una relación de un solo sentido.'),
    ],
  },
  {
    title: 'Generar el mapa',
    body: () => [
      p('En «Relaciones», pulsa «Generar mapa». Los personajes con más relación quedan cerca y los que se rechazan, lejos.'),
      p('Las líneas azules son relaciones positivas y las rojas discontinuas, negativas; cuanto más gruesa, más fuerte.'),
      p('Si añades, muestras u ocultas personajes, o quieres recolocarlos según los nuevos valores, vuelve a pulsar «Generar mapa». «Reorganizar» prueba otra disposición.'),
    ],
  },
  {
    title: 'Explorar el mapa',
    body: () => [
      p('Usa la rueda del ratón, los botones «+» y «−» de la esquina o el menú «Ver» para el zoom, y «Ajustar» para verlo entero.'),
      p('Arrastra el fondo para moverte y arrastra un personaje para recolocarlo.'),
      p('Pulsa un personaje para resaltar sus conexiones, con su valor y tipo. Pulsa el fondo para quitar el resaltado. Con el clic derecho, «Ver ficha» abre la suya.'),
      p('Si las líneas largas estorban, marca «Atenuar lejanas», en «Aspecto», y elige cuánto: las relaciones fuertes se atenúan menos. En los mapas físicos hay otra casilla igual, y allí solo cuenta la distancia.'),
      p('El buscador encuentra por nombre, propiedad, atributo o relación («Ana enemigos», «amigos 5»). Púlsalo vacío para ver qué puedes buscar; al elegir una propiedad salen sus valores. Para ver dónde está alguien, haz clic derecho en la lista y elige «Localizar en el mapa».'),
    ],
  },
  {
    title: 'Escenas y estados',
    body: () => [
      p('Cada rol tiene una línea de tiempo: la barra de abajo pasa de una escena a otra. Cada escena guarda sus relaciones y estados; lo que cambias en una no toca las demás.'),
      p('En «Escenas», «Nueva» copia la última escena y «Duplicar» la que estás viendo; también puedes renombrarlas, moverlas y borrarlas.'),
      p('Los estados («Muerto», o los que crees en «Editar estados…») se marcan en la ficha del personaje. «Ver cambios» resalta lo distinto respecto a la escena anterior.'),
    ],
  },
  {
    title: 'Mapas',
    body: () => [
      p('«Mapas» dibuja dónde está cada uno. En el menú «Mapas», «Nuevo…» crea un mapa. El botón «Capas» abre el panel «Mapas y capas»: sus plantas, en el orden en que se dibujan (cámbialo con ▲ ▼ o arrastrando), si se ven, su opacidad y, en «⋯», su imagen de fondo (PNG). Puedes dejarlo fijo. Con los iconos de la izquierda (rectángulo, círculo, polígono o chincheta) marcas lugares. El clic derecho en el fondo crea un mapa o una capa.'),
      p('Arrastra el fondo, o usa las flechas, para moverte. Arrastra personajes desde la lista, o haz clic derecho y elige «Poner en…». Puedes agruparlos con «Iniciar grupo» y ver sus líneas con «Ver relaciones».'),
      p('Cada escena tiene su propio mapa y sus posiciones. «Aplicar … a las siguientes» (el mapa, en el menú «Mapas») copia lo dibujado hacia adelante, preguntando si algo es distinto.'),
      p('«Dibujar» sirve para hacer el mapa a mano, capa por capa: pincel, líneas, figuras, texto y goma, en la caja de la izquierda, con su color y un deslizador para el grosor. La barra de arriba tiene el color de fondo o «Sin fondo». «Seleccionar» mueve o borra lo dibujado.'),
      p('Mientras dibujas o pones niebla, un marco rodea el mapa y la barra de arriba pone el modo: sal con «Salir (Esc)» o con la tecla Esc.'),
      p('«Niebla» tapa y destapa cada capa: «Cubrir todo» y luego pincel, rectángulo, polígono o un lugar. «Vista de jugadores» muestra el mapa sin lo cubierto ni lo marcado como «Oculto para jugadores»; sal con «Salir» o Esc.'),
      p('«Misiones», en el mapa o en el menú «Mapas», apunta algo pendiente en un lugar: muestra quién está allí y cumple lo que pide, y se cierra como «Completada» o «Fallida».'),
    ],
  },
  {
    title: 'Guardar, cargar y exportar',
    body: ({ account }) => account ? [
      p('Tu trabajo se guarda solo en tu cuenta, unos segundos después de cada cambio. Arriba dice «Guardado» cuando ya está en la nube; «Guardar» (o Ctrl+S) lo hace en el momento.'),
      p('Sin conexión puedes seguir: se guarda en este equipo y se envía cuando vuelva.'),
      p('Para tener un archivo, «Exportar…», en «Archivo» o en la tarjeta del rol. «Importar…», en «Mis roles», lo añade como un rol nuevo.'),
    ] : [
      p(`${IN_PROGRAM ? 'El programa' : 'El navegador'} autoguarda tu trabajo, pero la copia segura es el archivo: «Guardar» (o Ctrl+S) descarga el rol abierto en un .json.`),
      p('En «Mis roles», «Importar…» abre un .json y lo añade como un rol nuevo. En «Archivo», «Exportar PNG…» crea una imagen del mapa que estás viendo y «Opciones…» tiene el tema claro u oscuro y el autoguardado.'),
      p('El aviso «Sin guardar en archivo» indica que el rol tiene cambios que no están en ningún .json.'),
    ],
  },
];

export function tutorialSeen() {
  try {
    return localStorage.getItem(SEEN_KEY) !== null;
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Blocked storage: the tutorial will open again next time.
  }
}

// The step by step tutorial dialog.
export function startTutorial({ account = false } = {}) {
  if (document.querySelector('dialog.tutorial[open]')) return;
  let step = 0;

  const counter = make('p', { className: 'counter' });
  const title = make('h2', { id: 'tutorial-title' });
  const content = make('div', { className: 'tutorial-content' });
  content.setAttribute('aria-live', 'polite');
  const previous = make('button', { type: 'button', textContent: 'Anterior' });
  const next = make('button', { type: 'button', autofocus: true });
  const close = make('button', { type: 'button', textContent: 'Cerrar' });
  const actions = make('div', { className: 'tutorial-actions' }, close, previous, next);
  const dialog = make('dialog', { className: 'tutorial' }, counter, title, content, actions);
  dialog.setAttribute('aria-labelledby', title.id);

  function render() {
    counter.textContent = `Paso ${step + 1} de ${STEPS.length}`;
    title.textContent = STEPS[step].title;
    content.replaceChildren(...STEPS[step].body({ account }));
    previous.disabled = step === 0;
    next.textContent = step === STEPS.length - 1 ? 'Terminar' : 'Siguiente';
  }

  previous.addEventListener('click', () => {
    step--;
    render();
    if (previous.disabled) next.focus(); // a disabled button cannot keep the focus
  });
  next.addEventListener('click', () => {
    if (step === STEPS.length - 1) {
      dialog.close();
      return;
    }
    step++;
    render();
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove()); // also after Esc

  render();
  document.body.append(dialog);
  dialog.showModal();
  markSeen();
}
