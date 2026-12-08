// Contrôleur Principal UI & Boucle de Jeu (Casual + Carrière + Modals)

class TaxAndPitchApp {
  constructor() {
    this.careerState = window.storageAdapter.loadCareerState();
    this.clockTimer = null;
    this.clockSpeed = 1; // 0 = pause, 1 = x1, 2 = x2
    this.pendingCall = null;
    this.activeCall = null;
    this.mentorHistory = [];
    this.pendingSetupConfig = null;

    this.init();
  }

  init() {
    this.bindGlobalEvents();
    this.refreshProfileUI();
    this.refreshApiBadge();
    this.renderSavedKeysList();

    if (this.careerState) {
      document.getElementById("btn-resume-career").classList.remove("hidden");
      document.getElementById("resume-day-num").textContent = this.careerState.day;
    }
  }

  // ==================== NAVIGATION & TOASTS ====================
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
    // Topbar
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

    // Fermeture modales
    document.querySelectorAll("[data-close-modal]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.getElementById(btn.dataset.closeModal).classList.add("hidden");
      });
    });

    // Import clés Groq en masse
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

    // Profil & Export/Import Crypté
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

    // Modes de jeu depuis le Menu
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

    // Setup Carrière & Mentor IA
    this.bindCareerSetupEvents();

    // Appel & Négociation
    this.bindCallEvents();

    // Dashboard Carrière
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

  // ==================== SETUP CARRIÈRE & MENTOR IA ====================
  openCareerSetup() {
    this.mentorHistory = [];
    this.pendingSetupConfig = null;
    document.getElementById("factory-selection-panel").classList.add("hidden");
    const log = document.getElementById("mentor-chat-log");
    log.innerHTML = "";
    this.appendChatMsg(log, "bot", "Salut PDG ! Dis-moi dans quel secteur tu veux te lancer (Électronique, Mode/Couture, Jeux Vidéo, Gadgets...) et quel produit ou service tu veux créer. Je m'occupe de calculer tes usines et matériaux.");
    this.showView("view-career-setup");
  }

  bindCareerSetupEvents() {
    // Presets de taxes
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

    // Secteurs rapides
    document.querySelectorAll(".sector-pick").forEach(btn => {
      btn.addEventListener("click", () => {
        const inp = document.getElementById("mentor-input");
        inp.value = `Je veux créer une entreprise dans le domaine : ${btn.dataset.sector}.`;
        inp.focus();
      });
    });

    // Config Express sans attendre
    document.getElementById("btn-quick-setup").addEventListener("click", () => {
      const fallbackCfg = {
        sector: "Électronique & Gadgets",
        productName: "Écouteurs Traducteurs Instantanés",
        productDesc: "Écouteurs sans fil traduisant 40 langues en temps réel sans abonnement.",
        isDigital: false,
        suggestedPrice: 79,
        factories: [
          { id: "f1", name: "Usine Low-Cost Shenzhen", unitCost: 9, dailyCap: 120, quality: 35, trafficBonus: 0.9, desc: "Ultra économique, grosse marge mais pannes fréquentes." },
          { id: "f2", name: "Atelier Assemblage Pologne", unitCost: 17, dailyCap: 80, quality: 62, trafficBonus: 1.0, desc: "Bon rapport qualité/prix européen." },
          { id: "f3", name: "Usine Électronique France", unitCost: 26, dailyCap: 60, quality: 82, trafficBonus: 1.25, desc: "Fabrication française, rassure énormément les clients." },
          { id: "f4", name: "Pôle High-Tech Grenoble", unitCost: 34, dailyCap: 90, quality: 92, trafficBonus: 1.35, desc: "Haute précision et faible taux de retour." },
          { id: "f5", name: "Manufacture Audio Prestige", unitCost: 45, dailyCap: 40, quality: 99, trafficBonus: 1.5, desc: "Excellence absolue, clients fans." }
        ],
        materials: [
          { id: "m1", name: "Plastique Recyclé Premier Prix", extraCost: 2, qualityMod: -15, desc: "Charnières fragiles après quelques jours." },
          { id: "m2", name: "Polymère Renforcé Standard", extraCost: 7, qualityMod: 5, desc: "Solide et agréable." },
          { id: "m3", name: "Titane & Silicone Médical Premium", extraCost: 15, qualityMod: 20, desc: "Finition luxe, booste les avis 5★." }
        ],
        requiredEquipment: [
          { id: "eq1", name: "Banc de Test Audio & Firmware", cost: 400, owned: false, desc: "Nécessaire pour garantir une production sans bugs." }
        ]
      };
      this.applyMentorConfig(fallbackCfg);
      const log = document.getElementById("mentor-chat-log");
      this.appendChatMsg(log, "bot", "Config Express chargée ! Choisis ton usine, tes matériaux et ton prix ci-dessous.");
    });

    // Chat avec Mentor IA
    document.getElementById("mentor-chat-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const inp = document.getElementById("mentor-input");
      const text = inp.value.trim();
      if (!text) return;
      inp.value = "";

      const log = document.getElementById("mentor-chat-log");
      this.appendChatMsg(log, "user", text);
      const loadingEl = this.appendChatMsg(log, "bot", "NEXUS analyse ton projet...");

      try {
        const res = await window.multiApi.chatJSON(window.GAME_PROMPTS.mentorSetupTurn(this.mentorHistory, text));
        loadingEl.textContent = res.reply;
        this.mentorHistory.push({ role: "user", content: text }, { role: "assistant", content: res.reply });

        if (res.ready && res.config) {
          this.applyMentorConfig(res.config);
        }
      } catch (err) {
        loadingEl.textContent = "Aucune clé API active ou limite atteinte. Clique sur « Config Express » en haut à droite ou ajoute tes clés Groq !";
      }
    });

    // Recalcul marge dynamique dans le panneau usine
    ["select-factory", "select-material", "input-sell-price"].forEach(id => {
      document.getElementById(id).addEventListener("change", () => this.updateSetupCostPreview());
      document.getElementById(id).addEventListener("input", () => this.updateSetupCostPreview());
    });

    // Lancer la Carrière
    document.getElementById("btn-launch-career").addEventListener("click", () => {
      if (!this.pendingSetupConfig) return;
      const taxes = {};
      document.querySelectorAll('#tax-checklist input[name="tax"]').forEach(cb => {
        taxes[cb.value] = cb.checked;
      });

      const fId = document.getElementById("select-factory").value;
      const mId = document.getElementById("select-material").value;
      const price = Math.max(1, Number(document.getElementById("input-sell-price").value) || 49);

      const setupData = {
        ...this.pendingSetupConfig,
        companyName: document.getElementById("company-name-input").value.trim() || "Apex Industries",
        aiDifficulty: Number(document.getElementById("career-ai-diff").value),
        taxes,
        suggestedPrice: price
      };

      this.careerState = window.economyEngine.createInitialCareerState(setupData);
      const prod = window.economyEngine.getActiveProduct(this.careerState);
      prod.factoryId = fId;
      prod.materialId = mId;
      prod.price = price;
      window.economyEngine.saveDaySnapshot(this.careerState);
      window.storageAdapter.saveCareerState(this.careerState);

      this.enterCareerDashboard();
    });
  }

  applyMentorConfig(cfg) {
    this.pendingSetupConfig = cfg;
    const panel = document.getElementById("factory-selection-panel");
    panel.classList.remove("hidden");

    const fSel = document.getElementById("select-factory");
    fSel.innerHTML = cfg.factories.map(f => `<option value="${f.id}">${f.name} (${f.unitCost}€/u • Qualité ${f.quality}%)</option>`).join("");

    const mSel = document.getElementById("select-material");
    mSel.innerHTML = cfg.materials.map(m => `<option value="${m.id}">${m.name} (+${m.extraCost}€/u)</option>`).join("");

    document.getElementById("input-sell-price").value = cfg.suggestedPrice || 49;

    const warn = document.getElementById("equipment-warning-box");
    if (cfg.requiredEquipment && cfg.requiredEquipment.length > 0) {
      warn.classList.remove("hidden");
      warn.textContent = `Matériel recommandé dans l'atelier : ${cfg.requiredEquipment.map(e => `${e.name} (${e.cost}€)`).join(", ")}.`;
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
    const sellPrice = Number(document.getElementById("input-sell-price").value) || 0;
    const margin = sellPrice - unitCost;

    document.getElementById("calc-unit-cost").textContent = this.formatEuro(unitCost);
    const mBox = document.getElementById("calc-unit-margin");
    mBox.textContent = (margin >= 0 ? "+" : "") + this.formatEuro(margin);
    mBox.className = "stat-box " + (margin >= 0 ? "positive" : "negative");
  }

  // ==================== APPELS & NÉGOCIATION (CASUAL & CARRIÈRE) ====================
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

    // Quête bonus aléatoire
    const qTpl = window.GAME_CONFIG.QUEST_TEMPLATES[
      Math.floor(Math.random() * window.GAME_CONFIG.QUEST_TEMPLATES.length)
    ];
    const questReward = isCareer
      ? Math.max(40, Math.round(qTpl.baseReward * (product.price < 35 ? 1.6 : 0.85)))
      : qTpl.baseReward;

    this.activeCall = {
      isCareer,
      casualOptions,
      product,
      aiDiff,
      profile,
      clientName: "Client",
      trust: 50,
      likes: [],
      dislikes: [],
      history: [],
      lied: false,
      quest: { ...qTpl, reward: questReward },
      questStatus: "pending"
    };

    // Garantir une fiche technique complète sur le produit
    this.ensureProductTechnicalSheet(product);

    // UI Setup
    document.getElementById("caller-avatar").textContent = profile.avatar;
    document.getElementById("spec-answers-list").innerHTML =
      `<div class="empty-item">Pose autant de questions que tu veux à la fiche constructeur ci-dessus.</div>`;
    document.getElementById("caller-badge").textContent = profile.label;
    document.getElementById("call-mode-pill").textContent = isCareer ? "Appel Carrière" : "Casual • 1 Client = 1 Objet";
    document.getElementById("btn-back-to-office").classList.toggle("hidden", !isCareer);

    const funcAdder = document.getElementById("custom-func-adder");
    funcAdder.classList.toggle("hidden", !(casualOptions && casualOptions.allowCustomFunc));

    this.renderCallProductCard();
    this.renderCallQuestCard();
    this.updateTrustBar(50);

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
      connecting.textContent = "Allô ? Bonjour, je vous appelle parce que j'ai un souci au quotidien et je cherche une solution fiable...";
      this.activeCall.clientName = "Marc Lefèvre";
      document.getElementById("caller-name").textContent = "Marc Lefèvre";
    }
  }

  ensureProductTechnicalSheet(product) {
    if (!product.technicalSheet || typeof product.technicalSheet !== "object") {
      product.technicalSheet = {
        niveau_sonore: "40 dB en fonctionnement standard (28 dB en mode silencieux)",
        nettoyage_entretien: "Nettoyage simple à l'eau tiède ou chiffon microfibre après usage",
        ecologie_certifications: "Norme CE, composants recyclables à 70%, faible consommation",
        alimentation_autonomie: "Batterie rechargeable USB-C (autonomie 8h) ou secteur",
        dimensions_poids: "Format compact (22 x 15 cm) pour 650 g",
        garantie_sav: "Garantie constructeur 2 ans"
      };
    }
  }

  async askProductTechnicalQuestion(question) {
    if (!this.activeCall) return;
    const list = document.getElementById("spec-answers-list");
    const empty = list.querySelector(".empty-item");
    if (empty) empty.remove();

    const item = document.createElement("div");
    item.className = "spec-answer-item";
    const qDiv = document.createElement("div");
    qDiv.className = "spec-q";
    qDiv.textContent = `Q : ${question}`;
    const aDiv = document.createElement("div");
    aDiv.className = "spec-a";
    aDiv.textContent = "Consultation de la fiche constructeur...";
    item.appendChild(qDiv);
    item.appendChild(aDiv);
    list.prepend(item);

    try {
      const res = await window.multiApi.chatJSON(
        window.GAME_PROMPTS.askProductSpec(this.activeCall.product, question),
        0.4
      );
      aDiv.textContent = res.answer || "Donnée confirmée sur la fiche.";
      if (res.specKey && res.specValue) {
        this.activeCall.product.technicalSheet[res.specKey] = res.specValue;
      }
    } catch {
      // Fallback intelligent sur la fiche technique locale si pas d'API ou rate limit
      const sheet = this.activeCall.product.technicalSheet || {};
      const qLow = question.toLowerCase();
      let fallback = "";
      if (qLow.includes("bruit") || qLow.includes("décibel") || qLow.includes("db") || qLow.includes("sonore")) {
        fallback = sheet.niveau_sonore;
      } else if (qLow.includes("nettoy") || qLow.includes("entretien") || qLow.includes("lave")) {
        fallback = sheet.nettoyage_entretien;
      } else if (qLow.includes("écolo") || qLow.includes("ecolo") || qLow.includes("certif") || qLow.includes("impact")) {
        fallback = sheet.ecologie_certifications;
      } else if (qLow.includes("autonom") || qLow.includes("batterie") || qLow.includes("consom")) {
        fallback = sheet.alimentation_autonomie;
      } else if (qLow.includes("taille") || qLow.includes("dimension") || qLow.includes("poids")) {
        fallback = sheet.dimensions_poids;
      } else if (qLow.includes("défaut") || qLow.includes("defaut") || qLow.includes("faible") || qLow.includes("limite")) {
        fallback = this.activeCall.product.flaw || "Aucun défaut majeur signalé.";
      } else {
        fallback = Object.values(sheet).slice(0, 2).join(" • ");
      }
      aDiv.textContent = fallback || "Conforme aux normes standard du constructeur.";
    }
  }

  renderCallProductCard() {
    const p = this.activeCall.product;
    document.getElementById("call-product-name").textContent = p.name;
    document.getElementById("call-product-price").textContent = this.formatEuro(p.price);
    document.getElementById("call-product-desc").textContent = p.description;
    document.getElementById("call-product-specs").innerHTML = (p.specs || [])
      .map(s => `<div>• ${s}</div>`)
      .join("");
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
    // Assistant Fiche Technique (Questions illimitées)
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

    // Ajouter une fonction custom en cours d'appel (Mode 1)
    document.getElementById("btn-apply-custom-func").addEventListener("click", () => {
      const inp = document.getElementById("ingame-custom-func");
      const val = inp.value.trim();
      if (!val || !this.activeCall) return;
      this.activeCall.product.specs = [...(this.activeCall.product.specs || []), `Fonction ajoutée : ${val}`];
      this.renderCallProductCard();
      inp.value = "";
      this.toast(`Fonction « ${val} » ajoutée au produit !`);
    });

    // Envoi d'un message pendant l'appel
    document.getElementById("call-chat-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!this.activeCall) return;
      const inp = document.getElementById("call-message-input");
      const msg = inp.value.trim();
      if (!msg) return;
      inp.value = "";

      const log = document.getElementById("call-chat-log");
      this.appendChatMsg(log, "user", msg);

      // Vérification anti-triche locale immédiate si le joueur envoie juste le mot-clé tout seul
      const qWord = this.activeCall.quest.word.toLowerCase();
      const cleanedMsg = msg.toLowerCase().replace(/[^a-zàâäéèêëîïôöùûüç-]/g, " ").trim();
      if (this.activeCall.questStatus === "pending" && cleanedMsg === qWord) {
        this.activeCall.questStatus = "failed";
        this.renderCallQuestCard();
        this.updateTrustBar(this.activeCall.trust - 35);
        this.appendChatMsg(log, "penalty", "SANCTION ANTI-TRICHE : Tu as balancé le mot-clé tout seul hors-contexte ! -35% de conviction et quête annulée.");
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

        if (res.lieDetected) this.activeCall.lied = true;

        if (this.activeCall.questStatus === "pending" && res.questState) {
          this.activeCall.questStatus = res.questState;
          this.renderCallQuestCard();
          if (res.questState === "failed") {
            this.appendChatMsg(log, "penalty", "Le client a trouvé ton placement de mot complètement forcé ! Quête annulée.");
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
        typingEl.textContent = "Hmm, je vois ce que vous voulez dire. Expliquez-moi en quoi ça vaut vraiment ce prix ?";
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
        this.toast("Appel mis en attente. Clique sur « Reprendre l'appel » quand tu es prêt.");
      }
    });
  }

  finishCall(success, reasonText) {
    const call = this.activeCall;
    this.activeCall = null;

    if (call.isCareer) {
      if (success) {
        const bonus = call.questStatus === "completed" ? call.quest.reward : 0;
        window.economyEngine.recordSale(this.careerState, {
          isCallSale: true,
          questBonus: bonus,
          liedDuringCall: call.lied,
          clientName: call.clientName
        });
        this.addCompanyEvent(`Vente au téléphone à ${call.clientName} (+${call.product.price}€${bonus ? ` + ${bonus}€ quête` : ""}).`);
        this.toast(`${reasonText} +${call.product.price + bonus} €`);
      } else {
        this.addCompanyEvent(`Appel raté avec ${call.clientName} (${reasonText}).`);
        this.toast(reasonText);
      }

      window.storageAdapter.saveCareerState(this.careerState);
      this.enterCareerDashboard();
    } else {
      // Modes Casual : 1 client = 1 objet -> on passe au suivant automatiquement !
      const bonus = success && call.questStatus === "completed" ? call.quest.reward : 0;
      this.toast(
        success
          ? `VENDU ! +${call.product.price + bonus} € — Passage au client et objet suivant...`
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

  // ==================== DASHBOARD CARRIÈRE & HORLOGE ACCÉLÉRÉE ====================
  enterCareerDashboard() {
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

      // Avance de 10 minutes virtuelles par tick
      this.careerState.minutes += 10;

      // Ventes passives probabilistes en arrière-plan
      const estDaily = window.economyEngine.estimateDailyPassiveSales(this.careerState);
      const ticksPerDay = 72; // 12h * 6 ticks/h
      const probSale = estDaily / ticksPerDay;
      if (Math.random() < probSale) {
        window.economyEngine.recordSale(this.careerState, { isCallSale: false });
      }

      // Déclenchement d'un appel client entrant (environ 2 à 3 appels par journée)
      if (!this.pendingCall && this.careerState.minutes < 19 * 60 && Math.random() < 0.045) {
        this.triggerIncomingCall();
      }

      // Fin de journée à 20:00 (1200 min)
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

  bindCareerDashboardEvents() {
    // Contrôle vitesse horloge
    document.querySelectorAll(".btn-speed").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".btn-speed").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        this.clockSpeed = Number(btn.dataset.speed);
        if (this.clockSpeed === 0) this.stopClock();
        else this.startClock();
      });
    });

    // Décrocher / Ignorer appel entrant
    document.getElementById("btn-answer-call").addEventListener("click", () => {
      document.getElementById("incoming-call-banner").classList.add("hidden");
      this.pendingCall = null;
      const prod = window.economyEngine.getActiveProduct(this.careerState);
      const q = window.economyEngine.computeTrueQuality(this.careerState, prod);
      this.launchCallSession({
        isCareer: true,
        product: {
          name: prod.name,
          price: prod.price,
          description: prod.description,
          specs: [
            `Usine : ${window.economyEngine.getSelectedFactory(this.careerState, prod).name}`,
            `Matériaux : ${window.economyEngine.getSelectedMaterial(this.careerState, prod).name}`,
            `Fiabilité réelle : ${q}%`
          ],
          flaw: q < 50 ? "Matériaux fragiles susceptibles de casser après quelques jours" : "Aucun défaut majeur",
          technicalSheet: window.economyEngine.buildProductTechnicalSheet(this.careerState, prod)
        },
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

    // Onglets Carrière
    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
        document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById(btn.dataset.tab).classList.add("active");
        this.renderCareerAll();
      });
    });

    // Terminer journée manuellement
    document.getElementById("btn-force-end-day").addEventListener("click", () => {
      this.stopClock();
      this.openEndOfDayModal();
    });

    // Changement Usine / Matériau / Prix
    document.getElementById("career-factory-select").addEventListener("change", (e) => {
      const prod = window.economyEngine.getActiveProduct(this.careerState);
      prod.factoryId = e.target.value;
      window.storageAdapter.saveCareerState(this.careerState);
      this.renderProductionTab();
      this.renderOverviewTab();
    });

    document.getElementById("career-material-select").addEventListener("change", (e) => {
      const prod = window.economyEngine.getActiveProduct(this.careerState);
      prod.materialId = e.target.value;
      window.storageAdapter.saveCareerState(this.careerState);
      this.renderProductionTab();
      this.renderOverviewTab();
    });

    document.getElementById("btn-update-price").addEventListener("click", () => {
      const val = Math.max(1, Number(document.getElementById("career-price-input").value) || 20);
      const prod = window.economyEngine.getActiveProduct(this.careerState);
      prod.price = val;
      window.storageAdapter.saveCareerState(this.careerState);
      this.renderProductionTab();
      this.renderOverviewTab();
      this.toast(`Prix mis à jour : ${this.formatEuro(val)}`);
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
          baseUnitCost: 22,
          suggestedPrice: 89,
          quality: 86,
          salonNote: "Prêt pour lancement commercial."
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

    // Banque : Emprunts & Remboursements
    document.querySelectorAll(".btn-loan").forEach(btn => {
      btn.addEventListener("click", () => {
        const amount = Number(btn.dataset.amount);
        const maxLimit = window.economyEngine.getMaxLoanLimit(this.careerState);
        if (this.careerState.debt + amount > maxLimit) {
          this.toast(`Crédit refusé ! Plafond max : ${maxLimit} € (améliore ta note Klients.io).`);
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

    // Passage au jour suivant depuis la modale bilan
    document.getElementById("btn-next-day").addEventListener("click", () => {
      document.getElementById("modal-day-summary").classList.add("hidden");

      // Vérifier condition de faillite (cash < 0 et plus de crédit dispo)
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

    // Game Over : Rembobiner (Temps ÷ 2) vs Recommencer à zéro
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
    const totalSales = s.todayStats.passiveSales + s.todayStats.callSales;

    document.getElementById("kpi-sales-today").textContent = `${totalSales} (${s.todayStats.callSales} appel)`;
    document.getElementById("kpi-passive-rate").textContent = `Cadence estimée : ~${window.economyEngine.estimateDailyPassiveSales(s)} ventes/j`;
    document.getElementById("kpi-revenue-today").textContent = this.formatEuro(s.todayStats.grossRevenue + s.todayStats.questBonuses);
    document.getElementById("kpi-net-est").textContent = `Coût prod payé : -${this.formatEuro(s.todayStats.cogsPaid)}`;
    document.getElementById("kpi-active-product").textContent = prod.name;
    document.getElementById("kpi-product-price").textContent = `Prix : ${prod.price} € | Coût : ${unitCost.toFixed(2)} €`;
    document.getElementById("kpi-debt").textContent = this.formatEuro(s.debt);
    document.getElementById("kpi-daily-charges").textContent = `Loyer : ${s.taxes.rent ? "85 €" : "0 €"}/j`;

    // Livraisons temps réel
    const delFeed = document.getElementById("deliveries-feed");
    if (s.deliveries.length === 0) {
      delFeed.innerHTML = `<p class="empty-state">En attente des premières commandes...</p>`;
    } else {
      delFeed.innerHTML = s.deliveries.slice(0, 12).map(d => `
        <div class="feed-item">
          <div>
            <strong>${d.buyer}</strong> — ${d.productName}
            <div class="helper-text">Jour ${d.createdDay} • ${this.formatEuro(d.amount)}</div>
          </div>
          <span class="delivery-status ${d.status === "Livré" || d.status === "Accès activé" ? "delivered" : "transit"}">${d.status}</span>
        </div>
      `).join("");
    }

    // Journal d'événements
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

    const fSel = document.getElementById("career-factory-select");
    fSel.innerHTML = s.factories.map(f => `<option value="${f.id}" ${f.id === prod.factoryId ? "selected" : ""}>${f.name} (${f.unitCost}€/u • Qualité ${f.quality}%)</option>`).join("");
    const curF = window.economyEngine.getSelectedFactory(s, prod);
    document.getElementById("career-factory-info").textContent = curF.desc;

    const mSel = document.getElementById("career-material-select");
    mSel.innerHTML = s.materials.map(m => `<option value="${m.id}" ${m.id === prod.materialId ? "selected" : ""}>${m.name} (+${m.extraCost}€/u)</option>`).join("");
    const curM = window.economyEngine.getSelectedMaterial(s, prod);
    document.getElementById("career-material-info").textContent = curM.desc;

    document.getElementById("career-price-input").value = prod.price;
    const unitCost = window.economyEngine.computeUnitCost(s, prod);
    const trueQ = window.economyEngine.computeTrueQuality(s, prod);
    document.getElementById("career-margin-summary").textContent =
      `Coût unitaire total : ${this.formatEuro(unitCost)} | Marge unitaire : ${this.formatEuro(prod.price - unitCost)} | Qualité réelle : ${trueQ}%`;

    // Équipements prérequis
    const eqList = document.getElementById("equipment-list");
    if (s.equipment.length === 0) {
      eqList.innerHTML = `<p class="empty-state">Aucun équipement supplémentaire requis pour cette activité.</p>`;
    } else {
      eqList.innerHTML = s.equipment.map(eq => `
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
          this.addCompanyEvent(`Équipement acheté : ${eq.name} (-${eq.cost} €).`);
          window.storageAdapter.saveCareerState(s);
          this.renderCareerAll();
        });
      });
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
    // Publicités
    const adsEl = document.getElementById("ads-list");
    adsEl.innerHTML = window.GAME_CONFIG.AD_CAMPAIGNS.map(ad => {
      const running = s.activeAds.find(a => a.id === ad.id);
      return `
        <div class="item-row-card">
          <div>
            <strong>${ad.name}</strong>
            <p>+${ad.popBoost}% pop • Trafic x${ad.salesMult} (${ad.durationDays}j)</p>
          </div>
          ${running
            ? `<span class="price-tag">Actif (${running.remainingDays}j)</span>`
            : `<button class="btn btn-primary btn-sm btn-buy-ad" data-ad-id="${ad.id}">${ad.cost} €</button>`}
        </div>
      `;
    }).join("");

    adsEl.querySelectorAll(".btn-buy-ad").forEach(btn => {
      btn.addEventListener("click", () => {
        const ad = window.GAME_CONFIG.AD_CAMPAIGNS.find(x => x.id === btn.dataset.adId);
        if (!ad || s.cash < ad.cost) {
          this.toast("Trésorerie insuffisante pour cette campagne !");
          return;
        }
        s.cash -= ad.cost;
        s.popularity = Math.min(100, s.popularity + ad.popBoost);
        s.activeAds.push({ ...ad, remainingDays: ad.durationDays });
        this.addCompanyEvent(`Campagne lancée : ${ad.name} (-${ad.cost} €).`);
        window.storageAdapter.saveCareerState(s);
        this.renderCareerAll();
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
            <strong>${rev.author}</strong> • <small class="helper-text">${rev.productName} (Jour ${rev.dayPosted})</small>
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
    const rec = window.economyEngine.closeDayAndComputeReceipt(this.careerState);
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
