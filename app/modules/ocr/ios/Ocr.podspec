Pod::Spec.new do |s|
  s.name           = 'Ocr'
  s.version        = '1.0.0'
  s.summary        = 'On-device text recognition'
  s.author         = 'Kagzat'
  s.homepage       = 'https://github.com/n0v1d/Personal-Document-Management'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/n0v1d/Personal-Document-Management.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end
