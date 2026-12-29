import { Chess } from "chess.js";
import { validatePosition } from "../chess/position";
import { selectTrainingMove, strengthProfile } from "./legit";
import {
  defaults,
  ultraFast,
  type Candidate,
  type SearchResult,
  type Settings,
} from "../types";
export function parseInfo(line: string): Candidate | undefined {
  if (!line.startsWith("info ") || !line.includes(" pv ")) return;
  const value = (key: string) =>
    Number(line.match(new RegExp(`(?:^| )${key} (\\d+)`))?.[1] || 0);
  const score = line.match(
    / score (cp|mate) (-?\d+)(?: (lowerbound|upperbound))?/,
  );
  if (!score) return;
  return {
    rank: value("multipv") || 1,
    depth: value("depth"),
    cp: score[1] === "cp" ? +score[2] : undefined,
    mate: score[1] === "mate" ? +score[2] : undefined,
    bound: score[3],
    pv: line.split(" pv ")[1].trim().split(/\s+/),
    nodes: value("nodes"),
    time: value("time"),
    nps: value("nps"),
  };
}
export interface EngineWorker {
  postMessage(data: string): void;
  terminate(): void;
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}
interface Request {
  id: number;
  fen: string;
  settings: Settings;
  attempt: number;
}
export class Engine {
  private worker?: EngineWorker;
  private ready?: Promise<void>;
  private resolveReady?: () => void;
  private rejectReady?: (e: Error) => void;
  private generation = 0;
  private serial = 0;
  private hashSize?: number;
  private active?: {
    request: Request;
    lines: Map<number, Candidate>;
    candidateCount: number;
    legal: Set<string>;
    exact: Map<string, Candidate>;
    completedLines?: Candidate[];
  };
  private pending?: Request;
  private stopping = false;
  private startupTimer?: ReturnType<typeof setTimeout>;
  private searchTimer?: ReturnType<typeof setTimeout>;
  private stopTimer?: ReturnType<typeof setTimeout>;
  private cache = new Map<string, Candidate[]>();
  onResult: (r: SearchResult) => void = () => {};
  onStatus: (s: string) => void = () => {};
  onError: (message: string) => void = () => {};
  constructor(
    private factory: () => EngineWorker = () =>
      new Worker(
        "/tools/chess/stockfish.js",
      ) as unknown as EngineWorker,
  ) {}
  private key(fen: string, s: Settings) {
    return JSON.stringify([fen, s.preset, s.depth, s.time, s.multiPV, s.hash]);
  }
  load(): Promise<void> {
    if (this.ready) return this.ready;
    this.onStatus("Loading engine…");
    const ready = new Promise<void>((resolve, reject) => {
      this.resolveReady = resolve;
      this.rejectReady = reject;
    });
    this.ready = ready;
    const generation = ++this.generation;
    try {
      this.worker = this.factory();
      this.worker.onmessage = (e) => {
        if (generation === this.generation)
          String(e.data)
            .split("\n")
            .forEach((line) => this.receive(line.trim()));
      };
      this.worker.onerror = (e) => {
        if (generation === this.generation)
          this.failure(new Error(e.message || "The engine could not load."));
      };
      this.startupTimer = setTimeout(
        () => this.failure(new Error("The engine took too long to load.")),
        12000,
      );
      this.worker.postMessage("uci");
    } catch (e) {
      this.failure(e as Error);
    }
    // Keep a local promise: a synchronous worker failure clears this.ready.
    return ready;
  }
  private destroy() {
    ++this.generation;
    clearTimeout(this.startupTimer);
    clearTimeout(this.searchTimer);
    clearTimeout(this.stopTimer);
    this.worker?.terminate();
    this.worker = undefined;
    this.hashSize = undefined;
    this.ready = undefined;
    this.resolveReady = undefined;
    this.rejectReady = undefined;
    this.active = undefined;
    this.stopping = false;
  }
  private failure(error: Error) {
    const reject = this.rejectReady,
      request = this.pending || this.active?.request;
    this.destroy();
    this.pending = undefined;
    if (reject) reject(error);
    else if (request && request.id === this.serial)
      void this.recover(request, error);
    else this.onStatus("Engine ready");
  }
  private async recover(request: Request, error: Error) {
    if (request.id !== this.serial) return;
    if (request.attempt >= 1) {
      this.onStatus("Engine needs a retry");
      this.onError(
        "Could not analyze this position. Choose Retry to restart the engine.",
      );
      return;
    }
    request.attempt++;
    this.onStatus("Restarting engine…");
    this.destroy();
    this.pending = request;
    try {
      await this.ensure(request);
    } catch (e) {
      if (request.id === this.serial) {
        this.destroy();
        this.pending = undefined;
        this.onStatus("Engine needs a retry");
        this.onError(
          `Could not start the engine. Choose Retry. (${(e as Error).message || error.message})`,
        );
      }
    }
  }
  private async ensure(request: Request) {
    await this.load();
    if (request.id !== this.serial) return;
    if (this.active) {
      if (!this.stopping) this.stop();
    } else this.startPending();
  }
  async analyze(fen: string, settings: Settings): Promise<number> {
    fen = fen.trim().replace(/\s+/g, ' ');
    const invalid = validatePosition(fen);
    if (invalid) throw new Error(`Check the position: ${invalid}`);
    const bounded = (
      value: number,
      min: number,
      max: number,
      fallback: number,
    ) =>
      Number.isFinite(value)
        ? Math.max(min, Math.min(max, Math.round(value)))
        : fallback;
    settings = {
      ...settings,
      hash: bounded(settings.hash, 8, 128, defaults.hash),
      multiPV: bounded(settings.multiPV, 1, 3, defaults.multiPV),
      depth: bounded(settings.depth, 1, 60, defaults.depth),
      time: bounded(settings.time, 100, 120000, defaults.time),
    };
    // One principal variation maximizes depth within the short budget.
    // Training profiles still need their candidate pool to model strength.
    if (settings.preset === "ultra-fast") {
      Object.assign(settings, ultraFast);
    }
    const id = ++this.serial,
      request = { id, fen, settings: { ...settings }, attempt: 0 };
    this.pending = request;
    // Training choices are sampled anew, never replayed from analysis cache.
    const cached = strengthProfile(settings)
      ? undefined
      : this.cache.get(this.key(fen, settings));
    if (cached) {
      this.pending = undefined;
      if (this.active && !this.stopping) this.stop();
      queueMicrotask(() => {
        if (id === this.serial) {
          this.onResult({ id, fen, lines: cached, finished: true });
          this.onStatus("Ready");
        }
      });
      return id;
    }
    try {
      await this.ensure(request);
    } catch (e) {
      await this.recover(request, e as Error);
    }
    return id;
  }
  private stop() {
    if (!this.active || this.stopping) return;
    this.stopping = true;
    clearTimeout(this.searchTimer);
    this.worker?.postMessage("stop");
    this.stopTimer = setTimeout(
      () => this.failure(new Error("The previous engine search did not stop.")),
      2500,
    );
  }
  private receive(line: string) {
    if (line === "uciok") {
      this.worker?.postMessage("isready");
      return;
    }
    if (line === "readyok") {
      clearTimeout(this.startupTimer);
      const resolve = this.resolveReady;
      this.resolveReady = undefined;
      this.rejectReady = undefined;
      resolve?.();
      this.onStatus("Engine ready");
      return;
    }
    if (line.startsWith("bestmove")) {
      clearTimeout(this.searchTimer);
      clearTimeout(this.stopTimer);
      const active = this.active,
        wasStopping = this.stopping;
      this.active = undefined;
      this.stopping = false;
      if (active && !wasStopping && active.request.id === this.serial) {
        const { id, fen, settings } = active.request;
        const move = line.split(/\s+/)[1];
        if (!active.legal.has(move)) {
          void this.recover(active.request, new Error("Invalid bestmove."));
          return;
        }

        // A cutoff can interrupt MultiPV or revise the order of the last frame.
        // Trust bestmove, and never attach a different move's score to it.
        const profile = strengthProfile(settings);
        const best = active.exact.get(move);
        const frame = active.completedLines ?? [];
        let lines: Candidate[];
        if (profile) {
          lines = selectTrainingMove(fen, best?.mate !== undefined ? [best] : frame, profile);
        } else {
          // A partial final iteration can deepen only the winning move.
          // Keep the other lines from the last complete depth for comparison.
          const alternatives = frame
            .filter(l => l.pv[0] !== move)
            .slice(0, active.candidateCount - 1)
            .map((l, i) => ({ ...l, rank: i + 2 }));
          lines = best ? [{ ...best, rank: 1 }, ...alternatives] : [];
        }
        if (!lines.length) {
          lines = [{ rank: 1, depth: 0, pv: [move], nodes: 0, time: 0, nps: 0 }];
        }
        if (!profile && settings.preset !== "infinite") {
          this.cache.set(this.key(fen, settings), lines);
          if (this.cache.size > 32)
            this.cache.delete(this.cache.keys().next().value!);
        }
        this.onResult({ id, fen, lines, finished: true });
      }
      if (this.pending) this.startPending();
      else this.onStatus("Ready");
      return;
    }
    if (
      this.active &&
      !this.stopping &&
      this.active.request.id === this.serial
    ) {
      const info = parseInfo(line);
      const active = this.active;
      if (!info || info.bound || info.rank < 1 || info.rank > active.candidateCount ||
          !active.legal.has(info.pv[0])) return;
      active.lines.set(info.rank, info);
      active.exact.set(info.pv[0], info);
      if (active.lines.size === active.candidateCount && info.rank === active.candidateCount) {
        const frame = [...active.lines.values()];
        if (frame.every(l => l.depth === info.depth) &&
            new Set(frame.map(l => l.pv[0])).size === frame.length) {
          active.completedLines = frame.sort((a,b) => a.rank - b.rank);
        }
      }
      // No UI updates for provisional PVs. Only bestmove commits a result.
    }
  }
  private startPending() {
    const request = this.pending;
    this.pending = undefined;
    if (!request || request.id !== this.serial || !this.worker) return;
    const s = request.settings;
    const profile = strengthProfile(s);
    const legal = new Set(new Chess(request.fen).moves({verbose:true}).map(m => m.lan));
    if (!legal.size) { this.onStatus("Game over"); return; }
    const candidateCount = Math.min(profile?.candidates ?? s.multiPV, legal.size);
    this.active = { request, lines: new Map(), candidateCount, legal, exact: new Map() };
    // Reassigning Hash can reallocate the table and discard useful search work.
    if (this.hashSize !== s.hash) {
      this.worker.postMessage(`setoption name Hash value ${s.hash}`);
      this.hashSize = s.hash;
    }
    this.worker.postMessage(`setoption name MultiPV value ${candidateCount}`);
    // Prevent deeper analysis or stronger presets from supplying cached
    // tactical knowledge to a weaker training search at this position.
    if (profile) this.worker.postMessage("setoption name Clear Hash");
    this.worker.postMessage(`position fen ${request.fen}`);
    const ms = Math.max(100, Math.min(120000, s.time)),
      depth = s.preset === 'ultra-fast' ? Math.min(profile?.depth ?? s.depth, s.depth) : profile?.depth ?? s.depth;
    this.worker.postMessage(
      `go ${profile ? `depth ${depth} nodes ${profile.nodes} movetime ${ms}` : s.preset === "infinite" ? "infinite" : `depth ${depth} movetime ${ms}`}`,
    );
    this.onStatus("Analyzing…");
    if (profile || s.preset !== "infinite")
      this.searchTimer = setTimeout(
        () => this.failure(new Error("The engine did not finish this search.")),
        ms + 5000,
      );
  }
  cancel() {
    ++this.serial;
    this.pending = undefined;
    this.stop();
  }
  reset() {
    this.cancel();
    const reject = this.rejectReady;
    this.destroy();
    reject?.(new Error("Analysis was restarted."));
    this.cache.clear();
  }
  dispose() {
    this.reset();
  }
}
export function whiteScore(line: Candidate, fen: string): number {
  const sign = fen.split(" ")[1] === "w" ? 1 : -1;
  return (
    (line.mate !== undefined
      ? line.mate > 0
        ? 10000
        : -10000
      : line.cp || 0) * sign
  );
}
export function scoreText(line: Candidate, fen: string): string {
  if (line.cp === undefined && line.mate === undefined) return "…";
  if (line.mate !== undefined) {
    const white = whiteScore(line, fen) > 0;
    return `${white ? "+" : "−"}M${Math.abs(line.mate)}`;
  }
  const score = whiteScore(line, fen) / 100;
  return `${score > 0 ? "+" : ""}${score.toFixed(2)}`;
}
