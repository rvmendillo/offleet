import AVFoundation
import Foundation
import Speech

/// Turns the candidate's speech into text for interview mode, on the device when the phone supports it.
@MainActor
final class SpeechListener: ObservableObject {
    enum Availability: Equatable { case unknown, ready, denied, unavailable(String) }

    @Published private(set) var transcript = ""
    @Published private(set) var isListening = false
    @Published private(set) var availability: Availability = .unknown
    @Published private(set) var level: Float = 0
    @Published private(set) var onDevice = false

    private let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US"))
    private let engine = AVAudioEngine()
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var silenceTimer: Timer?
    private var lastChange = Date()
    var onSilence: (() -> Void)?

    /// Asks for speech recognition and microphone access (once); returns whether listening can start.
    func prepare() async -> Bool {
        if availability == .ready { return true }
        let speech: SFSpeechRecognizerAuthorizationStatus = await withCheckedContinuation { cont in
            SFSpeechRecognizer.requestAuthorization { cont.resume(returning: $0) }
        }
        guard speech == .authorized else { availability = .denied; return false }
        let mic = await AVAudioApplication.requestRecordPermission()
        guard mic else { availability = .denied; return false }
        guard let recognizer else { availability = .unavailable("Speech recognition isn't available for English on this device."); return false }
        onDevice = recognizer.supportsOnDeviceRecognition
        if !recognizer.isAvailable && !onDevice {
            availability = .unavailable("Speech recognition needs a connection on this device. Type your answer instead.")
            return false
        }
        availability = .ready
        return true
    }

    func start() throws {
        stop()
        guard let recognizer else { return }
        transcript = ""
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playAndRecord, mode: .measurement, options: [.duckOthers, .defaultToSpeaker, .allowBluetooth])
        try session.setActive(true, options: .notifyOthersOnDeactivation)
        let req = SFSpeechAudioBufferRecognitionRequest()
        req.shouldReportPartialResults = true
        req.taskHint = .dictation
        req.addsPunctuation = true
        if recognizer.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
        request = req
        let input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        input.removeTap(onBus: 0)
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
            req.append(buffer)
            let level = Self.rms(buffer)
            Task { @MainActor in self?.level = level }
        }
        engine.prepare()
        try engine.start()
        isListening = true
        lastChange = Date()
        task = recognizer.recognitionTask(with: req) { [weak self] result, error in
            let text = result?.bestTranscription.formattedString
            let final = result?.isFinal ?? false
            Task { @MainActor in
                guard let self else { return }
                if let text, text != self.transcript { self.transcript = text; self.lastChange = Date() }
                if error != nil || final { self.finishAudio() }
            }
        }
        silenceTimer = Timer.scheduledTimer(withTimeInterval: 0.4, repeats: true) { [weak self] _ in
            Task { @MainActor in
                guard let self, self.isListening else { return }
                // a pause of 2.2 s after speaking ends the answer
                if !self.transcript.isEmpty && Date().timeIntervalSince(self.lastChange) > 2.2 { self.onSilence?() }
            }
        }
    }

    /// Stops listening and returns what was heard.
    @discardableResult
    func stop() -> String {
        silenceTimer?.invalidate()
        silenceTimer = nil
        finishAudio()
        task?.finish()
        task = nil
        request = nil
        isListening = false
        level = 0
        return transcript.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private func finishAudio() {
        if engine.isRunning {
            engine.stop()
            engine.inputNode.removeTap(onBus: 0)
        }
        request?.endAudio()
    }

    nonisolated private static func rms(_ buffer: AVAudioPCMBuffer) -> Float {
        guard let data = buffer.floatChannelData?[0] else { return 0 }
        let n = Int(buffer.frameLength)
        if n == 0 { return 0 }
        var sum: Float = 0
        for i in 0..<n { sum += data[i] * data[i] }
        return min(1, sqrt(sum / Float(n)) * 8)
    }
}
