package com.grimorio.app

import android.util.Base64
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.OutputStream
import java.net.InetSocketAddress
import java.net.Socket
import java.net.URI
import java.security.SecureRandom
import java.util.concurrent.Executors

/**
 * Native pure-Kotlin RFC 6455 WebSocket client for Android WebView.
 * Allows ws:// LAN connections from https://appassets.androidplatform.net without
 * triggering Chromium mixed-content WebSocket blocks, while keeping HTTPS secure context.
 */
class GrimorioWsClient(
    private val onOpen: (Int) -> Unit,
    private val onMessage: (Int, String) -> Unit,
    private val onClose: (Int, String) -> Unit,
    private val onError: (Int, String) -> Unit
) {
    private val pool = Executors.newCachedThreadPool()
    private val random = SecureRandom()
    @Volatile private var currentId: Int = 0
    @Volatile private var socket: Socket? = null
    @Volatile private var output: OutputStream? = null
    private val writeLock = Any()

    @Synchronized
    fun connect(url: String): Int {
        closeInternal(notify = false)
        val id = ++currentId
        pool.execute { runClient(id, url) }
        return id
    }

    fun send(id: Int, text: String): Boolean {
        if (id != currentId) return false
        val out = output ?: return false
        return sendFrame(out, 0x1, text.toByteArray(Charsets.UTF_8))
    }

    @Synchronized
    fun close(id: Int) {
        if (id == currentId || id <= 0) closeInternal(notify = false)
    }

    @Synchronized
    fun shutdown() {
        closeInternal(notify = false)
    }

    private fun closeInternal(notify: Boolean) {
        val prev = socket
        socket = null
        output = null
        if (prev != null) {
            try { prev.close() } catch (_: Exception) {}
            if (notify) onClose(currentId, "closed")
        }
    }

    private fun runClient(id: Int, rawUrl: String) {
        var sock: Socket? = null
        try {
            val uri = URI(rawUrl)
            val host = uri.host ?: throw IllegalArgumentException("Host non valido")
            val port = if (uri.port > 0) uri.port else 80
            val path = (uri.rawPath?.ifEmpty { "/ws" } ?: "/ws") +
                (if (!uri.rawQuery.isNullOrEmpty()) "?${uri.rawQuery}" else "")

            sock = Socket()
            sock.tcpNoDelay = true
            sock.connect(InetSocketAddress(host, port), 4500)
            if (id != currentId) { sock.close(); return }

            val out = sock.getOutputStream()
            val input = BufferedInputStream(sock.getInputStream())
            val keyBytes = ByteArray(16).also { random.nextBytes(it) }
            val wsKey = Base64.encodeToString(keyBytes, Base64.NO_WRAP)

            val req = "GET $path HTTP/1.1\r\n" +
                "Host: $host:$port\r\n" +
                "Upgrade: websocket\r\n" +
                "Connection: Upgrade\r\n" +
                "Sec-WebSocket-Key: $wsKey\r\n" +
                "Sec-WebSocket-Version: 13\r\n\r\n"
            out.write(req.toByteArray(Charsets.US_ASCII))
            out.flush()

            val statusLine = readHeaderBlock(input) ?: throw Exception("Handshake interrotto")
            if (!statusLine.contains("101")) throw Exception("Server non WebSocket ($statusLine)")

            synchronized(this) {
                if (id != currentId) { sock.close(); return }
                socket = sock
                output = out
            }
            onOpen(id)

            val frags = ByteArrayOutputStream()
            var fragOp = 0
            while (id == currentId && !sock.isClosed) {
                val b0 = input.read()
                val b1 = input.read()
                if (b0 == -1 || b1 == -1) break
                val fin = (b0 and 0x80) != 0
                val op = b0 and 0x0f
                val masked = (b1 and 0x80) != 0
                var len = (b1 and 0x7f).toLong()
                if (len == 126L) {
                    val ext = ByteArray(2)
                    if (!readFully(input, ext)) break
                    len = (((ext[0].toInt() and 0xff) shl 8) or (ext[1].toInt() and 0xff)).toLong()
                } else if (len == 127L) {
                    val ext = ByteArray(8)
                    if (!readFully(input, ext)) break
                    len = 0L
                    for (i in 0..7) len = (len shl 8) or (ext[i].toInt() and 0xff).toLong()
                }
                if (len < 0 || len > 512 * 1024) break
                val mask = if (masked) ByteArray(4).also { if (!readFully(input, it)) return } else null
                val payload = ByteArray(len.toInt())
                if (!readFully(input, payload)) break
                if (mask != null) {
                    for (i in payload.indices) payload[i] = (payload[i].toInt() xor mask[i % 4].toInt()).toByte()
                }
                when (op) {
                    0x8 -> break
                    0x9 -> sendFrame(out, 0xA, payload)
                    0xA -> { /* pong */ }
                    0x1, 0x2 -> {
                        frags.reset()
                        frags.write(payload)
                        fragOp = op
                        if (fin && fragOp == 0x1) onMessage(id, frags.toString("UTF-8"))
                    }
                    0x0 -> {
                        if (frags.size() + payload.size > 512 * 1024) break
                        frags.write(payload)
                        if (fin && fragOp == 0x1) onMessage(id, frags.toString("UTF-8"))
                    }
                }
            }
        } catch (e: Exception) {
            if (id == currentId) onError(id, e.message ?: "Errore connessione")
        } finally {
            try { sock?.close() } catch (_: Exception) {}
            if (id == currentId) {
                socket = null
                output = null
                onClose(id, "disconnected")
            }
        }
    }

    private fun readHeaderBlock(input: BufferedInputStream): String? {
        val sb = StringBuilder()
        var firstLine: String? = null
        var total = 0
        while (total < 16384) {
            val b = input.read()
            if (b == -1) return null
            total++
            if (b == '\n'.code) {
                val line = sb.toString().trimEnd('\r')
                sb.setLength(0)
                if (firstLine == null) firstLine = line
                else if (line.isEmpty()) return firstLine
            } else {
                sb.append(b.toChar())
            }
        }
        return null
    }

    private fun readFully(input: BufferedInputStream, dst: ByteArray): Boolean {
        var off = 0
        while (off < dst.size) {
            val n = input.read(dst, off, dst.size - off)
            if (n <= 0) return false
            off += n
        }
        return true
    }

    private fun sendFrame(out: OutputStream, opcode: Int, payload: ByteArray): Boolean {
        synchronized(writeLock) {
            return try {
                val mask = ByteArray(4).also { random.nextBytes(it) }
                val len = payload.size
                val header = when {
                    len < 126 -> byteArrayOf((0x80 or opcode).toByte(), (0x80 or len).toByte())
                    len < 65536 -> byteArrayOf(
                        (0x80 or opcode).toByte(), (0x80 or 126).toByte(),
                        ((len shr 8) and 0xff).toByte(), (len and 0xff).toByte()
                    )
                    else -> ByteArray(10).also { h ->
                        h[0] = (0x80 or opcode).toByte()
                        h[1] = (0x80 or 127).toByte()
                        val l = len.toLong()
                        for (i in 0..7) h[2 + i] = ((l shr (56 - i * 8)) and 0xff).toByte()
                    }
                }
                val masked = ByteArray(len)
                for (i in 0 until len) masked[i] = (payload[i].toInt() xor mask[i % 4].toInt()).toByte()
                out.write(header)
                out.write(mask)
                out.write(masked)
                out.flush()
                true
            } catch (_: Exception) {
                false
            }
        }
    }
}
