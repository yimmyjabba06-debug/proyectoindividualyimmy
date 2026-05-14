// ══════════════════════════════════
//  VARIABLES GLOBALES
//  Aquí guardamos toda la información
//  que el programa necesita recordar
//  mientras el usuario interactúa.
// ══════════════════════════════════

// Obtenemos el canvas (la "pizarra") y su herramienta de dibujo
const canvas = document.getElementById('canvas');
const ctx    = canvas.getContext('2d');

// Lista de nodos (los círculos del grafo)
// Cada nodo tiene: id, posición (x, y), distancia acumulada, y si ya fue visitado
let nodes = [];

// Lista de conexiones entre nodos (las líneas)
// Cada arista tiene: nodo de origen, nodo de destino, peso y si está resaltada
let edges = [];

// Modo actual del ratón: 'add' = crear nodo, 'edge' = conectar, 'delete' = borrar
let mode = 'add';

// Guarda el primer nodo seleccionado cuando el usuario quiere conectar dos nodos
let selected = null;

// predMap guarda, para cada nodo, desde cuál nodo llegamos a él por el camino más corto.
// Ejemplo: si predMap[3] = 1, significa que al nodo 3 llegamos desde el nodo 1.
let predMap = {};

// distResult guarda la distancia mínima final desde el inicio hasta cada nodo,
// una vez que Dijkstra termina de ejecutarse.
let distResult = {};

// Bandera que indica si Dijkstra ya terminó de ejecutarse
let dijkstraDone = false;

// Lista de IDs de nodos que forman el camino más corto que se va a resaltar en pantalla
let highlightPath = [];


// ══════════════════════════════════
//  CAMBIAR MODO
//  Cambia lo que hace el clic del ratón:
//  crear nodos, conectarlos o borrarlos.
// ══════════════════════════════════
function setMode(m) {
  mode = m;
  selected = null; // Olvidamos cualquier nodo que estuviera seleccionado

  // Actualizamos el texto en pantalla para que el usuario sepa en qué modo está
  const nombres = { add: 'Crear nodo', edge: 'Conectar nodos', delete: 'Borrar' };
  document.getElementById('modeLabel').innerHTML =
    'Modo: <strong>' + nombres[m] + '</strong>';

  draw(); // Redibujamos para reflejar el cambio
}


// ══════════════════════════════════
//  CLIC EN EL CANVAS
//  Detecta dónde hizo clic el usuario
//  y actúa según el modo activo.
// ══════════════════════════════════
canvas.addEventListener('click', function(e) {
  // Calculamos en qué posición del canvas se hizo clic
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  // Buscamos si el clic cayó encima de algún nodo existente (radio de 22px)
  const nodoClick = nodes.find(n => distancia(n, {x, y}) < 22);

  // --- Modo CREAR NODO ---
  // Si no se hizo clic sobre ningún nodo existente, creamos uno nuevo
  if (mode === 'add' && !nodoClick) {
    nodes.push({
      id: nodes.length,   // El ID es simplemente el número de nodos que ya hay
      x, y,
      dist: Infinity,     // Al inicio, la distancia es desconocida (infinito)
      visited: false,     // Aún no fue visitado por Dijkstra
      active: false       // No es el nodo que Dijkstra está analizando ahora mismo
    });
  }

  // --- Modo BORRAR ---
  // Si se hizo clic sobre un nodo, lo eliminamos junto con todas sus conexiones
  if (mode === 'delete' && nodoClick) {
    nodes = nodes.filter(n => n !== nodoClick);
    edges = edges.filter(e => e.from !== nodoClick && e.to !== nodoClick);

    // Reasignamos los IDs para que sigan siendo 0, 1, 2, 3... sin huecos
    nodes.forEach((n, i) => n.id = i);

    // Si se borra un nodo, los resultados anteriores de Dijkstra ya no son válidos
    dijkstraDone  = false;
    highlightPath = [];
  }

  // --- Modo CONECTAR ---
  // El usuario debe hacer clic en dos nodos distintos para crear una arista entre ellos
  if (mode === 'edge' && nodoClick) {
    if (!selected) {
      // Primer clic: guardamos el nodo de origen
      selected = nodoClick;
    } else if (selected !== nodoClick) {
      // Segundo clic: pedimos el peso y creamos la conexión
      const peso = parseInt(prompt('Peso de la conexión:', 1));
      if (!isNaN(peso) && peso > 0) {
        edges.push({ from: selected, to: nodoClick, weight: peso, highlight: false });
      }
      selected = null; // Reiniciamos la selección
    }
  }

  draw(); // Redibujamos el grafo con los cambios
});


// ══════════════════════════════════
//  DIBUJAR EL GRAFO
//  Esta función borra el canvas y
//  vuelve a pintarlo todo desde cero.
// ══════════════════════════════════
function draw() {
  // Borramos todo lo que había dibujado antes
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Preparamos un conjunto con los pares de nodos que forman el camino resaltado.
  // Guardamos ambas direcciones (A-B y B-A) para poder detectar la arista
  // sin importar cómo fue creada.
  const pathEdgeSet = new Set();
  for (let i = 0; i < highlightPath.length - 1; i++) {
    pathEdgeSet.add(highlightPath[i] + '-' + highlightPath[i + 1]);
    pathEdgeSet.add(highlightPath[i + 1] + '-' + highlightPath[i]);
  }

  // --- Dibujamos las aristas (líneas) ---
  edges.forEach(function(e) {
    // Revisamos si esta arista pertenece al camino más corto resaltado
    const isPath = pathEdgeSet.has(e.from.id + '-' + e.to.id);

    // Color y grosor según el estado de la arista
    if (isPath) {
      ctx.strokeStyle = '#2e8b57'; // verde: parte del camino más corto
      ctx.lineWidth   = 4;
    } else if (e.highlight) {
      ctx.strokeStyle = '#c0392b'; // rojo: distancia actualizada por Dijkstra
      ctx.lineWidth   = 2;
    } else {
      ctx.strokeStyle = '#e0d5b8'; // beige: arista normal sin relevancia aún
      ctx.lineWidth   = 1.5;
    }

    // Dibujamos la línea entre los dos nodos
    ctx.beginPath();
    ctx.moveTo(e.from.x, e.from.y);
    ctx.lineTo(e.to.x,   e.to.y);
    ctx.stroke();

    // Mostramos el peso de la arista en el punto medio de la línea
    const mx = (e.from.x + e.to.x) / 2;
    const my = (e.from.y + e.to.y) / 2;
    ctx.fillStyle = isPath ? '#1a5c38' : '#c9a84c';
    ctx.font = 'bold 12px Segoe UI';
    ctx.textAlign = 'center';
    ctx.fillText(e.weight, mx, my - 6);
  });

  // --- Dibujamos los nodos (círculos) ---
  nodes.forEach(function(n) {
    // Verificamos si este nodo está en el camino resaltado
    const isOnPath = highlightPath.includes(n.id);

    // Elegimos el color del nodo según su estado
    let color = '#3a7bd5';             // azul: nodo normal, sin visitar
    if (n.active)  color = '#f0c040'; // dorado: es el nodo que Dijkstra analiza ahora
    if (n.visited) color = '#2e8b57'; // verde: ya fue procesado por Dijkstra
    if (isOnPath)  color = '#1a5c38'; // verde oscuro: forma parte del camino más corto

    // Si el nodo está seleccionado para conectar, dibujamos un anillo dorado alrededor
    if (n === selected) {
      ctx.strokeStyle = '#c9a84c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 26, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Dibujamos el círculo del nodo
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.arc(n.x, n.y, 20, 0, Math.PI * 2);
    ctx.fill();

    // Escribimos el ID del nodo en el centro del círculo
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px Segoe UI';
    ctx.textAlign = 'center';
    ctx.fillText(n.id, n.x, n.y + 5);

    // Mostramos la distancia acumulada debajo del nodo.
    // Si todavía no se calculó, mostramos el símbolo de infinito (∞)
    ctx.fillStyle = '#7a6a40';
    ctx.font = '11px Segoe UI';
    ctx.fillText(n.dist === Infinity ? '∞' : n.dist, n.x, n.y + 37);
  });
}


// ══════════════════════════════════
//  ALGORITMO DE DIJKSTRA
//  Calcula el camino más corto desde
//  un nodo de inicio hacia todos los demás.
// ══════════════════════════════════
async function runDijkstra() {
  // Si no hay nodos en el grafo, no tiene sentido ejecutar el algoritmo
  if (nodes.length === 0) {
    alert('Primero agrega algunos nodos.');
    return;
  }

  // Le pedimos al usuario cuál es el nodo de inicio
  const inicio = parseInt(prompt('Nodo de inicio (0 a ' + (nodes.length - 1) + '):', 0));
  if (isNaN(inicio) || !nodes[inicio]) return;

  // --- Limpieza: reiniciamos todo antes de empezar ---
  // Cada nodo vuelve a su estado inicial: distancia infinita, no visitado, no activo
  nodes.forEach(n => { n.dist = Infinity; n.visited = false; n.active = false; });

  // Quitamos el resaltado de todas las aristas
  edges.forEach(e => e.highlight = false);

  // Borramos el camino anterior y los datos guardados
  highlightPath = [];
  predMap       = {};
  distResult    = {};
  dijkstraDone  = false;
  document.getElementById('log').innerHTML = '';

  // --- Paso 1: inicializar distancias ---
  // Creamos un diccionario con la distancia de cada nodo.
  // Al inicio todos tienen distancia infinita, excepto el nodo de inicio que es 0.
  const dist    = {};
  const visited = {};
  nodes.forEach(n => dist[n.id] = Infinity);
  dist[inicio] = 0;
  nodes[inicio].dist = 0;

  log('step', 'Inicio desde nodo <b>' + inicio + '</b>. Distancia = 0');

  // --- Paso 2: bucle principal ---
  // Repetimos una vez por cada nodo del grafo
  for (let paso = 0; paso < nodes.length; paso++) {

    // Buscamos el nodo no visitado con la distancia más pequeña hasta ahora
    const uId = elegirMinimo(dist, visited);

    // Si no queda ningún nodo alcanzable, terminamos antes de tiempo
    if (uId === null || dist[uId] === Infinity) break;

    // Marcamos ese nodo como visitado (ya encontramos su camino más corto definitivo)
    visited[uId] = true;
    const u = nodes[uId];
    u.active = true; // Lo marcamos como "activo" para resaltarlo visualmente en dorado

    log('step', 'Visitando nodo <b>' + uId + '</b> (dist = ' + dist[uId] + ')');
    draw();
    actualizarTabla(dist, visited);
    await sleep(700); // Pausa para que el usuario pueda ver el paso animado

    // --- Paso 3: revisar vecinos ---
    // Miramos todos los nodos a los que podemos llegar desde uId
    // y que todavía no fueron visitados
    edges
      .filter(e => e.from.id == uId && !visited[e.to.id])
      .forEach(function(e) {
        // Calculamos si pasar por uId sería más corto que la distancia que ya teníamos
        const nueva = dist[uId] + e.weight;

        if (nueva < dist[e.to.id]) {
          // ¡Encontramos un camino más corto! Actualizamos la distancia
          dist[e.to.id] = nueva;
          e.to.dist     = nueva;    // Actualizamos el nodo para mostrarlo en pantalla
          e.highlight   = true;     // Resaltamos la arista en rojo para indicar la mejora

          // Guardamos que llegamos al nodo vecino pasando por uId.
          // Esto nos sirve después para reconstruir el camino completo.
          predMap[e.to.id] = parseInt(uId);

          log('update', '→ Nodo <b>' + e.to.id + '</b>: nueva distancia = ' + nueva);
        }
      });

    // El nodo uId ya fue procesado: lo desactivamos y lo marcamos como visitado
    u.active  = false;
    u.visited = true;
    draw();
    actualizarTabla(dist, visited);
    await sleep(500); // Pausa breve antes del siguiente paso
  }

  // --- Fin del algoritmo ---
  // Guardamos las distancias finales para poder usarlas al mostrar el camino
  Object.assign(distResult, dist);
  dijkstraDone = true;

  log('done', '✅ ¡Dijkstra terminado!');

  // Le preguntamos al usuario a qué nodo quiere ver el camino más corto
  mostrarCamino(inicio);
}


// ══════════════════════════════════
//  RECONSTRUIR Y MOSTRAR CAMINO
//  Usa el mapa de predecesores para
//  trazar el camino más corto desde
//  el inicio hasta el nodo elegido.
// ══════════════════════════════════
function mostrarCamino(inicio) {
  // Solo podemos mostrar el camino si Dijkstra ya terminó
  if (!dijkstraDone) {
    alert('Primero ejecuta Dijkstra.');
    return;
  }

  // Le pedimos al usuario a qué nodo quiere llegar
  const destStr = prompt(
    'Dijkstra terminado.\n¿A qué nodo quieres ver el camino más corto? (0 a ' + (nodes.length - 1) + ')',
    ''
  );
  if (destStr === null || destStr === '') return;

  const dest = parseInt(destStr);

  // Validamos que el nodo ingresado exista en el grafo
  if (isNaN(dest) || !nodes[dest]) {
    alert('Nodo no válido.');
    return;
  }

  // Si la distancia al destino sigue siendo infinita, no hay camino posible
  if (distResult[dest] === Infinity) {
    alert('El nodo ' + dest + ' no es alcanzable desde el nodo de inicio.');
    highlightPath = [];
    draw();
    return;
  }

  // --- Reconstrucción del camino ---
  // Empezamos desde el nodo destino y vamos hacia atrás usando predMap,
  // que nos dice por dónde llegamos a cada nodo.
  // Seguimos saltando al predecesor hasta llegar al nodo de inicio.
  const camino = [];
  let cur = dest;
  while (cur !== undefined && cur !== inicio) {
    camino.unshift(cur);    // Insertamos al frente para que quede en orden correcto
    cur = predMap[cur];     // Saltamos al nodo anterior en el camino más corto
  }
  camino.unshift(inicio); // Agregamos el nodo de inicio al principio

  // Guardamos el camino para que draw() lo resalte en verde oscuro
  highlightPath = camino;
  draw();

  // Mostramos el camino en el log como una secuencia legible de nodos
  const resumen = camino.join(' → ');
  log('path', '🟢 Camino a nodo <b>' + dest + '</b>: ' + resumen + ' (dist = ' + distResult[dest] + ')');
}


// ══════════════════════════════════
//  ELEGIR NODO MÍNIMO
//  Busca el nodo no visitado con la
//  distancia acumulada más pequeña.
//  Este es el "siguiente a procesar"
//  en cada vuelta del bucle de Dijkstra.
// ══════════════════════════════════
function elegirMinimo(dist, visited) {
  return Object.keys(dist)
    .filter(id => !visited[id])           // Solo nodos que aún no fueron visitados
    .reduce(function(mejor, id) {
      if (mejor === null) return id;
      return dist[id] < dist[mejor] ? id : mejor; // Nos quedamos con el de menor distancia
    }, null);
}


// ══════════════════════════════════
//  TABLA DE DISTANCIAS
//  Actualiza la tabla en pantalla que
//  muestra la distancia y estado de
//  cada nodo en tiempo real.
// ══════════════════════════════════
function actualizarTabla(dist, visited) {
  const tbody = document.getElementById('distTable');
  tbody.innerHTML = nodes.map(function(n) {
    // Clase CSS para cambiar el color de la fila según el estado del nodo
    const clase  = visited[n.id] ? 'visitado' : (n.active ? 'actual' : '');
    const d      = dist[n.id] === Infinity ? '∞' : dist[n.id];
    const estado = visited[n.id] ? '✔ Listo' : (n.active ? '⚡ Actual' : '—');
    return '<tr class="' + clase + '"><td>' + n.id + '</td><td>' + d + '</td><td>' + estado + '</td></tr>';
  }).join('');
}


// ══════════════════════════════════
//  LOG DE PASOS
//  Agrega un mensaje al panel de
//  seguimiento que aparece en pantalla.
// ══════════════════════════════════
function log(tipo, msg) {
  const div = document.getElementById('log');
  const p   = document.createElement('p');
  p.className = tipo;    // 'step', 'update', 'path' o 'done' — cambia el color del texto
  p.innerHTML = msg;
  div.appendChild(p);
  div.scrollTop = div.scrollHeight; // Desplazamos el log hacia abajo automáticamente
}


// ══════════════════════════════════
//  UTILIDADES
// ══════════════════════════════════

// Calcula la distancia en píxeles entre dos puntos.
// Se usa para saber si el clic del usuario cayó encima de un nodo.
function distancia(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Pausa la ejecución del algoritmo durante 'ms' milisegundos.
// Esto crea el efecto de animación paso a paso.
function sleep(ms) {
  return new Promise(function(r) { setTimeout(r, ms); });
}

// Limpia completamente el grafo y reinicia todas las variables.
// Es como empezar de cero.
function resetAll() {
  nodes         = [];
  edges         = [];
  selected      = null;
  predMap       = {};
  distResult    = {};
  dijkstraDone  = false;
  highlightPath = [];
  document.getElementById('distTable').innerHTML = '';
  document.getElementById('log').innerHTML = 'Aún no se ejecutó.';
  draw();
}

// Dibujamos el canvas vacío al cargar la página por primera vez
draw();