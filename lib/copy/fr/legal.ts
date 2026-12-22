import type { LegalCopy } from '../../legalCopy';

export const fr: LegalCopy = {
  homeAriaLabel: 'Accueil SubHub',
  translationNotice: 'Cette traduction est fournie pour votre commodité. En cas de divergence, la version anglaise prévaut.',

  privacy: {
    documentTitle: 'Politique de confidentialité · SubHub',
    title: 'Politique de confidentialité',
    lastUpdated: (date: string) => `Dernière mise à jour\u00A0: ${date}`,
    intro:
      'SubHub («\u00A0nous\u00A0», «\u00A0notre\u00A0» ou «\u00A0nos\u00A0») exploite une plateforme d’annonces de location de courte durée. La présente politique de confidentialité explique quelles informations personnelles nous collectons, comment nous les utilisons et quels sont vos droits concernant vos données. En utilisant SubHub, vous acceptez les pratiques décrites ici.',
    sections: [
      {
        title: '1. Informations que nous collectons',
        items: [
          { label: 'Informations de compte', text: 'Lorsque vous vous connectez avec Google, Apple ou Facebook, nous recevons de ce fournisseur votre nom, votre adresse e-mail et votre photo de profil.' },
          { label: 'Contenu des annonces', text: 'Le texte, les photos, le prix, les dates et les informations d’emplacement que vous fournissez lorsque vous publiez une annonce de sous-location.' },
          { label: 'Annonces enregistrées', text: 'Les annonces que vous enregistrez sont conservées avec l’identifiant de votre compte afin que vous puissiez les retrouver.' },
          { label: 'Recherches enregistrées et demandes d’alertes', text: 'Si vous rejoignez la liste d’attente des alertes d’annonces, nous conservons la recherche que vous avez choisie (ville, quartier, type de logement, fourchette de prix, dates, chambres et tout texte de recherche) avec l’identifiant de votre compte, afin de vous prévenir au lancement des alertes, puis de vous envoyer les alertes que vous demandez. Votre adresse e-mail n’y est pas copiée\u00A0; elle reste liée à votre compte de connexion.' },
          { label: 'Données d’utilisation (uniquement avec votre consentement)', text: 'Si vous acceptez les cookies de mesure d’audience, Google Analytics enregistre les pages consultées et des interactions comme l’ouverture d’une annonce, l’ouverture de la publication d’origine, la prise de contact avec l’auteur d’une annonce, l’ouverture du volet des alertes ou l’inscription à la liste des alertes. Nous n’envoyons jamais de noms, d’adresses e-mail ni de texte de recherche à Google Analytics.' },
          { label: 'Données de l’appareil et journaux', text: 'Le type de navigateur, l’adresse IP et les horodatages enregistrés dans les journaux du serveur.' },
        ],
      },
      {
        title: '2. Comment nous utilisons vos informations',
        items: [
          { label: 'Fournir le service', text: 'Afficher vos annonces aux autres utilisateurs et vous permettre de parcourir les annonces.' },
          { label: 'Authentification', text: 'Vérifier votre identité et maintenir votre session de connexion.' },
          { label: 'Communication', text: 'Envoyer des e-mails transactionnels, comme des confirmations d’annonce ou des réponses de notre assistance.' },
          { label: 'Alertes d’annonces', text: 'Utiliser vos recherches enregistrées pour vous prévenir au lancement des alertes d’annonces, puis pour vous envoyer les alertes que vous demandez.' },
          { label: 'Amélioration', text: 'Avec votre consentement, analyser les habitudes d’utilisation pour corriger des erreurs et améliorer les fonctionnalités.' },
          { label: 'Conformité légale', text: 'Respecter nos obligations au titre de la loi applicable et répondre aux demandes légales.' },
        ],
      },
      {
        title: '3. Services tiers',
        items: [
          { label: 'Firebase (Google)', text: 'Authentification, base de données et hébergement. Les données sont stockées dans Google Cloud. Voir google.com/policies/privacy.' },
          { label: 'Connexion avec Facebook', text: 'Méthode de connexion facultative. Nous recevons uniquement votre profil public et votre adresse e-mail. Voir facebook.com/policy.php.' },
          { label: 'Connexion avec Google', text: 'Méthode de connexion facultative. Voir policies.google.com/privacy.' },
          { label: 'Google Analytics (Google)', text: 'Mesure l’utilisation de SubHub, uniquement après que vous avez accepté les cookies de mesure d’audience. Google traite ces données en tant que prestataire de services pour notre compte\u00A0; voir policies.google.com/privacy. Vous pouvez le désactiver à tout moment dans «\u00A0Paramètres des cookies\u00A0».' },
          { label: 'Apify', text: 'Nous utilisons Apify pour collecter des publications accessibles au public dans des groupes Facebook. Aucune donnée personnelle n’est envoyée à Apify au-delà de ce qui est visible publiquement.' },
        ],
      },
      {
        title: '4. Partage des données',
        items: [
          { label: 'Nous ne vendons pas vos données', text: 'Nous ne vendons ni ne louons jamais vos informations personnelles à des tiers.' },
          { label: 'Prestataires de services', text: 'Nous partageons des données uniquement avec les fournisseurs d’infrastructure indiqués ci-dessus, dans le cadre d’accords stricts de traitement des données.' },
          { label: 'Obligations légales', text: 'Nous pouvons divulguer des informations si la loi ou une décision de justice l’exige, ou pour protéger les droits et la sécurité des utilisateurs.' },
        ],
      },
      {
        title: '5. Conservation des données',
        items: [
          { label: 'Comptes actifs', text: 'Nous conservons vos données tant que votre compte est actif.' },
          { label: 'Annonces', text: 'Les annonces sont conservées jusqu’à ce que vous les supprimiez ou que votre compte soit supprimé.' },
          { label: 'Annonces enregistrées, recherches enregistrées et demandes d’alertes', text: 'Conservées jusqu’à ce que vous les supprimiez ou que votre compte soit supprimé. La suppression de votre compte les supprime.' },
          { label: 'Données de mesure d’audience', text: 'Conservées par Google Analytics pendant 14\u00A0mois au maximum, puis supprimées automatiquement.' },
          { label: 'Journaux', text: 'Les journaux du serveur sont automatiquement effacés au bout de 90\u00A0jours.' },
        ],
      },
      {
        title: '6. Vos droits',
        items: [
          { label: 'Accès', text: 'Vous pouvez demander une copie des données personnelles que nous détenons à votre sujet.' },
          { label: 'Rectification', text: 'Vous pouvez modifier votre nom ou votre adresse e-mail dans les paramètres de votre compte.' },
          { label: 'Suppression', text: 'Vous pouvez demander à tout moment la suppression de votre compte et de toutes les données associées.' },
          { label: 'Portabilité', text: 'Vous pouvez demander vos données dans un format structuré et lisible par machine.' },
          { label: 'Retrait du consentement', text: 'Vous pouvez modifier votre choix concernant la mesure d’audience à tout moment dans «\u00A0Paramètres des cookies\u00A0». Refuser désactive la mesure d’audience et supprime de votre navigateur les cookies de Google Analytics ainsi que l’heure de dernière visite enregistrée.' },
        ],
      },
      {
        title: '7. Cookies et stockage local',
        items: [
          { label: 'Essentiels (toujours actifs)', text: 'Votre session de connexion et vos choix de langue, de devise et de cookies sont enregistrés dans votre navigateur pour que le site fonctionne selon vos réglages.' },
          { label: 'Le consentement d’abord', text: 'Lors de votre première visite, nous vous demandons si vous acceptez les cookies de mesure d’audience. Tant que vous n’avez pas accepté, aucun script de mesure d’audience n’est chargé, aucun cookie de mesure d’audience n’est déposé et aucun événement d’utilisation n’est envoyé. Votre choix est mémorisé dans votre navigateur.' },
          { label: 'Cookies de mesure d’audience (facultatifs)', text: 'Uniquement si vous acceptez\u00A0: Google Analytics dépose des cookies propres au site, nommés _ga et _ga_<ID>, pour distinguer les visites. Ils expirent au bout de 2\u00A0ans au maximum. Refuser les supprime.' },
          { label: 'Heure de dernière visite (facultative)', text: 'Uniquement si vous acceptez\u00A0: nous conservons l’heure de votre dernière visite dans le stockage local de votre navigateur pour compter les visites de retour. Seul un événement «\u00A0visite de retour\u00A0» indiquant le nombre de jours depuis votre dernière visite est envoyé. Refuser la supprime.' },
          { label: 'Aucun cookie publicitaire', text: 'Nous n’utilisons pas de cookies publicitaires ni de cookies de suivi entre sites.' },
        ],
      },
      {
        title: '8. Confidentialité des enfants',
        items: [
          { label: 'Condition d’âge', text: 'SubHub ne s’adresse pas aux enfants de moins de 13\u00A0ans. Nous ne collectons pas sciemment de données concernant des enfants. Si vous pensez qu’un enfant nous a fourni des données personnelles, contactez-nous et nous les supprimerons.' },
        ],
      },
      {
        title: '9. Sécurité',
        items: [
          { label: 'Chiffrement', text: 'Toutes les données sont transmises via HTTPS/TLS.' },
          { label: 'Contrôle des accès', text: 'L’accès à la base de données est limité à des comptes de service authentifiés disposant des autorisations minimales nécessaires.' },
          { label: 'Limites', text: 'Aucun système n’est parfaitement sécurisé. En cas de violation de données, nous informerons les utilisateurs concernés comme l’exige la loi.' },
        ],
      },
      {
        title: '10. Modifications de cette politique',
        items: [
          { label: 'Notification', text: 'Nous pouvons mettre à jour cette politique de temps à autre. La date de «\u00A0Dernière mise à jour\u00A0» en haut de cette page reflétera toute modification. Continuer à utiliser SubHub après ces modifications vaut acceptation.' },
        ],
      },
    ],
    cookieSettingsButton: 'Modifier le choix des cookies',
    contactTitle: 'Nous contacter',
    contactBody: 'Pour toute question relative à la confidentialité ou pour exercer vos droits, contactez-nous à l’adresse\u00A0:',
    contactMailSubject: 'Demande relative à la confidentialité',
    deletionLinkBefore: 'Pour supprimer vos données, consultez notre page ',
    deletionLinkText: 'Instructions de suppression des données',
    deletionLinkAfter: '.',
  },

  deletion: {
    documentTitle: 'Suppression des données · SubHub',
    title: 'Suppression des données',
    subtitle: 'SubHub · Suppression des données Facebook',
    statusNotFound: 'Demande introuvable',
    statusCompleted: 'Données supprimées',
    statusFailed: 'La suppression a échoué. Veuillez nous contacter.',
    statusPending: 'Suppression en cours',
    confirmationCodeLabel: 'Code de confirmation\u00A0:',
    requestedOn: (date: string) => `Demandée le\u00A0: ${date}`,
    deletedTitle: 'Ce qui est supprimé',
    deletedItems: [
      'Votre compte et vos identifiants de connexion',
      'Toutes les annonces de sous-location que vous avez publiées',
      'Vos annonces enregistrées',
      'Vos recherches enregistrées et vos demandes d’alertes',
      'Toutes vos préférences ou paramètres enregistrés',
    ],
    manualTitle: 'Demander la suppression manuellement',
    manualBodyBefore: 'Pour supprimer vos données SubHub, envoyez un e-mail avec l’objet',
    mailSubject: 'Demande de suppression de données',
    manualBodyAfter: 'depuis l’adresse e-mail associée à votre compte\u00A0:',
    manualTimeline: 'Nous traiterons votre demande sous 30\u00A0jours.',
    requiredByBefore: 'Cette page est exigée par ',
    requiredByLink: 'la politique de suppression des données de Facebook',
    requiredByAfter: '.',
  },

  instructions: {
    documentTitle: 'Instructions de suppression des données · SubHub',
    title: 'Instructions de suppression des données',
    subtitle: 'Comment supprimer votre compte SubHub et toutes les données associées de nos systèmes.',
    stepsTitle: 'Étape par étape via Facebook',
    steps: [
      { title: 'Ouvrez les paramètres Facebook', body: 'Sur Facebook, allez dans Paramètres et confidentialité → Paramètres → Sécurité et connexion → Applications et sites web.' },
      { title: 'Trouvez SubHub', body: 'Repérez SubHub dans la liste des applications connectées à votre compte Facebook.' },
      { title: 'Supprimez l’application', body: 'Cliquez sur «\u00A0Supprimer\u00A0» à côté de SubHub. Facebook nous demandera automatiquement de supprimer vos données.' },
      { title: 'Confirmation', body: 'Vous recevrez un code de confirmation et un lien pour suivre l’état de votre demande de suppression.' },
    ],
    contactTitle: 'Vous préférez nous contacter directement\u00A0?',
    contactBodyBefore: 'Envoyez un e-mail avec l’objet',
    mailSubject: 'Demande de suppression de données',
    contactBodyAfter: 'depuis l’adresse liée à votre compte SubHub. Nous la traiterons sous 30\u00A0jours.',
    deletedTitle: 'Ce qui est supprimé',
    deletedItems: [
      'Votre compte SubHub et vos identifiants de connexion',
      'Toutes les annonces de sous-location que vous avez créées',
      'Les recherches et préférences enregistrées',
      'Toute information personnelle extraite de votre profil Facebook (nom, adresse e-mail)',
    ],
    retainedTitle: 'Ce qui peut être conservé',
    retainedItems: [
      'Des données de mesure d’audience anonymisées et non identifiantes',
      'Des statistiques agrégées qui ne peuvent pas être reliées à vous',
    ],
    processingTitle: 'Délai de traitement',
    processingBodyBefore: 'Les demandes de suppression envoyées via Facebook sont traitées automatiquement et aboutissent généralement en quelques minutes. Les demandes manuelles par e-mail sont traitées sous ',
    processingBodyStrong: '30\u00A0jours',
    processingBodyAfter: '.',
    trackQuestion: 'Vous avez un code de confirmation d’une précédente demande de suppression\u00A0?',
    trackLink: 'Vérifier l’état de la suppression',
    footer: (date: string) => `SubHub · Dernière mise à jour\u00A0: ${date}`,
  },

  notFound: {
    title: 'On dirait que cette page a déménagé',
    body: 'La page que vous cherchez n’existe pas ou a peut-être été supprimée.',
    browse: 'Parcourir les annonces',
    home: 'Retour à l’accueil',
  },
};
