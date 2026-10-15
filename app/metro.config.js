const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * SENTINEL_METRO_EXTRA_ROOT: on the Windows build machine Gradle runs from an ASCII
 * `subst` drive alias while some modules resolve to the real (non-ASCII) path; Metro
 * must watch both spellings or release bundling fails ("Failed to get the SHA-1").
 * Set by scripts/android-env.ps1; unset everywhere else.
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const extraRoot = process.env.SENTINEL_METRO_EXTRA_ROOT;
const config = {
  watchFolders: extraRoot ? [extraRoot] : [],
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
