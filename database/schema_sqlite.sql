-- ============================================================================
-- БАЗА ДАННЫХ СЕТИ ФИТНЕС-КЛУБОВ ПРЕМИУМ-КЛАССА
-- СУБД: SQLite 3
-- ============================================================================

PRAGMA foreign_keys = ON;

-- ============================================================================
-- 1. СПРАВОЧНИКИ, ГОРОДА, КЛУБЫ И ИНФРАСТРУКТУРА
-- ============================================================================

CREATE TABLE IF NOT EXISTS cities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    timezone TEXT NOT NULL DEFAULT 'Europe/Moscow',
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS clubs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    city_id INTEGER NOT NULL REFERENCES cities(id) ON DELETE RESTRICT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    address TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    opening_hours TEXT NOT NULL DEFAULT '07:00 - 23:00',
    latitude REAL,
    longitude REAL,
    description TEXT,
    main_photo_url TEXT,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS facilities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    icon TEXT,
    description TEXT
);

CREATE TABLE IF NOT EXISTS club_facilities (
    club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    facility_id INTEGER NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    description_override TEXT,
    PRIMARY KEY (club_id, facility_id)
);

CREATE TABLE IF NOT EXISTS rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    room_type TEXT NOT NULL DEFAULT 'GROUP_STUDIO',
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    UNIQUE (club_id, name)
);

-- ============================================================================
-- 2. ПОЛЬЗОВАТЕЛИ, РОЛИ, ПРОФИЛИ И РОДИТЕЛЬСКИЙ ДОСТУП
-- ============================================================================

CREATE TABLE IF NOT EXISTS roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE CHECK (code IN ('CLIENT', 'TRAINER', 'CLUB_ADMIN', 'NETWORK_ADMIN', 'SALES_MANAGER', 'ACCOUNTANT')),
    name TEXT NOT NULL,
    description TEXT
);

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    middle_name TEXT,
    home_club_id INTEGER REFERENCES clubs(id) ON DELETE SET NULL,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS client_profiles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    birth_date TEXT,
    gender TEXT CHECK (gender IN ('MALE', 'FEMALE', 'OTHER')),
    avatar_url TEXT,
    emergency_contact_name TEXT,
    emergency_contact_phone TEXT,
    medical_clearance INTEGER NOT NULL DEFAULT 0 CHECK (medical_clearance IN (0, 1)),
    medical_notes TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS family_relations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    parent_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    child_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    relationship_type TEXT NOT NULL DEFAULT 'PARENT',
    can_manage_bookings INTEGER NOT NULL DEFAULT 1 CHECK (can_manage_bookings IN (0, 1)),
    can_manage_membership INTEGER NOT NULL DEFAULT 1 CHECK (can_manage_membership IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (parent_user_id, child_user_id),
    CHECK (parent_user_id <> child_user_id)
);

-- Запрос на семейную связь: ребёнок подтверждает родителя перед появлением связи
CREATE TABLE IF NOT EXISTS family_link_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    parent_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    child_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    relationship_type TEXT NOT NULL DEFAULT 'PARENT',
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED', 'REJECTED')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    confirmed_at TEXT,
    CHECK (parent_user_id <> child_user_id)
);

-- ============================================================================
-- 3. ТРЕНЕРЫ И СПЕЦИАЛИЗАЦИИ
-- ============================================================================

CREATE TABLE IF NOT EXISTS trainer_profiles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    home_club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE RESTRICT,
    title TEXT NOT NULL,
    bio TEXT,
    experience_years INTEGER NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
    rating REAL NOT NULL DEFAULT 5.0 CHECK (rating >= 1.0 AND rating <= 5.0),
    avatar_url TEXT,
    is_personal INTEGER NOT NULL DEFAULT 1 CHECK (is_personal IN (0, 1)),
    is_group INTEGER NOT NULL DEFAULT 1 CHECK (is_group IN (0, 1)),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS specializations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    description TEXT
);

CREATE TABLE IF NOT EXISTS trainer_specializations (
    trainer_id INTEGER NOT NULL REFERENCES trainer_profiles(user_id) ON DELETE CASCADE,
    specialization_id INTEGER NOT NULL REFERENCES specializations(id) ON DELETE CASCADE,
    PRIMARY KEY (trainer_id, specialization_id)
);

-- ============================================================================
-- 4. ТАРИФЫ, АБОНЕМЕНТЫ И ЗАМОРОЗКИ
-- ============================================================================

CREATE TABLE IF NOT EXISTS membership_tariffs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    description TEXT,
    duration_days INTEGER NOT NULL CHECK (duration_days > 0),
    price REAL NOT NULL CHECK (price >= 0),
    is_multiclub INTEGER NOT NULL DEFAULT 0 CHECK (is_multiclub IN (0, 1)),
    access_start_time TEXT NOT NULL DEFAULT '07:00:00',
    access_end_time TEXT NOT NULL DEFAULT '23:00:00',
    is_freeze_allowed INTEGER NOT NULL DEFAULT 1 CHECK (is_freeze_allowed IN (0, 1)),
    max_freeze_days INTEGER NOT NULL DEFAULT 0 CHECK (max_freeze_days >= 0),
    min_freeze_duration INTEGER NOT NULL DEFAULT 7 CHECK (min_freeze_duration >= 0),
    is_children_only INTEGER NOT NULL DEFAULT 0 CHECK (is_children_only IN (0, 1)),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tariff_allowed_clubs (
    tariff_id INTEGER NOT NULL REFERENCES membership_tariffs(id) ON DELETE CASCADE,
    club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    PRIMARY KEY (tariff_id, club_id)
);

CREATE TABLE IF NOT EXISTS memberships (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_number TEXT NOT NULL UNIQUE,
    client_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    tariff_id INTEGER NOT NULL REFERENCES membership_tariffs(id) ON DELETE RESTRICT,
    home_club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE RESTRICT,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    original_end_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACTIVE', 'FROZEN', 'EXPIRED', 'TERMINATED')),
    remaining_freeze_days INTEGER NOT NULL DEFAULT 0 CHECK (remaining_freeze_days >= 0),
    total_frozen_days INTEGER NOT NULL DEFAULT 0 CHECK (total_frozen_days >= 0),
    purchased_at TEXT NOT NULL DEFAULT (datetime('now')),
    created_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS membership_freezes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    membership_id INTEGER NOT NULL REFERENCES memberships(id) ON DELETE CASCADE,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    duration_days INTEGER NOT NULL CHECK (duration_days > 0),
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'APPROVED' CHECK (status IN ('REQUESTED', 'APPROVED', 'ACTIVE', 'COMPLETED', 'REJECTED', 'CANCELLED')),
    requested_at TEXT NOT NULL DEFAULT (datetime('now')),
    approved_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    cancellation_date TEXT,
    notes TEXT,
    CHECK (end_date >= start_date)
);

-- ============================================================================
-- 5. ПЛАТЕЖИ
-- ============================================================================

CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT NOT NULL UNIQUE,
    client_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    membership_id INTEGER REFERENCES memberships(id) ON DELETE SET NULL,
    amount REAL NOT NULL CHECK (amount > 0),
    currency TEXT NOT NULL DEFAULT 'RUB',
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED')),
    payment_method TEXT NOT NULL CHECK (payment_method IN ('CARD_ONLINE', 'CARD_POS', 'CASH', 'SBP', 'BANK_TRANSFER')),
    external_transaction_id TEXT,
    error_message TEXT,
    processed_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    paid_at TEXT
);

-- ============================================================================
-- 6. ПРОГРАММЫ, РАСПИСАНИЕ И ЗАПИСИ
-- ============================================================================

CREATE TABLE IF NOT EXISTS workout_categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    code TEXT NOT NULL UNIQUE,
    description TEXT,
    age_group TEXT NOT NULL DEFAULT 'ALL' CHECK (age_group IN ('ALL', 'ADULT', 'TEEN', 'CHILD')),
    min_age INTEGER DEFAULT 0,
    max_age INTEGER DEFAULT 120,
    required_fitness_level TEXT NOT NULL DEFAULT 'ALL' CHECK (required_fitness_level IN ('ALL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED')),
    requires_medical_clearance INTEGER NOT NULL DEFAULT 0 CHECK (requires_medical_clearance IN (0, 1))
);

CREATE TABLE IF NOT EXISTS workouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL REFERENCES workout_categories(id) ON DELETE RESTRICT,
    name TEXT NOT NULL,
    description TEXT,
    duration_minutes INTEGER NOT NULL DEFAULT 55 CHECK (duration_minutes > 0),
    intensity_level INTEGER NOT NULL DEFAULT 3 CHECK (intensity_level BETWEEN 1 AND 5),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS workout_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
    workout_id INTEGER NOT NULL REFERENCES workouts(id) ON DELETE RESTRICT,
    trainer_id INTEGER NOT NULL REFERENCES trainer_profiles(user_id) ON DELETE RESTRICT,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    booked_count INTEGER NOT NULL DEFAULT 0 CHECK (booked_count >= 0),
    status TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    booking_open_before_hours INTEGER NOT NULL DEFAULT 168 CHECK (booking_open_before_hours >= 0),
    booking_cancel_cutoff_hours INTEGER NOT NULL DEFAULT 2 CHECK (booking_cancel_cutoff_hours >= 0),
    cancellation_reason TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    CHECK (end_time > start_time),
    CHECK (booked_count <= capacity)
);

CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
    client_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    booked_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'CANCELLED', 'ATTENDED', 'NO_SHOW')),
    booked_at TEXT NOT NULL DEFAULT (datetime('now')),
    cancelled_at TEXT,
    cancellation_reason TEXT,
    UNIQUE (session_id, client_id)
);

CREATE TABLE IF NOT EXISTS waitlists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
    client_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    requested_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    queue_position INTEGER NOT NULL CHECK (queue_position > 0),
    status TEXT NOT NULL DEFAULT 'WAITING' CHECK (status IN ('WAITING', 'OFFERED', 'CONVERTED', 'EXPIRED', 'CANCELLED')),
    offer_expires_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (session_id, client_id)
);

CREATE TABLE IF NOT EXISTS personal_trainings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    trainer_id INTEGER NOT NULL REFERENCES trainer_profiles(user_id) ON DELETE RESTRICT,
    club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE RESTRICT,
    room_id INTEGER REFERENCES rooms(id) ON DELETE SET NULL,
    requested_slot_start TEXT NOT NULL,
    requested_slot_end TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED', 'CONFIRMED', 'REJECTED', 'COMPLETED', 'CANCELLED')),
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    CHECK (requested_slot_end > requested_slot_start)
);

-- ============================================================================
-- 7. УВЕДОМЛЕНИЯ И САЙТ
-- ============================================================================

CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notification_type TEXT NOT NULL CHECK (notification_type IN ('SCHEDULE_CHANGE', 'BOOKING_CONFIRMED', 'WAITLIST_OFFER', 'MEMBERSHIP_EXPIRING', 'FREEZE_STATUS', 'SYSTEM')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
    read_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS site_pages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    content_html TEXT NOT NULL,
    meta_description TEXT,
    is_published INTEGER NOT NULL DEFAULT 1 CHECK (is_published IN (0, 1)),
    updated_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS site_news (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    club_id INTEGER REFERENCES clubs(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    excerpt TEXT,
    body_html TEXT NOT NULL,
    cover_image_url TEXT,
    is_published INTEGER NOT NULL DEFAULT 1 CHECK (is_published IN (0, 1)),
    published_at TEXT NOT NULL DEFAULT (datetime('now')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================================
-- 8. ИНДЕКСЫ
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_clubs_city ON clubs(city_id);
CREATE INDEX IF NOT EXISTS idx_sessions_search ON workout_sessions(club_id, start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_sessions_trainer ON workout_sessions(trainer_id, start_time);
CREATE INDEX IF NOT EXISTS idx_memberships_client ON memberships(client_id, status);
CREATE INDEX IF NOT EXISTS idx_bookings_client ON bookings(client_id, status);
CREATE INDEX IF NOT EXISTS idx_waitlist_queue ON waitlists(session_id, queue_position);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(user_id, is_read);

-- ============================================================================
-- 9. ТРИГГЕРЫ ПЕРЕСЧЕТА БРОНИРОВАНИЙ
-- ============================================================================

CREATE TRIGGER IF NOT EXISTS trg_booking_insert
AFTER INSERT ON bookings
WHEN NEW.status = 'CONFIRMED'
BEGIN
    UPDATE workout_sessions
    SET booked_count = booked_count + 1
    WHERE id = NEW.session_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_booking_cancel
AFTER UPDATE OF status ON bookings
WHEN OLD.status = 'CONFIRMED' AND NEW.status != 'CONFIRMED'
BEGIN
    UPDATE workout_sessions
    SET booked_count = MAX(0, booked_count - 1)
    WHERE id = NEW.session_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_booking_delete
AFTER DELETE ON bookings
WHEN OLD.status = 'CONFIRMED'
BEGIN
    UPDATE workout_sessions
    SET booked_count = MAX(0, booked_count - 1)
    WHERE id = OLD.session_id;
END;
