package com.sentinelvpn.vpn

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Encrypts WireGuard private keys at rest.
 *
 * Why not store the WireGuard key in Android Keystore directly: Keystore cannot
 * hold raw Curve25519 keys for use by wireguard-go. Instead a non-exportable
 * AES-256-GCM key lives in Keystore (hardware-backed where the device supports
 * it) and wraps the raw key bytes. The ciphertext is useless off-device, and
 * the app data is excluded from backups (see data_extraction_rules.xml).
 *
 * Deliberately not using androidx.security:security-crypto: it is deprecated
 * (see docs/ADR/0003-key-storage.md).
 */
object KeyVault {
  private const val KEYSTORE = "AndroidKeyStore"
  private const val ALIAS = "sentinel_wg_wrap_v1"
  private const val TRANSFORMATION = "AES/GCM/NoPadding"
  private const val IV_BYTES = 12
  private const val TAG_BITS = 128

  @Synchronized
  private fun wrappingKey(): SecretKey {
    val ks = KeyStore.getInstance(KEYSTORE).apply { load(null) }
    (ks.getEntry(ALIAS, null) as? KeyStore.SecretKeyEntry)?.let { return it.secretKey }
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE)
    generator.init(
      KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .setKeySize(256)
        .setRandomizedEncryptionRequired(true)
        .build(),
    )
    return generator.generateKey()
  }

  /** Returns IV || ciphertext. The profile id is bound as AAD so blobs cannot be swapped between profiles. */
  fun seal(plain: ByteArray, profileId: String): ByteArray {
    try {
      val cipher = Cipher.getInstance(TRANSFORMATION)
      cipher.init(Cipher.ENCRYPT_MODE, wrappingKey())
      cipher.updateAAD(profileId.toByteArray(Charsets.UTF_8))
      val ct = cipher.doFinal(plain)
      return cipher.iv + ct
    } catch (e: Exception) {
      throw VpnException(VpnErrors.KEY_STORE_ERROR, "seal failed", e)
    }
  }

  fun open(blob: ByteArray, profileId: String): ByteArray {
    try {
      require(blob.size > IV_BYTES)
      val cipher = Cipher.getInstance(TRANSFORMATION)
      cipher.init(Cipher.DECRYPT_MODE, wrappingKey(), GCMParameterSpec(TAG_BITS, blob, 0, IV_BYTES))
      cipher.updateAAD(profileId.toByteArray(Charsets.UTF_8))
      return cipher.doFinal(blob, IV_BYTES, blob.size - IV_BYTES)
    } catch (e: Exception) {
      throw VpnException(VpnErrors.KEY_STORE_ERROR, "open failed", e)
    }
  }
}
