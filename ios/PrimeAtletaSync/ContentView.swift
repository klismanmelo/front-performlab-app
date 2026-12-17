import SwiftUI

/// Tela única do app: conectar, ver o último envio e sincronizar na hora.
struct ContentView: View {
    @Environment(AppState.self) private var state

    var body: some View {
        NavigationStack {
            Group {
                if state.isConnected {
                    ConnectedView()
                } else {
                    ConnectView()
                }
            }
            .navigationTitle("Prime Atleta Sync")
        }
        .tint(Color.brand)
        .preferredColorScheme(.dark)
    }
}

// MARK: - Conectado

private struct ConnectedView: View {
    @Environment(AppState.self) private var state
    @State private var confirmDisconnect = false

    var body: some View {
        List {
            Section {
                VStack(alignment: .leading, spacing: 6) {
                    Label(state.athleteName.map { "Conectado como \($0)" } ?? "Conectado", systemImage: "checkmark.circle.fill")
                        .font(.headline)
                        .foregroundStyle(Color.brand)
                    Text(state.serverText)
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
                .padding(.vertical, 4)
            }

            Section("Último envio") {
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
                        .foregroundStyle(.orange)
                }
            }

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
                Text("O app envia sozinho algumas vezes por dia e logo depois dos treinos do Apple Watch. Não precisa abrir. Para isso, não feche o app deslizando para cima e desbloqueie o iPhone normalmente durante o dia. Para mudar o que o app lê: Ajustes › Saúde › Acesso a Dados e Dispositivos › PA Sync.")
            }

            Section {
                Button("Desconectar este iPhone", role: .destructive) { confirmDisconnect = true }
            } footer: {
                Text("Para parar de vez, remova também o aparelho na tela Atleta do Prime Atleta.")
            }
        }
        .refreshable { await SyncEngine.shared.sync(.manual) }
        .confirmationDialog("Desconectar este iPhone?", isPresented: $confirmDisconnect, titleVisibility: .visible) {
            Button("Desconectar", role: .destructive) { state.disconnect() }
        } message: {
            Text("O app para de enviar dados. Os dados que já estão no Prime Atleta continuam lá.")
        }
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
                VStack(alignment: .leading, spacing: 8) {
                    Image(systemName: "applewatch.radiowaves.left.and.right")
                        .font(.system(size: 36))
                        .foregroundStyle(Color.brand)
                    Text("Seu sono, VFC, FC de repouso e treinos do Apple Watch indo sozinhos para o Prime Atleta.")
                        .font(.headline)
                }
                .padding(.vertical, 6)
            }

            Section("Como conectar") {
                Text("1. No Prime Atleta, abra **Atleta › App do iPhone** e toque em **Conectar iPhone**.")
                Text("2. No iPhone, toque em **Abrir no app Prime Atleta Sync**. Pronto.")
                Text("Abriu no computador? Copie o endereço e o código e cole aqui embaixo.")
                    .foregroundStyle(.secondary)
            }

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
                        Text("Conectar").bold()
                    }
                }
                .disabled(state.isConnecting || server.isEmpty || token.isEmpty)
            }

            if let error = state.connectError {
                Section {
                    Label(error, systemImage: "exclamationmark.triangle.fill")
                        .foregroundStyle(.orange)
                }
            }

            if !HealthReader.isAvailable {
                Section {
                    Text("Este aparelho não tem o app Saúde (iPad ou simulador sem dados). Use num iPhone.")
                        .foregroundStyle(.secondary)
                }
            }
        }
    }
}

extension Color {
    /// Verde-limão do Prime Atleta.
    static let brand = Color(red: 0.776, green: 0.945, blue: 0.208) // #C6F135
}
