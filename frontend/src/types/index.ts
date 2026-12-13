export interface AuthUser {
  id: number;
  email: string;
  phone: string;
  first_name: string;
  last_name: string;
  role_code: string;
  role_name: string;
  home_club_id?: number;
  home_club_name?: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  role: string;
  user_id: number;
  name: string;
}

export interface Room {
  id: number;
  name: string;
  capacity: number;
  room_type: string;
  is_active: number;
}

export interface Club {
  id: number;
  city_id: number;
  name: string;
  slug: string;
  address: string;
  phone: string;
  email: string;
  opening_hours: string;
  description?: string;
  main_photo_url?: string;
  is_active: number;
  rooms: Room[];
}

export interface Facility {
  id: number;
  code: string;
  name: string;
  icon?: string;
  description?: string;
}

export interface ClientProfile {
  birth_date?: string;
  gender?: string;
  avatar_url?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  medical_clearance: number;
  medical_notes?: string;
  notes?: string;
}

export interface Client {
  id: number;
  email: string;
  phone: string;
  first_name: string;
  last_name: string;
  middle_name?: string;
  is_active: number;
  created_at: string;
  age?: number;
  active_tariff_name?: string;
  membership_status?: string;
  days_left?: number;
  membership_end_date?: string;
  profile?: ClientProfile;
}

export interface Specialization {
  id: number;
  name: string;
  description?: string;
}

export interface Trainer {
  user_id: number;
  full_name: string;
  email: string;
  phone: string;
  home_club_id: number;
  home_club_name?: string;
  title: string;
  bio?: string;
  experience_years: number;
  rating: number;
  avatar_url?: string;
  is_personal: number;
  is_group: number;
  is_active: number;
  specializations: Specialization[];
}

export interface Workout {
  id: number;
  category_id?: number;
  name: string;
  description?: string;
  duration_minutes: number;
  intensity_level: number;
}

export interface FamilyMember {
  relation_id: number;
  child_id: number;
  child_name: string;
  relationship_type: string;
  can_manage_bookings: number;
  can_manage_membership: number;
}

export interface Tariff {
  id: number;
  name: string;
  code: string;
  description?: string;
  duration_days: number;
  price: number;
  is_multiclub: number;
  access_start_time: string;
  access_end_time: string;
  is_freeze_allowed: number;
  max_freeze_days: number;
  min_freeze_duration: number;
  is_children_only: number;
  is_active: number;
}

export interface MembershipFreeze {
  id: number;
  membership_id: number;
  start_date: string;
  end_date: string;
  duration_days: number;
  reason: string;
  status: string;
  requested_at: string;
}

export interface Membership {
  id: number;
  contract_number: string;
  client_id: number;
  client_name?: string;
  tariff_id: number;
  tariff_name?: string;
  home_club_id: number;
  home_club_name?: string;
  start_date: string;
  end_date: string;
  original_end_date: string;
  status: string;
  days_left?: number;
  remaining_freeze_days: number;
  total_frozen_days: number;
  purchased_at: string;
  freezes: MembershipFreeze[];
}

export interface WorkoutSession {
  id: number;
  club_id: number;
  club_name?: string;
  room_id: number;
  room_name?: string;
  workout_id: number;
  workout_name?: string;
  trainer_id: number;
  trainer_name?: string;
  start_time: string;
  end_time: string;
  capacity: number;
  booked_count: number;
  available_spots: number;
  status: string;
  waitlist_count: number;
  is_child?: boolean;
}

export interface Booking {
  id: number;
  session_id: number;
  client_id: number;
  client_name?: string;
  workout_name?: string;
  start_time?: string;
  status: string;
  booked_at: string;
}

export interface WaitlistEntry {
  id: number;
  session_id: number;
  client_id: number;
  client_name?: string;
  queue_position: number;
  status: string;
  offer_expires_at?: string;
  created_at: string;
}

export interface Payment {
  id: number;
  order_number: string;
  client_id: number;
  client_name?: string;
  membership_id?: number;
  amount: number;
  currency: string;
  status: string;
  payment_method: string;
  external_transaction_id?: string;
  created_at: string;
  paid_at?: string;
}

export interface DashboardKPIs {
  total_active_members: number;
  today_sessions_count: number;
  frozen_memberships_count: number;
  pending_requests_count?: number;
  total_revenue_month: number;
  waitlist_active_count: number;
  recent_payments: {
    id: number;
    order_number: string;
    amount: number;
    method: string;
    client: string;
    date: string;
  }[];
  upcoming_sessions: {
    id: number;
    workout: string;
    club: string;
    time: string;
    capacity: string;
  }[];
}
