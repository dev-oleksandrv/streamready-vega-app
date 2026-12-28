import {
  createReportStore,
  hydrateReportStore,
  REPORT_STORAGE_KEY,
} from '~/modules/report';
import {createMemoryStorage} from '~/shared/lib/storage';

async function hydrated(state?: unknown) {
  const storage = createMemoryStorage(
    state === undefined
      ? {}
      : {[REPORT_STORAGE_KEY]: JSON.stringify({state, version: 1})},
  );
  const store = createReportStore(storage);
  await hydrateReportStore(store);
  return {store, storage};
}

it('starts without an answer and with the counts on', async () => {
  const {store} = await hydrated();
  expect(store.getState()).toMatchObject({
    answer: undefined,
    countsOn: true,
    counted: [],
  });
});

it('keeps the first answer, also after a restart', async () => {
  const {store, storage} = await hydrated();
  store.getState().setAnswer('notInterested');
  store.getState().setAnswer('interested');
  expect(store.getState().answer).toBe('notInterested');
  const next = createReportStore(storage);
  await hydrateReportStore(next);
  expect(next.getState().answer).toBe('notInterested');
});

it.each([
  [
    {answer: 'maybe', countsOn: true, counted: ['report_seen', 'other']},
    {answer: undefined, countsOn: true, counted: ['report_seen']},
  ],
  [
    {answer: 'interested', countsOn: 'yes', counted: 3},
    {answer: 'interested', countsOn: false, counted: []},
  ],
])('damaged data %j', async (saved, expected) => {
  const {store} = await hydrated(saved);
  expect(store.getState()).toMatchObject(expected);
});
