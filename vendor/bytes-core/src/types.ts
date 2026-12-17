export type TailwindBaseFontWeights = 'thin' | 'light' | 'normal' | 'medium' | 'semibold' | 'bold';
export type TailwindBaseFontWeightsValues<weight extends TailwindBaseFontWeights> = {
  [key in weight]: string;
};

export const numericFontWeights: TailwindBaseFontWeightsValues<TailwindBaseFontWeights> = {
  thin: '150',
  light: '300',
  normal: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
};
