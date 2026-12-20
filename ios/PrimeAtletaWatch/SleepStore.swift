import Foundation
import HealthKit
import Observation
import WidgetKit

/// A última noite para a tela Sono, lida do Saúde do próprio relógio.
@MainActor
@Observable
final class SleepStore {
    static let shared = SleepStore()

    private(set) var night: SleepNight?
    private(set) var loaded = false
    private(set) var error: String?

    func refresh() async {
        guard HKHealthStore.isHealthDataAvailable() else {
            loaded = true
            return
        }
        await WorkoutManager.shared.requestAuthorization()
        do {
            night = try await SleepReader.lastNight(store: WorkoutManager.shared.store)
            error = nil
        } catch {
            self.error = error.localizedDescription
        }
        loaded = true
        // O mostrador lê o Saúde sozinho; pede para ele atualizar agora.
        WidgetCenter.shared.reloadAllTimelines()
    }
}
