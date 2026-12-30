const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

// Android's own backup stops at 25 MB, and going over it loses the whole backup. So it
// takes the database and leaves the photos and voice notes. Moving to a new phone by cable or Wi-Fi has
// no such limit and still takes everything.
const EXCLUDES = `<exclude domain="file" path="photos/" />
    <exclude domain="file" path="photos-incoming/" />
    <exclude domain="file" path="voice/" />
    <exclude domain="file" path="Audio/" />`;

const FILES = {
  // Android 12 and up
  'needle_data_extraction.xml': `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
    ${EXCLUDES}
  </cloud-backup>
</data-extraction-rules>
`,
  // Android 11 and below
  'needle_full_backup.xml': `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
    ${EXCLUDES}
</full-backup-content>
`,
};

module.exports = function withFilesOutOfBackup(config) {
  config = withAndroidManifest(config, c => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults);
    app.$['android:dataExtractionRules'] = '@xml/needle_data_extraction';
    app.$['android:fullBackupContent'] = '@xml/needle_full_backup';
    return c;
  });
  return withDangerousMod(config, [
    'android',
    c => {
      const dir = path.join(c.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      fs.mkdirSync(dir, { recursive: true });
      for (const [name, xml] of Object.entries(FILES)) fs.writeFileSync(path.join(dir, name), xml);
      return c;
    },
  ]);
};
