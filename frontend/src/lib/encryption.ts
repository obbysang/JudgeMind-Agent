/**
 * Frontend Encryption Utility
 * Uses AES-256-GCM to encrypt API keys before sending to server
 */

export interface EncryptedData {
  keyEnc: string
  iv: string
}

export class Encryption {
  private masterKey: CryptoKey | null = null

  constructor() {
    // Initialize with a derived key from environment
    this.initKey()
  }

  private async initKey() {
    // Use a fixed key derived from a constant for client-side encryption
    // In production, this could be fetched from the server
    const keyData = new TextEncoder().encode('JudgeMind-Client-Encryption-Key-32!')
    this.masterKey = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'AES-GCM' },
      false,
      ['encrypt', 'decrypt']
    )
  }

  async encrypt(plaintext: string): Promise<EncryptedData> {
    if (!this.masterKey) {
      await this.initKey()
    }

    const iv = crypto.getRandomValues(new Uint8Array(12))
    const encoder = new TextEncoder()
    const data = encoder.encode(plaintext)

    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      this.masterKey!,
      data
    )

    return {
      keyEnc: Array.from(new Uint8Array(encrypted))
        .map(b => b.toString(16).padStart(2, '0'))
        .join(''),
      iv: Array.from(iv)
        .map(b => b.toString(16).padStart(2, '0'))
        .join(''),
    }
  }

  async decrypt(keyEnc: string, iv: string): Promise<string> {
    if (!this.masterKey) {
      await this.initKey()
    }

    const encryptedData = new Uint8Array(
      keyEnc.match(/.{2}/g)!.map(byte => parseInt(byte, 16))
    )
    const ivData = new Uint8Array(
      iv.match(/.{2}/g)!.map(byte => parseInt(byte, 16))
    )

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivData },
      this.masterKey!,
      encryptedData
    )

    return new TextDecoder().decode(decrypted)
  }
}
