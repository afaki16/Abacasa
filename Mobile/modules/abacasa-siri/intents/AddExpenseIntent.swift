// Siri / Kısayollar: "Abacasa'ya harcama ekle" → Siri "Ne harcadın?" → cümle → voice-parse →
// eksikleri sırayla sorar (tutar, kategori, ödeme aracı) → POST /api/Expenses → sesli onay.
//
// Config plugin (modules/abacasa-siri/app.plugin.js) bu dosyayı UYGULAMA hedefine ekler. Intent uygulama
// sürecinde çalışır (openAppWhenRun = false: uygulama ön plana gelmez). Uygulamanın dağıtım hedefi
// Expo SDK 58'de ≥ 16.4 olduğu için App Intents (iOS 16) koşulsuz kullanılabilir.

import AppIntents
import Foundation

// MARK: - Varlıklar (seçenekler API'den)

struct PaymentMethodEntity: AppEntity {
  static let typeDisplayRepresentation: TypeDisplayRepresentation = "Ödeme aracı"
  static let defaultQuery = PaymentMethodQuery()

  let id: Int
  let name: String

  var displayRepresentation: DisplayRepresentation {
    DisplayRepresentation(title: "\(name)")
  }
}

struct PaymentMethodQuery: EntityStringQuery {
  func entities(for identifiers: [Int]) async throws -> [PaymentMethodEntity] {
    try await all().filter { identifiers.contains($0.id) }
  }

  func entities(matching string: String) async throws -> [PaymentMethodEntity] {
    try await all().filter { AbacasaSiriMatch.matches($0.name, string) }
  }

  func suggestedEntities() async throws -> [PaymentMethodEntity] {
    try await all()
  }

  private func all() async throws -> [PaymentMethodEntity] {
    // Giriş yoksa ya da ağ hatasında boş liste: Siri "seçenek yok" der, intent kendi mesajını verir.
    let items = (try? await AbacasaAPI.paymentMethods()) ?? []
    return items.map { PaymentMethodEntity(id: $0.id, name: $0.name) }
  }
}

struct CategoryEntity: AppEntity {
  static let typeDisplayRepresentation: TypeDisplayRepresentation = "Kategori"
  static let defaultQuery = CategoryQuery()

  let id: Int
  let name: String

  var displayRepresentation: DisplayRepresentation {
    DisplayRepresentation(title: "\(name)")
  }
}

struct CategoryQuery: EntityStringQuery {
  func entities(for identifiers: [Int]) async throws -> [CategoryEntity] {
    try await all().filter { identifiers.contains($0.id) }
  }

  func entities(matching string: String) async throws -> [CategoryEntity] {
    try await all().filter { AbacasaSiriMatch.matches($0.name, string) }
  }

  func suggestedEntities() async throws -> [CategoryEntity] {
    try await all()
  }

  private func all() async throws -> [CategoryEntity] {
    let items = (try? await AbacasaAPI.categories()) ?? []
    return items.map { CategoryEntity(id: $0.id, name: $0.name) }
  }
}

enum AbacasaSiriMatch {
  /// Büyük/küçük harf ve Türkçe aksan duyarsız "içerir" (Siri'nin söylediği ad → kayıt).
  static func matches(_ name: String, _ spoken: String) -> Bool {
    let query = spoken.trimmingCharacters(in: .whitespacesAndNewlines)
    if query.isEmpty { return true }
    return name.range(
      of: query,
      options: [.caseInsensitive, .diacriticInsensitive],
      range: nil,
      locale: Locale(identifier: "tr_TR")
    ) != nil
  }
}

// MARK: - Intent

struct AddExpenseIntent: AppIntent {
  static let title: LocalizedStringResource = "Harcama ekle"
  static let description = IntentDescription("Abacasa'ya tek cümleyle harcama ekler.")
  /// Arka planda çalışır; uygulama açılmaz.
  static let openAppWhenRun: Bool = false
  /// Token'lar Keychain'de "cihaz kilidi açıkken" erişilebilir; kilitliyse Siri önce kilidi açtırır.
  static let authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication

  // Cümle opsiyonel: boşsa perform içinde uygulama dilinde "Ne harcadın?" diye sorulur.
  @Parameter(title: "Harcama")
  var sentence: String?

  @Parameter(title: "Tutar")
  var amount: Double?

  @Parameter(title: "Kategori")
  var category: CategoryEntity?

  @Parameter(title: "Ödeme aracı")
  var paymentMethod: PaymentMethodEntity?

  init() {}

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let strings = AbacasaSiriStrings.current

    guard AbacasaSiriSettings.apiBaseUrl != nil else {
      return .result(dialog: "\(strings.openAppFirst)")
    }
    guard AbacasaAPI.hasSession else {
      return .result(dialog: "\(strings.signInFirst)")
    }

    var text = sentence?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
    if text.isEmpty {
      let asked: String? = try await $sentence.requestValue("\(strings.askSentence)")
      text = asked?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
    }
    guard !text.isEmpty else {
      return .result(dialog: "\(strings.nothingHeard)")
    }
    // Backend sınırı (voice-parse en çok 300 karakter).
    if text.count > 300 { text = String(text.prefix(300)) }

    do {
      let parsed = try await AbacasaAPI.voiceParse(text)

      // Parametreyle gelen (Kısayollar'da elle verilen ya da önceki soruda seçilen) değer önce gelir.
      var resolvedAmount = amount ?? parsed.amount
      var resolvedCategoryId = category?.id ?? parsed.categoryId
      var resolvedPaymentMethodId = paymentMethod?.id ?? parsed.paymentMethodId

      // Eksikleri sunucunun sırasıyla sor: tutar → kategori → ödeme aracı.
      if (resolvedAmount ?? 0) <= 0 {
        let asked: Double? = try await $amount.requestValue("\(strings.askAmount)")
        resolvedAmount = asked
      }
      if resolvedCategoryId == nil {
        let asked: CategoryEntity? = try await $category.requestValue("\(strings.askCategory)")
        resolvedCategoryId = asked?.id
      }
      if resolvedPaymentMethodId == nil {
        let asked: PaymentMethodEntity? = try await $paymentMethod.requestValue("\(strings.askPaymentMethod)")
        resolvedPaymentMethodId = asked?.id
      }

      guard
        let finalAmount = resolvedAmount, finalAmount > 0,
        let finalCategoryId = resolvedCategoryId,
        let finalPaymentMethodId = resolvedPaymentMethodId
      else {
        return .result(dialog: "\(strings.incomplete)")
      }

      let created = try await AbacasaAPI.createExpense(
        date: parsed.date,
        amount: finalAmount,
        description: parsed.description,
        categoryId: finalCategoryId,
        paymentMethodId: finalPaymentMethodId
      )
      return .result(dialog: "\(strings.added(created))")
    } catch let error as AbacasaAPIError {
      // Yalnızca kendi hatalarımız; Siri'nin soru/iptal hataları (requestValue) sisteme geri fırlar.
      return .result(dialog: "\(strings.message(for: error))")
    }
  }
}

// MARK: - App Shortcuts (kurulumla gelir; Kısayollar uygulamasında ve Siri'de hazır)
//
// Siri'de serbest cümle tek seferde söylenemez: önce kısayol ifadesi, sonra Siri "Ne harcadın?" diye sorar.
// İngilizce ifadeler: en.lproj/AppShortcuts.strings (config plugin yazar).

struct AbacasaShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: AddExpenseIntent(),
      phrases: [
        "\(.applicationName)'ya harcama ekle",
        "\(.applicationName) harcama ekle",
        "\(.applicationName)'ya gider ekle",
      ]
    )
  }
}
