import SwiftUI
import AppKit
import WebKit
import Security

// Only authenticated GET requests to the running League client on loopback.
final class RiotTLS: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
    func urlSession(_ session: URLSession, didReceive challenge: URLAuthenticationChallenge,
                    completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        let p = challenge.protectionSpace
        guard p.host == "127.0.0.1", p.authenticationMethod == NSURLAuthenticationMethodServerTrust,
              let trust = p.serverTrust, let file = Bundle.main.url(forResource: "riot", withExtension: "der"),
              let bytes = try? Data(contentsOf: file), let ca = SecCertificateCreateWithData(nil, bytes as CFData),
              SecTrustSetAnchorCertificates(trust, [ca] as CFArray) == errSecSuccess,
              SecTrustSetAnchorCertificatesOnly(trust, true) == errSecSuccess,
              SecTrustEvaluateWithError(trust, nil) else { completionHandler(.cancelAuthenticationChallenge,nil); return }
        completionHandler(.useCredential,URLCredential(trust: trust))
    }
}

typealias Object = [String:Any]
struct Client {
    let port: Int
    private let auth: String
    init?() {
        var paths = ["/Applications/League of Legends.app/Contents/LoL/lockfile",
                     NSHomeDirectory()+"/Applications/League of Legends.app/Contents/LoL/lockfile"]
        if let path = ProcessInfo.processInfo.environment["BP_GAP_LOCKFILE"] { paths.insert(path, at: 0) }
        guard let path = paths.first(where: {FileManager.default.fileExists(atPath:$0)}),
              let line = try? String(contentsOfFile:path,encoding:.utf8) else {return nil}
        let fields = line.trimmingCharacters(in:.whitespacesAndNewlines).components(separatedBy:":")
        guard fields.count == 5, fields[4] == "https", let n = Int(fields[2]), (1024...65535).contains(n) else {return nil}
        port = n
        auth = "Basic " + Data(("riot:" + fields[3]).utf8).base64EncodedString()
    }
    func get(_ path:String, _ http:URLSession) async throws -> Any? {
        guard let url = URL(string:"https://127.0.0.1:\(port)/lol-champ-select/v1/"+path) else {throw URLError(.badURL)}
        var req = URLRequest(url:url,timeoutInterval:1.5)
        req.setValue(auth,forHTTPHeaderField:"Authorization")
        let (bytes,resp) = try await http.data(for:req)
        let code = (resp as? HTTPURLResponse)?.statusCode
        if code == 404 {return nil}
        guard code == 200 else {throw URLError(.badServerResponse)}
        return try JSONSerialization.jsonObject(with:bytes)
    }
}
// Keep summoner identities, chat and all unneeded session fields out of the view.
func visibleFields(_ raw:Object) -> Object {
    let actions = (raw["actions"] as? [[Object]] ?? []).map { group in
        group.filter {($0["type"] as? String) == "pick" && ($0["completed"] as? Bool) == true}
             .map { $0.filter { ["type","completed","actorCellId"].contains($0.key) } }
    }
    let locked = Set(actions.flatMap{$0}.compactMap{$0["actorCellId"] as? Int})
    let allies = (raw["myTeam"] as? [Object] ?? []).map { p in
        p.filter { ["cellId","assignedPosition","championId","championPickIntent"].contains($0.key) }
    }
    let enemies = (raw["theirTeam"] as? [Object] ?? []).filter { locked.contains($0["cellId"] as? Int ?? -1) }
        .map { p in p.filter { ["cellId","championId"].contains($0.key) } }
    let bans = (raw["bans"] as? Object ?? [:]).filter { ["myTeamBans","theirTeamBans"].contains($0.key) }
    return ["myTeam":allies,"theirTeam":enemies,"localPlayerCellId":raw["localPlayerCellId"] as? Int ?? -1,
            "actions":actions,"bans":bans]
}

@MainActor
final class Companion:NSObject,WKNavigationDelegate,WKUIDelegate {
    weak var web:WKWebView?
    var loop:Task<Void,Never>?
    var previous = Data()
    var lastClientFrame:CGRect?
    let http:URLSession = {
        let conf=URLSessionConfiguration.ephemeral
        conf.urlCache=nil
        conf.httpShouldSetCookies=false
        conf.connectionProxyDictionary=[:]
        return URLSession(configuration:conf,delegate:RiotTLS(),delegateQueue:nil)
    }()
    func webView(_ webView:WKWebView, didFinish navigation:WKNavigation!) {
        loop?.cancel()
        previous=Data()
        loop=Task { [weak self] in
            while !Task.isCancelled {
                guard let self else {return}
                let active=await self.poll()
                try? await Task.sleep(nanoseconds:active ? 450_000_000 : 2_000_000_000)
            }
        }
    }
    func webView(_ webView:WKWebView, runOpenPanelWith parameters:WKOpenPanelParameters,
                 initiatedByFrame frame:WKFrameInfo, completionHandler:@escaping ([URL]?)->Void){
        let panel=NSOpenPanel()
        panel.allowsMultipleSelection=false
        panel.canChooseDirectories=false
        panel.begin {result in completionHandler(result == .OK ? panel.urls : nil)}
    }
    func dock() {
        guard let win=web?.window,let first=NSScreen.screens.first,
              let wins=CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements],kCGNullWindowID) as? [Object]
        else{return}
        for w in wins {
            guard let title=w["kCGWindowOwnerName"] as? String,title.lowercased().contains("league"),
                  let box=w["kCGWindowBounds"] as? [String:CGFloat],let x=box["X"],let y=box["Y"],
                  let width=box["Width"],let height=box["Height"],width>=800,height>=480 else {continue}
            let frame=CGRect(x:x,y:first.frame.height-y-height,width:width,height:height)
            guard lastClientFrame != frame else{return}
            lastClientFrame=frame
            let screen=NSScreen.screens.max(by:{$0.visibleFrame.intersection(frame).width < $1.visibleFrame.intersection(frame).width}) ?? first
            let bounds=screen.visibleFrame
            let right=bounds.maxX-frame.maxX, left=frame.minX-bounds.minX
            let size=min(398,max(335,max(left,right)-8))
            let pos=right>=left ? min(frame.maxX+8,bounds.maxX-size):max(frame.minX-size-8,bounds.minX)
            let h=min(bounds.height,max(height,740))
            let top=min(bounds.maxY,max(bounds.minY+h,frame.maxY))
            win.setFrame(NSRect(x:pos,y:top-h,width:size,height:h),display:true)
            return
        }
    }
    func poll() async -> Bool {
        var state="offline", data=Object(), available=[Int]()
        if let client=Client(){
            do{
                if let raw=try await client.get("session",http) as? Object {
                    data=visibleFields(raw);state="active"
                    if let list=try? await client.get("pickable-champion-ids",http) as? [Int] {available=list}
                    dock()
                } else {state="idle"}
            }catch{state="error"}
        }
        if state != "active" {lastClientFrame=nil}
        let args:Object=["state":state,"snapshot":data,"available":available]
        if let bytes=try? JSONSerialization.data(withJSONObject:args,options:.sortedKeys),bytes != previous {
            web?.callAsyncJavaScript("onLCU(state,snapshot,available)",arguments:args,in:nil,in:.page,completionHandler:nil)
            previous=bytes
        }
        return state=="active"
    }
}
struct SideView:NSViewRepresentable {
    func makeCoordinator()->Companion {Companion()}
    func makeNSView(context:Context)->WKWebView {
        let config=WKWebViewConfiguration()
        config.userContentController.addUserScript(WKUserScript(source:"window.BP_NATIVE=true",injectionTime:.atDocumentStart,forMainFrameOnly:true))
        let view=WKWebView(frame:.zero,configuration:config)
        view.navigationDelegate=context.coordinator;view.uiDelegate=context.coordinator
        context.coordinator.web=view
        if let url=Bundle.main.url(forResource:"index",withExtension:"html") {
            view.loadFileURL(url,allowingReadAccessTo:url.deletingLastPathComponent())
        }
        DispatchQueue.main.async {view.window?.level = .floating}
        return view
    }
    func updateNSView(_ nsView:WKWebView,context:Context){}
    static func dismantleNSView(_ view:WKWebView,coordinator:Companion){
        coordinator.loop?.cancel();coordinator.http.invalidateAndCancel()
    }
}
@main struct BPGap:App {
    var body: some Scene {
        Window("BP Gap",id:"draft"){SideView().frame(minWidth:320,minHeight:500)}
            .defaultSize(width:390,height:820)
    }
}
