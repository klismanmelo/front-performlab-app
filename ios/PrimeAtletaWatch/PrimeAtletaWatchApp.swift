import HealthKit
import SwiftUI
import WatchKit

/// Prime Atleta no Apple Watch: a noite de sono (do Saúde do relógio) e o
/// treino intervalado no pulso, gravado como treino de verdade (FC e
/// calorias). Tudo funciona sem internet e sem o iPhone por perto; os treinos
/// vão para o iPhone quando ele estiver perto, e dele para o Prime Atleta.
@main
struct PrimeAtletaWatchApp: App {
    @WKApplicationDelegateAdaptor(WatchAppDelegate.self) private var appDelegate
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            WatchRootView()
                .environment(WatchIntervalTimer.shared)
                .environment(WorkoutManager.shared)
                .environment(SleepStore.shared)
                .environment(PhoneLink.shared)
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active {
                Task { await SleepStore.shared.refresh() }
            }
        }
    }
}

final class WatchAppDelegate: NSObject, WKApplicationDelegate {
    func applicationDidFinishLaunching() {
        Task { @MainActor in PhoneLink.shared.start() }
    }

    /// O app fechou no meio do treino: o watchOS abre de novo e devolve a sessão.
    func handleActiveWorkoutRecovery() {
        Task { @MainActor in WatchIntervalTimer.shared.recoverWorkout() }
    }
}
