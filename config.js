// Réglages du site — c'est le seul fichier à modifier.
window.GIONO_CONFIG = {
  // Nom affiché du site
  siteName: "Nos racines communes",

  // Adresse publique du site (sans https://), utilisée sur les étiquettes
  siteUrl: "nosracinescommunes.fr",
  // Objectif commun affiché sur l'accueil : nombre de boutures offertes (plantes inscrites avec une plante d'origine)
  objectif: { nombre: 100, quand: "d'ici le printemps" },

  // URL de l'application Web Google Apps Script (Déployer > Application Web).
  // Laisse vide pour voir le site en mode aperçu, avec des plantes imaginaires.
  apiUrl: "https://script.google.com/macros/s/AKfycbzpz2DILKrXwvAVaALk1FsuXEVXJLMnCgG4DuREcmFgZMFUcQWECu5mpjo-bMcw9kpt/exec",

  // Adresse où écrire (idées, photos, petits mots), en deux morceaux pour la cacher aux robots
  contact: ["nosracinescommunes", "gmail.com"],

  // Dessins affichés quand une plante n'a pas de photo.
  // Ajoute tes dessins dans le dossier "dessins" (SVG, PNG ou JPG) et liste-les ici.
  // Chaque plante reçoit toujours le même dessin.
  dessins: ["dessins/bouture-1.svg"],

  // Objectif commun affiché sur l'accueil : nombre de boutures offertes (plantes inscrites avec une plante d'origine).
  // Change le nombre ou la phrase quand tu veux ; mets nombre: 0 pour cacher la jauge.
};
