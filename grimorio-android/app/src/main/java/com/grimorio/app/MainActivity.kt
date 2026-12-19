package com.grimorio.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.print.PrintAttributes
import android.print.PrintManager
import android.view.HapticFeedbackConstants
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.File
import java.net.Inet4Address
import java.net.NetworkInterface

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingExportJson: String? = null
    private var webPageLoaded: Boolean = false
    private var pendingExternalPayload: Pair<String, String>? = null
    private var pendingWebPermission: PermissionRequest? = null
    private val lanServer = GrimorioLanServer()
    private val nativeWsClient = GrimorioWsClient(
        onOpen = { id -> dispatchNativeWs(id, "open", "") },
        onMessage = { id, text -> dispatchNativeWs(id, "message", text) },
        onClose = { id, reason -> dispatchNativeWs(id, "close", reason) },
        onError = { id, err -> dispatchNativeWs(id, "error", err) }
    )

    private fun dispatchNativeWs(id: Int, ev: String, data: String) {
        val qEv = JSONObject.quote(ev)
        val qData = JSONObject.quote(data)
        runOnUiThread {
            if (!webPageLoaded) return@runOnUiThread
            webView.evaluateJavascript(
                "window.GrimorioRealtime && GrimorioRealtime._onNativeWs && GrimorioRealtime._onNativeWs($id, $qEv, $qData);",
                null
            )
        }
    }

    private val cameraPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val req = pendingWebPermission
        pendingWebPermission = null
        if (req != null) {
            if (granted) req.grant(req.resources) else req.deny()
        }
    }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = filePathCallback
        filePathCallback = null
        if (callback == null) return@registerForActivityResult

        if (result.resultCode == Activity.RESULT_OK) {
            val data = result.data
            val uris = when {
                data?.clipData != null -> {
                    val count = data.clipData!!.itemCount
                    Array(count) { i -> data.clipData!!.getItemAt(i).uri }
                }
                data?.data != null -> arrayOf(data.data!!)
                else -> emptyArray()
            }
            callback.onReceiveValue(if (uris.isNotEmpty()) uris else null)
        } else {
            callback.onReceiveValue(null)
        }
    }

    private val createJsonDocumentLauncher = registerForActivityResult(
        ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        val payload = pendingExportJson
        pendingExportJson = null
        if (uri == null || payload == null) return@registerForActivityResult
        try {
            contentResolver.openOutputStream(uri)?.use { out ->
                out.write(payload.toByteArray(Charsets.UTF_8))
                out.flush()
            }
            Toast.makeText(this, "File JSON salvato", Toast.LENGTH_SHORT).show()
        } catch (e: Exception) {
            Toast.makeText(this, "Errore nel salvataggio: ${e.message}", Toast.LENGTH_LONG).show()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, true)
        applySystemBarColors("#231710", lightIcons = false)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#231710"))
            overScrollMode = WebView.OVER_SCROLL_NEVER

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                allowFileAccess = false
                allowContentAccess = true
                useWideViewPort = true
                loadWithOverviewMode = true
                builtInZoomControls = false
                displayZoomControls = false
                setSupportZoom(false)
                mediaPlaybackRequiresUserGesture = false
                // Allow ws:// LAN WebSocket connections from https://appassets.androidplatform.net
                mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            }

            addJavascriptInterface(GrimorioAndroidBridge(), "AndroidBridge")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest
                ): Boolean {
                    val host = request.url.host ?: ""
                    if (host == "appassets.androidplatform.net") {
                        return false
                    }
                    // Open external URLs in system browser
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, request.url))
                    } catch (_: Exception) {
                        // Ignore if no browser available
                    }
                    return true
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    webPageLoaded = true
                    flushPendingExternalPayload()
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onPermissionRequest(request: PermissionRequest?) {
                    if (request == null) return
                    val wantsVideo = request.resources.any { it == PermissionRequest.RESOURCE_VIDEO_CAPTURE }
                    if (!wantsVideo) { request.deny(); return }
                    runOnUiThread {
                        val granted = ContextCompat.checkSelfPermission(
                            this@MainActivity,
                            Manifest.permission.CAMERA
                        ) == PackageManager.PERMISSION_GRANTED
                        if (granted) {
                            request.grant(request.resources)
                        } else {
                            pendingWebPermission?.deny()
                            pendingWebPermission = request
                            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                        }
                    }
                }

                override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    this@MainActivity.filePathCallback?.onReceiveValue(null)
                    this@MainActivity.filePathCallback = filePathCallback

                    val acceptTypes = fileChooserParams?.acceptTypes
                        ?.filter { it.isNotBlank() }
                        ?: emptyList()

                    val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = when {
                            acceptTypes.any { it.startsWith("image/") } -> "image/*"
                            else -> "*/*"
                        }
                        if (acceptTypes.any { it.contains("json") }) {
                            putExtra(
                                Intent.EXTRA_MIME_TYPES,
                                arrayOf("application/json", "text/plain", "application/octet-stream")
                            )
                        }
                    }

                    return try {
                        fileChooserLauncher.launch(Intent.createChooser(intent, "Seleziona file"))
                        true
                    } catch (_: Exception) {
                        this@MainActivity.filePathCallback = null
                        false
                    }
                }
            }
        }

        setContentView(webView)

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            val launchRole = intent?.getStringExtra("grimorio_launch_role")
            val roleQuery = when (launchRole) {
                "master" -> "?role=master"
                "player" -> "?role=player"
                else -> ""
            }
            webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html$roleQuery")
        }

        handleIncomingIntent(intent, isColdStart = true)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(window.GrimorioApp && window.GrimorioApp.handleAndroidBack) ? window.GrimorioApp.handleAndroidBack() : 'exit'"
                ) { raw ->
                    val res = raw?.trim()?.trim('"') ?: "exit"
                    if (res != "handled") {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                        isEnabled = true
                    }
                }
            }
        })
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingIntent(intent, isColdStart = false)
    }

    private fun handleIncomingIntent(intent: Intent?, isColdStart: Boolean) {
        if (intent == null) return

        // Handle App Shortcut role switch when app is already open
        val launchRole = intent.getStringExtra("grimorio_launch_role")
        if (!isColdStart && (launchRole == "master" || launchRole == "player")) {
            val quotedRole = JSONObject.quote(launchRole)
            webView.evaluateJavascript(
                "window.GrimorioRoles && GrimorioRoles.switchRole($quotedRole);",
                null
            )
            return
        }

        when (intent.action) {
            Intent.ACTION_SEND -> {
                val type = intent.type ?: ""
                if (type.startsWith("text/")) {
                    val sharedText = intent.getStringExtra(Intent.EXTRA_TEXT)?.trim()
                    if (!sharedText.isNullOrEmpty() && (sharedText.startsWith("GRM") || sharedText.contains("GRMLIVE:", ignoreCase = true) || sharedText.contains("GRMPLR:", ignoreCase = true))) {
                        deliverExternalPayload(sharedText, "intent-text")
                    }
                } else {
                    @Suppress("DEPRECATION")
                    val uri = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
                    } else {
                        intent.getParcelableExtra(Intent.EXTRA_STREAM)
                    }
                    if (uri != null) {
                        readUriPayload(uri)?.let { deliverExternalPayload(it, "intent-file") }
                    }
                }
            }
            Intent.ACTION_VIEW -> {
                val uri = intent.data
                if (uri != null && (uri.scheme == "content" || uri.scheme == "file")) {
                    readUriPayload(uri)?.let { deliverExternalPayload(it, "intent-file") }
                }
            }
        }
    }

    private fun readUriPayload(uri: Uri): String? {
        return try {
            contentResolver.openInputStream(uri)?.use { stream ->
                val bytes = stream.readBytes()
                if (bytes.size > 2 * 1024 * 1024) return null
                String(bytes, Charsets.UTF_8)
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun deliverExternalPayload(raw: String, source: String) {
        if (!webPageLoaded) {
            pendingExternalPayload = Pair(raw, source)
            return
        }
        val quotedRaw = JSONObject.quote(raw)
        val quotedSource = JSONObject.quote(source)
        runOnUiThread {
            if (raw.contains("GRMLIVE:", ignoreCase = true) || raw.contains("GRMPLR:", ignoreCase = true)) {
                webView.evaluateJavascript(
                    "(function(){ if(window.GrimorioLive && GrimorioLive.connectFromInvite){ GrimorioLive.connectFromInvite($quotedRaw).then(function(ok){ if(ok && window.GrimorioApp){ GrimorioApp.navigate('sessione'); } }); } })();",
                    null
                )
            } else {
                webView.evaluateJavascript(
                    "(function(){ if(window.GrimorioSync && GrimorioSync.receiveExternal){ GrimorioSync.receiveExternal($quotedRaw, $quotedSource).then(function(r){ if(r && r.ok && window.GrimorioViewSync && window.GrimorioApp){ GrimorioViewSync.setTab('inbox'); GrimorioApp.navigate('sync'); } }); } })();",
                    null
                )
            }
        }
    }

    private fun flushPendingExternalPayload() {
        val queued = pendingExternalPayload ?: return
        pendingExternalPayload = null
        deliverExternalPayload(queued.first, queued.second)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        nativeWsClient.shutdown()
        lanServer.stop()
        super.onDestroy()
    }

    @Suppress("DEPRECATION")
    private fun applySystemBarColors(bgHex: String, lightIcons: Boolean) {
        try {
            val color = Color.parseColor(bgHex)
            window.statusBarColor = color
            window.navigationBarColor = color
            val controller = WindowInsetsControllerCompat(window, window.decorView)
            controller.isAppearanceLightStatusBars = lightIcons
            controller.isAppearanceLightNavigationBars = lightIcons
        } catch (_: Exception) {
            // Ignore invalid color string
        }
    }

    inner class GrimorioAndroidBridge {

        @JavascriptInterface
        fun isAndroidApp(): Boolean = true

        @JavascriptInterface
        fun getAppFlavorRole(): String = BuildConfig.APP_ROLE

        @JavascriptInterface
        fun wsConnect(url: String): Int = nativeWsClient.connect(url)

        @JavascriptInterface
        fun wsSend(id: Int, text: String): Boolean = nativeWsClient.send(id, text)

        @JavascriptInterface
        fun wsClose(id: Int) { nativeWsClient.close(id) }

        @JavascriptInterface
        fun getLocalIpAddress(): String {
            return findLocalIpv4()
        }

        @JavascriptInterface
        fun startLanServer(requestedPort: Int): String {
            if (BuildConfig.APP_ROLE != "master") {
                return JSONObject().put("ok", false).put("error", "Solo Grimorio Master può ospitare una stanza.").toString()
            }
            return try {
                val p = lanServer.start(if (requestedPort in 1024..65535) requestedPort else 8765)
                val ip = findLocalIpv4().ifBlank { "127.0.0.1" }
                JSONObject().apply {
                    put("ok", true)
                    put("running", true)
                    put("ip", ip)
                    put("port", p)
                    put("wsLocalUrl", "ws://127.0.0.1:$p/ws")
                    put("wsUrl", "ws://$ip:$p/ws")
                }.toString()
            } catch (e: Exception) {
                JSONObject().put("ok", false).put("error", e.message ?: "Errore avvio server LAN").toString()
            }
        }

        @JavascriptInterface
        fun stopLanServer(): Boolean {
            lanServer.stop()
            return true
        }

        @JavascriptInterface
        fun getLanServerInfo(): String {
            val ip = findLocalIpv4()
            val running = lanServer.running
            val p = lanServer.port
            return JSONObject().apply {
                put("running", running)
                put("ip", ip)
                put("port", p)
                put("wsLocalUrl", if (running) "ws://127.0.0.1:$p/ws" else "")
                put("wsUrl", if (running && ip.isNotBlank()) "ws://$ip:$p/ws" else "")
            }.toString()
        }

        private fun findLocalIpv4(): String {
            return try {
                var bestIp = ""
                var bestScore = -999
                val ifaces = NetworkInterface.getNetworkInterfaces()
                while (ifaces != null && ifaces.hasMoreElements()) {
                    val iface = ifaces.nextElement()
                    if (!iface.isUp || iface.isLoopback) continue
                    val name = iface.name.lowercase()
                    val addrs = iface.inetAddresses
                    while (addrs.hasMoreElements()) {
                        val addr = addrs.nextElement()
                        if (!addr.isLoopbackAddress && addr is Inet4Address) {
                            val ip = addr.hostAddress ?: continue
                            if (ip.startsWith("169.254.")) continue
                            var score = 50
                            if (name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("eth")) score += 30
                            if (name.contains("tun") || name.contains("rmnet") || name.contains("ccmni") || name.contains("p2p")) score -= 35
                            if (ip.startsWith("192.168.")) score += 20
                            else if (ip.startsWith("10.")) score += 10
                            if (score > bestScore) {
                                bestScore = score
                                bestIp = ip
                            }
                        }
                    }
                }
                bestIp
            } catch (_: Exception) {
                ""
            }
        }

        @JavascriptInterface
        fun vibrate(ms: Long) {
            runOnUiThread {
                try {
                    val duration = ms.coerceIn(20L, 600L)
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                        val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
                        vm.defaultVibrator.vibrate(VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE))
                    } else {
                        @Suppress("DEPRECATION")
                        val v = getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                            v.vibrate(VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE))
                        } else {
                            @Suppress("DEPRECATION")
                            v.vibrate(duration)
                        }
                    }
                } catch (_: Exception) { /* ignore */ }
            }
        }

        @JavascriptInterface
        fun exportJson(filename: String, jsonContent: String) {
            runOnUiThread {
                pendingExportJson = jsonContent
                val safeName = filename.ifBlank { "grimorio-backup.json" }
                createJsonDocumentLauncher.launch(safeName)
            }
        }

        @JavascriptInterface
        fun shareText(title: String, text: String) {
            runOnUiThread {
                try {
                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_SUBJECT, title.ifBlank { "Pacchetto Grimorio" })
                        putExtra(Intent.EXTRA_TEXT, text)
                    }
                    startActivity(Intent.createChooser(shareIntent, title.ifBlank { "Condividi pacchetto Grimorio" }))
                } catch (e: Exception) {
                    Toast.makeText(
                        this@MainActivity,
                        "Impossibile condividere: ${e.message}",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        }

        @JavascriptInterface
        fun shareJson(filename: String, jsonContent: String) {
            runOnUiThread {
                try {
                    val exportDir = File(cacheDir, "exports").apply { mkdirs() }
                    val safeName = filename.replace(Regex("[^a-zA-Z0-9._-]"), "_")
                        .ifBlank { "grimorio-backup.json" }
                    val outFile = File(exportDir, safeName)
                    outFile.writeText(jsonContent, Charsets.UTF_8)

                    val uri = FileProvider.getUriForFile(
                        this@MainActivity,
                        "${applicationContext.packageName}.fileprovider",
                        outFile
                    )
                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "application/json"
                        putExtra(Intent.EXTRA_STREAM, uri)
                        putExtra(Intent.EXTRA_SUBJECT, safeName)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    startActivity(Intent.createChooser(shareIntent, "Condividi backup Grimorio"))
                } catch (e: Exception) {
                    Toast.makeText(
                        this@MainActivity,
                        "Impossibile condividere: ${e.message}",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        }

        @JavascriptInterface
        fun printDocument(jobName: String) {
            runOnUiThread {
                try {
                    val printManager = getSystemService(Context.PRINT_SERVICE) as PrintManager
                    val safeJob = jobName.ifBlank { "Grimorio 5e" }
                    val adapter = webView.createPrintDocumentAdapter(safeJob)
                    val attrs = PrintAttributes.Builder()
                        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                        .build()
                    printManager.print(safeJob, adapter, attrs)
                } catch (e: Exception) {
                    Toast.makeText(
                        this@MainActivity,
                        "Stampa non disponibile: ${e.message}",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        }

        @JavascriptInterface
        fun setSystemBars(bgColorHex: String, lightIcons: Boolean) {
            runOnUiThread {
                applySystemBarColors(bgColorHex, lightIcons)
            }
        }

        @JavascriptInterface
        fun setKeepScreenOn(enabled: Boolean) {
            runOnUiThread {
                if (enabled) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                }
            }
        }

        @JavascriptInterface
        fun haptic(kind: String) {
            runOnUiThread {
                val flag = when (kind) {
                    "crit" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        HapticFeedbackConstants.CONFIRM
                    } else {
                        HapticFeedbackConstants.LONG_PRESS
                    }
                    "alert" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        HapticFeedbackConstants.REJECT
                    } else {
                        HapticFeedbackConstants.LONG_PRESS
                    }
                    "roll" -> HapticFeedbackConstants.CLOCK_TICK
                    "heavy" -> HapticFeedbackConstants.LONG_PRESS
                    else -> HapticFeedbackConstants.KEYBOARD_TAP
                }
                webView.performHapticFeedback(flag)
            }
        }
    }
}
