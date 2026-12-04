import Foundation
import StoreKit

/// StoreKit 2 wrapper for CalorieDash Premium.
///
/// Premium itself is granted server-side: the plugin sends each verified
/// transaction's JWS representation to the `apple-verify` Supabase function,
/// which writes the same entitlements row the Stripe webhook writes. This
/// class only talks to StoreKit and hands verified transactions upward.
final class StoreManager {
    static let shared = StoreManager()

    enum PurchaseOutcome {
        case success(jws: String, transaction: Transaction)
        case cancelled
        case pending
    }

    private var updatesTask: Task<Void, Never>?
    private init() {}

    /// Listen for transactions that arrive outside a purchase call
    /// (renewals, Ask to Buy approvals, purchases on another device).
    /// The handler receives the JWS representation; the transaction is
    /// finished here because renewals are also recorded server-side via
    /// App Store Server Notifications, so nothing is lost if the web
    /// layer is not alive to re-verify.
    func startUpdates(handler: @escaping (String) -> Void) {
        updatesTask?.cancel()
        updatesTask = Task {
            for await result in Transaction.updates {
                guard case .verified(let transaction) = result else { continue }
                handler(transaction.jwsRepresentation)
                await transaction.finish()
            }
        }
    }

    func loadProducts() async throws -> [Product] {
        let products = try await Product.products(for: NativeConfig.productIDs)
        // Keep the declared order (monthly, annual) regardless of the
        // order StoreKit returns them in.
        return products.sorted {
            NativeConfig.productIDs.firstIndex(of: $0.id) ?? 0
                < NativeConfig.productIDs.firstIndex(of: $1.id) ?? 0
        }
    }

    func purchase(productID: String) async throws -> PurchaseOutcome {
        let products = try await Product.products(for: [productID])
        guard let product = products.first else {
            throw NSError(domain: "CalorieDashStore", code: 404,
                          userInfo: [NSLocalizedDescriptionKey: "Product not found: \(productID)"])
        }
        let result = try await product.purchase()
        switch result {
        case .success(let verification):
            guard case .verified(let transaction) = verification else {
                throw NSError(domain: "CalorieDashStore", code: 422,
                              userInfo: [NSLocalizedDescriptionKey: "Transaction could not be verified by StoreKit."])
            }
            // The JWS is captured before finishing, and the JS layer
            // verifies it with the server immediately; if that call
            // ever fails, Restore Purchases re-derives the same JWS
            // from currentEntitlements and re-verifies. Finishing here
            // stops StoreKit redelivering this transaction every launch.
            let jws = transaction.jwsRepresentation
            await transaction.finish()
            return .success(jws: jws, transaction: transaction)
        case .userCancelled:
            return .cancelled
        case .pending:
            return .pending
        @unknown default:
            return .pending
        }
    }

    /// The JWS of the currently active Premium subscription, if any.
    func activeEntitlementJWS() async -> String? {
        for await result in Transaction.currentEntitlements {
            guard case .verified(let transaction) = result else { continue }
            guard NativeConfig.productIDs.contains(transaction.productID) else { continue }
            if let revocation = transaction.revocationDate, revocation <= Date() { continue }
            if let expiry = transaction.expirationDate, expiry <= Date() { continue }
            return transaction.jwsRepresentation
        }
        return nil
    }

    /// Restore purchases (App Store account sync), then report the
    /// active Premium entitlement's JWS, if one exists.
    func restore() async throws -> String? {
        try await AppStore.sync()
        return await activeEntitlementJWS()
    }
}
