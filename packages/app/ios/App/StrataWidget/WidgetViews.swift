import SwiftUI

/// What the widget looks like. It does not use WidgetKit, so that tools/iphone/picture can draw it on a Mac.
struct Board: View {
    let connected: Bool
    let matches: [WidgetData.Match]?
    let now: Date
    /// How many matches fit. One is shown in large print.
    let room: Int
    /// Off for the picture, because a Mac cannot draw links into one.
    var links = true

    static let background = Color(red: 0x24 / 255, green: 0x1B / 255, blue: 0x1E / 255)
    static let gold = Color(red: 0xF0 / 255, green: 0xB2 / 255, blue: 0x4A / 255)
    static let text = Color(red: 0xFB / 255, green: 0xF0 / 255, blue: 0xDE / 255)
    static let quiet = Color(red: 0xD6 / 255, green: 0xC4 / 255, blue: 0xB6 / 255)

    var body: some View {
        if !connected {
            say("Open Strata and sign in to see your matches here")
        } else if let matches {
            if matches.isEmpty {
                say("No matches with friends right now")
            } else if room == 1 || matches.count == 1 {
                Large(match: matches[0], now: now, more: matches.count - 1)
            } else {
                VStack(alignment: .leading, spacing: 8) {
                    ForEach(matches.prefix(room)) { match in
                        if links {
                            Link(destination: match.link) { Row(match: match, now: now) }
                        } else {
                            Row(match: match, now: now)
                        }
                    }
                    if matches.count > room { More(count: matches.count - room) }
                }
            }
        } else {
            say("Looking up your matches…")
        }
    }

    private func say(_ text: String) -> some View {
        Text(text)
            .font(.subheadline)
            .foregroundStyle(Self.text)
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

private struct Large: View {
    let match: WidgetData.Match
    let now: Date
    let more: Int

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Status(match: match, now: now).font(.headline)
            Clock(match: match, now: now).font(.title.weight(.medium))
            Title(match: match, lines: 2)
            if more > 0 { More(count: more) }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
}

private struct Row: View {
    let match: WidgetData.Match
    let now: Date

    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 1) {
                Status(match: match, now: now).font(.subheadline.weight(.semibold))
                Title(match: match, lines: 1)
            }
            Spacer(minLength: 8)
            // A running clock takes all the room it can get.
            Clock(match: match, now: now)
                .font(.callout)
                .multilineTextAlignment(.trailing)
                .frame(width: 84, alignment: .trailing)
        }
    }
}

private struct Status: View {
    let match: WidgetData.Match
    let now: Date

    var body: some View {
        // Once time is up the next turn has begun, but this phone has not heard about it yet.
        let over = match.ends.map { $0 <= now } ?? false
        Text(over ? "Time is up" : match.status)
            .foregroundStyle(match.yourMove && !over ? Board.gold : Board.text)
            .lineLimit(1)
            .minimumScaleFactor(0.8)
    }
}

/// Counts down by itself, without waking the app.
private struct Clock: View {
    let match: WidgetData.Match
    let now: Date

    var body: some View {
        if let ends = match.ends, ends > now {
            Text(timerInterval: now...ends, countsDown: true)
                .monospacedDigit()
                .foregroundStyle(Board.text)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
    }
}

private struct Title: View {
    let match: WidgetData.Match
    let lines: Int

    var body: some View {
        Text(match.turn > 0 ? "Turn \(String(match.turn)) · \(match.title)" : match.title)
            .font(.caption)
            .foregroundStyle(Board.quiet)
            .lineLimit(lines)
    }
}

private struct More: View {
    let count: Int

    var body: some View {
        Text("and \(count) more").font(.caption).foregroundStyle(Board.quiet)
    }
}
