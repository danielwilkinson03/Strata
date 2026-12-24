import SwiftUI
import WidgetKit

/// The home screen widget: whose turn it is in each match, and the time left.
@main
struct TurnWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "turns", provider: Provider()) { Face(entry: $0) }
            .configurationDisplayName("Your matches")
            .description("Whose turn it is, and the time left")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

struct Entry: TimelineEntry {
    let date: Date
    let connected: Bool
    let matches: [WidgetData.Match]?
}

struct Provider: TimelineProvider {
    /// iPhones allow a widget some 40 to 70 updates a day.
    private static let regular: TimeInterval = 30 * 60
    /// When time is up, a bot finishes the turn first, and then the next one starts.
    private static let nextTurn: TimeInterval = 10

    func placeholder(in context: Context) -> Entry { sample }

    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        completion(context.isPreview ? sample : entry(at: Date()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        Task {
            await WidgetData.refresh()
            let now = Date()
            let ends = Set((WidgetData.matches ?? []).compactMap(\.ends)).filter { $0 > now }.sorted()
            // Drawn again whenever a clock runs out, also without a connection.
            let entries = [now] + ends
            let next = min(now + Self.regular, ends.first.map { $0 + Self.nextTurn } ?? .distantFuture)
            completion(Timeline(entries: entries.map(entry), policy: .after(next)))
        }
    }

    private func entry(at date: Date) -> Entry {
        Entry(date: date, connected: WidgetData.key != nil, matches: WidgetData.matches)
    }

    /// What the phone shows in its list of widgets. The names are made up.
    private var sample: Entry {
        let ends = (Date().timeIntervalSince1970 + 9.7 * 3600) * 1000
        let match = WidgetData.Match(
            id: "sample", title: "Ann and Ben", status: "Your move", turn: 42, yourMove: true, deadline: ends)
        return Entry(date: Date(), connected: true, matches: [match])
    }
}

private struct Face: View {
    let entry: Entry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        let room = family == .systemLarge ? 6 : family == .systemMedium ? 2 : 1
        let board = Board(connected: entry.connected, matches: entry.matches, now: entry.date, room: room)
            // The rows of a larger widget have links of their own.
            .widgetURL(entry.matches?.first?.link)
        if #available(iOS 17, *) {
            board.containerBackground(Board.background, for: .widget)
        } else {
            board.padding().frame(maxWidth: .infinity, maxHeight: .infinity).background(Board.background)
        }
    }
}
