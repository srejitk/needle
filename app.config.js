const { version } = require('./package.json');

const PACKAGE = 'com.sreejithk.needle';

/** 0.8.0 -> 800, 1.2.3 -> 10203. Android refuses an update whose number isn't higher. */
function versionCode(v) {
  const parts = /^(\d+)\.(\d{1,2})\.(\d{1,2})$/.exec(v);
  if (!parts) throw new Error(`package.json version must look like 1.2.3, with minor and patch below 100. Got "${v}".`);
  const [major, minor, patch] = parts.slice(1).map(Number);
  return major * 10000 + minor * 100 + patch;
}

/**
 * Adds what app.json can't hold: the version, which lives in package.json, and which
 * app this is. Everything built on a computer is "Needle Dev", installed beside the
 * real one with its own data. Only the release workflow sets APP_VARIANT=production.
 */
module.exports = ({ config }) => {
  const release = process.env.APP_VARIANT === 'production';
  const id = release ? PACKAGE : `${PACKAGE}.dev`;
  return {
    ...config,
    name: release ? config.name : `${config.name} Dev`,
    scheme: release ? config.scheme : `${config.scheme}-dev`,
    version,
    ios: { bundleIdentifier: id },
    android: {
      ...config.android,
      package: id,
      versionCode: versionCode(version),
      // The template asks to draw over other apps. Only the development menu needs it.
      blockedPermissions: release ? ['android.permission.SYSTEM_ALERT_WINDOW'] : [],
    },
    plugins: [...config.plugins, ['expo-dev-client', { addGeneratedScheme: !release }]],
  };
};
