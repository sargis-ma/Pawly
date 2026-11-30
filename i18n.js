/* Pawly translations.
 * To add a language (e.g. Armenian): copy the `en` block, rename it `hy`,
 * set `_name` and `_locale` ('hy-AM'), and translate the values.
 * Missing keys fall back to Russian.
 *
 * {name}-style placeholders are filled in by t(key, {name: ...}).
 * Plurals are objects keyed by Intl.PluralRules categories:
 *   ru: one / few / many / other,  en & hy: one / other.
 */
const I18N = {
  ru: {
    _name: 'Русский', _locale: 'ru-RU',

    'app.title': 'Pawly — уход за питомцами',

    /* navigation */
    'nav.today': 'Сегодня', 'nav.pets': 'Питомцы', 'nav.services': 'Услуги', 'nav.schedule': 'Записи', 'nav.more': 'Ещё',

    /* common */
    'common.save': 'Сохранить', 'common.cancel': 'Отмена', 'common.delete': 'Удалить', 'common.deleteConfirm': 'Удалить эту запись?',
    'common.saved': 'Сохранено', 'common.tryAgain': 'Повторить', 'common.edit': 'Редактировать', 'common.optional': 'необязательно',
    'common.shared': 'Общее', 'common.sharedAll': '🏠 Общее / все питомцы', 'common.allPets': 'Все питомцы',
    'common.addPetFirst': 'Сначала добавьте питомца', 'common.anyTime': 'Любое время',

    /* relative dates & ages */
    'rel.today': 'Сегодня', 'rel.tomorrow': 'Завтра', 'rel.yesterday': 'Вчера',
    'rel.overdue': {one: 'просрочено на {n} день', few: 'просрочено на {n} дня', many: 'просрочено на {n} дней', other: 'просрочено на {n} дня'},
    'rel.inDays': {one: 'Через {n} день', few: 'Через {n} дня', many: 'Через {n} дней', other: 'Через {n} дня'},
    'age.underMonth': 'младше месяца', 'age.months': '{n} мес.',
    'age.years': {one: '{n} год', few: '{n} года', many: '{n} лет', other: '{n} года'},

    /* units */
    'unit.kg': 'кг', 'unit.lb': 'фунт', 'unit.m': 'м', 'unit.km': 'км',
    'dur.min': '{n} мин', 'dur.h': '{n} ч', 'dur.days': {one: '{n} день', few: '{n} дня', many: '{n} дней', other: '{n} дня'},

    /* option lists */
    'species.dog': 'Собака', 'species.cat': 'Кошка', 'species.bird': 'Птица', 'species.rabbit': 'Кролик', 'species.fish': 'Рыбка',
    'species.reptile': 'Рептилия', 'species.rodent': 'Грызун', 'species.other': 'Другое',
    'sex.Female': 'Девочка', 'sex.Male': 'Мальчик',
    'task.feed': 'Кормление', 'task.walk': 'Прогулка / активность', 'task.meds': 'Лекарство', 'task.groom': 'Гигиена / уход',
    'task.play': 'Игры / дрессировка', 'task.other': 'Другое',
    'health.vaccine': 'Прививка', 'health.vet': 'Визит к ветеринару', 'health.medication': 'Лечение / препарат',
    'health.weight': 'Вес', 'health.symptom': 'Симптом / заметка',
    'exp.food': 'Корм и лакомства', 'exp.vet': 'Ветеринар и лекарства', 'exp.grooming': 'Груминг', 'exp.supplies': 'Товары и игрушки',
    'exp.insurance': 'Страховка', 'exp.other': 'Другое',
    'repeat.none': 'Не повторять', 'repeat.weekly': 'Каждую неделю', 'repeat.monthly': 'Каждый месяц', 'repeat.yearly': 'Каждый год',
    'placeType.vet': 'Ветклиника', 'placeType.grooming': 'Груминг', 'placeType.shop': 'Зоомагазин', 'placeType.hotel': 'Зоогостиница',
    'placeType.training': 'Дрессировка',

    /* home */
    'today.morning': 'Доброе утро', 'today.afternoon': 'Добрый день', 'today.evening': 'Добрый вечер',
    'today.next': 'Далее: {task} — {pet}', 'today.nextAt': 'Далее: {task} — {pet}, {time}', 'today.allDone': 'Все дела на сегодня сделаны 🎉',
    'today.statTasks': 'Задач выполнено сегодня', 'today.statWeek': 'Сроки в ближайшие 7 дней', 'today.statOverdue': 'Просрочено',
    'today.statSpent': 'Потрачено в этом месяце', 'today.attention': '⚠️ Требует внимания',
    'today.upcoming': 'Ближайшие 14 дней', 'today.addReminder': '+ Напоминание', 'today.nothing': 'Ничего не запланировано. Отдыхайте! 🌿',
    'today.markDone': 'Готово', 'today.logIt': 'Записать', 'today.due': 'Пора: {title}',
    'today.welcome': 'Добро пожаловать в Pawly 🐾', 'today.welcomeSub': 'Уход, здоровье и всё нужное для питомцев — в одном месте.',
    'today.welcomeCta': 'Добавьте первого питомца, чтобы начать.', 'today.addPet': '+ Добавить питомца',
    'routine.title': '{name}: распорядок дня', 'routine.progress': 'Выполнено {d} из {n}', 'routine.empty': 'Распорядок пока пуст',
    'routine.addTask': '+ Задача', 'routine.late': 'опоздание',
    'routine.hint': 'Добавьте кормление, прогулки, лекарства — отметки сбрасываются каждый день.',

    /* pets */
    'pets.title': 'Ваши питомцы', 'pets.count': {one: '{n} питомец', few: '{n} питомца', many: '{n} питомцев', other: '{n} питомца'},
    'pets.add': '+ Добавить питомца', 'pets.empty': 'Питомцев пока нет.', 'pets.addFirst': '+ Добавить первого питомца',
    'pets.dailyTasks': {one: '{n} задача в день', few: '{n} задачи в день', many: '{n} задач в день', other: '{n} задачи в день'},
    'pets.overdue': 'Просрочено: {n}', 'pets.upToDate': 'Всё в порядке',
    'pet.back': '← Все питомцы', 'pet.tabOverview': 'Обзор', 'pet.tabHealth': 'Здоровье',
    'pet.addHealth': '+ Запись о здоровье', 'pet.editProfile': 'Редактировать профиль', 'pet.profile': 'Профиль',
    'pet.species': 'Вид', 'pet.breed': 'Порода', 'pet.sex': 'Пол', 'pet.birthday': 'День рождения', 'pet.diet': 'Питание',
    'pet.vet': 'Ветклиника', 'pet.vetPhone': 'Телефон ветклиники', 'pet.microchip': 'Микрочип', 'pet.insurance': 'Страховка', 'pet.notes': 'Заметки',
    'pet.routine': 'Распорядок дня', 'pet.noTasks': 'Задач пока нет.', 'pet.spending': 'Расходы', 'pet.thisMonth': 'В этом месяце',
    'pet.thisYear': 'В этом году', 'pet.addExpense': '+ Добавить расход', 'pet.remove': 'Удалить питомца {name}',
    'pet.removeConfirm': 'Удалить питомца {name}? Вместе с ним удалятся распорядок, записи о здоровье, напоминания и расходы.',
    'pet.removed': 'Питомец {name} удалён', 'pet.added': 'Питомец {name} добавлен 🎉',
    'weight.title': 'Динамика веса', 'weight.add': '+ Взвешивание', 'weight.chartLabel': 'Вес по датам',
    'weight.latestOn': 'Последний: {v} — {date}. ', 'weight.none': 'Взвешиваний пока нет. ', 'weight.needTwo': 'Добавьте хотя бы два, чтобы увидеть динамику.',
    'weight.summary': 'Сейчас {v} · {ch} с {date}',

    /* health (inside pet profile) */
    'health.dueSoon': 'Сроки в ближайшие 60 дней', 'health.history': 'История здоровья', 'health.allTypes': 'Все типы',
    'health.noRecords': 'Записей о здоровье пока нет.', 'health.noMatch': 'Нет подходящих записей.',
    'health.pillOverdue': 'Просрочено · {when}', 'health.pillNext': 'Следующая · {date}', 'health.weighIn': 'Взвешивание',

    /* schedule */
    'schedule.title': 'Записи', 'schedule.sub': 'Визиты, дела и повторяющиеся напоминания. Сроки прививок и лечения — на главной и в профиле питомца.',
    'schedule.add': '+ Напоминание', 'schedule.overdue': 'Просрочено', 'schedule.today': 'Сегодня', 'schedule.week': 'Ближайшие 7 дней',
    'schedule.later': 'Позже', 'schedule.done': 'Недавно выполнено', 'schedule.empty': 'Нет предстоящих напоминаний.',
    'schedule.doneToast': 'Готово ✓', 'schedule.doneNext': 'Готово ✓ — следующее {date}',

    /* services */
    'services.title': 'Услуги', 'services.sub': 'Ветклиники, груминг, зоомагазины и гостиницы рядом с вами',
    'services.list': 'Список', 'services.map': 'Карта', 'services.viewLabel': 'Вид',
    'services.loadError': 'Не удалось загрузить список мест.',
    'services.loadErrorHint': 'Проверьте интернет. Если вы открыли index.html как файл, откройте приложение по его веб-адресу.',
    'services.loading': 'Загружаем места…', 'services.search': 'Что ищете?',
    'services.allTypes': 'Все типы', 'services.allDistricts': 'Все районы', 'services.district': 'Район', 'services.noDistrict': 'Район не указан',
    'services.openNow': '● Открыто сейчас', 'services.nearMe': '📍 Рядом со мной', 'services.nearMeOn': '📍 Рядом ✕', 'services.locating': '⏳ Определяем…',
    'services.count': {one: '{n} место', few: '{n} места', many: '{n} мест', other: '{n} места'},
    'services.noMatch': 'Ничего не найдено.', 'services.clear': 'Сбросить фильтры', 'services.from': 'от {p}',
    'services.geoUnavailable': 'Геолокация недоступна на этом устройстве', 'services.sorted': 'Отсортировано по расстоянию',
    'services.geoDenied': 'Доступ к геолокации запрещён — разрешите его в настройках браузера', 'services.geoFailed': 'Не удалось определить местоположение',
    'open.always': '● Круглосуточно', 'open.now': '● Открыто · до {time}', 'open.soon': '● Скоро закроется · до {time}', 'open.closed': 'Закрыто',
    'open.opensToday': 'Закрыто · откроется в {time}', 'open.opensTomorrow': 'Закрыто · откроется завтра в {time}', 'open.opensDay': 'Закрыто · откроется {day} в {time}',
    'open.short': 'Открыто', 'open.shortClosed': 'Закрыто',
    'map.loading': 'Загружаем карту…', 'map.offline': 'Для карты нужен интернет.', 'map.you': 'Вы здесь', 'map.attribution': 'участники',
    'place.back': '← Все услуги', 'place.call': '📞 Позвонить', 'place.route': '🧭 Маршрут', 'place.book': '📅 Записаться', 'place.bookSoon': 'Онлайн-запись — скоро',
    'place.about': 'О месте', 'place.address': 'Адрес', 'place.phone': 'Телефон', 'place.hours': 'Часы работы', 'place.allDay': 'Круглосуточно, без выходных',
    'place.dayOff': 'Выходной', 'place.services': 'Услуги и цены', 'place.noServices': 'Услуги не указаны.',
    'place.priceOnRequest': 'цена уточняется', 'place.free': 'Бесплатно',
    'place.source': 'Источник: {src} · цены и длительность примерные, уточняйте на месте.',
    'place.updated': 'Цены обновлены {date} · могут измениться, уточняйте на месте.',

    /* profile */
    'profile.title': 'Профиль', 'profile.back': '← Профиль', 'profile.expenses': 'Расходы', 'profile.expensesSub': 'Сколько стоят питомцы: по месяцам, категориям и питомцам',
    'profile.settings': 'Настройки', 'profile.settingsSub': 'Язык, единицы, резервная копия', 'profile.footer': 'Pawly · все данные хранятся на этом устройстве',

    /* expenses */
    'exp.title': 'Расходы', 'exp.sub': 'Сколько на самом деле стоят питомцы', 'exp.add': '+ Добавить расход',
    'exp.total': 'Всего за месяц', 'exp.purchases': 'Покупок', 'exp.vsPrev': 'К прошлому месяцу',
    'exp.byCategory': 'По категориям', 'exp.byPet': 'По питомцам', 'exp.sharedRow': '🏠 Общее', 'exp.noneMonth': 'В этом месяце расходов нет.',
    'exp.transactions': 'Операции', 'exp.noneLogged': 'За этот месяц расходов нет.',

    /* settings */
    'settings.title': 'Настройки', 'settings.sub': 'Данные хранятся только на этом устройстве.', 'settings.prefs': 'Параметры',
    'settings.language': 'Язык', 'settings.unit': 'Единица веса', 'settings.currency': 'Символ валюты',
    'settings.backup': 'Резервная копия', 'settings.backupSub': 'Сохраните все данные в файл — для резервной копии или чтобы передать ветеринару или ситтеру.',
    'settings.export': '⬇ Экспорт', 'settings.import': '⬆ Импорт', 'settings.demo': 'Загрузить демо-данные',
    'settings.demoConfirm': 'Заменить все данные демо-питомцами?', 'settings.demoDone': 'Демо-данные загружены',
    'settings.clear': 'Удалить все данные', 'settings.clearConfirm': 'Удалить ВСЕХ питомцев и все записи? Это нельзя отменить.',
    'settings.cleared': 'Все данные удалены', 'settings.restored': 'Резервная копия восстановлена', 'settings.badFile': 'Этот файл не является резервной копией Pawly.',

    /* forms */
    'form.petNew': 'Новый питомец', 'form.petEdit': 'Изменить: {name}', 'form.name': 'Кличка', 'form.namePh': 'например, Белла',
    'form.breedPh': 'например, лабрадор', 'form.dietPh': 'Корм, порция, аллергии…', 'form.notesPh': 'Характер, аллергии, поведение…',
    'form.taskNew': 'Новая ежедневная задача', 'form.taskEdit': 'Изменить задачу', 'form.task': 'Задача',
    'form.taskPh': 'например, завтрак, вечерняя прогулка, укол инсулина', 'form.pet': 'Питомец', 'form.type': 'Тип', 'form.time': 'Время (необязательно)',
    'form.healthNew': 'Новая запись о здоровье', 'form.healthEdit': 'Изменить запись', 'form.title': 'Название',
    'form.titlePh': 'например, бешенство, чистка зубов, хромота', 'form.date': 'Дата', 'form.nextDue': 'Следующий срок (необязательно)',
    'form.weight': 'Вес ({unit})', 'form.remNew': 'Новое напоминание', 'form.remEdit': 'Изменить напоминание', 'form.what': 'Что',
    'form.whatPh': 'например, визит к ветеринару, купить наполнитель', 'form.for': 'Для кого', 'form.repeat': 'Повтор',
    'form.remNotesPh': 'Адрес, что взять с собой…', 'form.expNew': 'Новый расход', 'form.expEdit': 'Изменить расход',
    'form.amount': 'Сумма ({cur})', 'form.category': 'Категория', 'form.description': 'Описание', 'form.descriptionPh': 'например, мешок корма 15 кг',

    /* today screen */
    'nav.profile': 'Профиль',
    'age.y': {one: '{n} год', few: '{n} года', many: '{n} лет', other: '{n} года'},
    'age.m': {one: '{n} месяц', few: '{n} месяца', many: '{n} месяцев', other: '{n} месяца'},
    'age.d': {one: '{n} день', few: '{n} дня', many: '{n} дней', other: '{n} дня'},
    'health.grooming': 'Груминг',
    'today.hello': '{greet}, {name}\u00a0👋', 'today.helloAnon': '{greet}\u00a0👋',
    'today.birthday': '🎂 Сегодня день рождения!', 'today.addPhoto': '📷 Добавить фото',
    'today.prevPet': 'Предыдущий питомец', 'today.nextPet': 'Следующий питомец', 'today.showPet': 'Показать: {name}',
    'ring.food': 'Еда', 'ring.walk': 'Прогулка', 'ring.care': 'Внимание', 'ring.none': 'нет задач', 'ring.count': '{d} из {n}',
    'today.rings': 'Кольца дня', 'today.tapHint': 'Одно касание — и задача выполнена',
    'today.noTasks': 'Добавьте задачи распорядка — кормление, прогулки, игры — и кольца оживут.',
    'today.allClosed': 'Все кольца закрыты! 🎉',
    'streak.days': {one: '🔥 {n} день подряд все кольца закрыты', few: '🔥 {n} дня подряд все кольца закрыты', many: '🔥 {n} дней подряд все кольца закрыты', other: '🔥 {n} дня подряд все кольца закрыты'},
    'streak.continue': 'Закройте кольца сегодня — и серия продолжится',
    'streak.start': 'Закройте все кольца сегодня — и начнётся новая серия ✨',
    'nudge.title': 'Пора', 'nudge.allGood': 'Сейчас ничего не горит — всё под контролем 🌿',
    'nudge.vaccine': '{pet}: прививка «{title}» — {when}', 'nudge.vaccineSub': 'Лучше записаться в ветклинику заранее',
    'nudge.med': '{pet}: {title} — {when}', 'nudge.medSub': 'Профилактика по графику',
    'nudge.grooming': '{pet}: груминг был {ago}', 'nudge.groomingNever': '{pet}: когда был последний груминг?', 'nudge.groomingSub': 'Обычно его делают раз в 4–6 недель',
    'nudge.weight': '{pet}: последний раз взвешивали {ago}', 'nudge.weightNever': '{pet}: вес ещё не записан',
    'nudge.weightSub': 'Регулярное взвешивание помогает вовремя заметить изменения',
    'nudge.weeksAgo': {one: '{n} неделю назад', few: '{n} недели назад', many: '{n} недель назад', other: '{n} недели назад'},
    'nudge.daysAgo': {one: '{n} день назад', few: '{n} дня назад', many: '{n} дней назад', other: '{n} дня назад'},
    'nudge.findVet': 'Найти ветклинику', 'nudge.findGroomer': 'Найти груминг', 'nudge.done': 'Уже сделали', 'nudge.logWeight': 'Записать вес',
    'today.week': 'Записи на неделю', 'today.weekEmpty': 'На этой неделе записей нет',
    'profile.name': 'Ваше имя', 'profile.namePh': 'Как вас зовут?', 'profile.statPets': 'Питомцев',
    'profile.statStreak': 'Лучшая серия, дней', 'profile.statSpent': 'Расходы за месяц',
    'settings.theme': 'Тема', 'theme.system': 'Как в системе', 'theme.light': 'Светлая', 'theme.dark': 'Тёмная',
    'theme.toDark': 'Включить тёмную тему', 'theme.toLight': 'Включить светлую тему',
    'pet.age': 'Возраст', 'pets.weightPill': 'Вес {v}', 'services.filters': 'Фильтры',
    'tile.weight': 'Вес', 'tile.task': 'Задача', 'tile.expense': 'Расход', 'tile.grooming': 'Груминг',
    'form.photo': 'Фото', 'form.photoAdd': '📷 Выбрать фото', 'form.photoChange': 'Заменить фото', 'form.photoRemove': 'Убрать',
    'form.photoError': 'Не удалось открыть это фото',
    'common.storageFull': 'Не хватает места на устройстве — фото не сохранено. Попробуйте другое фото.',

    /* demo data */
    'seed.luna': 'Луна', 'seed.milo': 'Мило', 'seed.golden': 'Золотистый ретривер', 'seed.tabby': 'Табби',
    'seed.lunaFood': 'Сухой корм с лососем и рисом — 2 стакана в день', 'seed.miloFood': 'Утром влажный корм, вечером сухой',
    'seed.vet': 'Ветклиника «Зелёная лапа»', 'seed.insurance': 'ЗооЗащита — полис № 48211',
    'seed.lunaNotes': 'Обожает апорт. Лёгкая скованность в бёдрах — принимает добавку для суставов.', 'seed.miloNotes': 'Только дома. Стесняется незнакомых.',
    'seed.breakfast': 'Завтрак', 'seed.joint': 'Добавка для суставов', 'seed.morningWalk': 'Утренняя прогулка (30 мин)', 'seed.dinner': 'Ужин',
    'seed.eveningWalk': 'Вечерняя прогулка', 'seed.wetBreakfast': 'Влажный корм на завтрак', 'seed.water': 'Свежая вода', 'seed.play': 'Игры',
    'seed.litter': 'Почистить лоток',
    'seed.rabies': 'Бешенство', 'seed.rabiesNote': 'Вакцина на 3 года', 'seed.checkup': 'Ежегодный осмотр', 'seed.checkupNote': 'Всё хорошо. Следить за бёдрами и весом.',
    'seed.heartworm': 'Профилактика дирофиляриоза', 'seed.heartwormNote': 'Жевательная таблетка раз в месяц',
    'seed.fvrcpNote': 'Ревакцинация просрочена', 'seed.flea': 'Обработка от блох и клещей', 'seed.fleaNote': 'Капли на холку',
    'seed.sneezing': 'Чихание', 'seed.sneezingNote': 'Слабое, прошло через 2 дня.',
    'seed.groomingAppt': 'Запись на груминг', 'seed.salon': 'Салон «Пушистик»', 'seed.vetVisit': 'Ветеринар — ревакцинация FVRCP',
    'seed.orderFood': 'Заказать корм', 'seed.nails': 'Подстричь когти',
    'seed.kibble': 'Мешок сухого корма', 'seed.wetCase': 'Упаковка влажного корма', 'seed.checkupExp': 'Осмотр + прививка DHPP',
    'seed.scratcher': 'Когтеточка', 'seed.chews': 'Жевательные игрушки', 'seed.fleaExp': 'Капли от блох', 'seed.premium': 'Ежемесячный взнос',
    'seed.treats': 'Лакомства для дрессировки'
  },

  en: {
    _name: 'English', _locale: 'en-US',

    'app.title': 'Pawly — Pet Care',

    'nav.today': 'Today', 'nav.pets': 'Pets', 'nav.services': 'Services', 'nav.schedule': 'Appointments', 'nav.more': 'More',

    'common.save': 'Save', 'common.cancel': 'Cancel', 'common.delete': 'Delete', 'common.deleteConfirm': 'Delete this item?',
    'common.saved': 'Saved', 'common.tryAgain': 'Try again', 'common.edit': 'Edit', 'common.optional': 'optional',
    'common.shared': 'Shared', 'common.sharedAll': '🏠 Shared / all pets', 'common.allPets': 'All pets',
    'common.addPetFirst': 'Add a pet first', 'common.anyTime': 'Any time',

    'rel.today': 'Today', 'rel.tomorrow': 'Tomorrow', 'rel.yesterday': 'Yesterday',
    'rel.overdue': {one: '{n} day overdue', other: '{n} days overdue'},
    'rel.inDays': {one: 'In {n} day', other: 'In {n} days'},
    'age.underMonth': 'under 1 month', 'age.months': '{n} mo',
    'age.years': {one: '{n} yr', other: '{n} yrs'},

    'unit.kg': 'kg', 'unit.lb': 'lb', 'unit.m': 'm', 'unit.km': 'km',
    'dur.min': '{n} min', 'dur.h': '{n} h', 'dur.days': {one: '{n} day', other: '{n} days'},

    'species.dog': 'Dog', 'species.cat': 'Cat', 'species.bird': 'Bird', 'species.rabbit': 'Rabbit', 'species.fish': 'Fish',
    'species.reptile': 'Reptile', 'species.rodent': 'Rodent', 'species.other': 'Other',
    'sex.Female': 'Female', 'sex.Male': 'Male',
    'task.feed': 'Feeding', 'task.walk': 'Walk / exercise', 'task.meds': 'Medication', 'task.groom': 'Grooming / hygiene',
    'task.play': 'Play / training', 'task.other': 'Other',
    'health.vaccine': 'Vaccination', 'health.vet': 'Vet visit', 'health.medication': 'Medication / treatment',
    'health.weight': 'Weight', 'health.symptom': 'Symptom / note',
    'exp.food': 'Food & treats', 'exp.vet': 'Vet & meds', 'exp.grooming': 'Grooming', 'exp.supplies': 'Supplies & toys',
    'exp.insurance': 'Insurance', 'exp.other': 'Other',
    'repeat.none': 'Does not repeat', 'repeat.weekly': 'Every week', 'repeat.monthly': 'Every month', 'repeat.yearly': 'Every year',
    'placeType.vet': 'Vet clinic', 'placeType.grooming': 'Grooming', 'placeType.shop': 'Pet shop', 'placeType.hotel': 'Pet hotel',
    'placeType.training': 'Training',

    'today.morning': 'Good morning', 'today.afternoon': 'Good afternoon', 'today.evening': 'Good evening',
    'today.next': 'Next up: {task} for {pet}', 'today.nextAt': 'Next up: {task} for {pet} at {time}', 'today.allDone': 'Every task is done for today 🎉',
    'today.statTasks': 'Care tasks done today', 'today.statWeek': 'Due in the next 7 days', 'today.statOverdue': 'Overdue',
    'today.statSpent': 'Spent this month', 'today.attention': '⚠️ Needs attention',
    'today.upcoming': 'Coming up · next 14 days', 'today.addReminder': '+ Reminder', 'today.nothing': 'Nothing scheduled. Enjoy the quiet! 🌿',
    'today.markDone': 'Mark done', 'today.logIt': 'Log it', 'today.due': '{title} due',
    'today.welcome': 'Welcome to Pawly 🐾', 'today.welcomeSub': "Your pets' care, health and needs in one place.",
    'today.welcomeCta': 'Add your first pet to get started.', 'today.addPet': '+ Add a pet',
    'routine.title': "{name}'s day", 'routine.progress': '{d} of {n} done', 'routine.empty': 'No routine yet',
    'routine.addTask': '+ Task', 'routine.late': 'late',
    'routine.hint': 'Add feeding, walks, meds and more — they reset every day.',

    'pets.title': 'Your pets', 'pets.count': {one: '{n} pet', other: '{n} pets'},
    'pets.add': '+ Add pet', 'pets.empty': 'No pets yet.', 'pets.addFirst': '+ Add your first pet',
    'pets.dailyTasks': {one: '{n} daily task', other: '{n} daily tasks'},
    'pets.overdue': '{n} overdue', 'pets.upToDate': 'Up to date',
    'pet.back': '← All pets', 'pet.tabOverview': 'Overview', 'pet.tabHealth': 'Health',
    'pet.addHealth': '+ Health record', 'pet.editProfile': 'Edit profile', 'pet.profile': 'Profile',
    'pet.species': 'Species', 'pet.breed': 'Breed', 'pet.sex': 'Sex', 'pet.birthday': 'Birthday', 'pet.diet': 'Diet',
    'pet.vet': 'Vet', 'pet.vetPhone': 'Vet phone', 'pet.microchip': 'Microchip', 'pet.insurance': 'Insurance', 'pet.notes': 'Notes',
    'pet.routine': 'Daily routine', 'pet.noTasks': 'No routine tasks yet.', 'pet.spending': 'Spending', 'pet.thisMonth': 'This month',
    'pet.thisYear': 'This year', 'pet.addExpense': '+ Add expense', 'pet.remove': 'Remove {name}',
    'pet.removeConfirm': 'Remove {name}? This also deletes their routine, health records, reminders and expenses.',
    'pet.removed': '{name} removed', 'pet.added': '{name} added 🎉',
    'weight.title': 'Weight trend', 'weight.add': '+ Weigh-in', 'weight.chartLabel': 'Weight over time',
    'weight.latestOn': 'Latest: {v} on {date}. ', 'weight.none': 'No weigh-ins yet. ', 'weight.needTwo': 'Log at least two to see a trend.',
    'weight.summary': 'Latest {v} · {ch} since {date}',

    'health.dueSoon': 'Due within 60 days', 'health.history': 'Health history', 'health.allTypes': 'All types',
    'health.noRecords': 'No health records yet.', 'health.noMatch': 'No records match.',
    'health.pillOverdue': 'Overdue · {when}', 'health.pillNext': 'Next · {date}', 'health.weighIn': 'Weigh-in',

    'schedule.title': 'Appointments', 'schedule.sub': 'Appointments, errands and recurring reminders. Health due dates show on Home and in each pet’s profile.',
    'schedule.add': '+ Reminder', 'schedule.overdue': 'Overdue', 'schedule.today': 'Today', 'schedule.week': 'Next 7 days',
    'schedule.later': 'Later', 'schedule.done': 'Recently completed', 'schedule.empty': 'No upcoming reminders.',
    'schedule.doneToast': 'Done ✓', 'schedule.doneNext': 'Done ✓ — next one {date}',

    'services.title': 'Services', 'services.sub': 'Vets, groomers, pet shops, hotels and trainers near you',
    'services.list': 'List', 'services.map': 'Map', 'services.viewLabel': 'View',
    'services.loadError': "Couldn't load the list of places.",
    'services.loadErrorHint': 'Check your connection — or if you opened index.html as a file, open the app from its web address instead.',
    'services.loading': 'Loading places…', 'services.search': 'What are you looking for?',
    'services.allTypes': 'All types', 'services.allDistricts': 'All districts', 'services.district': 'District', 'services.noDistrict': 'District not specified',
    'services.openNow': '● Open now', 'services.nearMe': '📍 Near me', 'services.nearMeOn': '📍 Near me ✕', 'services.locating': '⏳ Locating…',
    'services.count': {one: '{n} place', other: '{n} places'},
    'services.noMatch': 'No places match.', 'services.clear': 'Clear filters', 'services.from': 'from {p}',
    'services.geoUnavailable': 'Location is not available on this device', 'services.sorted': 'Sorted by distance from you',
    'services.geoDenied': 'Location access was denied — allow it in your browser settings', 'services.geoFailed': "Couldn't get your location",
    'open.always': '● Open 24/7', 'open.now': '● Open now · until {time}', 'open.soon': '● Closes soon · until {time}', 'open.closed': 'Closed',
    'open.opensToday': 'Closed · opens {time}', 'open.opensTomorrow': 'Closed · opens tomorrow {time}', 'open.opensDay': 'Closed · opens {day} {time}',
    'open.short': 'Open now', 'open.shortClosed': 'Closed',
    'map.loading': 'Loading map…', 'map.offline': 'The map needs an internet connection.', 'map.you': 'You are here', 'map.attribution': 'contributors',
    'place.back': '← All services', 'place.call': '📞 Call', 'place.route': '🧭 Directions', 'place.book': '📅 Book', 'place.bookSoon': 'Online booking is coming soon',
    'place.about': 'About', 'place.address': 'Address', 'place.phone': 'Phone', 'place.hours': 'Opening hours', 'place.allDay': 'Open 24 hours, every day',
    'place.dayOff': 'Closed', 'place.services': 'Services & prices', 'place.noServices': 'No services listed.',
    'place.priceOnRequest': 'Price on request', 'place.free': 'Free',
    'place.source': 'Source: {src} · prices and durations are approximate, check with the place.',
    'place.updated': 'Prices updated {date} · may change, check with the place.',

    'profile.title': 'Profile', 'profile.back': '← Profile', 'profile.expenses': 'Expenses', 'profile.expensesSub': 'What your pets cost: by month, category and pet',
    'profile.settings': 'Settings', 'profile.settingsSub': 'Language, units, backup', 'profile.footer': 'Pawly · all data is stored on this device',

    'exp.title': 'Expenses', 'exp.sub': 'Know what your pets really cost', 'exp.add': '+ Add expense',
    'exp.total': 'Total this month', 'exp.purchases': 'Purchases', 'exp.vsPrev': 'vs. previous month',
    'exp.byCategory': 'By category', 'exp.byPet': 'By pet', 'exp.sharedRow': '🏠 Shared', 'exp.noneMonth': 'No spending this month.',
    'exp.transactions': 'Transactions', 'exp.noneLogged': 'No expenses logged for this month.',

    'settings.title': 'Settings', 'settings.sub': 'Your data is stored privately on this device.', 'settings.prefs': 'Preferences',
    'settings.language': 'Language', 'settings.unit': 'Weight unit', 'settings.currency': 'Currency symbol',
    'settings.backup': 'Backup & restore', 'settings.backupSub': 'Export everything as a file — handy for backups or sharing with a pet sitter or vet.',
    'settings.export': '⬇ Export backup', 'settings.import': '⬆ Import backup', 'settings.demo': 'Load demo data',
    'settings.demoConfirm': 'Replace all data with the demo pets?', 'settings.demoDone': 'Demo data loaded',
    'settings.clear': 'Clear all data', 'settings.clearConfirm': 'Delete ALL pets and records? This cannot be undone.',
    'settings.cleared': 'All data cleared', 'settings.restored': 'Backup restored', 'settings.badFile': 'That file is not a valid Pawly backup.',

    'form.petNew': 'Add a pet', 'form.petEdit': 'Edit {name}', 'form.name': 'Name', 'form.namePh': 'e.g. Bella',
    'form.breedPh': 'e.g. Labrador', 'form.dietPh': 'Brand, amount, allergies…', 'form.notesPh': 'Personality, allergies, behaviour…',
    'form.taskNew': 'New daily task', 'form.taskEdit': 'Edit routine task', 'form.task': 'Task',
    'form.taskPh': 'e.g. Breakfast, Evening walk, Insulin shot', 'form.pet': 'Pet', 'form.type': 'Type', 'form.time': 'Time (optional)',
    'form.healthNew': 'New health record', 'form.healthEdit': 'Edit health record', 'form.title': 'Title',
    'form.titlePh': 'e.g. Rabies, Dental cleaning, Limping', 'form.date': 'Date', 'form.nextDue': 'Next due (optional)',
    'form.weight': 'Weight ({unit})', 'form.remNew': 'New reminder', 'form.remEdit': 'Edit reminder', 'form.what': 'What',
    'form.whatPh': 'e.g. Vet appointment, Buy litter', 'form.for': 'For', 'form.repeat': 'Repeat',
    'form.remNotesPh': 'Location, what to bring…', 'form.expNew': 'New expense', 'form.expEdit': 'Edit expense',
    'form.amount': 'Amount ({cur})', 'form.category': 'Category', 'form.description': 'Description', 'form.descriptionPh': 'e.g. 15 kg kibble bag',

    'nav.profile': 'Profile',
    'age.y': {one: '{n} year', other: '{n} years'}, 'age.m': {one: '{n} month', other: '{n} months'}, 'age.d': {one: '{n} day', other: '{n} days'},
    'health.grooming': 'Grooming',
    'today.hello': '{greet}, {name}\u00a0👋', 'today.helloAnon': '{greet}\u00a0👋',
    'today.birthday': '🎂 Happy birthday today!', 'today.addPhoto': '📷 Add photo',
    'today.prevPet': 'Previous pet', 'today.nextPet': 'Next pet', 'today.showPet': 'Show {name}',
    'ring.food': 'Food', 'ring.walk': 'Walk', 'ring.care': 'Attention', 'ring.none': 'no tasks', 'ring.count': '{d} of {n}',
    'today.rings': 'Daily rings', 'today.tapHint': 'One tap marks a task done',
    'today.noTasks': 'Add routine tasks — feeding, walks, play — and the rings come alive.',
    'today.allClosed': 'All rings closed! 🎉',
    'streak.days': {one: '🔥 {n} day in a row with all rings closed', other: '🔥 {n} days in a row with all rings closed'},
    'streak.continue': 'Close the rings today to keep it going',
    'streak.start': 'Close all rings today to start a new streak ✨',
    'nudge.title': "It's time", 'nudge.allGood': 'Nothing urgent right now — all under control 🌿',
    'nudge.vaccine': '{pet}: {title} vaccine — {when}', 'nudge.vaccineSub': 'Book a vet visit ahead of time',
    'nudge.med': '{pet}: {title} — {when}', 'nudge.medSub': 'Preventive care on schedule',
    'nudge.grooming': '{pet}: last groomed {ago}', 'nudge.groomingNever': '{pet}: when was the last grooming?', 'nudge.groomingSub': 'Usually every 4–6 weeks',
    'nudge.weight': '{pet}: last weighed {ago}', 'nudge.weightNever': "{pet}: weight hasn't been logged yet",
    'nudge.weightSub': 'Regular weigh-ins help you spot changes early',
    'nudge.weeksAgo': {one: '{n} week ago', other: '{n} weeks ago'}, 'nudge.daysAgo': {one: '{n} day ago', other: '{n} days ago'},
    'nudge.findVet': 'Find a vet', 'nudge.findGroomer': 'Find a groomer', 'nudge.done': 'Already done', 'nudge.logWeight': 'Log weight',
    'today.week': 'This week', 'today.weekEmpty': 'No appointments this week',
    'profile.name': 'Your name', 'profile.namePh': "What's your name?", 'profile.statPets': 'Pets',
    'profile.statStreak': 'Best streak, days', 'profile.statSpent': 'Spent this month',
    'settings.theme': 'Theme', 'theme.system': 'Same as device', 'theme.light': 'Light', 'theme.dark': 'Dark',
    'theme.toDark': 'Switch to dark theme', 'theme.toLight': 'Switch to light theme',
    'pet.age': 'Age', 'pets.weightPill': 'Weight {v}', 'services.filters': 'Filters',
    'tile.weight': 'Weight', 'tile.task': 'Task', 'tile.expense': 'Expense', 'tile.grooming': 'Grooming',
    'form.photo': 'Photo', 'form.photoAdd': '📷 Choose photo', 'form.photoChange': 'Change photo', 'form.photoRemove': 'Remove',
    'form.photoError': "Couldn't open this photo",
    'common.storageFull': 'Not enough space on this device — the photo was not saved. Try another photo.',

    'seed.luna': 'Luna', 'seed.milo': 'Milo', 'seed.golden': 'Golden Retriever', 'seed.tabby': 'Tabby',
    'seed.lunaFood': 'Salmon & rice kibble — 2 cups/day', 'seed.miloFood': 'Wet food AM, dry food PM',
    'seed.vet': 'Green Paw Vet Clinic', 'seed.insurance': 'PetShield — Policy #48211',
    'seed.lunaNotes': 'Loves fetch. Mild hip stiffness, on a joint supplement.', 'seed.miloNotes': 'Indoor only. Shy with strangers.',
    'seed.breakfast': 'Breakfast', 'seed.joint': 'Joint supplement', 'seed.morningWalk': 'Morning walk (30 min)', 'seed.dinner': 'Dinner',
    'seed.eveningWalk': 'Evening walk', 'seed.wetBreakfast': 'Wet food breakfast', 'seed.water': 'Fresh water', 'seed.play': 'Play session',
    'seed.litter': 'Clean litter box',
    'seed.rabies': 'Rabies', 'seed.rabiesNote': '3-year vaccine', 'seed.checkup': 'Annual check-up', 'seed.checkupNote': 'All good. Watch the hips; keep weight stable.',
    'seed.heartworm': 'Heartworm prevention', 'seed.heartwormNote': 'Monthly chewable',
    'seed.fvrcpNote': 'Booster overdue', 'seed.flea': 'Flea & tick treatment', 'seed.fleaNote': 'Topical',
    'seed.sneezing': 'Sneezing', 'seed.sneezingNote': 'Mild, cleared up after 2 days.',
    'seed.groomingAppt': 'Grooming appointment', 'seed.salon': 'Fluffy Salon', 'seed.vetVisit': 'Vet visit — FVRCP booster',
    'seed.orderFood': 'Order pet food', 'seed.nails': 'Trim nails',
    'seed.kibble': 'Kibble bag', 'seed.wetCase': 'Wet food case', 'seed.checkupExp': 'Annual check-up + DHPP',
    'seed.scratcher': 'Scratching post', 'seed.chews': 'Chew toys', 'seed.fleaExp': 'Flea treatment', 'seed.premium': 'Monthly premium',
    'seed.treats': 'Training treats'
  }
};

const DEFAULT_LANG = 'ru';
let LANG = DEFAULT_LANG;
const locale = () => I18N[LANG]?._locale || I18N[DEFAULT_LANG]._locale;
const hasT = key => key in (I18N[LANG] || {}) || key in I18N[DEFAULT_LANG];

/** Translate `key`, filling {placeholders} from `p`; picks the plural form by p.n. */
function t(key, p = {}){
  let v = I18N[LANG]?.[key] ?? I18N[DEFAULT_LANG][key] ?? key;
  if(typeof v === 'object') v = v[new Intl.PluralRules(locale()).select(p.n ?? 0)] ?? v.other;
  return String(v).replace(/\{(\w+)\}/g, (_, k) => p[k] ?? '');
}
function setLang(l){
  LANG = I18N[l] ? l : DEFAULT_LANG;
  document.documentElement.lang = LANG;
  document.title = t('app.title');
}
