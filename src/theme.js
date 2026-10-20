// Tema dell'app — palette "salvia e inchiostro"
export const colors = {
  bg: '#EEF1EA',          // salvia chiara di fondo
  card: '#FFFFFF',
  ink: '#22301F',         // testo principale, verde-inchiostro
  inkSoft: '#5C6B57',     // testo secondario
  line: '#D8DED2',
  primary: '#2F4A3C',     // pino scuro
  primarySoft: '#DDE7DF',
  mood: '#7A4E68',        // prugna per stati mentali
  moodSoft: '#EFE3EB',
  danger: '#C2543A',      // feci liquide / allerta
  warn: '#C99A3B',        // feci molli / attenzione
};

// Colori della scala di Bristol: dal duro (1) al liquido (7)
export const bristolColors = {
  1: '#6B4A2F',
  2: '#7E5A38',
  3: '#8F6B41',
  4: '#4C8A5C', // il tipo "ideale"
  5: '#C99A3B',
  6: '#D07037',
  7: '#C2543A',
};

export const bristolLabels = {
  1: 'Grumi duri e separati',
  2: 'A salsiccia, grumosa',
  3: 'A salsiccia con crepe',
  4: 'Liscia e morbida (ideale)',
  5: 'Pezzi morbidi, bordi netti',
  6: 'Molle, bordi frastagliati',
  7: 'Liquida, senza pezzi solidi',
};

export const type = {
  title: { fontSize: 26, fontWeight: '700', color: colors.ink, letterSpacing: -0.5 },
  h2: { fontSize: 17, fontWeight: '700', color: colors.ink },
  body: { fontSize: 15, color: colors.ink, lineHeight: 21 },
  small: { fontSize: 13, color: colors.inkSoft },
};
