import ExpoModulesCore
import StoreKit

/// CalorieDashNative — first-party Swift module (Expo Modules API).
///
/// Wraps the StoreKit 2 StoreManager and the HealthKitManager ported
/// from the Capacitor shell, so the React Native app gets the exact
/// same native behavior: purchases verified server-side via the
/// `apple-verify` Supabase function, nutrition written to Apple
/// Health, and (new in the native rebuild) workouts read back for
/// import. Premium is always decided by the server entitlement —
/// this module only moves JWS representations and Health data.
public class CalorieDashNativeModule: Module {
    public func definition() -> ModuleDefinition {
        Name("CalorieDashNative")

        // MARK: - StoreKit

        AsyncFunction("getProducts") { () -> [[String: Any]] in
            let products = try await StoreManager.shared.loadProducts()
            return products.map { p in
                [
                    "id": p.id,
                    "displayName": p.displayName,
                    "displayPrice": p.displayPrice,
                    "price": (p.price as NSDecimalNumber).doubleValue,
                ]
            }
        }

        AsyncFunction("purchase") { (productID: String) -> [String: Any] in
            let outcome = try await StoreManager.shared.purchase(productID: productID)
            switch outcome {
            case .success(let jws, _):
                return ["status": "success", "jws": jws]
            case .cancelled:
                return ["status": "cancelled"]
            case .pending:
                return ["status": "pending"]
            }
        }

        AsyncFunction("restorePurchases") { () -> [String: Any] in
            let jws = try await StoreManager.shared.restore()
            return ["jws": jws as Any]
        }

        AsyncFunction("getActiveEntitlement") { () -> [String: Any] in
            let jws = await StoreManager.shared.activeEntitlementJWS()
            return ["jws": jws as Any]
        }

        /// Start listening for out-of-band transactions (renewals,
        /// family sharing, Ask to Buy). Each verified JWS is sent to
        /// JS as an event so the app can re-verify with the server.
        Function("startTransactionListener") {
            StoreManager.shared.startUpdates { jws in
                self.sendEvent("onTransactionUpdate", ["jws": jws])
            }
        }

        Events("onTransactionUpdate")

        // MARK: - HealthKit

        AsyncFunction("isHealthAvailable") { () -> Bool in
            HealthKitManager.shared.isAvailable
        }

        /// Write one day's nutrition totals to Apple Health.
        AsyncFunction("syncHealthDay") { (dayKey: String, kcal: Double, protein: Double,
                                          carbs: Double, fat: Double, waterMl: Double) -> Bool in
            try await HealthKitManager.shared.syncDay(
                dayKey: dayKey, caloriesKcal: kcal, proteinG: protein,
                carbsG: carbs, fatG: fat, waterMl: waterMl)
            return true
        }

        /// Read workouts between two ISO-8601 timestamps for import.
        AsyncFunction("readWorkouts") { (startISO: String, endISO: String) -> [[String: Any]] in
            let records = try await HealthKitManager.shared.readWorkouts(
                startISO: startISO, endISO: endISO)
            return records.map { $0.asDict() }
        }
    }
}
