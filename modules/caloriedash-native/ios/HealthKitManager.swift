import Foundation
import HealthKit

/// Writes the user's daily nutrition totals into Apple Health.
///
/// One sync = one set of samples for that day, tagged with a metadata day
/// key. Re-syncing the same day deletes CalorieDash's previous samples
/// for the day first, so totals never double-count as the day changes.
/// Nutrition is write-only. Workouts are READ (user-triggered import
/// from the Exercise screen) — that read has its own authorization
/// request and is never performed silently.
final class HealthKitManager {
    static let shared = HealthKitManager()

    private let healthStore = HKHealthStore()
    private let dayKeyMetadata = "cdDayKey"

    private init() {}

    var isAvailable: Bool { HKHealthStore.isHealthDataAvailable() }

    private func shareTypes() -> Set<HKSampleType> {
        var types: Set<HKSampleType> = []
        for id in [HKQuantityTypeIdentifier.dietaryEnergyConsumed,
                   .dietaryProtein,
                   .dietaryCarbohydrates,
                   .dietaryFatTotal,
                   .dietaryWater] {
            if let t = HKQuantityType.quantityType(forIdentifier: id) { types.insert(t) }
        }
        return types
    }

    /// dayKey: "yyyy-MM-dd" (local). Values are the day's totals.
    func syncDay(dayKey: String, caloriesKcal: Double, proteinG: Double,
                 carbsG: Double, fatG: Double, waterMl: Double) async throws {
        guard isAvailable else {
            throw NSError(domain: "CalorieDashHealth", code: 501,
                          userInfo: [NSLocalizedDescriptionKey: "Apple Health is not available on this device."])
        }
        let types = shareTypes()
        guard !types.isEmpty else {
            throw NSError(domain: "CalorieDashHealth", code: 502,
                          userInfo: [NSLocalizedDescriptionKey: "Nutrition types are unavailable."])
        }
        try await requestAuthorization(types: types)

        let date = noonOf(dayKey) ?? Date()
        let samples = makeSamples(date: date, dayKey: dayKey,
                                  caloriesKcal: caloriesKcal, proteinG: proteinG,
                                  carbsG: carbsG, fatG: fatG, waterMl: waterMl)
        try await deletePrevious(dayKey: dayKey, types: types)
        try await save(samples: samples)
    }

    private func noonOf(_ dayKey: String) -> Date? {
        let fmt = DateFormatter()
        fmt.dateFormat = "yyyy-MM-dd"
        fmt.locale = Locale(identifier: "en_US_POSIX")
        guard let day = fmt.date(from: dayKey) else { return nil }
        return Calendar.current.date(byAdding: .hour, value: 12, to: day)
    }

    private func makeSamples(date: Date, dayKey: String, caloriesKcal: Double,
                             proteinG: Double, carbsG: Double, fatG: Double,
                             waterMl: Double) -> [HKQuantitySample] {
        let meta: [String: Any] = [dayKeyMetadata: dayKey]
        func sample(_ id: HKQuantityTypeIdentifier, _ value: Double, _ unit: HKUnit) -> HKQuantitySample? {
            guard value > 0, let type = HKQuantityType.quantityType(forIdentifier: id) else { return nil }
            let q = HKQuantity(unit: unit, doubleValue: value)
            return HKQuantitySample(type: type, quantity: q, start: date, end: date, metadata: meta)
        }
        return [
            sample(.dietaryEnergyConsumed, caloriesKcal, .kilocalorie()),
            sample(.dietaryProtein, proteinG, .gram()),
            sample(.dietaryCarbohydrates, carbsG, .gram()),
            sample(.dietaryFatTotal, fatG, .gram()),
            sample(.dietaryWater, waterMl, HKUnit.literUnit(with: .milli))
        ].compactMap { $0 }
    }

    private func requestAuthorization(types: Set<HKSampleType>) async throws {
        try await withCheckedThrowingContinuation { (cont: CheckedContinuation<Void, Error>) in
            healthStore.requestAuthorization(toShare: types, read: []) { granted, error in
                if let error = error { cont.resume(throwing: error); return }
                if granted { cont.resume() } else {
                    cont.resume(throwing: NSError(domain: "CalorieDashHealth", code: 403,
                        userInfo: [NSLocalizedDescriptionKey: "Health access was not granted."]))
                }
            }
        }
    }

    private func deletePrevious(dayKey: String, types: Set<HKSampleType>) async throws {
        let predicate = HKQuery.predicateForObjects(withMetadataKey: dayKeyMetadata, allowedValues: [dayKey])
        for type in types {
            try await withCheckedThrowingContinuation { (cont: CheckedContinuation<Void, Error>) in
                healthStore.deleteObjects(of: type, predicate: predicate) { _, _, error in
                    if let error = error { cont.resume(throwing: error) } else { cont.resume() }
                }
            }
        }
    }

    private func save(samples: [HKObject]) async throws {
        guard !samples.isEmpty else { return }
        try await withCheckedThrowingContinuation { (cont: CheckedContinuation<Void, Error>) in
            healthStore.save(samples) { _, error in
                if let error = error { cont.resume(throwing: error) } else { cont.resume() }
            }
        }
    }

    // MARK: - Workout reading (import)

    /// One workout read from Apple Health, shaped for the app's
    /// activity log / file-import pipeline.
    struct WorkoutRecord {
        let id: String
        let name: String
        let startISO: String
        let endISO: String
        let durationMins: Double
        let kcal: Double?
        func asDict() -> [String: Any] {
            var d: [String: Any] = [
                "id": id, "name": name, "start": startISO, "end": endISO,
                "durationMins": durationMins,
            ]
            if let kcal = kcal { d["kcal"] = kcal }
            return d
        }
    }

    private func workoutName(_ t: HKWorkoutActivityType) -> String {
        switch t {
        case .running: return "Run"
        case .walking: return "Walk"
        case .cycling: return "Cycling"
        case .swimming: return "Swimming"
        case .hiking: return "Hiking"
        case .yoga: return "Yoga"
        case .functionalStrengthTraining, .traditionalStrengthTraining: return "Strength training"
        case .elliptical: return "Elliptical"
        case .rowing: return "Rowing"
        default: return "Workout"
        }
    }

    /// Read workouts in [startISO, endISO] (ISO-8601). Requests read
    /// authorization for workouts + active energy on first use.
    func readWorkouts(startISO: String, endISO: String) async throws -> [WorkoutRecord] {
        guard isAvailable else {
            throw NSError(domain: "CalorieDashHealth", code: 501,
                          userInfo: [NSLocalizedDescriptionKey: "Apple Health is not available on this device."])
        }
        let workoutType = HKObjectType.workoutType()
        var readTypes: Set<HKObjectType> = [workoutType]
        if let energy = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned) {
            readTypes.insert(energy)
        }
        try await withCheckedThrowingContinuation { (cont: CheckedContinuation<Void, Error>) in
            healthStore.requestAuthorization(toShare: [], read: readTypes) { granted, error in
                if let error = error { cont.resume(throwing: error); return }
                if granted { cont.resume() } else {
                    cont.resume(throwing: NSError(domain: "CalorieDashHealth", code: 403,
                        userInfo: [NSLocalizedDescriptionKey: "Health access was not granted."]))
                }
            }
        }
        let iso = ISO8601DateFormatter()
        guard let start = iso.date(from: startISO), let end = iso.date(from: endISO) else {
            throw NSError(domain: "CalorieDashHealth", code: 400,
                          userInfo: [NSLocalizedDescriptionKey: "Bad date range."])
        }
        let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: [])
        let sort = NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)
        let workouts: [HKWorkout] = try await withCheckedThrowingContinuation { cont in
            let q = HKSampleQuery(sampleType: workoutType, predicate: predicate,
                                  limit: 500, sortDescriptors: [sort]) { _, samples, error in
                if let error = error { cont.resume(throwing: error); return }
                cont.resume(returning: (samples as? [HKWorkout]) ?? [])
            }
            healthStore.execute(q)
        }
        return workouts.map { w in
            var kcal: Double? = nil
            if let e = w.totalEnergyBurned { kcal = e.doubleValue(for: .kilocalorie()) }
            return WorkoutRecord(
                id: w.uuid.uuidString,
                name: workoutName(w.workoutActivityType),
                startISO: iso.string(from: w.startDate),
                endISO: iso.string(from: w.endDate),
                durationMins: w.duration / 60.0,
                kcal: kcal)
        }
    }
}
