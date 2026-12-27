import type { AccountCopy } from '../../accountCopy';

const plural = (n: number, one: string, few: string, many: string): string => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};

export const ru: AccountCopy = {
  auth: {
    reasons: {
      save: {
        title: 'Зарегистрируйтесь, чтобы сохранить объявление',
        subtitle: 'Держите понравившиеся объявления в одном месте.',
      },
      contact: {
        title: 'Зарегистрируйтесь, чтобы связаться с автором объявления',
        subtitle: 'Вы напишете ему в Facebook, где было опубликовано объявление.',
      },
      general: {
        title: 'Присоединяйтесь к SubHub',
        subtitle: 'Сохраняйте объявления и связывайтесь с их авторами.',
      },
      alerts: {
        title: 'Войдите, чтобы записаться в лист ожидания уведомлений',
        subtitle: 'Мы сохраним ваш поиск в вашем аккаунте.',
      },
    },
    welcomeBack: 'С возвращением',
    continueWithGoogle: 'Продолжить с Google',
    continueWithEmail: 'Продолжить с электронной почтой',
    haveAccount: 'Уже есть аккаунт?',
    signInLink: 'Войти',
    tagline: 'Это займёт несколько секунд. Бесплатно.',
    signUpTab: 'Регистрация',
    logInTab: 'Вход',
    namePlaceholder: 'Имя и фамилия',
    emailPlaceholder: 'Электронная почта',
    passwordPlaceholder: 'Пароль',
    createAccount: 'Создать аккаунт',
    signInSubmit: 'Войти',
    otherOptions: 'Другие способы входа',
    close: 'Закрыть',
    emailRequired: 'Укажите электронную почту.',
    emailInvalid: 'Введите корректный адрес электронной почты.',
    passwordRequired: 'Введите пароль.',
    passwordTooShort: (n: number) => `Пароль должен содержать не менее ${n} ${plural(n, 'символа', 'символов', 'символов')}.`,
    nameRequired: 'Укажите имя.',
    errors: {
      'not-configured': 'Вход сейчас недоступен.',
      'invalid-credentials': 'Неверная электронная почта или пароль.',
      'invalid-email': 'Введите корректный адрес электронной почты.',
      'email-in-use': 'Этот адрес уже зарегистрирован. Попробуйте войти.',
      'weak-password': 'Пароль слишком простой. Попробуйте подлиннее.',
      'popup-blocked': 'Браузер заблокировал окно входа. Разрешите всплывающие окна и попробуйте ещё раз.',
      'popup-redirect': 'Окно входа заблокировано. Перенаправляем вас, чтобы завершить вход…',
      cancelled: 'Вход отменён.',
      network: 'Ошибка сети. Проверьте подключение и попробуйте ещё раз.',
      'too-many-requests': 'Слишком много попыток. Подождите несколько минут и попробуйте ещё раз.',
      'signup-failed': 'Не удалось создать аккаунт. Попробуйте ещё раз.',
      'provider-failed': 'Не удалось войти. Попробуйте ещё раз.',
      unknown: 'Что-то пошло не так. Попробуйте ещё раз.',
    },
  },

  saved: {
    removeFromSaved: 'Убрать из сохранённых',
    perMonth: '/мес.',
    savedCount: (n: number) => `Сохранено: ${n.toLocaleString('ru')}`,
  },

  profile: {
    memberSince: (date: string) => `С нами с ${date}`,
    loading: 'Загрузка…',
    signingOut: 'Выходим…',
    userFallback: 'Пользователь',
  },

  messages: {
    subtitle: 'Ваши переписки с арендодателями.',
    comingSoon: 'Скоро',
    findListing: 'Найти объявление',
    backToMessages: 'Назад к сообщениям',
    comingSoonTitle: 'Сообщения скоро появятся',
    comingSoonBody: 'Сообщения внутри приложения уже в работе. Пока связывайтесь с арендодателями напрямую через исходный пост.',
    browseListings: 'Смотреть объявления',
  },

  listingActions: {
    menuLabel: 'Действия с объявлением',
    notSignedIn: 'Вы вышли из аккаунта. Войдите и попробуйте ещё раз.',
    pauseFailed: 'Не удалось приостановить объявление. Попробуйте ещё раз.',
    resumeFailed: 'Не удалось возобновить объявление. Попробуйте ещё раз.',
    fillFailed: 'Не удалось отметить объявление как сданное. Попробуйте ещё раз.',
    deleteFailed: 'Не удалось удалить объявление. Попробуйте ещё раз.',
  },

  post: {
    addressPlaceholder: 'бульвар Ротшильда, 12',
    cityPlaceholder: 'Тель-Авив',
    addPhoto: 'Добавить',
    removePhoto: 'Удалить фото',
    maxPhotos: (n: number) => `Можно добавить не больше ${n} ${plural(n, 'фотографии', 'фотографий', 'фотографий')}.`,
    photoTooLarge: 'Одна или несколько фотографий больше 5 МБ.',
    yourListing: 'Ваше объявление',
    close: 'Закрыть',
  },
};
