// Routeur Multi-API (Groq + OpenRouter) avec rotation automatique des clés et fallback sur erreur 429

class MultiApiRouter {
  constructor() {
    this.keyIndex = 0;
    this.cooldownKeys = new Map(); // key -> timestamp fin de cooldown
  }

  getActiveKeysCount() {
    const cfg = window.storageAdapter.getApiConfig();
    return cfg.groqKeys.length + (cfg.openRouterKey ? 1 : 0);
  }

  // Nettoie les balises <think> des modèles de raisonnement (Qwen / GPT-OSS) et extrait le JSON
  extractJSON(rawText) {
    if (!rawText) throw new Error("Réponse vide de l'IA");
    let cleaned = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    cleaned = cleaned.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();

    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.slice(firstBrace, lastBrace + 1);
    }
    return JSON.parse(cleaned);
  }

  async callGroqOnce(apiKey, model, messages, temperature = 0.7) {
    const res = await fetch(window.GAME_CONFIG.GROQ_ENDPOINT, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: 1200
      })
    });

    if (res.status === 429) {
      const err = new Error("RATE_LIMIT_429");
      err.code = 429;
      throw err;
    }
    if (!res.ok) {
      const txt = await res.text();
      const err = new Error(`Groq HTTP ${res.status}: ${txt}`);
      err.code = res.status;
      throw err;
    }

    const data = await res.json();
    return data.choices?.[0]?.message?.content || "";
  }

  async callOpenRouterOnce(apiKey, model, messages, temperature = 0.7) {
    const res = await fetch(window.GAME_CONFIG.OPENROUTER_ENDPOINT, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": window.location.origin,
        "X-Title": "Tax and Pitch"
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: 1200
      })
    });

    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`OpenRouter HTTP ${res.status}: ${txt}`);
    }
    const data = await res.json();
    return data.choices?.[0]?.message?.content || "";
  }

  async chatJSON(messages, temperature = 0.75) {
    const cfg = window.storageAdapter.getApiConfig();
    const now = Date.now();

    // Construire la liste des modèles Groq à tenter en cascade
    const modelsToTry = [
      cfg.primaryGroqModel,
      ...window.GAME_CONFIG.GROQ_MODEL_CASCADE.filter(m => m !== cfg.primaryGroqModel)
    ];

    // 1. Tenter sur les clés Groq disponibles avec rotation automatique sur 429
    if (cfg.groqKeys.length > 0) {
      for (let mIdx = 0; mIdx < Math.min(3, modelsToTry.length); mIdx++) {
        const model = modelsToTry[mIdx];
        for (let attempt = 0; attempt < cfg.groqKeys.length; attempt++) {
          const idx = (this.keyIndex + attempt) % cfg.groqKeys.length;
          const keyObj = cfg.groqKeys[idx];
          const coolUntil = this.cooldownKeys.get(keyObj.key) || 0;
          if (coolUntil > now) continue;

          try {
            const raw = await this.callGroqOnce(keyObj.key, model, messages, temperature);
            this.keyIndex = (idx + 1) % cfg.groqKeys.length;
            return this.extractJSON(raw);
          } catch (err) {
            if (err.code === 429) {
              // Mise en pause 45s de cette clé et bascule immédiate sur la suivante
              this.cooldownKeys.set(keyObj.key, Date.now() + 45000);
              console.warn(`[MultiAPI] Clé ${keyObj.label || idx} en 429, bascule auto...`);
              continue;
            }
            // Si le modèle n'est pas dispo sur cette clé (404/400), on passe au modèle suivant
            if (err.code === 404 || err.code === 400) {
              break;
            }
          }
        }
      }
    }

    // 2. Fallback OpenRouter si configuré
    if (cfg.openRouterKey) {
      try {
        const raw = await this.callOpenRouterOnce(
          cfg.openRouterKey,
          cfg.openRouterModel || "meta-llama/llama-3.3-70b-instruct:free",
          messages,
          temperature
        );
        return this.extractJSON(raw);
      } catch (err) {
        console.error("[MultiAPI] Échec OpenRouter:", err);
      }
    }

    throw new Error("NO_API_AVAILABLE");
  }
}

window.multiApi = new MultiApiRouter();
