package org.kagzat.pdfpages

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import android.util.Base64
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.io.File

class PdfPagesModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PdfPages")

    AsyncFunction("render") { bytes: ByteArray, maxPages: Int, width: Int ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      // Android's renderer needs a file. It is unlinked as soon as it is open, so no readable copy stays behind.
      val temp = File.createTempFile("page", ".pdf", context.cacheDir)
      val descriptor = try {
        temp.writeBytes(bytes)
        ParcelFileDescriptor.open(temp, ParcelFileDescriptor.MODE_READ_ONLY)
      } finally {
        temp.delete()
      }
      try {
        descriptor.use { source ->
          PdfRenderer(source).use { renderer ->
            val pages = (0 until minOf(renderer.pageCount, maxPages)).map { index ->
              renderer.openPage(index).use { page ->
                val height = (width.toLong() * page.height / page.width).toInt().coerceIn(1, width * 4)
                val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
                bitmap.eraseColor(Color.WHITE)
                page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                val out = ByteArrayOutputStream()
                bitmap.compress(Bitmap.CompressFormat.JPEG, 80, out)
                bitmap.recycle()
                Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
              }
            }
            mapOf("pages" to pages, "total" to renderer.pageCount)
          }
        }
      } catch (e: Exception) {
        throw CodedException("This PDF is damaged or password-protected.", e)
      }
    }
  }
}
