package com.digitalmunshi.detect

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony

/**
 * SCAFFOLD — transaction SMS receiver.
 * OTP guard yahin sab se pehle chalta hai: OTP message aage forward
 * nahi hota, log nahi hota, save nahi hota.
 *
 * Device stage par confirm karna hai:
 *  - Easypaisa/JazzCash/bank ke asal sender IDs (sirf unhi ke SMS
 *    aage bhejein, baqi sab yahin ignore).
 *  - App killed honay par queue (DetectEventBus TODO).
 */
class SmsReceiver : BroadcastReceiver() {

    companion object {
        /**
         * Pakke sender IDs (asal device se confirm, 2026-12-24):
         * 8558 = JazzCash/Raast transaction SMS, JazzCash = promo/brand.
         * Baqi wallets/banks ke sender abhi confirm nahi, is liye doosre
         * sender bhi aage jate hain aur JS parser provider pehchan kar
         * ghair-mutalliq message ignore kar deta hai. Jab saare sender
         * confirm ho jayein to yahan sakht allowlist lag jayegi.
         */
        val KNOWN_SENDERS = setOf("8558", "JazzCash")
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return

        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
            ?: return
        // Lambay SMS kai hisson mein aate hain — ek hi sender ke hisse jodo.
        val bySender = messages.groupBy { it.originatingAddress ?: "" }
        for ((sender, parts) in bySender) {
            val body = parts.joinToString("") { it.messageBody ?: "" }
            if (body.isBlank()) continue
            // OTP — yahin khatam. Aage kuch nahi jata.
            if (OtpGuard.isOtpMessage(body)) continue
            // KNOWN_SENDERS pakke hain; baqi parser par chhodein (upar note).
            DetectEventBus.emitSms(
                context,
                DetectEventBus.SmsEvent(
                    sender = sender,
                    body = body,
                    timestamp = parts.first().timestampMillis,
                )
            )
        }
    }
}
