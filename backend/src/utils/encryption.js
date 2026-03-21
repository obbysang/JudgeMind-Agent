/**
 * AES-256-GCM Encryption for LLM API Keys
 * Keys are encrypted at rest and only decrypted in RAM during debate
 */

const crypto = require('node:crypto');

const ALGO = 'aes-256-gcm';
const KEY_LENGTH = 32;
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

class Encryption {
  constructor() {
    const keyHex = process.env.ENCRYPTION_KEY;
    if (!keyHex) {
      throw new Error('ENCRYPTION_KEY environment variable is required');
    }
    
    this.masterKey = Buffer.from(keyHex, 'hex');
    if (this.masterKey.length !== KEY_LENGTH) {
      throw new Error(`ENCRYPTION_KEY must be ${KEY_LENGTH * 2} hex characters (${KEY_LENGTH} bytes)`);
    }
  }

  /**
   * Encrypt a plaintext API key
   * @param {string} plaintext - The API key to encrypt
   * @returns {Object} - { keyEnc: string, iv: string }
   */
  encrypt(plaintext) {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGO, this.masterKey, iv);
    
    const enc = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final()
    ]);
    
    const tag = cipher.getAuthTag();
    
    // Concatenate encrypted data + auth tag
    const keyEnc = Buffer.concat([enc, tag]).toString('hex');
    
    return {
      keyEnc,
      iv: iv.toString('hex')
    };
  }

  /**
   * Decrypt an encrypted API key
   * @param {string} keyEncHex - Hex-encoded encrypted key
   * @param {string} ivHex - Hex-encoded IV
   * @returns {string} - Decrypted plaintext
   */
  decrypt(keyEncHex, ivHex) {
    const iv = Buffer.from(ivHex, 'hex');
    const buf = Buffer.from(keyEncHex, 'hex');
    
    // Extract auth tag (last 16 bytes)
    const tag = buf.slice(-TAG_LENGTH);
    const enc = buf.slice(0, -TAG_LENGTH);
    
    const decipher = crypto.createDecipheriv(ALGO, this.masterKey, iv);
    decipher.setAuthTag(tag);
    
    const decrypted = Buffer.concat([
      decipher.update(enc),
      decipher.final()
    ]);
    
    return decrypted.toString('utf8');
  }

  /**
   * Generate a secure random encryption key
   * @returns {string} - Hex-encoded 32-byte key
   */
  static generateKey() {
    return crypto.randomBytes(KEY_LENGTH).toString('hex');
  }
}

module.exports = { Encryption };
