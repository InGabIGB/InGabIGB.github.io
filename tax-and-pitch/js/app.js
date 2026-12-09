// Contrôleur Principal UI & Boucle de Jeu (V2 Fix : Génération parallèle IA, Copilote intégré, Produits/Add-ons persistants, Promos & Livraisons multi-jours)

class TaxAndPitchApp {
  constructor() {
    this.careerState = window.storageAdapter.loadCareerState();
    this.clockTimer = null;
    this.clockSpeed = 1;
    this.pendingCall = null;
    this.activeCall = null;
    this.pendingSetupConfig = null;

    this.init();
  }

  init() {
    this.bindGlobalEvents();
    this.refreshProfileUI();
    this.refreshApiBadge();
    this.renderSavedKeysList();

    if (this.careerState) {
      window.economyEngine.ensureProductModel(this.careerState);
      document.getElementById("btn-resume-career").classList.remove("hidden");
      document.getElementById("resume-day-num").textContent = this.careerState.day;
    }
  }

  showView(viewId) {
    document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
    document.getElementById(viewId).classList.add("active");

    const hud = document.getElementById("career-hud");
    if (viewId === "view-career" || (viewId === "view-call" && this.activeCall?.isCareer)) {
      hud.classList.remove("hidden");
    } else {
      hud.classList.add("hidden");
    }
  }

  toast(msg, duration = 3500) {
    const container = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), duration);
  }

  formatEuro(val) {
    return Number(val || 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
  }

  // ==================== ÉVÉNEMENTS GLOBAUX ====================
  bindGlobalEvents() {
    document.getElementById("btn-home").addEventListener("click", () => {
      this.stopClock();
      this.showView("view-menu");
    });

    document.getElementById("btn-open-api").addEventListener("click", () => {
      const cfg = window.storageAdapter.getApiConfig();
      document.getElementById("groq-model-priority").value = cfg.primaryGroqModel || "openai/gpt-oss-120b";
      document.getElementById("openrouter-key-input").value = cfg.openRouterKey || "";
      document.getElementById("openrouter-model-input").value = cfg.openRouterModel || "meta-llama/llama-3.3-70b-instruct:free";
      this.renderSavedKeysList();
      document.getElementById("modal-api").classList.remove("hidden");
    });

    document.getElementById("btn-open-save").addEventListener("click", () => {
      const prof = window.storageAdapter.getProfile();
      document.getElementById("profile-username-input").value = prof.username;
      document.getElementById("modal-save").classList.remove("hidden");
    });

    document.getElementById("btn-menu-login").addEventListener("click", () => {
      document.getElementById("btn-open-save").click();
    });

    document.querySelectorAll("[data-close-modal]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.getElementById(btn.dataset.closeModal).classList.add("hidden");
      });
    });

    document.getElementById("btn-import-groq-keys").addEventListener("click", () => {
      const raw = document.getElementById("bulk-groq-keys").value;
      const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const cfg = window.storageAdapter.getApiConfig();
      let added = 0;

      lines.forEach(line => {
        const match = line.match(/(gsk_[a-zA-Z0-9]+)/);
        if (match) {
          const key = match[1];
          const labelMatch = line.match(/\(([^)]+)\)/);
          const label = labelMatch ? labelMatch[1] : `Clé #${cfg.groqKeys.length + 1}`;
          if (!cfg.groqKeys.some(k => k.key === key)) {
            cfg.groqKeys.push({ key, label });
            added++;
          }
        }
      });

      window.storageAdapter.saveApiConfig(cfg);
      document.getElementById("bulk-groq-keys").value = "";
      this.renderSavedKeysList();
      this.refreshApiBadge();
      this.toast(`${added} nouvelle(s) clé(s) Groq ajoutée(s) !`);
    });

    document.getElementById("btn-clear-groq-keys").addEventListener("click", () => {
      const cfg = window.storageAdapter.getApiConfig();
      cfg.groqKeys = [];
      window.storageAdapter.saveApiConfig(cfg);
      this.renderSavedKeysList();
      this.refreshApiBadge();
      this.toast("Toutes les clés Groq ont été supprimées.");
    });

    document.getElementById("btn-save-api-settings").addEventListener("click", () => {
      const cfg = window.storageAdapter.getApiConfig();
      cfg.primaryGroqModel = document.getElementById("groq-model-priority").value;
      cfg.openRouterKey = document.getElementById("openrouter-key-input").value.trim();
      cfg.openRouterModel = document.getElementById("openrouter-model-input").value.trim();
      window.storageAdapter.saveApiConfig(cfg);
      this.refreshApiBadge();
      document.getElementById("modal-api").classList.add("hidden");
      this.toast("Configuration Multi-API enregistrée.");
    });

    document.getElementById("btn-save-profile").addEventListener("click", () => {
      const name = document.getElementById("profile-username-input").value.trim();
      if (!name) return;
      const prof = window.storageAdapter.getProfile();
      prof.username = name;
      window.storageAdapter.saveProfile(prof);
      this.refreshProfileUI();
      this.toast("Profil mis à jour !");
    });

    document.getElementById("btn-export-encrypted").addEventListener("click", async () => {
      const pwd = document.getElementById("crypto-password").value;
      const fb = document.getElementById("crypto-feedback");
      try {
        const jsonStr = await window.storageAdapter.exportEncryptedBundle(pwd);
        const blob = new Blob([jsonStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `tax-and-pitch-save-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        fb.textContent = "Sauvegarde cryptée téléchargée !";
      } catch (e) {
        fb.textContent = e.message;
      }
    });

    document.getElementById("input-import-encrypted").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const pwd = document.getElementById("crypto-password").value;
      const fb = document.getElementById("crypto-feedback");
      try {
        const text = await file.text();
        await window.storageAdapter.importEncryptedBundle(text, pwd);
        this.careerState = window.storageAdapter.loadCareerState();
        this.refreshProfileUI();
        this.refreshApiBadge();
        fb.textContent = "Sauvegarde déchiffrée et restaurée avec succès !";
        if (this.careerState) {
          document.getElementById("btn-resume-career").classList.remove("hidden");
          document.getElementById("resume-day-num").textContent = this.careerState.day;
        }
      } catch (err) {
        fb.textContent = err.message;
      }
    });

    document.getElementById("btn-start-mode1").addEventListener("click", () => {
      const isWtf = document.getElementById("opt-wtf-mode").checked;
      const allowCustomFunc = document.getElementById("opt-ai-custom-func").checked;
      const diff = Number(document.getElementById("casual-ai-diff-1").value);
      this.startCasualCall({ mode: "ai_random", isWtf, allowCustomFunc, aiDiff: diff });
    });

    document.getElementById("btn-start-mode2").addEventListener("click", () => {
      const itemName = document.getElementById("custom-item-input").value.trim();
      if (!itemName) {
        this.toast("Tape d'abord le nom d'un objet à vendre !");
        return;
      }
      const customFunc = document.getElementById("custom-func-input").value.trim();
      const diff = Number(document.getElementById("casual-ai-diff-2").value);
      this.startCasualCall({ mode: "free_pitch", itemName, customFunc, aiDiff: diff });
    });

    document.getElementById("btn-setup-career").addEventListener("click", () => {
      this.openCareerSetup();
    });

    document.getElementById("btn-resume-career").addEventListener("click", () => {
      if (this.careerState) {
        this.enterCareerDashboard();
      }
    });

    this.bindCareerSetupEvents();
    this.bindCallEvents();
    this.bindCareerDashboardEvents();
  }

  refreshProfileUI() {
    const prof = window.storageAdapter.getProfile();
    document.getElementById("menu-username").textContent = prof.username;
    document.getElementById("menu-avatar").textContent = prof.username.slice(0, 2).toUpperCase();
  }

  refreshApiBadge() {
    const count = window.multiApi.getActiveKeysCount();
    const badge = document.getElementById("api-status-badge");
    const txt = document.getElementById("api-status-text");
    if (count > 0) {
      badge.classList.add("online");
      txt.textContent = `${count} clé(s) API prête(s)`;
    } else {
      badge.classList.remove("online");
      txt.textContent = "0 clé API (Mode Démo)";
    }
  }

  renderSavedKeysList() {
    const cfg = window.storageAdapter.getApiConfig();
    document.getElementById("saved-keys-count").textContent = cfg.groqKeys.length;
    const list = document.getElementById("saved-keys-list");
    list.innerHTML = "";
    cfg.groqKeys.forEach((k, idx) => {
      const row = document.createElement("div");
      row.className = "key-pill";
      row.innerHTML = `<span>${k.label} (${k.key.slice(0, 8)}...${k.key.slice(-4)})</span>`;
      const del = document.createElement("button");
      del.className = "btn-close";
      del.textContent = "✕";
      del.onclick = () => {
        cfg.groqKeys.splice(idx, 1);
        window.storageAdapter.saveApiConfig(cfg);
        this.renderSavedKeysList();
        this.refreshApiBadge();
      };
      row.appendChild(del);
      list.appendChild(row);
    });
  }

  // ==================== SETUP CARRIÈRE PARALLÈLE IA ====================
  openCareerSetup() {
    this.pendingSetupConfig = null;
    document.getElementById("factory-selection-panel").classList.add("hidden");
    document.getElementById("parallel-status-grid").classList.add("hidden");
    this.showView("view-career-setup");
  }

  buildFallbackSetupConfig(productionMode, pitch = "") {
    const isDigital = productionMode === "digital";
    const isArtisanal = productionMode === "artisanal";
    const nameGuess = pitch
      ? pitch.split(/[,.!?]/)[0].trim().slice(0, 48)
      : (isDigital ? "Assistant IA Productivité Pro" : "Mini Robot Assistant Mobile");

    return {
      sector: isDigital ? "Logiciels & IA" : (isArtisanal ? "Atelier Artisanal" : "High-Tech & Robotique"),
      productionMode,
      productName: nameGuess || "Mini Robot Assistant Mobile",
      productDesc: pitch || "Produit conçu pour simplifier le quotidien avec une finition soignée et évolutive.",
      isDigital,
      suggestedPrice: isDigital ? 49 : 89,
      specs: [
        "Prise en main immédiate et interface claire",
        isDigital ? "Synchronisation cloud temps réel" : "Autonomie 12h et capteurs intelligents",
        "Mises à jour et support inclus"
      ],
      flaw: isDigital ? "Nécessite une connexion internet stable" : "Châssis sensible aux chutes sans coque renforcée",
      technicalSheet: {
        niveau_sonore: isDigital ? "0 dB (100% logiciel)" : "36 dB en déplacement normal",
        nettoyage_entretien: isDigital ? "Mises à jour automatiques" : "Chiffon doux sur les capteurs 1 fois/semaine",
        ecologie_certifications: "Norme CE, basse consommation énergétique",
        alimentation_autonomie: isDigital ? "Cloud 99.9% uptime" : "Batterie Li-ion 3000 mAh (12h d'autonomie)",
        dimensions_poids: isDigital ? "Accès web & desktop" : "18 x 14 cm • 680 g",
        garantie_sav: "Garantie constructeur 1 an"
      },
      addons: [
        { id: "addon_1", name: "Garantie Casse & Échange 2 ans", price: 25, unitCost: 4, qualityBonus: 8, active: true, desc: "Remplacement à neuf en cas de casse accidentelle." },
        { id: "addon_2", name: "Coque Renforcée Carbone", price: 30, unitCost: 9, qualityBonus: 12, active: true, desc: "Protection antichoc haute résistance." },
        { id: "addon_3", name: "Module Bras / Extension Pro", price: 45, unitCost: 14, qualityBonus: 5, active: true, desc: "Ajoute des fonctionnalités avancées très demandées." }
      ],
      factories: [
        { id: "f1", name: "Contrat Découverte Éco", unitCost: 12, dailyCap: 110, quality: 60, trafficBonus: 0.95, contractDays: 0, setupFee: 0, deliveryDays: isDigital ? 0 : 4, desc: "Sans engagement, livraison 4j, marge élevée." },
        { id: "f2", name: "Contrat Partenaire Européen (5j)", unitCost: 19, dailyCap: 85, quality: 72, trafficBonus: 1.05, contractDays: 5, setupFee: 120, deliveryDays: isDigital ? 0 : 3, desc: "Engagement 5j, fiabilité solide, livraison 3j." },
        { id: "f3", name: "Contrat Manufacture France (7j)", unitCost: 27, dailyCap: 65, quality: 84, trafficBonus: 1.2, contractDays: 7, setupFee: 250, deliveryDays: isDigital ? 0 : 2, desc: "Engagement 7j, label local, livraison 2j." },
        { id: "f4", name: "Contrat Pôle Certifié ISO (10j)", unitCost: 35, dailyCap: 95, quality: 92, trafficBonus: 1.32, contractDays: 10, setupFee: 450, deliveryDays: isDigital ? 0 : 2, desc: "Haute cadence et zéro défaut." },
        { id: "f5", name: "Contrat Excellence Sur-Mesure (12j)", unitCost: 45, dailyCap: 45, quality: 98, trafficBonus: 1.45, contractDays: 12, setupFee: 700, deliveryDays: isDigital ? 0 : 1, desc: "Livraison express 24h et qualité irréprochable." }
      ],
      materials: [
        { id: "m1", name: "Matériaux Éco", extraCost: 2, qualityMod: -6, desc: "Économique mais usure plus rapide." },
        { id: "m2", name: "Matériaux Standard Certifiés", extraCost: 6, qualityMod: 5, desc: "Fiable et équilibré pour un usage quotidien." },
        { id: "m3", name: "Matériaux Renforcés Premium", extraCost: 15, qualityMod: 14, desc: "Finition haut de gamme, booste les avis 5★." }
      ],
      requiredEquipment: isArtisanal
        ? [
            { id: "eq1", name: "Établi & Outillage de Précision", cost: 300, owned: false, desc: "Indispensable pour assembler tes unités à la main." },
            { id: "eq2", name: "Banc de Calibrage & Test", cost: 220, owned: false, desc: "Vérifie chaque pièce avant expédition." }
          ]
        : [],
      advisorNote: "Ton produit de départ est prêt. Surveille ta marge après taxes et demande-moi une campagne pub adaptée à ton budget dès le Jour 1 !",
      initialAds: window.GAME_CONFIG.FALLBACK_AD_SUGGESTIONS
    };
  }

  bindCareerSetupEvents() {
    document.querySelectorAll("[data-tax-preset]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-tax-preset]").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        const preset = btn.dataset.taxPreset;
        const boxes = document.querySelectorAll('#tax-checklist input[name="tax"]');
        boxes.forEach(cb => {
          if (preset === "chill") cb.checked = false;
          else if (preset === "balanced") cb.checked = ["tva", "urssaf", "rent", "transport"].includes(cb.value);
          else if (preset === "macron") cb.checked = true;
        });
      });
    });

    document.querySelectorAll(".sector-pick").forEach(btn => {
      btn.addEventListener("click", () => {
        const inp = document.getElementById("setup-pitch-input");
        inp.value = btn.dataset.pitch;
        if (btn.dataset.sector.includes("Numérique")) {
          document.getElementById("career-production-mode").value = "digital";
        } else if (btn.dataset.sector.includes("Artisanale")) {
          document.getElementById("career-production-mode").value = "artisanal";
        } else {
          document.getElementById("career-production-mode").value = "factory";
        }
        inp.focus();
      });
    });

    document.getElementById("btn-quick-setup").addEventListener("click", () => {
      const prodMode = document.getElementById("career-production-mode").value;
      const pitch = document.getElementById("setup-pitch-input").value.trim();
      const cfg = this.buildFallbackSetupConfig(prodMode, pitch);
      this.applyParallelSetupConfig(cfg);
      this.toast("Configuration rapide chargée !");
    });

    // Génération IA Parallèle (3 requêtes simultanées via Promise.all)
    document.getElementById("parallel-setup-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const pitch = document.getElementById("setup-pitch-input").value.trim();
      if (!pitch) return;

      const companyName = document.getElementById("company-name-input").value.trim() || "Apex Industries";
      const prodMode = document.getElementById("career-production-mode").value;
      const sector = prodMode === "digital" ? "Numérique & Logiciels" : (prodMode === "artisanal" ? "Artisanat & Création" : "Industrie & Commerce");

      const statusGrid = document.getElementById("parallel-status-grid");
      statusGrid.classList.remove("hidden");
      const p1 = document.getElementById("pstat-product");
      const p2 = document.getElementById("pstat-supply");
      const p3 = document.getElementById("pstat-advisor");
      p1.className = "pstat-pill"; p1.textContent = "⏳ 1. Produit & Options...";
      p2.className = "pstat-pill"; p2.textContent = "⏳ 2. Contrats & Logistique...";
      p3.className = "pstat-pill"; p3.textContent = "⏳ 3. Copilote IA & Pubs...";

      const btn = document.getElementById("btn-generate-parallel");
      btn.disabled = true;

      const fallback = this.buildFallbackSetupConfig(prodMode, pitch);

      const reqProduct = window.multiApi
        .chatJSON(window.GAME_PROMPTS.parallelSetupProduct(companyName, sector, prodMode, pitch), 0.75, 0)
        .then(res => { p1.classList.add("done"); p1.textContent = "✅ 1. Produit & Options"; return res; })
        .catch(() => { p1.classList.add("done"); p1.textContent = "⚡ 1. Produit (Auto)"; return null; });

      const reqSupply = window.multiApi
        .chatJSON(window.GAME_PROMPTS.parallelSetupSupply(sector, prodMode, pitch), 0.65, 1)
        .then(res => { p2.classList.add("done"); p2.textContent = "✅ 2. Contrats & Logistique"; return res; })
        .catch(() => { p2.classList.add("done"); p2.textContent = "⚡ 2. Contrats (Auto)"; return null; });

      const reqAdvisor = window.multiApi
        .chatJSON(window.GAME_PROMPTS.parallelSetupAdvisor(companyName, sector, prodMode, pitch), 0.75, 2)
        .then(res => { p3.classList.add("done"); p3.textContent = "✅ 3. Copilote & Pubs"; return res; })
        .catch(() => { p3.classList.add("done"); p3.textContent = "⚡ 3. Copilote (Auto)"; return null; });

      const [resProd, resSupply, resAdv] = await Promise.all([reqProduct, reqSupply, reqAdvisor]);
      btn.disabled = false;

      const merged = {
        ...fallback,
        ...(resProd || {}),
        productionMode: prodMode,
        factories: (resSupply && Array.isArray(resSupply.factories) && resSupply.factories.length > 0) ? resSupply.factories : fallback.factories,
        materials: (resSupply && Array.isArray(resSupply.materials) && resSupply.materials.length > 0) ? resSupply.materials : fallback.materials,
        requiredEquipment: prodMode === "artisanal"
          ? ((resSupply && Array.isArray(resSupply.requiredEquipment)) ? resSupply.requiredEquipment : fallback.requiredEquipment)
          : [],
        advisorNote: (resAdv && resAdv.advisorNote) ? resAdv.advisorNote : fallback.advisorNote,
        initialAds: (resAdv && Array.isArray(resAdv.initialAds) && resAdv.initialAds.length > 0) ? resAdv.initialAds : fallback.initialAds
      };

      this.applyParallelSetupConfig(merged);
      this.toast("Architecture d'entreprise générée en parallèle !");
    });

    ["select-factory", "select-material", "input-sell-price"].forEach(id => {
      document.getElementById(id).addEventListener("change", () => this.updateSetupCostPreview());
      document.getElementById(id).addEventListener("input", () => this.updateSetupCostPreview());
    });

    document.getElementById("btn-launch-career").addEventListener("click", () => {
      if (!this.pendingSetupConfig) return;
      const taxes = {};
      document.querySelectorAll('#tax-checklist input[name="tax"]').forEach(cb => {
        taxes[cb.value] = cb.checked;
      });

      const fId = document.getElementById("select-factory").value;
      const mId = document.getElementById("select-material").value;
      const price = Math.max(1, Number(document.getElementById("input-sell-price").value) || 79);

      const setupData = {
        ...this.pendingSetupConfig,
        companyName: document.getElementById("company-name-input").value.trim() || "Apex Industries",
        productionMode: document.getElementById("career-production-mode").value,
        aiDifficulty: Number(document.getElementById("career-ai-diff").value),
        taxes,
        suggestedPrice: price
      };

      this.careerState = window.economyEngine.createInitialCareerState(setupData);
      const prod = window.economyEngine.getActiveProduct(this.careerState);
      prod.factoryId = fId;
      prod.materialId = mId;
      prod.price = price;
      const chosenFactory = window.economyEngine.getSelectedFactory(this.careerState, prod);
      this.careerState.activeContract = {
        factoryId: chosenFactory.id,
        daysRemaining: chosenFactory.contractDays || 0
      };

      window.economyEngine.saveDaySnapshot(this.careerState);
      window.storageAdapter.saveCareerState(this.careerState);

      this.enterCareerDashboard();
    });
  }

  applyParallelSetupConfig(cfg) {
    this.pendingSetupConfig = cfg;
    const panel = document.getElementById("factory-selection-panel");
    panel.classList.remove("hidden");

    document.getElementById("setup-product-preview").textContent =
      `Produit enregistré : ${cfg.productName} — ${cfg.productDesc} (${(cfg.addons || []).length} options supplémentaires prêtes)`;

    const fSel = document.getElementById("select-factory");
    fSel.innerHTML = cfg.factories.map(f =>
      `<option value="${f.id}">${f.name} (${f.unitCost}€/u • Qualité ${f.quality}% • Livr. ${f.deliveryDays || 0}j)</option>`
    ).join("");

    const mSel = document.getElementById("select-material");
    mSel.innerHTML = cfg.materials.map(m =>
      `<option value="${m.id}">${m.name} (+${m.extraCost}€/u • Qualité ${m.qualityMod >= 0 ? "+" : ""}${m.qualityMod}%)</option>`
    ).join("");

    document.getElementById("input-sell-price").value = cfg.suggestedPrice || 79;

    const warn = document.getElementById("equipment-warning-box");
    if (cfg.productionMode === "artisanal" && cfg.requiredEquipment && cfg.requiredEquipment.length > 0) {
      warn.classList.remove("hidden");
      warn.textContent = `Mode Artisanal : matériel d'atelier disponible dans ton onglet Produit (${cfg.requiredEquipment.map(e => `${e.name} ${e.cost}€`).join(", ")}).`;
    } else {
      warn.classList.add("hidden");
    }

    this.updateSetupCostPreview();
  }

  updateSetupCostPreview() {
    if (!this.pendingSetupConfig) return;
    const fId = document.getElementById("select-factory").value;
    const mId = document.getElementById("select-material").value;
    const f = this.pendingSetupConfig.factories.find(x => x.id === fId) || this.pendingSetupConfig.factories[0];
    const m = this.pendingSetupConfig.materials.find(x => x.id === mId) || this.pendingSetupConfig.materials[0];

    document.getElementById("factory-desc").textContent = f.desc;
    document.getElementById("material-desc").textContent = m.desc;

    const unitCost = f.unitCost + m.extraCost;
    const estQuality = Math.max(40, Math.min(99, f.quality + m.qualityMod));

    document.getElementById("calc-unit-cost").textContent = this.formatEuro(unitCost);
    const qBox = document.getElementById("calc-unit-quality");
    qBox.textContent = `${estQuality}%`;
    qBox.className = "stat-box " + (estQuality >= 65 ? "positive" : "negative");
  }

  // ==================== APPELS & NÉGOCIATION (MODÈLE PERSISTANT + ADD-ONS) ====================
  async startCasualCall({ mode, isWtf = false, allowCustomFunc = false, itemName = "", customFunc = "", aiDiff = 2 }) {
    this.showView("view-call");
    const log = document.getElementById("call-chat-log");
    log.innerHTML = "";
    this.appendChatMsg(log, "system", "Génération du produit et mise en relation téléphonique...");

    let product = null;
    try {
      product = await window.multiApi.chatJSON(
        window.GAME_PROMPTS.generateCasualProduct(isWtf, itemName, customFunc),
        isWtf ? 0.95 : 0.7
      );
    } catch {
      product = {
        name: itemName || (isWtf ? "Parapluie Solaire Étanche au Sable" : "Parapluie Tempête Carbone"),
        price: 39,
        description: customFunc ? `Modèle équipé de : ${customFunc}.` : "Conçu pour résister aux bourrasques jusqu'à 110 km/h.",
        specs: ["Ouverture automatique", "Armature renforcée", "Garantie 2 ans"],
        flaw: "Un peu lourd dans un petit sac"
      };
    }

    if (customFunc && !product.description.includes(customFunc)) {
      product.specs = [...(product.specs || []), `Fonction bonus : ${customFunc}`];
    }

    await this.launchCallSession({
      isCareer: false,
      casualOptions: { mode, isWtf, allowCustomFunc, aiDiff },
      product,
      aiDiff
    });
  }

  async launchCallSession({ isCareer, casualOptions = null, product, aiDiff }) {
    this.stopClock();
    this.showView("view-call");

    const profile = window.GAME_CONFIG.CLIENT_PROFILES[
      Math.floor(Math.random() * window.GAME_CONFIG.CLIENT_PROFILES.length)
    ];

    const qTpl = window.GAME_CONFIG.QUEST_TEMPLATES[
      Math.floor(Math.random() * window.GAME_CONFIG.QUEST_TEMPLATES.length)
    ];
    const questReward = isCareer
      ? Math.max(40, Math.round(qTpl.baseReward * (product.price < 35 ? 1.5 : 0.9)))
      : qTpl.baseReward;

    const startTrust = (isCareer && this.careerState?.hiredStaff?.includes("self_train")) ? 58 : 50;

    this.activeCall = {
      isCareer,
      casualOptions,
      product, // Référence directe au produit enregistré en mode carrière !
      aiDiff,
      profile,
      clientName: "Client",
      trust: startTrust,
      likes: [],
      dislikes: [],
      history: [],
      lied: false,
      acceptedAddon: null,
      quest: { ...qTpl, reward: questReward },
      questStatus: "pending"
    };

    this.ensureProductTechnicalSheet(product);

    document.getElementById("caller-avatar").textContent = profile.avatar;
    document.getElementById("caller-badge").textContent = profile.label;
    document.getElementById("call-mode-pill").textContent = isCareer ? "Appel Carrière" : "Casual • 1 Client = 1 Objet";
    document.getElementById("btn-back-to-office").classList.toggle("hidden", !isCareer);

    const funcAdder = document.getElementById("custom-func-adder");
    funcAdder.classList.toggle("hidden", !(casualOptions && casualOptions.allowCustomFunc));

    this.renderCallProductCard();
    this.renderCallTechSheetList();
    this.renderCallQuestCard();
    this.updateTrustBar(startTrust);

    const log = document.getElementById("call-chat-log");
    log.innerHTML = "";
    const connecting = this.appendChatMsg(log, "system", "Sonnerie en cours...");

    try {
      const initRes = await window.multiApi.chatJSON(
        window.GAME_PROMPTS.initCallClient(product, profile, aiDiff)
      );
      connecting.remove();
      this.activeCall.clientName = initRes.clientName || "Client";
      document.getElementById("caller-name").textContent = this.activeCall.clientName;
      document.getElementById("caller-subtitle").textContent = `Difficulté IA : ${window.GAME_CONFIG.AI_DIFFICULTIES[aiDiff].name}`;

      if (initRes.initialLikes) this.activeCall.likes.push(...initRes.initialLikes);
      if (initRes.initialDislikes) this.activeCall.dislikes.push(...initRes.initialDislikes);
      this.renderPsychLists();

      this.appendChatMsg(log, "bot", initRes.openingMessage);
      this.activeCall.history.push({ role: "assistant", content: initRes.openingMessage });
    } catch {
      connecting.textContent = "Allô ? Bonjour, je vous appelle parce que j'ai vu votre produit et j'aimerais savoir s'il correspond vraiment à mon besoin...";
      this.activeCall.clientName = "Marc Lefèvre";
      document.getElementById("caller-name").textContent = "Marc Lefèvre";
    }
  }

  ensureProductTechnicalSheet(product) {
    if (!product.technicalSheet || typeof product.technicalSheet !== "object") {
      product.technicalSheet = {
        niveau_sonore: "38 dB en fonctionnement standard",
        nettoyage_entretien: "Nettoyage simple au chiffon microfibre après usage",
        ecologie_certifications: "Norme CE, composants conformes",
        alimentation_autonomie: "Batterie rechargeable USB-C (10h) ou secteur",
        dimensions_poids: "Format compact • 680 g",
        garantie_sav: "Garantie constructeur 1 an"
      };
    }
  }

  renderCallTechSheetList() {
    const list = document.getElementById("spec-answers-list");
    const sheet = this.activeCall?.product?.technicalSheet || {};
    const entries = Object.entries(sheet);
    if (entries.length === 0) {
      list.innerHTML = `<div class="empty-item">Aucune donnée enregistrée.</div>`;
      return;
    }
    list.innerHTML = entries.map(([k, v]) => `
      <div class="spec-answer-item">
        <div class="spec-q">${k.replace(/_/g, " ").toUpperCase()}</div>
        <div class="spec-a">${v}</div>
      </div>
    `).join("");
  }

  async askProductTechnicalQuestion(question) {
    if (!this.activeCall) return;
    const list = document.getElementById("spec-answers-list");

    const item = document.createElement("div");
    item.className = "spec-answer-item";
    item.innerHTML = `<div class="spec-q">Q : ${question}</div><div class="spec-a">Consultation & enregistrement sur le modèle...</div>`;
    list.prepend(item);

    try {
      const res = await window.multiApi.chatJSON(
        window.GAME_PROMPTS.askProductSpec(this.activeCall.product, question),
        0.4
      );
      item.querySelector(".spec-a").textContent = res.answer || "Donnée confirmée sur la fiche.";
      if (res.specKey && res.specValue) {
        this.activeCall.product.technicalSheet[res.specKey] = res.specValue;
        // Sauvegarde persistante immédiate en mode Carrière !
        if (this.activeCall.isCareer && this.careerState) {
          window.storageAdapter.saveCareerState(this.careerState);
        }
      }
    } catch {
      const sheet = this.activeCall.product.technicalSheet || {};
      const fallback = Object.values(sheet).slice(0, 2).join(" • ");
      item.querySelector(".spec-a").textContent = fallback || "Conforme aux normes du constructeur.";
    }
  }

  renderCallProductCard() {
    const p = this.activeCall.product;
    const acceptedAddon = this.activeCall.acceptedAddon;
    const totalPrice = p.price + (acceptedAddon ? acceptedAddon.price : 0);

    document.getElementById("call-product-name").textContent = p.name;
    document.getElementById("call-product-price").textContent = acceptedAddon
      ? `${this.formatEuro(totalPrice)} (dont option)`
      : this.formatEuro(p.price);
    document.getElementById("call-product-desc").textContent = p.description;
    document.getElementById("call-product-specs").innerHTML = (p.specs || [])
      .map(s => `<div>• ${s}</div>`)
      .join("");

    const addonsBox = document.getElementById("call-addons-box");
    const addonsList = document.getElementById("call-addons-list");
    const activeAddons = (p.addons || []).filter(a => a.active !== false);
    if (activeAddons.length > 0) {
      addonsBox.classList.remove("hidden");
      addonsList.innerHTML = activeAddons.map(a => {
        const isAccepted = acceptedAddon && acceptedAddon.id === a.id;
        return `<div>• <strong>${a.name}</strong> (+${a.price} €) ${isAccepted ? "✅ <em>Acceptée !</em>" : ""}</div>`;
      }).join("");
    } else {
      addonsBox.classList.add("hidden");
    }
  }

  renderCallQuestCard() {
    const q = this.activeCall.quest;
    const st = this.activeCall.questStatus;
    document.getElementById("quest-reward-badge").textContent = `+${q.reward} € (${q.difficulty})`;
    document.getElementById("quest-description").textContent = q.text;
    const statusEl = document.getElementById("quest-status");
    statusEl.className = "quest-status " + st;
    statusEl.textContent =
      st === "completed"
        ? "Validée ! Prime débloquée si vente conclue"
        : st === "failed"
          ? "Échouée (Tentative de triche détectée)"
          : "En cours (valide uniquement si vente conclue)";
  }

  renderPsychLists() {
    const likesEl = document.getElementById("psych-likes-list");
    const dislikesEl = document.getElementById("psych-dislikes-list");

    likesEl.innerHTML = this.activeCall.likes.length
      ? this.activeCall.likes.map(l => `<li>${l}</li>`).join("")
      : `<li class="empty-item">Aucun indice détecté...</li>`;

    dislikesEl.innerHTML = this.activeCall.dislikes.length
      ? this.activeCall.dislikes.map(d => `<li>${d}</li>`).join("")
      : `<li class="empty-item">Aucun blocage détecté...</li>`;
  }

  updateTrustBar(newVal) {
    this.activeCall.trust = Math.max(0, Math.min(100, Math.round(newVal)));
    const t = this.activeCall.trust;
    document.getElementById("trust-value").textContent = `${t}%`;
    const fill = document.getElementById("trust-bar-fill");
    fill.style.width = `${t}%`;
    fill.style.background = t >= 70 ? "var(--success)" : t >= 35 ? "var(--warning)" : "var(--danger)";

    const threshold = window.GAME_CONFIG.AI_DIFFICULTIES[this.activeCall.aiDiff].buyThreshold;
    document.getElementById("btn-close-deal").disabled = t < threshold - 10;
  }

  bindCallEvents() {
    document.querySelectorAll(".spec-quick-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (!this.activeCall) return;
        this.askProductTechnicalQuestion(btn.dataset.q);
      });
    });

    document.getElementById("spec-question-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!this.activeCall) return;
      const inp = document.getElementById("spec-question-input");
      const q = inp.value.trim();
      if (!q) return;
      inp.value = "";
      this.askProductTechnicalQuestion(q);
    });

    document.getElementById("btn-apply-custom-func").addEventListener("click", () => {
      const inp = document.getElementById("ingame-custom-func");
      const val = inp.value.trim();
      if (!val || !this.activeCall) return;
      this.activeCall.product.specs = [...(this.activeCall.product.specs || []), `Fonction ajoutée : ${val}`];
      this.renderCallProductCard();
      inp.value = "";
      this.toast(`Fonction « ${val} » ajoutée au produit !`);
    });

    document.getElementById("call-chat-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!this.activeCall) return;
      const inp = document.getElementById("call-message-input");
      const msg = inp.value.trim();
      if (!msg) return;
      inp.value = "";

      const log = document.getElementById("call-chat-log");
      this.appendChatMsg(log, "user", msg);

      const qWord = this.activeCall.quest.word.toLowerCase();
      const cleanedMsg = msg.toLowerCase().replace(/[^a-zàâäéèêëîïôöùûüç-]/g, " ").trim();
      if (this.activeCall.questStatus === "pending" && cleanedMsg === qWord) {
        this.activeCall.questStatus = "failed";
        this.renderCallQuestCard();
        this.updateTrustBar(this.activeCall.trust - 35);
        this.appendChatMsg(log, "penalty", "SANCTION ANTI-TRICHE : Tu as balancé le mot-clé tout seul hors-contexte ! -35% de conviction.");
        if (this.activeCall.trust <= 0) {
          this.finishCall(false, "Le client a raccroché : il a cramé ton baratin.");
        }
        return;
      }

      const btnSend = document.getElementById("btn-send-pitch");
      btnSend.disabled = true;
      const typingEl = this.appendChatMsg(log, "bot", "...");

      try {
        const res = await window.multiApi.chatJSON(
          window.GAME_PROMPTS.negotiateTurn({
            product: this.activeCall.product,
            clientName: this.activeCall.clientName,
            clientProfile: this.activeCall.profile,
            aiDiffLevel: this.activeCall.aiDiff,
            trust: this.activeCall.trust,
            likes: this.activeCall.likes,
            dislikes: this.activeCall.dislikes,
            quest: this.activeCall.quest,
            questStatus: this.activeCall.questStatus,
            history: this.activeCall.history,
            userMessage: msg
          })
        );

        typingEl.textContent = res.reply;
        this.activeCall.history.push({ role: "user", content: msg }, { role: "assistant", content: res.reply });

        if (res.newLike && !this.activeCall.likes.includes(res.newLike)) {
          this.activeCall.likes.push(res.newLike);
        }
        if (res.newDislike && !this.activeCall.dislikes.includes(res.newDislike)) {
          this.activeCall.dislikes.push(res.newDislike);
        }
        this.renderPsychLists();

        if (res.acceptedAddonId && Array.isArray(this.activeCall.product.addons)) {
          const foundAddon = this.activeCall.product.addons.find(a => a.id === res.acceptedAddonId && a.active !== false);
          if (foundAddon && (!this.activeCall.acceptedAddon || this.activeCall.acceptedAddon.id !== foundAddon.id)) {
            this.activeCall.acceptedAddon = foundAddon;
            this.renderCallProductCard();
            this.toast(`Option vendue en plus : ${foundAddon.name} (+${foundAddon.price} €) !`);
          }
        }

        if (res.lieDetected) this.activeCall.lied = true;

        if (this.activeCall.questStatus === "pending" && res.questState) {
          this.activeCall.questStatus = res.questState;
          this.renderCallQuestCard();
          if (res.questState === "failed") {
            this.appendChatMsg(log, "penalty", "Le client a trouvé ton placement de mot forcé ! Quête annulée.");
          } else if (res.questState === "completed") {
            this.toast(`Quête validée ! +${this.activeCall.quest.reward} € si tu conclues la vente.`);
          }
        }

        this.updateTrustBar(this.activeCall.trust + (Number(res.trustDelta) || 0));

        if (this.activeCall.trust <= 0 || res.decision === "hangup") {
          setTimeout(() => this.finishCall(false, `${this.activeCall.clientName} a raccroché !`), 900);
        } else if (res.decision === "buy" || this.activeCall.trust >= 95) {
          setTimeout(() => this.finishCall(true, `${this.activeCall.clientName} est convaincu et achète !`), 900);
        }
      } catch {
        typingEl.textContent = "Je vois l'idée. Et niveau solidité ou garantie, qu'est-ce que vous proposez concrètement ?";
        this.updateTrustBar(this.activeCall.trust + 6);
      } finally {
        btnSend.disabled = false;
      }
    });

    document.getElementById("btn-close-deal").addEventListener("click", () => {
      if (!this.activeCall) return;
      this.finishCall(true, `Vente conclue avec ${this.activeCall.clientName} !`);
    });

    document.getElementById("btn-hangup-call").addEventListener("click", () => {
      if (!this.activeCall) return;
      this.finishCall(false, "Tu as raccroché.");
    });

    document.getElementById("btn-back-to-office").addEventListener("click", () => {
      if (this.activeCall?.isCareer) {
        this.showView("view-career");
        this.toast("Appel mis en attente.");
      }
    });
  }

  finishCall(success, reasonText) {
    const call = this.activeCall;
    this.activeCall = null;

    if (call.isCareer) {
      if (success) {
        const bonus = call.questStatus === "completed" ? call.quest.reward : 0;
        const saleInfo = window.economyEngine.recordSale(this.careerState, {
          isCallSale: true,
          questBonus: bonus,
          liedDuringCall: call.lied,
          clientName: call.clientName,
          acceptedAddon: call.acceptedAddon,
          onReviewCreated: (revObj, ctx) => this.enrichReviewWithAI(revObj, ctx)
        });
        const addonTxt = saleInfo.chosenAddon ? ` + option ${saleInfo.chosenAddon.name}` : "";
        this.addCompanyEvent(`Vente téléphone à ${call.clientName}${addonTxt} (+${this.formatEuro(saleInfo.totalSaleRevenue)}${bonus ? ` + ${bonus}€ quête` : ""}).`);
        this.toast(`${reasonText} +${this.formatEuro(saleInfo.totalSaleRevenue + bonus)}`);
      } else {
        this.addCompanyEvent(`Appel raté avec ${call.clientName} (${reasonText}).`);
        this.toast(reasonText);
      }

      window.storageAdapter.saveCareerState(this.careerState);
      this.enterCareerDashboard();
    } else {
      const bonus = success && call.questStatus === "completed" ? call.quest.reward : 0;
      const addonPrice = call.acceptedAddon ? call.acceptedAddon.price : 0;
      this.toast(
        success
          ? `VENDU ! +${call.product.price + addonPrice + bonus} € — Passage au client suivant...`
          : `${reasonText} — Nouveau client et nouvel objet...`,
        4000
      );

      if (call.casualOptions.mode === "ai_random") {
        this.startCasualCall(call.casualOptions);
      } else {
        this.showView("view-menu");
        document.getElementById("custom-item-input").value = "";
        document.getElementById("custom-item-input").focus();
      }
    }
  }

  // Enrichissement asynchrone des avis Klients.io pour qu'ils soient 100% personnalisés
  async enrichReviewWithAI(revObj, ctx) {
    try {
      const res = await window.multiApi.chatJSON(window.GAME_PROMPTS.generateCustomerReview(ctx), 0.85);
      if (res && res.comment) {
        revObj.comment = res.comment;
        if (this.careerState) {
          window.storageAdapter.saveCareerState(this.careerState);
          this.renderReviewsTab();
        }
      }
    } catch {
      // Garde le commentaire varié local si API occupée
    }
  }

  async enrichUpdatedReviewWithAI(revObj, oldStars, prod) {
    try {
      const res = await window.multiApi.chatJSON(
        window.GAME_PROMPTS.generateUpdatedReview({
          product: prod,
          buyer: revObj.author,
          oldStars,
          newStars: revObj.stars,
          lied: revObj.lied,
          trueQuality: window.economyEngine.computeTrueQuality(this.careerState, prod),
          hasProtectionAddon: !!revObj.addonName
        }),
        0.8
      );
      if (res && res.comment) {
        revObj.comment = res.comment;
        if (this.careerState) {
          window.storageAdapter.saveCareerState(this.careerState);
          this.renderReviewsTab();
        }
      }
    } catch {
      // Garde le texte de mise à jour varié local
    }
  }

  // ==================== DASHBOARD CARRIÈRE & HORLOGE ACCÉLÉRÉE ====================
  enterCareerDashboard() {
    window.economyEngine.ensureProductModel(this.careerState);
    this.showView("view-career");
    this.renderCareerAll();
    if (!this.activeCall) {
      this.startClock();
    }
  }

  startClock() {
    this.stopClock();
    if (this.clockSpeed === 0) return;

    const intervalMs = this.clockSpeed === 2 ? 450 : 950;
    this.clockTimer = setInterval(() => {
      if (!this.careerState || this.activeCall) return;

      this.careerState.minutes += 10;

      // Ventes passives indexées sur le prix, la popularité et les promos
      const estDaily = window.economyEngine.estimateDailyPassiveSales(this.careerState);
      const ticksPerDay = 72;
      const probSale = estDaily / ticksPerDay;
      if (Math.random() < probSale) {
        window.economyEngine.recordSale(this.careerState, {
          isCallSale: false,
          onReviewCreated: (revObj, ctx) => this.enrichReviewWithAI(revObj, ctx)
        });
      }

      // Appels entrants indexés sur le prix (20€ = beaucoup d'appels, 1000€ = rares appels)
      const callProb = window.economyEngine.estimateCallProbPerTick(this.careerState);
      if (!this.pendingCall && this.careerState.minutes < 19 * 60 && Math.random() < callProb) {
        this.triggerIncomingCall();
      }

      if (this.careerState.minutes >= 20 * 60) {
        this.careerState.minutes = 20 * 60;
        this.stopClock();
        this.openEndOfDayModal();
      }

      this.updateCareerHud();
      this.renderOverviewTab();
    }, intervalMs);
  }

  stopClock() {
    if (this.clockTimer) {
      clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
  }

  triggerIncomingCall() {
    const prof = window.GAME_CONFIG.CLIENT_PROFILES[
      Math.floor(Math.random() * window.GAME_CONFIG.CLIENT_PROFILES.length)
    ];
    this.pendingCall = { profile: prof };
    const banner = document.getElementById("incoming-call-banner");
    banner.classList.remove("hidden");
    document.getElementById("incoming-caller-name").textContent = `Appel entrant — ${prof.label}`;
    document.getElementById("incoming-caller-preview").textContent = `Un client (${prof.tone}) appelle au sujet de ${window.economyEngine.getActiveProduct(this.careerState).name}.`;
  }

  buildCopilotSnapshot() {
    const s = this.careerState;
    const prod = window.economyEngine.getActiveProduct(s);
    const unitCost = window.economyEngine.computeUnitCost(s, prod);
    const trueQuality = window.economyEngine.computeTrueQuality(s, prod);
    const mkt = window.economyEngine.getActiveMarketingEffects(s);
    const lostParcels = s.deliveries.filter(d => d.status === "Colis perdu").length;

    return {
      companyName: s.companyName,
      sector: s.sector,
      productionMode: s.productionMode,
      day: s.day,
      cash: Number(s.cash.toFixed(2)),
      debt: s.debt,
      rating: s.rating,
      popularity: s.popularity,
      activeProduct: {
        name: prod.name,
        price: prod.price,
        unitCost: Number(unitCost.toFixed(2)),
        grossMarginPerUnit: Number((prod.price - unitCost).toFixed(2)),
        trueQualityPct: trueQuality,
        addonsCount: (prod.addons || []).filter(a => a.active !== false).length
      },
      todayStats: s.todayStats,
      taxesEnabled: Object.keys(s.taxes).filter(k => s.taxes[k]),
      activeAdsCount: s.activeAds.length,
      activePromoCode: mkt.bestPromo ? `${mkt.bestPromo.code} (-${mkt.bestPromo.discountPct}%)` : "Aucun",
      hiredStaff: s.hiredStaff,
      lostParcelsPending: lostParcels,
      recentReviews: s.reviews.slice(0, 4).map(r => `${r.stars}★: ${r.comment}`)
    };
  }

  async queryBusinessCopilot(question) {
    if (!this.careerState) return;
    const log = document.getElementById("copilot-chat-log");
    this.appendChatMsg(log, "user", question);
    const loadingEl = this.appendChatMsg(log, "bot", "NEXUS analyse tes chiffres...");

    const snap = this.buildCopilotSnapshot();
    try {
      const res = await window.multiApi.chatJSON(
        window.GAME_PROMPTS.askBusinessCopilot(snap, question),
        0.7
      );
      loadingEl.textContent = res.reply || "Analyse terminée.";
      if (res.stickyNote) {
        this.careerState.copilotNote = res.stickyNote;
        document.getElementById("copilot-sticky-note").textContent = res.stickyNote;
      }
      if (Array.isArray(res.suggestedAds) && res.suggestedAds.length > 0) {
        this.careerState.suggestedAds = res.suggestedAds;
        this.renderCopilotInlineAds(res.suggestedAds);
        this.renderMarketingTab();
      }
      window.storageAdapter.saveCareerState(this.careerState);
    } catch {
      const margin = snap.activeProduct.grossMarginPerUnit;
      const budgetTip = snap.cash < 250
        ? `Vu que tu as ${this.formatEuro(snap.cash)}, pars sur des affiches locales à 95 € avec un code promo -10% pour faire rentrer du cash vite.`
        : `Avec ${this.formatEuro(snap.cash)} en caisse, tu peux lancer une campagne TikTok à 260 € et ajouter une option garantie/protection pour monter ton panier moyen.`;
      loadingEl.textContent = `Ta marge brute actuelle est de ${this.formatEuro(margin)} par vente (fiabilité ${snap.activeProduct.trueQualityPct}%). ${budgetTip}`;
      this.renderCopilotInlineAds(this.careerState.suggestedAds || window.GAME_CONFIG.FALLBACK_AD_SUGGESTIONS);
    }
  }

  renderCopilotInlineAds(ads) {
    const container = document.getElementById("copilot-inline-ads");
    if (!ads || ads.length === 0) {
      container.innerHTML = "";
      return;
    }
    container.innerHTML = ads.slice(0, 2).map(ad => `
      <div class="item-row-card">
        <div>
          <strong>📢 ${ad.name}</strong> (${ad.cost} € • ${ad.durationDays}j)
          <p>${ad.pitch || `+${ad.popBoost}% pop • Trafic x${ad.salesMult}`}</p>
        </div>
        <button class="btn btn-primary btn-sm btn-quick-launch-ad" data-ad-id="${ad.id}">Lancer (${ad.cost} €)</button>
      </div>
    `).join("");

    container.querySelectorAll(".btn-quick-launch-ad").forEach(btn => {
      btn.addEventListener("click", () => {
        const ad = (this.careerState.suggestedAds || []).find(a => a.id === btn.dataset.adId);
        if (ad) this.launchAdCampaign(ad, "none");
      });
    });
  }

  launchAdCampaign(ad, promoId = "none") {
    const s = this.careerState;
    if (!ad || s.cash < ad.cost) {
      this.toast(`Trésorerie insuffisante (${ad?.cost || 0} € requis) !`);
      return;
    }
    const promo = window.GAME_CONFIG.PROMO_TIERS.find(p => p.id === promoId) || window.GAME_CONFIG.PROMO_TIERS[0];
    s.cash -= ad.cost;
    s.popularity = Math.min(100, s.popularity + (ad.popBoost || 8));
    s.activeAds.push({
      ...ad,
      promo: promo.discountPct > 0 ? promo : null,
      remainingDays: ad.durationDays || 5
    });
    const promoTxt = promo.discountPct > 0 ? ` + code ${promo.code} (-${promo.discountPct}%)` : "";
    this.addCompanyEvent(`Campagne lancée : ${ad.name}${promoTxt} (-${ad.cost} €).`);
    window.storageAdapter.saveCareerState(s);
    this.renderCareerAll();
    this.toast(`Campagne « ${ad.name} » active !`);
  }

  bindCareerDashboardEvents() {
    document.querySelectorAll(".btn-speed").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".btn-speed").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        this.clockSpeed = Number(btn.dataset.speed);
        if (this.clockSpeed === 0) this.stopClock();
        else this.startClock();
      });
    });

    // Décrocher appel entrant (avec le modèle produit enregistré et persistant !)
    document.getElementById("btn-answer-call").addEventListener("click", () => {
      document.getElementById("incoming-call-banner").classList.add("hidden");
      this.pendingCall = null;
      const prod = window.economyEngine.getActiveProduct(this.careerState);
      const mkt = window.economyEngine.getActiveMarketingEffects(this.careerState);
      if (mkt.bestPromo) {
        prod.activePromoCode = mkt.bestPromo.code;
        prod.activePromoPct = mkt.bestPromo.discountPct;
      } else {
        delete prod.activePromoCode;
        delete prod.activePromoPct;
      }

      this.launchCallSession({
        isCareer: true,
        product: prod, // Objet persistant exact !
        aiDiff: this.careerState.aiDifficulty
      });
    });

    document.getElementById("btn-ignore-call").addEventListener("click", () => {
      document.getElementById("incoming-call-banner").classList.add("hidden");
      this.pendingCall = null;
      this.careerState.popularity = Math.max(0, this.careerState.popularity - 1);
      this.addCompanyEvent("Appel client ignoré (-1% popularité).");
      this.updateCareerHud();
    });

    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
        document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById(btn.dataset.tab).classList.add("active");
        this.renderCareerAll();
      });
    });

    document.getElementById("btn-force-end-day").addEventListener("click", () => {
      this.stopClock();
      this.openEndOfDayModal();
    });

    // Copilote IA sur l'accueil Carrière
    document.querySelectorAll(".copilot-quick-q").forEach(btn => {
      btn.addEventListener("click", () => {
        this.queryBusinessCopilot(btn.dataset.q);
      });
    });

    document.getElementById("copilot-chat-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const inp = document.getElementById("copilot-input");
      const q = inp.value.trim();
      if (!q) return;
      inp.value = "";
      this.queryBusinessCopilot(q);
    });

    // Personnalisation complète du produit (Modèle Enregistré)
    document.getElementById("btn-save-product-edits").addEventListener("click", () => {
      const prod = window.economyEngine.getActiveProduct(this.careerState);
      const newName = document.getElementById("edit-prod-name").value.trim();
      const newDesc = document.getElementById("edit-prod-desc").value.trim();
      const newSpecs = document.getElementById("edit-prod-specs").value
        .split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      const newPrice = Math.max(1, Number(document.getElementById("career-price-input").value) || prod.price);

      if (newName) prod.name = newName;
      if (newDesc) prod.description = newDesc;
      if (newSpecs.length > 0) prod.specs = newSpecs;
      prod.price = newPrice;

      window.storageAdapter.saveCareerState(this.careerState);
      this.renderCareerAll();
      this.toast(`Modèle « ${prod.name} » sauvegardé !`);
    });

    // Ajouter une option supplémentaire (Add-on) manuellement
    document.getElementById("add-custom-addon-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const prod = window.economyEngine.getActiveProduct(this.careerState);
      const name = document.getElementById("new-addon-name").value.trim();
      const price = Math.max(1, Number(document.getElementById("new-addon-price").value) || 20);
      const unitCost = Math.max(0, Number(document.getElementById("new-addon-cost").value) || 5);
      if (!name) return;

      prod.addons = prod.addons || [];
      prod.addons.push({
        id: "addon_" + Date.now(),
        name,
        price,
        unitCost,
        qualityBonus: name.toLowerCase().includes("garantie") || name.toLowerCase().includes("coque") ? 10 : 5,
        active: true,
        desc: `Option supplémentaire ajoutée au catalogue (+${price} €).`
      });

      document.getElementById("new-addon-name").value = "";
      document.getElementById("new-addon-price").value = "";
      document.getElementById("new-addon-cost").value = "";
      window.storageAdapter.saveCareerState(this.careerState);
      this.renderProductionTab();
      this.toast(`Option « ${name} » ajoutée au produit !`);
    });

    // Suggestions d'options supplémentaires par l'IA
    document.getElementById("btn-ai-suggest-addons").addEventListener("click", async () => {
      const prod = window.economyEngine.getActiveProduct(this.careerState);
      this.toast("Génération d'options supplémentaires par l'IA...");
      try {
        const res = await window.multiApi.chatJSON(
          window.GAME_PROMPTS.generateTailoredAddons(prod, this.careerState.sector)
        );
        if (res && Array.isArray(res.addons)) {
          prod.addons = [...(prod.addons || []), ...res.addons.map((a, i) => ({
            ...a,
            id: "addon_ai_" + Date.now() + "_" + i,
            active: true
          }))];
          window.storageAdapter.saveCareerState(this.careerState);
          this.renderProductionTab();
          this.toast(`${res.addons.length} nouvelles options ajoutées !`);
        }
      } catch {
        this.toast("Ajoute une clé API ou crée ton option manuellement ci-dessous !");
      }
    });

    // Changement Contrat Fournisseur / Matériau
    document.getElementById("career-factory-select").addEventListener("change", (e) => {
      const res = window.economyEngine.switchFactoryContract(this.careerState, e.target.value);
      if (!res.ok) {
        this.toast(res.reason);
        this.renderProductionTab();
        return;
      }
      if (res.fee > 0) {
        this.addCompanyEvent(`Nouveau contrat signé : ${res.factory.name} (-${res.fee} € frais).`);
        this.toast(`Contrat signé (-${res.fee} €) !`);
      }
      window.storageAdapter.saveCareerState(this.careerState);
      this.renderCareerAll();
    });

    document.getElementById("career-material-select").addEventListener("change", (e) => {
      const prod = window.economyEngine.getActiveProduct(this.careerState);
      prod.materialId = e.target.value;
      window.storageAdapter.saveCareerState(this.careerState);
      this.renderCareerAll();
    });

    // Rafraîchir les campagnes pub IA selon la trésorerie
    document.getElementById("btn-refresh-ai-ads").addEventListener("click", async () => {
      this.toast("L'IA calcule de nouvelles campagnes adaptées à ta caisse...");
      const snap = this.buildCopilotSnapshot();
      try {
        const res = await window.multiApi.chatJSON(
          window.GAME_PROMPTS.askBusinessCopilot(snap, "Propose-moi 3 nouvelles campagnes publicitaires variées et adaptées à ma trésorerie actuelle.")
        );
        if (res && Array.isArray(res.suggestedAds) && res.suggestedAds.length > 0) {
          this.careerState.suggestedAds = res.suggestedAds;
          window.storageAdapter.saveCareerState(this.careerState);
          this.renderMarketingTab();
          this.toast("Nouvelles opportunités publicitaires générées !");
        }
      } catch {
        this.toast("Propositions standard conservées (ajoute une clé API pour la génération live).");
      }
    });

    // R&D Nouveau Produit
    document.getElementById("rnd-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (this.careerState.activeRnd) {
        this.toast("Une recherche R&D est déjà en cours !");
        return;
      }
      const inp = document.getElementById("rnd-idea-input");
      const idea = inp.value.trim();
      if (!idea) return;

      this.toast("Étude de faisabilité R&D par l'IA...");
      let project;
      try {
        project = await window.multiApi.chatJSON(
          window.GAME_PROMPTS.evaluateNewRndProduct(this.careerState.sector, this.careerState.cash, idea)
        );
      } catch {
        project = {
          name: idea,
          description: `Nouvelle gamme ${idea} développée par ${this.careerState.companyName}.`,
          researchCost: 750,
          researchDays: 3,
          suggestedPrice: 95,
          specs: ["Nouvelle génération R&D", "Performances optimisées"],
          flaw: "Aucun défaut majeur",
          technicalSheet: {
            niveau_sonore: "35 dB en fonctionnement",
            nettoyage_entretien: "Entretien simplifié",
            ecologie_certifications: "Norme CE",
            alimentation_autonomie: "Batterie longue durée",
            dimensions_poids: "Format standard",
            garantie_sav: "Garantie constructeur 2 ans"
          },
          addons: []
        };
      }

      if (this.careerState.cash < project.researchCost) {
        this.toast(`Fonds insuffisants (${project.researchCost} € requis).`);
        return;
      }

      this.careerState.cash -= project.researchCost;
      this.careerState.activeRnd = {
        ...project,
        daysLeft: project.researchDays || 3
      };
      inp.value = "";
      this.addCompanyEvent(`R&D lancée : ${project.name} (-${project.researchCost} €, ${project.researchDays} jours).`);
      window.storageAdapter.saveCareerState(this.careerState);
      this.renderCareerAll();
    });

    // Banque
    document.querySelectorAll(".btn-loan").forEach(btn => {
      btn.addEventListener("click", () => {
        const amount = Number(btn.dataset.amount);
        const maxLimit = window.economyEngine.getMaxLoanLimit(this.careerState);
        if (this.careerState.debt + amount > maxLimit) {
          this.toast(`Crédit refusé ! Plafond max : ${maxLimit} €.`);
          return;
        }
        const rate = window.economyEngine.getLoanInterestRate(this.careerState);
        this.careerState.cash += amount;
        this.careerState.debt += Math.round(amount * (1 + rate / 100));
        this.addCompanyEvent(`Crédit bancaire contracté : +${amount} € (taux ${rate}%).`);
        window.storageAdapter.saveCareerState(this.careerState);
        this.renderCareerAll();
      });
    });

    document.getElementById("btn-repay-loan").addEventListener("click", () => {
      if (this.careerState.debt <= 0) return;
      const pay = Math.min(1000, this.careerState.debt);
      if (this.careerState.cash < pay) {
        this.toast("Pas assez de trésorerie pour rembourser.");
        return;
      }
      this.careerState.cash -= pay;
      this.careerState.debt -= pay;
      this.addCompanyEvent(`Remboursement bancaire : -${pay} €.`);
      window.storageAdapter.saveCareerState(this.careerState);
      this.renderCareerAll();
    });

    document.getElementById("btn-next-day").addEventListener("click", () => {
      document.getElementById("modal-day-summary").classList.add("hidden");
      const maxLoan = window.economyEngine.getMaxLoanLimit(this.careerState);
      if (this.careerState.cash < 0 && this.careerState.debt >= maxLoan) {
        this.openGameOverModal();
        return;
      }

      this.careerState.day += 1;
      this.careerState.minutes = 8 * 60;
      this.careerState.todayStats = window.economyEngine.freshTodayStats();
      window.economyEngine.saveDaySnapshot(this.careerState);
      window.storageAdapter.saveCareerState(this.careerState);

      this.renderCareerAll();
      this.startClock();
    });

    document.getElementById("btn-rewind-time").addEventListener("click", () => {
      document.getElementById("modal-gameover").classList.add("hidden");
      this.careerState = window.economyEngine.rewindHalfTime(this.careerState);
      window.storageAdapter.saveCareerState(this.careerState);
      this.renderCareerAll();
      this.startClock();
      this.toast(`Temps rembobiné au Jour ${this.careerState.day} !`);
    });

    document.getElementById("btn-restart-zero").addEventListener("click", () => {
      document.getElementById("modal-gameover").classList.add("hidden");
      window.storageAdapter.clearCareerState();
      this.careerState = null;
      document.getElementById("btn-resume-career").classList.add("hidden");
      this.openCareerSetup();
    });
  }

  addCompanyEvent(text) {
    if (!this.careerState) return;
    const h = String(Math.floor(this.careerState.minutes / 60)).padStart(2, "0");
    const m = String(this.careerState.minutes % 60).padStart(2, "0");
    this.careerState.eventsLog.unshift({ time: `${h}:${m}`, text });
    if (this.careerState.eventsLog.length > 30) this.careerState.eventsLog.pop();
  }

  updateCareerHud() {
    const s = this.careerState;
    if (!s) return;
    document.getElementById("hud-day").textContent = s.day;
    const h = String(Math.floor(s.minutes / 60)).padStart(2, "0");
    const m = String(s.minutes % 60).padStart(2, "0");
    document.getElementById("hud-clock").textContent = `${h}:${m}`;

    const cashEl = document.getElementById("hud-cash");
    cashEl.textContent = this.formatEuro(s.cash);
    cashEl.style.color = s.cash < 0 ? "var(--danger)" : "var(--success)";

    document.getElementById("hud-rating").textContent = `${s.rating.toFixed(1)} ★`;
    document.getElementById("hud-popularity").textContent = `${s.popularity}%`;
  }

  renderCareerAll() {
    this.updateCareerHud();
    this.renderOverviewTab();
    this.renderProductionTab();
    this.renderRndTab();
    this.renderMarketingTab();
    this.renderReviewsTab();
  }

  renderOverviewTab() {
    const s = this.careerState;
    const prod = window.economyEngine.getActiveProduct(s);
    const unitCost = window.economyEngine.computeUnitCost(s, prod);
    const trueQ = window.economyEngine.computeTrueQuality(s, prod);
    const totalSales = s.todayStats.passiveSales + s.todayStats.callSales;
    const estCallsDay = (window.economyEngine.estimateCallProbPerTick(s) * 72).toFixed(1);

    document.getElementById("kpi-sales-today").textContent = `${totalSales} (${s.todayStats.callSales} appel)`;
    document.getElementById("kpi-passive-rate").textContent = `~${window.economyEngine.estimateDailyPassiveSales(s)} ventes/j • ~${estCallsDay} appels/j`;
    document.getElementById("kpi-revenue-today").textContent = this.formatEuro(s.todayStats.grossRevenue + s.todayStats.questBonuses);
    document.getElementById("kpi-net-est").textContent = `Coût prod : -${this.formatEuro(s.todayStats.cogsPaid)}`;
    document.getElementById("kpi-active-product").textContent = prod.name;
    document.getElementById("kpi-product-price").textContent = `Prix : ${prod.price} € | Fiabilité : ${trueQ}%`;
    document.getElementById("kpi-debt").textContent = this.formatEuro(s.debt);
    document.getElementById("kpi-daily-charges").textContent = `Coût unitaire : ${unitCost.toFixed(2)} €`;

    document.getElementById("copilot-sticky-note").textContent =
      s.copilotNote || "Pose-moi une question sur tes marges, tes avis ou ton budget pub !";

    // Livraisons multi-jours + bouton réexpédition si colis perdu
    const delFeed = document.getElementById("deliveries-feed");
    if (s.deliveries.length === 0) {
      delFeed.innerHTML = `<p class="empty-state">En attente des premières commandes...</p>`;
    } else {
      delFeed.innerHTML = s.deliveries.slice(0, 14).map(d => {
        const isLost = d.status === "Colis perdu";
        const isDelivered = d.status === "Livré" || d.status === "Accès activé";
        return `
          <div class="feed-item">
            <div>
              <strong>${d.buyer}</strong> — ${d.productName}
              <div class="helper-text">Jour ${d.createdDay} • ${this.formatEuro(d.amount)}</div>
            </div>
            <div class="inline-row" style="align-items:center;">
              <span class="delivery-status ${isLost ? "lost" : (isDelivered ? "delivered" : "transit")}">${d.status}</span>
              ${isLost ? `<button class="btn btn-danger btn-sm btn-resend-parcel" data-del-id="${d.id}">Renvoyer 2e colis</button>` : ""}
            </div>
          </div>
        `;
      }).join("");

      delFeed.querySelectorAll(".btn-resend-parcel").forEach(btn => {
        btn.addEventListener("click", () => {
          const res = window.economyEngine.resendLostDelivery(s, btn.dataset.delId);
          if (!res.ok) {
            this.toast(res.reason);
            return;
          }
          this.addCompanyEvent(`2e colis réexpédié à ${res.delivery.buyer} (-${res.cost} €).`);
          window.storageAdapter.saveCareerState(s);
          this.renderCareerAll();
          this.toast(`2e colis envoyé à ${res.delivery.buyer} (-${res.cost} €) !`);
        });
      });
    }

    const evLog = document.getElementById("company-events-log");
    evLog.innerHTML = s.eventsLog.slice(0, 15).map(e => `
      <div class="feed-item">
        <span><strong>[${e.time}]</strong> ${e.text}</span>
      </div>
    `).join("");
  }

  renderProductionTab() {
    const s = this.careerState;
    const prod = window.economyEngine.getActiveProduct(s);
    const trueQ = window.economyEngine.computeTrueQuality(s, prod);

    document.getElementById("prod-true-quality-badge").textContent = `Fiabilité réelle : ${trueQ}%`;
    document.getElementById("edit-prod-name").value = prod.name;
    document.getElementById("edit-prod-desc").value = prod.description;
    document.getElementById("edit-prod-specs").value = (prod.specs || []).join("\n");
    document.getElementById("career-price-input").value = prod.price;

    const unitCost = window.economyEngine.computeUnitCost(s, prod);
    document.getElementById("career-margin-summary").textContent =
      `Coût unitaire : ${this.formatEuro(unitCost)} | Marge brute : ${this.formatEuro(prod.price - unitCost)} | Qualité réelle : ${trueQ}%`;

    // Liste des options supplémentaires (Add-ons)
    const addonsEl = document.getElementById("product-addons-list");
    const addons = prod.addons || [];
    if (addons.length === 0) {
      addonsEl.innerHTML = `<p class="empty-state">Aucune option supplémentaire configurée.</p>`;
    } else {
      addonsEl.innerHTML = addons.map(a => `
        <div class="item-row-card">
          <div>
            <strong>${a.name}</strong> (+${this.formatEuro(a.price)} • Coût ${this.formatEuro(a.unitCost || 0)})
            <p>${a.desc || ""} • Fiabilité +${a.qualityBonus || 0}%</p>
          </div>
          <div class="inline-row">
            <button class="btn btn-secondary btn-sm btn-toggle-addon" data-addon-id="${a.id}">${a.active !== false ? "Actif" : "Inactif"}</button>
            <button class="btn btn-danger btn-sm btn-del-addon" data-addon-id="${a.id}">✕</button>
          </div>
        </div>
      `).join("");

      addonsEl.querySelectorAll(".btn-toggle-addon").forEach(btn => {
        btn.addEventListener("click", () => {
          const ad = prod.addons.find(x => x.id === btn.dataset.addonId);
          if (ad) ad.active = ad.active === false;
          window.storageAdapter.saveCareerState(s);
          this.renderProductionTab();
        });
      });

      addonsEl.querySelectorAll(".btn-del-addon").forEach(btn => {
        btn.addEventListener("click", () => {
          prod.addons = prod.addons.filter(x => x.id !== btn.dataset.addonId);
          window.storageAdapter.saveCareerState(s);
          this.renderProductionTab();
        });
      });
    }

    // Contrats Usines & Matériaux
    const curF = window.economyEngine.getSelectedFactory(s, prod);
    const remDays = s.activeContract ? s.activeContract.daysRemaining : 0;
    document.getElementById("active-contract-badge").innerHTML =
      `<strong>Contrat actif :</strong> ${curF.name} • Délai livraison : ${curF.deliveryDays || 0}j • ${remDays > 0 ? `Engagement restant : ${remDays}j` : "Sans engagement"}`;

    const fSel = document.getElementById("career-factory-select");
    fSel.innerHTML = s.factories.map(f =>
      `<option value="${f.id}" ${f.id === prod.factoryId ? "selected" : ""}>${f.name} (${f.unitCost}€/u • Qualité ${f.quality}% • Frais ${f.setupFee || 0}€)</option>`
    ).join("");
    document.getElementById("career-factory-info").textContent = curF.desc;

    const mSel = document.getElementById("career-material-select");
    mSel.innerHTML = s.materials.map(m =>
      `<option value="${m.id}" ${m.id === prod.materialId ? "selected" : ""}>${m.name} (+${m.extraCost}€/u • ${m.qualityMod >= 0 ? "+" : ""}${m.qualityMod}%)</option>`
    ).join("");
    const curM = window.economyEngine.getSelectedMaterial(s, prod);
    document.getElementById("career-material-info").textContent = curM.desc;

    // Fiche technique persistée
    const sheetEl = document.getElementById("persisted-tech-sheet");
    sheetEl.innerHTML = Object.entries(prod.technicalSheet || {})
      .map(([k, v]) => `<div>• <strong>${k.replace(/_/g, " ")} :</strong> ${v}</div>`)
      .join("");

    // Équipement affiché UNIQUEMENT si mode artisanal
    const eqContainer = document.getElementById("equipment-card-container");
    if (s.productionMode === "artisanal") {
      eqContainer.classList.remove("hidden");
      const eqList = document.getElementById("equipment-list");
      eqList.innerHTML = (s.equipment || []).map(eq => `
        <div class="item-row-card">
          <div>
            <strong>${eq.name}</strong>
            <p>${eq.desc}</p>
          </div>
          ${eq.owned
            ? `<span class="price-tag">Installé</span>`
            : `<button class="btn btn-primary btn-sm btn-buy-eq" data-eq-id="${eq.id}">Acheter (${eq.cost} €)</button>`}
        </div>
      `).join("");

      eqList.querySelectorAll(".btn-buy-eq").forEach(btn => {
        btn.addEventListener("click", () => {
          const eq = s.equipment.find(x => x.id === btn.dataset.eqId);
          if (!eq || s.cash < eq.cost) {
            this.toast("Trésorerie insuffisante pour cet équipement !");
            return;
          }
          s.cash -= eq.cost;
          eq.owned = true;
          this.addCompanyEvent(`Équipement d'atelier acheté : ${eq.name} (-${eq.cost} €).`);
          window.storageAdapter.saveCareerState(s);
          this.renderCareerAll();
        });
      });
    } else {
      eqContainer.classList.add("hidden");
    }
  }

  renderRndTab() {
    const s = this.careerState;
    const box = document.getElementById("rnd-active-box");
    if (s.activeRnd) {
      box.classList.remove("hidden");
      box.innerHTML = `
        <strong>Recherche en cours : ${s.activeRnd.name}</strong>
        <p class="helper-text">${s.activeRnd.description}</p>
        <div class="mt-8">Temps restant : <strong>${s.activeRnd.daysLeft} jour(s)</strong></div>
      `;
    } else {
      box.classList.add("hidden");
    }

    const list = document.getElementById("unlocked-products-list");
    list.innerHTML = s.products.map(p => `
      <div class="item-row-card">
        <div>
          <strong>${p.name}</strong> (${this.formatEuro(p.price)})
          <p>${p.description}</p>
        </div>
        ${p.id === s.activeProductId
          ? `<span class="price-tag">Produit Phare</span>`
          : `<button class="btn btn-secondary btn-sm btn-select-prod" data-prod-id="${p.id}">Activer</button>`}
      </div>
    `).join("");

    list.querySelectorAll(".btn-select-prod").forEach(btn => {
      btn.addEventListener("click", () => {
        s.activeProductId = btn.dataset.prodId;
        window.storageAdapter.saveCareerState(s);
        this.renderCareerAll();
      });
    });
  }

  renderMarketingTab() {
    const s = this.careerState;

    // Sélecteur code promo
    const promoSel = document.getElementById("ad-promo-select");
    const prevPromoVal = promoSel.value || "none";
    promoSel.innerHTML = window.GAME_CONFIG.PROMO_TIERS.map(p =>
      `<option value="${p.id}" ${p.id === prevPromoVal ? "selected" : ""}>${p.label}</option>`
    ).join("");

    // Campagnes actives
    const runningEl = document.getElementById("active-ads-running");
    if (s.activeAds.length > 0) {
      runningEl.innerHTML = s.activeAds.map(a => `
        <div class="item-row-card" style="border-color: var(--success);">
          <div>
            <strong>✅ ${a.name}</strong> (${a.remainingDays}j restants)
            <p>Trafic x${a.salesMult} ${a.promo ? `• Code ${a.promo.code} (-${a.promo.discountPct}%)` : ""}</p>
          </div>
          <span class="price-tag">En cours</span>
        </div>
      `).join("");
    } else {
      runningEl.innerHTML = "";
    }

    // Propositions IA dynamiques
    const adsEl = document.getElementById("ads-list");
    const suggestions = s.suggestedAds || window.GAME_CONFIG.FALLBACK_AD_SUGGESTIONS;
    adsEl.innerHTML = suggestions.map(ad => `
      <div class="item-row-card">
        <div>
          <strong>${ad.name}</strong> <small class="helper-text">(${ad.channel || "Pub"})</small>
          <p>${ad.pitch || `+${ad.popBoost}% pop • Trafic x${ad.salesMult} (${ad.durationDays}j)`}</p>
        </div>
        <button class="btn btn-primary btn-sm btn-buy-ad" data-ad-id="${ad.id}">${ad.cost} €</button>
      </div>
    `).join("");

    adsEl.querySelectorAll(".btn-buy-ad").forEach(btn => {
      btn.addEventListener("click", () => {
        const ad = suggestions.find(x => x.id === btn.dataset.adId);
        const chosenPromoId = document.getElementById("ad-promo-select").value;
        this.launchAdCampaign(ad, chosenPromoId);
      });
    });

    // Staff & Compétences
    const staffEl = document.getElementById("staff-list");
    staffEl.innerHTML = window.GAME_CONFIG.STAFF_OPTIONS.map(st => {
      const hired = s.hiredStaff.includes(st.id);
      return `
        <div class="item-row-card">
          <div>
            <strong>${st.name}</strong> (${st.dailySalary}€/j)
            <p>${st.desc}</p>
          </div>
          ${hired
            ? `<span class="price-tag">Actif</span>`
            : `<button class="btn btn-primary btn-sm btn-hire-staff" data-staff-id="${st.id}">${st.hireCost} €</button>`}
        </div>
      `;
    }).join("");

    staffEl.querySelectorAll(".btn-hire-staff").forEach(btn => {
      btn.addEventListener("click", () => {
        const st = window.GAME_CONFIG.STAFF_OPTIONS.find(x => x.id === btn.dataset.staffId);
        if (!st || s.cash < st.hireCost) {
          this.toast("Pas assez de cash !");
          return;
        }
        s.cash -= st.hireCost;
        s.hiredStaff.push(st.id);
        this.addCompanyEvent(`Recrutement / Formation : ${st.name} (-${st.hireCost} €).`);
        window.storageAdapter.saveCareerState(s);
        this.renderCareerAll();
      });
    });

    // Banque
    document.getElementById("bank-limit").textContent = this.formatEuro(window.economyEngine.getMaxLoanLimit(s));
    document.getElementById("bank-rate").textContent = `${window.economyEngine.getLoanInterestRate(s)}%`;
    document.getElementById("bank-current-debt").textContent = this.formatEuro(s.debt);
  }

  renderReviewsTab() {
    const s = this.careerState;
    document.getElementById("tab-reviews-count").textContent = s.reviews.length;
    document.getElementById("reviews-avg-big").textContent = `${s.rating.toFixed(1)} ★`;
    document.getElementById("reviews-total-count").textContent = `${s.reviews.length} avis`;

    const feed = document.getElementById("reviews-feed");
    if (s.reviews.length === 0) {
      feed.innerHTML = `<p class="empty-state">Aucun avis client pour le moment.</p>`;
      return;
    }

    feed.innerHTML = s.reviews.map(rev => `
      <div class="review-card">
        <div class="review-top">
          <div>
            <strong>${rev.author}</strong> • <small class="helper-text">${rev.productName}${rev.addonName ? ` + ${rev.addonName}` : ""} (Jour ${rev.dayPosted})</small>
            ${rev.updated ? `<span class="edited-badge">Avis mis à jour</span>` : ""}
          </div>
          <div class="review-stars">${"★".repeat(rev.stars)}${"☆".repeat(5 - rev.stars)}</div>
        </div>
        <p>${rev.comment}</p>
        ${rev.reply ? `<div class="review-reply"><strong>Réponse du PDG :</strong> ${rev.reply}</div>` : ""}
        <div class="review-actions">
          ${!rev.reply ? `<button class="btn btn-secondary btn-sm btn-reply-rev" data-rev-id="${rev.id}">Répondre au commentaire</button>` : ""}
          ${!rev.compensated && rev.stars <= 3
            ? `<button class="btn btn-success btn-sm btn-comp-rev" data-rev-id="${rev.id}">Geste commercial / Rembourser (40 €)</button>`
            : ""}
        </div>
      </div>
    `).join("");

    feed.querySelectorAll(".btn-reply-rev").forEach(btn => {
      btn.addEventListener("click", () => {
        const rev = s.reviews.find(r => r.id === btn.dataset.revId);
        if (!rev) return;
        const txt = prompt(`Ta réponse publique à ${rev.author} :`, "Merci pour votre retour, notre équipe qualité prend note !");
        if (txt && txt.trim()) {
          rev.reply = txt.trim();
          window.storageAdapter.saveCareerState(s);
          this.renderReviewsTab();
        }
      });
    });

    feed.querySelectorAll(".btn-comp-rev").forEach(btn => {
      btn.addEventListener("click", () => {
        const rev = s.reviews.find(r => r.id === btn.dataset.revId);
        if (!rev || s.cash < 40) {
          this.toast("Il faut 40 € de trésorerie pour un geste commercial.");
          return;
        }
        s.cash -= 40;
        rev.compensated = true;
        rev.stars = Math.min(5, rev.stars + 2);
        rev.reply = "Geste commercial & remboursement partiel envoyés par le service client.";
        window.economyEngine.recalculateRating(s);
        this.addCompanyEvent(`Geste commercial envoyé à ${rev.author} (-40 €) → Note remontée à ${rev.stars}★.`);
        window.storageAdapter.saveCareerState(s);
        this.renderCareerAll();
      });
    });
  }

  openEndOfDayModal() {
    const rec = window.economyEngine.closeDayAndComputeReceipt(
      this.careerState,
      (revObj, oldStars, prod) => this.enrichUpdatedReviewWithAI(revObj, oldStars, prod)
    );
    window.storageAdapter.saveCareerState(this.careerState);

    document.getElementById("summary-day-num").textContent = rec.day;
    const box = document.getElementById("day-receipt");
    box.innerHTML = `
      <div class="receipt-line"><span>Ventes passives (${rec.passiveSales}) + Appels (${rec.callSales})</span><span class="text-success">+${this.formatEuro(rec.grossRevenue)}</span></div>
      <div class="receipt-line"><span>Primes de quêtes</span><span class="text-success">+${this.formatEuro(rec.questBonuses)}</span></div>
      <div class="receipt-line"><span>Coûts de production &amp; transport déjà déduits</span><span>-${this.formatEuro(rec.cogsPaid)}</span></div>
      ${rec.tvaAmount > 0 ? `<div class="receipt-line"><span>TVA (20%)</span><span class="text-danger">-${this.formatEuro(rec.tvaAmount)}</span></div>` : ""}
      ${rec.urssafAmount > 0 ? `<div class="receipt-line"><span>Cotisations URSSAF (22%)</span><span class="text-danger">-${this.formatEuro(rec.urssafAmount)}</span></div>` : ""}
      ${rec.rentAmount > 0 ? `<div class="receipt-line"><span>Loyer &amp; Énergie</span><span class="text-danger">-${this.formatEuro(rec.rentAmount)}</span></div>` : ""}
      ${rec.rndAmortization > 0 ? `<div class="receipt-line"><span>Amortissement R&amp;D</span><span class="text-danger">-${this.formatEuro(rec.rndAmortization)}</span></div>` : ""}
      ${rec.staffSalaries > 0 ? `<div class="receipt-line"><span>Salaires Employés</span><span class="text-danger">-${this.formatEuro(rec.staffSalaries)}</span></div>` : ""}
      ${rec.loanInterest > 0 ? `<div class="receipt-line"><span>Intérêts bancaires</span><span class="text-danger">-${this.formatEuro(rec.loanInterest)}</span></div>` : ""}
      ${rec.macronTax > 0 ? `<div class="receipt-line"><span>${rec.macronLabel}</span><span class="text-danger">-${this.formatEuro(rec.macronTax)}</span></div>` : ""}
      <div class="receipt-line receipt-total"><span>Trésorerie finale</span><span class="${rec.newCash >= 0 ? "text-success" : "text-danger"}">${this.formatEuro(rec.newCash)}</span></div>
    `;

    const updEl = document.getElementById("day-review-updates");
    let notes = [];
    if (rec.rndFinishedName) notes.push(`Nouveau produit R&D débloqué : ${rec.rndFinishedName} !`);
    if (rec.lostCount > 0) notes.push(`⚠️ Alerte logistique : ${rec.lostCount} colis perdu(s) en transit ! Va dans Livraisons pour renvoyer un 2e colis.`);
    if (rec.autoRefundedCount > 0) notes.push(`💸 ${rec.autoRefundedCount} colis perdu(s) non réexpédié(s) ont été remboursés automatiquement (avis 1★).`);
    if (rec.reviewUpdates.length > 0) notes.push(...rec.reviewUpdates);
    updEl.innerHTML = notes.length
      ? `<div class="warning-box">${notes.map(n => `<div>• ${n}</div>`).join("")}</div>`
      : "";

    document.getElementById("modal-day-summary").classList.remove("hidden");
  }

  openGameOverModal() {
    const reached = this.careerState.day;
    const rewind = Math.max(1, Math.floor(reached / 2));
    document.getElementById("go-day-reached").textContent = `Jour ${reached}`;
    document.getElementById("go-rewind-day").textContent = `Jour ${rewind}`;
    document.getElementById("modal-gameover").classList.remove("hidden");
  }

  appendChatMsg(container, type, text) {
    const div = document.createElement("div");
    div.className = `msg ${type}`;
    div.textContent = text;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
    return div;
  }
}

window.addEventListener("DOMContentLoaded", () => {
  window.app = new TaxAndPitchApp();
});
