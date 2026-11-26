/**
 * The header search's field look (owner decision 2026-11-27): a white glass
 * edge over a translucent fill with a soft shadow, instead of a flat grey
 * border. Shared so list searches, toolbar buttons and form fields match it.
 */
export const GLASS_FIELD =
  "border-white/70 bg-glass/45 backdrop-blur-md dark:border-white/15 dark:bg-glass/[0.06]";

/**
 * A faint outer hairline. The glass border is white, so on a white card a
 * field's top edge would vanish without it.
 */
export const GLASS_EDGE = "ring-1 ring-foreground/10 dark:ring-white/10";

/** The resting shadow, for a field standing alone (a group carries one shadow for all its parts). */
export const GLASS_FIELD_SHADOW = "shadow-field dark:shadow-none";

/** Focus ring and brighter fill for a text field in the glass look. */
export const GLASS_FIELD_FOCUS =
  "focus-visible:border-white focus-visible:bg-glass/75 focus-visible:ring-4 focus-visible:ring-primary/15 focus-visible:ring-offset-0 dark:focus-visible:border-white/30 dark:focus-visible:bg-glass/10 dark:focus-visible:ring-primary/25";

/** Hover and open state for a button in the glass look. */
export const GLASS_BUTTON =
  "hover:bg-glass/75 data-[state=open]:bg-glass/75 dark:hover:bg-glass/10 dark:data-[state=open]:bg-glass/10";

/** A standalone text field or list control in the glass look, corners matched to tables. */
export const GLASS_CONTROL = `rounded-lg ${GLASS_FIELD} ${GLASS_FIELD_SHADOW} ${GLASS_EDGE}`;
