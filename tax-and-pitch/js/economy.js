// Moteur économique strict (JS pur) : taxes à la carte, ventes passives, livraisons, avis évolutifs J+2..J+5, banque & snapshots

class EconomyEngine {
  createInitialCareerState(setupData) {
    const factory = setupData.factories[0];
    const material = setupData.materials[0];
    const unitCost = factory.unitCost + material.extraCost;

    const firstProduct = {
      id: "prod_1",
      name: setupData.productName,
      description: setupData.productDesc,
      isDigital: !!setupData.isDigital,
      price: setupData.suggestedPrice || Math.max(15, unitCost * 2.5),
      factoryId: factory.id,
      materialId: material.id,
      quality: Math.max(10, Math.min(100, factory.quality + material.qualityMod)),
      active: true
    };

    const state = {
      companyName: setupData.companyName || "Mon Entreprise",
      sector: setupData.sector || "Commerce Général",
      aiDifficulty: setupData.aiDifficulty ?? 2,
      taxes: setupData.taxes || { tva: true, urssaf: true, rent: true, transport: true },
      day: 1,
      minutes: 8 * 60, // 08:00
      cash: 2500,
      debt: 0,
      rating: 4.5,
      popularity: 25,
      factories: setupData.factories,
      materials: setupData.materials,
      equipment: (setupData.requiredEquipment || []).map(eq => ({ ...eq, owned: false })),
      products: [firstProduct],
      activeProductId: firstProduct.id,
      activeRnd: null,
      activeAds: [],
      hiredStaff: [],
      deliveries: [],
      reviews: [],
      eventsLog: [
        { time: "08:00", text: `Création de ${setupData.companyName || "l'entreprise"} dans le secteur ${setupData.sector}.` }
      ],
      todayStats: this.freshTodayStats(),
      snapshots: {}
    };

    // Enregistrer le snapshot du Jour 1
    this.saveDaySnapshot(state);
    return state;
  }

  freshTodayStats() {
    return {
      passiveSales: 0,
      callSales: 0,
      grossRevenue: 0,
      questBonuses: 0,
      cogsPaid: 0,
      refundsPaid: 0
    };
  }

  buildProductTechnicalSheet(state, product = null) {
    const prod = product || this.getActiveProduct(state);
    const f = this.getSelectedFactory(state, prod);
    const m = this.getSelectedMaterial(state, prod);
    const q = this.computeTrueQuality(state, prod);
    const db = prod.isDigital ? "0 dB (produit 100% logiciel)" : `${Math.max(25, Math.round(58 - q * 0.25))} dB en usage standard`;
    return {
      usine_origine: f.name,
      materiaux_composants: m.name,
      fiabilite_reelle: `${q}%`,
      niveau_sonore: db,
      nettoyage_entretien: prod.isDigital ? "Mises à jour automatiques en ligne" : (q >= 70 ? "Surface traitée anti-traces, chiffon humide" : "Entretien manuel régulier requis"),
      ecologie_certifications: q >= 80 ? "Norme CE, matériaux recyclables à 75%" : "Norme CE standard",
      garantie_sav: q >= 75 ? "Garantie constructeur 2 ans" : "Garantie légale 1 an"
    };
  }

  getActiveProduct(state) {
    return state.products.find(p => p.id === state.activeProductId) || state.products[0];
  }

  getSelectedFactory(state, product = null) {
    const prod = product || this.getActiveProduct(state);
    return state.factories.find(f => f.id === prod.factoryId) || state.factories[0];
  }

  getSelectedMaterial(state, product = null) {
    const prod = product || this.getActiveProduct(state);
    return state.materials.find(m => m.id === prod.materialId) || state.materials[0];
  }

  computeUnitCost(state, product = null) {
    const prod = product || this.getActiveProduct(state);
    const f = this.getSelectedFactory(state, prod);
    const m = this.getSelectedMaterial(state, prod);
    const transport = state.taxes.transport && !prod.isDigital ? 3.5 : 0;
    return f.unitCost + m.extraCost + transport;
  }

  computeTrueQuality(state, product = null) {
    const prod = product || this.getActiveProduct(state);
    const f = this.getSelectedFactory(state, prod);
    const m = this.getSelectedMaterial(state, prod);
    const missingEq = state.equipment.filter(e => !e.owned).length;
    const penalty = missingEq * 12;
    return Math.max(5, Math.min(100, f.quality + m.qualityMod - penalty));
  }

  // Calcule la cadence de ventes passives par jour selon prix, note Klients.io, pub et usine
  estimateDailyPassiveSales(state) {
    const prod = this.getActiveProduct(state);
    const factory = this.getSelectedFactory(state, prod);
    const missingEq = state.equipment.filter(e => !e.owned).length;

    // Équilibrage : un produit pas cher (15€) se vend en volume, un produit cher (500€) en plus petite quantité
    const priceFactor = Math.max(0.18, Math.pow(35 / Math.max(8, prod.price), 0.72));
    const ratingFactor = Math.pow(Math.max(1, state.rating) / 3.8, 1.6);
    const popFactor = 0.5 + (state.popularity / 50);

    let adsMult = 1.0;
    state.activeAds.forEach(ad => { adsMult *= ad.salesMult; });
    if (state.taxes.ads_dep && state.activeAds.length === 0) {
      adsMult *= 0.35; // Malus dépendance pub
    }

    const staffMult = state.hiredStaff.includes("junior_sales") ? 1.25 : 1.0;
    const eqMult = missingEq > 0 ? 0.45 : 1.0;

    const raw = 14 * priceFactor * ratingFactor * popFactor * factory.trafficBonus * adsMult * staffMult * eqMult;
    return Math.min(factory.dailyCap, Math.max(1, Math.round(raw)));
  }

  recordSale(state, { isCallSale = false, questBonus = 0, liedDuringCall = false, clientName = null }) {
    const prod = this.getActiveProduct(state);
    const unitCost = this.computeUnitCost(state, prod);
    const trueQuality = this.computeTrueQuality(state, prod);

    state.cash += prod.price + questBonus - unitCost;
    state.todayStats.grossRevenue += prod.price;
    state.todayStats.questBonuses += questBonus;
    state.todayStats.cogsPaid += unitCost;
    if (isCallSale) state.todayStats.callSales += 1;
    else state.todayStats.passiveSales += 1;

    // Ajouter livraison en temps réel
    const buyer = clientName || this.randomFrenchName();
    state.deliveries.unshift({
      id: "del_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      buyer,
      productName: prod.name,
      amount: prod.price,
      status: prod.isDigital ? "Accès activé" : "En transit",
      createdDay: state.day
    });
    if (state.deliveries.length > 25) state.deliveries.pop();

    // Générer un avis Klients.io (initialement basé sur la hype/promesse, puis révisé à J+2..J+4 selon vraie qualité)
    if (isCallSale || Math.random() < 0.35) {
      const initialStars = liedDuringCall
        ? (state.aiDifficulty === 0 ? 5 : 4)
        : (trueQuality >= 70 ? 5 : trueQuality >= 45 ? 4 : 3);

      const expectedStars = this.computeDelayedStars(trueQuality, liedDuringCall, state.aiDifficulty, state.hiredStaff);

      state.reviews.unshift({
        id: "rev_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        author: buyer,
        productName: prod.name,
        stars: initialStars,
        comment: this.generateInitialReviewText(initialStars, prod.name, liedDuringCall),
        dayPosted: state.day,
        updateOnDay: state.day + 2 + Math.floor(Math.random() * 2),
        targetStars: expectedStars,
        lied: liedDuringCall,
        updated: false,
        reply: null,
        compensated: false
      });
      if (state.reviews.length > 40) state.reviews.pop();
      this.recalculateRating(state);
    }
  }

  computeDelayedStars(trueQuality, lied, aiDifficulty, hiredStaff) {
    if (aiDifficulty === 0) return 4; // Ultra dupe laisse 4★ même si l'objet est éclaté
    let score = trueQuality;
    if (lied) score -= (25 + aiDifficulty * 10);
    if (hiredStaff.includes("qa_engineer")) score += 12;

    if (score >= 82) return 5;
    if (score >= 62) return 4;
    if (score >= 42) return 3;
    if (score >= 24) return 2;
    return 1;
  }

  generateInitialReviewText(stars, productName, lied) {
    if (lied) {
      return `Reçu mon ${productName} ! Le vendeur m'a promis des miracles au téléphone, hâte de tester tout ça.`;
    }
    if (stars >= 5) return `Super achat pour ${productName}, livraison rapide et conforme à la description !`;
    if (stars === 4) return `${productName} correct dans l'ensemble, fait le job pour le prix.`;
    return `Un peu léger au déballage pour ${productName}, à voir sur la durée.`;
  }

  generateUpdatedReviewText(newStars, oldStars, productName, lied) {
    if (newStars < oldStars) {
      if (lied) {
        return `[MISE À JOUR] GROSSE ARNAQUE ! Le vendeur m'a menti au téléphone sur ${productName}, rien ne marche comme promis ! À fuir !`;
      }
      return `[MISE À JOUR] Déçu après quelques jours d'utilisation : les matériaux de ${productName} sont ultra fragiles, ça lâche déjà.`;
    }
    return `[MISE À JOUR] Finalement bluffé par la solidité de ${productName} après plusieurs jours, je remonte ma note !`;
  }

  processDelayedReviews(state) {
    const updates = [];
    state.reviews.forEach(rev => {
      if (!rev.updated && state.day >= rev.updateOnDay) {
        rev.updated = true;
        if (rev.targetStars !== rev.stars) {
          const old = rev.stars;
          rev.stars = rev.targetStars;
          rev.comment = this.generateUpdatedReviewText(rev.stars, old, rev.productName, rev.lied);
          updates.push(`${rev.author} a modifié son avis de ${old}★ à ${rev.stars}★ sur ${rev.productName}`);
        }
      }
    });
    if (updates.length > 0) this.recalculateRating(state);
    return updates;
  }

  recalculateRating(state) {
    if (state.reviews.length === 0) return;
    const sum = state.reviews.reduce((acc, r) => acc + r.stars, 0);
    state.rating = Number((sum / state.reviews.length).toFixed(1));
  }

  // Bilan financier de fin de journée (20h00)
  closeDayAndComputeReceipt(state) {
    const stats = state.todayStats;
    const totalRevenue = stats.grossRevenue + stats.questBonuses;

    const tvaAmount = state.taxes.tva ? stats.grossRevenue * 0.20 : 0;
    const urssafAmount = state.taxes.urssaf ? totalRevenue * 0.22 : 0;
    const rentAmount = state.taxes.rent ? 85 : 0;
    const rndAmortization = state.taxes.rnd ? 45 : 0;

    let staffSalaries = 0;
    state.hiredStaff.forEach(sId => {
      const st = window.GAME_CONFIG.STAFF_OPTIONS.find(x => x.id === sId);
      if (st) staffSalaries += st.dailySalary;
    });

    const loanInterest = state.debt > 0 ? Math.round(state.debt * 0.03) : 0;

    // Événement aléatoire "France à Macron"
    let macronTax = 0;
    let macronLabel = null;
    if (state.taxes.macron_events && Math.random() < 0.35) {
      const events = [
        { label: "Contribution CFE & Taxe Carbone", amount: 110 },
        { label: "Contrôle URSSAF & Régularisation", amount: 160 },
        { label: "Grève des transports (surcoût fret)", amount: 90 }
      ];
      const ev = events[Math.floor(Math.random() * events.length)];
      macronTax = ev.amount;
      macronLabel = ev.label;
    }

    const totalDeductions = tvaAmount + urssafAmount + rentAmount + rndAmortization + staffSalaries + loanInterest + macronTax;
    state.cash -= totalDeductions;

    // Faire avancer les pubs, livraisons, R&D et avis J+2..J+4
    state.activeAds = state.activeAds
      .map(ad => ({ ...ad, remainingDays: ad.remainingDays - 1 }))
      .filter(ad => ad.remainingDays > 0);

    if (state.hiredStaff.includes("cm")) {
      state.popularity = Math.min(100, state.popularity + 2);
    }

    state.deliveries.forEach(d => {
      if (d.status === "En transit") d.status = "Livré";
    });

    let rndFinishedName = null;
    if (state.activeRnd) {
      state.activeRnd.daysLeft -= 1;
      if (state.activeRnd.daysLeft <= 0) {
        const newProd = {
          id: "prod_" + Date.now(),
          name: state.activeRnd.name,
          description: state.activeRnd.description,
          isDigital: false,
          price: state.activeRnd.suggestedPrice,
          factoryId: state.factories[Math.min(2, state.factories.length - 1)].id,
          materialId: state.materials[Math.min(1, state.materials.length - 1)].id,
          quality: state.activeRnd.quality || 85,
          active: true
        };
        state.products.push(newProd);
        state.activeProductId = newProd.id;
        rndFinishedName = newProd.name;
        state.activeRnd = null;
      }
    }

    const reviewUpdates = this.processDelayedReviews(state);

    return {
      day: state.day,
      passiveSales: stats.passiveSales,
      callSales: stats.callSales,
      grossRevenue: stats.grossRevenue,
      questBonuses: stats.questBonuses,
      cogsPaid: stats.cogsPaid,
      tvaAmount,
      urssafAmount,
      rentAmount,
      rndAmortization,
      staffSalaries,
      loanInterest,
      macronTax,
      macronLabel,
      totalDeductions,
      newCash: state.cash,
      reviewUpdates,
      rndFinishedName
    };
  }

  saveDaySnapshot(state) {
    const clone = JSON.parse(JSON.stringify(state));
    delete clone.snapshots;
    state.snapshots[state.day] = clone;
  }

  // Rembobinage Temps ÷ 2 (ex: Jour 46 -> Jour 23)
  rewindHalfTime(state) {
    const targetDay = Math.max(1, Math.floor(state.day / 2));
    // Trouver le snapshot disponible le plus proche de targetDay
    let bestDay = 1;
    Object.keys(state.snapshots).forEach(k => {
      const d = Number(k);
      if (d <= targetDay && d >= bestDay) bestDay = d;
    });

    const restored = JSON.parse(JSON.stringify(state.snapshots[bestDay]));
    // Conserver les snapshots jusqu'à bestDay
    const keptSnapshots = {};
    Object.keys(state.snapshots).forEach(k => {
      if (Number(k) <= bestDay) keptSnapshots[k] = state.snapshots[k];
    });
    restored.snapshots = keptSnapshots;
    restored.day = bestDay;
    restored.minutes = 8 * 60;
    restored.todayStats = this.freshTodayStats();
    restored.eventsLog.unshift({
      time: "08:00",
      text: `⏪ Rembobinage temporel effectué ! Retour au Jour ${bestDay} pour éviter la faillite.`
    });
    return restored;
  }

  getMaxLoanLimit(state) {
    // Plafond de crédit indexé sur la note Klients.io
    const base = 3000;
    const mult = Math.max(0.2, state.rating / 4.0);
    return Math.round(base * mult);
  }

  getLoanInterestRate(state) {
    if (state.rating >= 4.2) return 4;
    if (state.rating >= 3.2) return 8;
    if (state.rating >= 2.2) return 15;
    return 25;
  }

  randomFrenchName() {
    const first = ["Lucas", "Emma", "Hugo", "Chloé", "Enzo", "Léa", "Maxime", "Manon", "Nathan", "Camille", "Théo", "Sarah"];
    const last = ["Martin", "Bernard", "Dubois", "Moreau", "Laurent", "Simon", "Michel", "Lefebvre", "Roux", "Fournier"];
    return `${first[Math.floor(Math.random() * first.length)]} ${last[Math.floor(Math.random() * last.length)]}`;
  }
}

window.economyEngine = new EconomyEngine();
