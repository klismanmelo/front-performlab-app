import SwiftUI

/// Conectado: abas Hoje (resumo + água), Treino (personalizado e intervalado
/// com timer, sem internet) e Sincronização (Apple Health). Sem conexão: a tela de conectar.
struct ContentView: View {
    @Environment(AppState.self) private var state
    @Environment(IntervalTimer.self) private var timer

    var body: some View {
        Group {
            if state.isConnected {
                TabView {
                    HomeView()
                        .tabItem { Label("Hoje", systemImage: "bolt.heart.fill") }
                    TrainView()
                        .tabItem { Label("Treino", systemImage: "timer") }
                    NavigationStack {
                        SyncView()
                            .navigationTitle("Sincronização")
                    }
                    .tabItem { Label("Sincronização", systemImage: "arrow.triangle.2.circlepath") }
                }
                // O timer em tela cheia, por cima de qualquer aba (e de volta
                // sozinho se o app foi fechado no meio do treino).
                .fullScreenCover(isPresented: Binding(get: { timer.isActive }, set: { _ in })) {
                    IntervalTimerView()
                        .environment(timer)
                        .environment(IntervalStore.shared)
                }
            } else {
                NavigationStack {
                    ConnectView()
                        .toolbar(.hidden, for: .navigationBar)
                }
            }
        }
        .tint(Color.brand)
        .preferredColorScheme(.dark)
    }
}

// MARK: - Sincronização com o Apple Health

private struct SyncView: View {
    @Environment(AppState.self) private var state
    @Environment(HomeStore.self) private var home
    @State private var confirmDisconnect = false

    var body: some View {
        List {
            Section {
                VStack(alignment: .leading, spacing: 6) {
                    Label(state.athleteName.map { "Conectado como \($0)" } ?? "Conectado", systemImage: "checkmark.circle.fill")
                        .font(.headline)
                        .foregroundStyle(Color.success)
                    Text(state.serverText)
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
                .padding(.vertical, 4)
            }
            .listRowBackground(Color.card)

            Section("Último envio do Apple Health") {
                if state.isSyncing {
                    HStack(spacing: 10) {
                        ProgressView()
                        Text("Enviando…")
                    }
                } else if let last = state.lastSuccess {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(last, format: .relative(presentation: .named))
                            .font(.headline)
                        if let summary = state.lastSummary {
                            Text(summary).foregroundStyle(.secondary)
                        }
                    }
                } else {
                    Text("Ainda não enviou").foregroundStyle(.secondary)
                }
                if let error = state.lastError, !state.isSyncing {
                    Label(error, systemImage: "exclamationmark.triangle.fill")
                        .font(.footnote)
                        .foregroundStyle(Color.warn)
                }
            }
            .listRowBackground(Color.card)

            Section {
                Button {
                    Task { await SyncEngine.shared.sync(.manual) }
                } label: {
                    Label("Sincronizar agora", systemImage: "arrow.triangle.2.circlepath")
                }
                .disabled(state.isSyncing)

                Button {
                    Task { await SyncEngine.shared.sync(.full) }
                } label: {
                    Label("Reenviar últimos 45 dias", systemImage: "clock.arrow.circlepath")
                }
                .disabled(state.isSyncing)

                Button {
                    Task { await state.requestHealthAccess() }
                } label: {
                    Label("Permissões do Saúde", systemImage: "heart.text.square")
                }
            } footer: {
                Text("O app envia sozinho algumas vezes por dia e logo depois dos treinos do Apple Watch. Não precisa abrir. Para isso, não feche o app deslizando para cima e desbloqueie o iPhone normalmente durante o dia. Para mudar o que o app lê: Ajustes › Saúde › Acesso a Dados e Dispositivos › Prime Atleta.")
            }
            .listRowBackground(Color.card)

            Section {
                Button("Desconectar este iPhone", role: .destructive) { confirmDisconnect = true }
            } footer: {
                Text("Para parar de vez, remova também o aparelho na tela Atleta do Prime Atleta.")
            }
            .listRowBackground(Color.card)
        }
        .canvasBackground()
        .refreshable { await SyncEngine.shared.sync(.manual) }
        .confirmationDialog("Desconectar este iPhone?", isPresented: $confirmDisconnect, titleVisibility: .visible) {
            Button("Desconectar", role: .destructive) {
                Task {
                    await home.clear()
                    await IntervalStore.shared.clear()
                    await CustomWorkoutStore.shared.clear()
                    IntervalTimer.shared.reset()
                    state.disconnect()
                }
            }
        } message: {
            Text(disconnectMessage)
        }
    }

    private var disconnectMessage: String {
        let base = "O app para de enviar dados. Os dados que já estão no Prime Atleta continuam lá."
        let pending = home.pending.filter { $0.kind == .add }.count
        let intervals = IntervalStore.shared.pendingCount
        var warnings: [String] = []
        if pending > 0 {
            warnings.append(pending == 1 ? "1 registro de água ainda não foi enviado" : "\(pending) registros de água ainda não foram enviados")
        }
        if intervals > 0 {
            warnings.append(intervals == 1 ? "1 treino intervalado ainda não foi enviado" : "\(intervals) treinos intervalados ainda não foram enviados")
        }
        let custom = CustomWorkoutStore.shared.pendingCount
        if custom > 0 {
            warnings.append(custom == 1 ? "1 treino personalizado ainda não foi enviado" : "\(custom) treinos personalizados ainda não foram enviados")
        }
        if CustomWorkoutStore.shared.draft != nil {
            warnings.append("o treino personalizado em andamento não foi salvo")
        }
        guard !warnings.isEmpty else { return base }
        return base + " Atenção: \(warnings.joined(separator: "; ")). Isso será perdido."
    }
}

// MARK: - Conectar

private struct ConnectView: View {
    @Environment(AppState.self) private var state
    @State private var server = ""
    @State private var token = ""

    var body: some View {
        Form {
            Section {
                VStack(alignment: .leading, spacing: 14) {
                    Wordmark(height: 44)
                    Text("Sua prontidão, carga e água na mão. E o sono, a VFC e os treinos do Apple Watch indo sozinhos para o Prime Atleta.")
                        .font(.headline)
                        .foregroundStyle(Color.ink)
                }
                .padding(.vertical, 10)
            }
            .listRowBackground(Color.clear)

            Section("Como conectar") {
                Text("1. No Prime Atleta, abra **Atleta › App do iPhone** e toque em **Conectar iPhone**.")
                Text("2. No iPhone, toque em **Abrir no app Prime Atleta**. Pronto.")
                Text("Abriu no computador? Copie o endereço e o código e cole aqui embaixo.")
                    .foregroundStyle(.secondary)
            }
            .listRowBackground(Color.card)

            Section("Ou cole à mão") {
                TextField("Endereço (ex.: primeatleta.vercel.app)", text: $server)
                    .keyboardType(.URL)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                TextField("Código (pas_…)", text: $token)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .font(.system(.body, design: .monospaced))
                Button {
                    Task { await state.connect(server: server, token: token) }
                } label: {
                    if state.isConnecting {
                        HStack(spacing: 10) {
                            ProgressView()
                            Text("Conectando…")
                        }
                    } else {
                        Text("Conectar")
                    }
                }
                .buttonStyle(.prime())
                .disabled(state.isConnecting || server.isEmpty || token.isEmpty)
            }
            .listRowBackground(Color.card)

            if let error = state.connectError {
                Section {
                    Label(error, systemImage: "exclamationmark.triangle.fill")
                        .foregroundStyle(Color.warn)
                }
                .listRowBackground(Color.card)
            }

            if !HealthReader.isAvailable {
                Section {
                    Text("Este aparelho não tem o app Saúde (iPad ou simulador sem dados). Use num iPhone.")
                        .foregroundStyle(.secondary)
                }
                .listRowBackground(Color.card)
            }
        }
        .canvasBackground()
    }
}
