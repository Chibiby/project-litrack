# Shadows

LITRACK uses one shadow system: natural shadows. Source: UX Movement, "The Art
of User Interface Drop Shadows" (2022).

## The rule

A real object casts two shadows, so every drop shadow has two layers:

1. **Core shadow**: dark and tight to the edge. About 1px down, 2 to 4px blur,
   about 10% opacity.
2. **Cast shadow**: lighter, larger and further down. About 6px down, 12px
   blur, about 8% opacity at the default level.

One layer with a big blur and high opacity looks fuzzy and fake. Do not use it.

The default is `0 1px 3px rgb(0 0 0 / 0.1), 0 6px 12px rgb(0 0 0 / 0.08)`.

## The scale

`src/app/globals.css` defines it once. Higher levels keep the same core and
grow only the cast.

| Token        | Tailwind                                 | Use                                   |
|--------------|------------------------------------------|---------------------------------------|
| `--shadow-1` | `shadow-xs`, `shadow-sm`, `shadow-pressed` | Small controls, a pressed card        |
| `--shadow-2` | `shadow`, `shadow-card`, `shadow-control`  | Default: cards, buttons, tiles        |
| `--shadow-3` | `shadow-md`, `shadow-raised`               | Raised cards, hover states            |
| `--shadow-4` | `shadow-lg`, `shadow-glass`, `shadow-lift` | Menus, popovers, the floating rails   |
| `--shadow-5` | `shadow-xl`, `shadow-2xl`, `shadow-float`  | Dialogs, sheets                       |

Dark mode uses the same two layers at about three times the opacity, because
black on a dark page barely shows.

## Rules for new code

- Use a Tailwind shadow class or a `--shadow-N` token. Never write a raw
  `box-shadow` or `shadow-[...]` value.
- If a surface needs a tint (the violet sign-in card), keep both layers and
  tint both.
- An inner top highlight (`inset 0 1px 0 ...`) is a light edge, not a drop
  shadow. Add it after the token, as `--shadow-control` does.
- Leave room for the cast shadow. A scroll area or `overflow: hidden` parent
  clips it, so put padding inside the clipping box, not outside it.
