/**
 * How far a mark fades while a sibling is hovered. One value, so a doughnut slice, a distribution
 * segment, a composition bar and a legend row all de-emphasize the same way. A legend's hidden
 * state is a different thing — a toggled-off swatch goes gray (`bg-fg4`), it does not fade.
 */
export const BLUR_OPACITY = 0.35;
