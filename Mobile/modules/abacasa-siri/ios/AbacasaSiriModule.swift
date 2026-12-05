import ExpoModulesCore

/// JS köprüsü (src/lib/siri.ts). Siri intent'i uygulama JS'i olmadan çalıştığı için API adresini ve
/// uygulama dilini UserDefaults'a yazar. Anahtarlar intents/AbacasaSiriSupport.swift ile AYNI olmalı.
public class AbacasaSiriModule: Module {
  static let apiBaseUrlKey = "abacasa.siri.apiBaseUrl"
  static let localeKey = "abacasa.siri.locale"

  public func definition() -> ModuleDefinition {
    Name("AbacasaSiri")

    Function("configure") { (apiBaseUrl: String, locale: String) in
      let defaults = UserDefaults.standard
      defaults.set(apiBaseUrl, forKey: AbacasaSiriModule.apiBaseUrlKey)
      defaults.set(locale, forKey: AbacasaSiriModule.localeKey)
    }
  }
}
