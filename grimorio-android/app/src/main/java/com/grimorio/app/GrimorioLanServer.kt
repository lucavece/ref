package com.grimorio.app

import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.OutputStream
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.security.MessageDigest
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

/**
 * Lightweight zero-dependency RFC 6455 WebSocket + HTTP LAN server for Grimorio Master on Android.
 * Implements the exact same `grimorio-rt-v1` protocol as `grimorio-server/server.js`.
 */
class GrimorioLanServer {

    companion object {
        private const val WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
        private const val MAX_PAYLOAD = 256 * 1024
        private val ROOM_REGEX = Regex("^GRM-[A-Z0-9]{4,8}$")
        private val PLR_REGEX = Regex("^PLR-[A-Z0-9]{4,8}$")
        private val MASTER_ONLY_TYPES = setOf(
            "combat:state", "map:state", "roll:request", "loot:push",
            "rest:reply", "char:full-request", "char:assign-sheets", "ambience:cue",
            "poll:open", "poll:close", "shop:open", "shop:close",
            "timer:sync", "char:apply-effect", "quest:sync", "handout:push"
        )
        private val KNOWN_TYPES = MASTER_ONLY_TYPES + setOf(
            "map:token-move", "map:ping", "roll:result", "roll:announce",
            "chat:message", "loot:ack", "rest:request", "char:vitals",
            "char:full", "char:request-my-sheets", "combat:end-turn", "table:signal", "state:request",
            "poll:vote", "shop:buy", "trade:offer", "trade:reply"
        )
        private val SNAPSHOT_TYPES = setOf("combat:state", "map:state", "poll:open", "shop:open", "timer:sync", "quest:sync")
    }

    private data class Room(
        val code: String,
        val hostKeyHash: String,
        val clients: ConcurrentHashMap<String, ClientConn> = ConcurrentHashMap(),
        val snapshot: ConcurrentHashMap<String, JSONObject> = ConcurrentHashMap()
    )

    private inner class ClientConn(val socket: Socket, val out: OutputStream) {
        @Volatile var clientId: String = "cl_" + UUID.randomUUID().toString().replace("-", "").take(10)
        @Volatile var role: String = "player"
        @Volatile var name: String = "Giocatore"
        @Volatile var characterId: String? = null
        @Volatile var playerCode: String? = null
        @Volatile var room: Room? = null
        @Volatile var closed: Boolean = false
        private val writeLock = Any()

        fun peerJson(): JSONObject = JSONObject().apply {
            put("clientId", clientId)
            put("role", role)
            put("name", name)
            put("characterId", characterId ?: JSONObject.NULL)
            put("playerCode", playerCode ?: JSONObject.NULL)
        }

        fun sendJson(obj: JSONObject) {
            sendFrame(0x1, obj.toString().toByteArray(Charsets.UTF_8))
        }

        fun sendFrame(opcode: Int, payload: ByteArray) {
            if (closed || socket.isClosed) return
            synchronized(writeLock) {
                try {
                    val len = payload.size
                    val header = when {
                        len < 126 -> byteArrayOf((0x80 or opcode).toByte(), len.toByte())
                        len < 65536 -> byteArrayOf(
                            (0x80 or opcode).toByte(), 126.toByte(),
                            ((len shr 8) and 0xff).toByte(), (len and 0xff).toByte()
                        )
                        else -> ByteArray(10).also { h ->
                            h[0] = (0x80 or opcode).toByte()
                            h[1] = 127.toByte()
                            val l = len.toLong()
                            for (i in 0..7) h[2 + i] = ((l shr (56 - i * 8)) and 0xff).toByte()
                        }
                    }
                    out.write(header)
                    out.write(payload)
                    out.flush()
                } catch (_: Exception) {
                    close()
                }
            }
        }

        fun close() {
            if (closed) return
            closed = true
            try { socket.close() } catch (_: Exception) {}
        }
    }

    private val rooms = ConcurrentHashMap<String, Room>()
    private val pool = Executors.newCachedThreadPool()
    @Volatile private var serverSocket: ServerSocket? = null
    @Volatile var running: Boolean = false
        private set
    @Volatile var port: Int = 8765
        private set

    @Synchronized
    fun start(requestedPort: Int = 8765): Int {
        if (running && serverSocket != null && !serverSocket!!.isClosed) return port
        val ss = ServerSocket()
        ss.reuseAddress = true
        ss.bind(InetSocketAddress("0.0.0.0", requestedPort))
        serverSocket = ss
        port = ss.localPort
        running = true
        pool.execute { acceptLoop(ss) }
        return port
    }

    @Synchronized
    fun stop() {
        running = false
        try { serverSocket?.close() } catch (_: Exception) {}
        serverSocket = null
        rooms.values.forEach { r -> r.clients.values.forEach { it.close() } }
        rooms.clear()
    }

    private fun acceptLoop(ss: ServerSocket) {
        while (running && !ss.isClosed) {
            try {
                val client = ss.accept()
                client.tcpNoDelay = true
                pool.execute { handleSocket(client) }
            } catch (_: Exception) {
                if (!running) break
            }
        }
    }

    private fun handleSocket(socket: Socket) {
        try {
            val input = BufferedInputStream(socket.getInputStream())
            val output = socket.getOutputStream()
            val reqHeaders = readHttpHeaders(input) ?: run { socket.close(); return }
            val requestLine = reqHeaders.firstOrNull() ?: run { socket.close(); return }
            val parts = requestLine.split(" ")
            val path = parts.getOrNull(1)?.substringBefore("?") ?: "/"
            val headers = HashMap<String, String>()
            for (i in 1 until reqHeaders.size) {
                val idx = reqHeaders[i].indexOf(':')
                if (idx > 0) {
                    headers[reqHeaders[i].substring(0, idx).trim().lowercase()] =
                        reqHeaders[i].substring(idx + 1).trim()
                }
            }

            val upgrade = headers["upgrade"]?.lowercase()
            val wsKey = headers["sec-websocket-key"]
            if (upgrade == "websocket" && wsKey != null && path == "/ws") {
                val accept = Base64.encodeToString(
                    MessageDigest.getInstance("SHA-1").digest((wsKey + WS_GUID).toByteArray(Charsets.US_ASCII)),
                    Base64.NO_WRAP
                )
                val handshake = "HTTP/1.1 101 Switching Protocols\r\n" +
                    "Upgrade: websocket\r\n" +
                    "Connection: Upgrade\r\n" +
                    "Sec-WebSocket-Accept: $accept\r\n\r\n"
                output.write(handshake.toByteArray(Charsets.US_ASCII))
                output.flush()
                runWebSocketLoop(ClientConn(socket, output), input)
            } else {
                val body = JSONObject().apply {
                    put("ok", true)
                    put("protocol", "grimorio-rt-v1")
                    put("port", port)
                    put("roomsCount", rooms.size)
                }.toString()
                val resp = "HTTP/1.1 200 OK\r\n" +
                    "Content-Type: application/json; charset=utf-8\r\n" +
                    "Access-Control-Allow-Origin: *\r\n" +
                    "Content-Length: ${body.toByteArray(Charsets.UTF_8).size}\r\n" +
                    "Connection: close\r\n\r\n$body"
                output.write(resp.toByteArray(Charsets.UTF_8))
                output.flush()
                socket.close()
            }
        } catch (_: Exception) {
            try { socket.close() } catch (_: Exception) {}
        }
    }

    private fun readHttpHeaders(input: BufferedInputStream): List<String>? {
        val lines = ArrayList<String>()
        val sb = StringBuilder()
        var total = 0
        while (total < 16384) {
            val b = input.read()
            if (b == -1) return null
            total++
            if (b == '\n'.code) {
                val line = sb.toString().trimEnd('\r')
                sb.setLength(0)
                if (line.isEmpty()) return lines
                lines.add(line)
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

    private fun runWebSocketLoop(conn: ClientConn, input: BufferedInputStream) {
        val fragments = ByteArrayOutputStream()
        var fragOp = 0
        try {
            while (!conn.closed && running) {
                val b0 = input.read()
                val b1 = input.read()
                if (b0 == -1 || b1 == -1) break
                val fin = (b0 and 0x80) != 0
                val opcode = b0 and 0x0f
                val masked = (b1 and 0x80) != 0
                if (!masked) break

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
                if (len < 0 || len > MAX_PAYLOAD) break

                val mask = ByteArray(4)
                if (!readFully(input, mask)) break
                val payload = ByteArray(len.toInt())
                if (!readFully(input, payload)) break
                for (i in payload.indices) payload[i] = (payload[i].toInt() xor mask[i % 4].toInt()).toByte()

                when (opcode) {
                    0x8 -> break
                    0x9 -> conn.sendFrame(0xA, payload)
                    0xA -> { /* pong */ }
                    0x1, 0x2 -> {
                        fragments.reset()
                        fragments.write(payload)
                        fragOp = opcode
                        if (fin && fragOp == 0x1) handleClientText(conn, fragments.toString("UTF-8"))
                    }
                    0x0 -> {
                        if (fragments.size() + payload.size > MAX_PAYLOAD) break
                        fragments.write(payload)
                        if (fin && fragOp == 0x1) handleClientText(conn, fragments.toString("UTF-8"))
                    }
                }
            }
        } catch (_: Exception) {
            // socket closed
        } finally {
            leaveRoom(conn)
            conn.close()
        }
    }

    private fun sha256Hex(str: String): String {
        val bytes = MessageDigest.getInstance("SHA-256").digest(str.toByteArray(Charsets.UTF_8))
        return bytes.joinToString("") { "%02x".format(it) }
    }

    private fun handleClientText(conn: ClientConn, text: String) {
        val msg = try { JSONObject(text) } catch (_: Exception) { return }
        when (msg.optString("t")) {
            "ping" -> conn.sendJson(JSONObject().put("t", "pong").put("ts", System.currentTimeMillis()))
            "hello" -> handleHello(conn, msg)
            "msg" -> handleRelay(conn, msg)
            "leave" -> leaveRoom(conn)
        }
    }

    private fun handleHello(conn: ClientConn, msg: JSONObject) {
        val code = msg.optString("room", "").trim().uppercase()
        val role = if (msg.optString("role") == "master") "master" else "player"
        if (!ROOM_REGEX.matches(code)) {
            conn.sendJson(JSONObject().put("t", "error").put("code", "bad-room").put("message", "Codice stanza non valido."))
            return
        }
        var room = rooms[code]
        if (role == "master") {
            val hostKey = msg.optString("hostKey", "")
            if (hostKey.length < 8) {
                conn.sendJson(JSONObject().put("t", "error").put("code", "bad-host-key").put("message", "Chiave Master mancante."))
                return
            }
            val keyHash = sha256Hex(hostKey)
            if (room == null) {
                room = Room(code, keyHash)
                rooms[code] = room
            } else if (room.hostKeyHash != keyHash) {
                conn.sendJson(JSONObject().put("t", "error").put("code", "host-key-mismatch").put("message", "Questa stanza appartiene a un altro Master."))
                return
            }
        } else if (room == null) {
            conn.sendJson(JSONObject().put("t", "error").put("code", "room-not-found").put("message", "La stanza $code non esiste ancora."))
            return
        }

        if (conn.room != null && conn.room !== room) leaveRoom(conn)
        conn.room = room
        conn.role = role
        conn.name = msg.optString("name", "").trim().take(40).ifBlank { if (role == "master") "Dungeon Master" else "Giocatore" }
        conn.characterId = if (role == "player") msg.optString("characterId", "").trim().take(60).ifBlank { null } else null
        val rawPlr = msg.optString("playerCode", "").trim().uppercase()
        conn.playerCode = if (role == "player" && PLR_REGEX.matches(rawPlr)) rawPlr else null
        room.clients[conn.clientId] = conn

        val peersArr = JSONArray().apply { room.clients.values.forEach { put(it.peerJson()) } }
        val snapObj = JSONObject().apply { room.snapshot.forEach { (k, v) -> put(k, v) } }
        conn.sendJson(JSONObject().apply {
            put("t", "welcome")
            put("protocol", "grimorio-rt-v1")
            put("room", code)
            put("clientId", conn.clientId)
            put("role", role)
            put("peers", peersArr)
            put("snapshot", snapObj)
        })
        broadcastPresence(room)
    }

    private fun handleRelay(conn: ClientConn, msg: JSONObject) {
        val room = conn.room ?: return
        val type = msg.optString("type", "").trim()
        if (!KNOWN_TYPES.contains(type)) return
        if (MASTER_ONLY_TYPES.contains(type) && conn.role != "master") {
            conn.sendJson(JSONObject().put("t", "error").put("code", "forbidden").put("message", "Solo il Master può inviare $type."))
            return
        }
        var to = msg.optString("to", "all").ifBlank { "all" }
        if (type == "char:assign-sheets" && (to == "all" || to == "master")) {
            conn.sendJson(JSONObject().put("t", "error").put("code", "forbidden").put("message", "Le schede personali devono essere inviate solo al singolo giocatore."))
            return
        }
        if (conn.role == "player" && to != "all" && to != "master") {
            val target = room.clients[to]
            if (type == "trade:offer" || type == "trade:reply") {
                if (target == null || target === conn) return
            } else if (target == null || target.role != "master") {
                to = "master"
            }
        }
        val payload = msg.opt("payload") ?: JSONObject()
        val out = JSONObject().apply {
            put("t", "msg")
            put("id", "m_" + UUID.randomUUID().toString().replace("-", "").take(10))
            put("ts", System.currentTimeMillis())
            put("from", conn.peerJson())
            put("to", to)
            put("type", type)
            put("payload", payload)
        }
        if (SNAPSHOT_TYPES.contains(type) && to == "all") {
            if (type == "timer:sync" && payload is JSONObject && !payload.optBoolean("active", true)) {
                room.snapshot.remove("timer:sync")
            } else {
                room.snapshot[type] = out
            }
        } else if (type == "poll:close" && to == "all") {
            room.snapshot.remove("poll:open")
        } else if (type == "shop:close" && to == "all") {
            room.snapshot.remove("shop:open")
        }
        val targets = room.clients.values.filter { target ->
            target !== conn && when {
                to == "all" -> true
                to == "master" -> target.role == "master"
                to.startsWith("char:") -> target.characterId == to.removePrefix("char:")
                else -> target.clientId == to
            }
        }
        targets.forEach { it.sendJson(out) }
    }

    private fun broadcastPresence(room: Room) {
        val peersArr = JSONArray().apply { room.clients.values.forEach { put(it.peerJson()) } }
        val msg = JSONObject().put("t", "presence").put("room", room.code).put("peers", peersArr)
        room.clients.values.forEach { it.sendJson(msg) }
    }

    private fun leaveRoom(conn: ClientConn) {
        val room = conn.room ?: return
        room.clients.remove(conn.clientId)
        conn.room = null
        broadcastPresence(room)
    }
}
