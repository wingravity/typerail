interface Box {
  size: number;
}

class FixedBox implements Box {
  get size(): number {
    return 1;
  }
}

function grow(box: Box): void {
  box.size = 2;
}

export function proof(): number {
  const box = new FixedBox();
  grow(box);
  return box.size;
}
