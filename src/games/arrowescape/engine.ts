export type Point = [number, number]

export interface Arrow {
  id: number
  dir: number
  cells: Point[] // head first
  ray: number[] // cell indexes between head and board edge
  alive: boolean
}

export interface Puzzle {
  w: number
  h: number
  grid: number[] // arrow id per cell, -1 = empty
  arrows: Arrow[]
}

const DIRS: readonly Point[] = [[1, 0], [0, 1], [-1, 0], [0, -1]]

const shuffle = <T>(a: T[]): T[] => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function sizeForLevel(level: number) {
  const w = Math.min(8 + Math.floor(level / 6), 20)
  return { w, h: Math.round(w * 1.5) }
}

/**
 * Each new arrow has a clear exit when it is placed, so removing
 * arrows in reverse order always solves the puzzle.
 */
export function generate(w: number, h: number): Puzzle {
  const grid = new Array<number>(w * h).fill(-1)
  const arrows: Arrow[] = []
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h

  const rayFrom = ([x, y]: Point, dir: number) => {
    const out: number[] = []
    const [dx, dy] = DIRS[dir]
    for (x += dx, y += dy; inside(x, y); x += dx, y += dy) out.push(y * w + x)
    return out
  }

  for (const start of shuffle([...grid.keys()])) {
    if (grid[start] >= 0) continue
    const head: Point = [start % w, Math.floor(start / w)]

    for (const dir of shuffle([0, 1, 2, 3])) {
      const ray = rayFrom(head, dir)
      if (ray.some(c => grid[c] >= 0)) continue

      const used = new Set([...ray, start])
      const free = (x: number, y: number) =>
        inside(x, y) && grid[y * w + x] < 0 && !used.has(y * w + x)

      const neck: Point = [head[0] - DIRS[dir][0], head[1] - DIRS[dir][1]]
      if (!free(...neck)) continue

      const cells: Point[] = [head, neck]
      used.add(neck[1] * w + neck[0])
      let heading = (dir + 2) % 4
      const length = 3 + Math.floor(Math.random() * 10)

      while (cells.length < length) {
        const [x, y] = cells[cells.length - 1]
        const turns = shuffle([(heading + 1) % 4, (heading + 3) % 4])
        const order = Math.random() < 0.6 ? [...turns, heading] : [heading, ...turns]
        const next = order.find(k => free(x + DIRS[k][0], y + DIRS[k][1]))
        if (next === undefined) break
        heading = next
        const cell: Point = [x + DIRS[next][0], y + DIRS[next][1]]
        cells.push(cell)
        used.add(cell[1] * w + cell[0])
      }

      const id = arrows.length
      for (const [x, y] of cells) grid[y * w + x] = id
      arrows.push({ id, dir, cells, ray, alive: true })
      break
    }
  }

  // Fill gaps by lengthening tails without breaking solvability.
  for (let changed = true; changed; ) {
    changed = false
    for (const a of arrows) {
      const [x, y] = a.cells[a.cells.length - 1]
      if (a.cells.length > 16) continue
      for (const [dx, dy] of shuffle([...DIRS])) {
        const nx = x + dx
        const ny = y + dy
        const c = ny * w + nx
        if (!inside(nx, ny) || grid[c] >= 0) continue
        if (arrows.slice(a.id).some(b => b.ray.includes(c))) continue
        a.cells.push([nx, ny])
        grid[c] = a.id
        changed = true
        break
      }
    }
  }

  return { w, h, grid, arrows }
}

/** Number of empty cells before the first blocker, or -1 if the exit is clear. */
export const blockedAt = (p: Puzzle, a: Arrow) => a.ray.findIndex(c => p.grid[c] >= 0)

export function removeArrow(p: Puzzle, a: Arrow) {
  a.alive = false
  for (const [x, y] of a.cells) p.grid[y * p.w + x] = -1
}

export function reset(p: Puzzle) {
  for (const a of p.arrows) {
    a.alive = true
    for (const [x, y] of a.cells) p.grid[y * p.w + x] = a.id
  }
}

export function tipAt(a: Arrow, offset: number): Point {
  const [x, y] = a.cells[0]
  const [dx, dy] = DIRS[a.dir]
  return [x + dx * offset, y + dy * offset]
}

export const trackPoints = (a: Arrow, offset: number) =>
  [...a.cells].reverse().concat([tipAt(a, offset)]).join(' ')

export function headPoints(a: Arrow, offset: number) {
  const [x, y] = tipAt(a, offset)
  const [dx, dy] = DIRS[a.dir]
  return `${x + dx * 0.42},${y + dy * 0.42} ${x - dy * 0.3},${y + dx * 0.3} ${x + dy * 0.3},${y - dx * 0.3}`
}
