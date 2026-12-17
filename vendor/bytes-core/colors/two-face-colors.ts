import { rawColors } from './raw-colors';
import type { RawColorName } from './raw-colors';

// TWO FACE COLORS
export type TwoFaceColorName = keyof typeof rawColors;
export const twoFaceColors = {
  accent: {
    light: rawColors.blue['500'],
    dark: rawColors.cyan['400'],
  },
  accent2: {
    light: rawColors.blue['400'],
    dark: rawColors.cyan['600'],
  },
  purple: {
    light: rawColors.purple['400'],
    dark: rawColors.purple['300'],
  },
  purple2: {
    light: rawColors.purple['600'],
    dark: rawColors.purple['200'],
  },
  amber: {
    light: rawColors.amber['600'],
    dark: rawColors.amber['300'],
  },
  amber2: {
    light: rawColors.amber['300'],
    dark: rawColors.amber['600'],
  },
  green: {
    light: rawColors.green['600'],
    dark: rawColors.green['300'],
  },
  green2: {
    light: rawColors.green['400'],
    dark: rawColors.green['500'],
  },
  red: {
    light: rawColors.red['700'],
    dark: rawColors.red['500'],
  },

  yellow: {
    light: rawColors.yellow['700'],
    dark: rawColors.yellow['500'],
  },
  lime: {
    light: rawColors.lime['700'],
    dark: rawColors.lime['500'],
  },
  teal: {
    light: rawColors.teal['700'],
    dark: rawColors.teal['500'],
  },
  blue: {
    light: rawColors.blue['700'],
    dark: rawColors.blue['500'],
  },
  indigo: {
    light: rawColors.indigo['700'],
    dark: rawColors.indigo['500'],
  },
  violet: {
    light: rawColors.violet['700'],
    dark: rawColors.violet['500'],
  },
  pink: {
    light: rawColors.pink['700'],
    dark: rawColors.pink['500'],
  },
} satisfies Record<RawColorName | string, { light: string; dark: string }>;

// SEMANTIC COLORS
export type SemanticTwoFaceColorName = keyof typeof semanticColors;
export const semanticColors = {
  fg0: {
    // Maximum-contrast text on bg0
    light: rawColors.black,
    dark: rawColors.white,
  },
  fg1: {
    // Body text, default
    light: rawColors['gray-light']['900'],
    dark: rawColors['gray-dark']['100'],
  },
  fg2: {
    // De-emphasized text
    light: rawColors['gray-light']['800'],
    dark: rawColors['gray-dark']['200'],
  },
  fg3: {
    // Placeholder, captions
    light: rawColors['gray-light']['700'],
    dark: rawColors['gray-dark']['300'],
  },
  fg4: {
    // Disabled, subtle metadata
    light: rawColors['gray-light']['600'],
    dark: rawColors['gray-dark']['400'],
  },
  fgAccentPrimary1: {
    // Accent text, links
    light: rawColors.blue['500'],
    dark: rawColors.cyan['400'],
  },
  fgAccentPrimary2: {
    // Secondary accent text
    light: rawColors.blue['400'],
    dark: rawColors.cyan['600'],
  },
  fgAccentSecondary1: {
    // Categorical accent text
    light: rawColors.purple['600'],
    dark: rawColors.purple['300'],
  },
  fgAccentSecondary2: {
    // Categorical accent text, elevated
    light: rawColors.purple['400'],
    dark: rawColors.purple['600'],
  },
  fgSuccess: {
    // Positive state text
    light: rawColors.green['600'],
    dark: rawColors.green['300'],
  },
  fgModerate: {
    // Warning text
    light: rawColors.amber['600'],
    dark: rawColors.amber['300'],
  },
  fgSerious1: {
    // Error text
    light: rawColors.red['600'],
    dark: rawColors.red['400'],
  },
  fgSerious2: {
    // Inverse error text
    light: rawColors.red['500'],
    dark: rawColors.red['700'],
  },
  fgLLM: {
    // LLM model-type text
    light: rawColors.violet['600'],
    dark: rawColors.violet['400'],
  },
  fgRealtime: {
    // Realtime model-type text
    light: rawColors.orange['600'],
    dark: rawColors.orange['400'],
  },
  fgSTT: {
    // STT / Speech model-type text
    light: rawColors.teal['600'],
    dark: rawColors.teal['700'],
  },
  fgTTS: {
    // TTS model-type text
    light: rawColors.lime['700'],
    dark: rawColors.lime['400'],
  },
  fgTool: {
    // Tool-call text
    light: rawColors.pink['600'],
    dark: rawColors.pink['400'],
  },
  fgEOU: {
    // End-of-utterance / turn-detection text
    light: rawColors.yellow['600'],
    dark: rawColors.yellow['400'],
  },
  bg0: {
    // Deepest backdrop — sits behind bg1 surfaces and under scrims; not the page background
    light: rawColors['white'],
    dark: rawColors['black'],
  },
  bg1: {
    // Primary surface — page backgrounds, cards, panels
    light: rawColors['gray-light']['100'],
    dark: rawColors['gray-dark']['900'],
  },
  bg2: {
    // Raised surface (popovers)
    light: rawColors['gray-light']['200'],
    dark: rawColors['gray-dark']['800'],
  },
  bg3: {
    // Input, inert chrome
    light: rawColors['gray-light']['300'],
    dark: rawColors['gray-dark']['700'],
  },
  bgAccentPrimary1: {
    // Accent surface (info banner)
    light: rawColors.blue['100'],
    dark: rawColors.cyan['900'],
  },
  bgAccentPrimary2: {
    // Elevated accent surface
    light: rawColors.blue['200'],
    dark: rawColors.cyan['800'],
  },
  bgAccentSecondary1: {
    // Categorical accent surface
    light: rawColors.purple['100'],
    dark: rawColors.purple['900'],
  },
  bgAccentSecondary2: {
    // Elevated categorical accent surface
    light: rawColors.purple['200'],
    dark: rawColors.purple['800'],
  },
  bgSuccess1: {
    // Success surface
    light: rawColors.green['100'],
    dark: rawColors.green['900'],
  },
  bgSuccess2: {
    // Elevated success surface
    light: rawColors.green['200'],
    dark: rawColors.green['800'],
  },
  bgModerate1: {
    // Warning surface
    light: rawColors.amber['100'],
    dark: rawColors.amber['900'],
  },
  bgModerate2: {
    // Elevated warning surface
    light: rawColors.amber['200'],
    dark: rawColors.amber['800'],
  },
  bgSerious1: {
    // Error surface
    light: rawColors.red['100'],
    dark: rawColors.red['900'],
  },
  bgSerious2: {
    // Elevated error surface
    light: rawColors.red['200'],
    dark: rawColors.red['800'],
  },
  bgHistogramHover: {
    // Histogram bar hover state
    light: rawColors['gray-light']['300'],
    dark: rawColors['gray-dark']['500'],
  },
  bgLLM: {
    // LLM model-type surface
    light: rawColors.violet['100'],
    dark: rawColors.violet['900'],
  },
  bgRealtime: {
    // Realtime model-type surface
    light: rawColors.orange['100'],
    dark: rawColors.orange['900'],
  },
  bgSTT: {
    // STT / Speech model-type surface
    light: rawColors.teal['100'],
    dark: rawColors.teal['900'],
  },
  bgTTS: {
    // TTS model-type surface
    light: rawColors.lime['100'],
    dark: rawColors.lime['900'],
  },
  bgTool: {
    // Tool-call surface
    light: rawColors.pink['100'],
    dark: rawColors.pink['900'],
  },
  bgEOU: {
    // End-of-utterance / turn-detection surface
    light: rawColors.yellow['100'],
    dark: rawColors.yellow['900'],
  },

  separator1: {
    // Hairline, dividers
    light: rawColors['gray-light']['400'],
    dark: rawColors['gray-dark']['600'],
  },
  separator2: {
    // Secondary divider
    light: rawColors['gray-light']['500'],
    dark: rawColors['gray-dark']['500'],
  },
  separatorAccentPrimary: {
    // Accent hairline
    light: rawColors.blue['200'],
    dark: rawColors.cyan['800'],
  },
  separatorAccentSecondary1: {
    // Categorical accent hairline
    light: rawColors.purple['200'],
    dark: rawColors.purple['800'],
  },
  separatorAccentSecondary2: {
    // Elevated categorical accent hairline
    light: rawColors.purple['300'],
    dark: rawColors.purple['700'],
  },
  separatorSuccess: {
    // Success hairline
    light: rawColors.green['200'],
    dark: rawColors.green['800'],
  },
  separatorModerate: {
    // Warning hairline
    light: rawColors.amber['200'],
    dark: rawColors.amber['800'],
  },
  separatorSerious1: {
    // Error hairline
    light: rawColors.red['200'],
    dark: rawColors.red['800'],
  },
  separatorSerious2: {
    // Inverse error hairline
    light: rawColors.red['300'],
    dark: rawColors.red['700'],
  },
  separatorLLM: {
    // LLM model-type hairline
    light: rawColors.violet['200'],
    dark: rawColors.violet['800'],
  },
  separatorRealtime: {
    // Realtime model-type hairline
    light: rawColors.orange['200'],
    dark: rawColors.orange['800'],
  },
  separatorSTT: {
    // STT / Speech model-type hairline
    light: rawColors.teal['200'],
    dark: rawColors.teal['800'],
  },
  separatorTTS: {
    // TTS model-type hairline
    light: rawColors.lime['200'],
    dark: rawColors.lime['800'],
  },
  separatorTool: {
    // Tool-call hairline
    light: rawColors.pink['200'],
    dark: rawColors.pink['800'],
  },
  separatorEOU: {
    // End-of-utterance / turn-detection hairline
    light: rawColors.yellow['200'],
    dark: rawColors.yellow['800'],
  },
} as const;

export type ChartTwoFaceColorName = keyof typeof chartColors;
export const chartColors = {
  chart1: {
    light: rawColors.blue['500'],
    dark: rawColors.cyan['400'],
  },
  chart1Secondary: {
    light: rawColors.blue['400'],
    dark: rawColors.cyan['600'],
  },
  chart2: {
    light: rawColors.purple['500'],
    dark: rawColors.purple['400'],
  },
  chart2Secondary: {
    light: rawColors.purple['400'],
    dark: rawColors.purple['600'],
  },
  chart3: {
    light: rawColors.orange['600'],
    dark: rawColors.orange['500'],
  },
  chart3Secondary: {
    light: rawColors.orange['500'],
    dark: rawColors.orange['700'],
  },
  chart4: {
    light: rawColors.purple['300'],
    dark: rawColors.purple['300'],
  },
  chart4Secondary: {
    light: rawColors.purple['200'],
    dark: rawColors.purple['500'],
  },
  chart5: {
    light: rawColors.green['500'],
    dark: rawColors.green['500'],
  },
  chart5Secondary: {
    light: rawColors.green['400'],
    dark: rawColors.green['600'],
  },
  chart6: {
    light: rawColors.cyan['400'],
    dark: rawColors.blue['400'],
  },
  chart6Secondary: {
    light: rawColors.cyan['300'],
    dark: rawColors.blue['600'],
  },
  chart7: {
    light: rawColors.yellow['600'],
    dark: rawColors.yellow['500'],
  },
  chart7Secondary: {
    light: rawColors.yellow['500'],
    dark: rawColors.yellow['700'],
  },
  chart8: {
    light: rawColors.red['500'],
    dark: rawColors.red['500'],
  },
  chart8Secondary: {
    light: rawColors.red['400'],
    dark: rawColors.red['700'],
  },
  chartSerious: semanticColors.fgSerious1,
  chartSeriousSecondary: semanticColors.fgSerious2,
  chartSuccess: semanticColors.fgSuccess,
  chartSuccessSecondary: twoFaceColors.green2,
  chartModerate: semanticColors.fgModerate,
  chartModerateSecondary: twoFaceColors.amber2,
  chartNeutral: {
    light: rawColors['gray-light']['600'],
    dark: rawColors['gray-dark']['400'],
  },
  chartNeutralSecondary: {
    light: rawColors['gray-light']['500'],
    dark: rawColors['gray-dark']['500'],
  },
} as const;

export const sequentialChartColorNames = [
  'chart1',
  'chart2',
  'chart3',
  'chart4',
  'chart5',
  'chart6',
  'chart7',
  'chart8',
] as const satisfies ReadonlyArray<ChartTwoFaceColorName>;

/** Quieter counterpart used for labels next to a series value. Secondary names pass through. */
export function secondaryChartColorName(name: ChartTwoFaceColorName): ChartTwoFaceColorName {
  switch (name) {
    case 'chart1':
      return 'chart1Secondary';
    case 'chart2':
      return 'chart2Secondary';
    case 'chart3':
      return 'chart3Secondary';
    case 'chart4':
      return 'chart4Secondary';
    case 'chart5':
      return 'chart5Secondary';
    case 'chart6':
      return 'chart6Secondary';
    case 'chart7':
      return 'chart7Secondary';
    case 'chart8':
      return 'chart8Secondary';
    case 'chartSerious':
      return 'chartSeriousSecondary';
    case 'chartSuccess':
      return 'chartSuccessSecondary';
    case 'chartModerate':
      return 'chartModerateSecondary';
    case 'chartNeutral':
      return 'chartNeutralSecondary';
    default:
      return name;
  }
}

export type CodeTwoFaceColorName = keyof typeof codeColors;
export const codeColors = {
  codeAccent: {
    light: rawColors.blue['700'],
    dark: rawColors.cyan['500'],
  },
  codeAccent2: {
    light: rawColors.blue['500'],
    dark: rawColors.cyan['300'],
  },
  codePurple: {
    light: rawColors.purple['500'],
    dark: rawColors.purple['300'],
  },
  codePurple2: {
    light: rawColors.purple['700'],
    dark: rawColors.purple['200'],
  },
  codeAmber: {
    light: rawColors.amber['700'],
    dark: rawColors.amber['300'],
  },
  codeAmber2: {
    light: rawColors.amber['300'],
    dark: rawColors.amber['600'],
  },
  codeGreen: {
    light: rawColors.green['600'],
    dark: rawColors.green['300'],
  },
  codeGreen2: {
    light: rawColors.green['400'],
    dark: rawColors.green['500'],
  },
  codeRed: {
    light: rawColors.red['600'],
    dark: rawColors.red['300'],
  },
  codeRed2: {
    light: rawColors.red['400'],
    dark: rawColors.red['600'],
  },
} as const;

export const allTwoFaceColors = {
  ...twoFaceColors,
  ...semanticColors,
  ...chartColors,
  ...codeColors,
};
export type AllTwoFaceColorNames = keyof typeof allTwoFaceColors;

// HELPER FUNCTIONS
export function twoFaceColorsToTailwindDefinitions<T extends string>(
  colors: Record<T, { light: string; dark: string }>,
) {
  const definitions = Object.keys(colors).reduce<Partial<Record<T, string>>>((acc, colorName) => {
    const css = `oklch(var(--lk-color-${colorName}) / <alpha-value>)` as const;
    return {
      ...acc,
      [colorName]: css,
    };
  }, {});

  return definitions;
}

export function colorForTheme(colorName: AllTwoFaceColorNames, theme: 'light' | 'dark') {
  return allTwoFaceColors[colorName][theme];
}
