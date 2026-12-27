import type { HowItWorksCopy } from '../../howItWorksCopy';

export const fr: HowItWorksCopy = {
  title: 'Trouvez votre prochaine sous-location en quatre étapes.',
  subtitle: 'SubHub rassemble les annonces de sous-location des groupes Facebook sur une seule carte. Voici comment l’utiliser.',
  ctaMap: 'Explorer la carte',
  posterLink: 'Vous proposez une sous-location\u00A0?',

  stepLabel: (n: number) => `Étape ${n}`,
  steps: [
    { title: 'Cherchez un lieu, ou ce dont vous avez besoin', body: 'Saisissez un quartier ou une rue, ou ce qui compte pour vous, comme un balcon ou des animaux.' },
    { title: 'Filtrez selon vos critères', body: 'Indiquez votre budget et vos dates, puis affinez par type de logement, nombre de pièces et équipements. Touchez «\u00A0Publiées aujourd’hui\u00A0» pour ne voir que les plus récentes.' },
    { title: 'Comparez les annonces côte à côte', body: 'Chaque annonce présente les mêmes informations\u00A0: prix, dates, type et emplacement, avec les photos et la publication d’origine.' },
    { title: 'Contactez l’auteur de l’annonce', body: 'Connectez-vous pour écrire à l’auteur de l’annonce sur Facebook, là où elle a été publiée. Enregistrez celles qui vous plaisent pour les comparer plus tard.' },
  ],

  searchQuery: 'Florentin balcon',
  suggestions: [
    { name: 'Florentin', place: 'Quartier · Tel Aviv-Jaffa' },
    { name: 'Rue Florentin', place: 'Rue · Tel Aviv-Jaffa' },
  ],
  budgetLabel: 'Budget / mois',
  budgetRange: '3\u00A0000\u00A0₪ à 6\u00A0000\u00A0₪',
  datesLabel: 'Dates',
  sampleArea: 'Florentin',
  sampleCity: 'Tel Aviv-Jaffa',
  opensOriginal: 'Ouvre la publication d’origine sur Facebook',

  sourceTitle: 'D’où viennent les annonces',
  sourceBody: 'Chaque jour, nous récupérons les nouvelles publications des groupes Facebook publics de sous-location. Une IA lit chacune d’elles et en extrait le prix, les dates, le type de logement et l’emplacement. La publication d’origine est toujours à portée de main.',

  postTitle: 'Vous proposez une sous-location\u00A0?',
  postBody: 'Collez votre publication Facebook\u00A0: le prix, les dates et l’emplacement se remplissent tout seuls. Vérifiez-les, ajoutez des photos et publiez. C’est gratuit.',
  ctaPost: 'Publier une sous-location',

  faqTitle: 'Questions',
  faq: [
    { q: 'SubHub est-il gratuit\u00A0?', a: 'Oui. La recherche, l’enregistrement et la publication sont entièrement gratuits.' },
    { q: 'Ai-je besoin d’un compte\u00A0?', a: 'Pas pour parcourir les annonces. Connectez-vous avec Google ou une adresse e-mail pour enregistrer des annonces, contacter leurs auteurs ou publier une sous-location.' },
    { q: 'Pourquoi contacter les gens sur Facebook\u00A0?', a: 'Les annonces viennent de groupes Facebook, c’est donc là que se trouve leur auteur. Le bouton ouvre la publication d’origine, où vous pouvez commenter ou lui écrire.' },
    { q: 'Les annonces sont-elles récentes\u00A0?', a: 'Nous vérifions chaque jour les nouvelles publications des groupes. Les annonces disparaissent une fois leurs dates passées, ou 60\u00A0jours après leur publication.' },
    { q: 'Quelles villes sont couvertes\u00A0?', a: 'Aujourd’hui, la plupart des annonces se trouvent à Tel Aviv-Jaffa.' },
    { q: 'Pourquoi l’emplacement est-il approximatif\u00A0?', a: 'Beaucoup de publications n’indiquent qu’une rue ou un quartier\u00A0: le repère montre donc la zone plutôt que l’immeuble exact.' },
  ],
  safetyTitle: 'Les annonces ne sont pas vérifiées.',
  safetyBody: 'Nous ne vérifions ni les annonces ni leurs auteurs. Ne transférez jamais d’argent avant d’avoir vu le logement et rencontré la personne qui le loue.',

  closingTitle: 'Commencez par la carte',
  closingBody: 'Toutes les sous-locations disponibles en ce moment, au même endroit.',
};
