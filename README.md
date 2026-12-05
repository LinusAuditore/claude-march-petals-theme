# March Petals

A theme for the Claude desktop and mobile apps. Four-petal flowers are scattered
along the edges of the backdrop, away from the reading column in the middle.

- Light mode: blue-white flowers with a pink and cyan four-point star.
- Dark mode: crimson flame-shaped petals around a silver ornament.

Each flower drifts round a slow closed loop at a steady pace and leans gently.
Now and then it squashes and stretches like a spring, and the larger ones spin a
quarter turn with a springy overshoot. There are no frosted panels. The app's own
accent, danger, success and warning colours are left as they are; the theme only
tints the surfaces and text.

## Rebuilding the scene

The backdrop SVG is generated, not hand-written:

```bash
node tools/gen-scene.mjs hooks/scene.ts
```

`tools/frost.mjs` and `tools/crimson.mjs` draw the two flowers, `tools/geom.mjs`
offsets Bézier curves so outlines and silver bands are plain fills, and
`tools/gen-scene.mjs` lays the flowers out and writes the motion as CSS keyframes.

## Install

At the prompt of a terminal Claude Code session:

```
/plugin install march-petals --marketplace LinusAuditore/claude-march-petals-theme
```

Answer `y` to add the marketplace, then pick a scope (user is the first).

From a shell:

```bash
claude plugin install march-petals --marketplace LinusAuditore/claude-march-petals-theme
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `LinusAuditore/claude-march-petals-theme`, then Add plugin.

Only one theme draws at a time, so disable any other theme plugin you have on.

## License

BSD-2-Clause. See [LICENSE](LICENSE).
