import type { Strings } from '../strings';

export const en: Strings = {
  ui: {
    language: 'Language',
    run: '▶ Run',
    stop: '■ Stop',
    next: 'Next level ▶',
    success: 'You did it! Goal complete.',
    notYet: 'Not at the flag yet. Count how many more squares to go.',
    unbuilt: "The build isn't finished yet. Look at the see-through blocks again.",
    wrongSay: "The robot didn't say the right answer. Think about what it should say.",
    passed: 'You went past the flag! Try fewer squares.',
    water: 'Water ahead! Stop there or turn.',
    edge: 'One more step would leave the map!',
    hole: 'A deep hole ahead! Fill it with a block.',
    placeFull: "There is already a block there, so you can't place one.",
    placeNone: "You don't have that block! You can only place blocks you carry.",
    digEmpty: 'Nothing to dig there. That spot is empty.',
    digHard: 'This block is too hard to dig!',
    outside: 'That spot is outside the map!',
    wall: 'That block is too high to climb!',
    stopped: 'Stopped.',
    empty: 'The code box is empty. Write a command that starts with bot.',
    npcSuccess: 'Nice work! Ready for the next level?',
    npcAllDone: 'You beat every level! Amazing!',
    level: (id: number, title: string) => `Level ${id}: ${title}`,
    allDone: 'You cleared every level! New levels are on the way.',
    noWebgl: "This device can't show the 3D view. Try another browser or computer.",
  },
  err: {
    SyntaxError: 'Python can\'t read this line. Check the brackets (), quotes "", commas (,), colons (:) and indentation.',
    IndentationError: "The indentation doesn't line up. Lines in the same block need the same number of spaces in front.",
    NameError: (name: string) => `Unknown name: ${name}. Check the spelling, and put text inside quotes ("").`,
    noBotPrefix: (example: string) => `Put bot. in front of commands. Example: ${example}`,
    botCase: 'Write bot in lowercase. Example: bot.move("forward")',
    TypeError: "The number or kind of values doesn't fit. Check what's inside the brackets.",
    botArgs: {
      move: 'bot.move takes a direction and a number of squares, two values at most. Example: bot.move("forward", 6)',
      turn: "bot.turn takes one value: 'left' or 'right'. Example: bot.turn(\"right\")",
      say: 'bot.say takes one piece of text. Example: bot.say("Hello")',
      place: 'bot.place takes a block name and a place; the place is optional. Example: bot.place("plank", "down")',
      dig: 'bot.dig takes one place, and it is optional. Example: bot.dig("up")',
      look: 'bot.look takes one place, and it is optional. Example: bot.look("down")',
      count: 'bot.count takes one block name. Example: bot.count("plank")',
    },
    botAttr: (name: string, sug: string | null) =>
      sug ? `No such command: bot.${name}. Did you mean bot.${sug}?` : `No such command: bot.${name}. bot's commands: move, turn, say, place, dig, look, count.`,
    turnWord: (side: string) => `To turn, write bot.turn("${side}"). bot.move only takes 'forward' or 'back'.`,
    attr: (obj: string, name: string) => `${obj} has no ${name}. Check the spelling.`,
    ZeroDivisionError: "You can't divide by 0.",
    direction: (given: string, sug: string | null) =>
      sug ? `Unknown direction: ${given}. Did you mean '${sug}'?` : `Unknown direction: ${given}. Use 'forward' or 'back'.`,
    side: (given: string, sug: string | null) =>
      sug ? `Unknown direction: ${given}. Did you mean '${sug}'?` : `Unknown direction: ${given}. Use 'left' or 'right'.`,
    where: (given: string, sug: string | null) =>
      sug ? `Unknown place: ${given}. Did you mean '${sug}'?` : `Unknown place: ${given}. Use 'forward' (the square ahead), 'up' (above that square) or 'down' (below that square).`,
    block: (given: string, sug: string | null) =>
      sug ? `Unknown block: ${given}. Did you mean '${sug}'?` : `Unknown block: ${given}. Write block names in quotes. Example: bot.place("plank")`,
    directionNum: (given: string) => `The direction goes first: 'forward' or 'back'. Put the number second, like bot.move("forward", ${given}).`,
    steps: (given: string) => `Write the number of squares without quotes, 1 or more. Example: bot.move("forward", 6) (you wrote: ${given})`,
    locked: (name: string) => `You can't use this command in this level yet: bot.${name}`,
    tired: 'The robot is worn out! Maybe a loop never ends.',
    tooMany: 'More than 2,000 steps! Robot commands and print count together, up to 2,000. Check for a loop that never ends.',
    input: "input() doesn't work here. Write the value straight into your code.",
    strNum: "You can't add text and a number directly. Use str(number) or an f-string.",
    IndexError: "That position isn't in the list. Positions start at 0.",
    KeyError: "That key isn't in the dictionary.",
    ValueError: "That value doesn't fit. Check what you put in the brackets.",
    intConv: 'This text can\'t become a number. int() only takes text made of digits, like "12".',
    ImportError: "That module isn't available in this game. You can use math, random and time.",
    sliceStep: "This Python can't slice with steps like [::-1] yet. Try a loop instead.",
    NotImplementedError: "This Python can't do that yet.",
    recursion: 'A function keeps calling itself forever. Add a condition that stops it.',
    load: "Couldn't load Python. Check your internet connection and reload the page.",
    other: (type: string) => `Something went wrong while running your code. (${type})`,
  },
  levels: {
    1: {
      title: 'First Steps',
      npc: "The flag is right in front of the robot! Change 'back' to 'forward'?",
      hints: [
        'The flag is on the side the robot is facing. Just one square!',
        "The word in bot.move's brackets is the direction: forward goes ahead, back goes behind.",
        'Try this: bot.move("forward")',
      ],
    },
    2: {
      title: 'The Bend',
      npc: 'The path turns right. Walk to the corner, then turn with bot.turn("right")!',
      hints: [
        "It's two squares to the corner, then two more to the flag after you turn.",
        'Commands run one line at a time, from the top. Go, turn, then go again.',
        'Move forward twice, add this line, then move twice more: bot.turn("right")',
      ],
    },
    3: {
      title: 'Long Bridge',
      npc: 'What a long bridge! The number in the brackets is how many squares to go at once. How far is the flag?',
      hints: [
        'Count the squares between the robot and the flag.',
        'The second value in bot.move is the number of squares. One line can go many squares.',
        'The flag is 6 squares away: bot.move("forward", 6)',
      ],
    },
    4: {
      title: 'Bridge and Wall',
      npc: 'The bridge has a gap, and a stone wall blocks the way after it! Fill the water with a plank, then dig through the wall.',
      hints: [
        'Place the plank, cross where the water was, and walk up to the wall.',
        'bot.place puts a block in the square in front, and bot.dig digs out the block in front. To fill water, use "down" as the place.',
        'After the plank, keep going: bot.move("forward", 2), bot.dig(), then on to the flag!',
      ],
    },
    5: {
      title: 'Plank Bridge',
      npc: 'Six squares of water! A for loop repeats placing a plank and taking a step. How many times?',
      hints: [
        'Count how many planks it takes to cross. After the last one, one more step to the flag!',
        'Indented lines under for i in range(6): repeat 6 times. What comes after the loop is not indented.',
        'Change it to for i in range(6): and add bot.move() at the very end, outside the loop.',
      ],
    },
    6: {
      title: 'Zigzag Path',
      npc: 'The path zigzags like stairs! A loop can hold several commands. What should one round do?',
      hints: [
        'One square forward, turn right, one square, turn left. That happens three times.',
        'Lines indented the same under for repeat together as one group, in the same order.',
        'The number is 3, and two more lines go inside the loop: bot.move() and bot.turn("left")',
      ],
    },
    7: {
      title: 'Ore or Hole?',
      npc: 'Every square has an ore block in the way or a hole in the floor. It changes each run, so look ahead and pick what to do!',
      hints: [
        "If it's ore, dig it; if it's a hole, place a plank; then take a step. Do that for every square.",
        'if runs the lines under it when the condition is true; otherwise the lines under else run. bot.look() tells you the name of the block in front.',
        'The line under else: is bot.place("plank", "down"). Put it all inside for i in range(8): and add one more bot.move() at the end!',
      ],
    },
    8: {
      title: 'All the Way to the Wall',
      npc: 'The wall is a different distance away every run! Make the robot keep going until it sees bricks.',
      hints: [
        "Don't count squares. Just check whether the square in front is brick.",
        'Lines under while condition: repeat as long as the condition is true. == means equal, != means not equal.',
        'Change just the ==: while bot.look() != "brick":',
      ],
    },
    9: {
      title: 'Counting Ore',
      npc: 'Walk to the end of the hall, dig the ore on the way, and say how many you dug! The number changes every run.',
      hints: [
        "Look at each square; if it's ore, dig it and count one more. At the end, say your count.",
        'A variable is a box that holds a value. n = n + 1 makes the value in n one bigger.',
        'Inside the loop, under if bot.look() == "ore": put two lines, bot.dig() and n = n + 1. After the loop: bot.say(n)',
      ],
    },
    10: {
      title: 'Rainbow Wall',
      npc: 'Fill the see-through spots with rainbow blocks! Put colour names in the list and the loop takes them out one by one.',
      hints: [
        'The order is red, orange, yellow, green, blue. Add more colours to the list.',
        'A list holds several values inside [ ], separated by commas. The line for c in colors: puts each value into c in turn.',
        'Add three more colours: colors = ["red", "orange", "yellow", ...]',
      ],
    },
    11: {
      title: 'Three Pillars',
      npc: 'Build three identical pillars, two blocks tall! Write one pillar once, in a function, then call it again and again.',
      hints: [
        'Build one pillar, then move two squares to the side. Do that three times.',
        'The indented lines under def pillar(): are the function. Every time you write pillar(), those lines run.',
        'One more line in the function: bot.place("stone", "up"). To move sideways: bot.turn("right"), bot.move("forward", 2), bot.turn("left")',
      ],
    },
    12: {
      title: 'Colour Wall',
      npc: 'Build one long wall: 3 red, 2 blue, then 1 yellow! Give the function values and it builds something different each time.',
      hints: [
        'Call the same function three times. Only the colour and the length change.',
        'block and n in the brackets after the function name are parameters. Calling wall("blue", 2) makes block blue and n 2.',
        'After wall("red", 3), call it the same way for 2 blue and 1 yellow.',
      ],
    },
  },
};
