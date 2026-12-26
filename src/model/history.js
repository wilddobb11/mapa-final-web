// A bounded stack; the store keeps one for undo and one for redo.

export function createHistory(limit = 60) {
  const stack = [];
  return {
    record(snapshot) {
      stack.push(snapshot);
      if (stack.length > limit) stack.shift();
    },
    undo() {
      return stack.length > 0 ? stack.pop() : null;
    },
    canUndo() {
      return stack.length > 0;
    },
  };
}
