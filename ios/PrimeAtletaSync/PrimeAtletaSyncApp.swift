import BackgroundTasks
import SwiftUI
import UIKit

/// Prime Atleta Sync: lê o Apple Health (sono, VFC, FC de repouso, VO2máx,
/// peso, água e treinos do Apple Watch) e envia sozinho para o Prime Atleta.
@main
struct PrimeAtletaSyncApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environment(AppState.shared)
                .onOpenURL { url in
                    Task { await AppState.shared.handlePairingURL(url) }
                }
        }
        .onChange(of: scenePhase) { _, phase in
            switch phase {
            case .active:
                // Ao abrir o app, envia o que chegou desde a última vez.
                Task { await SyncEngine.shared.sync(.automatic) }
            case .background:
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
        // As duas coisas precisam ser registradas aqui, no lançamento, para o
        // iOS conseguir acordar o app em segundo plano.
        BackgroundRefresh.register()
        HealthObservers.shared.start()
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
