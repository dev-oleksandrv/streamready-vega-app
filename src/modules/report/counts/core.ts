// Anonymous counts 1.1.0

/*
 * Each milestone at most once per installation, with no identifier of the TV or the person. No dependencies.
 * This file keeps the record on the TV and sends it. Which milestones there are is up to the file that calls `createCore`.
 *
 * `mark` and `update` only change memory. Storage and network are touched by `flush`, so the app decides when,
 * and by `setEnabled`. Nothing here throws or rejects.
 */

/** Gives the HTTP status. May reject or never settle. */
export type Send = (body: string, signal: AbortSignal) => Promise<number>;

export interface CoreOptions {
  app: string;
  /** Three numbers: "1.2.0". */
  version: string;
  /** A test build. */
  test: boolean;
  /** AsyncStorage fits. */
  storage: {getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<unknown>};
  send: Send;
  /** Date.now fits. */
  now: () => number;
  /**
   * Whether this TV may be counted at all. Asked before every use. While it is false or throws, nothing is noted, read,
   * written or sent, and what happens then is never made up for.
   */
  allowed: () => boolean;
  /** Asked when there is no record of the counters yet. false: this installation is never counted. */
  isFresh: () => boolean | Promise<boolean>;
}

/** One mark, on a day that is possible and not before the first start. */
export interface Moment {
  event: string;
  detail: string | undefined;
  /** Whole days since the first start. */
  age: number;
  /** The first mark of this installation: its day has just become the first one. */
  isFirst: boolean;
  /** Milestones that have happened, sent or not. */
  done: readonly string[];
  numbers: Readonly<Record<string, number>>;
  /** The milestone has happened. Only the first time counts. */
  add(event: string, detail?: string): void;
}

export interface Rules {
  /** Whole numbers to keep on the TV too, as they are at the first start. */
  numbers: Record<string, number>;
  /** Decides which milestones a mark gives. */
  note(moment: Moment): void;
}

export interface Core {
  mark(event: string, detail?: string): void;
  /** Changes the numbers of the rules. */
  update(change: (numbers: Record<string, number>) => void): void;
  /** false: forgets what waits, stops the request under way and sends nothing more. */
  setEnabled(on: boolean): void;
  /** The switch. true until the first `flush` has read the choice, false where counting is not allowed. */
  readonly enabled: boolean;
  /** Saves and sends. Call it after the first frame and when a short write does no harm. No need to wait for it. */
  flush(): Promise<void>;
}

/** The address of the receiver. It is written only here. */
export const RECEIVER = 'https://vtv-counters.pages.dev/v1/count';

export const sendTo =
  (url: string): Send =>
  async (body, signal) => {
    // The User-Agent of the system names the model of the TV.
    const headers = {'Content-Type': 'application/json', 'User-Agent': 'vtv-counters/1'};
    return (await fetch(url, {method: 'POST', headers, body, signal, credentials: 'omit'})).status;
  };

const KEY = 'vtv.counters';
const TIMEOUT_MS = 10_000;
/** The receiver takes nothing older. */
const MAX_AGE_DAYS = 60;

/** A milestone that is not sent yet. */
interface Waiting {
  event: string;
  detail?: string;
  day: string;
  version: string;
  test: boolean;
}

/** What is on the device, next to `on`. A record without these parts belongs to an installation that is not counted. */
interface Kept {
  /** The version at the first start. */
  start: string;
  /** The day of the first start; null while the clock shows an impossible one. */
  first: string | null;
  /** Of the rules. In the record they stand between `first` and `done`, each under its own name. */
  numbers: Record<string, number>;
  /** Milestones that have happened, sent or not. */
  done: string[];
  queue: Waiting[];
}

const DAY = /^\d{4}-\d\d-\d\d$/;

function localDay(ms: number): string {
  const date = new Date(ms);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
/** Whole days since 1970, for the distance between two calendar days. */
const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;
/** 1970-01-01 was a Thursday. */
const mondayOf = (day: string) => {
  const n = dayNumber(day);
  return new Date((n - ((n + 3) % 7)) * 86_400_000).toISOString().slice(0, 10);
};
/** The counters did not exist before December 2026: an earlier day is a clock that is not set. */
const isPossible = (day: string) => DAY.test(day) && day >= '2026-12-01' && day < '2100';

const isText = (value: unknown): value is string => typeof value === 'string';
const isDay = (value: unknown) => isText(value) && DAY.test(value) && !Number.isNaN(dayNumber(value));

/** A damaged record is not counted: it is unknown what was sent. It is on only when that can be read. */
function readRecord(text: string, names: string[]): {on: boolean; kept: Kept | null} {
  try {
    const record = JSON.parse(text) as {on: unknown} & Omit<Kept, 'numbers'>;
    const {on, start, first, done, queue} = record;
    const numbers = Object.fromEntries(names.map(name => [name, (record as Record<string, unknown>)[name] as number]));
    const isWhole =
      on === true &&
      isText(start) &&
      (first === null || isDay(first)) &&
      Object.values(numbers).every(Number.isInteger) &&
      Array.isArray(done) &&
      done.every(isText) &&
      Array.isArray(queue) &&
      queue.every(one => isText(one?.event) && isDay(one.day) && isText(one.version));
    return {on: on === true, kept: isWhole ? {start, first, numbers, done, queue} : null};
  } catch {
    return {on: false, kept: null};
  }
}

export function createCore({app, version, test, storage, send, now, allowed, isFresh}: CoreOptions, rules: Rules): Core {
  let on = true;
  /** The person has used the switch since the start: that is newer than the record. */
  let isChosen = false;
  /** null: unknown before `isOpen`, not counted after it. */
  let kept: Kept | null = null;
  let isOpen = false;
  let opening: Promise<void> | null = null;
  /** What happened before the record was read. */
  let early: (() => void)[] = [];
  /** Not accepted since the start: they wait for the next one. */
  const tried = new Set<string>();
  let request: AbortController | null = null;

  const isAllowed = () => {
    try {
      return allowed() === true;
    } catch {
      return false;
    }
  };

  const textOf = (record: Kept | null) => {
    if (!on || !record) return JSON.stringify({on});
    const {start, first, numbers, done, queue} = record;
    return JSON.stringify({on, start, first, ...numbers, done, queue});
  };

  let written = '';
  let writing = Promise.resolve(true);
  /** One at a time, always the newest. false: it did not reach the device. */
  const save = () =>
    (writing = writing.then(async () => {
      if (!isAllowed() || (on && !isOpen)) return false;
      const text = textOf(kept);
      if (text === written) return true;
      try {
        await storage.setItem(KEY, text);
        written = text;
        return true;
      } catch {
        return false;
      }
    }));

  /** Tries again at the next `flush` when storage does not answer: writing over an unread record would count twice. */
  const open = () => (opening ??= read().finally(() => (opening = null)));
  async function read(): Promise<void> {
    if (isOpen || !isAllowed()) return;
    let text: string | null;
    try {
      text = await storage.getItem(KEY);
    } catch {
      return;
    }
    if (text !== null) {
      const record = readRecord(text, Object.keys(rules.numbers));
      kept = record.kept;
      if (!isChosen) {
        on = record.on;
        written = text;
      }
      if (kept && !on) kept.queue = [];
    } else if (await answerOf(isFresh)) {
      kept = {start: version, first: null, numbers: {...rules.numbers}, done: [], queue: []};
    }
    isOpen = true;
    early.forEach(change => change());
    early = [];
  }

  function add(event: string, day: string, detail?: string): void {
    if (!kept || kept.done.includes(event)) return;
    kept.done.push(event);
    if (!on) return;
    kept.queue.push({event, ...(detail === undefined ? null : {detail}), day, version, test});
  }

  function note(event: string, day: string, detail?: string): void {
    if (!kept || !isPossible(day)) return;
    const isFirst = !kept.first;
    const first = (kept.first ||= day);
    const age = dayNumber(day) - dayNumber(first);
    // The clock went back behind the first start.
    if (age < 0) return;
    const {done, numbers} = kept;
    rules.note({event, detail, age, isFirst, done, numbers, add: (name, said) => add(name, day, said)});
  }

  /** The only place that decides what leaves the TV. */
  const bodyOf = ({event, detail, day, version, test}: Waiting, {start}: Kept, first: string) =>
    JSON.stringify({
      app,
      version,
      event,
      detail, // left out when there is none
      day,
      week: mondayOf(first),
      start,
      early: dayNumber(day) - dayNumber(first) < 7,
      test: test === true,
    });

  /** 0: no answer. */
  async function post(body: string): Promise<number> {
    const abort = (request = new AbortController());
    let stop = () => {};
    // The race gives an answer even when `send` ignores the signal.
    const timeout = new Promise<number>(resolve => {
      const timer = setTimeout(() => {
        resolve(0);
        abort.abort();
      }, TIMEOUT_MS);
      stop = () => clearTimeout(timer);
    });
    try {
      return await Promise.race([send(body, abort.signal), timeout]);
    } catch {
      return 0;
    } finally {
      stop();
      request = null;
    }
  }

  let sending = Promise.resolve();
  async function sendAll(batch: Waiting[]): Promise<void> {
    for (const one of batch) {
      if (!on || !isAllowed() || !kept?.first) return;
      if (tried.has(one.event) || !kept.queue.includes(one)) continue;
      const status = await post(bodyOf(one, kept, kept.first));
      if (status !== 204 && status !== 400) {
        // The rest would hardly do better.
        batch.forEach(({event}) => tried.add(event));
        return;
      }
      kept.queue = kept.queue.filter(other => other !== one);
      await save();
    }
  }

  async function flush(): Promise<void> {
    await open();
    if (!isOpen || !isAllowed()) return;
    if (kept) {
      const today = dayNumber(localDay(now()));
      kept.queue = kept.queue.filter(({day}) => !(today - dayNumber(day) > MAX_AGE_DAYS));
    }
    const batch = kept?.queue ?? [];
    // Unsaved, it would be sent again after a restart.
    if (!(await save())) return;
    await (sending = sending.then(() => sendAll(batch)));
  }

  const later = (change: () => void) => {
    if (!isAllowed()) return;
    if (isOpen) change();
    else early.push(change);
  };

  return {
    mark(event, detail) {
      const day = localDay(now());
      later(() => note(event, day, detail));
    },
    update: change =>
      later(() => {
        if (kept) change(kept.numbers);
      }),
    setEnabled(next) {
      if (!isAllowed()) return;
      on = next;
      isChosen = true;
      if (next) return void open().then(save);
      if (kept) kept.queue = [];
      request?.abort();
      void save();
    },
    get enabled() {
      return on && isAllowed();
    },
    flush,
  };
}

async function answerOf(question: () => boolean | Promise<boolean>): Promise<boolean> {
  try {
    return (await question()) === true;
  } catch {
    return false;
  }
}
