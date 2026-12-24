import ExpoModulesCore
import PDFKit

public class PdfPagesModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PdfPages")

    // The PDF is opened from memory, so no decrypted copy is written to disk.
    AsyncFunction("render") { (bytes: Data, maxPages: Int, width: Int) throws -> [String: Any] in
      guard let document = PDFDocument(data: bytes), !document.isLocked else {
        throw Exception(name: "PdfUnreadable", description: "This PDF is damaged or password-protected.")
      }
      var pages: [String] = []
      for index in 0..<min(document.pageCount, maxPages) {
        autoreleasepool {
          guard let page = document.page(at: index) else { return }
          let box = page.bounds(for: .cropBox)
          let turned = page.rotation % 180 != 0
          let ratio = turned ? box.width / box.height : box.height / box.width
          let size = CGSize(width: CGFloat(width), height: CGFloat(width) * ratio)
          let image = page.thumbnail(of: size, for: .cropBox)
          if let jpeg = image.jpegData(compressionQuality: 0.8) { pages.append(jpeg.base64EncodedString()) }
        }
      }
      return ["pages": pages, "total": document.pageCount]
    }
  }
}
