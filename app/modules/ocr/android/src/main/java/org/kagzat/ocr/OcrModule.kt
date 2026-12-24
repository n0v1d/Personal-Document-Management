package org.kagzat.ocr

import android.content.Context
import android.graphics.BitmapFactory
import android.net.Uri
import com.googlecode.tesseract.android.TessBaseAPI
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

private val LANGUAGES = listOf("eng", "hin")

class OcrModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("Ocr")

    AsyncFunction("recognize") { uri: String ->
      read(requireNotNull(appContext.reactContext), uri)
    }
  }

  @Synchronized
  private fun read(context: Context, uri: String): List<String> {
    val path = requireNotNull(Uri.parse(uri).path) { "Not a file" }
    val bitmap = BitmapFactory.decodeFile(path) ?: return emptyList()
    val tesseract = TessBaseAPI()
    try {
      check(tesseract.init(install(context), LANGUAGES.joinToString("+"))) { "Text reader did not start" }
      tesseract.pageSegMode = TessBaseAPI.PageSegMode.PSM_AUTO
      tesseract.setImage(bitmap)
      return tesseract.utF8Text.orEmpty().lines().map { it.trim() }.filter { it.isNotEmpty() }
    } finally {
      tesseract.recycle()
      bitmap.recycle()
    }
  }

  /** Tesseract reads its language files from disk, so they are copied out of the app once per version. */
  private fun install(context: Context): String {
    val root = File(context.noBackupFilesDir, "ocr")
    val folder = File(root, "tessdata").apply { mkdirs() }
    val updated = context.packageManager.getPackageInfo(context.packageName, 0).lastUpdateTime
    for (language in LANGUAGES) {
      val file = File(folder, "$language.traineddata")
      if (file.exists() && file.lastModified() >= updated) continue
      val partial = File(folder, "$language.part")
      context.assets.open("tessdata/$language.traineddata").use { input ->
        partial.outputStream().use { input.copyTo(it) }
      }
      check(partial.renameTo(file)) { "Could not install the text reader" }
    }
    return root.absolutePath
  }
}
