// Abacasa Siri desteği: ayarlar, Keychain (expo-secure-store uyumlu), API istemcisi ve metinler.
//
// Bu dosya config plugin (modules/abacasa-siri/app.plugin.js) ile UYGULAMA hedefine kopyalanır;
// AbacasaSiri pod'una girmez. Uygulamanın kendi süreci içinde çalışır (eklenti/extension yok), bu yüzden
// uygulamanın Keychain'ine ve UserDefaults'una doğrudan erişir.

import Foundation
import Security

// MARK: - Ayarlar (JS → UserDefaults; src/lib/siri.ts + ios/AbacasaSiriModule.swift)

enum AbacasaSiriSettings {
  static let apiBaseUrlKey = "abacasa.siri.apiBaseUrl"
  static let localeKey = "abacasa.siri.locale"

  /// Uygulama en az bir kez açılınca yazılır. Sondaki "/" atılır.
  static var apiBaseUrl: String? {
    guard let raw = UserDefaults.standard.string(forKey: apiBaseUrlKey), !raw.isEmpty else { return nil }
    return raw.hasSuffix("/") ? String(raw.dropLast()) : raw
  }

  /// "tr" ya da "en" (uygulama dili); yoksa Türkçe.
  static var locale: String {
    UserDefaults.standard.string(forKey: localeKey) == "en" ? "en" : "tr"
  }
}

// MARK: - Keychain (expo-secure-store ile aynı biçim)
//
// expo-secure-store (iOS) bir anahtarı şöyle saklar (SecureStoreModule.swift → query(with:options:requireAuthentication:)):
//   kSecClass        = kSecClassGenericPassword
//   kSecAttrService  = "app:no-auth"   (keychainService verilmedi → "app"; requireAuthentication=false → ":no-auth")
//   kSecAttrAccount  = Data(key.utf8)
//   kSecAttrGeneric  = Data(key.utf8)
//   kSecAttrAccessible = kSecAttrAccessibleWhenUnlockedThisDeviceOnly  (src/lib/storage/secureStorage.ts)
// Okurken önce "app:no-auth", sonra eski sürümlerin "app" kaydı denenir (expo-secure-store da öyle yapar).

enum AbacasaKeychain {
  static let accessTokenKey = "auth.accessToken"
  static let refreshTokenKey = "auth.refreshToken"

  private static let service = "app:no-auth"
  private static let legacyService = "app"
  private static let authService = "app:auth"

  private static func query(_ key: String, service: String) -> [String: Any] {
    let encodedKey = Data(key.utf8)
    return [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrGeneric as String: encodedKey,
      kSecAttrAccount as String: encodedKey,
    ]
  }

  static func read(_ key: String) -> String? {
    for candidate in [service, legacyService] {
      var search = query(key, service: candidate)
      search[kSecMatchLimit as String] = kSecMatchLimitOne
      search[kSecReturnData as String] = kCFBooleanTrue
      var item: CFTypeRef?
      let status = SecItemCopyMatching(search as CFDictionary, &item)
      if status == errSecSuccess, let data = item as? Data, let value = String(data: data, encoding: .utf8) {
        return value
      }
    }
    return nil
  }

  @discardableResult
  static func write(_ key: String, _ value: String) -> Bool {
    let data = Data(value.utf8)
    let base = query(key, service: service)
    let update: [String: Any] = [
      kSecValueData as String: data,
      kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly,
    ]
    var status = SecItemUpdate(base as CFDictionary, update as CFDictionary)
    if status == errSecItemNotFound {
      var add = base
      add[kSecValueData as String] = data
      add[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
      status = SecItemAdd(add as CFDictionary, nil)
    }
    if status == errSecSuccess {
      // expo-secure-store yazdıktan sonra diğer takma adları siler; okuma karışmasın diye biz de sileriz.
      SecItemDelete(query(key, service: legacyService) as CFDictionary)
      SecItemDelete(query(key, service: authService) as CFDictionary)
    }
    return status == errSecSuccess
  }
}

// MARK: - API modelleri (backend sözleşmesi; src/features/expenses/types.ts ile aynı)

struct AbacasaEnvelope<T: Decodable>: Decodable {
  let success: Bool
  let data: T?
  let message: String?
  let error: AbacasaErrorPayload?
}

struct AbacasaErrorPayload: Decodable {
  let message: String?
  let errors: [String: [String]]?
}

/// Hata gövdesinden yalnızca mesajı okumak için (data tipi önemsiz).
private struct AbacasaErrorEnvelope: Decodable {
  let message: String?
  let error: AbacasaErrorPayload?
}

struct AbacasaPaged<T: Decodable>: Decodable {
  let items: [T]
}

struct AbacasaNamedItem: Decodable {
  let id: Int
  let name: String
  let isActive: Bool?
}

struct AbacasaTokens: Decodable {
  let accessToken: String
  let refreshToken: String
}

/// POST /api/Expenses/voice-parse
struct AbacasaVoiceParse: Decodable {
  let text: String
  let date: String
  let dateSpoken: Bool
  let amount: Double?
  let categoryId: Int?
  let categoryName: String?
  let paymentMethodId: Int?
  let paymentMethodName: String?
  let description: String?
  let missing: [String]
}

/// POST /api/Expenses yanıtı (yalnızca kullandığımız alanlar).
struct AbacasaExpense: Decodable {
  let id: Int
  let date: String
  let amount: Double
  let categoryName: String
  let paymentMethodName: String
}

enum AbacasaAPIError: Error {
  /// API adresi yok: uygulama kurulduktan sonra hiç açılmadı.
  case notConfigured
  /// Token yok ya da yenileme reddedildi.
  case notSignedIn
  /// Sunucu hata mesajı (Accept-Language'e göre yerelleştirilmiş).
  case server(String)
  case network
}

// MARK: - API istemcisi (src/lib/api ile aynı başlıklar ve 401 → refresh akışı)

enum AbacasaAPI {
  private static let timeout: TimeInterval = 15

  static var hasSession: Bool {
    AbacasaKeychain.read(AbacasaKeychain.accessTokenKey) != nil
      && AbacasaKeychain.read(AbacasaKeychain.refreshTokenKey) != nil
  }

  static func voiceParse(_ text: String) async throws -> AbacasaVoiceParse {
    try await call("POST", "/api/Expenses/voice-parse", body: ["text": text])
  }

  static func createExpense(
    date: String,
    amount: Double,
    description: String?,
    categoryId: Int,
    paymentMethodId: Int
  ) async throws -> AbacasaExpense {
    let rounded = (amount * 100).rounded() / 100
    let descriptionValue: Any
    if let description, !description.isEmpty {
      descriptionValue = description
    } else {
      descriptionValue = NSNull()
    }
    let body: [String: Any] = [
      "date": date,
      "amount": rounded,
      "description": descriptionValue,
      "categoryId": categoryId,
      "paymentMethodId": paymentMethodId,
      "ownerPersonId": NSNull(),
      "propertyId": NSNull(),
    ]
    return try await call("POST", "/api/Expenses", body: body)
  }

  /// Aktif ödeme araçları (pasifler yeni kayıtta seçilmez).
  static func paymentMethods() async throws -> [AbacasaNamedItem] {
    let page: AbacasaPaged<AbacasaNamedItem> = try await call(
      "GET", "/api/PaymentMethods?page=1&pageSize=1000&isActive=true")
    return page.items.filter { $0.isActive ?? true }
  }

  static func categories() async throws -> [AbacasaNamedItem] {
    let page: AbacasaPaged<AbacasaNamedItem> = try await call("GET", "/api/Categories?page=1&pageSize=1000")
    return page.items
  }

  // MARK: İstek

  private static func call<T: Decodable>(_ method: String, _ path: String, body: [String: Any]? = nil) async throws -> T {
    guard let base = AbacasaSiriSettings.apiBaseUrl else { throw AbacasaAPIError.notConfigured }
    guard
      let accessToken = AbacasaKeychain.read(AbacasaKeychain.accessTokenKey),
      let refreshToken = AbacasaKeychain.read(AbacasaKeychain.refreshTokenKey)
    else { throw AbacasaAPIError.notSignedIn }

    var (data, status) = try await send(base: base, method: method, path: path, body: body, token: accessToken)
    if status == 401 {
      // JS istemcisiyle aynı: süresi dolmuş access + refresh → yeni çift; ikisi de geri yazılır (rotation).
      let fresh = try await refresh(base: base, accessToken: accessToken, refreshToken: refreshToken)
      (data, status) = try await send(base: base, method: method, path: path, body: body, token: fresh)
      if status == 401 { throw AbacasaAPIError.notSignedIn }
    }
    return try decode(data, status: status)
  }

  private static func send(
    base: String,
    method: String,
    path: String,
    body: [String: Any]?,
    token: String?
  ) async throws -> (Data, Int) {
    guard let url = URL(string: base + path) else { throw AbacasaAPIError.notConfigured }
    var request = URLRequest(url: url, timeoutInterval: timeout)
    request.httpMethod = method
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    // Backend mobil istemciyi bu başlıktan tanır: refresh token cookie'ye değil gövdeye yazılır.
    request.setValue("mobile", forHTTPHeaderField: "X-Client")
    request.setValue(AbacasaSiriSettings.locale, forHTTPHeaderField: "Accept-Language")
    if let token {
      request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    }
    if let body {
      request.httpBody = try JSONSerialization.data(withJSONObject: body)
    }
    do {
      let (data, response) = try await URLSession.shared.data(for: request)
      return (data, (response as? HTTPURLResponse)?.statusCode ?? 0)
    } catch {
      throw AbacasaAPIError.network
    }
  }

  private static func refresh(base: String, accessToken: String, refreshToken: String) async throws -> String {
    let (data, status) = try await send(
      base: base,
      method: "POST",
      path: "/api/Auth/refresh-token",
      body: ["accessToken": accessToken, "refreshToken": refreshToken],
      token: nil
    )
    guard
      (200..<300).contains(status),
      let envelope = try? JSONDecoder().decode(AbacasaEnvelope<AbacasaTokens>.self, from: data),
      envelope.success,
      let tokens = envelope.data
    else { throw AbacasaAPIError.notSignedIn }
    // Uygulamanın okuduğu yere, aynı biçimde. JS tarafı bir sonraki refresh'te bu çifti benimser
    // (src/lib/api/refreshInterceptor.ts → currentTokens).
    AbacasaKeychain.write(AbacasaKeychain.accessTokenKey, tokens.accessToken)
    AbacasaKeychain.write(AbacasaKeychain.refreshTokenKey, tokens.refreshToken)
    return tokens.accessToken
  }

  private static func decode<T: Decodable>(_ data: Data, status: Int) throws -> T {
    let envelope = try? JSONDecoder().decode(AbacasaEnvelope<T>.self, from: data)
    if (200..<300).contains(status), let envelope, envelope.success, let value = envelope.data {
      return value
    }
    throw AbacasaAPIError.server(errorMessage(data) ?? AbacasaSiriStrings.current.genericError)
  }

  private static func errorMessage(_ data: Data) -> String? {
    guard let envelope = try? JSONDecoder().decode(AbacasaErrorEnvelope.self, from: data) else { return nil }
    if let message = envelope.error?.message, !message.isEmpty { return message }
    if let first = envelope.error?.errors?.values.flatMap({ $0 }).first(where: { !$0.isEmpty }) { return first }
    return envelope.message
  }
}

// MARK: - Metinler (uygulama diline göre)

struct AbacasaSiriStrings {
  let isEnglish: Bool

  static var current: AbacasaSiriStrings { AbacasaSiriStrings(isEnglish: AbacasaSiriSettings.locale == "en") }

  var askSentence: String { isEnglish ? "What did you spend on?" : "Ne harcadın?" }
  var askAmount: String { isEnglish ? "How much was it?" : "Tutar ne kadar?" }
  var askCategory: String { isEnglish ? "Which category?" : "Hangi kategori?" }
  var askPaymentMethod: String { isEnglish ? "Which payment method?" : "Hangi ödeme aracıyla?" }
  var signInFirst: String { isEnglish ? "Sign in to Abacasa first." : "Önce Abacasa'ya giriş yap." }
  var openAppFirst: String { isEnglish ? "Open Abacasa once first." : "Önce Abacasa'yı bir kez aç." }
  var nothingHeard: String { isEnglish ? "I didn't get an expense." : "Bir harcama anlayamadım." }
  var incomplete: String {
    isEnglish ? "The expense is missing information, so it wasn't added." : "Harcamanın bilgisi eksik kaldı, eklenmedi."
  }
  var network: String { isEnglish ? "Couldn't reach Abacasa. Try again later." : "Abacasa'ya ulaşılamadı. Biraz sonra tekrar dene." }
  var genericError: String { isEnglish ? "Something went wrong." : "Bir şeyler ters gitti." }

  func message(for error: AbacasaAPIError) -> String {
    switch error {
    case .notConfigured: return openAppFirst
    case .notSignedIn: return signInFirst
    case .server(let message): return message
    case .network: return network
    }
  }

  /// "26 Kasım 2026 tarihine 1.500 TL Benzin harcaması Black Maximum ile eklendi."
  func added(_ expense: AbacasaExpense) -> String {
    let date = AbacasaSiriFormat.spokenDate(expense.date, english: isEnglish)
    let amount = AbacasaSiriFormat.amount(expense.amount)
    if isEnglish {
      return "Added a \(amount) TL \(expense.categoryName) expense on \(date) with \(expense.paymentMethodName)."
    }
    return "\(date) tarihine \(amount) TL \(expense.categoryName) harcaması \(expense.paymentMethodName) ile eklendi."
  }
}

enum AbacasaSiriFormat {
  /// Uygulamadaki gibi tr-TR sayı biçimi: 1.500 · 845,50
  static func amount(_ value: Double) -> String {
    let formatter = NumberFormatter()
    formatter.locale = Locale(identifier: "tr_TR")
    formatter.numberStyle = .decimal
    let hasFraction = (value * 100).rounded().truncatingRemainder(dividingBy: 100) != 0
    formatter.minimumFractionDigits = hasFraction ? 2 : 0
    formatter.maximumFractionDigits = hasFraction ? 2 : 0
    return formatter.string(from: NSNumber(value: value)) ?? String(value)
  }

  /// 'YYYY-MM-DD' → "26 Kasım 2026" / "26 November 2026".
  static func spokenDate(_ iso: String, english: Bool) -> String {
    let parser = DateFormatter()
    parser.locale = Locale(identifier: "en_US_POSIX")
    parser.timeZone = TimeZone(identifier: "UTC")
    parser.dateFormat = "yyyy-MM-dd"
    guard let date = parser.date(from: String(iso.prefix(10))) else { return iso }
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: english ? "en_GB" : "tr_TR")
    formatter.timeZone = TimeZone(identifier: "UTC")
    formatter.dateFormat = "d MMMM yyyy"
    return formatter.string(from: date)
  }
}
