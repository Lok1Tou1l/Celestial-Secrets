import { EdgePair, PuzzleDefinition } from './puzzles';

export function makeEdgeKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

export interface ValidationResult {
  isSolved: boolean;
  totalRequired: number;
  correctCount: number;
  incorrectCount: number;
  missingEdges: EdgePair[];
}

export class PuzzleValidator {
  static validate(puzzle: PuzzleDefinition, playerEdges: EdgePair[]): ValidationResult {
    const solutionSet = new Set(puzzle.solutionEdges.map(([a, b]) => makeEdgeKey(a, b)));
    const playerSet = new Set(playerEdges.map(([a, b]) => makeEdgeKey(a, b)));

    let correctCount = 0;
    let incorrectCount = 0;

    playerSet.forEach((key) => {
      if (solutionSet.has(key)) {
        correctCount += 1;
      } else {
        incorrectCount += 1;
      }
    });

    const missingEdges: EdgePair[] = [];
    for (const edge of puzzle.solutionEdges) {
      if (!playerSet.has(makeEdgeKey(edge[0], edge[1]))) {
        missingEdges.push(edge);
      }
    }

    const isSolved =
      correctCount === puzzle.solutionEdges.length &&
      incorrectCount === 0 &&
      missingEdges.length === 0;

    return {
      isSolved,
      totalRequired: puzzle.solutionEdges.length,
      correctCount,
      incorrectCount,
      missingEdges,
    };
  }

  static isSolutionEdge(puzzle: PuzzleDefinition, a: string, b: string): boolean {
    const key = makeEdgeKey(a, b);
    return puzzle.solutionEdges.some(([sa, sb]) => makeEdgeKey(sa, sb) === key);
  }

  static hasEdge(edges: EdgePair[], a: string, b: string): boolean {
    const key = makeEdgeKey(a, b);
    return edges.some(([ea, eb]) => makeEdgeKey(ea, eb) === key);
  }

  /**
   * Produces a non-spoilery hint or pinpoints a next missing star pair if needed.
   */
  static getHint(
    puzzle: PuzzleDefinition,
    playerEdges: EdgePair[],
    selectedStarId: string | null
  ): {
    message: string;
    highlightStarIds: string[];
    hasWrongEdge: boolean;
  } {
    const validation = this.validate(puzzle, playerEdges);

    // First gently alert if there is an incorrect link in the current drawing
    if (validation.incorrectCount > 0) {
      return {
        message: `You have ${validation.incorrectCount} misaligned link${validation.incorrectCount > 1 ? 's' : ''}. Use Undo to retrace your steps.`,
        highlightStarIds: [],
        hasWrongEdge: true,
      };
    }

    if (validation.missingEdges.length === 0) {
      return {
        message: 'Every star is already in harmony.',
        highlightStarIds: [],
        hasWrongEdge: false,
      };
    }

    // Prefer a missing edge connected to the currently selected star, or any already-touched star
    const touchedIds = new Set<string>();
    playerEdges.forEach(([a, b]) => {
      touchedIds.add(a);
      touchedIds.add(b);
    });

    let candidate: EdgePair | undefined;
    if (selectedStarId) {
      candidate = validation.missingEdges.find(
        ([a, b]) => a === selectedStarId || b === selectedStarId
      );
    }
    if (!candidate && touchedIds.size > 0) {
      candidate = validation.missingEdges.find(([a, b]) => touchedIds.has(a) || touchedIds.has(b));
    }
    if (!candidate) {
      candidate = validation.missingEdges[0];
    }

    const starA = puzzle.stars.find((s) => s.id === candidate![0]);
    const starB = puzzle.stars.find((s) => s.id === candidate![1]);

    return {
      message: `Hint: Connect "${starA?.label ?? candidate[0]}" and "${starB?.label ?? candidate[1]}".`,
      highlightStarIds: [candidate[0], candidate[1]],
      hasWrongEdge: false,
    };
  }
}
