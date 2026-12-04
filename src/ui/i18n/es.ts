import type { Strings } from '../strings';

export const es: Strings = {
  ui: {
    language: 'Idioma',
    run: '▶ Ejecutar',
    stop: '■ Parar',
    next: 'Siguiente nivel ▶',
    success: '¡Lo lograste! Objetivo cumplido.',
    notYet: 'Todavía no llega a la bandera. Cuenta cuántas casillas faltan.',
    unbuilt: 'La construcción aún no está terminada. Mira otra vez dónde están los bloques transparentes.',
    wrongSay: 'El robot no dijo la respuesta correcta. Piensa qué debería decir.',
    passed: '¡Te pasaste de la bandera! Prueba con menos casillas.',
    water: '¡Hay agua delante! Para ahí o gira.',
    edge: '¡Un paso más y saldrías del mapa!',
    hole: '¡Hay un hueco profundo delante! Rellénalo con un bloque.',
    placeFull: 'Ya hay un bloque ahí, no puedes poner otro.',
    placeNone: '¡No tienes ese bloque! Solo puedes poner los que llevas.',
    digEmpty: 'No hay nada que excavar ahí. Ese lugar está vacío.',
    digHard: '¡Este bloque es demasiado duro para excavarlo!',
    outside: '¡Ese lugar está fuera del mapa!',
    wall: '¡Ese bloque es demasiado alto para subir!',
    stopped: 'Detenido.',
    empty: 'El cuadro de código está vacío. Escribe una orden que empiece con bot.',
    npcSuccess: '¡Muy bien! ¿Vamos al siguiente nivel?',
    npcAllDone: '¡Superaste todos los niveles! ¡Increíble!',
    level: (id: number, title: string) => `Nivel ${id}: ${title}`,
    allDone: '¡Superaste todos los niveles! Pronto habrá más.',
    noWebgl: 'Este dispositivo no puede mostrar la vista 3D. Prueba con otro navegador u ordenador.',
  },
  err: {
    SyntaxError: 'Python no entiende esta línea. Revisa los paréntesis (), las comillas "", las comas (,), los dos puntos (:) y la sangría.',
    IndentationError: 'La sangría no coincide. Las líneas del mismo bloque necesitan el mismo número de espacios delante.',
    NameError: (name: string) => `Nombre desconocido: ${name}. Revisa cómo se escribe y pon el texto entre comillas ("").`,
    noBotPrefix: (example: string) => `Escribe bot. delante de las órdenes. Ejemplo: ${example}`,
    botCase: 'Escribe bot en minúsculas. Ejemplo: bot.move("forward")',
    TypeError: 'La cantidad o el tipo de valores no encaja. Revisa lo que hay entre paréntesis.',
    botArgs: {
      move: 'bot.move acepta una dirección y un número de casillas, dos valores como máximo. Ejemplo: bot.move("forward", 6)',
      turn: "bot.turn acepta un valor: 'left' o 'right'. Ejemplo: bot.turn(\"right\")",
      say: 'bot.say acepta un texto. Ejemplo: bot.say("Hola")',
      place: 'bot.place acepta el nombre de un bloque y un lugar; el lugar es opcional. Ejemplo: bot.place("plank", "down")',
      dig: 'bot.dig acepta un lugar, y es opcional. Ejemplo: bot.dig("up")',
      look: 'bot.look acepta un lugar, y es opcional. Ejemplo: bot.look("down")',
      count: 'bot.count acepta el nombre de un bloque. Ejemplo: bot.count("plank")',
    },
    botAttr: (name: string, sug: string | null) =>
      sug ? `No existe esa orden: bot.${name}. ¿Quisiste decir bot.${sug}?` : `No existe esa orden: bot.${name}. Órdenes de bot: move, turn, say, place, dig, look, count.`,
    turnWord: (side: string) => `Para girar, escribe bot.turn("${side}"). bot.move solo acepta 'forward' (adelante) o 'back' (atrás).`,
    attr: (obj: string, name: string) => `${obj} no tiene ${name}. Revisa cómo se escribe.`,
    ZeroDivisionError: 'No se puede dividir entre 0.',
    direction: (given: string, sug: string | null) =>
      sug ? `Dirección desconocida: ${given}. ¿Quisiste decir '${sug}'?` : `Dirección desconocida: ${given}. Usa 'forward' (adelante) o 'back' (atrás).`,
    side: (given: string, sug: string | null) =>
      sug ? `Dirección desconocida: ${given}. ¿Quisiste decir '${sug}'?` : `Dirección desconocida: ${given}. Usa 'left' (izquierda) o 'right' (derecha).`,
    where: (given: string, sug: string | null) =>
      sug ? `Lugar desconocido: ${given}. ¿Quisiste decir '${sug}'?` : `Lugar desconocido: ${given}. Usa 'forward' (la casilla de delante), 'up' (encima de esa casilla) o 'down' (debajo de esa casilla).`,
    block: (given: string, sug: string | null) =>
      sug ? `Bloque desconocido: ${given}. ¿Quisiste decir '${sug}'?` : `Bloque desconocido: ${given}. Escribe el nombre del bloque entre comillas. Ejemplo: bot.place("plank")`,
    directionNum: (given: string) => `Primero va la dirección: 'forward' o 'back'. El número va segundo, así: bot.move("forward", ${given}).`,
    steps: (given: string) => `Escribe el número de casillas sin comillas, 1 o más. Ejemplo: bot.move("forward", 6) (escribiste: ${given})`,
    locked: (name: string) => `Todavía no puedes usar esta orden en este nivel: bot.${name}`,
    tired: '¡El robot está agotado! Quizás hay un bucle que nunca termina.',
    tooMany: '¡Más de 2.000 pasos! Las órdenes del robot y print cuentan juntas, hasta 2.000. Busca un bucle que nunca termine.',
    input: 'input() no funciona aquí. Escribe el valor directamente en tu código.',
    strNum: 'No puedes sumar texto y un número directamente. Usa str(número) o un f-string.',
    IndexError: 'Esa posición no está en la lista. Las posiciones empiezan en 0.',
    KeyError: 'Esa clave no está en el diccionario.',
    ValueError: 'Ese valor no encaja. Revisa lo que pusiste entre paréntesis.',
    intConv: 'Este texto no se puede convertir en número. int() solo acepta texto con cifras, como "12".',
    ImportError: 'Ese módulo no está disponible en este juego. Puedes usar math, random y time.',
    sliceStep: 'Este Python todavía no puede cortar con saltos como [::-1]. Prueba con un bucle.',
    NotImplementedError: 'Este Python todavía no puede hacer eso.',
    recursion: 'Una función se llama a sí misma sin parar. Añade una condición para que se detenga.',
    load: 'No se pudo cargar Python. Revisa tu conexión a internet y recarga la página.',
    other: (type: string) => `Algo salió mal al ejecutar tu código. (${type})`,
  },
  levels: {
    1: {
      title: 'Primeros pasos',
      npc: "¡La bandera está justo delante del robot! ¿Cambias 'back' (atrás) por 'forward' (adelante)?",
      hints: [
        'La bandera está hacia donde mira el robot. ¡Solo una casilla!',
        'La palabra entre los paréntesis de bot.move es la dirección: forward es adelante y back es atrás.',
        'Prueba esto: bot.move("forward")',
      ],
    },
    2: {
      title: 'La curva',
      npc: '¡El camino gira a la derecha! Camina hasta la esquina y gira con bot.turn("right").',
      hints: [
        'Hay dos casillas hasta la esquina y, después de girar, otras dos hasta la bandera.',
        'Los comandos se ejecutan línea por línea, de arriba abajo. Avanza, gira y vuelve a avanzar.',
        'Avanza dos veces, añade esta línea y avanza dos más: bot.turn("right")',
      ],
    },
    3: {
      title: 'El puente largo',
      npc: '¡Qué puente tan largo! El número entre paréntesis es cuántas casillas avanzas de una vez. ¿Cuántas hay hasta la bandera?',
      hints: [
        'Cuenta las casillas entre el robot y la bandera.',
        'El segundo valor de bot.move es el número de casillas. Con una línea puedes avanzar muchas.',
        'La bandera está a 6 casillas: bot.move("forward", 6)',
      ],
    },
    4: {
      title: 'Puente y muro',
      npc: '¡Al puente le falta una casilla y luego un muro de piedra corta el paso! Tapa el agua con un tablón y cava el muro.',
      hints: [
        'Pon el tablón, cruza por donde estaba el agua y camina hasta el muro.',
        'bot.place pone un bloque en la casilla de delante y bot.dig saca el bloque de delante. Para tapar agua, usa "down" (abajo) como lugar.',
        'Después del tablón, sigue así: bot.move("forward", 2), bot.dig() ¡y luego hasta la bandera!',
      ],
    },
    5: {
      title: 'Puente de tablones',
      npc: '¡Hay seis casillas de agua! Un bucle for repite poner un tablón y dar un paso. ¿Cuántas veces?',
      hints: [
        'Cuenta cuántos tablones necesitas para cruzar. ¡Después del último, un paso más hasta la bandera!',
        'Las líneas con sangría bajo for i in range(6): se repiten 6 veces. Lo que va después del bucle no lleva sangría.',
        'Cámbialo a for i in range(6): y añade bot.move() al final del todo, fuera del bucle.',
      ],
    },
    6: {
      title: 'Camino en zigzag',
      npc: '¡El camino hace zigzag como una escalera! Un bucle puede tener varios comandos dentro. ¿Qué hace en cada vuelta?',
      hints: [
        'Una casilla adelante, gira a la derecha, una casilla, gira a la izquierda. Eso se repite tres veces.',
        'Las líneas con la misma sangría bajo for se repiten juntas como un grupo, en el mismo orden.',
        'El número es 3 y dentro del bucle van dos líneas más: bot.move() y bot.turn("left")',
      ],
    },
    7: {
      title: '¿Mineral o agujero?',
      npc: 'Cada casilla tiene un mineral que tapa el paso o un agujero. Cambia en cada ejecución: ¡mira delante y decide qué hacer!',
      hints: [
        'Si es mineral, cávalo; si es un agujero, pon un tablón; luego da un paso. Hazlo en cada casilla.',
        'if ejecuta las líneas de debajo si la condición se cumple; si no, se ejecutan las de else. bot.look() te dice el nombre del bloque de delante.',
        'La línea bajo else: es bot.place("plank", "down"). Mételo todo dentro de for i in range(8): ¡y añade otro bot.move() al final!',
      ],
    },
    8: {
      title: 'Hasta el muro',
      npc: '¡La distancia al muro cambia en cada ejecución! Haz que el robot siga avanzando hasta ver ladrillos.',
      hints: [
        'No cuentes casillas. Solo mira si la casilla de delante es de ladrillo.',
        'Las líneas bajo while condición: se repiten mientras la condición se cumpla. == significa igual y != significa distinto.',
        'Cambia solo el ==: while bot.look() != "brick":',
      ],
    },
    9: {
      title: 'Contar minerales',
      npc: '¡Recorre el pasillo hasta el final, cava los minerales por el camino y di cuántos cavaste! El número cambia en cada ejecución.',
      hints: [
        'Mira cada casilla; si es mineral, cávalo y suma uno. Al llegar, di cuántos contaste.',
        'Una variable es una caja que guarda un valor. n = n + 1 hace que el valor de n crezca en 1.',
        'Dentro del bucle, bajo if bot.look() == "ore": van dos líneas, bot.dig() y n = n + 1. Al terminar el bucle: bot.say(n)',
      ],
    },
    10: {
      title: 'Muro arcoíris',
      npc: '¡Llena los huecos transparentes con bloques del arcoíris! Pon nombres de colores en la lista y el bucle los usa uno por uno.',
      hints: [
        'El orden es rojo, naranja, amarillo, verde y azul. Añade más colores a la lista.',
        'Una lista guarda varios valores entre [ ], separados por comas. La línea for c in colors: pone cada valor en c, uno tras otro.',
        'Añade tres colores más: colors = ["red", "orange", "yellow", ...]',
      ],
    },
    11: {
      title: 'Tres columnas',
      npc: '¡Construye tres columnas iguales de dos bloques! Escribe una columna una sola vez en una función y llámala varias veces.',
      hints: [
        'Construye una columna y muévete dos casillas a un lado. Hazlo tres veces.',
        'Las líneas con sangría bajo def pillar(): son la función. Cada vez que escribes pillar(), esas líneas se ejecutan.',
        'Una línea más en la función: bot.place("stone", "up"). Para ir de lado: bot.turn("right"), bot.move("forward", 2), bot.turn("left")',
      ],
    },
    12: {
      title: 'Muro de colores',
      npc: '¡Construye un muro seguido: 3 rojos, 2 azules y 1 amarillo! Si le das valores a la función, construye algo distinto cada vez.',
      hints: [
        'Llama a la misma función tres veces. Solo cambian el color y el largo.',
        'block y n, entre los paréntesis tras el nombre de la función, son parámetros. Al llamar wall("blue", 2), block vale blue y n vale 2.',
        'Después de wall("red", 3), llámala igual para 2 azules y 1 amarillo.',
      ],
    },
  },
};
