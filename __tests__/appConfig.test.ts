const base = { ...require('../app.json').expo };

function load(version: string, variant?: string) {
  jest.resetModules();
  jest.doMock('../package.json', () => ({ version }));
  const before = process.env.APP_VARIANT;
  if (variant) process.env.APP_VARIANT = variant;
  else delete process.env.APP_VARIANT;
  try {
    return require('../app.config.js')({ config: base });
  } finally {
    if (before === undefined) delete process.env.APP_VARIANT;
    else process.env.APP_VARIANT = before;
  }
}

describe('app config', () => {
  it('builds a separate app unless it is a release', () => {
    expect(load('0.8.0').android.package).toBe('com.sreejithk.needle.dev');
    expect(load('0.8.0').name).toBe('Needle Dev');
    expect(load('0.8.0', 'production').android.package).toBe('com.sreejithk.needle');
    expect(load('0.8.0', 'production').name).toBe('Needle');
  });

  it('gives every later version a higher number, starting above the old 8', () => {
    const codes = ['0.8.0', '0.8.1', '0.10.0', '1.0.0', '1.2.3'].map(v => load(v).android.versionCode);
    expect(codes).toEqual([800, 801, 1000, 10000, 10203]);
  });

  it('refuses a version it cannot number', () => {
    expect(() => load('1.0')).toThrow();
    expect(() => load('1.100.0')).toThrow();
    expect(() => load('1.0.0-beta.1')).toThrow();
  });
});

it('asks the photo picker for places without touching anything else in the activity', () => {
  const { askForPlaces } = require('../plugins/withPhotoPlaces');
  const activity = 'package x\n\nimport android.os.Build\nimport android.os.Bundle\n\nclass MainActivity : ReactActivity() {\n  fun a() {}\n}\n';
  const changed = askForPlaces(activity);
  expect(changed).toContain('import android.content.Intent\nimport android.os.ext.SdkExtensions\nimport android.os.Build\n');
  expect(changed).toContain('REQUEST_LOCATION_METADATA_ACCESS", true)');
  expect(changed).toContain('  fun a() {}\n}\n');
  expect(askForPlaces(changed)).toBe(changed);
  expect(() => askForPlaces('class Other')).toThrow('does not look as expected');
});

it('can record a voice note, and cannot take pictures or play in the background', () => {
  const options = Object.fromEntries(base.plugins.filter(Array.isArray));
  // `false` here would block the microphone for the whole app.
  expect(options['expo-image-picker']).not.toHaveProperty('microphonePermission');
  expect(options['expo-audio']).toMatchObject({ recordAudioAndroid: true, enableBackgroundPlayback: false });
});
