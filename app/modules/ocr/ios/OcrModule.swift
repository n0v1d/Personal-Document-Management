import ExpoModulesCore
import UIKit
import Vision

public class OcrModule: Module {
  public func definition() -> ModuleDefinition {
    Name("Ocr")

    AsyncFunction("recognize") { (url: URL) -> [String] in
      guard let image = UIImage(data: try Data(contentsOf: url))?.cgImage else { return [] }
      let request = VNRecognizeTextRequest()
      try VNImageRequestHandler(cgImage: image).perform([request])
      return (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    }
  }
}
