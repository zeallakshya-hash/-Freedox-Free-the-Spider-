# Freedox — Free the Spider

**Freedox** is an interactive maze-escape visualizer built with HTML, CSS, and vanilla JavaScript (no frameworks). A spider is trapped at start cell **A** inside an $N \times N$ labyrinth and must find a path to exit cell **B** using **Depth-First Search (DFS) with backtracking** powered by a custom **Stack** data structure.

---

## 1. Problem Statement

Given an $N \times N$ grid ($5 \le N \le 20$) where each cell has four walls (`top`, `right`, `bottom`, `left`), start cell **A** (default `(0, 0)`), and exit cell **B** (default `(N-1, N-1)`):
1. Navigate the spider from **A** to **B** without passing through walls or revisiting cells.
2. When the spider enters a dead end (no unvisited open neighbours), backtrack to the most recent branch point.
3. Determine the final valid path from **A** to **B**, or detect when no path exists.

---

## 2. Why Use a Stack? (LIFO & DFS Backtracking)

A **Stack** follows the **Last-In, First-Out (LIFO)** principle. This maps directly to DFS backtracking:
- **Start:** Place the spider at **A**, mark **A** visited, and `push(A)` onto the stack.
- **Explore:** Inspect `peek()` (the top cell). If it has an unvisited open neighbour, move into it, mark it visited, and `push(nextCell)`.
- **Backtrack:** If the top cell has no unvisited open neighbours (a dead end), `pop()` it, mark it as a dead end (shaded **red**), and move the spider back to the new `peek()` cell.
- **Finish:**
  - When **B** reaches the top of the stack, the elements remaining in the stack (from bottom to top) form the exact path from **A** to **B**.
  - If the stack becomes empty before reaching **B**, no path exists from **A** to **B**.

---

## 3. ArrayStack vs. LinkedStack Implementation

Both implementations are built from scratch in `stack.js` (without using `Array.prototype.push` or `Array.prototype.pop`) and expose an identical interface: `push(cell)`, `pop()`, `peek()`, `isEmpty()`, `isFull()`, `size()`, `toArray()`, and `clear()`.

| Aspect | `ArrayStack` | `LinkedStack` |
| :--- | :--- | :--- |
| **Backing Storage** | Fixed-size array (`new Array(capacity)`) with an integer `top` index (`-1` when empty) | Singly linked list of `StackNode(value, next)` objects with a `head` pointer |
| **Capacity** | Fixed capacity ($N \times N$); throws `"Stack overflow..."` when `isFull()` | Dynamically allocated nodes; grows as needed (`isFull()` returns `false`) |
| **Memory Layout** | Contiguous pre-allocated slots; zero per-push object allocation | Dynamic node allocation per `push`; extra pointer reference (`next`) per element |
| **Use Case Fit** | Ideal when max depth is known ($N^2$ cells) | Ideal when max depth is unknown or highly variable |

---

## 4. Time & Space Complexity

Let $k$ be the number of elements currently in the stack, and $C = N^2$ be the fixed capacity of `ArrayStack`.

| Operation | `ArrayStack` Time | `LinkedStack` Time | Notes |
| :--- | :--- | :--- | :--- |
| `push(cell)` | $O(1)$ | $O(1)$ | Direct index write (`items[++top]`) or prepend to `head` |
| `pop()` | $O(1)$ | $O(1)$ | Direct index read (`items[top--]`) or advance `head = head.next` |
| `peek()` | $O(1)$ | $O(1)$ | Read `items[top]` or `head.value` |
| `isEmpty()` | $O(1)$ | $O(1)$ | Check `top === -1` or `head === null` |
| `isFull()` | $O(1)$ | $O(1)$ | Check `top === capacity - 1` (`false` for `LinkedStack`) |
| `size()` | $O(1)$ | $O(1)$ | `top + 1` or cached `_size` counter |
| `toArray()` | $O(k)$ | $O(k)$ | Copies elements bottom-to-top for rendering snapshots |
| **Space Complexity** | $O(C) = O(N^2)$ | $O(k) \le O(N^2)$ | `ArrayStack` reserves $N^2$ slots upfront; `LinkedStack` uses $O(k)$ nodes |

---

## 5. Project Structure & How to Run

```text
Freedox/
├── index.html   # Home screen, sidebar menu, views, canvas, STACK panel, test & history tables
├── style.css    # Dark game theme, responsive layout, push/pop animations, toast styles
├── stack.js     # ArrayStack and LinkedStack implementations from scratch
├── maze.js      # N x N Maze model, recursive backtracker, wall/A/B editing, BFS hasPath()
├── solver.js    # Step-by-step DFS SpiderSolver engine (PUSH / POP / DONE / NO_SOLUTION)
├── app.js       # Animation loop, STACK panel, localStorage CRUD, Maze Editor, Test runner
└── README.md    # Project documentation
```

### How to Run
No build step, server, or external dependencies are required:
1. Open `index.html` directly in any modern web browser (Chrome, Edge, Firefox, Safari).
2. Choose any option from the **FREEDOX** Home Menu to start playing, editing mazes, viewing records, or running automated tests.

---

## 6. Menu Options & CRUD Operations

### Main Menu (Home Screen & In-Game Sidebar)
- **Mode Selector:** Switch between **Play Manually** (default — move with Arrow keys, WASD, or tap/click adjacent cells; `Backspace` or **Undo / Backtrack** pops dead ends; **Hint** highlights the next open cell or backtrack cell for 2 seconds; **Solve for me** hands over the current stack state to the auto solver) and **Watch Auto Solver** (automated DFS animation with Play, Pause, Step, and Speed slider).
- **New Game:** Generates a random perfect $N \times N$ maze (starts idle at **A** in Manual mode, or auto-solves in Watch Auto Solver mode). **Reset** always starts a fresh maze with the spider idle at **A** waiting for input.
- **Load Saved Maze:** Displays all mazes saved in `localStorage` with size, path validity badge, and Play/Edit/Rename/Delete actions.
- **Maze Editor:** Interactive custom maze builder where you can toggle interior walls, relocate Start **A** and Exit **B**, clear/randomize walls, validate `A → B` reachability, and save or play immediately.
- **View Records:** Displays summary metrics and a **Game History** table of completed runs (`Maze Name`, `Size`, `Mode`, `Stack Type`, `Total Moves`, `Dead Ends`, `Path Length`, `Date`).
- **Settings:** Switch between `ArrayStack` and `LinkedStack`, configure default grid size (`5`–`20`), adjust animation speed, and test stack error diagnostics (`Stack overflow`, `Stack empty - nothing to pop`).
- **Test Cases:** Executes 7 automated verification tests and prints a detailed pass/fail results table.
- **Exit:** Returns to the Home Screen (or closes out to the session-ended screen from Home).

### CRUD Summary (`localStorage`)
- **CREATE:** Generate random mazes (`5×5` to `20×20`) or draw custom mazes in the Maze Editor; save mazes with custom names (`freedox_saved_mazes_v1`).
- **READ:** Browse saved mazes, inspect live vertical stack frames and scrolling operation logs, view final `A → B` coordinate paths, and review the Game History table (`freedox_game_history_v1`).
- **UPDATE:** Click between cells in the Maze Editor to add/remove walls, move Start **A** or Exit **B** (with automatic BFS path re-validation warning if disconnected), rename saved mazes, and change speed or stack implementation (`freedox_settings_v1`).
- **DELETE:** Delete individual saved mazes, delete individual history records, clear all history, or reset the active maze back to start **A** / blank editor state.

---

## 7. Sample Output & Automated Test Results

### Sample Operation Log
```text
1. PUSH (0,0) (start at A)
2. PUSH (0,1)
3. PUSH (0,2)
4. POP (0,2): dead end
5. POP (0,1): dead end
6. PUSH (1,0)
...
19. DONE (9,9): Spider is FREE!
```

### Automated Test Cases (`Test Cases` View)
| Test Case | Maze Size | Stack Type | Expected Behaviour |
| :--- | :--- | :--- | :--- |
| 1. Random 5×5 Perfect Maze | 5×5 | ArrayStack | `DONE` with continuous valid path `A → B` |
| 2. Random 10×10 Perfect Maze | 10×10 | ArrayStack | `DONE` with continuous valid path `A → B` |
| 3. Random 20×20 Perfect Maze | 20×20 | ArrayStack | `DONE` with continuous valid path `A → B` |
| 4. Directly Reachable Exit | 5×5 | LinkedStack | Reaches adjacent exit `B` in `1` move, `0` dead ends |
| 5. Custom Many-Dead-Ends Maze | 7×7 | ArrayStack | Backtracks out of $\ge 4$ dead-end cells and reaches `B` |
| 6. Unsolvable Maze (Blocked Exit) | 5×5 | LinkedStack | Emits `NO_SOLUTION` (`No path exists from A to B`) |
| 7. ArrayStack vs LinkedStack + Guards | 10×10 | Both | Identical path/moves/dead ends; overflow & empty-pop guards pass |
