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
          { label: 'Informations de compte', text: 'Lorsque vous vous connectez avec Google ou Facebook, nous recevons de ce fournisseur votre nom, votre adresse e-mail et votre photo de profil. Lorsque vous vous connectez avec Apple, nous recevons votre nom et votre adresse e-mail, ou une adresse relais privée si vous choisissez de la masquer. Lorsque vous vous inscrivez avec une adresse e-mail et un mot de passe, nous conservons votre nom et votre adresse e-mail\u00A0; votre mot de passe est géré par Firebase Authentication et nous ne le voyons jamais.' },
          { label: 'Contenu des annonces', text: 'Le texte, les photos, le prix, les dates et les informations d’emplacement que vous fournissez lorsque vous publiez une annonce de sous-location, conservés avec l’identifiant de votre compte et votre nom d’affichage. Les annonces publiées sont publiques, y compris votre nom d’affichage et toutes les coordonnées que vous y indiquez.' },
          { label: 'Annonces enregistrées', text: 'Les annonces que vous enregistrez sont conservées avec l’identifiant de votre compte afin que vous puissiez les retrouver.' },
          { label: 'Recherches enregistrées et demandes d’alertes', text: 'Si vous rejoignez la liste d’attente des alertes d’annonces, nous conservons la recherche que vous avez choisie (ville, quartier, type de logement, fourchette de prix, dates, chambres et tout texte de recherche) avec l’identifiant de votre compte, afin de vous prévenir au lancement des alertes, puis de vous envoyer les alertes que vous demandez. Votre adresse e-mail n’y est pas copiée\u00A0; elle reste liée à votre compte de connexion.' },
          { label: 'Données d’utilisation (uniquement avec votre consentement)', text: 'Si vous acceptez les cookies de mesure d’audience, Google Analytics enregistre les pages consultées et des interactions comme l’ouverture d’une annonce, l’ouverture de la publication d’origine, la prise de contact avec l’auteur d’une annonce, l’ouverture du volet des alertes ou l’inscription à la liste des alertes. Nous n’envoyons jamais de noms, d’adresses e-mail ni de texte de recherche à Google Analytics.' },
          { label: 'Données de l’appareil et journaux', text: 'Notre hébergeur enregistre des journaux du serveur contenant votre adresse IP, le type de navigateur, la page demandée et l’heure.' },
        ],
      },
      {
        title: '2. Publications de groupes Facebook que nous répertorions',
        items: [
          { label: 'Source', text: 'SubHub affiche des offres de sous-location que des personnes publient dans des groupes Facebook publics consacrés à la sous-location. Un service d’extraction automatique de données, Apify, collecte pour nous les nouvelles publications de ces groupes sans se connecter à Facebook\u00A0: il ne peut donc lire que ce que tout le monde voit sans compte. Nous n’utilisons pas l’API de Facebook, et nous ne lisons ni les messages privés ni les profils.' },
          { label: 'Ce que nous conservons', text: 'Pour chaque publication\u00A0: le texte intégral, les numéros de téléphone qui y figurent, les photos, le lien vers la publication, le nom du groupe et l’heure de la collecte. À partir du texte, Google Gemini détermine le prix, les dates, le nombre de pièces, le type de logement et l’emplacement (ville, quartier, rue et numéro lorsqu’ils sont indiqués), et rédige un titre et un résumé courts. Si le service d’extraction transmet le nom de l’auteur de la publication, nous le conservons avec la publication. Nous ne conservons ni les liens vers les profils Facebook ni les identifiants d’utilisateur Facebook. Le texte intégral, les numéros de téléphone et le nom de l’auteur sont conservés dans une partie distincte de notre base de données, que seul notre serveur peut lire.' },
          { label: 'Qui peut les voir', text: 'Les pages d’annonce affichent le titre, le résumé, les photos, le prix, les dates, le quartier et un lien vers la publication d’origine. Le texte intégral de la publication, les numéros de téléphone et le nom de l’auteur ne sont pas affichés sur SubHub et ne peuvent pas être lus via son interface publique\u00A0; seul notre serveur peut les lire.' },
          { label: 'Pourquoi', text: 'Pour réunir sur une seule carte, où l’on peut faire des recherches, les offres de sous-location de nombreux groupes, et pour repérer une même offre publiée plusieurs fois (nous comparons le texte, l’auteur et les numéros de téléphone).' },
          { label: 'Durée de conservation', text: 'Nous ne supprimons pas encore les publications automatiquement. Une annonce n’est plus affichée une fois sa date de fin passée, mais la publication conservée, ses photos et les enregistrements de traitement internes qui contiennent son texte sont conservés sans date de fin fixe, jusqu’à ce que nous les supprimions.' },
          { label: 'Retrait sans compte', text: 'Si l’une de vos publications figure sur SubHub et que vous souhaitez la faire retirer, écrivez-nous par e-mail à l’adresse indiquée sous «\u00A0Nous contacter\u00A0», en indiquant le lien vers l’annonce SubHub ou vers votre publication Facebook. Vous n’avez pas besoin de compte SubHub. Nous supprimons l’annonce, la publication conservée et ses republications, les photos et les enregistrements de traitement, généralement sous 30\u00A0jours. Nous conservons aussi une empreinte codée du lien et de l’identifiant de la publication (pas le lien lui-même), afin que les collectes suivantes l’ignorent. Une nouvelle publication, même avec le même texte, a un nouveau lien\u00A0; prévenez-nous et nous la supprimerons aussi.' },
        ],
      },
      {
        title: '3. Comment nous utilisons vos informations',
        items: [
          { label: 'Fournir le service', text: 'Afficher les annonces, y compris celles que vous publiez, et vous permettre de les parcourir, de les enregistrer et d’y faire des recherches.' },
          { label: 'Authentification', text: 'Vérifier votre identité et maintenir votre session de connexion.' },
          { label: 'Réponses', text: 'Répondre aux messages que vous nous envoyez.' },
          { label: 'Alertes d’annonces', text: 'Utiliser vos recherches enregistrées pour vous prévenir au lancement des alertes d’annonces, puis pour vous envoyer les alertes que vous demandez.' },
          { label: 'Amélioration', text: 'Avec votre consentement, analyser les habitudes d’utilisation pour corriger des erreurs et améliorer les fonctionnalités.' },
          { label: 'Conformité légale', text: 'Respecter nos obligations au titre de la loi applicable et répondre aux demandes légales.' },
        ],
      },
      {
        title: '4. Services tiers',
        items: [
          { label: 'Firebase et Google Cloud (Google)', text: 'Connexion, base de données, stockage des photos, hébergement et journaux du serveur. Notre base de données est stockée aux États-Unis. Voir policies.google.com/privacy.' },
          { label: 'Connexion avec Google', text: 'Méthode de connexion facultative. Voir policies.google.com/privacy.' },
          { label: 'Connexion avec Apple', text: 'Méthode de connexion facultative. Apple nous transmet votre nom et votre adresse e-mail ou une adresse relais privée. Voir apple.com/legal/privacy.' },
          { label: 'Connexion avec Facebook', text: 'Méthode de connexion facultative. Nous recevons votre nom, votre adresse e-mail et votre photo de profil. Voir facebook.com/policy.php.' },
          { label: 'Google Gemini (Google)', text: 'Nous envoyons le texte des publications Facebook collectées à l’API Gemini de Google pour déterminer les détails des annonces et rédiger les titres et les résumés, et nous lui envoyons les résumés des annonces pour les traduire. Ni les photos ni aucune information concernant les visiteurs ou les titulaires de compte ne lui sont envoyées.' },
          { label: 'Google Maps Platform (Google)', text: 'Les cartes de SubHub sont des cartes Google Maps\u00A0: votre navigateur les charge depuis Google, qui reçoit votre adresse IP et la zone de la carte que vous consultez. Pour placer les publications collectées sur la carte, notre serveur envoie l’emplacement indiqué dans la publication (rue, quartier, ville) à l’API Google Geocoding.' },
          { label: 'OpenStreetMap Nominatim', text: 'Lorsque vous publiez une annonce, votre navigateur envoie l’adresse que vous avez saisie au service OpenStreetMap Nominatim pour la situer sur la carte. Voir osmfoundation.org/wiki/Privacy_Policy.' },
          { label: 'Google Analytics (Google)', text: 'Mesure l’utilisation de SubHub, uniquement après que vous avez accepté les cookies de mesure d’audience. Google traite ces données en tant que prestataire de services pour notre compte\u00A0; voir policies.google.com/privacy. Vous pouvez le désactiver à tout moment dans «\u00A0Paramètres des cookies\u00A0».' },
          { label: 'Apify', text: 'Collecte pour nous des publications dans des groupes Facebook publics (voir la section\u00A02), sans se connecter à Facebook. Nous indiquons à Apify quels groupes lire\u00A0; nous ne lui envoyons aucune donnée concernant nos utilisateurs ni aucun identifiant de connexion Facebook.' },
          { label: 'Taux de change et images de drapeaux', text: 'Votre navigateur charge les taux de change depuis exchangerate-api.com et les images de drapeaux depuis flagcdn.com. Ces services reçoivent votre adresse IP.' },
        ],
      },
      {
        title: '5. Partage des données',
        items: [
          { label: 'Nous ne vendons pas vos données', text: 'Nous ne vendons ni ne louons jamais vos informations personnelles à des tiers.' },
          { label: 'Prestataires de services', text: 'Nous partageons des données uniquement avec les prestataires de services indiqués ci-dessus, et seulement ce dont chacun a besoin pour remplir son rôle.' },
          { label: 'Obligations légales', text: 'Nous pouvons divulguer des informations si la loi ou une décision de justice l’exige, ou pour protéger les droits et la sécurité des utilisateurs.' },
        ],
      },
      {
        title: '6. Conservation des données',
        items: [
          { label: 'Comptes', text: 'Nous conservons les données de votre compte jusqu’à ce que vous supprimiez votre compte ou que vous nous demandiez de le faire.' },
          { label: 'Annonces que vous publiez', text: 'Conservées jusqu’à ce que vous les supprimiez ou que votre compte soit supprimé. La suppression de votre compte les supprime, ainsi que leurs photos.' },
          { label: 'Annonces enregistrées, recherches enregistrées et demandes d’alertes', text: 'Conservées jusqu’à ce que vous les supprimiez ou que votre compte soit supprimé. La suppression de votre compte les supprime.' },
          { label: 'Publications collectées sur Facebook', text: 'Conservées sans date de fin fixe pour le moment\u00A0; voir la section\u00A02.' },
          { label: 'Données de mesure d’audience', text: 'Conservées par Google Analytics pendant 14\u00A0mois au maximum, puis supprimées automatiquement.' },
          { label: 'Journaux du serveur', text: 'Supprimés automatiquement au bout de 30\u00A0jours.' },
        ],
      },
      {
        title: '7. Vos droits',
        items: [
          { label: 'Accès', text: 'Vous pouvez demander une copie des données personnelles que nous détenons à votre sujet.' },
          { label: 'Rectification', text: 'Vous pouvez modifier les annonces que vous avez publiées sur SubHub. Pour corriger votre nom ou votre adresse e-mail, contactez-nous.' },
          { label: 'Suppression', text: 'Vous pouvez demander à tout moment la suppression de votre compte et de toutes les données associées. Si vous utilisez Facebook pour vous connecter, retirer SubHub dans vos paramètres Facebook nous demande également de les supprimer.' },
          { label: 'Portabilité', text: 'Vous pouvez demander vos données dans un format structuré et lisible par machine.' },
          { label: 'Retrait du consentement', text: 'Vous pouvez modifier votre choix concernant la mesure d’audience à tout moment dans «\u00A0Paramètres des cookies\u00A0». Refuser désactive la mesure d’audience et supprime de votre navigateur les cookies de Google Analytics ainsi que l’heure de dernière visite enregistrée.' },
        ],
      },
      {
        id: 'cookies',
        title: '8. Cookies et stockage local',
        items: [
          { label: 'Essentiels (toujours actifs)', text: 'Votre session de connexion, vos choix de langue, de devise et de cookies, ainsi que le fait que vous ayez rejoint ou non la liste d’attente des alertes, sont enregistrés dans votre navigateur pour que le site fonctionne selon vos réglages.' },
          { label: 'Le consentement d’abord', text: 'Lors de votre première visite, nous vous demandons si vous acceptez les cookies de mesure d’audience. Tant que vous n’avez pas accepté, aucun script de mesure d’audience n’est chargé, aucun cookie de mesure d’audience n’est déposé et aucun événement d’utilisation n’est envoyé. Votre choix est mémorisé dans votre navigateur.' },
          { label: 'Cookies de mesure d’audience (facultatifs)', text: 'Uniquement si vous acceptez\u00A0: Google Analytics dépose des cookies propres au site, nommés _ga et _ga_<ID>, pour distinguer les visites. Ils expirent au bout de 2\u00A0ans au maximum. Refuser les supprime.' },
          { label: 'Heure de dernière visite (facultative)', text: 'Uniquement si vous acceptez\u00A0: nous conservons l’heure de votre dernière visite dans le stockage local de votre navigateur pour compter les visites de retour. Seul un événement «\u00A0visite de retour\u00A0» indiquant le nombre de jours depuis votre dernière visite est envoyé. Refuser la supprime.' },
          { label: 'Aucun cookie publicitaire', text: 'Nous n’utilisons pas de cookies publicitaires ni de cookies de suivi entre sites.' },
        ],
      },
      {
        title: '9. Confidentialité des enfants',
        items: [
          { label: 'Condition d’âge', text: 'SubHub ne s’adresse pas aux enfants de moins de 13\u00A0ans. Nous ne collectons pas sciemment de données concernant des enfants. Si vous pensez qu’un enfant nous a fourni des données personnelles, contactez-nous et nous les supprimerons.' },
        ],
      },
      {
        title: '10. Sécurité',
        items: [
          { label: 'Chiffrement', text: 'Toutes les données sont transmises via HTTPS/TLS.' },
          { label: 'Contrôle des accès', text: 'Seul notre serveur peut créer ou modifier des annonces. Vos annonces enregistrées et vos recherches enregistrées ne peuvent être lues que par vous et par notre serveur. Les fiches des annonces sont publiques\u00A0; le texte intégral, les numéros de téléphone et le nom de l’auteur des publications collectées sont conservés à part, là où seul notre serveur peut les lire (voir la section\u00A02).' },
          { label: 'Limites', text: 'Aucun système n’est parfaitement sécurisé. En cas de violation de données, nous informerons les utilisateurs concernés comme l’exige la loi.' },
        ],
      },
      {
        title: '11. Modifications de cette politique',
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
      'Toutes les annonces de sous-location que vous avez publiées, avec leurs photos',
      'Vos annonces enregistrées',
      'Vos recherches enregistrées et vos demandes d’alertes',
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
      { title: 'Ouvrez vos paramètres Facebook', body: 'Dans vos paramètres Facebook, ouvrez la section qui répertorie les applications et les sites web que vous avez connectés à Facebook.' },
      { title: 'Trouvez SubHub', body: 'Repérez SubHub dans la liste des applications connectées à votre compte Facebook.' },
      { title: 'Retirez SubHub', body: 'Choisissez de retirer SubHub. Facebook nous demande alors automatiquement de supprimer vos données.' },
      { title: 'Confirmation', body: 'Vous recevrez un code de confirmation et un lien pour suivre l’état de votre demande de suppression.' },
    ],
    contactTitle: 'Vous préférez nous contacter directement\u00A0?',
    contactBodyBefore: 'Envoyez un e-mail avec l’objet',
    mailSubject: 'Demande de suppression de données',
    contactBodyAfter: 'depuis l’adresse liée à votre compte SubHub. Nous la traiterons sous 30\u00A0jours.',
    deletedTitle: 'Ce qui est supprimé',
    deletedItems: [
      'Votre compte SubHub et vos identifiants de connexion, y compris le nom, l’adresse e-mail et la photo reçus de Facebook',
      'Toutes les annonces de sous-location que vous avez créées, avec leurs photos',
      'Vos annonces enregistrées',
      'Vos recherches enregistrées et vos demandes d’alertes',
    ],
    retainedTitle: 'Ce qui peut être conservé',
    retainedItems: [
      'Les données d’utilisation dans Google Analytics, si vous avez accepté les cookies de mesure d’audience. Elles sont liées à un cookie du navigateur, et non à votre compte, et Google les supprime dans un délai de 14\u00A0mois.',
      'Les journaux du serveur, supprimés automatiquement dans un délai de 30\u00A0jours.',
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
