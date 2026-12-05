# Yerel Expo modülü: JS'ten Siri intent'ine API adresi ve dil aktarımı (UserDefaults).
# App Intent kaynakları (../intents) bu pod'a GİRMEZ; config plugin onları uygulama hedefine ekler
# (App Intents meta verisi yalnızca uygulama hedefinde güvenilir biçimde çıkarılır).
Pod::Spec.new do |s|
  s.name           = 'AbacasaSiri'
  s.version        = '1.0.0'
  s.summary        = 'Abacasa Siri bridge'
  s.description    = 'Stores the API base URL and app locale for the Abacasa Siri App Intent.'
  s.license        = 'UNLICENSED'
  s.author         = 'Abacasa'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
