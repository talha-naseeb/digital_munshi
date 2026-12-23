package com.digitalmunshi.detect

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Receiver/service se Expo module tak event pohchane ka raasta.
 * App zinda ho to event seedha JS ko jata hai; app band/killed ho to
 * event SharedPreferences queue mein par jata hai aur agli dafa app
 * khulne par JS drainQueuedEvents() se nikaal kar ingest karta hai.
 * OTP queue mein kabhi nahi jata — guard receiver/service mein
 * is se pehle chal chuka hota hai.
 */
object DetectEventBus {
    data class SmsEvent(val sender: String, val body: String, val timestamp: Long)
    data class NotificationEvent(
        val packageName: String,
        val title: String,
        val text: String,
        val timestamp: Long,
    )

    private const val PREFS = "digital_munshi_detect_queue"
    private const val KEY = "queued_events"
    private const val MAX_QUEUED = 200

    var smsListener: ((SmsEvent) -> Unit)? = null
    var notificationListener: ((NotificationEvent) -> Unit)? = null

    fun emitSms(context: Context, event: SmsEvent) {
        val listener = smsListener
        if (listener != null) {
            listener(event)
        } else {
            enqueue(
                context,
                JSONObject()
                    .put("kind", "sms")
                    .put("sender", event.sender)
                    .put("body", event.body)
                    .put("timestamp", event.timestamp),
            )
        }
    }

    fun emitNotification(context: Context, event: NotificationEvent) {
        val listener = notificationListener
        if (listener != null) {
            listener(event)
        } else {
            enqueue(
                context,
                JSONObject()
                    .put("kind", "notification")
                    .put("packageName", event.packageName)
                    .put("title", event.title)
                    .put("text", event.text)
                    .put("timestamp", event.timestamp),
            )
        }
    }

    private fun enqueue(context: Context, item: JSONObject) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val existing = prefs.getString(KEY, null)
        val array = if (existing.isNullOrBlank()) JSONArray() else JSONArray(existing)
        array.put(item)
        // Queue be-qabu na ho: sirf aakhri MAX_QUEUED rakho.
        val trimmed = JSONArray()
        val start = maxOf(0, array.length() - MAX_QUEUED)
        for (i in start until array.length()) trimmed.put(array.get(i))
        prefs.edit().putString(KEY, trimmed.toString()).apply()
    }

    /** Queue khaali kar ke saaray events wapas do (ek dafa). */
    fun drainQueue(context: Context): List<Map<String, Any>> {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val existing = prefs.getString(KEY, null) ?: return emptyList()
        prefs.edit().remove(KEY).apply()
        val array = JSONArray(existing)
        val out = mutableListOf<Map<String, Any>>()
        for (i in 0 until array.length()) {
            val item = array.getJSONObject(i)
            val map = mutableMapOf<String, Any>()
            val keys = item.keys()
            while (keys.hasNext()) {
                val key = keys.next()
                map[key] = item.get(key)
            }
            out.add(map)
        }
        return out
    }
}
