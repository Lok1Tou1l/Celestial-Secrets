import { useMemo } from 'react';
import { computeAtlasLayout2D, formatDec, formatRA } from '../game/astronomy';
import { PuzzleDefinition, StarNodeDef } from '../game/puzzles';

interface AtlasSketchSVGProps {
  puzzle: PuzzleDefinition;
  hoveredStarId: string | null;
  onHoverStar?: (starId: string | null) => void;
}

interface Point2D {
  x: number;
  y: number;
}

export function AtlasSketchSVG({
  puzzle,
  hoveredStarId,
  onHoverStar,
}: AtlasSketchSVGProps) {
  const width = 380;
  const height = 286;
  const padX = 28;
  const padY = 24;

  const { starPositions, targetStars, bounds } = useMemo(() => {
    // Primary plate stars are the asterism stars so the sketch matches the true figure
    const targets = puzzle.stars.filter((s) => s.isTarget);
    const layout = computeAtlasLayout2D(
      targets,
      puzzle.raCenterHours,
      puzzle.decCenterDeg,
      0.19
    );

    const posMap = new Map<string, Point2D & { star: StarNodeDef }>();
    targets.forEach((star) => {
      const n = layout.points.get(star);
      if (!n) return;
      posMap.set(star.id, {
        x: padX + n.nx * (width - padX * 2),
        y: padY + n.ny * (height - padY * 2),
        star,
      });
    });

    return {
      starPositions: posMap,
      targetStars: targets,
      bounds: layout.bounds,
    };
  }, [puzzle]);

  const p = (id: string): Point2D => {
    const found = starPositions.get(id);
    return found ? { x: found.x, y: found.y } : { x: width / 2, y: height / 2 };
  };

  // Mythological figure contour anchored directly to the real J2000 star coordinates
  const renderMythologicalEngraving = () => {
    switch (puzzle.id) {
      case 'ursa_major': {
        const dubhe = p('uma_dubhe');
        const merak = p('uma_merak');
        const phecda = p('uma_phecda');
        const megrez = p('uma_megrez');
        const alioth = p('uma_alioth');
        const mizar = p('uma_mizar');
        const alkaid = p('uma_alkaid');
        return (
          <g fill="rgba(70, 97, 125, 0.11)" stroke="#5b432c" strokeOpacity="0.48" strokeLinecap="round" strokeLinejoin="round">
            {/* Great Bear silhouette anchored to Dubhe (shoulder), Merak/Phecda (belly), Alkaid (tail) */}
            <path
              d={`
                M ${dubhe.x - 48} ${dubhe.y + 8}
                C ${dubhe.x - 62} ${dubhe.y - 6}, ${dubhe.x - 36} ${dubhe.y - 26}, ${dubhe.x - 8} ${dubhe.y - 20}
                C ${dubhe.x + 18} ${dubhe.y - 26}, ${megrez.x} ${megrez.y - 22}, ${alioth.x} ${alioth.y - 14}
                Q ${mizar.x + 10} ${mizar.y - 10}, ${alkaid.x + 14} ${alkaid.y + 4}
                Q ${mizar.x - 4} ${mizar.y + 12}, ${alioth.x - 10} ${alioth.y + 12}
                C ${phecda.x + 16} ${phecda.y + 18}, ${phecda.x + 18} ${phecda.y + 44}, ${phecda.x + 4} ${phecda.y + 44}
                C ${phecda.x - 8} ${phecda.y + 44}, ${phecda.x - 8} ${phecda.y + 18}, ${merak.x + 10} ${merak.y + 16}
                C ${merak.x} ${merak.y + 38}, ${merak.x - 16} ${merak.y + 44}, ${merak.x - 24} ${merak.y + 40}
                C ${merak.x - 24} ${merak.y + 22}, ${dubhe.x - 24} ${dubhe.y + 18}, ${dubhe.x - 48} ${dubhe.y + 8}
                Z
              `}
              strokeWidth="1.25"
              strokeDasharray="4 2"
            />
            {/* Engraved fur hatching */}
            <path
              d={`M ${dubhe.x - 14} ${dubhe.y - 8} Q ${megrez.x - 10} ${megrez.y + 4}, ${phecda.x - 6} ${phecda.y - 6}`}
              fill="none"
              strokeWidth="0.7"
              strokeOpacity="0.35"
            />
          </g>
        );
      }

      case 'orion': {
        const meissa = p('ori_meissa');
        const betel = p('ori_betelgeuse');
        const bella = p('ori_bellatrix');
        const mintaka = p('ori_mintaka');
        const alnitak = p('ori_alnitak');
        const saiph = p('ori_saiph');
        const rigel = p('ori_rigel');
        return (
          <g fill="rgba(70, 97, 125, 0.11)" stroke="#5b432c" strokeOpacity="0.48" strokeLinecap="round" strokeLinejoin="round">
            {/* Orion's Hunter cloak, raised club arc, and lion-pelt shield */}
            <path
              d={`
                M ${meissa.x} ${meissa.y - 16}
                C ${meissa.x + 14} ${meissa.y - 14}, ${bella.x + 8} ${bella.y - 6}, ${bella.x + 12} ${bella.y + 8}
                L ${mintaka.x + 14} ${mintaka.y + 4}
                L ${rigel.x + 14} ${rigel.y + 14}
                Q ${(rigel.x + saiph.x) / 2} ${saiph.y - 14}, ${saiph.x - 14} ${saiph.y + 14}
                L ${alnitak.x - 16} ${alnitak.y + 4}
                L ${betel.x - 16} ${betel.y + 6}
                C ${betel.x - 12} ${betel.y - 10}, ${meissa.x - 14} ${meissa.y - 14}, ${meissa.x} ${meissa.y - 16}
                Z
              `}
              strokeWidth="1.2"
              strokeDasharray="4 2"
            />
            {/* Lion-pelt shield bow curved west of Bellatrix */}
            <path
              d={`M ${bella.x + 24} ${bella.y - 32} Q ${bella.x + 48} ${mintaka.y - 16}, ${bella.x + 28} ${mintaka.y + 24}`}
              fill="none"
              strokeWidth="1.15"
            />
            {/* Raised club & arm arc east of Betelgeuse */}
            <path
              d={`M ${betel.x - 8} ${betel.y - 2} Q ${betel.x - 28} ${meissa.y - 16}, ${betel.x - 16} ${meissa.y - 26}`}
              fill="none"
              strokeWidth="1.15"
            />
          </g>
        );
      }

      case 'cassiopeia': {
        const caph = p('cas_caph');
        const schedar = p('cas_schedar');
        const gamma = p('cas_gamma');
        const ruchbah = p('cas_ruchbah');
        const segin = p('cas_segin');
        return (
          <g fill="rgba(70, 97, 125, 0.11)" stroke="#5b432c" strokeOpacity="0.48" strokeLinecap="round" strokeLinejoin="round">
            {/* Royal Throne & Crown contour framing the W asterism */}
            <path
              d={`
                M ${caph.x + 22} ${caph.y - 24}
                Q ${gamma.x} ${gamma.y - 38}, ${segin.x - 22} ${segin.y - 24}
                L ${segin.x - 18} ${schedar.y + 38}
                Q ${gamma.x} ${schedar.y + 50}, ${caph.x + 18} ${schedar.y + 38}
                Z
              `}
              strokeWidth="1.15"
              strokeDasharray="4 2"
            />
            {/* Crown arches linking the W peaks */}
            <path
              d={`M ${caph.x} ${caph.y - 10} Q ${schedar.x} ${schedar.y - 22}, ${gamma.x} ${gamma.y - 10} Q ${ruchbah.x} ${ruchbah.y - 22}, ${segin.x} ${segin.y - 10}`}
              fill="none"
              strokeWidth="1.05"
            />
          </g>
        );
      }

      case 'cygnus': {
        const deneb = p('cyg_deneb');
        const sadr = p('cyg_sadr');
        const albireo = p('cyg_albireo');
        const gienah = p('cyg_gienah');
        const delta = p('cyg_delta');
        const zeta = p('cyg_zeta');
        const kappa = p('cyg_kappa');
        return (
          <g fill="rgba(70, 97, 125, 0.11)" stroke="#5b432c" strokeOpacity="0.48" strokeLinecap="round" strokeLinejoin="round">
            {/* Great Swan wings spanning Kappa–Delta–Sadr–Gienah–Zeta and neck to Albireo */}
            <path
              d={`
                M ${deneb.x - 16} ${deneb.y - 12}
                Q ${deneb.x} ${deneb.y - 22}, ${deneb.x + 16} ${deneb.y - 12}
                L ${sadr.x + 14} ${sadr.y - 8}
                Q ${delta.x + 10} ${delta.y - 14}, ${kappa.x + 14} ${kappa.y - 6}
                Q ${delta.x - 8} ${delta.y + 18}, ${sadr.x + 10} ${sadr.y + 16}
                Q ${(sadr.x + albireo.x) / 2 + 10} ${(sadr.y + albireo.y) / 2}, ${albireo.x + 6} ${albireo.y + 12}
                L ${albireo.x - 6} ${albireo.y + 12}
                Q ${(sadr.x + albireo.x) / 2 - 10} ${(sadr.y + albireo.y) / 2}, ${sadr.x - 10} ${sadr.y + 16}
                Q ${gienah.x + 8} ${gienah.y + 18}, ${zeta.x - 14} ${zeta.y + 8}
                Q ${gienah.x - 14} ${gienah.y - 14}, ${sadr.x - 14} ${sadr.y - 8}
                Z
              `}
              strokeWidth="1.2"
              strokeDasharray="4 2"
            />
          </g>
        );
      }

      case 'scorpius': {
        const acrab = p('sco_acrab');
        const fang = p('sco_fang');
        const antares = p('sco_antares');
        const larawag = p('sco_larawag');
        const zeta2 = p('sco_zeta2');
        const sargas = p('sco_sargas');
        const iota1 = p('sco_iota1');
        const shaula = p('sco_shaula');
        return (
          <g fill="rgba(70, 97, 125, 0.11)" stroke="#5b432c" strokeOpacity="0.48" strokeLinecap="round" strokeLinejoin="round">
            {/* Scorpion pincers, armored carapace around Antares, and curved stinger */}
            <path
              d={`
                M ${acrab.x + 16} ${acrab.y - 12}
                Q ${acrab.x + 28} ${acrab.y + 6}, ${antares.x + 14} ${antares.y - 14}
                Q ${antares.x - 18} ${antares.y - 16}, ${larawag.x - 14} ${larawag.y}
                Q ${zeta2.x - 16} ${zeta2.y + 14}, ${sargas.x} ${sargas.y + 16}
                Q ${iota1.x - 16} ${iota1.y + 8}, ${shaula.x - 14} ${shaula.y - 14}
                Q ${shaula.x + 10} ${shaula.y - 20}, ${shaula.x + 12} ${shaula.y + 4}
                Q ${iota1.x + 10} ${iota1.y}, ${sargas.x} ${sargas.y - 6}
                Q ${zeta2.x + 10} ${zeta2.y - 6}, ${larawag.x + 12} ${larawag.y}
                Q ${antares.x + 18} ${antares.y + 14}, ${fang.x + 26} ${fang.y + 6}
                Q ${fang.x + 12} ${fang.y + 14}, ${fang.x - 6} ${fang.y - 4}
              `}
              strokeWidth="1.2"
              strokeDasharray="4 2"
            />
          </g>
        );
      }

      default:
        return null;
    }
  };

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto block select-none"
      role="img"
      aria-label={`Hand-drawn astronomical atlas plate for ${puzzle.name}`}
    >
      <defs>
        <radialGradient id={`wash-${puzzle.id}`} cx="50%" cy="48%" r="54%">
          <stop offset="0%" stopColor="#46617d" stopOpacity="0.16" />
          <stop offset="65%" stopColor="#8f7852" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#efe4cb" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Subtle watercolor sky wash */}
      <rect x="16" y="16" width={width - 32} height={height - 32} fill={`url(#wash-${puzzle.id})`} />

      {/* Antique Atlas Double-Ruled Coordinate Border */}
      <rect
        x="8"
        y="8"
        width={width - 16}
        height={height - 16}
        fill="none"
        stroke="#3b2817"
        strokeWidth="1.4"
      />
      <rect
        x="15"
        y="15"
        width={width - 30}
        height={height - 30}
        fill="none"
        stroke="#3b2817"
        strokeWidth="0.7"
      />

      {/* Alternating coordinate scale ticks along border */}
      {Array.from({ length: 12 }).map((_, i) => {
        const x0 = 15 + (i * (width - 30)) / 12;
        const x1 = 15 + ((i + 1) * (width - 30)) / 12;
        return (
          <g key={`xtick-${i}`}>
            {i % 2 === 0 && (
              <>
                <rect x={x0} y="8" width={x1 - x0} height="7" fill="#3b2817" fillOpacity="0.72" />
                <rect x={x0} y={height - 15} width={x1 - x0} height="7" fill="#3b2817" fillOpacity="0.72" />
              </>
            )}
          </g>
        );
      })}
      {Array.from({ length: 8 }).map((_, i) => {
        const y0 = 15 + (i * (height - 30)) / 8;
        const y1 = 15 + ((i + 1) * (height - 30)) / 8;
        return (
          <g key={`ytick-${i}`}>
            {i % 2 === 0 && (
              <>
                <rect x="8" y={y0} width="7" height={y1 - y0} fill="#3b2817" fillOpacity="0.72" />
                <rect x={width - 15} y={y0} width="7" height={y1 - y0} fill="#3b2817" fillOpacity="0.72" />
              </>
            )}
          </g>
        );
      })}

      {/* Faint Celestial Graticule Meridians & Parallels */}
      <g stroke="#5f4a33" strokeOpacity="0.18" strokeWidth="0.7" fill="none">
        <path d={`M ${width * 0.25} 15 Q ${width * 0.28} ${height * 0.5}, ${width * 0.23} ${height - 15}`} />
        <line x1={width * 0.5} y1="15" x2={width * 0.5} y2={height - 15} strokeDasharray="2 3" />
        <path d={`M ${width * 0.75} 15 Q ${width * 0.72} ${height * 0.5}, ${width * 0.77} ${height - 15}`} />
        <path d={`M 15 ${height * 0.3} Q ${width * 0.5} ${height * 0.35}, ${width - 15} ${height * 0.3}`} />
        <path d={`M 15 ${height * 0.7} Q ${width * 0.5} ${height * 0.75}, ${width - 15} ${height * 0.7}`} />
      </g>

      {/* Mythological figure copperplate engraving */}
      {renderMythologicalEngraving()}

      {/* Hand-drawn Constellation Connecting Lines */}
      <g>
        {puzzle.solutionEdges.map(([aId, bId], idx) => {
          const a = p(aId);
          const b = p(bId);
          // Slight midpoint bow for hand-inked organic linework
          const mx = (a.x + b.x) * 0.5 + ((idx % 2 === 0 ? 1 : -1) * 1.4);
          const my = (a.y + b.y) * 0.5 + ((idx % 3 === 0 ? 1 : -1) * 1.2);
          return (
            <path
              key={`${aId}-${bId}`}
              d={`M ${a.x} ${a.y} Q ${mx} ${my}, ${b.x} ${b.y}`}
              fill="none"
              stroke="#2a1d12"
              strokeWidth="1.55"
              strokeOpacity="0.78"
              strokeLinecap="round"
            />
          );
        })}
      </g>

      {/* Hand-Inked Star Positions from J2000 Coordinates */}
      {targetStars.map((star, idx) => {
        const pt = p(star.id);
        const isHovered = hoveredStarId === star.id;
        const r = star.apparentMag < 1.3 ? 4.8 : star.apparentMag < 2.4 ? 3.8 : 3.0;
        const ray = r * 2.1;

        // Alternate label offsets to keep labels clean around tight clusters
        const labelDx = idx % 2 === 0 ? 8 : -8;
        const labelDy = star.id.includes('alnilam') ? 13 : star.id.includes('mintaka') ? -9 : -7;
        const anchor = idx % 2 === 0 ? 'start' : 'end';

        return (
          <g
            key={star.id}
            transform={`translate(${pt.x}, ${pt.y})`}
            className="cursor-pointer"
            onMouseEnter={() => onHoverStar?.(star.id)}
            onMouseLeave={() => onHoverStar?.(null)}
          >
            {/* Hover highlight halo */}
            {isHovered && (
              <circle
                r={r + 6.5}
                fill="#c79a43"
                fillOpacity="0.22"
                stroke="#8c2d25"
                strokeWidth="1.2"
              />
            )}

            {/* 6-point / 4-point copperplate star rays */}
            <path
              d={`M ${-ray} 0 L ${ray} 0 M 0 ${-ray} L 0 ${ray} M ${-ray * 0.55} ${-ray * 0.55} L ${ray * 0.55} ${ray * 0.55} M ${-ray * 0.55} ${ray * 0.55} L ${ray * 0.55} ${-ray * 0.55}`}
              stroke={isHovered ? '#8c2d25' : '#2a1d12'}
              strokeWidth="0.95"
              strokeOpacity="0.82"
            />

            {/* Ink star circle */}
            <circle
              r={r}
              fill={star.apparentMag < 1.5 ? '#c79a43' : '#f4ead2'}
              stroke={isHovered ? '#8c2d25' : '#2a1d12'}
              strokeWidth="1.3"
            />
            <circle r="1.1" fill="#2a1d12" />

            {/* Delicate Bayer / Star Name annotation */}
            <text
              x={labelDx}
              y={labelDy}
              textAnchor={anchor}
              fill={isHovered ? '#8c2d25' : '#3d2a19'}
              fontSize="8.8"
              fontFamily="Cormorant Garamond, Georgia, serif"
              fontWeight={isHovered ? '700' : '600'}
              fontStyle="italic"
            >
              {star.label}
            </text>
          </g>
        );
      })}

      {/* Small Coordinate Plate Captions */}
      <text
        x="23"
        y="29"
        fill="#4d3826"
        fontSize="7.5"
        fontFamily="JetBrains Mono, monospace"
      >
        J2000 · RA {formatRA(puzzle.raCenterHours)}
      </text>
      <text
        x={width - 23}
        y="29"
        textAnchor="end"
        fill="#4d3826"
        fontSize="7.5"
        fontFamily="JetBrains Mono, monospace"
      >
        DEC {formatDec(puzzle.decCenterDeg)} · Δ{Math.round(Math.abs(bounds.maxX - bounds.minX))}°
      </text>

      {/* Small decorative compass rose in bottom-right corner */}
      <g transform={`translate(${width - 34}, ${height - 34})`} opacity="0.72">
        <circle r="11" fill="none" stroke="#4d3826" strokeWidth="0.8" />
        <path d="M 0 -13 L 2 -2 L 13 0 L 2 2 L 0 13 L -2 2 L -13 0 L -2 -2 Z" fill="#4d3826" fillOpacity="0.3" stroke="#2a1d12" strokeWidth="0.7" />
        <text x="0" y="-14" textAnchor="middle" fontSize="6.5" fill="#2a1d12" fontFamily="Cormorant Garamond, serif" fontWeight="700">
          N
        </text>
      </g>
    </svg>
  );
}
