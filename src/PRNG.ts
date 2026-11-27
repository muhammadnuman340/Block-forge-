export class PRNG {
    private seed: number;

    constructor(seed: number = 0) {
        this.seed = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) % 233280 : 0;
    }

    next() {
        this.seed = (this.seed * 9301 + 49297) % 233280;
        return this.seed / 233280;
    }

    setSeed(seed: number) {
        this.seed = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) % 233280 : 0;
    }

    getSeed(): number {
        return this.seed;
    }
}

export const globalPRNG = new PRNG();
export let usePRNG = false;

export function setUsePRNG(val: boolean, seed?: number) {
    usePRNG = Boolean(val);
    if (seed !== undefined && Number.isFinite(seed)) {
        globalPRNG.setSeed(seed);
    }
}

export function getPRNGState(): { usePRNG: boolean; seed: number } {
    return { usePRNG, seed: globalPRNG.getSeed() };
}

export function restorePRNGState(state: { usePRNG: boolean; seed: number }): void {
    usePRNG = Boolean(state.usePRNG);
    globalPRNG.setSeed(state.seed);
}

export function gameRandom() {
    if (usePRNG) {
        return globalPRNG.next();
    }
    return Math.random();
}

export function getDailySeed() {
    const d = new Date();
    return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}
export function getWeeklySeed() {
    const d = new Date();
    const startOfYear = new Date(d.getUTCFullYear(), 0, 1);
    const pastDaysOfYear = (d.getTime() - startOfYear.getTime()) / 86400000;
    const weekNum = Math.ceil((pastDaysOfYear + startOfYear.getUTCDay() + 1) / 7);
    return d.getUTCFullYear() * 1000 + weekNum;
}
