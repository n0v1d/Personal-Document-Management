const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * expo-text-extractor relies on a model that Google Play services downloads, so scans read nothing
 * until that finishes, and never offline. Adding the bundled library puts the model inside the app.
 */
const GRADLE = `
dependencies {
  implementation 'com.google.mlkit:text-recognition:16.0.1'
}
`;

module.exports = (config) =>
  withAppBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes('com.google.mlkit:text-recognition')) c.modResults.contents += GRADLE;
    return c;
  });
