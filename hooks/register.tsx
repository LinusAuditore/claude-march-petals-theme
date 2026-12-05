import type { Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { SCENE_TALL, SCENE_WIDE } from './scene'

// Frost by day: blue-white paper with a faint cool tint.
// Crimson by night: near-black with a red undertone.
// No roles: accent, danger, success, warning and pro stay the app's own, so
// highlights, buttons and status colors look as they do without the theme.
const { theme, problems } = makeColors({
  label: 'March Petals',
  light: {
    gray: {
      anchors: {
        'surface-0': '#eef2f8',
        'surface-1': '#f4f7fb',
        'surface-2': '#fafcfe',
        'surface-3': '#fafcfe',
        'text-primary': '#1a2233',
        'text-secondary': '#3c485d',
        'text-muted': '#55627a',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#140d0f',
        'surface-1': '#1b1214',
        'surface-2': '#22171a',
        'surface-3': '#291c1f',
        'text-primary': '#f3e8e9',
        'text-secondary': '#d6c4c6',
        'text-muted': '#b09c9f',
      },
    },
  },
})

const SCENE_NAME = 'march-petals'

const LOOK: ThemeSetArgs = {
  colors: theme,
  // No frosted glass: panels keep their own solid surfaces.
  backdrop: { scene: SCENE_NAME, glass: false },
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }
    const set = await $.theme.set(LOOK)

    // Set before the app attaches, the theme stands and draws once it does
    // (isDrawn false, with a requestId): nothing to report, and no status line
    // left pinned after it draws. Only a theme that will not draw is noted, in
    // the debug log.
    $.ui.status(undefined)

    if (!set.isDrawn && set.requestId === undefined) {
      $.ui.log(`march-petals: ${set.reason}`, { to: 'debug' })
    }

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.scene !== SCENE_NAME) {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)

    // A phone gets a portrait layout so the flowers stay at its edges.
    return (
      <Svg
        source={e.surface === 'mobile' ? SCENE_TALL : SCENE_WIDE}
        alt="Four-petal flowers scattered at the edges, each now and then bouncing softly"
      />
    )
  })
}
