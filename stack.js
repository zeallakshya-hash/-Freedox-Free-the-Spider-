/**
 * stack.js
 * --------
 * Custom Stack data structure implementations for "Freedox - Free the Spider".
 *
 * Neither implementation uses JavaScript's built-in Array.prototype.push or
 * Array.prototype.pop as the underlying stack mechanism.
 *
 * Shared Stack Interface:
 *   - push(cell)   : Insert a cell onto the top of the stack.
 *   - pop()        : Remove and return the top cell (or null if empty).
 *   - peek()       : Return the top cell without removing it (or null if empty).
 *   - isEmpty()    : Return true if the stack has no elements.
 *   - isFull()     : Return true if the stack has reached capacity (ArrayStack only; false for LinkedStack).
 *   - size()       : Return the current number of elements in the stack.
 *   - toArray()    : Return a new array of elements ordered from bottom to top.
 *   - clear()      : Remove all elements from the stack.
 */

/**
 * ArrayStack
 * ----------
 * Fixed-size array-backed stack controlled by an explicit `top` index.
 *
 * - `this.top` starts at -1, meaning the stack is empty.
 * - Pushing increments `top` by 1 and writes directly into `items[top]`.
 * - Popping reads `items[top]`, clears the slot to release the reference,
 *   and decrements `top` by 1.
 * - Time complexity: O(1) for push, pop, peek, isEmpty, isFull, size.
 */
class ArrayStack {
  /**
   * @param {number} [capacity=400] - Maximum number of elements (default supports up to a 20x20 grid).
   */
  constructor(capacity = 400) {
    if (!Number.isInteger(capacity) || capacity <= 0) {
      throw new Error('ArrayStack capacity must be a positive integer.');
    }
    this.capacity = capacity;
    // Fixed-size pre-allocated backing array (slots accessed strictly by index).
    this.items = new Array(capacity);
    // Index of the current top element; -1 indicates an empty stack.
    this.top = -1;
  }

  /**
   * Push a cell onto the top of the stack.
   * Advances `top` first, then stores the value at `items[top]`.
   * Throws an error on stack overflow (when `isFull()` is true).
   * @param {*} cell
   */
  push(cell) {
    if (this.isFull()) {
      throw new Error('Stack overflow: ArrayStack has reached its fixed capacity.');
    }
    this.top += 1;
    this.items[this.top] = cell;
  }

  /**
   * Remove and return the top cell from the stack.
   * Reads `items[top]`, nulls the slot to avoid retaining stale references,
   * and decrements `top`. Returns null if the stack is empty.
   * @returns {*|null}
   */
  pop() {
    if (this.isEmpty()) {
      return null;
    }
    const cell = this.items[this.top];
    this.items[this.top] = undefined;
    this.top -= 1;
    return cell;
  }

  /**
   * Return the top cell without modifying the stack.
   * Returns null if the stack is empty.
   * @returns {*|null}
   */
  peek() {
    if (this.isEmpty()) {
      return null;
    }
    return this.items[this.top];
  }

  /**
   * Check whether the stack contains zero elements.
   * @returns {boolean}
   */
  isEmpty() {
    return this.top === -1;
  }

  /**
   * Check whether the fixed-size array is completely full.
   * @returns {boolean}
   */
  isFull() {
    return this.top === this.capacity - 1;
  }

  /**
   * Return the number of elements currently stored in the stack.
   * @returns {number}
   */
  size() {
    return this.top + 1;
  }

  /**
   * Return a snapshot array of the stack ordered from bottom (index 0)
   * to top (index size - 1). Uses direct index assignment rather than Array.push.
   * @returns {Array}
   */
  toArray() {
    const count = this.size();
    const result = new Array(count);
    for (let i = 0; i < count; i += 1) {
      result[i] = this.items[i];
    }
    return result;
  }

  /**
   * Reset the stack to empty by clearing stored slots and resetting `top` to -1.
   */
  clear() {
    for (let i = 0; i <= this.top; i += 1) {
      this.items[i] = undefined;
    }
    this.top = -1;
  }
}

/**
 * StackNode
 * ---------
 * Singly linked list node used internally by LinkedStack.
 */
class StackNode {
  /**
   * @param {*} value
   * @param {StackNode|null} [next=null]
   */
  constructor(value, next = null) {
    this.value = value;
    this.next = next;
  }
}

/**
 * LinkedStack
 * -----------
 * Singly linked list-backed stack using a `head` pointer.
 *
 * - `this.head` always points to the top node of the stack (or null if empty).
 * - Pushing allocates a new StackNode pointing to the current `head`, then
 *   reassigns `head` to the new node (O(1) time, no capacity limit).
 * - Popping reads `head.value` and advances `head = head.next` (O(1) time).
 */
class LinkedStack {
  constructor() {
    // Pointer to the top node of the linked list; null when empty.
    this.head = null;
    // Cached node count so size() runs in O(1) time.
    this._size = 0;
  }

  /**
   * Push a cell onto the top of the stack by prepending a new node at `head`.
   * @param {*} cell
   */
  push(cell) {
    const newNode = new StackNode(cell, this.head);
    this.head = newNode;
    this._size += 1;
  }

  /**
   * Remove and return the top cell by advancing `head` to `head.next`.
   * Returns null if the stack is empty.
   * @returns {*|null}
   */
  pop() {
    if (this.isEmpty()) {
      return null;
    }
    const cell = this.head.value;
    this.head = this.head.next;
    this._size -= 1;
    return cell;
  }

  /**
   * Return the value stored at `head` without removing it.
   * Returns null if the stack is empty.
   * @returns {*|null}
   */
  peek() {
    if (this.isEmpty()) {
      return null;
    }
    return this.head.value;
  }

  /**
   * Check whether `head` is null (no nodes in the stack).
   * @returns {boolean}
   */
  isEmpty() {
    return this.head === null;
  }

  /**
   * LinkedStack grows dynamically and has no fixed capacity;
   * included so ArrayStack and LinkedStack share an identical interface.
   * @returns {boolean}
   */
  isFull() {
    return false;
  }

  /**
   * Return the current number of nodes in the stack.
   * @returns {number}
   */
  size() {
    return this._size;
  }

  /**
   * Traverse from `head` (top) to tail (bottom) and place elements in reverse
   * indices of a pre-sized array so the returned array is ordered bottom to top.
   * @returns {Array}
   */
  toArray() {
    const result = new Array(this._size);
    let current = this.head;
    let index = this._size - 1;
    while (current !== null) {
      result[index] = current.value;
      current = current.next;
      index -= 1;
    }
    return result;
  }

  /**
   * Drop the `head` reference and reset `_size` to 0.
   */
  clear() {
    this.head = null;
    this._size = 0;
  }
}

// Support Node/CommonJS environments for testing while remaining browser-global compatible.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ArrayStack, LinkedStack, StackNode };
}
