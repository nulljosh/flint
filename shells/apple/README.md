# __NAME__

An app for iPhone, iPad and Mac, built on Flint.

1. Open `App.xcodeproj` in Xcode 16 or later.
2. For your Mac, choose My Mac at the top and press Run.
3. For an iPhone or iPad, first pick your team under Signing & Capabilities, then choose the device and press Run.

The app itself is `App/app.html`. `App/App.swift` runs it, keeps its data on the device and saves its PDFs.
Before you send it to the App Store, put your own id in `App.xcconfig`. Apple turns down apps that feel like a website, so add to it first.
