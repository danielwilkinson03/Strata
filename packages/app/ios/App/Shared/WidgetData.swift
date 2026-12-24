import Foundation

/// What the home screen widget knows: its key for the server, and the last answer. The app and the widget are separate
/// programs, so it is kept in a place both can reach. Losing any of it is harmless, because it can be fetched again.
struct WidgetData {
    /// One match, as packages/server/src/widget.ts describes it.
    struct Match: Decodable, Identifiable {
        let id: String
        let title: String
        let status: String
        let turn: Int
        let yourMove: Bool
        /// In milliseconds, by the server's clock. Missing when nothing is counting down.
        var deadline: Double?

        var ends: Date? { deadline.map { Date(timeIntervalSince1970: $0 / 1000) } }
        /// The app reads this address in src/online/widget.ts.
        var link: URL { URL(string: "strata://match/\(id)")! }
    }

    private struct Answer: Decodable {
        let at: Double
        let matches: [Match]
    }

    private static let group = "group.io.github.danielwilkinson03.strata"
    private static let saved = UserDefaults(suiteName: group)

    static var key: String? { saved?.string(forKey: "key") }

    static func connect(server: String, key: String) {
        disconnect()
        saved?.set(server, forKey: "server")
        saved?.set(key, forKey: "key")
    }

    static func disconnect() {
        for name in ["key", "server", "answer", "ahead"] { saved?.removeObject(forKey: name) }
    }

    /// The matches with their deadlines by this phone's own clock, or nil if the server has not answered yet.
    static var matches: [Match]? {
        guard let answer = saved?.data(forKey: "answer") else { return nil }
        return read(answer, ahead: saved?.double(forKey: "ahead") ?? 0)?.matches
    }

    /// `ahead` is how much later it is on this phone than on the server, in milliseconds.
    static func read(_ data: Data, ahead: Double) -> (at: Double, matches: [Match])? {
        guard let answer = try? JSONDecoder().decode(Answer.self, from: data) else { return nil }
        let matches = answer.matches.map { match in
            var mine = match
            mine.deadline = match.deadline.map { $0 + ahead }
            return mine
        }
        return (answer.at, matches)
    }

    /// Asks the server for the latest. What is already known stays if that fails.
    static func refresh() async {
        guard let key, let server = saved?.string(forKey: "server"), let url = URL(string: server + "/api/widget") else { return }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
        request.setValue("Bearer widget.\(key)", forHTTPHeaderField: "Authorization")
        guard let (data, response) = try? await URLSession.shared.data(for: request) else { return }
        // Someone else may have signed in on this phone meanwhile.
        guard key == Self.key else { return }
        switch (response as? HTTPURLResponse)?.statusCode {
        case 200:
            guard let answer = read(data, ahead: 0) else { return }
            saved?.set(data, forKey: "answer")
            saved?.set(Date().timeIntervalSince1970 * 1000 - answer.at, forKey: "ahead")
        case 401:
            disconnect()
        default:
            break
        }
    }
}
