// Configuration globale du jeu : modèles Groq/OpenRouter, difficultés, taxes, profils clients, pubs & staff

window.GAME_CONFIG = {
  GROQ_ENDPOINT: "https://api.groq.com/openai/v1/chat/completions",
  OPENROUTER_ENDPOINT: "https://openrouter.ai/api/v1/chat/completions",

  // Cascade de modèles basée sur les quotas Groq Console de l'utilisateur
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
      promptRule: "Tu es extrêmement naïf et crédule. Tu crois absolument tout ce que le vendeur dit, même si c'est physiquement impossible (ex: un parapluie qui fait voler). Tu achètes très facilement et tu laisses toujours 4 ou 5 étoiles même si l'objet est nul.",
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
      promptRule: "Tu es un client réaliste et équilibré. Tu poses des vraies questions sur l'utilité et la qualité, tu vérifies si le prix est cohérent, et tu apprécies qu'on réponde à tes besoins précis.",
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
    { id: "student", label: "Étudiant Fauché", avatar: "ET", tone: "décontracté, regarde chaque euro, cherche le bon plan" },
    { id: "bobo", label: "Bobo Écolo Pressé", avatar: "BE", tone: "soucieux de la durabilité, des matériaux et de la fabrication locale" },
    { id: "techbro", label: "Tech-Bro Impatient", avatar: "TB", tone: "veut de la performance, de l'innovation et zéro perte de temps" },
    { id: "daron", label: "Daron Prudent", avatar: "DP", tone: "terre-à-terre, déteste les gadgets inutiles, veut du solide garanti" },
    { id: "riche", label: "Client VIP Excentrique", avatar: "VP", tone: "budget illimité mais exige l'exclusivité et le prestige" },
    { id: "skeptic", label: "Chasseur d'Arnaques", avatar: "CA", tone: "analyse tout, teste la honnêteté du vendeur" }
  ],

  QUEST_TEMPLATES: [
    {
      difficulty: "Facile",
      word: "banane",
      rewardMultiplier: 1.5,
      baseReward: 60,
      text: "Place naturellement le mot « banane » dans la discussion (sans le balancer hors contexte) et conclus la vente."
    },
    {
      difficulty: "Facile",
      word: "grand-mère",
      rewardMultiplier: 1.5,
      baseReward: 65,
      text: "Glisse naturellement le mot « grand-mère » dans ton argumentaire et conclus la vente."
    },
    {
      difficulty: "Moyenne",
      word: "astronaute",
      rewardMultiplier: 2.2,
      baseReward: 110,
      text: "Compare ton produit à un équipement d'« astronaute » de façon crédible et conclus la vente."
    },
    {
      difficulty: "Moyenne",
      word: "fromage",
      rewardMultiplier: 2.2,
      baseReward: 115,
      text: "Place le mot « fromage » dans une métaphore logique pendant l'appel et conclus la vente."
    },
    {
      difficulty: "Difficile",
      word: "ornithorynque",
      rewardMultiplier: 3.5,
      baseReward: 200,
      text: "Défi ultime : place le mot « ornithorynque » sans perdre la confiance du client et conclus la vente."
    }
  ],

  AD_CAMPAIGNS: [
    { id: "flyers", name: "Affiches en ville (Semaine)", cost: 100, durationDays: 7, popBoost: 6, salesMult: 1.25 },
    { id: "tiktok", name: "Créateur TikTok Niche", cost: 280, durationDays: 5, popBoost: 14, salesMult: 1.55 },
    { id: "ads_pro", name: "Campagne Réseaux Ciblée", cost: 600, durationDays: 7, popBoost: 24, salesMult: 2.0 },
    { id: "expo", name: "Stand Salon Professionnel", cost: 1400, durationDays: 4, popBoost: 40, salesMult: 2.7 }
  ],

  STAFF_OPTIONS: [
    { id: "junior_sales", name: "Vendeur Junior", dailySalary: 65, hireCost: 200, desc: "+25% de ventes passives automatiques chaque jour." },
    { id: "cm", name: "Community Manager", dailySalary: 75, hireCost: 250, desc: "Améliore la popularité (+2%/j) et adoucit les avis négatifs." },
    { id: "qa_engineer", name: "Contrôleur Qualité", dailySalary: 90, hireCost: 350, desc: "Réduit de 40% le risque d'avis 1★ à retardement." },
    { id: "self_train", name: "Auto-Formation PDG (Toi-même)", dailySalary: 0, hireCost: 50, desc: "Gratuit en salaire, booste ta marge et débloque des bonus de conviction (+8%)." }
  ]
};
