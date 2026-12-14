/**
 * Seeded random numbers for Daily and Weekly runs.
 *
 * Deal version 1 is the original LCG (period 233,280) with the original dealing rules. Deal
 * version 2 (the release after 1.6.0) uses mulberry32 (period 2^32) and the fair dealer in GameEngine. Daily
 * replays saved by 1.6.0 and earlier carry no version, so they are checked with version 1 and still pass.
 */
export const DEAL_VERSION_LEGACY = 1;
export const DEAL_VERSION = 2;
export type DealVersion = typeof DEAL_VERSION_LEGACY | typeof DEAL_VERSION;

const LCG_MOD = 233280;

export function normalizeDealVersion(v: unknown): DealVersion {
    return v === DEAL_VERSION_LEGACY ? DEAL_VERSION_LEGACY : DEAL_VERSION;
}

/** Spreads nearby seeds (20261214, 20261215) across the whole 32-bit range. */
export function mixSeed32(n: number): number {
    let h = ((Math.floor(Math.abs(n)) % 4294967296) >>> 0) ^ 0x9e3779b9;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
}

/** One mulberry32 step: returns the next state and a number in [0, 1). */
function mulberry32Step(state: number): { state: number; value: number } {
    const s = (state + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return { state: s, value: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
}

export class PRNG {
    private state: number;
    private version: DealVersion;

    constructor(seed: number = 0, version: DealVersion = DEAL_VERSION) {
        this.version = version;
        this.state = 0;
        this.setSeed(seed, version);
    }

    next() {
        if (this.version === DEAL_VERSION_LEGACY) {
            this.state = (this.state * 9301 + 49297) % LCG_MOD;
            return this.state / LCG_MOD;
        }
        const step = mulberry32Step(this.state);
        this.state = step.state;
        return step.value;
    }

    /** Starts the stream for a seed (a date number). */
    setSeed(seed: number, version: DealVersion = this.version) {
        this.version = version;
        const safe = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) : 0;
        // Version 2 keeps the seed as the state: mulberry32 mixes on every draw, so nearby dates
        // still give unrelated streams, and getSeed() right after setSeed() gives the seed back.
        this.state = version === DEAL_VERSION_LEGACY ? safe % LCG_MOD : (safe % 4294967296) >>> 0;
    }

    /** Puts back a state read with getSeed(), without mixing it again. */
    setState(state: number, version: DealVersion = this.version) {
        this.version = version;
        const safe = Number.isFinite(state) ? Math.abs(Math.floor(state)) : 0;
        this.state = version === DEAL_VERSION_LEGACY ? safe % LCG_MOD : (safe % 4294967296) >>> 0;
    }

    /** The current internal state (not the starting seed). */
    getSeed(): number {
        return this.state;
    }

    getVersion(): DealVersion {
        return this.version;
    }
}

export const globalPRNG = new PRNG();
export let usePRNG = false;

export function setUsePRNG(val: boolean, seed?: number, version: DealVersion = DEAL_VERSION) {
    usePRNG = Boolean(val);
    if (seed !== undefined && Number.isFinite(seed)) {
        globalPRNG.setSeed(seed, version);
    }
}

export function getPRNGState(): { usePRNG: boolean; seed: number; dealVersion: DealVersion } {
    return { usePRNG, seed: globalPRNG.getSeed(), dealVersion: globalPRNG.getVersion() };
}

export function restorePRNGState(state: { usePRNG: boolean; seed: number; dealVersion?: DealVersion }): void {
    usePRNG = Boolean(state.usePRNG);
    globalPRNG.setState(state.seed, normalizeDealVersion(state.dealVersion ?? globalPRNG.getVersion()));
}

export function gameRandom() {
    if (usePRNG) {
        return globalPRNG.next();
    }
    return Math.random();
}

/**
 * A second stream for a seeded run's re-deals. It starts from the main stream's state, so every
 * player who needs the same re-deal gets the same pieces, and the main stream (the pieces every
 * player shares) does not move.
 */
export function createSideRandom(salt: number): () => number {
    let state = mixSeed32((globalPRNG.getSeed() ^ Math.imul(salt + 1, 0x27d4eb2d)) >>> 0);
    return () => {
        const step = mulberry32Step(state);
        state = step.state;
        return step.value;
    };
}

export function getDailySeed() {
    const d = new Date();
    return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}
/** Changes every Monday at 00:00 UTC, the same moment the Events timer counts down to. */
export function getWeeklySeed(now: number = Date.now()) {
    const day = Math.floor(now / 86_400_000);
    // 1 Jan 1970 was a Thursday, so +3 makes weeks start on Monday.
    return 7_000_000 + Math.floor((day + 3) / 7);
}
