import Foundation
import WatchConnectivity

/// Recebe do app do Apple Watch os treinos intervalados feitos no pulso.
///
/// Cada treino chega com o id gerado no Watch e entra na mesma fila do timer
/// do iPhone (`IntervalQueue`): vai para o servidor junto com o Apple Health,
/// funciona sem internet e não duplica. O treino gravado no Watch (FC e
/// calorias) chega pelo Saúde e se liga a ele no servidor pelo horário.
final class WatchBridge: NSObject, WCSessionDelegate {
    static let shared = WatchBridge()

    /// Chamado no lançamento do app: o iOS pode acordar o app em segundo
    /// plano só para entregar um treino do Watch.
    func start() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
        guard let record = WatchLink.record(from: userInfo) else { return }
        Task {
            await IntervalStore.shared.add(record)
            await IntervalStore.shared.send()
        }
    }

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {}

    func sessionDidBecomeInactive(_ session: WCSession) {}

    /// Troca de relógio pareado: ativa de novo para falar com o novo.
    func sessionDidDeactivate(_ session: WCSession) {
        WCSession.default.activate()
    }
}
