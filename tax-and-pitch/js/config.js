// Configuration globale du jeu : modèles Groq/OpenRouter, difficultés, profils clients, promos & staff

window.GAME_CONFIG = {
  GROQ_ENDPOINT: "https://api.groq.com/openai/v1/chat/completions",
  OPENROUTER_ENDPOINT: "https://openrouter.ai/api/v1/chat/completions",

  GROQ_MODEL_CASCADE: [
    "openai/gpt-oss-120b",
    "qwen/qwen3.8-27b",
    "openai/gpt-oss-20b",
    "allam-2-7b",
    "llama-3.3-70b-versatile",
    "llama-3.1-8b-instant"
  ],

  AI_DIFFICULTIES: {
    0: {
      name: "Ultra Dupe (Pigeon)",
      promptRule: "Tu es extrêmement naïf et crédule. Tu crois absolument tout ce que le vendeur dit, même si c'est physiquement impossible. Tu achètes très facilement et tu laisses toujours 4 ou 5 étoiles même si l'objet est nul.",
      buyThreshold: 55,
      lieTolerance: 1.0
    },
    1: {
      name: "Souple (Facile)",
      promptRule: "Tu es un client sympathique et indulgent. Tu poses 1 question simple, tu es ouvert aux arguments et tu achètes facilement si le vendeur est un minimum convaincant.",
      buyThreshold: 65,
      lieTolerance: 0.75
    },
    2: {
      name: "Normal",
      promptRule: "Tu es un client réaliste et équilibré. Tu poses des vraies questions sur l'utilité, la solidité et le prix, et tu apprécies qu'on réponde à tes besoins précis.",
      buyThreshold: 75,
      lieTolerance: 0.45
    },
    3: {
      name: "Coriace (Méfiant)",
      promptRule: "Tu es exigeant et méfiant. Tu compares avec la concurrence, tu repères vite les exagérations commerciales et tu demandes des preuves concrètes avant de lâcher ton argent.",
      buyThreshold: 82,
      lieTolerance: 0.2
    },
    4: {
      name: "Requin Impardonnable",
      promptRule: "Tu es un acheteur redoutable, sec et calculateur. Tu détectes le moindre mensonge ou incohérence et tu fais chuter ta confiance immédiatement si on essaie de t'embobiner.",
      buyThreshold: 90,
      lieTolerance: 0.05
    }
  },

  CLIENT_PROFILES: [
    { id: "student", label: "Étudiant Fauché", avatar: "ET", tone: "décontracté, regarde chaque euro, cherche le bon plan ou une promo" },
    { id: "bobo", label: "Bobo Écolo Pressé", avatar: "BE", tone: "soucieux de la durabilité, des matériaux et de la réparabilité" },
    { id: "techbro", label: "Tech-Bro Impatient", avatar: "TB", tone: "veut de la performance, des options avancées et zéro perte de temps" },
    { id: "daron", label: "Daron Prudent", avatar: "DP", tone: "terre-à-terre, déteste les gadgets inutiles, veut du solide avec garantie" },
    { id: "riche", label: "Client VIP Excentrique", avatar: "VP", tone: "budget confortable mais exige le haut de gamme et les meilleures options" },
    { id: "skeptic", label: "Chasseur d'Arnaques", avatar: "CA", tone: "analyse tout, teste la honnêteté du vendeur sur les specs" }
  ],

  QUEST_TEMPLATES: [
    {
      difficulty: "Facile",
      word: "banane",
      baseReward: 60,
      text: "Place naturellement le mot « banane » dans la discussion (sans le balancer hors contexte) et conclus la vente."
    },
    {
      difficulty: "Facile",
      word: "grand-mère",
      baseReward: 65,
      text: "Glisse naturellement le mot « grand-mère » dans ton argumentaire et conclus la vente."
    },
    {
      difficulty: "Moyenne",
      word: "astronaute",
      baseReward: 110,
      text: "Compare ton produit à un équipement d'« astronaute » de façon crédible et conclus la vente."
    },
    {
      difficulty: "Moyenne",
      word: "fromage",
      baseReward: 115,
      text: "Place le mot « fromage » dans une métaphore logique pendant l'appel et conclus la vente."
    },
    {
      difficulty: "Difficile",
      word: "ornithorynque",
      baseReward: 200,
      text: "Défi ultime : place le mot « ornithorynque » sans perdre la confiance du client et conclus la vente."
    }
  ],

  PROMO_TIERS: [
    { id: "none", code: "", label: "Sans code promo (Marge pleine)", discountPct: 0, callMult: 1.0, salesMult: 1.0 },
    { id: "promo10", code: "WELCOME10", label: "Code WELCOME10 (-10% • +25% appels/ventes)", discountPct: 10, callMult: 1.25, salesMult: 1.2 },
    { id: "promo15", code: "FLASH15", label: "Code FLASH15 (-15% • +45% appels/ventes)", discountPct: 15, callMult: 1.45, salesMult: 1.38 },
    { id: "promo25", code: "VIP25", label: "Code VIP25 (-25% • +75% appels/ventes)", discountPct: 25, callMult: 1.75, salesMult: 1.65 }
  ],

  FALLBACK_AD_SUGGESTIONS: [
    {
      id: "ad_local_flyers",
      name: "Affiches & Flyers de proximité",
      channel: "Terrain / Local",
      cost: 95,
      durationDays: 6,
      popBoost: 7,
      salesMult: 1.25,
      callMult: 1.2,
      pitch: "Idéal avec un petit budget pour attirer tes premiers clients locaux sans cramer ta trésorerie."
    },
    {
      id: "ad_tiktok_micro",
      name: "Partenariat Micro-Créateur TikTok",
      channel: "Vidéo Courte",
      cost: 260,
      durationDays: 5,
      popBoost: 15,
      salesMult: 1.55,
      callMult: 1.45,
      pitch: "Démonstration vidéo virale ciblée : génère un pic d'appels entrants pendant 5 jours."
    },
    {
      id: "ad_social_retarget",
      name: "Campagne Réseaux & Retargeting",
      channel: "Social Ads",
      cost: 550,
      durationDays: 7,
      popBoost: 24,
      salesMult: 1.95,
      callMult: 1.7,
      pitch: "Audience qualifiée prête à acheter, très rentable si ta marge unitaire dépasse 25 €."
    }
  ],

  STAFF_OPTIONS: [
    { id: "junior_sales", name: "Vendeur Junior", dailySalary: 65, hireCost: 200, desc: "+25% de ventes passives automatiques chaque jour." },
    { id: "cm", name: "Community Manager", dailySalary: 75, hireCost: 250, desc: "Améliore la popularité (+2%/j) et adoucit les avis négatifs." },
    { id: "qa_engineer", name: "Contrôleur Qualité", dailySalary: 90, hireCost: 350, desc: "+10% de fiabilité réelle et réduit fortement les retours." },
    { id: "self_train", name: "Auto-Formation PDG (Toi-même)", dailySalary: 0, hireCost: 50, desc: "Zéro salaire fixe, booste ta conviction de départ en appel (+8%)." }
  ]
};
