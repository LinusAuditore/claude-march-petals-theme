import { expect, test } from 'claude-code/testing'

const BACKDROP = { plugin: 'march-petals', component: 'Backdrop' } as const
const PROPS = { scene: 'march-petals', plugin: 'march-petals', glass: false } as const

test('desktop draws the wide scene', async $ => {
  const ui = await $.ui.mount({ ...BACKDROP, surface: 'desktop', props: PROPS })
  const svg = await ui.find({ type: 'Svg' })

  expect(svg).toBeDefined()
  expect(String(svg?.props.source)).toContain('viewBox="0 0 1600 1000"')
  await ui.unmount()
})

test('a phone draws the portrait scene', async $ => {
  const ui = await $.ui.mount({ ...BACKDROP, surface: 'mobile', props: PROPS })
  const svg = await ui.find({ type: 'Svg' })

  expect(String(svg?.props.source)).not.toContain('viewBox="0 0 1600 1000"')
  await ui.unmount()
})

test("another plugin's scene is left alone", async $ => {
  const ui = await $.ui.mount({ ...BACKDROP, surface: 'desktop', props: { ...PROPS, scene: 'someone-else' } })

  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  await ui.unmount()
})

test('starting before the app attaches leaves no status line', async ($, on) => {
  const statuses: (string | undefined)[] = []
  on('ui.status', ($, e, next) => {
    statuses.push(e.text)

    return next(e)
  })
  // What the engine answers when no desktop or mobile app is attached yet:
  // the theme stands, with a request id, and draws once one attaches.
  on('theme.set', () => ({
    value: {
      isDrawn: false as const,
      requestId: 'theme-1',
      reason: 'no attached desktop or mobile client draws themes yet; the theme stands and draws when one attaches',
    },
  }))
  on('session.start', () => ({ cwd: '/tmp' }))
  await $.session.start({ cwd: '/tmp', surface: null, isInteractive: false })

  expect(statuses.filter(text => text !== undefined)).toEqual([])
})
