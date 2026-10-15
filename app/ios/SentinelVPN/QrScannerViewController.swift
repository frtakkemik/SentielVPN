import AVFoundation
import UIKit

/// Minimal QR scanner on AVFoundation (no third-party code). Frames are processed
/// in memory by the system metadata detector and never stored.
final class QrScannerViewController: UIViewController, AVCaptureMetadataOutputObjectsDelegate {
  enum Outcome { case text(String), cancelled, permissionDenied, unavailable }

  private let session = AVCaptureSession()
  private let onFinish: (Outcome) -> Void
  private var finished = false

  init(onFinish: @escaping (Outcome) -> Void) {
    self.onFinish = onFinish
    super.init(nibName: nil, bundle: nil)
    modalPresentationStyle = .fullScreen
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) { fatalError("not used") }

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = .black
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized:
      configure()
    case .notDetermined:
      AVCaptureDevice.requestAccess(for: .video) { granted in
        DispatchQueue.main.async { granted ? self.configure() : self.finish(.permissionDenied) }
      }
    default:
      finish(.permissionDenied)
    }
  }

  override func viewWillDisappear(_ animated: Bool) {
    super.viewWillDisappear(animated)
    if session.isRunning { session.stopRunning() }
  }

  private func configure() {
    guard let device = AVCaptureDevice.default(for: .video),
          let input = try? AVCaptureDeviceInput(device: device),
          session.canAddInput(input)
    else { return finish(.unavailable) }
    session.addInput(input)
    let output = AVCaptureMetadataOutput()
    guard session.canAddOutput(output) else { return finish(.unavailable) }
    session.addOutput(output)
    output.setMetadataObjectsDelegate(self, queue: .main)
    output.metadataObjectTypes = [.qr]

    let preview = AVCaptureVideoPreviewLayer(session: session)
    preview.videoGravity = .resizeAspectFill
    preview.frame = view.bounds
    view.layer.addSublayer(preview)
    addOverlay()
    DispatchQueue.global(qos: .userInitiated).async { self.session.startRunning() }
  }

  private func addOverlay() {
    let frame = UIView()
    frame.layer.borderColor = UIColor(red: 0.24, green: 0.86, blue: 0.59, alpha: 1).cgColor
    frame.layer.borderWidth = 3
    frame.layer.cornerRadius = 24
    frame.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(frame)

    let label = UILabel()
    label.text = NSLocalizedString("qr.hint", comment: "Scanner instruction")
    label.textColor = .white
    label.font = .boldSystemFont(ofSize: 16)
    label.textAlignment = .center
    label.numberOfLines = 0
    label.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(label)

    let cancel = UIButton(type: .system)
    cancel.setTitle(NSLocalizedString("qr.cancel", comment: "Close the scanner"), for: .normal)
    cancel.titleLabel?.font = .boldSystemFont(ofSize: 17)
    cancel.addTarget(self, action: #selector(cancelTapped), for: .touchUpInside)
    cancel.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(cancel)

    NSLayoutConstraint.activate([
      frame.centerXAnchor.constraint(equalTo: view.centerXAnchor),
      frame.centerYAnchor.constraint(equalTo: view.centerYAnchor),
      frame.widthAnchor.constraint(equalToConstant: 260),
      frame.heightAnchor.constraint(equalToConstant: 260),
      label.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 24),
      label.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -24),
      label.bottomAnchor.constraint(equalTo: cancel.topAnchor, constant: -16),
      cancel.centerXAnchor.constraint(equalTo: view.centerXAnchor),
      cancel.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -24),
    ])
  }

  @objc private func cancelTapped() { finish(.cancelled) }

  func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput metadataObjects: [AVMetadataObject], from connection: AVCaptureConnection) {
    guard let code = metadataObjects.first as? AVMetadataMachineReadableCodeObject,
          code.type == .qr, let text = code.stringValue, !text.isEmpty, text.utf16.count <= TunnelDoc.maxBytes
    else { return }
    finish(.text(text))
  }

  private func finish(_ outcome: Outcome) {
    guard !finished else { return }
    finished = true
    if session.isRunning { session.stopRunning() }
    dismiss(animated: true) { self.onFinish(outcome) }
  }
}
