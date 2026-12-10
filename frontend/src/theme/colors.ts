// Intercom Design Tokens - Colors (from DESIGN-intercom.md)

export const Colors = {
  // Brand & Surface
  canvas: '#f5f1ec',         // Soft cream-white ground
  surface: '#ffffff',        // Floating card white
  surface2: '#ebe7e1',       // Slightly darker cream
  hairline: '#d3cec6',       // 1px hairline border
  hairlineSoft: '#ebe7e1',   // Softer dividers
  
  // Ink (Text)
  ink: '#111111',            // Primary charcoal
  inkMuted: '#626260',       // Secondary muted
  inkSubtle: '#7b7b78',      // Tertiary subtle
  inkTertiary: '#9c9fa5',    // Quaternary / disabled
  onPrimary: '#ffffff',      // Text on dark buttons
  
  // Confident Brand Accent (Fin Orange)
  finOrange: '#ff5600',
  finOrangeHover: '#e04c00',
  
  // Semantic
  semanticError: '#c41c1c',
  semanticSuccess: '#0bdf50',

  // Role Accents (02_FRONTEND.md §4.4)
  roles: {
    MANUFACTURER: {
      primary: '#4338ca',    // Confident Indigo
      soft: '#e0e7ff',
      badge: '#312e81',
      text: '#3730a3',
    },
    RETAILER: {
      primary: '#ea580c',    // Energetic Orange
      soft: '#ffedd5',
      badge: '#9a3412',
      text: '#c2410c',
    },
    CONSUMER: {
      primary: '#0d9488',    // Sleek Teal
      soft: '#ccfbf1',
      badge: '#115e59',
      text: '#0f766e',
    },
  },

  // Verdict Semantics
  verdict: {
    GENUINE: '#0bdf50',
    GENUINE_DARK: '#16a34a',
    FAKE: '#c41c1c',
    ALREADY_CLAIMED: '#fe4c02',
    LOW_CONFIDENCE: '#2563eb',
  },

  // Status Badge Colors (per twin_status)
  status: {
    MANUFACTURED: { bg: '#e5e7eb', text: '#374151' },
    QA_PASSED: { bg: '#dbeafe', text: '#1e40af' },
    IN_TRANSIT: { bg: '#f3e8ff', text: '#6b21a8' },
    IN_RETAIL: { bg: '#ccfbf1', text: '#115e59' },
    SOLD: { bg: '#dcfce7', text: '#166534' },
  },

  // Functional
  border: '#d3cec6',
  panel: '#ffffff',
  slate: '#626260',
  inputBg: '#ffffff',
  inputBorder: '#d3cec6',
  inputFocusBorder: '#111111',
  errorBg: '#fef2f2',
  errorBorder: '#fecaca',
  errorText: '#b91c1c',
  successBg: '#f0fdf4',
  successBorder: '#bbf7d0',
  successText: '#15803d',
};
