/**
 * maze.js
 * -------
 * Maze data model, random perfect maze generator (Recursive Backtracker),
 * custom wall/start/exit editing, BFS reachability validation, and JSON serialization
 * for "Freedox - Free the Spider".
 *
 * Grid dimensions: N x N (default 10, supported range 5 to 20).
 * Default Start cell A = (0, 0), Exit cell B = (N - 1, N - 1) (customizable in editor).
 */

const MAZE_DIRECTIONS = [
  { name: 'top', dr: -1, dc: 0, opposite: 'bottom' },
  { name: 'right', dr: 0, dc: 1, opposite: 'left' },
  { name: 'bottom', dr: 1, dc: 0, opposite: 'top' },
  { name: 'left', dr: 0, dc: -1, opposite: 'right' },
];

class Maze {
  /**
   * @param {number} [size=10] - Grid dimension N (5 <= N <= 20).
   * @param {boolean} [autoGenerate=true] - Whether to immediately carve a random maze.
   */
  constructor(size = 10, autoGenerate = true) {
    this.setSize(size);
    if (autoGenerate) {
      this.generate();
    } else {
      this.createBlankOpenGrid();
    }
  }

  /**
   * Validate and set the N x N grid size (5 <= N <= 20).
   * @param {number} size
   */
  setSize(size) {
    const parsed = Number(size);
    if (!Number.isInteger(parsed) || parsed < 5 || parsed > 20) {
      throw new Error('Maze size N must be an integer between 5 and 20.');
    }
    this.size = parsed;
    this.grid = [];
    this.startCell = null;
    this.exitCell = null;
  }

  /**
   * Initialize an N x N grid where every cell has all four walls intact
   * and solver state flags reset.
   */
  _createEmptyGrid() {
    this.grid = new Array(this.size);
    for (let row = 0; row < this.size; row += 1) {
      this.grid[row] = new Array(this.size);
      for (let col = 0; col < this.size; col += 1) {
        this.grid[row][col] = {
          row,
          col,
          walls: {
            top: true,
            right: true,
            bottom: true,
            left: true,
          },
          visited: false,
          isDeadEnd: false,
        };
      }
    }
    this.startCell = this.grid[0][0];
    this.exitCell = this.grid[this.size - 1][this.size - 1];
  }

  /**
   * Initialize an open grid with outer boundary walls intact and all
   * interior walls removed (useful for building custom mazes in the editor).
   */
  createBlankOpenGrid() {
    this._createEmptyGrid();
    for (let row = 0; row < this.size; row += 1) {
      for (let col = 0; col < this.size; col += 1) {
        const cell = this.grid[row][col];
        cell.walls.top = row === 0;
        cell.walls.bottom = row === this.size - 1;
        cell.walls.left = col === 0;
        cell.walls.right = col === this.size - 1;
      }
    }
  }

  /**
   * Generate a random perfect maze (spanning tree with a unique path between
   * any two cells) using the Recursive Backtracker algorithm.
   */
  generate() {
    this._createEmptyGrid();
    this._carvePassagesFrom(this.startCell);
    this.resetSolverState();
  }

  /**
   * Recursive backtracker helper that carves passages from `cell` by
   * shuffling directions and removing walls to unvisited neighbours.
   * @param {Object} cell
   */
  _carvePassagesFrom(cell) {
    this.markVisited(cell, true);

    const shuffledDirs = MAZE_DIRECTIONS.slice();
    for (let i = shuffledDirs.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = shuffledDirs[i];
      shuffledDirs[i] = shuffledDirs[j];
      shuffledDirs[j] = temp;
    }

    for (let i = 0; i < shuffledDirs.length; i += 1) {
      const dir = shuffledDirs[i];
      const nextCell = this.getCell(cell.row + dir.dr, cell.col + dir.dc);

      if (nextCell !== null && !this.isVisited(nextCell)) {
        cell.walls[dir.name] = false;
        nextCell.walls[dir.opposite] = false;
        this._carvePassagesFrom(nextCell);
      }
    }
  }

  /**
   * Safely fetch a cell at (row, col), or null if out of bounds.
   * @param {number} row
   * @param {number} col
   * @returns {Object|null}
   */
  getCell(row, col) {
    if (row < 0 || row >= this.size || col < 0 || col >= this.size) {
      return null;
    }
    return this.grid[row][col];
  }

  /**
   * Return the start cell A.
   * @returns {Object}
   */
  getStartCell() {
    return this.startCell;
  }

  /**
   * Return the exit cell B.
   * @returns {Object}
   */
  getExitCell() {
    return this.exitCell;
  }

  /**
   * Move start cell A to (row, col). Rejects moving onto exit cell B.
   * @param {number} row
   * @param {number} col
   * @returns {boolean}
   */
  setStartCell(row, col) {
    const target = this.getCell(row, col);
    if (!target || target === this.exitCell) {
      return false;
    }
    this.startCell = target;
    return true;
  }

  /**
   * Move exit cell B to (row, col). Rejects moving onto start cell A.
   * @param {number} row
   * @param {number} col
   * @returns {boolean}
   */
  setExitCell(row, col) {
    const target = this.getCell(row, col);
    if (!target || target === this.startCell) {
      return false;
    }
    this.exitCell = target;
    return true;
  }

  /**
   * Set or remove an interior wall symmetrically between (row, col) and its neighbour.
   * Outer perimeter walls cannot be removed.
   * @param {number} row
   * @param {number} col
   * @param {'top'|'right'|'bottom'|'left'} dirName
   * @param {boolean} hasWall
   * @returns {boolean} True if wall was updated; false if outer boundary or invalid.
   */
  setWall(row, col, dirName, hasWall) {
    const cell = this.getCell(row, col);
    const dir = MAZE_DIRECTIONS.find((d) => d.name === dirName);
    if (!cell || !dir) {
      return false;
    }
    const neighbour = this.getCell(row + dir.dr, col + dir.dc);
    if (!neighbour) {
      // Keep outer boundary walls sealed
      return false;
    }
    cell.walls[dir.name] = Boolean(hasWall);
    neighbour.walls[dir.opposite] = Boolean(hasWall);
    return true;
  }

  /**
   * Toggle an interior wall symmetrically between (row, col) and its neighbour.
   * @param {number} row
   * @param {number} col
   * @param {'top'|'right'|'bottom'|'left'} dirName
   * @returns {boolean} True if toggled; false if outer boundary wall.
   */
  toggleWall(row, col, dirName) {
    const cell = this.getCell(row, col);
    if (!cell || !(dirName in cell.walls)) {
      return false;
    }
    return this.setWall(row, col, dirName, !cell.walls[dirName]);
  }

  /**
   * Visited marking system: mark a cell as visited (or unvisited).
   * @param {Object} cell
   * @param {boolean} [visited=true]
   */
  markVisited(cell, visited = true) {
    if (cell) {
      cell.visited = Boolean(visited);
    }
  }

  /**
   * Check whether a cell has been marked visited.
   * @param {Object} cell
   * @returns {boolean}
   */
  isVisited(cell) {
    return Boolean(cell && cell.visited);
  }

  /**
   * Mark a cell as a dead end (popped during solver backtracking).
   * @param {Object} cell
   * @param {boolean} [isDeadEnd=true]
   */
  markDeadEnd(cell, isDeadEnd = true) {
    if (cell) {
      cell.isDeadEnd = Boolean(isDeadEnd);
    }
  }

  /**
   * Reset visited and dead-end markings across all cells while keeping the maze walls intact.
   */
  resetSolverState() {
    for (let row = 0; row < this.size; row += 1) {
      for (let col = 0; col < this.size; col += 1) {
        this.grid[row][col].visited = false;
        this.grid[row][col].isDeadEnd = false;
      }
    }
  }

  /**
   * Return all adjacent cells reachable from `cell` (no wall in between)
   * that have NOT yet been marked as visited.
   * @param {Object} cell
   * @returns {Array<Object>}
   */
  getUnvisitedOpenNeighbours(cell) {
    if (!cell) {
      return [];
    }
    const neighbours = [];
    for (let i = 0; i < MAZE_DIRECTIONS.length; i += 1) {
      const dir = MAZE_DIRECTIONS[i];
      if (!cell.walls[dir.name]) {
        const neighbour = this.getCell(cell.row + dir.dr, cell.col + dir.dc);
        if (neighbour !== null && !this.isVisited(neighbour)) {
          neighbours.push(neighbour);
        }
      }
    }
    return neighbours;
  }

  /**
   * Non-destructive reachability check (BFS) to verify whether at least one
   * valid path exists from startCell A to exitCell B without mutating cell flags.
   * @returns {boolean}
   */
  hasPath() {
    const start = this.startCell;
    const exit = this.exitCell;
    if (!start || !exit) return false;
    if (start === exit) return true;

    const seen = new Set();
    const queue = [start];
    let head = 0;
    seen.add(`${start.row},${start.col}`);

    while (head < queue.length) {
      const curr = queue[head];
      head += 1;

      if (curr === exit) {
        return true;
      }

      for (let i = 0; i < MAZE_DIRECTIONS.length; i += 1) {
        const dir = MAZE_DIRECTIONS[i];
        if (!curr.walls[dir.name]) {
          const next = this.getCell(curr.row + dir.dr, curr.col + dir.dc);
          if (next) {
            const key = `${next.row},${next.col}`;
            if (!seen.has(key)) {
              seen.add(key);
              queue.push(next);
            }
          }
        }
      }
    }
    return false;
  }

  /**
   * Serialize maze layout (size, walls, start, exit) into a plain JSON-safe object.
   * @returns {Object}
   */
  toJSON() {
    const wallsGrid = new Array(this.size);
    for (let r = 0; r < this.size; r += 1) {
      wallsGrid[r] = new Array(this.size);
      for (let c = 0; c < this.size; c += 1) {
        const w = this.grid[r][c].walls;
        wallsGrid[r][c] = {
          top: w.top,
          right: w.right,
          bottom: w.bottom,
          left: w.left,
        };
      }
    }
    return {
      size: this.size,
      start: { row: this.startCell.row, col: this.startCell.col },
      exit: { row: this.exitCell.row, col: this.exitCell.col },
      wallsGrid,
    };
  }

  /**
   * Deep-clone this maze instance.
   * @returns {Maze}
   */
  clone() {
    return Maze.fromJSON(this.toJSON());
  }

  /**
   * Reconstruct a Maze instance from a serialized JSON object.
   * @param {Object} data
   * @returns {Maze}
   */
  static fromJSON(data) {
    if (!data || !data.size || !Array.isArray(data.wallsGrid)) {
      throw new Error('Invalid maze data.');
    }
    const maze = new Maze(data.size, false);
    maze._createEmptyGrid();

    for (let r = 0; r < maze.size; r += 1) {
      for (let c = 0; c < maze.size; c += 1) {
        const srcWalls = data.wallsGrid[r] && data.wallsGrid[r][c];
        if (srcWalls) {
          maze.grid[r][c].walls = {
            top: Boolean(srcWalls.top),
            right: Boolean(srcWalls.right),
            bottom: Boolean(srcWalls.bottom),
            left: Boolean(srcWalls.left),
          };
        }
      }
    }

    if (data.start) {
      const s = maze.getCell(data.start.row, data.start.col);
      if (s) maze.startCell = s;
    }
    if (data.exit) {
      const e = maze.getCell(data.exit.row, data.exit.col);
      if (e) maze.exitCell = e;
    }
    maze.resetSolverState();
    return maze;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Maze, MAZE_DIRECTIONS };
}
