const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

const defaults = getDefaultConfig(__dirname);

/**
 * `pnpm run build:test` bundles packageKind.testbuild.ts in place of
 * packageKind.ts (src/modules/report/counts), so the store package holds none
 * of its code. Not resolveRequest: the Vega build sets its own, which keeps
 * React Native out of the package.
 */
const isTestBuild = process.env.STREAMREADY_TEST_BUILD === '1';

/**
 * Metro configuration
 * https://facebook.github.io/metro/docs/configuration
 *
 * @type {import('metro-config').MetroConfig}
 */
const config = isTestBuild
  ? {
      resolver: {
        sourceExts: ['testbuild.ts', ...defaults.resolver.sourceExts],
      },
    }
  : {};

module.exports = mergeConfig(defaults, config);
