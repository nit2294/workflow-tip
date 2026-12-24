import type { ClientModule } from 'claude-code'

// The ⋯ menu's card, drawn on the desktop where it floats above the prompt.
// Rows are clicked with the pointer (a floating card never gets the keys);
// the pick goes to the hooks module, which does the work.
const ITEMS = [
  { pick: 'new', label: 'New tip' },
  { pick: 'close', label: 'Close' },
] as const

// Every row as wide as the longest, so the hover highlight is one even bar.
const WIDTH = Math.max(...ITEMS.map(item => item.label.length))
// Blank rows between two options: room to aim, and they read as two choices.
const GAP = 1
const STEP = GAP + 1

type Local = { hover: number | null }

const TipMenu: ClientModule<null, Local> = (_props, surface) => {
  const { Box, Text } = surface.elements
  const hover = surface.state?.hover ?? null

  surface.onPointer(event => {
    // A press always lands inside the card, so the row alone says which;
    // the blank rows between options pick nothing.
    const isOnOption = event.x >= 0 && event.y >= 0 && event.y % STEP === 0
    const index = event.y / STEP
    const item = isOnOption ? ITEMS[index] : undefined
    if (event.type === 'down' && event.button === 'left' && item !== undefined) {
      surface.post({ pick: item.pick })
      return
    }
    const next = event.type === 'leave' || item === undefined ? null : index
    if (next !== hover) surface.setState({ hover: next })
  })

  return (
    <Box flexDirection="column" gap={GAP}>
      {ITEMS.map((item, row) => (
        <Text key={item.pick} inverse={row === hover}>
          {` ${item.label.padEnd(WIDTH)} `}
        </Text>
      ))}
    </Box>
  )
}

export default TipMenu
