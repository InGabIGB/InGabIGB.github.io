// Prompts système stricts pour le générateur d'objets, le client en appel (mémoire + anti-triche quête) et le Mentor Carrière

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
  "flaw": "Un petit défaut réaliste de l'objet"
}`
        },
        {
          role: "user",
          content: `Génère la fiche technique pour cet objet : "${customName}"${customFunc ? ` avec la fonction spéciale : "${customFunc}"` : ""}. Prix réaliste en euros.`
        }
      ];
    }

    return [
      {
        role: "system",
        content: `Tu es un générateur de produits pour un jeu de négociation commerciale.
${isWtf
  ? "Génère un objet complètement absurde, WTF et drôle (ex: parapluie en papier buvard, grille-pain Wi-Fi sans résistance, chaussettes rechargeables en USB-C)."
  : "Génère un objet du quotidien cohérent, réaliste et vendable (ex: parapluie tempête compact, lampe de bureau LED, sac à dos antivol, gourde isotherme, casque audio)."}
Réponds UNIQUEMENT en JSON valide:
{
  "name": "Nom du produit",
  "price": 39,
  "description": "Description en 2 phrases.",
  "specs": ["Spec 1", "Spec 2", "Spec 3"],
  "flaw": "Petit point faible du produit"
}`
      },
      {
        role: "user",
        content: "Génère un nouveau produit maintenant."
      }
    ];
  },

  initCallClient(product, clientProfile, aiDiffLevel, quest) {
    const diff = window.GAME_CONFIG.AI_DIFFICULTIES[aiDiffLevel] || window.GAME_CONFIG.AI_DIFFICULTIES[2];
    return [
      {
        role: "system",
        content: `Tu joues le rôle d'un client au téléphone dans un jeu de vente.
Profil client : ${clientProfile.label} (${clientProfile.tone}).
Difficulté IA : ${diff.name}. ${diff.promptRule}
Produit vendu par le joueur : "${product.name}" (${product.price} €) — ${product.description}. Specs: ${(product.specs || []).join(", ")}. Défaut caché: ${product.flaw || "aucun"}.

Tu décroches ou appelles le vendeur en exposant un problème concret ou un besoin du quotidien (sans dire immédiatement que tu veux acheter).
Réponds UNIQUEMENT en JSON valide:
{
  "clientName": "Prénom Nom réaliste",
  "openingMessage": "Ta première phrase au téléphone (naturelle, orale, exposant ton besoin ou problème)",
  "initialLikes": ["Un premier indice positif subtil sur ce que tu cherches"],
  "initialDislikes": ["Un premier frein ou ce que tu n'aimes pas"]
}`
      },
      {
        role: "user",
        content: "Démarre l'appel téléphonique."
      }
    ];
  },

  negotiateTurn({ product, clientName, clientProfile, aiDiffLevel, trust, likes, dislikes, quest, questStatus, history, userMessage }) {
    const diff = window.GAME_CONFIG.AI_DIFFICULTIES[aiDiffLevel] || window.GAME_CONFIG.AI_DIFFICULTIES[2];
    const questRule = quest && questStatus === "pending"
      ? `QUÊTE BONUS ACTIVE : Le joueur doit placer naturellement le mot "${quest.word}" dans une phrase cohérente et utile à la vente.
RÈGLE ANTI-TRICHE STRICTE : Si le joueur écrit juste "${quest.word}" tout seul, ou le glisse dans une phrase absurde hors-sujet juste pour valider la quête, tu DOIS mettre "questState": "failed", lui infliger un malus sévère ("trustDelta": -35) et lui répondre sèchement ("Mais qu'est-ce que tu me racontes ? Tu te moques de moi ?"). Si le mot "${quest.word}" est utilisé intelligemment dans un vrai argument de vente, mets "questState": "completed". Sinon laisse "questState": "pending".`
      : "Aucune quête en cours.";

    return [
      {
        role: "system",
        content: `Tu es ${clientName}, client au téléphone (${clientProfile.label} : ${clientProfile.tone}).
Difficulté : ${diff.name}. ${diff.promptRule}
Produit proposé : "${product.name}" à ${product.price} € (${product.description}).
Jauge de conviction actuelle du vendeur : ${trust}/100 (seuil d'achat : ${diff.buyThreshold}/100).
Mémoire de tes préférences déjà révélées :
- Tu aimes (+) : ${likes.join(" | ") || "rien encore"}
- Tu détestes (-) : ${dislikes.join(" | ") || "rien encore"}

${questRule}

CONSIGNES DE JEU :
1. Si le vendeur réutilise un élément de ta liste "Tu aimes (+)" ou résout un point de "Tu détestes (-)", récompense-le avec un bon "trustDelta" (+12 à +22).
2. Si le vendeur ment ou exagère : selon ta difficulté (${diff.name}), soit tu gobes naïvement (Dupe), soit tu doutes et baisses la confiance (-10 à -25). Note si le vendeur a menti dans "lieDetected": true/false (cela impactera l'avis après achat !).
3. Ajoute éventuellement un nouvel indice court dans "newLike" ou "newDislike" si tu révèles un nouveau goût/blocage pendant ta réponse.
4. Si la conviction après ton delta atteint >= ${diff.buyThreshold} et que le vendeur a bien répondu, tu peux accepter d'acheter ("decision": "buy"). Si la conviction tombe <= 0, tu raccroches ("decision": "hangup"). Sinon "decision": "continue".

Réponds UNIQUEMENT en JSON valide :
{
  "reply": "Ta réponse orale naturelle au téléphone (2 à 4 phrases max)",
  "trustDelta": 8,
  "newLike": null,
  "newDislike": null,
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

  mentorSetupTurn(history, userMessage) {
    return [
      {
        role: "system",
        content: `Tu es NEXUS, le Mentor IA d'entreprise dans un jeu de business tycoon.
Le joueur t'explique le secteur et le produit/service (physique ou numérique) qu'il veut créer.
RÈGLES :
1. Si la demande du joueur est encore trop vague (on ne sait pas quel produit exact il veut vendre ni à quel public), pose-lui 2 questions courtes et précises pour cerner son produit ("ready": false).
2. Dès que tu as compris son produit (ou s'il te donne déjà un produit clair comme "casques VR", "parapluie", "jeu vidéo", "vêtements"), passe à "ready": true et génère :
   - 5 choix d'usines / infrastructures variées (de l'atelier/usine low-cost en Chine pas cher mais qualité faible, jusqu'à l'usine française/européenne haute qualité chère mais qui attire plus de clients et évite les mauvais avis).
   - 3 choix de matériaux / composants (Premier prix, Standard, Premium).
   - Les équipements prérequis réalistes à acheter dans l'atelier (ex: pour couture -> Machine à coudre + Fil & Aiguilles ; pour jeu vidéo -> PC Dev + Licence Moteur ; pour électronique -> Banc de soudure).

Réponds UNIQUEMENT en JSON valide :
{
  "reply": "Ta réponse directe, dynamique et tutoyante au joueur.",
  "ready": true,
  "config": {
    "sector": "Secteur",
    "productName": "Nom précis du produit",
    "productDesc": "Description courte du produit",
    "isDigital": false,
    "suggestedPrice": 59,
    "factories": [
      { "id": "f1", "name": "Atelier Low-Cost Shenzhen", "unitCost": 6, "dailyCap": 120, "quality": 35, "trafficBonus": 0.9, "desc": "Ultra pas cher, grosse marge mais casse fréquente." },
      { "id": "f2", "name": "Usine Régionale Europe de l'Est", "unitCost": 12, "dailyCap": 80, "quality": 60, "trafficBonus": 1.0, "desc": "Bon équilibre coût / fiabilité." },
      { "id": "f3", "name": "Manufacture Standard France", "unitCost": 20, "dailyCap": 60, "quality": 80, "trafficBonus": 1.2, "desc": "Label local rassurant, attire +20% de clients." },
      { "id": "f4", "name": "Usine High-Tech Certifiée ISO", "unitCost": 28, "dailyCap": 100, "quality": 92, "trafficBonus": 1.35, "desc": "Haute cadence et excellente réputation." },
      { "id": "f5", "name": "Atelier Artisanat d'Excellence", "unitCost": 40, "dailyCap": 35, "quality": 99, "trafficBonus": 1.5, "desc": "Qualité irréprochable, clients fans absolus." }
    ],
    "materials": [
      { "id": "m1", "name": "Matériaux Premier Prix", "extraCost": 2, "qualityMod": -15, "desc": "Économique mais s'use très vite." },
      { "id": "m2", "name": "Matériaux Standard", "extraCost": 7, "qualityMod": 5, "desc": "Fiable pour un usage normal." },
      { "id": "m3", "name": "Matériaux Premium Renforcés", "extraCost": 16, "qualityMod": 20, "desc": "Finition haut de gamme, booste les avis 5★." }
    ],
    "requiredEquipment": [
      { "id": "eq1", "name": "Équipement de base", "cost": 350, "owned": false, "desc": "Indispensable pour lancer la production sereinement." }
    ]
  }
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
Génère une étude de faisabilité réaliste et fun (coût de recherche, durée en jours entre 2 et 5, coût de prod unitaire, prix de vente conseillé, et éventuel équipement requis).
Réponds UNIQUEMENT en JSON valide :
{
  "name": "Nom officiel du nouveau produit",
  "description": "Description commerciale courte",
  "researchCost": 900,
  "researchDays": 3,
  "baseUnitCost": 25,
  "suggestedPrice": 89,
  "quality": 85,
  "salonNote": "Passage conseillé au salon pro pour lancer la hype."
}`
      },
      {
        role: "user",
        content: `Évalue le projet R&D : ${idea} (Trésorerie actuelle : ${currentCash} €).`
      }
    ];
  }
};
