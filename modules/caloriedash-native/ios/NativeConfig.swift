import Foundation

/// Shared constants for the native layer. The anon key is a public client
/// key — it ships in the web app and the watch app by design; it is not a
/// secret. Real authorization always comes from the signed-in user's own
/// access token, which the web layer passes into plugin calls.
enum NativeConfig {
    static let supabaseURL = "https://gvkbxkxnvipqsbembktl.supabase.co"
    static let anonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd2a2J4a3hudmlwcXNiZW1ia3RsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM2NTEyMTQsImV4cCI6MjEwOTIyNzIxNH0.IRr2rjxDB50cxWq5NeQWyjcWF_QDKmbZM9XRZ-_9IuQ"

    /// App Store Connect auto-renewable subscription product IDs.
    /// These must match the products created in App Store Connect exactly.
    static let monthlyProductID = "com.caloriedash.app.premium.monthly"
    static let annualProductID = "com.caloriedash.app.premium.annual"
    static let productIDs = [monthlyProductID, annualProductID]

    static var appleVerifyURL: URL {
        URL(string: supabaseURL + "/functions/v1/apple-verify")!
    }
}
