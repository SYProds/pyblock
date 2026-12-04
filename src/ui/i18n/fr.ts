import type { Strings } from '../strings';

export const fr: Strings = {
  ui: {
    language: 'Langue',
    run: '▶ Lancer',
    stop: '■ Arrêter',
    next: 'Niveau suivant ▶',
    success: 'Bravo ! Objectif atteint.',
    notYet: 'Pas encore au drapeau. Compte combien de cases il reste.',
    unbuilt: "La construction n'est pas encore finie. Regarde encore où sont les blocs transparents.",
    wrongSay: "Le robot n'a pas dit la bonne réponse. Réfléchis à ce qu'il doit dire.",
    passed: 'Tu as dépassé le drapeau ! Essaie avec moins de cases.',
    water: "De l'eau devant ! Arrête-toi là ou tourne.",
    edge: 'Encore un pas et tu sors de la carte !',
    hole: 'Un trou profond devant ! Bouche-le avec un bloc.',
    placeFull: 'Il y a déjà un bloc là, tu ne peux pas en poser un.',
    placeNone: "Tu n'as pas ce bloc ! Tu peux seulement poser ceux que tu portes.",
    digEmpty: 'Rien à creuser là. Cet endroit est vide.',
    digHard: 'Ce bloc est trop dur pour être creusé !',
    outside: 'Cet endroit est en dehors de la carte !',
    wall: 'Ce bloc est trop haut pour grimper !',
    stopped: 'Arrêté.',
    empty: 'La zone de code est vide. Écris une commande qui commence par bot.',
    npcSuccess: 'Bien joué ! On passe au niveau suivant ?',
    npcAllDone: 'Tu as réussi tous les niveaux ! Génial !',
    level: (id: number, title: string) => `Niveau ${id} : ${title}`,
    allDone: 'Tous les niveaux sont réussis ! De nouveaux niveaux arrivent bientôt.',
    noWebgl: 'Cet appareil ne peut pas afficher la vue 3D. Essaie un autre navigateur ou ordinateur.',
  },
  err: {
    SyntaxError: 'Python ne comprend pas cette ligne. Vérifie les parenthèses (), les guillemets "", les virgules (,), les deux-points (:) et l\'indentation.',
    IndentationError: "L'indentation ne s'aligne pas. Les lignes d'un même bloc doivent avoir le même nombre d'espaces devant.",
    NameError: (name: string) => `Nom inconnu : ${name}. Vérifie l'orthographe et mets le texte entre guillemets ("").`,
    noBotPrefix: (example: string) => `Mets bot. devant les commandes. Exemple : ${example}`,
    botCase: 'Écris bot en minuscules. Exemple : bot.move("forward")',
    TypeError: "Le nombre ou le type de valeurs ne convient pas. Vérifie ce qu'il y a entre les parenthèses.",
    botArgs: {
      move: 'bot.move prend une direction et un nombre de cases, deux valeurs au maximum. Exemple : bot.move("forward", 6)',
      turn: "bot.turn prend une valeur : 'left' ou 'right'. Exemple : bot.turn(\"right\")",
      say: 'bot.say prend un texte. Exemple : bot.say("Bonjour")',
      place: `bot.place prend le nom d'un bloc et un endroit ; l'endroit est facultatif. Exemple : bot.place("plank", "down")`,
      dig: 'bot.dig prend un endroit, et il est facultatif. Exemple : bot.dig("up")',
      look: 'bot.look prend un endroit, et il est facultatif. Exemple : bot.look("down")',
      count: `bot.count prend le nom d'un bloc. Exemple : bot.count("plank")`,
    },
    botAttr: (name: string, sug: string | null) =>
      sug ? `Cette commande n'existe pas : bot.${name}. Tu voulais dire bot.${sug} ?` : `Cette commande n'existe pas : bot.${name}. Commandes de bot : move, turn, say, place, dig, look, count.`,
    turnWord: (side: string) => `Pour tourner, écris bot.turn("${side}"). bot.move accepte seulement 'forward' (avant) ou 'back' (arrière).`,
    attr: (obj: string, name: string) => `${obj} n'a pas de ${name}. Vérifie l'orthographe.`,
    ZeroDivisionError: 'On ne peut pas diviser par 0.',
    direction: (given: string, sug: string | null) =>
      sug ? `Direction inconnue : ${given}. Tu voulais dire '${sug}' ?` : `Direction inconnue : ${given}. Utilise 'forward' (avant) ou 'back' (arrière).`,
    side: (given: string, sug: string | null) =>
      sug ? `Direction inconnue : ${given}. Tu voulais dire '${sug}' ?` : `Direction inconnue : ${given}. Utilise 'left' (gauche) ou 'right' (droite).`,
    where: (given: string, sug: string | null) =>
      sug ? `Endroit inconnu : ${given}. Tu voulais dire '${sug}' ?` : `Endroit inconnu : ${given}. Utilise 'forward' (la case devant), 'up' (au-dessus de cette case) ou 'down' (en dessous de cette case).`,
    block: (given: string, sug: string | null) =>
      sug ? `Bloc inconnu : ${given}. Tu voulais dire '${sug}' ?` : `Bloc inconnu : ${given}. Écris le nom du bloc entre guillemets. Exemple : bot.place("plank")`,
    directionNum: (given: string) => `La direction vient en premier : 'forward' ou 'back'. Le nombre vient en second, comme bot.move("forward", ${given}).`,
    steps: (given: string) => `Écris le nombre de cases sans guillemets, 1 ou plus. Exemple : bot.move("forward", 6) (tu as écrit : ${given})`,
    locked: (name: string) => `Tu ne peux pas encore utiliser cette commande dans ce niveau : bot.${name}`,
    tired: 'Le robot est épuisé ! Il y a peut-être une boucle qui ne finit jamais.',
    tooMany: "Plus de 2 000 actions ! Les commandes du robot et print comptent ensemble, jusqu'à 2 000. Cherche une boucle qui ne finit jamais.",
    input: 'input() ne marche pas ici. Écris la valeur directement dans ton code.',
    strNum: 'On ne peut pas additionner du texte et un nombre directement. Utilise str(nombre) ou une f-string.',
    IndexError: "Cette position n'est pas dans la liste. Les positions commencent à 0.",
    KeyError: "Cette clé n'est pas dans le dictionnaire.",
    ValueError: 'Cette valeur ne convient pas. Vérifie ce que tu as mis entre parenthèses.',
    intConv: 'Ce texte ne peut pas devenir un nombre. int() accepte seulement du texte fait de chiffres, comme "12".',
    ImportError: "Ce module n'est pas disponible dans ce jeu. Tu peux utiliser math, random et time.",
    sliceStep: 'Ce Python ne sait pas encore découper avec un pas comme [::-1]. Essaie avec une boucle.',
    NotImplementedError: 'Ce Python ne sait pas encore faire ça.',
    recursion: "Une fonction s'appelle elle-même sans fin. Ajoute une condition pour l'arrêter.",
    load: 'Impossible de charger Python. Vérifie ta connexion internet et recharge la page.',
    other: (type: string) => `Un problème est survenu pendant l'exécution de ton code. (${type})`,
  },
  levels: {
    1: {
      title: 'Premiers pas',
      npc: "Le drapeau est juste devant le robot ! Tu changes 'back' (arrière) en 'forward' (avant) ?",
      hints: [
        'Le drapeau est du côté où regarde le robot. Une seule case !',
        "Le mot entre les parenthèses de bot.move, c'est la direction : forward pour avancer, back pour reculer.",
        'Essaie ça : bot.move("forward")',
      ],
    },
    2: {
      title: 'Le virage',
      npc: 'Le chemin tourne à droite. Avance jusqu\'au coin, puis tourne avec bot.turn("right") !',
      hints: [
        "Il y a deux cases jusqu'au coin, puis encore deux jusqu'au drapeau après avoir tourné.",
        "Les commandes s'exécutent une ligne à la fois, de haut en bas. Avance, tourne, puis avance encore.",
        'Avance deux fois, ajoute cette ligne, puis avance encore deux fois : bot.turn("right")',
      ],
    },
    3: {
      title: 'Le long pont',
      npc: "Quel long pont ! Le nombre entre parenthèses, c'est le nombre de cases d'un coup. Combien jusqu'au drapeau ?",
      hints: [
        'Compte les cases entre le robot et le drapeau.',
        "La deuxième valeur de bot.move, c'est le nombre de cases. Une seule ligne peut avancer de plusieurs cases.",
        'Le drapeau est à 6 cases : bot.move("forward", 6)',
      ],
    },
    4: {
      title: 'Pont et mur',
      npc: "Il manque une case au pont, puis un mur de pierre bloque le chemin ! Bouche l'eau avec une planche et creuse le mur.",
      hints: [
        "Pose la planche, traverse là où il y avait l'eau et avance jusqu'au mur.",
        'bot.place pose un bloc sur la case devant, et bot.dig creuse le bloc devant. Pour boucher l\'eau, mets "down" (en bas) comme endroit.',
        'Après la planche, continue : bot.move("forward", 2), bot.dig(), puis jusqu\'au drapeau !',
      ],
    },
    5: {
      title: 'Pont de planches',
      npc: "Six cases d'eau ! Une boucle for répète « poser une planche, faire un pas ». Combien de fois ?",
      hints: [
        "Compte combien de planches il faut pour traverser. Après la dernière, encore un pas jusqu'au drapeau !",
        "Les lignes indentées sous for i in range(6): se répètent 6 fois. Ce qui vient après la boucle n'est pas indenté.",
        'Change-le en for i in range(6): et ajoute bot.move() tout à la fin, hors de la boucle.',
      ],
    },
    6: {
      title: 'Chemin en zigzag',
      npc: 'Le chemin fait des zigzags comme un escalier ! Une boucle peut contenir plusieurs commandes. Que fait un tour ?',
      hints: [
        'Une case en avant, tourne à droite, une case, tourne à gauche. Ça se répète trois fois.',
        'Les lignes indentées pareil sous for se répètent ensemble, comme un groupe, dans le même ordre.',
        'Le nombre, c\'est 3, et deux lignes de plus dans la boucle : bot.move() et bot.turn("left")',
      ],
    },
    7: {
      title: 'Minerai ou trou ?',
      npc: 'Chaque case a un minerai qui bloque le passage ou un trou. Ça change à chaque lancement : regarde devant et choisis !',
      hints: [
        "Si c'est du minerai, creuse-le ; si c'est un trou, pose une planche ; puis fais un pas. Fais ça pour chaque case.",
        'if exécute les lignes en dessous si la condition est vraie ; sinon, ce sont les lignes sous else. bot.look() te donne le nom du bloc devant.',
        'La ligne sous else: est bot.place("plank", "down"). Mets tout dans for i in range(8): et ajoute un bot.move() de plus à la fin !',
      ],
    },
    8: {
      title: "Jusqu'au mur",
      npc: "La distance jusqu'au mur change à chaque lancement ! Fais avancer le robot jusqu'à ce qu'il voie des briques.",
      hints: [
        'Ne compte pas les cases. Regarde juste si la case devant est en brique.',
        'Les lignes sous while condition: se répètent tant que la condition est vraie. == veut dire égal, != veut dire différent.',
        'Change juste le == : while bot.look() != "brick":',
      ],
    },
    9: {
      title: 'Compter le minerai',
      npc: "Va jusqu'au bout du couloir, creuse le minerai en chemin et dis combien tu en as creusé ! Le nombre change à chaque lancement.",
      hints: [
        "Regarde chaque case ; si c'est du minerai, creuse-le et compte un de plus. À l'arrivée, dis ton total.",
        "Une variable, c'est une boîte qui garde une valeur. n = n + 1 augmente de 1 la valeur dans n.",
        'Dans la boucle, sous if bot.look() == "ore": mets deux lignes, bot.dig() et n = n + 1. Après la boucle : bot.say(n)',
      ],
    },
    10: {
      title: 'Mur arc-en-ciel',
      npc: "Remplis les places transparentes aux couleurs de l'arc-en-ciel ! Mets des couleurs dans la liste, la boucle les prend une par une.",
      hints: [
        "L'ordre : rouge, orange, jaune, vert, bleu. Ajoute d'autres couleurs à la liste.",
        "Une liste garde plusieurs valeurs entre [ ], séparées par des virgules. La ligne for c in colors: met chaque valeur dans c, l'une après l'autre.",
        'Ajoute trois couleurs : colors = ["red", "orange", "yellow", ...]',
      ],
    },
    11: {
      title: 'Trois piliers',
      npc: 'Construis trois piliers identiques de deux blocs ! Écris un pilier une seule fois dans une fonction, puis appelle-la plusieurs fois.',
      hints: [
        'Construis un pilier, puis va de deux cases sur le côté. Fais ça trois fois.',
        "Les lignes indentées sous def pillar(): forment la fonction. Chaque fois que tu écris pillar(), ces lignes s'exécutent.",
        'Une ligne de plus dans la fonction : bot.place("stone", "up"). Pour aller sur le côté : bot.turn("right"), bot.move("forward", 2), bot.turn("left")',
      ],
    },
    12: {
      title: 'Mur de couleurs',
      npc: "Construis un mur continu : 3 rouges, 2 bleus, puis 1 jaune ! Donne des valeurs à la fonction et elle construit autre chose à chaque fois.",
      hints: [
        'Appelle la même fonction trois fois. Seules la couleur et la longueur changent.',
        'block et n, entre les parenthèses après le nom de la fonction, sont des paramètres. Appeler wall("blue", 2) donne block = blue et n = 2.',
        'Après wall("red", 3), appelle-la pareil pour 2 bleus et 1 jaune.',
      ],
    },
  },
};
