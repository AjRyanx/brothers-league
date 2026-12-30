import AppKit
import Foundation

guard CommandLine.arguments.count == 3 else {
    fatalError("Usage: svg-to-png.swift input.svg output.png")
}
guard let image = NSImage(contentsOfFile: CommandLine.arguments[1]) else {
    fatalError("Could not load SVG: \(CommandLine.arguments[1])")
}

let size = NSSize(width: 1024, height: 1024)
let bitmap = NSBitmapImageRep(
    bitmapDataPlanes: nil,
    pixelsWide: 1024,
    pixelsHigh: 1024,
    bitsPerSample: 8,
    samplesPerPixel: 4,
    hasAlpha: true,
    isPlanar: false,
    colorSpaceName: .deviceRGB,
    bytesPerRow: 0,
    bitsPerPixel: 0
)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
image.draw(in: NSRect(origin: .zero, size: size))
NSGraphicsContext.restoreGraphicsState()
guard let png = bitmap.representation(using: .png, properties: [:]) else {
    fatalError("Could not render SVG as PNG")
}
try png.write(to: URL(fileURLWithPath: CommandLine.arguments[2]))
