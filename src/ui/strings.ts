/** Every Korean on-screen sentence lives here (spec §5.3). */
export const S = {
  ui: {
    run: '▶ 실행',
    stop: '■ 멈춤',
    next: '다음 레벨 ▶',
    retry: '다시 하기',
    success: '성공! 로봇이 깃발에 도착했어요.',
    notYet: '아직 깃발에 못 갔어요.',
    edge: '어? 더 가면 떨어져요!',
    wall: '앞이 막혔어요!',
    stopped: '멈췄어요.',
    level: (id: number, title: string) => `레벨 ${id}: ${title}`,
    allDone: '1단계 끝! 다음 레벨은 곧 나와요.',
    noWebgl: '이 기기에서는 3D 화면을 켤 수 없어요. 다른 브라우저나 컴퓨터에서 열어 주세요.',
  },
  err: {
    SyntaxError: '문법이 맞지 않아요. 괄호, 따옴표, 콜론(:), 들여쓰기를 확인해 봐요.',
    IndentationError: '들여쓰기가 맞지 않아요. 줄 앞의 빈칸 수를 맞춰 봐요.',
    NameError: (name: string) => `'${name}'라는 이름은 아직 없어요. 철자를 확인하거나 먼저 만들어 줘요.`,
    TypeError: '명령에 넣은 값의 개수나 종류가 맞지 않아요. 괄호 안을 확인해 봐요.',
    botAttr: (name: string, sug: string | null) =>
      sug ? `bot에는 '${name}' 명령이 없어요. '${sug}'를 말한 건가요?` : `bot에는 '${name}' 명령이 없어요.`,
    attr: (obj: string, name: string) => `${obj}에는 '${name}'가 없어요. 철자를 확인해 봐요.`,
    ZeroDivisionError: '0으로 나눌 수는 없어요.',
    direction: (given: string, sug: string | null) =>
      sug ? `${given}는 없는 방향이에요. '${sug}'를 말한 건가요?` : `${given}는 없는 방향이에요. 'forward'나 'back'을 써 봐요.`,
    side: (given: string, sug: string | null) =>
      sug ? `${given}는 없는 방향이에요. '${sug}'를 말한 건가요?` : `${given}는 없는 방향이에요. 'left'나 'right'를 써 봐요.`,
    steps: (given: string) => `칸 수는 1 이상의 정수로 써 줘요. ${given}는 쓸 수 없어요.`,
    locked: (name: string) => `'${name}' 명령은 아직 배우지 않았어요. 다음 레벨에서 만나요!`,
    tired: '로봇이 지쳤어요! 끝나지 않는 반복이 있나 봐요.',
    load: '파이썬을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.',
    other: (type: string) => `코드를 실행하다가 문제가 생겼어요. (${type})`,
  },
};
