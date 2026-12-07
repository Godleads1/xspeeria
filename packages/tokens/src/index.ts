/**
 * SEMANTIC tier — the only tier product applications may consume.
 *
 * Source of truth: `docs/09-ui-ux/DESIGN_SYSTEM.md`, human-approved 2026-08-22, as amended
 * by DEC-006 (brand primary `#001A6E`, human-approved 2026-10-16).
 * Primitives are intentionally not re-exported from this entry point.
 *
 * Architecture: PRIMITIVE -> SEMANTIC -> COMPONENT.
 */

import { palette, radii, scale } from './primitives';

export const color = {
  bg: {
    /** Primary application canvas. */
    canvas: palette.white,
    /**
     * Supporting/sunken surface ONLY: grouped lists, table headers, read-only recaps,
     * empty states. 1.05:1 against the canvas, so it can never be the sole separator —
     * always pair it with a border, spacing or elevation.
     */
    sunken: palette.blueTintedGrey50,
    /**
     * Dark hero surface (Figma Home card `#191919`, DEC-008). Only `text.onFill` goes on
     * it (17.4:1). Never a screen background, never under body copy in other colours.
     */
    inverse: palette.ink900,
    overlay: palette.scrim,
  },

  text: {
    /** Headings, high-emphasis labels, primary content. 17.74:1. */
    primary: palette.grey900,
    /** Body copy, descriptions, supporting text, metadata. 7.56:1. */
    secondary: palette.grey600,
    /** Genuinely disabled/inactive text only. 2.54:1 — WCAG 1.4.3 exemption. */
    disabled: palette.grey400,
    /** Text on a filled brand or status surface. */
    onFill: palette.white,
  },

  border: {
    /** Decorative only: dividers, table rules, container edges. 1.24:1. */
    subtle: palette.grey200,
    /**
     * Meaningful boundaries: text inputs, selectable rows, interactive form fields.
     * 4.83:1. `subtle` must never be the sole boundary of a control.
     */
    strong: palette.grey500,
    /** Focus ring. 6.70:1 on canvas. */
    focus: palette.blue700,
  },

  brand: {
    /** Logo navy, DEC-006. 15.30:1 on canvas; white on it is also 15.30:1. */
    primary: palette.navy900,
    /**
     * Brand FILL behind `text.onFill` (avatars, FAB, selected day, chat bubble). Equal to
     * `primary` in light; in dark the two split, because no single blue can be both
     * readable text on a dark canvas and a fill that keeps white text readable (DEC-016).
     */
    fill: palette.navy900,
    /** Light navy tint behind `brand.primary` text (pills). Navy on it ≈ 10.8:1. */
    tint: palette.navy100,
    /** Very light blue card surface (Figma FAQ "Getting Started"). Not a text colour. */
    secondarySurface: palette.blue50,
    /**
     * 3.68:1 — passes for large text and UI components, FAILS AA for normal-size text.
     * Use `brand.secondaryText` where normal-size text is required.
     */
    secondary: palette.blue500,
    /** 5.17:1 — normal-size text and small filled labels. */
    secondaryText: palette.blue600,
  },

  success: {
    /** Filled badge with `text.primary` on it (6.99:1). Not text, not a lone icon. */
    fill: palette.emerald500,
    surface: palette.emerald50,
    /** Meaningful boundary and icon. 3.77:1. */
    border: palette.emerald600,
    /** Normal-size text. 5.48:1. */
    text: palette.emerald700,
  },

  warning: {
    /** Filled badge with `text.primary` on it (8.26:1). Not text, not a lone icon. */
    fill: palette.amber500,
    surface: palette.amber50,
    border: palette.amber600,
    text: palette.amber700,
  },

  error: {
    /** Icon, large text, boundary, or filled badge with `text.primary` (4.71:1). */
    fill: palette.red500,
    surface: palette.red50,
    border: palette.red500,
    /** 6.47:1 on canvas, 5.91:1 on `error.surface`. `#DC2626` is deliberately unused. */
    text: palette.red700,
  },

  /**
   * DECORATIVE ONLY (DEC-009, 2026-10-17). Never a status, never text, never the sole
   * carrier of meaning. `star` marks favourite corridors on Home; `chip*` paint the
   * illustrative card chip on the Home hero.
   */
  decorative: {
    star: palette.amber500,
    chipLight: palette.chipGold300,
    chipDark: palette.chipGold500,
    chipLine: palette.chipBronze,
  },

  /**
   * The Home card (ADR-116, DEC-129, owner 2026-12-07): logo navy with yellow accents. The
   * same in light and dark, like a printed card. `accent` may sit behind `onAccent` text
   * (8.8:1) on this card only; everywhere else yellow stays decorative (DEC-009).
   */
  brandCard: {
    surface: palette.navy900,
    raised: palette.navy800,
    line: palette.navy600,
    text: palette.white,
    muted: palette.navy200,
    accent: palette.logoYellow,
    onAccent: palette.navy900,
  },

  /**
   * Market trade sides (Figma Market, ADR-005). Buy actions use the brand primary; Sell
   * actions use the logo green. White on `sell` is 4.37:1, so labels on it must be large
   * text (>= 14 pt bold) — the Sell button label is 19 pt bold.
   */
  trade: {
    sell: palette.logoGreen,
    sellSurface: palette.logoGreen50,
    advert: palette.advertSky,
  },
} as const;

export const interaction = {
  primary: {
    default: palette.navy900,
    /** Lighter on hover: the dark navy base has little darkening headroom. 12.79:1. */
    hover: palette.navy700,
    /**
     * Darker on press. 17.37:1. `blue950` (#172554) is LIGHTER than the navy default and
     * would read as no feedback at all, so the ladder designed for this navy is used.
     */
    pressed: palette.navy950,
    /** NOT `brand.secondary` — that measures 2.81:1 against the primary fill. */
    focus: palette.blue700,
    /** A fill swap, never reduced opacity over an arbitrary background. */
    disabledFill: palette.grey100,
    disabledLabel: palette.grey500,
  },
} as const;

/** Same keys as `color`, any value. Both schemes must satisfy it. */
export type ColorScheme = {
  readonly [G in keyof typeof color]: Readonly<Record<keyof (typeof color)[G], string>>;
};
export type InteractionScheme = {
  readonly [G in keyof typeof interaction]: Readonly<Record<keyof (typeof interaction)[G], string>>;
};

/**
 * DARK scheme (DEC-016, 2026-10-17; ADR-010). Same roles as `color`; contrast pairs are
 * asserted in tokens.test.ts. Decorative and Figma-image colours are unchanged.
 */
export const colorDark: ColorScheme = {
  bg: {
    canvas: palette.night950,
    sunken: palette.night900,
    /** Lifted card surface for the Home hero; white on it 14.9:1. */
    inverse: palette.night850,
    overlay: palette.scrimDark,
  },
  text: {
    primary: palette.slate100,
    secondary: palette.slate300,
    disabled: palette.slate600,
    onFill: palette.white,
  },
  border: {
    subtle: palette.night800,
    strong: palette.slate500,
    focus: palette.periwinkle300,
  },
  brand: {
    primary: palette.periwinkle300,
    fill: palette.royal600,
    tint: palette.night700,
    secondarySurface: palette.night600,
    secondary: palette.blue400,
    secondaryText: palette.blue300,
  },
  success: {
    fill: palette.emerald500,
    surface: palette.emeraldNight,
    border: palette.emerald400,
    text: palette.emerald300,
  },
  warning: {
    fill: palette.amber500,
    surface: palette.amberNight,
    border: palette.amber400,
    text: palette.amber300,
  },
  error: {
    fill: palette.red500,
    surface: palette.redNight,
    border: palette.red400,
    text: palette.red300,
  },
  decorative: color.decorative,
  brandCard: color.brandCard,
  trade: {
    sell: palette.logoGreenBright,
    sellSurface: palette.logoGreenNight,
    advert: palette.advertSky,
  },
};

export const interactionDark: InteractionScheme = {
  primary: {
    default: palette.royal600,
    hover: palette.royal500,
    pressed: palette.royal700,
    focus: palette.periwinkle300,
    disabledFill: palette.slate800,
    disabledLabel: palette.slate600,
  },
};

export const space = {
  xs: scale.s2,
  sm: scale.s3,
  md: scale.s4,
  lg: scale.s6,
} as const;

export const radius = {
  md: radii.md,
  lg: radii.lg,
  xl: radii.xl,
} as const;

/**
 * Typography roles.
 *
 * `brand` resolves to a platform-safe system stack today. Satoshi is the leading
 * candidate but is NOT production-approved, and no Satoshi files exist in this
 * repository. Because components reference the role and never a family name, adopting
 * Satoshi later is a change to this one value.
 *
 * `numeric` carries the approved Inter role. The normative requirement is the rendering
 * outcome — tabular and lining figures wherever alignment requires it — not any
 * particular font build.
 */
export const font = {
  brand: {
    /**
     * Satoshi (DEC-010, 2026-10-17), as in the Figma frames. ITF Free Font License:
     * embedding in our own apps is allowed; the files must never be redistributed or put
     * in a public repository or public server.
     */
    family: 'Satoshi' as const,
    /** Per-platform stacks; consumers pick the one that applies. */
    webStack:
      'Satoshi, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  },
  numeric: {
    /** Satoshi, as in the Figma frames (DEC-010); tabular figures requested. */
    family: 'Satoshi' as const,
    /** Falls back to the platform face, which also supports tabular figures. */
    webStack:
      'Satoshi, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    /** Financial numerics must retain tabular alignment, including in fallback. */
    tabular: true as const,
  },
} as const;

export const tokens = { color, colorDark, interaction, interactionDark, space, radius, font } as const;

export type Tokens = typeof tokens;
export type ColorTokens = typeof color;
