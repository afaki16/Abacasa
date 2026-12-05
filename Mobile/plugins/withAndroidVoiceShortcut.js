// Expo config plugin: Android ana ekran kısayolu (uygulama simgesine uzun bas → "Sesli harcama").
//
// Statik kısayol (res/xml/shortcuts.xml) abacasa://expenses/voice deep link'ini açar; MainActivity'nin
// abacasa şeması zaten tanımlı (app.config.ts → scheme). Girişsizse giriş sonrası ekrana dönülür
// (src/lib/navigation/pendingLink.ts).
//
// Yazdıkları:
//   res/xml/abacasa_shortcuts.xml                 kısayol tanımı
//   res/drawable/ic_shortcut_voice.xml            mikrofon ikonu (vektör)
//   res/values/abacasa_shortcuts_strings.xml      İngilizce etiketler (varsayılan)
//   res/values-tr/abacasa_shortcuts_strings.xml   Türkçe etiketler
//   AndroidManifest: MainActivity'ye <meta-data android:name="android.app.shortcuts" …/>

const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const SHORTCUT_XML = 'abacasa_shortcuts';
const DEEP_LINK = 'abacasa://expenses/voice';

const LABELS = {
  values: { short: 'Voice expense', long: 'Add expense by voice' },
  'values-tr': { short: 'Sesli harcama', long: 'Sesle harcama ekle' },
};

function shortcutsXml(packageName) {
  return `<?xml version="1.0" encoding="utf-8"?>
<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">
  <shortcut
    android:shortcutId="voice_expense"
    android:enabled="true"
    android:icon="@drawable/ic_shortcut_voice"
    android:shortcutShortLabel="@string/abacasa_shortcut_voice_short"
    android:shortcutLongLabel="@string/abacasa_shortcut_voice_long">
    <intent
      android:action="android.intent.action.VIEW"
      android:data="${DEEP_LINK}"
      android:targetPackage="${packageName}"
      android:targetClass="${packageName}.MainActivity" />
  </shortcut>
</shortcuts>
`;
}

// Material "mic" ikonu, uygulama mavisi (#0A6CF5) yuvarlak zemin üzerinde.
const ICON_XML = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="48dp"
  android:height="48dp"
  android:viewportWidth="48"
  android:viewportHeight="48">
  <path android:fillColor="#0A6CF5" android:pathData="M24,0a24,24 0 1,0 0.001,0z" />
  <group android:translateX="12" android:translateY="12">
    <path
      android:fillColor="#FFFFFF"
      android:pathData="M12,14c1.66,0 2.99,-1.34 2.99,-3L15,5c0,-1.66 -1.34,-3 -3,-3S9,3.34 9,5v6c0,1.66 1.34,3 3,3zM17.3,11c0,3 -2.54,5.1 -5.3,5.1S6.7,14 6.7,11L5,11c0,3.41 2.72,6.23 6,6.72L11,21h2v-3.28c3.28,-0.48 6,-3.3 6,-6.72h-1.7z" />
  </group>
</vector>
`;

function stringsXml({ short, long }) {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <string name="abacasa_shortcut_voice_short">${short}</string>
  <string name="abacasa_shortcut_voice_long">${long}</string>
</resources>
`;
}

function write(file, contents) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, contents);
}

const withShortcutResources = (config) =>
  withDangerousMod(config, [
    'android',
    async (cfg) => {
      const packageName = cfg.android?.package;
      if (!packageName)
        throw new Error('[withAndroidVoiceShortcut] android.package tanımlı olmalı.');
      const res = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res');
      write(path.join(res, 'xml', `${SHORTCUT_XML}.xml`), shortcutsXml(packageName));
      write(path.join(res, 'drawable', 'ic_shortcut_voice.xml'), ICON_XML);
      for (const [folder, labels] of Object.entries(LABELS)) {
        write(path.join(res, folder, 'abacasa_shortcuts_strings.xml'), stringsXml(labels));
      }
      return cfg;
    },
  ]);

const withShortcutMetaData = (config) =>
  withAndroidManifest(config, (cfg) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults);
    activity['meta-data'] = (activity['meta-data'] ?? []).filter(
      (item) => item.$['android:name'] !== 'android.app.shortcuts',
    );
    activity['meta-data'].push({
      $: { 'android:name': 'android.app.shortcuts', 'android:resource': `@xml/${SHORTCUT_XML}` },
    });
    return cfg;
  });

module.exports = function withAndroidVoiceShortcut(config) {
  return withShortcutMetaData(withShortcutResources(config));
};
