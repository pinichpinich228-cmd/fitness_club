# Prime Fitness REST API (FastAPI)

Бэкенд-сервис для управления федеральной сетью премиальных фитнес-клубов.  
Предоставляет REST API для **веб-панели администратора (React / Ant Design)** и **мобильного приложения клиентов (Flutter / React Native)**.

---

## 🏗 Архитектура и технологии

- **Фреймворк**: [FastAPI](https://fastapi.tiangolo.com/) (Python 3.11+)
- **ORM / СУБД**: [SQLAlchemy 2.0](https://www.sqlalchemy.org/) + SQLite 3 (по умолчанию) / PostgreSQL 14+
- **Валидация данных**: [Pydantic v2](https://docs.pydantic.dev/)
- **Безопасность**: JWT Bearer Tokens (OAuth2), Passlib, ролевой контроль доступа (RBAC)
- **Документация**: Автоматический OpenAPI / Swagger UI (`/docs`) и ReDoc (`/redoc`)

---

## 📁 Структура проекта

```text
backend/
├── app/
│   ├── api/
│   │   ├── deps.py          # Зависимости: текущий пользователь (JWT), проверка ролей RBAC
│   │   └── v1/
│   │       ├── auth.py          # Авторизация (логин, JWT, профиль)
│   │       ├── clubs.py         # Клубы, города, инфраструктура
│   │       ├── clients.py       # Клиенты, профили, семейные связи (родитель/ребенок)
│   │       ├── memberships.py   # Тарифы, абонементы, операции заморозки
│   │       ├── schedule.py      # Расписание, бронирование, FIFO-очередь
│   │       ├── payments.py      # Кассовые чеки, история оплат
│   │       ├── analytics.py     # Сводные KPI для дашборда
│   │       └── router.py        # Сборка всех роутеров версии 1
│   ├── core/
│   │   ├── config.py        # Настройки приложения (.env, секретные ключи, пути)
│   │   ├── database.py      # Подключение к БД и сессии SQLAlchemy
│   │   └── security.py      # Хэширование паролей и генерация JWT
│   ├── models/              # Модели 26 таблиц базы данных (SQLAlchemy)
│   ├── schemas/             # Pydantic DTO схемы запросов и ответов
│   ├── services/            # Бизнес-логика (FIFO-очередь, заморозка карт)
│   └── main.py              # Точка входа FastAPI, CORS, middleware
├── requirements.txt         # Зависимости Python
├── .env.example             # Пример переменных окружения
├── .env                     # Локальные переменные окружения
├── test_api.py              # Автоматизированные тесты всех эндпоинтов
└── README.md                # Документация бэкенда
```

---

## 🚀 Быстрый запуск

### 1. Установка зависимостей
```bash
cd backend
pip install -r requirements.txt
```

### 2. Запуск сервера разработки (Uvicorn)
```bash
uvicorn app.main:app --reload --port 8000
```

Сервер запустится по адресу:  
- **API Root**: [http://localhost:8000](http://localhost:8000)
- **Интерактивный Swagger UI**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **ReDoc Документация**: [http://localhost:8000/redoc](http://localhost:8000/redoc)

---

## 🧪 Запуск автоматических тестов API

```bash
python test_api.py
```

Тест проверяет:
1. Доступность эндпоинта `/health`
2. Авторизацию и генерацию JWT токена
3. Получение профиля текущего пользователя
4. Каталог клубов и инфраструктуры
5. Списки клиентов и активных абонементов
6. Расписание тренировок и лист ожидания (FIFO)
7. Сводные метрики дашборда аналитики

---

## 🔑 Тестовые учетные записи

| Email | Пароль | Роль | Назначение |
|---|---|---|---|
| `admin@primefitness.ru` | `admin123` | `NETWORK_ADMIN` | Полный доступ ко всей сети |
| `reception.city@primefitness.ru` | `reception123` | `CLUB_ADMIN` | Администратор рецепции клуба |
| `sales.city@primefitness.ru` | `sales123` | `SALES_MANAGER` | Менеджер по продажам абонементов |
| `a.smirnov@primefitness.ru` | `trainer123` | `TRAINER` | Тренер (расписание и персоналки) |
| `a.sidorova@yandex.ru` | `client123` | `CLIENT` | Клиент (семейный профиль с ребенком) |
| `i.petrov@gmail.com` | `client123` | `CLIENT` | Клиент (активный Platinum абонемент) |
