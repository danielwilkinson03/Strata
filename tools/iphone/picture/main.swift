// Draws the iPhone's home screen widget at each of its sizes into one picture, because no tool can add a widget to the
// simulator's home screen. It also reads an answer the way the widget does. GitHub runs it from iphone.yml:
//   swiftc <the widget's WidgetData.swift and WidgetViews.swift> main.swift -o draw && ./draw widget.png
import AppKit
import SwiftUI

let now = Date()
let at = now.timeIntervalSince1970 * 1000
let hour = 3_600_000.0
let answer = """
{"at": \(at), "matches": [
  {"id": "a", "title": "Ben and Cleo", "status": "Your move", "turn": 42, "yourMove": true, "deadline": \(at + 4 * hour)},
  {"id": "b", "title": "Maximiliana, Bartholomew, Alexandria and Christopher", "status": "Your move", "turn": 299, "yourMove": true, "deadline": \(at + 11 * hour), "later": "added"},
  {"id": "c", "title": "Dan", "status": "Waiting for Maximiliana, Bartholomew and Alexandria", "turn": 7, "yourMove": false, "deadline": \(at + hour / 3)},
  {"id": "d", "title": "Eve and Finn", "status": "Your move", "turn": 120, "yourMove": true, "deadline": \(at - 5000)},
  {"id": "e", "title": "Gus", "status": "Waiting to start", "turn": 0, "yourMove": false, "deadline": null}
]}
"""
let matches = WidgetData.read(Data(answer.utf8), ahead: 0)?.matches ?? []
precondition(matches.count == 5, "The widget cannot read what the server sends")

struct Sheet: View {
    var body: some View {
        VStack(spacing: 12) {
            HStack(spacing: 12) {
                widget(matches, 1, 170, 170)
                widget([matches[1]], 1, 170, 170)
            }
            widget(matches, 2, 364, 170)
            widget(matches, 6, 364, 382)
            HStack(spacing: 12) {
                widget(nil, 1, 170, 170, connected: false)
                widget([], 1, 170, 170)
            }
        }
        .padding(12)
        .background(.gray)
    }

    func widget(_ shown: [WidgetData.Match]?, _ room: Int, _ width: CGFloat, _ height: CGFloat, connected: Bool = true) -> some View {
        Board(connected: connected, matches: shown, now: now, room: room, links: false)
            .padding(16)
            .frame(width: width, height: height)
            .background(Board.background)
            .clipShape(RoundedRectangle(cornerRadius: 24))
    }
}

@MainActor func draw() -> Data? {
    let drawer = ImageRenderer(content: Sheet())
    drawer.scale = 2
    return drawer.cgImage.flatMap { NSBitmapImageRep(cgImage: $0).representation(using: .png, properties: [:]) }
}

guard let png = MainActor.assumeIsolated({ draw() }) else { fatalError("Nothing was drawn") }
try png.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
