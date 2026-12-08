// Couche d'abstraction StorageAdapter (prête pour migration vers Supabase / Firebase BDD + Comptes)
// + Chiffrement AES-GCM natif Web Crypto pour Export/Import .json anti-triche

class StorageAdapter {
  constructor() {
    this.PREFIX = "tax_and_pitch_v1_";
    this.mode = "local"; // Futur: "cloud" quand BDD connectée
  }

  getProfile() {
    const raw = localStorage.getItem(this.PREFIX + "profile");
    if (!raw) {
      const def = { id: "local_" + Date.now(), username: "Entrepreneur Anonyme", createdAt: new Date().toISOString() };
      this.saveProfile(def);
      return def;
    }
    return JSON.parse(raw);
  }

  saveProfile(profile) {
    localStorage.setItem(this.PREFIX + "profile", JSON.stringify(profile));
  }

  getApiConfig() {
    const raw = localStorage.getItem(this.PREFIX + "api_config");
    if (!raw) {
      return {
        groqKeys: [],
        primaryGroqModel: "openai/gpt-oss-120b",
        openRouterKey: "",
        openRouterModel: "meta-llama/llama-3.3-70b-instruct:free"
      };
    }
    return JSON.parse(raw);
  }

  saveApiConfig(cfg) {
    localStorage.setItem(this.PREFIX + "api_config", JSON.stringify(cfg));
  }

  saveCareerState(state) {
    localStorage.setItem(this.PREFIX + "career_save", JSON.stringify(state));
  }

  loadCareerState() {
    const raw = localStorage.getItem(this.PREFIX + "career_save");
    return raw ? JSON.parse(raw) : null;
  }

  clearCareerState() {
    localStorage.removeItem(this.PREFIX + "career_save");
  }

  // ==================== CHIFFREMENT AES-GCM POUR EXPORT/IMPORT JSON ====================
  async deriveKey(password, salt) {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      enc.encode(password),
      { name: "PBKDF2" },
      false,
      ["deriveKey"]
    );
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  bufToBase64(buf) {
    return btoa(String.fromCharCode(...new Uint8Array(buf)));
  }

  base64ToBuf(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  async exportEncryptedBundle(password) {
    if (!password || password.length < 4) {
      throw new Error("Choisis un mot de passe d'au moins 4 caractères.");
    }
    const payload = {
      app: "TaxAndPitch",
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: this.getProfile(),
      apiConfig: this.getApiConfig(),
      career: this.loadCareerState()
    };

    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await this.deriveKey(password, salt);
    const encoded = new TextEncoder().encode(JSON.stringify(payload));
    const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoded);

    return JSON.stringify({
      format: "TAX_AND_PITCH_ENCRYPTED_V1",
      salt: this.bufToBase64(salt),
      iv: this.bufToBase64(iv),
      data: this.bufToBase64(cipher)
    }, null, 2);
  }

  async importEncryptedBundle(fileText, password) {
    const wrapper = JSON.parse(fileText);
    if (wrapper.format !== "TAX_AND_PITCH_ENCRYPTED_V1") {
      throw new Error("Format de sauvegarde invalide.");
    }
    const salt = new Uint8Array(this.base64ToBuf(wrapper.salt));
    const iv = new Uint8Array(this.base64ToBuf(wrapper.iv));
    const cipher = this.base64ToBuf(wrapper.data);
    const key = await this.deriveKey(password, salt);

    let decrypted;
    try {
      decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipher);
    } catch {
      throw new Error("Mot de passe incorrect ou fichier corrompu/modifié.");
    }

    const payload = JSON.parse(new TextDecoder().decode(decrypted));
    if (payload.profile) this.saveProfile(payload.profile);
    if (payload.apiConfig) this.saveApiConfig(payload.apiConfig);
    if (payload.career) this.saveCareerState(payload.career);
    return payload;
  }
}

window.storageAdapter = new StorageAdapter();
