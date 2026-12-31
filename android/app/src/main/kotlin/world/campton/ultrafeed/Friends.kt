package world.campton.ultrafeed

import android.content.Context
import android.graphics.drawable.Drawable
import android.provider.Telephony

/** The messaging apps on this phone, so a post can go to a friend in one tap. */
class Friends(private val ctx: Context, private val store: Store) {
    /** [link] marks apps that take a link into a chat, but would shrink a video or put it in a post instead. */
    class Way(val pack: String, val name: String, val icon: Drawable, val link: Boolean)

    /** The last ones used come first. */
    fun ways(): List<Way> {
        val pm = ctx.packageManager; val sms = Telephony.Sms.getDefaultSmsPackage(ctx)
        return (listOfNotNull(sms) + APPS).distinct().mapNotNull { p ->
            runCatching { val a = pm.getApplicationInfo(p, 0); if (a.enabled) Way(p, pm.getApplicationLabel(a).toString(), pm.getApplicationIcon(a), p == sms || p == "com.instagram.android") else null }.getOrNull()
        }.sortedBy { w -> store.sent.indexOf(w.pack).let { if (it < 0) 99 else it } }
    }
    fun used(pack: String) { store.sent.remove(pack); store.sent.add(0, pack); store.keep() }

    companion object {
        /** Also listed under queries in the manifest, or Android hides them. */
        val APPS = listOf("com.whatsapp", "com.facebook.orca", "com.instagram.android", "org.telegram.messenger", "org.thoughtcrime.securesms", "com.discord", "com.snapchat.android", "com.google.android.apps.messaging", "com.whatsapp.w4b", "com.google.android.apps.dynamite", "com.Slack", "com.microsoft.teams", "com.viber.voip", "jp.naver.line.android", "com.tencent.mm", "com.kakao.talk")
    }
}
