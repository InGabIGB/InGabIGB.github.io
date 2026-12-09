// Moteur économique strict (JS pur) : modèle produit persistant, contrats usines, livraisons multi-jours & colis perdus, promos, avis uniques

class EconomyEngine {
  createInitialCareerState(setupData) {
    const productionMode = setupData.productionMode || (setupData.isDigital ? "digital" : "factory");
    const factory = setupData.factories[0];
    const material = setupData.materials[0];
    const unitCost = factory.unitCost + material.extraCost;

    const firstProduct = {
      id: "prod_1",
      name: setupData.productName,
      description: setupData.productDesc,
      isDigital: productionMode === "digital" || !!setupData.isDigital,
      productionMode,
      price: setupData.suggestedPrice || Math.max(20, Math.round(unitCost * 2.5)),
      factoryId: factory.id,
      materialId: material.id,
      specs: setupData.specs || [
        "Conception optimisée pour un usage quotidien",
        "Prise en main rapide et intuitive",
        "Garantie constructeur incluse"
      ],
      flaw: setupData.flaw || "Sensible aux chocs violents sans protection renforcée",
      technicalSheet: setupData.technicalSheet || {
        niveau_sonore: productionMode === "digital" ? "0 dB (100% logiciel)" : "38 dB en fonctionnement standard",
        nettoyage_entretien: productionMode === "digital" ? "Mises à jour automatiques" : "Nettoyage simple au chiffon doux",
        ecologie_certifications: "Norme CE & conformité européenne",
        alimentation_autonomie: productionMode === "digital" ? "Cloud haute disponibilité" : "Batterie rechargeable USB-C (10h)",
        dimensions_poids: productionMode === "digital" ? "Téléchargement instantané" : "Format compact 24 x 16 cm • 720 g",
        garantie_sav: "Garantie légale 1 an"
      },
      addons: (setupData.addons || [
        { id: "addon_1", name: "Garantie Casse & Échange 2 ans", price: 25, unitCost: 4, qualityBonus: 8, active: true, desc: "Remplacement express en cas de casse." },
        { id: "addon_2", name: "Coque de Protection Renforcée", price: 29, unitCost: 8, qualityBonus: 12, active: true, desc: "Absorbe les chocs et prolonge la durée de vie." }
      ]).map(a => ({ ...a, active: a.active !== false })),
      active: true
    };

    const equipment = productionMode === "artisanal"
      ? (setupData.requiredEquipment || []).map(eq => ({ ...eq, owned: false }))
      : [];

    const state = {
      companyName: setupData.companyName || "Apex Industries",
      sector: setupData.sector || "Commerce Général",
      productionMode,
      aiDifficulty: setupData.aiDifficulty ?? 2,
      taxes: setupData.taxes || { tva: true, urssaf: true, rent: true, transport: true },
      day: 1,
      minutes: 8 * 60,
      cash: 2500,
      debt: 0,
      rating: 4.5,
      popularity: 25,
      factories: setupData.factories,
      activeContract: {
        factoryId: factory.id,
        daysRemaining: factory.contractDays || 0
      },
      materials: setupData.materials,
      equipment,
      products: [firstProduct],
      activeProductId: firstProduct.id,
      activeRnd: null,
      activeAds: [],
      suggestedAds: setupData.initialAds || window.GAME_CONFIG.FALLBACK_AD_SUGGESTIONS,
      copilotNote: setupData.advisorNote || "Surveille ta marge nette après TVA/URSSAF et demande-moi une analyse dès que tes premières ventes tombent.",
      hiredStaff: [],
      deliveries: [],
      reviews: [],
      eventsLog: [
        { time: "08:00", text: `Création de ${setupData.companyName || "l'entreprise"} (${setupData.sector}).` }
      ],
      todayStats: this.freshTodayStats(),
      snapshots: {}
    };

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

  // Garantit que le produit a toujours un modèle complet et persistant
  ensureProductModel(state, product = null) {
    const prod = product || this.getActiveProduct(state);
    if (!prod.specs) prod.specs = ["Conception fiable", "Utilisation intuitive"];
    if (!prod.addons) prod.addons = [];
    if (!prod.technicalSheet || typeof prod.technicalSheet !== "object") {
      prod.technicalSheet = {
        niveau_sonore: prod.isDigital ? "0 dB (logiciel)" : "38 dB en marche",
        nettoyage_entretien: prod.isDigital ? "Mises à jour auto" : "Chiffon microfibre",
        ecologie_certifications: "Norme CE standard",
        alimentation_autonomie: prod.isDigital ? "Accès en ligne" : "Batterie rechargeable USB-C",
        dimensions_poids: prod.isDigital ? "Format numérique" : "Format compact",
        garantie_sav: "Garantie constructeur 1 an"
      };
    }
    return prod;
  }

  getActiveProduct(state) {
    const prod = state.products.find(p => p.id === state.activeProductId) || state.products[0];
    return this.ensureProductModel(state, prod);
  }

  getSelectedFactory(state, product = null) {
    const prod = product || this.getActiveProduct(state);
    return state.factories.find(f => f.id === prod.factoryId) || state.factories[0];
  }

  getSelectedMaterial(state, product = null) {
    const prod = product || this.getActiveProduct(state);
    return state.materials.find(m => m.id === prod.materialId) || state.materials[0];
  }

  // Changer de fournisseur / contrat usine
  switchFactoryContract(state, newFactoryId) {
    const prod = this.getActiveProduct(state);
    if (prod.factoryId === newFactoryId) return { ok: true, fee: 0 };

    const newFactory = state.factories.find(f => f.id === newFactoryId);
    if (!newFactory) return { ok: false, reason: "Fournisseur introuvable." };

    const curContract = state.activeContract || { factoryId: prod.factoryId, daysRemaining: 0 };
    const breakFee = (curContract.factoryId !== newFactoryId && curContract.daysRemaining > 0)
      ? curContract.daysRemaining * 25
      : 0;
    const setupFee = newFactory.setupFee || 0;
    const totalFee = breakFee + setupFee;

    if (state.cash < totalFee) {
      return {
        ok: false,
        reason: `Fonds insuffisants (${totalFee} € requis : ${setupFee} € mise en place + ${breakFee} € rupture de contrat).`
      };
    }

    state.cash -= totalFee;
    prod.factoryId = newFactoryId;
    state.activeContract = {
      factoryId: newFactoryId,
      daysRemaining: newFactory.contractDays || 0
    };
    return { ok: true, fee: totalFee, breakFee, setupFee, factory: newFactory };
  }

  computeUnitCost(state, product = null) {
    const prod = product || this.getActiveProduct(state);
    const f = this.getSelectedFactory(state, prod);
    const m = this.getSelectedMaterial(state, prod);
    const transport = state.taxes.transport && !prod.isDigital ? 3.5 : 0;
    return f.unitCost + m.extraCost + transport;
  }

  // Fiabilité réelle équilibrée (jamais un robot à 17% qui explose en 3 jours sans raison)
  computeTrueQuality(state, product = null) {
    const prod = this.ensureProductModel(state, product || this.getActiveProduct(state));
    const f = this.getSelectedFactory(state, prod);
    const m = this.getSelectedMaterial(state, prod);

    const activeAddons = (prod.addons || []).filter(a => a.active !== false);
    const avgAddonQuality = activeAddons.length > 0
      ? Math.round(activeAddons.reduce((s, a) => s + (a.qualityBonus || 0), 0) / activeAddons.length * 0.5)
      : 0;

    const qaBonus = state.hiredStaff.includes("qa_engineer") ? 8 : 0;
    const missingEq = (state.productionMode === "artisanal")
      ? (state.equipment || []).filter(e => !e.owned).length
      : 0;
    const eqPenalty = Math.min(15, missingEq * 5);

    return Math.max(35, Math.min(99, f.quality + m.qualityMod + avgAddonQuality + qaBonus - eqPenalty));
  }

  // Calcule l'impact des pubs actives et codes promo actifs
  getActiveMarketingEffects(state) {
    let salesMult = 1.0;
    let callMult = 1.0;
    let bestPromo = null;

    (state.activeAds || []).forEach(ad => {
      salesMult *= (ad.salesMult || 1.2);
      callMult *= (ad.callMult || ad.salesMult || 1.2);
      if (ad.promo && ad.promo.discountPct > 0) {
        salesMult *= (ad.promo.salesMult || 1.15);
        callMult *= (ad.promo.callMult || 1.2);
        if (!bestPromo || ad.promo.discountPct > bestPromo.discountPct) {
          bestPromo = ad.promo;
        }
      }
    });

    if (state.taxes.ads_dep && (state.activeAds || []).length === 0) {
      salesMult *= 0.45;
      callMult *= 0.55;
    }

    return { salesMult, callMult, bestPromo };
  }

  // Élasticité prix : 20 € = gros volume d'appels et de ventes | 1000 € = rares appels et peu de ventes
  getPriceElasticityFactor(price) {
    const p = Math.max(8, Number(price) || 40);
    // À 20€ -> ~1.65 | À 60€ -> ~0.68 | À 160€ -> ~0.31 | À 1000€ -> ~0.07
    return Math.max(0.05, Math.min(2.6, Math.pow(36 / p, 0.82)));
  }

  estimateDailyPassiveSales(state) {
    const prod = this.getActiveProduct(state);
    const factory = this.getSelectedFactory(state, prod);
    const missingEq = (state.productionMode === "artisanal")
      ? (state.equipment || []).filter(e => !e.owned).length
      : 0;

    const priceFactor = this.getPriceElasticityFactor(prod.price);
    const ratingFactor = Math.pow(Math.max(1.2, state.rating) / 3.8, 1.45);
    const popFactor = 0.55 + (state.popularity / 50);
    const mkt = this.getActiveMarketingEffects(state);
    const staffMult = state.hiredStaff.includes("junior_sales") ? 1.25 : 1.0;
    const eqMult = missingEq > 0 ? 0.65 : 1.0;

    const raw = 15 * priceFactor * ratingFactor * popFactor * factory.trafficBonus * mkt.salesMult * staffMult * eqMult;
    return Math.min(factory.dailyCap, Math.max(1, Math.round(raw)));
  }

  // Probabilité d'appel entrant par tick (indexée sur le prix, la popularité et les promos)
  estimateCallProbPerTick(state) {
    const prod = this.getActiveProduct(state);
    const priceFactor = this.getPriceElasticityFactor(prod.price);
    const popFactor = 0.7 + (state.popularity / 65);
    const mkt = this.getActiveMarketingEffects(state);
    // Base ~0.042/tick (~3 appels/j sur 72 ticks) pour un produit à 36€
    const prob = 0.042 * priceFactor * popFactor * mkt.callMult;
    return Math.max(0.005, Math.min(0.14, prob));
  }

  recordSale(state, { isCallSale = false, questBonus = 0, liedDuringCall = false, clientName = null, acceptedAddon = null, onReviewCreated = null }) {
    const prod = this.getActiveProduct(state);
    const factory = this.getSelectedFactory(state, prod);
    const mkt = this.getActiveMarketingEffects(state);

    // Appliquer réduction si un code promo est actif (ou ~65% des clients utilisent le code promo actif)
    const usedPromo = mkt.bestPromo && (isCallSale || Math.random() < 0.7) ? mkt.bestPromo : null;
    const discountMult = usedPromo ? (1 - usedPromo.discountPct / 100) : 1.0;

    // Option supplémentaire (addon) vendue
    let chosenAddon = acceptedAddon || null;
    if (!chosenAddon && !isCallSale && prod.addons && prod.addons.length > 0 && Math.random() < 0.24) {
      const activeAddons = prod.addons.filter(a => a.active !== false);
      if (activeAddons.length > 0) {
        chosenAddon = activeAddons[Math.floor(Math.random() * activeAddons.length)];
      }
    }

    const baseEffectivePrice = Math.round(prod.price * discountMult * 100) / 100;
    const addonRevenue = chosenAddon ? Number(chosenAddon.price) : 0;
    const addonCost = chosenAddon ? Number(chosenAddon.unitCost || 0) : 0;

    const totalSaleRevenue = baseEffectivePrice + addonRevenue;
    const unitCost = this.computeUnitCost(state, prod) + addonCost;
    const trueQuality = Math.min(99, this.computeTrueQuality(state, prod) + (chosenAddon ? (chosenAddon.qualityBonus || 0) : 0));

    state.cash += totalSaleRevenue + questBonus - unitCost;
    state.todayStats.grossRevenue += totalSaleRevenue;
    state.todayStats.questBonuses += questBonus;
    state.todayStats.cogsPaid += unitCost;
    if (isCallSale) state.todayStats.callSales += 1;
    else state.todayStats.passiveSales += 1;

    // Livraison réaliste multi-jours (1 à 4 jours selon contrat usine)
    const buyer = clientName || this.randomFrenchName();
    const deliveryDays = prod.isDigital ? 0 : Math.max(1, factory.deliveryDays || 2);
    const deliveryObj = {
      id: "del_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      buyer,
      productName: chosenAddon ? `${prod.name} + ${chosenAddon.name}` : prod.name,
      amount: totalSaleRevenue,
      unitCost,
      daysRemaining: deliveryDays,
      lostDays: 0,
      status: prod.isDigital ? "Accès activé" : (deliveryDays === 1 ? "En transit (Demain)" : `En transit (${deliveryDays}j)`),
      createdDay: state.day
    };
    state.deliveries.unshift(deliveryObj);
    if (state.deliveries.length > 30) state.deliveries.pop();

    // Avis clients réaliste (~28% sur vente site, ~75% sur appel)
    const reviewChance = isCallSale ? 0.75 : 0.28;
    if (Math.random() < reviewChance) {
      const initialStars = liedDuringCall
        ? (state.aiDifficulty === 0 ? 5 : 4)
        : (trueQuality >= 74 ? 5 : trueQuality >= 55 ? 4 : 3);

      const expectedStars = this.computeDelayedStars(trueQuality, liedDuringCall, state.aiDifficulty, state.hiredStaff, !!chosenAddon);
      const revId = "rev_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);

      const revObj = {
        id: revId,
        author: buyer,
        productName: prod.name,
        addonName: chosenAddon ? chosenAddon.name : null,
        promoCode: usedPromo ? usedPromo.code : null,
        stars: initialStars,
        comment: this.generateVariedFallbackReview({
          product: prod,
          buyer,
          stars: initialStars,
          isCallSale,
          lied: liedDuringCall,
          chosenAddon,
          promoCode: usedPromo ? usedPromo.code : null
        }),
        dayPosted: state.day,
        updateOnDay: state.day + 2 + Math.floor(Math.random() * 2),
        targetStars: expectedStars,
        lied: liedDuringCall,
        updated: false,
        reply: null,
        compensated: false
      };

      state.reviews.unshift(revObj);
      if (state.reviews.length > 45) state.reviews.pop();
      this.recalculateRating(state);

      if (typeof onReviewCreated === "function") {
        onReviewCreated(revObj, { product: prod, buyer, stars: initialStars, isCallSale, lied: liedDuringCall, trueQuality, chosenAddon, promoCode: usedPromo ? usedPromo.code : null });
      }
    }

    return { totalSaleRevenue, unitCost, chosenAddon, usedPromo };
  }

  resendLostDelivery(state, deliveryId) {
    const del = state.deliveries.find(d => d.id === deliveryId);
    if (!del || del.status !== "Colis perdu") return { ok: false, reason: "Colis introuvable." };

    const resendCost = Math.max(5, Math.round(del.unitCost || this.computeUnitCost(state)));
    if (state.cash < resendCost) {
      return { ok: false, reason: `Trésorerie insuffisante (${resendCost} € requis pour réexpédier).` };
    }

    state.cash -= resendCost;
    state.todayStats.cogsPaid += resendCost;
    del.daysRemaining = 2;
    del.lostDays = 0;
    del.status = "Réexpédié (2j)";
    state.popularity = Math.min(100, state.popularity + 1);
    return { ok: true, cost: resendCost, delivery: del };
  }

  computeDelayedStars(trueQuality, lied, aiDifficulty, hiredStaff, hasProtectionAddon = false) {
    if (aiDifficulty === 0) return 4;
    let score = trueQuality + (hasProtectionAddon ? 8 : 0);
    if (lied) score -= (22 + aiDifficulty * 9);
    if (hiredStaff.includes("qa_engineer")) score += 8;

    if (score >= 80) return 5;
    if (score >= 63) return 4;
    if (score >= 48) return 3;
    if (score >= 34) return 2;
    return 1;
  }

  generateVariedFallbackReview({ product, buyer, stars, isCallSale, lied, chosenAddon, promoCode }) {
    const pName = product.name;
    const specHint = (product.specs && product.specs[0]) ? product.specs[0].toLowerCase() : "le design";
    const addonNote = chosenAddon ? ` J'ai pris l'option ${chosenAddon.name} avec, aucun regret.` : "";
    const promoNote = promoCode ? ` Avec le code ${promoCode}, le rapport qualité-prix est top.` : "";

    if (lied) {
      const liedPool = [
        `Le conseiller au téléphone m'a vendu du rêve sur ${pName}, j'espère que toutes les promesses vont tenir !`,
        `Convaincu par l'appel pour commander ${pName}, déballage correct mais je vais tester tout ce qu'on m'a promis.`,
        `Accueil téléphonique très persuasif pour ${pName}, hâte de vérifier si les performances annoncées sont vraies.`
      ];
      return liedPool[Math.floor(Math.random() * liedPool.length)];
    }

    if (stars >= 5) {
      const fivePool = [
        `Bluffé par ${pName} ! On sent tout de suite le sérieux sur ${specHint}.${addonNote}${promoNote}`,
        `Franchement top pour ${product.price} €, ${pName} répond exactement à mon besoin dès la première utilisation.${addonNote}`,
        `Super expérience avec ${pName}, finitions propres et fonctionnement nickel.${promoNote}`,
        `Je recommande ${pName} les yeux fermés, ça change vraiment le quotidien.${addonNote}`
      ];
      return fivePool[Math.floor(Math.random() * fivePool.length)];
    }

    if (stars === 4) {
      const fourPool = [
        `Très bon produit dans l'ensemble ce ${pName}, ${specHint} est un vrai plus.${promoNote}`,
        `Satisfait de mon achat de ${pName}. Fait bien le job pour le tarif demandé.${addonNote}`,
        `${pName} conforme à la fiche technique, bonne prise en main dès réception.${promoNote}`
      ];
      return fourPool[Math.floor(Math.random() * fourPool.length)];
    }

    const threePool = [
      `${pName} correct sans plus : ${specHint} marche bien mais la finition reste assez basique pour ${product.price} €.`,
      `Mitigé après réception de ${pName}, ça fonctionne mais j'attends de voir si ça tient sur plusieurs semaines.`,
      `Usage honnête pour ${pName}, même si certains plastiques font un peu entrée de gamme.`
    ];
    return threePool[Math.floor(Math.random() * threePool.length)];
  }

  generateUpdatedFallbackReview(newStars, oldStars, productName, lied) {
    if (newStars < oldStars) {
      if (lied) {
        return `[MISE À JOUR] Déception totale après 3 jours sur ${productName} : ce que le vendeur m'a raconté au téléphone était faux !`;
      }
      const downPool = [
        `[MISE À JOUR] Après quelques jours d'usage intensif, ${productName} montre déjà des signes de faiblesse sur les matériaux.`,
        `[MISE À JOUR] Dommage : ${productName} marchait bien au début mais une pièce a lâché au bout de 4 jours.`
      ];
      return downPool[Math.floor(Math.random() * downPool.length)];
    }
    return `[MISE À JOUR] Après plusieurs jours d'utilisation quotidienne, ${productName} tient super bien la route, je remonte ma note !`;
  }

  processDelayedReviews(state, onReviewUpdated = null) {
    const updates = [];
    const prod = this.getActiveProduct(state);
    state.reviews.forEach(rev => {
      if (!rev.updated && state.day >= rev.updateOnDay) {
        rev.updated = true;
        if (rev.targetStars !== rev.stars) {
          const old = rev.stars;
          rev.stars = rev.targetStars;
          rev.comment = this.generateUpdatedFallbackReview(rev.stars, old, rev.productName, rev.lied);
          updates.push(`${rev.author} a modifié son avis de ${old}★ à ${rev.stars}★ sur ${rev.productName}`);
          if (typeof onReviewUpdated === "function") {
            onReviewUpdated(rev, old, prod);
          }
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

  closeDayAndComputeReceipt(state, onReviewUpdated = null) {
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

    // Avancer durée des contrats fournisseurs & pubs
    if (state.activeContract && state.activeContract.daysRemaining > 0) {
      state.activeContract.daysRemaining -= 1;
    }

    state.activeAds = state.activeAds
      .map(ad => ({ ...ad, remainingDays: ad.remainingDays - 1 }))
      .filter(ad => ad.remainingDays > 0);

    if (state.hiredStaff.includes("cm")) {
      state.popularity = Math.min(100, state.popularity + 2);
    }

    // Progression réaliste des colis (multi-jours + rares colis perdus ~5%)
    let lostCount = 0;
    let autoRefundedCount = 0;
    state.deliveries.forEach(d => {
      if (d.status === "Colis perdu") {
        d.lostDays = (d.lostDays || 0) + 1;
        if (d.lostDays >= 2) {
          d.status = "Remboursé (Colis perdu)";
          state.cash -= d.amount;
          state.todayStats.refundsPaid += d.amount;
          autoRefundedCount += 1;
          state.reviews.unshift({
            id: "rev_lost_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
            author: d.buyer,
            productName: d.productName,
            stars: 1,
            comment: `Colis jamais reçu après plusieurs jours et aucune réexpédition du vendeur ! Remboursé mais très déçu.`,
            dayPosted: state.day,
            updateOnDay: state.day + 99,
            targetStars: 1,
            lied: false,
            updated: true,
            reply: null,
            compensated: false
          });
          this.recalculateRating(state);
        }
      } else if (d.status.startsWith("En transit") || d.status.startsWith("Réexpédié")) {
        // Rare chance (~5%) qu'un colis se perde en transit (pas sur un colis déjà réexpédié)
        if (!d.status.startsWith("Réexpédié") && Math.random() < 0.05) {
          d.status = "Colis perdu";
          d.lostDays = 0;
          lostCount += 1;
        } else {
          d.daysRemaining = Math.max(0, (d.daysRemaining || 1) - 1);
          if (d.daysRemaining <= 0) {
            d.status = "Livré";
          } else if (d.daysRemaining === 1) {
            d.status = "En transit (Demain)";
          } else {
            d.status = `En transit (${d.daysRemaining}j)`;
          }
        }
      }
    });

    let rndFinishedName = null;
    if (state.activeRnd) {
      state.activeRnd.daysLeft -= 1;
      if (state.activeRnd.daysLeft <= 0) {
        const newProd = {
          id: "prod_" + Date.now(),
          name: state.activeRnd.name,
          description: state.activeRnd.description,
          isDigital: state.productionMode === "digital",
          productionMode: state.productionMode,
          price: state.activeRnd.suggestedPrice,
          factoryId: state.factories[Math.min(1, state.factories.length - 1)].id,
          materialId: state.materials[Math.min(1, state.materials.length - 1)].id,
          specs: state.activeRnd.specs || ["Nouvelle génération R&D", "Performances améliorées"],
          flaw: state.activeRnd.flaw || "Aucun défaut majeur",
          technicalSheet: state.activeRnd.technicalSheet || {
            niveau_sonore: "35 dB en fonctionnement",
            nettoyage_entretien: "Entretien simplifié",
            ecologie_certifications: "Norme CE",
            alimentation_autonomie: "Autonomie optimisée",
            dimensions_poids: "Format standard",
            garantie_sav: "Garantie constructeur 2 ans"
          },
          addons: (state.activeRnd.addons || []).map(a => ({ ...a, active: true })),
          active: true
        };
        state.products.push(newProd);
        state.activeProductId = newProd.id;
        rndFinishedName = newProd.name;
        state.activeRnd = null;
      }
    }

    const reviewUpdates = this.processDelayedReviews(state, onReviewUpdated);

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
      rndFinishedName,
      lostCount,
      autoRefundedCount
    };
  }

  saveDaySnapshot(state) {
    const clone = JSON.parse(JSON.stringify(state));
    delete clone.snapshots;
    state.snapshots[state.day] = clone;
  }

  rewindHalfTime(state) {
    const targetDay = Math.max(1, Math.floor(state.day / 2));
    let bestDay = 1;
    Object.keys(state.snapshots).forEach(k => {
      const d = Number(k);
      if (d <= targetDay && d >= bestDay) bestDay = d;
    });

    const restored = JSON.parse(JSON.stringify(state.snapshots[bestDay]));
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
    const first = ["Lucas", "Emma", "Hugo", "Chloé", "Enzo", "Léa", "Maxime", "Manon", "Nathan", "Camille", "Théo", "Sarah", "Kylian", "Inès", "Yanis", "Clara"];
    const last = ["Martin", "Bernard", "Dubois", "Moreau", "Laurent", "Simon", "Michel", "Lefebvre", "Roux", "Fournier", "Mercier", "Blanc", "Garnier"];
    return `${first[Math.floor(Math.random() * first.length)]} ${last[Math.floor(Math.random() * last.length)]}`;
  }
}

window.economyEngine = new EconomyEngine();
