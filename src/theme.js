// Design tokens di FeelingGut.
// Palette fredda (lilla-grigio + melanzana) con un verde "vivo" per la flora
// intestinale, ambra per i premi e barbabietola per gli allarmi.

export const colors = {
  paper: '#F4F2F8',
  surface: '#FFFFFF',
  sunken: '#EBE7F1',
  ink: '#251A2E',
  inkSoft: '#6E6478',
  inkFaint: '#A39BAD',
  line: '#E3DEEA',

  flora: '#2E9E6A',
  floraDeep: '#1D6E4A',
  floraSoft: '#DDF1E6',

  amber: '#F0A531',
  amberDeep: '#B9770E',
  amberSoft: '#FDF0D8',

  beet: '#C8416A',
  beetSoft: '#F8E1E9',

  plum: '#7B5CC4',
  plumSoft: '#ECE6F8',

  soil: '#5B4636',
  soilSoft: '#E9E1D8',

  white: '#FFFFFF',
  backdrop: 'rgba(37, 26, 46, 0.45)',
};

// Scala di Bristol: marroni per la stitichezza, verde per l'ideale,
// ambra → barbabietola per molli e liquide.
export const bristolColors = {
  1: '#6B4226',
  2: '#82532F',
  3: '#9A6B3D',
  4: '#2E9E6A',
  5: '#D9982B',
  6: '#E07A3A',
  7: '#C8416A',
};

export const bristolLabels = {
  1: 'Grumi duri e separati',
  2: 'A salsiccia, grumosa',
  3: 'A salsiccia con crepe',
  4: 'Liscia e morbida',
  5: 'Pezzi morbidi, bordi netti',
  6: 'Molle, bordi frastagliati',
  7: 'Liquida, senza pezzi solidi',
};

export const bristolShort = {
  1: 'Molto dura',
  2: 'Dura',
  3: 'Normale',
  4: 'Ideale',
  5: 'Morbida',
  6: 'Molle',
  7: 'Liquida',
};

export const fonts = {
  display: 'Fredoka_600SemiBold',
  displayHeavy: 'Fredoka_700Bold',
  displayMedium: 'Fredoka_500Medium',
  body: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
};

// Scala tipografica (modulare, rapporto ~1.2)
export const type = {
  hero: { fontFamily: fonts.displayHeavy, fontSize: 34, lineHeight: 40, color: colors.ink, letterSpacing: -0.3 },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 31, color: colors.ink, letterSpacing: -0.2 },
  h2: { fontFamily: fonts.display, fontSize: 21, lineHeight: 26, color: colors.ink },
  h3: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.ink },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 23, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
  smallStrong: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: colors.ink },
  tiny: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, color: colors.inkSoft },
  number: { fontFamily: fonts.displayHeavy, color: colors.ink },
};

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 28, xxxl: 40 };

// Raggi con gerarchia: fogli > contenitori > righe > controlli
export const radius = { sheet: 28, block: 22, row: 14, control: 12, pill: 999 };

export const shadow = {
  shadowColor: '#251A2E',
  shadowOpacity: 0.08,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
};

export const MAX_WIDTH = 560; // su web/tablet il contenuto resta una colonna leggibile
