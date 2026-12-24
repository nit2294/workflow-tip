import type { On, SessionMessage } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

// The band above the prompt, as the engine asks the mod to draw it.
const BAND = {
  plugin: 'workflow-tip',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 6,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 5 },
    view: {},
  },
} as const

// The room beside the prompt, where the desktop floats the open menu.
const BESIDE = {
  plugin: 'workflow-tip',
  component: 'BesidePrompt',
  props: { maxColumns: 20, floatRows: 12, floatColumns: 80, isWorking: false, view: {} },
} as const

// A short chat where the person had to repeat themselves.
const CHAT: SessionMessage[] = [
  { role: 'user', text: 'make the save button blue', toolUses: [] },
  {
    role: 'assistant',
    text: 'Done.',
    toolUses: [
      { tool_use_id: 't1', tool: 'Edit', input: { file_path: '/app/Save.tsx' } },
    ],
  },
  {
    role: 'user',
    text: 'make the save button blue again, you missed the dark theme',
    toolUses: [],
  },
]

const REPLY =
  'Put "buttons follow both themes" in CLAUDE.md so Claude checks dark mode without being asked.'

const USAGE = {
  input_tokens: 10,
  output_tokens: 10,
  cache_read_input_tokens: 0,
  cache_creation_input_tokens: 0,
}

const MAIN_TURN = {
  answer: 'Done.',
  durationMs: 1000,
  isAborted: false,
  turnId: 'turn',
  reason: 'answer',
  category: null,
  explanation: null,
} as const

// The engine beneath the mod: each hook here stands for it. The model call is
// faked, so the tests spend no quota; `asked` records every prompt it got.
function world(on: On, reply: string, chat: SessionMessage[] = CHAT) {
  const asked: string[] = []
  const clock = mock.clock(on)
  on('command.register', () => ({ value: { command: 'tip' } }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>engine</Text>
  })
  on('ui.toast', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.messages', () => ({ value: chat }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('model.complete', (_, e) => {
    asked.push(e.prompt)

    return { value: { isAnswered: true, text: reply, usage: USAGE } }
  })

  return { asked, clock }
}

test('a tip drawn from the chat shows above the prompt, on every surface', async ($, on) => {
  const { asked, clock } = world(on, `TIP: ${REPLY}`)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(3000)

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: /CLAUDE\.md/ }))?.text).toBe(REPLY)
    await ui.unmount()
  }
  expect(asked.length).toBe(1)
  expect(asked[0]).toContain('you missed the dark theme')
})

// What Haiku once sent in place of NONE, shown in the bar as if it were a tip.
const EXCUSE =
  "The digest shows only a question about sharing a widget, with no repeated requests, corrections, or waits, so there's no clear habit to coach on yet."

for (const reply of [EXCUSE, `TIP: ${EXCUSE}`, 'TIP: NONE', `NONE\n\n${EXCUSE}`]) {
  test(`an excuse is never shown as a tip: ${reply.slice(0, 16)}`, async ($, on) => {
    const { asked, clock } = world(on, reply)
    await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
    await clock.advance(3000)
    expect(asked.length).toBe(1)

    const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
    expect(await ui.find({ type: 'Text', text: /^Tip$/ })).toBeUndefined()
    await ui.unmount()
  })
}

test('one message is too little chat to ask for a tip', async ($, on) => {
  const { asked, clock } = world(on, `TIP: ${REPLY}`, CHAT.slice(0, 2))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(3000)
  expect(asked.length).toBe(0)
})

test('no tip worth giving leaves the band empty', async ($, on) => {
  const { clock } = world(on, 'NONE')
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(3000)

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^Tip$/ })).toBeUndefined()
  await ui.unmount()
})

test('after a NONE, the next try waits five of your turns', async ($, on) => {
  const { asked, clock } = world(on, 'NONE')
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(3000)
  expect(asked.length).toBe(1)

  for (let turn = 1; turn <= 4; turn += 1) {
    await $.turn.complete(MAIN_TURN)
    await clock.advance(3000)
  }
  expect(asked.length).toBe(1)

  await $.turn.complete(MAIN_TURN)
  await clock.advance(3000)
  expect(asked.length).toBe(2)
})

test('a subagent finishing asks for no tip', async ($, on) => {
  const { asked, clock } = world(on, `TIP: ${REPLY}`)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(3000)

  for (let turn = 1; turn <= 6; turn += 1) {
    await $.turn.complete({ ...MAIN_TURN, agentId: 'helper' })
    await clock.advance(3000)
  }
  expect(asked.length).toBe(1)
})

test('on the desktop, ⋯ floats a card above the bar and the bar keeps its height', async ($, on) => {
  const { clock } = world(on, `TIP: ${REPLY}`)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(3000)

  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const beside = await $.ui.mount({ ...BESIDE, surface: 'desktop' })
  expect((await band.find({ type: 'Button', key: 'menu' }))?.text).toBe('⋯')
  expect(await beside.find({ type: 'Client', key: 'tip-menu' })).toBeUndefined()

  await band.press({ key: 'menu' })
  expect(await beside.find({ type: 'Client', key: 'tip-menu' })).toBeDefined()
  expect(await beside.find({ type: 'Text', text: /New tip/, in: 'tip-menu' })).toBeDefined()
  expect(await beside.find({ type: 'Text', text: /Close/, in: 'tip-menu' })).toBeDefined()
  // Nothing new in the bar itself: the tip stays, no extra rows.
  expect(await band.find({ type: 'Button', key: 'new' })).toBeUndefined()
  expect((await band.find({ type: 'Text', text: /CLAUDE\.md/ }))?.text).toBe(REPLY)

  // ⋯ again folds it away.
  await band.press({ key: 'menu' })
  expect(await beside.find({ type: 'Client', key: 'tip-menu' })).toBeUndefined()
  await beside.unmount()
  await band.unmount()
})

test('New tip on the desktop card asks once more and folds the card', async ($, on) => {
  const { asked, clock } = world(on, `TIP: ${REPLY}`)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(3000)

  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const beside = await $.ui.mount({ ...BESIDE, surface: 'desktop' })
  await band.press({ key: 'menu' })
  // The blank row between the two options picks nothing.
  await beside.pointer({ type: 'down', x: 2, y: 1, button: 'left' })
  expect(await beside.find({ type: 'Client', key: 'tip-menu' })).toBeDefined()
  await beside.pointer({ type: 'down', x: 2, y: 0, button: 'left' })
  expect(await beside.find({ type: 'Client', key: 'tip-menu' })).toBeUndefined()
  await clock.advance(3000)
  await clock.advance(3000)
  expect(asked.length).toBe(2)
  await beside.unmount()
  await band.unmount()
})

test('Close on the desktop card takes the bar away and /tip brings it back', async ($, on) => {
  const { asked, clock } = world(on, `TIP: ${REPLY}`)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(3000)

  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const beside = await $.ui.mount({ ...BESIDE, surface: 'desktop' })
  await band.press({ key: 'menu' })
  await beside.pointer({ type: 'down', x: 2, y: 2, button: 'left' })
  expect(await band.find({ type: 'Text', text: /^Tip$/ })).toBeUndefined()
  expect(await beside.find({ type: 'Client', key: 'tip-menu' })).toBeUndefined()

  await $.command.run({
    command: 'tip',
    args: '',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })
  await clock.advance(3000)
  expect(await band.find({ type: 'Text', text: /^Tip$/ })).toBeDefined()
  expect(await beside.find({ type: 'Client', key: 'tip-menu' })).toBeUndefined()
  expect(asked.length).toBe(2)
  await beside.unmount()
  await band.unmount()
})

test('in the terminal, the open menu takes the tip\'s place in the same row', async ($, on) => {
  const { asked, clock } = world(on, `TIP: ${REPLY}`)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(3000)

  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const beside = await $.ui.mount({ ...BESIDE, surface: 'terminal' })
  await band.press({ key: 'menu' })
  expect((await band.find({ type: 'Button', key: 'new' }))?.text).toBe('New tip')
  expect((await band.find({ type: 'Button', key: 'close' }))?.text).toBe('Close')
  expect(await band.find({ type: 'Text', text: /CLAUDE\.md/ })).toBeUndefined()
  expect(await beside.find({ type: 'Client', key: 'tip-menu' })).toBeUndefined()

  await band.press({ key: 'new' })
  expect(await band.find({ type: 'Button', key: 'new' })).toBeUndefined()
  await clock.advance(3000)
  await clock.advance(3000)
  expect(asked.length).toBe(2)

  await band.press({ key: 'menu' })
  await band.press({ key: 'close' })
  expect(await band.find({ type: 'Text', text: /^Tip$/ })).toBeUndefined()
  await beside.unmount()
  await band.unmount()
})
