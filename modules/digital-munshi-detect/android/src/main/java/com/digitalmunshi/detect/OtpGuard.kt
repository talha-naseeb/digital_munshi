package com.digitalmunshi.detect

/**
 * OTP guard — native side par bhi sab se pehla check.
 * OTP wala message JS tak forward nahi hota, kahin save/log nahi hota.
 * Ye patterns JS parser (src/features/detect/parser.ts) walay hi hain;
 * dono jagah ek saath badlein.
 */
object OtpGuard {
    private val patterns = listOf(
        Regex("""\botp\b""", RegexOption.IGNORE_CASE),
        Regex("""one[\s-]?time\s+(password|code|pin)""", RegexOption.IGNORE_CASE),
        Regex("""verification\s+code""", RegexOption.IGNORE_CASE),
        Regex("""security\s+code""", RegexOption.IGNORE_CASE),
        Regex("""authentication\s+code""", RegexOption.IGNORE_CASE),
        Regex("""\bcode\s+is\s*:?\s*\d{4,8}\b""", RegexOption.IGNORE_CASE),
        Regex("""\byour\s+code\b[^.]{0,30}\d{4,8}\b""", RegexOption.IGNORE_CASE),
        Regex("""\bpin\s+is\s*:?\s*\d{4,6}\b""", RegexOption.IGNORE_CASE),
    )

    fun isOtpMessage(text: String): Boolean =
        patterns.any { it.containsMatchIn(text) }
}
