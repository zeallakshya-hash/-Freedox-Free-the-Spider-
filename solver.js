/**
 * solver.js
 * ---------
 * Step-by-step DFS with backtracking solver AND manual player-controlled
 * stack engine for "Freedox - Free the Spider".
 *
 * Rules implemented (both Auto DFS and Manual mode):
 *   1. Place the spider at A, mark visited, PUSH A.
 *   2. Moving into an unvisited open neighbour: move into it, mark visited, PUSH it.
 *   3. Moving back to the previous cell (just below TOP) or Undo/Backtrack:
 *      POP current cell, mark it as dead end, spider returns to new TOP cell.
 *   4. Auto DFS repeats until spider reaches B (DONE) or stack empties (NO_SOLUTION).
 *      Cells remaining in the stack form the final path from A to B.
 */

const SOLVER_DIRECTION_DELTAS = {
  top: { dr: -1, dc: 0 },
  right: { dr: 0, dc: 1 },
  bottom: { dr: 1, dc: 0 },
  left: { dr: 0, dc: -1 },
};

class SpiderSolver {
  /**
   * @param {Maze} maze - Maze instance containing the N x N grid.
   * @param {ArrayStack|LinkedStack} stack - Stack instance matching the shared stack interface.
   */
  constructor(maze, stack) {
    if (!maze || !stack) {
      throw new Error('SpiderSolver requires both a Maze instance and a Stack instance.');
    }
    this.maze = maze;
    this.stack = stack;
    this.currentCell = null;
    this.totalMoves = 0;
    this.deadEndsPopped = 0;
    this.isDone = false;
    this.hasNoSolution = false;

    this.reset();
  }

  /**
   * Initialize / reset the solver state:
   * resets cell flags, clears the stack, places the spider at A,
   * marks A visited, and pushes A onto the stack.
   */
  reset() {
    this.maze.resetSolverState();
    this.stack.clear();
    this.totalMoves = 0;
    this.deadEndsPopped = 0;
    this.isDone = false;
    this.hasNoSolution = false;

    const startCell = this.maze.getStartCell();
    // Rule 1: Place the spider at A, mark visited, PUSH A.
    this.currentCell = startCell;
    this.maze.markVisited(startCell, true);
    this.stack.push(startCell);
  }

  /**
   * Swap the underlying stack implementation (e.g. ArrayStack <-> LinkedStack)
   * and restart the solver cleanly from cell A.
   * @param {ArrayStack|LinkedStack} newStack
   */
  setStack(newStack) {
    if (!newStack) {
      throw new Error('setStack requires a valid Stack instance.');
    }
    this.stack = newStack;
    this.reset();
  }

  /**
   * Check whether the spider is currently standing on exit cell B.
   * @returns {boolean}
   */
  hasReachedExit() {
    return this.stack.peek() === this.maze.getExitCell();
  }

  /**
   * Return the cell immediately below the current TOP of the stack, or null.
   * @returns {Object|null}
   */
  getPreviousStackCell() {
    const path = this.stack.toArray();
    return path.length >= 2 ? path[path.length - 2] : null;
  }

  /**
   * Perform exactly one automated DFS step (one PUSH, one POP, DONE, or NO_SOLUTION).
   * @returns {{ type: 'PUSH'|'POP'|'DONE'|'NO_SOLUTION', cell: Object|null, stackSnapshot: Array<Object> }}
   */
  step() {
    const exitCell = this.maze.getExitCell();

    if (this.isDone) {
      return {
        type: this.hasNoSolution ? 'NO_SOLUTION' : 'DONE',
        cell: this.hasNoSolution ? null : exitCell,
        stackSnapshot: this.stack.toArray(),
      };
    }

    // Rule 4a: If exit B is at the top of the stack, the spider has reached B.
    if (this.stack.peek() === exitCell) {
      this.isDone = true;
      this.hasNoSolution = false;
      return {
        type: 'DONE',
        cell: exitCell,
        stackSnapshot: this.stack.toArray(),
      };
    }

    // Rule 4b: If stack became empty (even A was popped as a dead end), no path exists A -> B.
    if (this.stack.isEmpty()) {
      this.isDone = true;
      this.hasNoSolution = true;
      return {
        type: 'NO_SOLUTION',
        cell: null,
        stackSnapshot: [],
      };
    }

    // Rule 2: Look at the top of the stack.
    const topCell = this.stack.peek();
    const openUnvisited = this.maze.getUnvisitedOpenNeighbours(topCell);

    if (openUnvisited.length > 0) {
      // Has an unvisited open neighbour -> move into it, mark visited, PUSH it.
      const nextCell = openUnvisited[0];
      this.currentCell = nextCell;
      this.maze.markVisited(nextCell, true);
      this.stack.push(nextCell);
      this.totalMoves += 1;

      return {
        type: 'PUSH',
        cell: nextCell,
        stackSnapshot: this.stack.toArray(),
      };
    }

    // Rule 3: No unvisited open neighbour (dead end) -> POP it, mark dead end,
    // and return the spider to the new top cell.
    const poppedCell = this.stack.pop();
    this.maze.markDeadEnd(poppedCell, true);
    this.deadEndsPopped += 1;
    this.totalMoves += 1;
    this.currentCell = this.stack.peek(); // null if start cell A was popped

    return {
      type: 'POP',
      cell: poppedCell,
      stackSnapshot: this.stack.toArray(),
    };
  }

  /**
   * Attempt a manual player move in the given cardinal direction.
   * Enforces wall collisions, stack PUSH on unvisited cells, stack POP when
   * moving back to the cell just below TOP, and blocks re-entering other visited cells.
   *
   * @param {'top'|'right'|'bottom'|'left'} dirName
   * @returns {{ ok: boolean, reason?: string, message?: string, event?: Object }}
   */
  moveManual(dirName) {
    if (this.isDone || this.hasReachedExit()) {
      return { ok: false, reason: 'DONE', message: 'Maze already completed!' };
    }

    const delta = SOLVER_DIRECTION_DELTAS[dirName];
    const topCell = this.stack.peek();
    if (!delta || !topCell) {
      return { ok: false, reason: 'INVALID', message: 'Invalid move.' };
    }

    // Check wall between current cell and target direction
    if (topCell.walls[dirName]) {
      return { ok: false, reason: 'WALL', message: 'Wall!' };
    }

    const targetCell = this.maze.getCell(topCell.row + delta.dr, topCell.col + delta.dc);
    if (!targetCell) {
      return { ok: false, reason: 'WALL', message: 'Wall!' };
    }

    // Case 1: Moving back to the previous cell (just below TOP of stack) -> POP current cell
    const prevCell = this.getPreviousStackCell();
    if (prevCell && targetCell === prevCell) {
      return this.backtrackManual();
    }

    // Case 2: Moving into an already visited cell that is NOT the previous stack cell -> Blocked
    if (this.maze.isVisited(targetCell)) {
      return {
        ok: false,
        reason: 'VISITED',
        message: 'Already visited! Use Backspace / Undo to go back.',
      };
    }

    // Case 3: Moving into an unvisited open cell -> mark visited & PUSH
    this.maze.markVisited(targetCell, true);
    this.stack.push(targetCell);
    this.currentCell = targetCell;
    this.totalMoves += 1;

    return {
      ok: true,
      event: {
        type: 'PUSH',
        cell: targetCell,
        stackSnapshot: this.stack.toArray(),
      },
    };
  }

  /**
   * Manual Undo / Backtrack: POP the current top cell, mark it as a dead end (red),
   * and move the spider back to the new top cell on the stack.
   * Never pops start cell A in manual mode (keeps spider at A).
   *
   * @returns {{ ok: boolean, reason?: string, message?: string, event?: Object }}
   */
  backtrackManual() {
    if (this.isDone || this.hasReachedExit()) {
      return { ok: false, reason: 'DONE', message: 'Maze already completed!' };
    }
    if (this.stack.size() <= 1) {
      return {
        ok: false,
        reason: 'AT_START',
        message: 'Already at start A — nothing to backtrack.',
      };
    }

    const poppedCell = this.stack.pop();
    this.maze.markDeadEnd(poppedCell, true);
    this.deadEndsPopped += 1;
    this.totalMoves += 1;
    this.currentCell = this.stack.peek();

    return {
      ok: true,
      event: {
        type: 'POP',
        cell: poppedCell,
        stackSnapshot: this.stack.toArray(),
      },
    };
  }

  /**
   * Return a suggested cell for the "Hint" button:
   * - Next unvisited open neighbour if available (`kind: 'NEXT'`), OR
   * - Previous cell on stack if at a dead end (`kind: 'BACKTRACK'`), OR null.
   * @returns {{ kind: 'NEXT'|'BACKTRACK', cell: Object }|null}
   */
  getHintSuggestion() {
    const topCell = this.stack.peek();
    if (!topCell || this.hasReachedExit()) return null;

    const openUnvisited = this.maze.getUnvisitedOpenNeighbours(topCell);
    if (openUnvisited.length > 0) {
      return { kind: 'NEXT', cell: openUnvisited[0] };
    }

    const prev = this.getPreviousStackCell();
    if (prev) {
      return { kind: 'BACKTRACK', cell: prev };
    }
    return null;
  }

  /**
   * Return the current stack path from A toward the spider's current cell
   * (ordered bottom to top). Once B is reached, this is the final path A -> B.
   * @returns {Array<Object>}
   */
  getPath() {
    return this.stack.toArray();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SpiderSolver };
}
