const { withMainActivity } = require('expo/config-plugins');

// Android's photo picker hands over photos with their place removed, unless the app asks for it when
// it opens the picker (Android 13 and up). The picker then asks the person. expo-image-picker has no
// option for this, so the request is added on its way out. Where it isn't supported, nothing changes.
const IMPORTS = ['android.content.Intent', 'android.os.ext.SdkExtensions'];
const OVERRIDE = `
  @Suppress("OVERRIDE_DEPRECATION", "DEPRECATION")
  override fun startActivityForResult(intent: Intent, requestCode: Int, options: Bundle?) {
    if (
      intent.action == "android.provider.action.PICK_IMAGES" &&
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      SdkExtensions.getExtensionVersion(Build.VERSION_CODES.TIRAMISU) >= 23
    ) {
      intent.putExtra("android.provider.extra.REQUEST_LOCATION_METADATA_ACCESS", true)
    }
    super.startActivityForResult(intent, requestCode, options)
  }
`;

function askForPlaces(source) {
  if (source.includes('REQUEST_LOCATION_METADATA_ACCESS')) return source;
  const start = /class MainActivity\s*:\s*ReactActivity\(\)\s*\{\n/.exec(source);
  if (!start) throw new Error('withPhotoPlaces: MainActivity.kt does not look as expected.');
  const at = start.index + start[0].length;
  const withOverride = source.slice(0, at) + OVERRIDE + '\n' + source.slice(at);
  const missing = IMPORTS.filter(name => !source.includes(`import ${name}\n`)).map(name => `import ${name}\n`);
  return withOverride.replace(/\nimport /, `\n${missing.join('')}import `);
}

module.exports = function withPhotoPlaces(config) {
  return withMainActivity(config, c => {
    c.modResults.contents = askForPlaces(c.modResults.contents);
    return c;
  });
};
module.exports.askForPlaces = askForPlaces;
