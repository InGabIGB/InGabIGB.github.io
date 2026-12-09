// Prompts système stricts : Génération parallèle au démarrage, Copilote Business IA, Fiche Technique persistante, Avis personnalisés & Client en appel

window.GAME_PROMPTS = {
  generateCasualProduct(isWtf, customName = "", customFunc = "") {
    if (customName) {
      return [
        {
          role: "system",
          content: `Tu es un générateur de fiches produits pour un jeu de vente. Réponds UNIQUEMENT en JSON valide sans texte autour.
Format exact:
{
  "name": "Nom du produit",
  "price": 45,
  "description": "Description courte et claire en 2 phrases.",
  "specs": ["Caractéristique 1", "Caractéristique 2", "Caractéristique 3"],
  "flaw": "Un petit défaut réaliste de l'objet",
  "technicalSheet": {
    "niveau_sonore": "Valeur exacte chiffrée en dB + comparaison concrète (ex: 40 dB en mode normal, 26 dB en mode nuit)",
    "nettoyage_entretien": "Mécanisme précis de nettoyage et fréquence d'entretien",
    "ecologie_certifications": "Certifications réelles/crédibles, matériaux et impact écologique honnête",
    "alimentation_autonomie": "Batterie ou secteur, consommation en Watts et autonomie",
    "dimensions_poids": "Dimensions exactes et poids",
    "garantie_sav": "Durée de garantie et réparabilité"
  }
}`
        },
        {
          role: "user",
          content: `Génère la fiche technique complète pour cet objet : "${customName}"${customFunc ? ` avec la fonction spéciale : "${customFunc}"` : ""}. Prix réaliste en euros et chiffres techniques crédibles.`
        }
      ];
    }

    return [
      {
        role: "system",
        content: `Tu es un générateur de produits pour un jeu de négociation commerciale.
${isWtf
  ? "Génère un objet complètement absurde, WTF et drôle (ex: parapluie en papier buvard, grille-pain Wi-Fi sans résistance, brouillard à croissants autonomes)."
  : "Génère un objet du quotidien cohérent, réaliste et vendable (ex: parapluie tempête compact, lampe de bureau LED, sac à dos antivol, gourde isotherme, casque audio)."}
Réponds UNIQUEMENT en JSON valide:
{
  "name": "Nom du produit",
  "price": 39,
  "description": "Description en 2 phrases.",
  "specs": ["Spec 1", "Spec 2", "Spec 3"],
  "flaw": "Petit point faible technique réaliste du produit",
  "technicalSheet": {
    "niveau_sonore": "Valeur exacte chiffrée en dB + comparaison concrète (ex: 40 dB en fonctionnement, 25 dB en veille)",
    "nettoyage_entretien": "Mécanisme précis de nettoyage et entretien",
    "ecologie_certifications": "Certifications réelles/crédibles, matériaux et bilan carbone honnête",
    "alimentation_autonomie": "Alimentation, consommation et autonomie",
    "dimensions_poids": "Dimensions exactes et poids",
    "garantie_sav": "Durée de garantie et disponibilité des pièces"
  }
}`
      },
      {
        role: "user",
        content: "Génère un nouveau produit maintenant avec sa fiche technique chiffrée."
      }
    ];
  },

  // ==================== 3 REQUÊTES IA PARALLÈLES À LA CRÉATION D'ENTREPRISE ====================
  parallelSetupProduct(companyName, sector, productionMode, pitch) {
    return [
      {
        role: "system",
        content: `Tu es un directeur produit IA. Génère le produit principal sur-mesure pour "${companyName}" (secteur: ${sector}, mode: ${productionMode}).
Inclus une fiche technique officielle détaillée et 3 options supplémentaires (add-ons vendables en plus au client : ex garantie casse, coque carbone, accessoire pro, module bonus).
Réponds UNIQUEMENT en JSON valide :
{
  "sector": "Secteur précis",
  "productName": "Nom précis et vendeur du produit",
  "productDesc": "Description commerciale claire en 2 phrases",
  "isDigital": ${productionMode === "digital" ? "true" : "false"},
  "suggestedPrice": 79,
  "specs": ["Caractéristique clé 1", "Caractéristique clé 2", "Caractéristique clé 3"],
  "flaw": "Petit point faible réaliste du modèle de base",
  "technicalSheet": {
    "niveau_sonore": "Valeur chiffrée précise (ex: 38 dB en marche)",
    "nettoyage_entretien": "Entretien précis",
    "ecologie_certifications": "Normes CE / certifications réalistes",
    "alimentation_autonomie": "Batterie / secteur / autonomie exacte",
    "dimensions_poids": "Dimensions et poids précis",
    "garantie_sav": "Garantie constructeur de base (ex: 1 an pièces et main-d'œuvre)"
  },
  "addons": [
    { "id": "addon_1", "name": "Garantie Casse & Remplacement 2 ans", "price": 25, "unitCost": 4, "qualityBonus": 8, "desc": "Couvre la casse accidentelle pendant 24 mois." },
    { "id": "addon_2", "name": "Pack Protection Renforcée / Carbone", "price": 30, "unitCost": 9, "qualityBonus": 12, "desc": "Coque haute résistance contre les chocs et l'usure." },
    { "id": "addon_3", "name": "Module Extension Pro", "price": 45, "unitCost": 14, "qualityBonus": 5, "desc": "Fonctionnalité avancée très appréciée des clients exigeants." }
  ]
}`
      },
      {
        role: "user",
        content: `Projet du fondateur : "${pitch}". Adapte chaque champ et chaque option supplémentaire spécifiquement à ce produit.`
      }
    ];
  },

  parallelSetupSupply(sector, productionMode, pitch) {
    const isArtisanal = productionMode === "artisanal";
    const isDigital = productionMode === "digital";
    return [
      {
        role: "system",
        content: `Tu es un directeur des opérations & achats IA. Génère les contrats fournisseurs/production et matériaux pour un business dans le secteur "${sector}" (mode: ${productionMode}).
RÈGLES STRICTES :
1. "factories" contient exactement 5 contrats fournisseurs/production progressifs. La qualité de base ("quality") doit être RÉALISTE entre 55 et 97 (JAMAIS 15% ou 30%, même en entrée de gamme un produit fonctionnel a au moins 55-60% de fiabilité de base).
2. Chaque contrat indique "contractDays" (durée d'engagement en jours : 0 pour sans engagement, 4 à 10 pour les contrats sérieux), "setupFee" (frais de mise en place en €), et "deliveryDays" (délai de livraison client : ${isDigital ? "0" : "1 à 4"} jours).
3. "requiredEquipment" : ${isArtisanal
  ? "Génère 2 à 3 équipements d'atelier indispensables car le joueur fabrique lui-même de façon artisanale."
  : "DOIT ÊTRE UN TABLEAU VIDE [] car le joueur ne fabrique pas à la main chez lui."}

Réponds UNIQUEMENT en JSON valide :
{
  "factories": [
    { "id": "f1", "name": "Contrat Découverte Éco", "unitCost": 10, "dailyCap": 110, "quality": 58, "trafficBonus": 0.95, "contractDays": 0, "setupFee": 0, "deliveryDays": ${isDigital ? 0 : 4}, "desc": "Sans engagement, livraison 4j, marge élevée mais finition basique." },
    { "id": "f2", "name": "Contrat Partenaire Régional (5j)", "unitCost": 16, "dailyCap": 85, "quality": 70, "trafficBonus": 1.05, "contractDays": 5, "setupFee": 120, "deliveryDays": ${isDigital ? 0 : 3}, "desc": "Engagement 5 jours, bon équilibre coût/fiabilité, livraison 3j." },
    { "id": "f3", "name": "Contrat Manufacture France (7j)", "unitCost": 24, "dailyCap": 65, "quality": 83, "trafficBonus": 1.2, "contractDays": 7, "setupFee": 250, "deliveryDays": ${isDigital ? 0 : 2}, "desc": "Engagement 7 jours, fabrication locale fiable, livraison 2j." },
    { "id": "f4", "name": "Contrat Pôle Certifié ISO (10j)", "unitCost": 32, "dailyCap": 95, "quality": 91, "trafficBonus": 1.32, "contractDays": 10, "setupFee": 450, "deliveryDays": ${isDigital ? 0 : 2}, "desc": "Haute capacité et contrôle qualité strict." },
    { "id": "f5", "name": "Contrat Excellence Sur-Mesure (12j)", "unitCost": 42, "dailyCap": 45, "quality": 97, "trafficBonus": 1.45, "contractDays": 12, "setupFee": 700, "deliveryDays": ${isDigital ? 0 : 1}, "desc": "Livraison express 24h et fiabilité quasi parfaite." }
  ],
  "materials": [
    { "id": "m1", "name": "Composants Éco", "extraCost": 2, "qualityMod": -8, "desc": "Réduit le coût mais diminue un peu la durée de vie." },
    { "id": "m2", "name": "Composants Standard Certifiés", "extraCost": 6, "qualityMod": 4, "desc": "Fiable et durable pour un usage quotidien." },
    { "id": "m3", "name": "Matériaux Haute Endurance Pro", "extraCost": 14, "qualityMod": 14, "desc": "Finition premium, renforce fortement la satisfaction client." }
  ],
  "requiredEquipment": ${isArtisanal ? '[{"id":"eq1","name":"Établi & Outillage Spécialisé","cost":320,"owned":false,"desc":"Indispensable pour assembler tes propres unités en atelier."}]' : "[]"}
}`
      },
      {
        role: "user",
        content: `Génère la chaîne de production et les contrats pour : "${pitch}".`
      }
    ];
  },

  parallelSetupAdvisor(companyName, sector, productionMode, pitch) {
    return [
      {
        role: "system",
        content: `Tu es NEXUS, le Copilote Stratégique IA intégré au tableau de bord de "${companyName}" (secteur: ${sector}, mode: ${productionMode}).
Le joueur démarre avec 2 500 € de trésorerie.
Génère :
1. Une note de conseil courte et percutante ("advisorNote") pour guider ses premiers pas.
2. 3 opportunités de campagnes publicitaires sur-mesure ("initialAds") réalistes pour ce produit et adaptées à différents budgets (du petit budget ~90 € au budget moyen ~500 €).

Réponds UNIQUEMENT en JSON valide :
{
  "advisorNote": "Note stratégique courte (2 phrases max) adaptée au projet du joueur.",
  "initialAds": [
    {
      "id": "ad_1",
      "name": "Nom de la campagne petit budget",
      "channel": "Canal",
      "cost": 95,
      "durationDays": 6,
      "popBoost": 7,
      "salesMult": 1.25,
      "callMult": 1.2,
      "pitch": "Pourquoi cette pub est pertinente maintenant."
    },
    {
      "id": "ad_2",
      "name": "Nom de la campagne budget moyen",
      "channel": "Canal",
      "cost": 260,
      "durationDays": 5,
      "popBoost": 15,
      "salesMult": 1.55,
      "callMult": 1.45,
      "pitch": "Impact attendu sur les appels et ventes."
    },
    {
      "id": "ad_3",
      "name": "Nom de la campagne croissance",
      "channel": "Canal",
      "cost": 520,
      "durationDays": 7,
      "popBoost": 24,
      "salesMult": 1.95,
      "callMult": 1.7,
      "pitch": "Accélération forte de la notoriété."
    }
  ]
}`
      },
      {
        role: "user",
        content: `Prépare la stratégie initiale pour : "${pitch}".`
      }
    ];
  },

  // ==================== COPILOTE IA SUR LE MENU CARRIÈRE ====================
  askBusinessCopilot(snapshot, userQuestion) {
    return [
      {
        role: "system",
        content: `Tu es NEXUS, le Copilote Business IA intégré directement sur l'écran principal de l'entreprise "${snapshot.companyName}".
Tu as accès aux chiffres réels de l'entreprise :
${JSON.stringify(snapshot, null, 2)}

RÈGLES :
1. Réponds de façon concrète, directe, tutoyante et chiffrée en analysant ses vrais chiffres (marge nette après taxes, avis Klients.io, colis perdus, prix vs volume d'appels, trésorerie disponible).
2. Si le joueur te demande des idées de pub ou comment booster ses ventes/appels, génère 2 à 3 propositions de campagnes publicitaires ("suggestedAds") CALIBRÉES À SA TRÉSORERIE ACTUELLE (${snapshot.cash} €) — par exemple s'il a peu d'argent, propose des affiches en ville à 70-100 € ou un micro-post avant un gros créateur TikTok !
3. Mets à jour "stickyNote" avec un conseil flash d'une phrase basé sur la situation actuelle.

Réponds UNIQUEMENT en JSON valide :
{
  "reply": "Ton analyse détaillée et tes recommandations actionnables (4 à 6 phrases max, claires et percutantes).",
  "stickyNote": "Conseil flash 1 phrase affiché sur le post-it du tableau de bord.",
  "suggestedAds": [
    {
      "id": "ad_dyn_1",
      "name": "Nom précis de l'action pub",
      "channel": "Canal",
      "cost": 110,
      "durationDays": 5,
      "popBoost": 8,
      "salesMult": 1.3,
      "callMult": 1.25,
      "pitch": "Justification selon la trésorerie actuelle."
    }
  ]
}`
      },
      {
        role: "user",
        content: userQuestion
      }
    ];
  },

  generateTailoredAddons(product, sector) {
    return [
      {
        role: "system",
        content: `Tu es un chef de produit IA dans le secteur "${sector}".
Produit actuel : "${product.name}" (${product.price} €) — ${product.description}.
Options déjà existantes : ${(product.addons || []).map(a => a.name).join(", ") || "aucune"}.
Propose 3 nouvelles options supplémentaires / garanties / accessoires (add-ons) pertinents que le joueur peut vendre en plus du produit (ex: garantie casse, coque carbone, accessoire spécialisé, pack batterie, extension logicielle).
Réponds UNIQUEMENT en JSON valide :
{
  "addons": [
    { "id": "addon_x1", "name": "Nom de l'option 1", "price": 25, "unitCost": 5, "qualityBonus": 8, "desc": "Bénéfice concret pour le client." },
    { "id": "addon_x2", "name": "Nom de l'option 2", "price": 35, "unitCost": 10, "qualityBonus": 12, "desc": "Bénéfice concret pour le client." },
    { "id": "addon_x3", "name": "Nom de l'option 3", "price": 49, "unitCost": 15, "qualityBonus": 6, "desc": "Bénéfice concret pour le client." }
  ]
}`
      },
      {
        role: "user",
        content: "Propose 3 options supplémentaires originales et rentables."
      }
    ];
  },

  // ==================== AVIS CLIENTS PERSONNALISÉS ====================
  generateCustomerReview({ product, buyer, stars, isCallSale, lied, trueQuality, chosenAddon, promoCode }) {
    return [
      {
        role: "system",
        content: `Tu génères un avis client réaliste sur la plateforme Klients.io (façon Trustpilot / Amazon).
Produit acheté : "${product.name}" (${product.price} €) — ${product.description}.
Client : ${buyer}.
Note attribuée : ${stars}/5 étoiles.
Acheté suite à un appel téléphonique : ${isCallSale ? "Oui" : "Non (commande directe sur le site)"}.
Le vendeur a menti au téléphone : ${lied ? "Oui" : "Non"}.
Option supplémentaire achetée : ${chosenAddon ? chosenAddon.name : "Aucune"}.
Code promo utilisé : ${promoCode || "Aucun"}.
Fiabilité réelle constatée : ${trueQuality}%.

RÈGLES :
- Écris 1 à 2 phrases naturelles, variées, humaines et SPÉCIFIQUES à ce produit (mentionne un détail concret de son usage, du prix, de l'option choisie ou de la livraison).
- Ne répète JAMAIS des formules génériques robotiques.

Réponds UNIQUEMENT en JSON valide :
{
  "comment": "Texte unique et naturel de l'avis client."
}`
      },
      {
        role: "user",
        content: "Rédige cet avis client."
      }
    ];
  },

  generateUpdatedReview({ product, buyer, oldStars, newStars, lied, trueQuality, hasProtectionAddon }) {
    return [
      {
        role: "system",
        content: `Un client (${buyer}) met à jour son avis Klients.io 3 jours après avoir reçu "${product.name}" (${product.description}).
Ancienne note : ${oldStars}★ -> Nouvelle note : ${newStars}★.
Mensonge du vendeur au téléphone : ${lied ? "Oui" : "Non"}.
Fiabilité réelle du produit : ${trueQuality}%.
Option protection/garantie prise : ${hasProtectionAddon ? "Oui" : "Non"}.

Rédige une mise à jour courte, réaliste et spécifique à l'usage réel du produit après quelques jours (2 phrases max).
Réponds UNIQUEMENT en JSON valide :
{
  "comment": "[MISE À JOUR] Texte personnalisé de retour après plusieurs jours d'utilisation."
}`
      },
      {
        role: "user",
        content: "Génère la mise à jour de l'avis."
      }
    ];
  },

  // ==================== APPEL TÉLÉPHONIQUE (SANS FUITE D'USINE INTERNE) ====================
  initCallClient(product, clientProfile, aiDiffLevel) {
    const diff = window.GAME_CONFIG.AI_DIFFICULTIES[aiDiffLevel] || window.GAME_CONFIG.AI_DIFFICULTIES[2];
    const addonsInfo = (product.addons || []).filter(a => a.active !== false)
      .map(a => `${a.name} (+${a.price} €) : ${a.desc}`).join(" | ");

    return [
      {
        role: "system",
        content: `Tu joues le rôle d'un client au téléphone dans un jeu de vente.
Profil client : ${clientProfile.label} (${clientProfile.tone}).
Difficulté IA : ${diff.name}. ${diff.promptRule}
Produit vendu : "${product.name}" (${product.price} €) — ${product.description}.
Caractéristiques publiques : ${(product.specs || []).join(", ")}.
Fiche technique officielle enregistrée : ${JSON.stringify(product.technicalSheet || {})}.
Options supplémentaires disponibles au catalogue : ${addonsInfo || "Aucune"}.
${product.activePromoCode ? `Le client appelle grâce à une pub avec le code promo "${product.activePromoCode}" (-${product.activePromoPct}%).` : ""}

IMPORTANT : Tu n'as AUCUNE information secrète sur l'usine de fabrication interne du vendeur. Tu juges uniquement sur ce qui est annoncé, la cohérence de la fiche technique, le prix et les arguments du vendeur.

Tu décroches ou appelles le vendeur en exposant un problème concret ou un besoin du quotidien.
Réponds UNIQUEMENT en JSON valide:
{
  "clientName": "Prénom Nom réaliste",
  "openingMessage": "Ta première phrase au téléphone (naturelle, orale, exposant ton besoin)",
  "initialLikes": ["Un premier indice positif subtil sur ce que tu cherches"],
  "initialDislikes": ["Un premier frein ou ce qui t'inquiète"]
}`
      },
      {
        role: "user",
        content: "Démarre l'appel téléphonique."
      }
    ];
  },

  askProductSpec(product, question) {
    return [
      {
        role: "system",
        content: `Tu es la notice constructeur officielle (Fiche Technique enregistrée) du produit "${product.name}" (${product.price} €).
Description : ${product.description}
Specs publiques : ${(product.specs || []).join(" | ")}
Options catalogue : ${(product.addons || []).map(a => `${a.name} (+${a.price}€)`).join(" | ") || "Aucune"}
Fiche technique déjà enregistrée :
${JSON.stringify(product.technicalSheet || {}, null, 2)}

Le vendeur consulte sa fiche technique pendant l'appel.
RÈGLES :
1. Si l'info existe déjà dans la fiche enregistrée, donne EXACTEMENT les mêmes chiffres (cohérence totale).
2. Sinon, complète la fiche avec une valeur chiffrée réaliste et cohérente.
3. Réponds en 1 à 2 phrases max, prêtes à être lues au client.

Réponds UNIQUEMENT en JSON valide :
{
  "answer": "Réponse technique précise et chiffrée.",
  "specKey": "cle_technique_en_snake_case",
  "specValue": "Valeur officielle à sauvegarder définitivement sur le modèle produit"
}`
      },
      {
        role: "user",
        content: question
      }
    ];
  },

  negotiateTurn({ product, clientName, clientProfile, aiDiffLevel, trust, likes, dislikes, quest, questStatus, history, userMessage }) {
    const diff = window.GAME_CONFIG.AI_DIFFICULTIES[aiDiffLevel] || window.GAME_CONFIG.AI_DIFFICULTIES[2];
    const activeAddons = (product.addons || []).filter(a => a.active !== false);
    const addonsText = activeAddons.length
      ? activeAddons.map(a => `[id="${a.id}"] ${a.name} (+${a.price} €) : ${a.desc}`).join("\n")
      : "Aucune option supplémentaire configurée.";

    const questRule = quest && questStatus === "pending"
      ? `QUÊTE BONUS ACTIVE : Le joueur doit placer naturellement le mot "${quest.word}" dans une phrase cohérente et utile à la vente.
INTERDICTION ABSOLUE : Ne prononce JAMAIS le mot "${quest.word}" toi-même tant que le vendeur ne l'a pas utilisé.
RÈGLE ANTI-TRICHE : Si le joueur écrit juste "${quest.word}" tout seul ou hors-sujet, mets "questState": "failed", "trustDelta": -35 et recadre-le. Si bien intégré dans un vrai argument, mets "questState": "completed". Sinon "questState": "pending".`
      : "Aucune quête en cours.";

    return [
      {
        role: "system",
        content: `Tu es ${clientName}, client au téléphone (${clientProfile.label} : ${clientProfile.tone}).
Difficulté : ${diff.name}. ${diff.promptRule}
Produit proposé : "${product.name}" à ${product.price} € (${product.description}).
Caractéristiques publiques : ${(product.specs || []).join(" | ")}
FICHE TECHNIQUE OFFICIELLE DU MODÈLE (ta seule référence de vérité) :
${JSON.stringify(product.technicalSheet || {}, null, 2)}

OPTIONS SUPPLÉMENTAIRES DISPONIBLES AU CATALOGUE :
${addonsText}

Jauge de conviction actuelle : ${trust}/100 (seuil d'achat : ${diff.buyThreshold}/100).
Mémoire de tes préférences :
- Tu aimes (+) : ${likes.join(" | ") || "rien encore"}
- Tu détestes (-) : ${dislikes.join(" | ") || "rien encore"}

${questRule}

RÈGLES DE NÉGOCIATION & COHÉRENCE :
1. COHÉRENCE AVEC LA FICHE : Si le vendeur cite les vrais chiffres de la fiche technique ou une option du catalogue, valide ("trustDelta": +8 à +15, "lieDetected": false).
2. INVENTION CRÉDIBLE HORS-FICHE : Si le vendeur ajoute un détail plausible qui ne contredit pas la fiche enregistrée, accepte-le ("trustDelta": +4 à +9, "lieDetected": false).
3. CONTRADICTION DIRECTE AVEC LA FICHE : Uniquement si le vendeur contredit explicitement un chiffre écrit dans la fiche technique officielle ci-dessus (sauf en Ultra Dupe), recadre-le ("lieDetected": true, "trustDelta": -18 à -28).
4. OPTIONS SUPPLÉMENTAIRES (ADD-ONS) : Si le vendeur te propose une des options supplémentaires du catalogue (garantie, coque carbone, module...) et que ça répond à ton besoin/budget, tu peux l'accepter en mettant son id exact dans "acceptedAddonId" (ex: "addon_1"), sinon null !
5. Si la conviction après delta atteint >= ${diff.buyThreshold} et que le vendeur a répondu à tes questions, passe à "decision": "buy". Si <= 0, "decision": "hangup". Sinon "continue".

Réponds UNIQUEMENT en JSON valide :
{
  "reply": "Ta réponse orale naturelle au téléphone (2 à 4 phrases max)",
  "trustDelta": 8,
  "newLike": null,
  "newDislike": null,
  "acceptedAddonId": null,
  "questState": "pending",
  "lieDetected": false,
  "decision": "continue"
}`
      },
      ...history,
      {
        role: "user",
        content: userMessage
      }
    ];
  },

  evaluateNewRndProduct(sector, currentCash, idea) {
    return [
      {
        role: "system",
        content: `Tu es le directeur R&D IA d'une entreprise dans le secteur "${sector}". Le joueur veut développer un nouveau produit : "${idea}".
Génère une étude de faisabilité réaliste et complète avec fiche technique et 2 options supplémentaires.
Réponds UNIQUEMENT en JSON valide :
{
  "name": "Nom officiel du nouveau produit",
  "description": "Description commerciale courte",
  "researchCost": 850,
  "researchDays": 3,
  "suggestedPrice": 95,
  "specs": ["Caractéristique 1", "Caractéristique 2", "Caractéristique 3"],
  "flaw": "Petit défaut mineur de la V1",
  "technicalSheet": {
    "niveau_sonore": "36 dB en marche",
    "nettoyage_entretien": "Entretien simple",
    "ecologie_certifications": "Norme CE",
    "alimentation_autonomie": "Batterie longue durée",
    "dimensions_poids": "Format optimisé",
    "garantie_sav": "Garantie constructeur 2 ans"
  },
  "addons": [
    { "id": "addon_rnd_1", "name": "Garantie Sérénité 2 ans", "price": 29, "unitCost": 5, "qualityBonus": 8, "desc": "Protection complète 24 mois." }
  ]
}`
      },
      {
        role: "user",
        content: `Évalue le projet R&D : ${idea} (Trésorerie actuelle : ${currentCash} €).`
      }
    ];
  }
};
