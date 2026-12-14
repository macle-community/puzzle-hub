/**
 * Roundabout rush: game rules and movement.
 * No DOM, Vue or uni APIs here, so it runs on every uni-app target and in tests.
 * All coordinates are in a 362 x 625 logical board.
 */

export const BOARD = { width: 362, height: 625 } as const
export const RING = { cx: 181, cy: 270, radius: 107 } as const

const ENTRY_X = 147
const QUEUE_Y = 422        // head of the waiting line
const QUEUE_GAP = 34.5     // spacing in the line
const QUEUE_SPEED = 320    // px/s when the line moves up
const MIN_HEADWAY = 36     // room needed behind the previous car
const HIT = 15.5           // collision distance
const STEP = 1 / 120       // fixed simulation step, seconds

export interface Level {
    cars: number
    speed: number                       // px/s
    groups: Array<[deg: number, count: number]>  // blue traffic
}

export const LEVELS: Level[] = [
    { cars: 8, speed: 105, groups: [[180, 3], [0, 3]] },
    { cars: 10, speed: 120, groups: [[180, 3], [0, 4]] },
    { cars: 10, speed: 130, groups: [[200, 3], [80, 3], [320, 2]] },
    { cars: 12, speed: 145, groups: [[180, 4], [60, 3], [300, 3]] },
    { cars: 14, speed: 160, groups: [[210, 3], [120, 3], [30, 3], [300, 3]] }
]

export type CarColor = 'blue' | 'orange' | 'green'
export type GameState = 'idle' | 'play' | 'crashed' | 'cleared'
export type GameEvent = 'send' | 'exit' | 'crash' | 'clear'

export interface Pose { x: number; y: number; angle: number }  // angle in radians, 0 = right
export interface Car extends Pose { id: number; color: CarColor }
interface TrafficCar extends Car { theta: number }
interface QueueCar extends Car { s: number }          // distance driven on the route

/* ---------- route: queue -> ring -> exit ---------- */
type Point = [number, number]

function cubic(p0: Point, p1: Point, p2: Point, p3: Point, n = 40): Point[] {
    return Array.from({ length: n }, (_, i) => {
        const t = (i + 1) / n
        const u = 1 - t
        const mix = (k: 0 | 1) =>
            u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]
        return [mix(0), mix(1)] as Point
    })
}

function buildRoute() {
    const { cx, cy, radius: r } = RING
    const halfLap: Point[] = Array.from({ length: 180 }, (_, i) => {
        const a = Math.PI / 2 - (Math.PI * (i + 1)) / 180
        return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
    })
    const points: Point[] = [
        [ENTRY_X, QUEUE_Y],
        [ENTRY_X, 405],
        ...cubic([ENTRY_X, 405], [ENTRY_X, 385], [162, cy + r], [cx, cy + r]),
        ...halfLap,
        ...cubic([cx, cy - r], [162, cy - r], [ENTRY_X, 150], [ENTRY_X, 120]),
        [ENTRY_X, -40]
    ]
    const lengths = [0]
    for (let i = 1; i < points.length; i++) {
        lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
    }
    return { points, lengths, total: lengths[lengths.length - 1] }
}

const ROUTE = buildRoute()

export function poseOnRoute(s: number): Pose {
    const { points, lengths, total } = ROUTE
    const d = Math.min(Math.max(s, 0), total)
    let lo = 0
    let hi = lengths.length - 1
    while (hi - lo > 1) {
        const mid = (lo + hi) >> 1
        if (lengths[mid] <= d) lo = mid
        else hi = mid
    }
    const [ax, ay] = points[lo]
    const [bx, by] = points[hi]
    const t = (d - lengths[lo]) / (lengths[hi] - lengths[lo] || 1)
    return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, angle: Math.atan2(by - ay, bx - ax) }
}

function poseOnRing(theta: number): Pose {
    return {
        x: RING.cx + RING.radius * Math.cos(theta),
        y: RING.cy + RING.radius * Math.sin(theta),
        angle: theta - Math.PI / 2
    }
}

/* each car is treated as two circles, front and rear */
function collided(a: Pose, b: Pose): boolean {
    for (const i of [-7, 7]) {
        for (const j of [-7, 7]) {
            const dx = a.x + i * Math.cos(a.angle) - b.x - j * Math.cos(b.angle)
            const dy = a.y + i * Math.sin(a.angle) - b.y - j * Math.sin(b.angle)
            if (dx * dx + dy * dy < HIT * HIT) return true
        }
    }
    return false
}

/* ---------- engine ---------- */
export class RoundaboutEngine {
    state: GameState = 'idle'
    level = 0
    remaining = 0
    crashPoint: { x: number; y: number } | null = null

    private traffic: TrafficCar[] = []
    private queue: QueueCar[] = []
    private movers: QueueCar[] = []
    private pending = 0
    private nextId = 0

    constructor(level = 0, private onEvent: (e: GameEvent) => void = () => { }) {
        this.load(level)
    }

    /** Reset the board. Traffic moves, but cars cannot be sent until start(). */
    load(level: number): void {
        this.level = Math.min(Math.max(Math.floor(level) || 0, 0), LEVELS.length - 1)
        const cfg = LEVELS[this.level]
        this.state = 'idle'
        this.remaining = cfg.cars
        this.crashPoint = null
        this.pending = 0
        this.movers = []

        this.traffic = []
        for (const [deg, count] of cfg.groups) {
            for (let i = 0; i < count; i++) {
                const theta = (deg * Math.PI) / 180 + (i * 33) / RING.radius
                this.traffic.push({ id: this.nextId++, color: 'blue', theta, ...poseOnRing(theta) })
            }
        }
        this.queue = Array.from({ length: cfg.cars }, (_, i): QueueCar => ({
            id: this.nextId++,
            color: i % 2 ? 'green' : 'orange',
            s: 0,
            x: ENTRY_X,
            y: QUEUE_Y + i * QUEUE_GAP,
            angle: -Math.PI / 2
        }))
    }

    start(): void {
        this.load(this.level)
        this.state = 'play'
    }

    /** Release the car at the head of the line. Returns false if it is not ready. */
    send(): boolean {
        if (this.state !== 'play' || !this.queue.length) return false
        if (this.queue[0].y > QUEUE_Y + 0.5) return false
        const ahead = this.movers[this.movers.length - 1]
        if (ahead && ahead.s < MIN_HEADWAY) return false
        this.movers.push(this.queue.shift()!)
        this.onEvent('send')
        return true
    }

    /** Advance by the real time elapsed since the last call, in seconds. */
    tick(elapsed: number): void {
        this.pending += Math.min(Math.max(elapsed, 0), 0.1)
        while (this.pending >= STEP) {
            this.pending -= STEP
            if (this.state === 'idle' || this.state === 'play') this.step(STEP)
        }
    }

    get cars(): Car[] {
        return [...this.traffic, ...this.movers, ...this.queue]
    }

    private step(dt: number): void {
        const speed = LEVELS[this.level].speed

        for (const car of this.traffic) {
            car.theta -= (speed / RING.radius) * dt   // anticlockwise on screen
            Object.assign(car, poseOnRing(car.theta))
        }
        if (this.state !== 'play') return

        this.queue.forEach((car, i) => {
            car.y = Math.max(QUEUE_Y + i * QUEUE_GAP, car.y - QUEUE_SPEED * dt)
        })
        for (const car of this.movers) {
            car.s += speed * dt
            Object.assign(car, poseOnRoute(car.s))
        }

        // remove finished cars before checking crashes
        this.movers = this.movers.filter(car => {
            if (car.s < ROUTE.total) return true
            this.remaining--
            this.onEvent('exit')
            return false
        })

        for (let i = 0; i < this.movers.length; i++) {
            const a = this.movers[i]
            const b: Car | undefined =
                this.traffic.find(t => collided(a, t)) ?? this.movers.slice(i + 1).find(m => collided(a, m))
            if (b) {
                this.crashPoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
                this.state = 'crashed'
                this.onEvent('crash')
                return
            }
        }

        if (this.remaining === 0) {
            this.state = 'cleared'
            this.onEvent('clear')
        }
    }
}
