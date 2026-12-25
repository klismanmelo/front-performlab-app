import BackgroundTasks
import SwiftUI
import UIKit

/// Prime Atleta no iPhone: mostra o resumo do dia (prontidão, carga, água,
/// jogo e últimos treinos), registra água, o treino personalizado e o
/// intervalado (timer) mesmo sem internet e envia o Apple
/// Health (sono, VFC, FC de repouso, VO2máx, peso, água e treinos do Apple
/// Watch) sozinho para o Prime Atleta. O site continua sendo o app completo.
@main
struct PrimeAtletaSyncApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environment(AppState.shared)
                .environment(HomeStore.shared)
                .environment(IntervalStore.shared)
                .environment(CustomWorkoutStore.shared)
                .environment(IntervalTimer.shared)
                .onOpenURL { url in
                    Task { await AppState.shared.handlePairingURL(url) }
                }
        }
        .onChange(of: scenePhase) { _, phase in
            switch phase {
            case .active:
                // Ao abrir o app: manda a água e os treinos da fila, atualiza o
                // resumo e envia o que chegou no Saúde desde a última vez.
                IntervalTimer.shared.didBecomeActive()
                Task { await HomeStore.shared.refresh() }
                Task { await SyncEngine.shared.sync(.automatic) }
            case .background:
                // Timer rodando: as trocas de fase viram notificações.
                IntervalTimer.shared.didEnterBackground()
                BackgroundRefresh.schedule()
            default:
                break
            }
        }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        NavigationBarStyle.apply()
        // As duas coisas precisam ser registradas aqui, no lançamento, para o
        // iOS conseguir acordar o app em segundo plano.
        BackgroundRefresh.register()
        HealthObservers.shared.start()
        NetworkWatcher.shared.start()
        return true
    }
}

/// Atualização em segundo plano do iOS (BGAppRefreshTask): uma rede de
/// segurança para quando o Saúde não avisa o app sozinho.
enum BackgroundRefresh {
    static let identifier = "com.primeatleta.sync.refresh"

    static func register() {
        BGTaskScheduler.shared.register(forTaskWithIdentifier: identifier, using: nil) { task in
            guard let task = task as? BGAppRefreshTask else { return }
            schedule() // já deixa a próxima marcada
            let work = Task {
                // Água e treinos registrados sem internet: aproveita para enviar.
                await WaterQueue.shared.flush()
                await IntervalQueue.shared.flush()
                await CustomWorkoutQueue.shared.flush()
                let outcome = await SyncEngine.shared.sync(.automatic)
                task.setTaskCompleted(success: outcome.succeeded)
            }
            task.expirationHandler = { work.cancel() }
        }
    }

    static func schedule() {
        let request = BGAppRefreshTaskRequest(identifier: identifier)
        request.earliestBeginDate = Date(timeIntervalSinceNow: 3 * 60 * 60)
        try? BGTaskScheduler.shared.submit(request)
    }
}
