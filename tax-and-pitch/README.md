# Tax & Pitch — Simulateur de Vendeur & Gestion d'Entreprise IA (V1)

Jeu web 100% statique propulsé par IA (Multi-API **Groq** & **OpenRouter**), conçu pour être hébergé gratuitement sur **GitHub Pages**.

## Fonctionnalités V1 (C1)
- **3 Modes de jeu :**
  1. **IA Impose (Casual) :** 1 client = 1 produit généré par l'IA (cohérent par défaut, ou complètement absurde avec l'option *Items WTF*), possibilité d'ajouter une fonction custom.
  2. **Pitch Libre (Casual) :** Tape n'importe quel objet, l'IA génère sa fiche technique en direct et tu dois convaincre le client au téléphone.
  3. **Mode Carrière :** Crée ta boîte avec le Mentor IA, débloque tes équipements prérequis, choisis tes usines (France Qualité vs Chine Low-Cost) et tes matériaux, gère ton temps en accéléré (8h-20h), les ventes passives, les appels entrants, la R&D, les pubs, les employés, la banque et les avis évolutifs sur **Klients.io**.
- **Difficulté Modulaire :** Réglage indépendant de la psychologie des acheteurs (de *Ultra Dupe* à *Requin Impardonnable*) et des **taxes à la carte** (TVA, URSSAF, Loyer, Transport, Salaires, R&D, Pub + preset *France à Macron*).
- **Négociation & Quêtes Anti-Triche :** Jauge de confiance en temps réel, panneau d'indices psychologiques (Vert = aime / Rouge = déteste) mémorisés par l'IA, et quêtes bonus pendant l'appel avec sanction sévère si le joueur tente de spammer le mot-clé hors contexte.
- **Avis Évolutifs (J+2 à J+5) :** Les clients modifient leur note quelques jours après livraison selon la vraie qualité de ton usine et de tes matériaux. Possibilité de répondre ou faire un geste commercial / remboursement.
- **Rembobinage Temporal (Temps ÷ 2) :** En cas de faillite sans crédit possible, reprends ta partie exactement à la moitié des jours écoulés (ex: Jour 46 → Jour 23).
- **Routeur Multi-API & Sauvegarde Cryptée :** Rotation automatique des clés Groq/OpenRouter sur erreur `429 Rate Limit`, couche `StorageAdapter` prête pour une future base de données + comptes, et Export/Import `.json` chiffré en **AES-GCM**.

## Déploiement sur GitHub Pages
1. Crée un dépôt sur GitHub (ex: `tax-and-pitch`).
2. Uploade tous les fichiers de ce dossier à la racine du dépôt.
3. Va dans **Settings > Pages**, choisis la branche `main` et le dossier `/ (root)`, puis clique sur **Save**.
4. Ton jeu est en ligne ! Clique sur **Clés API** en haut à droite pour coller tes clés Groq / OpenRouter (elles restent stockées localement dans ton navigateur et jamais exposées dans le code public).
