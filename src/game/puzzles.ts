import { magnitudeToScale, projectStarToObservatory3D } from './astronomy';

export interface StarNodeDef {
  id: string;
  /** Common historical star name */
  label: string;
  /** Bayer / Flamsteed catalog designation */
  bayer: string;
  /** J2000 Right Ascension in decimal hours (0..24) */
  raHours: number;
  /** J2000 Declination in decimal degrees (-90..+90) */
  decDeg: number;
  /** Apparent visual magnitude V (J2000) */
  apparentMag: number;
  /** Visual brightness / size weight derived from apparent magnitude */
  magnitude: number;
  /** Authentic spectral tint hex */
  color: string;
  /** Whether star belongs to the traditional asterism pattern (false = nearby real-sky decoy) */
  isTarget: boolean;
}

export type EdgePair = [string, string];

export interface PuzzleDefinition {
  id: string;
  index: number;
  folioNumber: string;
  name: string;
  latinName: string;
  hemisphere: 'Northern Celestial Hemisphere' | 'Equatorial Vault' | 'Southern Celestial Hemisphere';
  subtitle: string;
  difficulty: 'Initiate' | 'Apprentice' | 'Navigator' | 'Astronomer' | 'Master Astronomer';
  shortObjective: string;
  description: string;
  mythology: string;
  historicalNotes: string;
  iauBoundaryNote: string;
  clueTitle: string;
  clueText: string;
  marginaliaNotes: string[];
  completionLore: string;
  /** J2000 projection center for both 3D sky and 2D atlas plate */
  raCenterHours: number;
  decCenterDeg: number;
  angularScale: number;
  /** World-space center of this constellation cluster in the 3D observatory */
  sectorCenter: [number, number, number];
  /** Observatory terrace vantage point for this sector */
  cameraPosition: [number, number, number];
  /** Glow accent color when completed */
  accentColor: string;
  stars: StarNodeDef[];
  solutionEdges: EdgePair[];
}

function makeStar(
  id: string,
  label: string,
  bayer: string,
  raHours: number,
  decDeg: number,
  apparentMag: number,
  color: string,
  isTarget = true
): StarNodeDef {
  return {
    id,
    label,
    bayer,
    raHours,
    decDeg,
    apparentMag,
    magnitude: magnitudeToScale(apparentMag),
    color,
    isTarget,
  };
}

export const PUZZLES: PuzzleDefinition[] = [
  {
    id: 'ursa_major',
    index: 0,
    folioNumber: 'Tabula I',
    name: 'Ursa Major',
    latinName: 'Ursa Major · The Great Bear',
    hemisphere: 'Northern Celestial Hemisphere',
    subtitle: 'Northern Meridian · Sector I',
    difficulty: 'Initiate',
    shortObjective: 'Connect the 7 principal stars of the Big Dipper asterism.',
    description:
      'Anchored high in the northern sky, the seven bright stars of the Plough—or Big Dipper—form the hindquarters and sweeping tail of the Great Bear.',
    mythology:
      'In classical antiquity, Zeus placed Callisto among the circumpolar stars as Ursa Major, condemned never to dip beneath the northern sea.',
    historicalNotes:
      'Cataloged by Ptolemy in the Almagest (c. 150 AD). Dubhe and Merak serve mariners as the "Pointer Stars" guiding directly toward Polaris.',
    iauBoundaryNote:
      'Official IAU boundary spans 1,280 sq. deg. (3rd largest constellation); this plate traces the historic 7-star Plough asterism.',
    clueTitle: 'Folio I — Notes on the Septentriones',
    clueText:
      'Begin at the northern bowl’s Pointer stars, Dubhe and Merak, descend to Phecda and Megrez to close the great ladle, then trace the Bear’s arching tail eastward through Alioth, double-starred Mizar, and terminal Alkaid.',
    marginaliaNotes: [
      'Epoch J2000.0 · Circumpolar from lat. > +41°N',
      'Mizar (ζ UMa) forms a naked-eye optical pair with faint Alcor',
      'Fire the Light Blazer to link the 4-star bowl and 3-star handle',
    ],
    completionLore:
      'With Dubhe and Merak aligned along the northern meridian, the Great Bear awakens—marking true north for every vessel crossing the dark ocean.',
    raCenterHours: 12.42,
    decCenterDeg: 55.6,
    angularScale: 1.38,
    sectorCenter: [0, 6.2, -16.5],
    cameraPosition: [0, -5.45, 4.8],
    accentColor: '#f5c469',
    stars: [
      makeStar('uma_dubhe', 'Dubhe', 'α UMa', 11.0621, 61.751, 1.79, '#ffe2ad', true),
      makeStar('uma_merak', 'Merak', 'β UMa', 11.0307, 56.3824, 2.37, '#e2efff', true),
      makeStar('uma_phecda', 'Phecda', 'γ UMa', 11.8972, 53.6948, 2.44, '#e0eeff', true),
      makeStar('uma_megrez', 'Megrez', 'δ UMa', 12.257, 57.0326, 3.31, '#d8e9ff', true),
      makeStar('uma_alioth', 'Alioth', 'ε UMa', 12.9005, 55.9598, 1.77, '#eef6ff', true),
      makeStar('uma_mizar', 'Mizar', 'ζ UMa', 13.3988, 54.9254, 2.23, '#e4f1ff', true),
      makeStar('uma_alkaid', 'Alkaid', 'η UMa', 13.7923, 49.3133, 1.86, '#cfe5ff', true),
    ],
    solutionEdges: [
      ['uma_dubhe', 'uma_merak'],
      ['uma_merak', 'uma_phecda'],
      ['uma_phecda', 'uma_megrez'],
      ['uma_megrez', 'uma_dubhe'],
      ['uma_megrez', 'uma_alioth'],
      ['uma_alioth', 'uma_mizar'],
      ['uma_mizar', 'uma_alkaid'],
    ],
  },
  {
    id: 'orion',
    index: 1,
    folioNumber: 'Tabula II',
    name: 'Orion',
    latinName: 'Orion · The Great Hunter',
    hemisphere: 'Equatorial Vault',
    subtitle: 'East-Northeast Sky · Sector II',
    difficulty: 'Apprentice',
    shortObjective: 'Reconstruct the Hunter’s crown, shoulders, 3-star Belt, and strides.',
    description:
      'Straddling the celestial equator, Orion dominates the winter sky with two supergiants—amber Betelgeuse and blue-white Rigel—bisected by a tight three-star Belt.',
    mythology:
      'A towering hunter of Boeotia whose hubris roused Scorpius; the gods placed them on opposite sides of the sky so neither ever shares the same horizon.',
    historicalNotes:
      'Johann Bayer’s Uranometria (1603) and Flamsteed’s Atlas Coelestis anchor Orion’s Belt (Alnitak, Alnilam, Mintaka) as the primary winter alignment gauge.',
    iauBoundaryNote:
      'IAU region covers 594 sq. deg. straddling Dec 0°; this plate charts the 8 principal figure stars omitting faint outer shield arcs.',
    clueTitle: 'Folio II — Notes on the Equatorial Hunter',
    clueText:
      'Crown the Hunter’s head at Meissa, linking down to ruby Betelgeuse and Bellatrix across his shoulders. Draw both flanks inward to Mintaka and Alnitak, bind the three-star Belt through central Alnilam, and plant his stance downward to Rigel and Saiph.',
    marginaliaNotes: [
      'Epoch J2000.0 · Straddles the Celestial Equator',
      'Betelgeuse (α Ori) glows warm K/M amber; Rigel (β Ori) burns blue-white',
      'Note the tight alignment of Mintaka, Alnilam, and Alnitak',
    ],
    completionLore:
      'Orion’s blazing Belt ignites across the celestial equator, standing watch above the eastern horizon with shield and stride unbroken.',
    raCenterHours: 5.58,
    decCenterDeg: 0.4,
    angularScale: 1.55,
    sectorCenter: [15.7, 6.2, -5.1],
    cameraPosition: [-3.8, -5.45, 1.4],
    accentColor: '#7dc9ff',
    stars: [
      makeStar('ori_meissa', 'Meissa', 'λ Ori', 5.5856, 9.9342, 3.33, '#d7e8ff', true),
      makeStar('ori_betelgeuse', 'Betelgeuse', 'α Ori', 5.9195, 7.4071, 0.42, '#ffbe8f', true),
      makeStar('ori_bellatrix', 'Bellatrix', 'γ Ori', 5.4189, 6.3497, 1.64, '#cce4ff', true),
      makeStar('ori_mintaka', 'Mintaka', 'δ Ori', 5.5334, -0.2991, 2.23, '#d4e9ff', true),
      makeStar('ori_alnilam', 'Alnilam', 'ε Ori', 5.6036, -1.2019, 1.69, '#d8ecff', true),
      makeStar('ori_alnitak', 'Alnitak', 'ζ Ori', 5.6793, -1.9426, 1.77, '#d4e8ff', true),
      makeStar('ori_saiph', 'Saiph', 'κ Ori', 5.7959, -9.6696, 2.09, '#d0e6ff', true),
      makeStar('ori_rigel', 'Rigel', 'β Ori', 5.2423, -8.2016, 0.13, '#c4e2ff', true),
    ],
    solutionEdges: [
      ['ori_meissa', 'ori_betelgeuse'],
      ['ori_meissa', 'ori_bellatrix'],
      ['ori_betelgeuse', 'ori_bellatrix'],
      ['ori_betelgeuse', 'ori_alnitak'],
      ['ori_bellatrix', 'ori_mintaka'],
      ['ori_mintaka', 'ori_alnilam'],
      ['ori_alnilam', 'ori_alnitak'],
      ['ori_alnitak', 'ori_saiph'],
      ['ori_mintaka', 'ori_rigel'],
    ],
  },
  {
    id: 'cassiopeia',
    index: 2,
    folioNumber: 'Tabula III',
    name: 'Cassiopeia',
    latinName: 'Cassiopeia · The Seated Queen',
    hemisphere: 'Northern Celestial Hemisphere',
    subtitle: 'Southeast Quadrant · Sector III',
    difficulty: 'Navigator',
    shortObjective: 'Trace the 5-star W asterism while avoiding 4 nearby field stars.',
    description:
      'Embedded deep within the northern Milky Way, Cassiopeia’s unmistakable five-star zig-zag rises opposite Ursa Major across the celestial pole.',
    mythology:
      'Queen of Aethiopia whose boast of unrivaled beauty angered Poseidon, binding her throne to circle the pole forever—half the night upright, half inverted.',
    historicalNotes:
      'Tycho Brahe recorded his famous 1572 supernova near κ Cassiopeiae, shattering the Aristotelian dogma of an immutable celestial sphere.',
    iauBoundaryNote:
      'Rich Milky Way background places Achird (η), κ, ζ, and ι Cas close to the 5-star throne asterism; exclude fainter field companions.',
    clueTitle: 'Folio III — Notes on the Queen’s Throne',
    clueText:
      'Trace solely the bright five-star crown from westernmost Caph through golden Schedar, central Gamma Cassiopeiae, Ruchbah, and eastern Segin. Shun fainter Achird nestled inside the inner fold and the outer border stars.',
    marginaliaNotes: [
      'Epoch J2000.0 · Dense Milky Way star field',
      '4 real neighbor stars (η, κ, ζ, ι Cas) crowd the asterism',
      'Only 4 links connect the true W-shaped throne',
    ],
    completionLore:
      'Five luminous jewels lock into the Queen’s crown, shining cleanly above the denser dust of the Milky Way.',
    raCenterHours: 1.02,
    decCenterDeg: 60.1,
    angularScale: 1.65,
    sectorCenter: [9.7, 6.2, 13.4],
    cameraPosition: [-2.2, -5.45, -3.5],
    accentColor: '#e8c47a',
    stars: [
      makeStar('cas_caph', 'Caph', 'β Cas', 0.1529, 59.1498, 2.28, '#f8eed6', true),
      makeStar('cas_schedar', 'Schedar', 'α Cas', 0.6751, 56.5373, 2.24, '#ffdba0', true),
      makeStar('cas_gamma', 'Gamma Cas', 'γ Cas', 0.9451, 60.7167, 2.47, '#d6ebff', true),
      makeStar('cas_ruchbah', 'Ruchbah', 'δ Cas', 1.4303, 60.2353, 2.68, '#e3f0ff', true),
      makeStar('cas_segin', 'Segin', 'ε Cas', 1.9066, 63.6701, 3.37, '#cfe4ff', true),
      // Genuine J2000 Cassiopeia field decoys
      makeStar('cas_achird', 'Achird', 'η Cas', 0.8183, 57.8152, 3.44, '#f2e0bd', false),
      makeStar('cas_kappa', 'Kappa Cas', 'κ Cas', 0.5499, 62.9318, 4.16, '#c6dcf8', false),
      makeStar('cas_zeta', 'Zeta Cas', 'ζ Cas', 0.6161, 53.8969, 3.66, '#cadff8', false),
      makeStar('cas_iota', 'Iota Cas', 'ι Cas', 2.4847, 67.4025, 4.46, '#d6e6fa', false),
    ],
    solutionEdges: [
      ['cas_caph', 'cas_schedar'],
      ['cas_schedar', 'cas_gamma'],
      ['cas_gamma', 'cas_ruchbah'],
      ['cas_ruchbah', 'cas_segin'],
    ],
  },
  {
    id: 'cygnus',
    index: 3,
    folioNumber: 'Tabula IV',
    name: 'Cygnus',
    latinName: 'Cygnus · The Northern Cross',
    hemisphere: 'Northern Celestial Hemisphere',
    subtitle: 'Southwest Quadrant · Sector IV',
    difficulty: 'Astronomer',
    shortObjective: 'Forge the branching Northern Cross and swept wings of the Swan.',
    description:
      'Soaring along the summer Milky Way, Cygnus branches outward from supergiant Sadr, stretching from tail-star Deneb to double-star Albireo at its beak.',
    mythology:
      'Identified with Orpheus’s transformed flight and Zeus’s celestial swan gliding down the luminous river of the Milky Way.',
    historicalNotes:
      'Deneb forms the northern vertex of the Summer Triangle alongside Vega and Altair; Albireo resolves in small optics into an amber-sapphire binary.',
    iauBoundaryNote:
      'This chart illustrates the core Northern Cross (Deneb–Sadr–Albireo–Gienah–δ Cyg) extended to wingtips ζ and κ Cygni.',
    clueTitle: 'Folio IV — Notes on the Celestial Swan',
    clueText:
      'Anchor all four cardinal branches at central Sadr: ascend to radiant Deneb at the tail, descend down the long neck to golden-blue Albireo (skipping faint Eta Cygni along the throat), and sweep wings through Delta Cygni to Kappa and through Gienah to Zeta.',
    marginaliaNotes: [
      'Epoch J2000.0 · Lies directly along the Galactic Plane',
      'Shoot Sadr again to shift your blazer focus for each wing branch',
      'Eta Cygni (η Cyg) sits near the neck as a subtle field star',
    ],
    completionLore:
      'Outspread wings of starlight span the western vault as the Swan resumes its flight along the Milky Way.',
    raCenterHours: 20.25,
    decCenterDeg: 40.5,
    angularScale: 1.38,
    sectorCenter: [-9.7, 6.2, 13.4],
    cameraPosition: [2.2, -5.45, -3.5],
    accentColor: '#7ee6d8',
    stars: [
      makeStar('cyg_deneb', 'Deneb', 'α Cyg', 20.6905, 45.2803, 1.25, '#eef6ff', true),
      makeStar('cyg_sadr', 'Sadr', 'γ Cyg', 20.3705, 40.2567, 2.23, '#fff0cc', true),
      makeStar('cyg_albireo', 'Albireo', 'β Cyg', 19.512, 27.9597, 3.05, '#ffd796', true),
      makeStar('cyg_gienah', 'Gienah', 'ε Cyg', 20.7702, 33.9703, 2.48, '#ffe0aa', true),
      makeStar('cyg_delta', 'Delta Cygni', 'δ Cyg', 19.7496, 45.1308, 2.86, '#dcecff', true),
      makeStar('cyg_zeta', 'Zeta Cygni', 'ζ Cyg', 21.2156, 30.2269, 3.21, '#ffe4b5', true),
      makeStar('cyg_kappa', 'Kappa Cygni', 'κ Cyg', 19.2852, 53.3685, 3.79, '#ffe0ad', true),
      // Real field decoy along the neck
      makeStar('cyg_eta', 'Eta Cygni', 'η Cyg', 19.9383, 35.0834, 3.89, '#f2d9b1', false),
      makeStar('cyg_xi', 'Xi Cygni', 'ξ Cyg', 21.0819, 43.9279, 3.72, '#ffd49e', false),
    ],
    solutionEdges: [
      ['cyg_deneb', 'cyg_sadr'],
      ['cyg_sadr', 'cyg_albireo'],
      ['cyg_sadr', 'cyg_gienah'],
      ['cyg_sadr', 'cyg_delta'],
      ['cyg_gienah', 'cyg_zeta'],
      ['cyg_delta', 'cyg_kappa'],
    ],
  },
  {
    id: 'scorpius',
    index: 4,
    folioNumber: 'Tabula V',
    name: 'Scorpius',
    latinName: 'Scorpius · The Great Scorpion',
    hemisphere: 'Southern Celestial Hemisphere',
    subtitle: 'West-Northwest Sky · Sector V',
    difficulty: 'Master Astronomer',
    shortObjective: 'Trace the Scorpion’s claws, glowing Antares, and hooked stinger tail.',
    description:
      'One of the few constellations unmistakably resembling its namesake, Scorpius sweeps deep into the southern Milky Way around the fiery red supergiant Antares.',
    mythology:
      'Sent by Gaia or Artemis to vanquish Orion; its raised pincers and lethal curving stinger rise in summer only after Orion sinks beneath the western hills.',
    historicalNotes:
      'Antares ("Rival of Mars") marks the Scorpion’s heart; Shaula (λ Sco, "The Raised Tail") crowns the curved southern stinger.',
    iauBoundaryNote:
      'Charts the traditional 12-star Scorpius hook; real neighbors Alniyat (σ Sco) and Jabbah (ν Sco) lie close beside Antares and Acrab.',
    clueTitle: 'Folio V — Notes on the Southern Stinger',
    clueText:
      'At Dschubba, branch upward to Acrab and downward to Fang—ignoring nearby Jabbah. Drive inward through crimson Antares (shunning companion σ Scorpii) and follow Tau Scorpii, Larawag, Xamidimura, and Zeta² down to the base. Sweep eastward past Eta and Sargas, then hook sharply upward through Iota¹, Kappa, and terminal Shaula.',
    marginaliaNotes: [
      'Epoch J2000.0 · Deep Southern Galactic Core',
      '13 principal stars · 12 celestial links',
      'Watch closely for Sigma (σ) and Nu (ν) Scorpii near the head',
    ],
    completionLore:
      'From Acrab’s pincers through the ember heart of Antares to Shaula’s stinger, the great Scorpion burns across the southern vault.',
    raCenterHours: 16.88,
    decCenterDeg: -33.2,
    angularScale: 1.42,
    sectorCenter: [-15.7, 6.2, -5.1],
    cameraPosition: [3.8, -5.45, 1.4],
    accentColor: '#f29872',
    stars: [
      makeStar('sco_acrab', 'Acrab', 'β Sco', 16.0906, -19.8054, 2.62, '#cce4ff', true),
      makeStar('sco_dschubba', 'Dschubba', 'δ Sco', 16.0056, -22.6217, 2.29, '#cfe6ff', true),
      makeStar('sco_fang', 'Fang', 'π Sco', 15.9809, -26.1141, 2.89, '#cbe2ff', true),
      makeStar('sco_antares', 'Antares', 'α Sco', 16.4901, -26.432, 0.96, '#ffa878', true),
      makeStar('sco_tau', 'Tau Scorpii', 'τ Sco', 16.5981, -28.216, 2.82, '#cae2ff', true),
      makeStar('sco_larawag', 'Larawag', 'ε Sco', 16.8361, -34.2932, 2.29, '#ffdfb0', true),
      makeStar('sco_mu1', 'Xamidimura', 'μ¹ Sco', 16.8644, -38.0474, 2.98, '#d2e7ff', true),
      makeStar('sco_zeta2', 'Zeta² Scorpii', 'ζ² Sco', 16.9097, -42.3619, 3.62, '#ffd49c', true),
      makeStar('sco_eta', 'Eta Scorpii', 'η Sco', 17.2026, -43.2392, 3.33, '#eef4ff', true),
      makeStar('sco_sargas', 'Sargas', 'θ Sco', 17.622, -42.9978, 1.86, '#fff0cf', true),
      makeStar('sco_iota1', 'Iota¹ Scorpii', 'ι¹ Sco', 17.7932, -40.1269, 3.03, '#fff2d8', true),
      makeStar('sco_kappa', 'Girtab', 'κ Sco', 17.7082, -39.03, 2.41, '#d2e8ff', true),
      makeStar('sco_shaula', 'Shaula', 'λ Sco', 17.5601, -37.1038, 1.62, '#cde6ff', true),
      // Real nearby J2000 decoy stars
      makeStar('sco_sigma', 'Alniyat (σ)', 'σ Sco', 16.3531, -25.5928, 2.89, '#d0e2f8', false),
      makeStar('sco_nu', 'Jabbah', 'ν Sco', 16.1999, -19.4607, 4.0, '#c8dcf5', false),
    ],
    solutionEdges: [
      ['sco_acrab', 'sco_dschubba'],
      ['sco_dschubba', 'sco_fang'],
      ['sco_dschubba', 'sco_antares'],
      ['sco_antares', 'sco_tau'],
      ['sco_tau', 'sco_larawag'],
      ['sco_larawag', 'sco_mu1'],
      ['sco_mu1', 'sco_zeta2'],
      ['sco_zeta2', 'sco_eta'],
      ['sco_eta', 'sco_sargas'],
      ['sco_sargas', 'sco_iota1'],
      ['sco_iota1', 'sco_kappa'],
      ['sco_kappa', 'sco_shaula'],
    ],
  },
];

/**
 * Shared single-source-of-truth projection from J2000 RA/Dec to 3D Observatory World Space.
 */
export function starToWorldPosition(
  puzzle: PuzzleDefinition,
  star: StarNodeDef
): [number, number, number] {
  return projectStarToObservatory3D(
    star,
    puzzle.raCenterHours,
    puzzle.decCenterDeg,
    puzzle.sectorCenter,
    puzzle.angularScale,
    21.0
  );
}
