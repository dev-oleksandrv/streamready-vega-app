// Node typings are not in tsconfig (the app runs on Vega, not Node); jest provides both.
declare const __dirname: string;
const {execFileSync} = require('child_process') as {
  execFileSync: (file: string, args: string[], options: object) => string;
};

it('assets/sounds holds what scripts/sounds.mjs makes, within the loudness limits', () => {
  const script = `${__dirname}/../../scripts/sounds.mjs`;
  const table = execFileSync('node', [script, '--check'], {encoding: 'utf8'});
  expect(table.match(/\w+\.flac/g)).toEqual([
    'start.flac',
    'done.flac',
    'error.flac',
  ]);
});

// Makes this file a module, so its globals stay its own.
export {};
