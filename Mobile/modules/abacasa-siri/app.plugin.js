// Expo config plugin: Siri "Harcama ekle" App Intent'ini iOS uygulama hedefine ekler.
//
// Neden pod değil uygulama hedefi: App Intents meta verisi (Siri'nin intent'i ve App Shortcut ifadelerini
// tanıması) derleme sırasında uygulama hedefinin Swift kaynaklarından çıkarılır; CocoaPods statik
// kütüphanesindeki intent'ler güvenilir biçimde bulunmaz. JS köprüsü (configure) ise normal Expo modülüdür
// (ios/AbacasaSiriModule.swift, autolinking).
//
// Yaptıkları (prebuild sırasında):
//   1. intents/*.swift → ios/<Proje>/AbacasaSiri/ kopyalanır ve Xcode projesinde uygulama hedefine eklenir.
//   2. AppShortcuts.strings (tr, en) → ios/<Proje>/Supporting/<dil>.lproj/ (İngilizce Siri ifadeleri).

const fs = require('fs');
const path = require('path');
const { IOSConfig, withXcodeProject } = require('expo/config-plugins');

const INTENTS_DIR = path.join(__dirname, 'intents');
const GROUP = 'AbacasaSiri';

// Anahtarlar AddExpenseIntent.swift'teki ifadelerdir (\(.applicationName) → ${applicationName}).
const PHRASES = [
  ["${applicationName}'ya harcama ekle", 'Add an expense in ${applicationName}'],
  ['${applicationName} harcama ekle', '${applicationName} add expense'],
  ["${applicationName}'ya gider ekle", 'Log an expense in ${applicationName}'],
];

module.exports = function withAbacasaSiri(config) {
  return withXcodeProject(config, async (cfg) => {
    const { projectRoot, platformProjectRoot } = cfg.modRequest;
    const projectName = IOSConfig.XcodeUtils.getProjectName(projectRoot);
    let project = cfg.modResults;

    // 1. Intent kaynakları
    const targetDir = path.join(platformProjectRoot, projectName, GROUP);
    fs.mkdirSync(targetDir, { recursive: true });
    const groupPath = `${projectName}/${GROUP}`;
    IOSConfig.XcodeUtils.ensureGroupRecursively(project, groupPath);
    for (const file of fs.readdirSync(INTENTS_DIR).filter((f) => f.endsWith('.swift'))) {
      fs.copyFileSync(path.join(INTENTS_DIR, file), path.join(targetDir, file));
      const filepath = `${groupPath}/${file}`;
      if (!project.hasFile(filepath)) {
        project = IOSConfig.XcodeUtils.addBuildSourceFileToGroup({
          filepath,
          groupName: groupPath,
          project,
        });
      }
    }

    // 2. App Shortcut ifadelerinin dil dosyaları
    project = await IOSConfig.Locales.writeStringsFile({
      localesMap: {
        tr: Object.fromEntries(PHRASES.map(([tr]) => [tr, tr])),
        en: Object.fromEntries(PHRASES.map(([tr, en]) => [tr, en])),
      },
      supportingDirectory: path.join(platformProjectRoot, projectName, 'Supporting'),
      fileName: 'AppShortcuts.strings',
      projectName,
      project,
    });

    cfg.modResults = project;
    return cfg;
  });
};
