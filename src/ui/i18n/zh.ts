import type { Strings } from '../strings';

/** Simplified Chinese. */
export const zh: Strings = {
  ui: {
    language: '语言',
    run: '▶ 运行',
    stop: '■ 停止',
    hint: '提示',
    next: '下一关 ▶',
    success: '成功！完成目标了。',
    notYet: '还没到旗子哦。看看机器人停在了哪里。',
    unbuilt: '还没建完哦。再看看半透明方块的位置。',
    wrongSay: '机器人没有说出正确的答案。想一想它该说什么。',
    passed: '走过旗子啦！让机器人停在旗子上。',
    water: '前面是水！在那里停下，或者转个方向。',
    edge: '再走就出地图啦！',
    hole: '前面是个深坑！在那里停下，或者转个方向。',
    waterPlace: (b: string) => `前面是水！放一个方块把它填上吧。例如：bot.place("${b}", "down")`,
    holePlace: (b: string) => `前面是个深坑！放一个方块把它填上吧。例如：bot.place("${b}", "down")`,
    placeFull: '那里已经有方块了，放不下。',
    placeNone: '你没有这个方块！只能放背包里有的方块。',
    digEmpty: '那里没有可以挖的方块，是空的。',
    digHard: '这个方块太硬了，挖不动！',
    outside: '那个位置在地图外面！',
    wall: '方块太高，爬不上去！',
    stopped: '已停止。',
    empty: '代码框是空的。写一条以 bot. 开头的命令吧。',
    npcSuccess: '做得好！去下一关吧？',
    npcAllDone: '你通过了所有关卡！太棒了！',
    level: (id: number, title: string) => `第 ${id} 关：${title}`,
    allDone: '所有关卡都通过啦！新关卡正在准备中。',
    noWebgl: '这台设备无法显示 3D 画面。请换个浏览器或电脑试试。',
  },
  err: {
    SyntaxError: '这行写法不对。检查括号 ()、引号 ""、逗号 (,)、冒号 (:) 和缩进。',
    IndentationError: '缩进没对齐。同一块里的每一行，前面的空格数要一样。',
    NameError: (name: string) => `不认识的名字：${name}。检查拼写；如果是文字，要用引号("")括起来。`,
    noBotPrefix: (example: string) => `命令前面要加 bot.。例如：${example}`,
    botCase: 'bot 要用小写。例如：bot.move("forward")',
    TypeError: '值的个数或类型不对。检查括号里的内容。',
    botArgs: {
      move: 'bot.move 最多放两个值：方向和格数。例如：bot.move("forward", 6)',
      turn: "bot.turn 里放一个值：'left' 或 'right'。例如：bot.turn(\"right\")",
      say: 'bot.say 里放一段要说的文字。例如：bot.say("你好")',
      place: 'bot.place 里放方块名字和位置，位置可以不写。例如：bot.place("plank", "down")',
      dig: 'bot.dig 里放一个位置，也可以不写。例如：bot.dig("up")',
      look: 'bot.look 里放一个位置，也可以不写。例如：bot.look("down")',
      count: 'bot.count 里放一个方块名字。例如：bot.count("plank")',
    },
    botAttr: (name: string, sug: string | null) =>
      sug ? `没有这个命令：bot.${name}。你是想用 bot.${sug} 吗？` : `没有这个命令：bot.${name}。bot 的命令：move、turn、say、place、dig、look、count。`,
    turnWord: (side: string) => `转身要写 bot.turn("${side}")。bot.move 里只能放 'forward'(前) 或 'back'(后)。`,
    attr: (obj: string, name: string) => `${obj} 没有 ${name}。检查一下拼写。`,
    ZeroDivisionError: '不能除以 0。',
    direction: (given: string, sug: string | null) =>
      sug ? `不认识的方向：${given}。你是想写 '${sug}' 吗？` : `不认识的方向：${given}。请用 'forward'(前) 或 'back'(后)。`,
    side: (given: string, sug: string | null) =>
      sug ? `不认识的方向：${given}。你是想写 '${sug}' 吗？` : `不认识的方向：${given}。请用 'left'(左) 或 'right'(右)。`,
    where: (given: string, sug: string | null) =>
      sug ? `不认识的位置：${given}。你是想写 '${sug}' 吗？` : `不认识的位置：${given}。请用 'forward'(前面一格)、'up'(前面一格的上方) 或 'down'(前面一格的下方)。`,
    block: (given: string, sug: string | null) =>
      sug ? `不认识的方块：${given}。你是想写 '${sug}' 吗？` : `不认识的方块：${given}。方块名字要放在引号里。例如：bot.place("plank")`,
    directionNum: (given: string) => `方向的位置要写 'forward' 或 'back'。格数放在第二个，像 bot.move("forward", ${given}) 这样。`,
    steps: (given: string) => `格数要写成不带引号、大于等于 1 的数字。例如：bot.move("forward", 6)（现在的值：${given}）`,
    locked: (name: string) => `这一关还不能用这个命令：bot.${name}`,
    tired: '机器人累坏了！可能有一个永远不会结束的循环。',
    tooMany: '执行超过了 2,000 次！机器人命令和 print 加起来最多 2,000 次。看看有没有停不下来的循环。',
    input: 'input() 在这里不能用。把值直接写进代码里吧。',
    strNum: '文字和数字不能直接相加。用 str(数字) 或 f-string。',
    IndexError: '列表里没有这个位置。位置从 0 开始。',
    KeyError: '字典里没有这个键。',
    ValueError: '这个值不合适。检查括号里放的值。',
    intConv: '这段文字不能变成数字。int() 里只能放像 "12" 这样由数字组成的文字。',
    ImportError: '这个游戏里不能用这个模块。可以用 math、random 和 time。',
    sliceStep: '这个 Python 还不支持 [::-1] 这样的跳步切片。试试用循环。',
    NotImplementedError: '这个 Python 还做不到这个功能。',
    recursion: '函数一直在调用自己，停不下来。加一个让它停下的条件。',
    load: '无法加载 Python。检查网络连接后刷新页面。',
    other: (type: string) => `运行代码时出了问题。(${type})`,
  },
  levels: {
    1: {
      title: '第一步',
      npc: "旗子就在机器人正前方！把 'back'(后) 改成 'forward'(前) 试试？",
      hints: [
        '旗子就在机器人面朝的方向。只要走一格！',
        'bot.move 括号里的词就是方向：forward 是前，back 是后！',
        '这样写试试：bot.move("forward")',
      ],
    },
    2: {
      title: '转弯的路',
      npc: '路向右拐了。走到拐角，再用 bot.turn("right") 转身吧！',
      hints: [
        '到拐角要走两格，转身后再走两格就到旗子。',
        '命令从上到下一行一行执行。走、转身，再走。',
        '先向前走两次，加上这一行，再走两次：bot.turn("right")',
      ],
    },
    3: {
      title: '长长的桥',
      npc: '好长的桥！括号里的数字就是一次走的格数。到旗子要几格呢？',
      hints: [
        '数一数机器人和旗子之间有几格。',
        'bot.move 的第二个值是格数。一行就能走好多格。',
        '到旗子有 6 格：bot.move("forward", 6)',
      ],
    },
    4: {
      title: '桥和墙',
      npc: '桥断了一格，后面还有一堵石墙挡路！用木板填上水，再把墙挖开走过去。',
      hints: [
        '放好木板，走过原来是水的那一格，一直走到墙跟前。',
        'bot.place 在前面一格放方块，bot.dig 挖掉前面一格的方块。要填水的话，位置写 "down"（下）。',
        '放完木板接着写这三行：bot.move("forward", 2), bot.dig(), bot.move("forward", 2)',
      ],
    },
    5: {
      title: '木板桥',
      npc: '水有六格那么长！for 循环可以把放木板和走一步重复好多次。要重复几次呢？',
      hints: [
        '数一数过河要几块木板。放完最后一块后，再走一步到旗子！',
        'for i in range(6): 下面缩进的行会重复 6 次。循环结束后要做的事不缩进。',
        '这样改：for i in range(6):，再在循环外面的最后加上 bot.move()',
      ],
    },
    6: {
      title: '之字形小路',
      npc: '小路像楼梯一样拐来拐去！循环里可以放好几条命令。每一轮要做什么呢？',
      hints: [
        '向前一格，右转走一格，再左转。这样重复三次。',
        'for 下面缩进相同的行会作为一组，按同样的顺序一起重复。',
        '次数是 3，循环里再加两行：bot.move() 和 bot.turn("left")',
      ],
    },
    7: {
      title: '矿石还是坑？',
      npc: '每一格不是有矿石挡路，就是地上有个坑。每次运行都会变，所以先看前面再决定做什么！砖块台阶别挖，直接走上去。',
      hints: [
        '是矿石就挖掉，不是就放木板，然后走一格。每一格都这样做。',
        'if bot.look() == "ore": 是在问“前面一格是矿石吗？”。是的话执行 if 正下方的行，不是就执行 else: 下面的行。',
        '和 if 对齐写一行 else:，在它下面放这一行：bot.place("plank", "down")。循环后面的 bot.move() 是走上旗子的最后一步。',
      ],
    },
    8: {
      title: '一直走到墙',
      npc: '到墙的距离每次运行都不一样！墙很矮，不停下来就会翻过去。让机器人看见砖块就停下。',
      hints: [
        '不用数格子，只要看前面一格是不是砖块。',
        'while 条件: 下面的行会在条件成立时一直重复。== 表示“相等”，!= 表示“不相等”。',
        '只要改掉 ==：while bot.look() != "brick":',
      ],
    },
    9: {
      title: '数矿石',
      npc: '一边走到走廊尽头一边挖矿石，然后说出挖了几个！矿石的数量每次运行都不一样。',
      hints: [
        '每一格先看前面，是矿石就挖掉，并且数一个。到终点后说出数到的数。',
        '变量就像装值的盒子。n = n + 1 会让 n 里的值加 1。',
        '在循环里 bot.dig() 的正下方，用同样的缩进加一行：n = n + 1',
      ],
    },
    10: {
      title: '彩虹墙',
      npc: '在半透明的位置放上彩虹色的方块！把颜色名放进列表，循环会一个一个拿出来用。',
      hints: [
        '顺序是红、橙、黄、绿、蓝。往列表里多放几种颜色。',
        '列表就是在 [ ] 里用逗号隔开的好几个值。for c in colors: 会把值一个一个放进 c 来重复。',
        '再加三种颜色：colors = ["red", "orange", "yellow", ...]',
      ],
    },
    11: {
      title: '三根柱子',
      npc: '在路右边的半透明位置立三根一样的柱子！立柱子的方法已经写在函数里了。哪里要柱子，就在哪里调用它。',
      hints: [
        '沿着路走，每当柱子的位置在机器人右边时就调用函数。路中间会向左拐一次。',
        'def pillar(): 下面缩进的行就是函数。每次写 pillar() 调用它，这些行都会执行。bot.place("stone", "up") 会把石头放在前面一格的正上方。',
        '在 pillar() 后面接着写：bot.move("forward", 3), pillar(), bot.turn("left"), bot.move("forward", 2), pillar()',
      ],
    },
    12: {
      title: '彩色的桥',
      npc: '在半透明的位置用红色 3 格、蓝色 2 格、黄色 1 格搭一座桥！给函数传不同的值，每次调用就能造出不同的样子。',
      hints: [
        '调用同一个函数三次就行。每次只有颜色和格数不一样。桥拐弯的地方要转身。',
        '函数名后面括号里的 block 和 n 是参数。调用 bridge("blue", 2) 时，block 就是 blue，n 就是 2。',
        '在 bridge("red", 3) 后面：bot.turn("right"), bridge("blue", 2), bot.turn("left"), bridge("yellow", 1)',
      ],
    },
  },
};
