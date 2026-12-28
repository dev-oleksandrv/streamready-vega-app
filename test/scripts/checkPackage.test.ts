// Node typings are not in tsconfig (the app runs on Vega, not Node); jest provides both.
declare const __dirname: string;
declare const process: {
  env: Record<string, string | undefined>;
  execPath: string;
};
const {spawnSync} = require('child_process') as {
  spawnSync: (
    file: string,
    args: string[],
    options: object,
  ) => {status: number; stdout: string; stderr: string};
};
const fs = require('fs') as {
  mkdtempSync: (prefix: string) => string;
  mkdirSync: (path: string, options: object) => void;
  writeFileSync: (path: string, text: string, options?: object) => void;
  readFileSync: (path: string, encoding: string) => string;
  rmSync: (path: string, options: object) => void;
};
const {tmpdir} = require('os') as {tmpdir: () => string};

const root = `${__dirname}/../..`;
const {vegaSdkVersion: SDK} = JSON.parse(
  fs.readFileSync(`${root}/vega-sdk-requirements.json`, 'utf8'),
) as {vegaSdkVersion: string};
const MARK = 'streamready-test-build zone=America/New_York';
const nodeDir = process.execPath.replace(/\/[^/]*$/, '');
let dir: string;

/** A vega that "unpacks" a folder, and a git that knows builds 5 and 7. */
beforeEach(() => {
  dir = fs.mkdtempSync(`${tmpdir()}/check-package-`);
  fs.mkdirSync(`${dir}/bin`, {recursive: true});
  const stub = (name: string, body: string) =>
    fs.writeFileSync(`${dir}/bin/${name}`, `#!/bin/bash\n${body}\n`, {
      mode: 0o755,
    });
  stub(
    'vega',
    '[ "$1" = --version ] && { echo 0.0.1; exit; }\ncp -R "$4" "$6"/',
  );
  stub(
    'git',
    '[ "$1" = tag ] && { echo v1.3.0+5; exit; }\nprintf "abc\\trefs/tags/v1.5.0+7\\nabc\\trefs/tags/v1.5.0+7^{}\\n"',
  );
});
afterEach(() => fs.rmSync(dir, {recursive: true, force: true}));

const run = (script: string, args: string[]) =>
  spawnSync('bash', [`${root}/scripts/${script}`, ...args], {
    encoding: 'utf8',
    env: {...process.env, PATH: `${dir}/bin:/usr/bin:/bin:${nodeDir}`},
  });
function check(
  kind: 'store' | 'test',
  {sdk = SDK, os = ['1.2', '2.0'], build = 8, code = ''} = {},
) {
  const app = `${dir}/app`;
  for (const folder of ['assets', 'meta-info', 'bundle']) {
    fs.mkdirSync(`${app}/${folder}`, {recursive: true});
  }
  fs.writeFileSync(`${app}/assets/kepler-sdk-version`, sdk);
  fs.writeFileSync(
    `${app}/meta-info/build-info.json`,
    JSON.stringify({
      data: {'build-number': build},
      os_version_registry: {os_versions: os},
    }),
  );
  fs.writeFileSync(`${app}/bundle/index.bundle`, `report_interested ${code}`);
  return run('check-package.sh', [kind, app]);
}

it('lets a good store package and a good test package through', () => {
  expect(check('store')).toMatchObject({status: 0, stderr: ''});
  expect(check('test', {build: 0, code: MARK})).toMatchObject({status: 0});
});

it.each([
  ['another SDK', {sdk: '0.24.12112'}, 'built with Vega SDK 0.24.12112'],
  ['no Vega OS 2.0', {os: ['1.2']}, 'not for Vega OS 2.0'],
  ['build number 0', {build: 0}, 'has build number 0'],
  ['a released build number', {build: 7}, '7 is already released'],
  ['test build code', {code: MARK}, 'is a test build'],
  ['an undated policy', {code: '[release date]'}, 'no release date yet'],
])('stops a store package with %s', (_name, options, message) => {
  const {status, stderr} = check('store', options);
  expect(stderr).toContain(message);
  expect(status).toBe(1);
});

it('stops a store package named as a test one', () => {
  expect(check('test').stderr).toContain('is not a test build');
});

it('does not build with another SDK', () => {
  const {status, stdout, stderr} = run('with-sdk.sh', ['echo', 'built']);
  expect({status, stdout}).toEqual({status: 1, stdout: ''});
  expect(stderr).toContain(`no Vega SDK ${SDK} here`);
});

// Makes this file a module, so its globals stay its own.
export {};
