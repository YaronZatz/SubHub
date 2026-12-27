import type { AccountCopy } from '../../accountCopy';

export const fr: AccountCopy = {
  auth: {
    reasons: {
      save: {
        title: 'Inscrivez-vous pour enregistrer cette annonce',
        subtitle: 'Gardez les annonces qui vous plaisent au même endroit.',
      },
      contact: {
        title: 'Inscrivez-vous pour contacter l’auteur de l’annonce',
        subtitle: 'Vous lui écrirez sur Facebook, là où l’annonce a été publiée.',
      },
      general: {
        title: 'Rejoignez SubHub',
        subtitle: 'Enregistrez des annonces et contactez leurs auteurs.',
      },
      alerts: {
        title: 'Connectez-vous pour rejoindre la liste des alertes',
        subtitle: 'Nous enregistrerons votre recherche avec votre compte.',
      },
    },
    welcomeBack: 'Bon retour parmi nous',
    continueWithGoogle: 'Continuer avec Google',
    continueWithEmail: 'Continuer avec une adresse e-mail',
    haveAccount: 'Vous avez déjà un compte\u00A0?',
    signInLink: 'Se connecter',
    tagline: 'Quelques secondes suffisent. C’est gratuit.',
    signUpTab: 'Inscription',
    logInTab: 'Connexion',
    namePlaceholder: 'Nom complet',
    emailPlaceholder: 'Adresse e-mail',
    passwordPlaceholder: 'Mot de passe',
    createAccount: 'Créer un compte',
    signInSubmit: 'Se connecter',
    otherOptions: 'Autres options de connexion',
    close: 'Fermer',
    emailRequired: 'L’adresse e-mail est obligatoire.',
    emailInvalid: 'Veuillez saisir une adresse e-mail valide.',
    passwordRequired: 'Le mot de passe est obligatoire.',
    passwordTooShort: (n: number) => `Le mot de passe doit contenir au moins ${n} caractères.`,
    nameRequired: 'Le nom est obligatoire.',
    errors: {
      'not-configured': 'La connexion n’est pas disponible pour le moment.',
      'invalid-credentials': 'Adresse e-mail ou mot de passe incorrect.',
      'invalid-email': 'Veuillez saisir une adresse e-mail valide.',
      'email-in-use': 'Cette adresse e-mail est déjà enregistrée. Essayez de vous connecter.',
      'weak-password': 'Ce mot de passe est trop faible. Essayez-en un plus long.',
      'popup-blocked': 'Votre navigateur a bloqué la fenêtre de connexion. Autorisez les fenêtres contextuelles et réessayez.',
      'popup-redirect': 'La fenêtre de connexion a été bloquée. Nous vous redirigeons pour terminer la connexion…',
      cancelled: 'La connexion a été annulée.',
      network: 'Erreur réseau. Vérifiez votre connexion et réessayez.',
      'too-many-requests': 'Trop de tentatives. Patientez quelques minutes et réessayez.',
      'signup-failed': 'Nous n’avons pas pu créer votre compte. Veuillez réessayer.',
      'provider-failed': 'La connexion a échoué. Veuillez réessayer.',
      unknown: 'Un problème est survenu. Veuillez réessayer.',
    },
  },

  saved: {
    removeFromSaved: 'Retirer des annonces enregistrées',
    perMonth: '/mois',
    savedCount: (n: number) => `${n.toLocaleString('fr')} ${n < 2 ? 'enregistrée' : 'enregistrées'}`,
  },

  profile: {
    memberSince: (date: string) => `Membre depuis ${date}`,
    loading: 'Chargement…',
    signingOut: 'Déconnexion…',
    userFallback: 'Utilisateur',
  },

  messages: {
    subtitle: 'Vos conversations avec les propriétaires.',
    comingSoon: 'Bientôt disponible',
    findListing: 'Trouver une annonce',
    backToMessages: 'Retour aux messages',
    comingSoonTitle: 'La messagerie arrive bientôt',
    comingSoonBody: 'La messagerie intégrée est en préparation. En attendant, contactez les propriétaires directement via la publication d’origine.',
    browseListings: 'Parcourir les annonces',
  },

  listingActions: {
    menuLabel: 'Actions sur l’annonce',
    notSignedIn: 'Votre session est fermée. Connectez-vous et réessayez.',
    pauseFailed: 'Impossible de mettre l’annonce en pause. Veuillez réessayer.',
    resumeFailed: 'Impossible de réactiver l’annonce. Veuillez réessayer.',
    fillFailed: 'Impossible de marquer l’annonce comme louée. Veuillez réessayer.',
    deleteFailed: 'Impossible de supprimer l’annonce. Veuillez réessayer.',
  },

  post: {
    addressPlaceholder: '12 boulevard Rothschild',
    cityPlaceholder: 'Tel Aviv',
    addPhoto: 'Ajouter',
    removePhoto: 'Supprimer la photo',
    maxPhotos: (n: number) => `Vous pouvez ajouter jusqu’à ${n} photos.`,
    photoTooLarge: 'Une ou plusieurs photos dépassent 5\u00A0Mo.',
    yourListing: 'Votre annonce',
    close: 'Fermer',
  },
};
