package com.sentinelvpn.vpn

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import com.google.zxing.BarcodeFormat
import com.google.zxing.BinaryBitmap
import com.google.zxing.DecodeHintType
import com.google.zxing.NotFoundException
import com.google.zxing.PlanarYUVLuminanceSource
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Minimal QR scanner: CameraX preview + ZXing decoding, no Google Play services.
 * Frames are analysed in memory only and never stored. The camera permission is
 * requested only here, at the moment the user chooses to scan.
 */
class QrScanActivity : ComponentActivity() {
  private lateinit var previewView: PreviewView
  private lateinit var analysisExecutor: ExecutorService
  private val reader = QRCodeReader()
  private val hints = mapOf(
    DecodeHintType.POSSIBLE_FORMATS to listOf(BarcodeFormat.QR_CODE),
    DecodeHintType.TRY_HARDER to true,
  )
  private val finished = AtomicBoolean(false)

  private val permissionRequest =
    registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
      if (granted) startCamera() else finishWith(RESULT_PERMISSION_DENIED, null)
    }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    analysisExecutor = Executors.newSingleThreadExecutor()
    setContentView(buildLayout())
    if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
      startCamera()
    } else {
      permissionRequest.launch(Manifest.permission.CAMERA)
    }
  }

  override fun onDestroy() {
    analysisExecutor.shutdown()
    super.onDestroy()
  }

  @Deprecated("Back press cancels the scan")
  override fun onBackPressed() {
    finishWith(Activity.RESULT_CANCELED, null)
  }

  private fun startCamera() {
    val future = ProcessCameraProvider.getInstance(this)
    future.addListener({
      try {
        val provider = future.get()
        val preview = Preview.Builder().build().also { it.setSurfaceProvider(previewView.surfaceProvider) }
        val analysis = ImageAnalysis.Builder()
          .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
          .build()
        analysis.setAnalyzer(analysisExecutor) { image -> analyse(image) }
        provider.unbindAll()
        provider.bindToLifecycle(this, CameraSelector.DEFAULT_BACK_CAMERA, preview, analysis)
      } catch (e: Exception) {
        finishWith(RESULT_CAMERA_UNAVAILABLE, null)
      }
    }, ContextCompat.getMainExecutor(this))
  }

  private fun analyse(image: ImageProxy) {
    try {
      if (finished.get()) return
      // The Y (luminance) plane is all ZXing needs; QR decoding is rotation-invariant.
      val plane = image.planes[0]
      val buffer = plane.buffer
      val data = ByteArray(buffer.remaining()).also { buffer.get(it) }
      val source = PlanarYUVLuminanceSource(
        data, plane.rowStride, image.height, 0, 0, image.width, image.height, false,
      )
      val result = reader.decode(BinaryBitmap(HybridBinarizer(source)), hints)
      val text = result.text
      if (text.isNotEmpty() && text.length <= Provisioning.MAX_BYTES) {
        runOnUiThread { finishWith(Activity.RESULT_OK, text) }
      }
    } catch (e: NotFoundException) {
      // No QR in this frame; keep scanning.
    } catch (e: Exception) {
      // Corrupt frame or checksum failure; keep scanning.
    } finally {
      reader.reset()
      image.close()
    }
  }

  private fun finishWith(code: Int, text: String?) {
    if (!finished.compareAndSet(false, true)) return
    setResult(code, text?.let { Intent().putExtra(EXTRA_TEXT, it) })
    finish()
  }

  private fun dp(v: Int): Int =
    TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

  private fun buildLayout(): FrameLayout {
    val root = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
    previewView = PreviewView(this)
    root.addView(previewView, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))

    val frameSize = dp(260)
    val frame = FrameLayout(this).apply {
      background = GradientDrawable().apply {
        setStroke(dp(3), Color.parseColor("#3DDC97"))
        cornerRadius = dp(24).toFloat()
      }
    }
    root.addView(frame, FrameLayout.LayoutParams(frameSize, frameSize, Gravity.CENTER))

    val bottom = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      setPadding(dp(24), dp(24), dp(24), dp(48))
      setBackgroundColor(Color.parseColor("#CC070B12"))
    }
    bottom.addView(TextView(this).apply {
      text = getString(com.sentinelvpn.R.string.qr_hint)
      setTextColor(Color.parseColor("#EAF0F6"))
      textSize = 16f
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
    })
    bottom.addView(TextView(this).apply {
      text = getString(com.sentinelvpn.R.string.qr_privacy)
      setTextColor(Color.parseColor("#93A3B5"))
      textSize = 13f
      gravity = Gravity.CENTER
      setPadding(0, dp(6), 0, dp(16))
    })
    bottom.addView(Button(this).apply {
      text = getString(com.sentinelvpn.R.string.qr_cancel)
      setOnClickListener { finishWith(Activity.RESULT_CANCELED, null) }
    })
    root.addView(bottom, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM))
    return root
  }

  companion object {
    const val EXTRA_TEXT = "text"
    const val RESULT_PERMISSION_DENIED = Activity.RESULT_FIRST_USER + 1
    const val RESULT_CAMERA_UNAVAILABLE = Activity.RESULT_FIRST_USER + 2
  }
}
