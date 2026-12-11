package com.zambstore.launcher

import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import kotlin.concurrent.thread

@CapacitorPlugin(name = "ApkInstaller")
class ApkInstallerPlugin : Plugin() {

    @PluginMethod
    fun getInstalledAppVersion(call: PluginCall) {
        val packageName = call.getString("packageName")
        if (packageName.isNullOrBlank()) {
            call.reject("packageName é obrigatório")
            return
        }

        try {
            val pm = context.packageManager
            val info = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.getPackageInfo(packageName, PackageManager.PackageInfoFlags.of(0))
            } else {
                @Suppress("DEPRECATION")
                pm.getPackageInfo(packageName, 0)
            }

            val versionCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                info.longVersionCode
            } else {
                @Suppress("DEPRECATION")
                info.versionCode.toLong()
            }

            val ret = JSObject()
            ret.put("installed", true)
            ret.put("versionCode", versionCode)
            ret.put("versionName", info.versionName ?: "0.0.0")
            call.resolve(ret)
        } catch (_: PackageManager.NameNotFoundException) {
            val ret = JSObject()
            ret.put("installed", false)
            call.resolve(ret)
        } catch (e: Exception) {
            call.reject("Erro ao consultar pacote: ${e.message}")
        }
    }

    @PluginMethod
    fun downloadAndInstallApk(call: PluginCall) {
        val appId = call.getString("appId") ?: ""
        val urlStr = call.getString("url") ?: ""
        val expectedSha256 = call.getString("expectedSha256")?.lowercase()?.trim() ?: ""
        val fileName = call.getString("fileName") ?: "app.apk"

        if (!urlStr.startsWith("https://")) {
            call.reject("URL bloqueada: apenas HTTPS é permitido")
            return
        }
        if (!Regex("^[a-f0-9]{64}$").matches(expectedSha256)) {
            call.reject("Hash SHA-256 inválido")
            return
        }
        val safeName = File(fileName).name
        if (safeName.isBlank() || safeName == "." || safeName == "..") {
            call.reject("Nome de arquivo inválido")
            return
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            !context.packageManager.canRequestPackageInstalls()
        ) {
            val intent = Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:${context.packageName}")
            )
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            call.reject("Autorize 'Instalar apps desconhecidos' nas Configurações e tente novamente.")
            return
        }

        thread(start = true) {
            val apkDir = File(context.cacheDir, "apks").apply { mkdirs() }
            val outFile = File(apkDir, safeName)

            try {
                val connection = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 15000
                    readTimeout = 30000
                    instanceFollowRedirects = true
                }

                if (connection.responseCode !in 200..299) {
                    call.reject("Download falhou com HTTP ${connection.responseCode}")
                    return@thread
                }

                val totalBytes = connection.contentLengthLong.coerceAtLeast(0L)
                val digest = MessageDigest.getInstance("SHA-256")
                val buffer = ByteArray(65536)
                var downloaded = 0L
                val startNs = System.nanoTime()
                var lastEmitMs = 0L

                connection.inputStream.use { input ->
                    FileOutputStream(outFile).use { output ->
                        while (true) {
                            val read = input.read(buffer)
                            if (read <= 0) break
                            output.write(buffer, 0, read)
                            digest.update(buffer, 0, read)
                            downloaded += read

                            val nowMs = System.currentTimeMillis()
                            if (nowMs - lastEmitMs >= 150 || (totalBytes > 0 && downloaded >= totalBytes)) {
                                val elapsedSec = ((System.nanoTime() - startNs) / 1e9).coerceAtLeast(0.001)
                                val pct = if (totalBytes > 0) (downloaded * 100.0 / totalBytes).coerceAtMost(100.0) else 0.0
                                emitProgress(appId, downloaded, totalBytes, downloaded / elapsedSec, pct, "downloading")
                                lastEmitMs = nowMs
                            }
                        }
                    }
                }

                emitProgress(appId, downloaded, totalBytes, 0.0, 100.0, "verifying")
                val actualHash = digest.digest().joinToString("") { "%02x".format(it) }
                if (actualHash != expectedSha256) {
                    outFile.delete()
                    call.reject("Falha de integridade SHA-256! Esperado: $expectedSha256, obtido: $actualHash")
                    return@thread
                }

                emitProgress(appId, downloaded, totalBytes, 0.0, 100.0, "installing")
                val apkUri = FileProvider.getUriForFile(
                    context,
                    "${context.packageName}.fileprovider",
                    outFile
                )

                val installIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(apkUri, "application/vnd.android.package-archive")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                context.startActivity(installIntent)
                emitProgress(appId, downloaded, totalBytes, 0.0, 100.0, "completed")
                call.resolve()
            } catch (e: Exception) {
                outFile.delete()
                call.reject("Erro ao baixar/instalar APK: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun launchAndroidApp(call: PluginCall) {
        val packageName = call.getString("packageName")
        if (packageName.isNullOrBlank()) {
            call.reject("packageName é obrigatório")
            return
        }

        val launchIntent = context.packageManager.getLaunchIntentForPackage(packageName)
        if (launchIntent == null) {
            call.reject("Não foi possível abrir o aplicativo $packageName")
            return
        }
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(launchIntent)
        call.resolve()
    }

    private fun emitProgress(
        appId: String,
        downloaded: Long,
        total: Long,
        speed: Double,
        percentage: Double,
        stage: String
    ) {
        val payload = JSObject().apply {
            put("appId", appId)
            put("platform", "android")
            put("bytesDownloaded", downloaded)
            put("totalBytes", total)
            put("speedBytesPerSec", speed)
            put("percentage", percentage)
            put("stage", stage)
        }
        notifyListeners("downloadProgress", payload)
    }
}
