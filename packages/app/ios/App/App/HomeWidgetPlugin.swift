import Capacitor
import UIKit
import WidgetKit

/// Lets the app hand the widget its key. `src/online/widget.ts` describes each method.
@objc(HomeWidgetPlugin)
class HomeWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "HomeWidgetPlugin"
    let jsName = "HomeWidget"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "connect", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "disconnect", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "add", returnType: CAPPluginReturnPromise)
    ]

    override func load() {
        // The player may just have finished a turn.
        NotificationCenter.default.addObserver(
            self, selector: #selector(update), name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    @objc private func update() {
        WidgetCenter.shared.reloadAllTimelines()
    }

    @objc func status(_ call: CAPPluginCall) {
        WidgetCenter.shared.getCurrentConfigurations { result in
            let placed = (try? result.get())?.isEmpty == false
            // Only the player can put a widget on an iPhone's home screen.
            call.resolve(["connected": WidgetData.key != nil, "placed": placed, "canAdd": false])
        }
    }

    @objc func connect(_ call: CAPPluginCall) {
        guard let server = call.getString("server"), let key = call.getString("key") else {
            return call.reject("Something is missing")
        }
        WidgetData.connect(server: server, key: key)
        update()
        call.resolve()
    }

    @objc func disconnect(_ call: CAPPluginCall) {
        let key = WidgetData.key
        WidgetData.disconnect()
        update()
        call.resolve(["key": key ?? NSNull()])
    }

    @objc func add(_ call: CAPPluginCall) {
        call.reject("Only the player can do this on an iPhone")
    }
}
