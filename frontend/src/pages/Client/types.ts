export interface ClientMe {
  id: number;
  email: string;
  phone: string;
  first_name: string;
  last_name: string;
  middle_name?: string | null;
  role_code: string;
  created_at: string;
  profile: {
    birth_date?: string | null;
    gender?: string | null;
    avatar_url?: string | null;
    emergency_contact_name?: string | null;
    emergency_contact_phone?: string | null;
    medical_clearance: number;
    medical_notes?: string | null;
  };
}

export interface ClientBooking {
  id: number;
  session_id: number;
  client_id: number;
  client_name?: string | null;
  workout_name?: string | null;
  club_name?: string | null;
  room_name?: string | null;
  trainer_name?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  status: string;
  booked_at: string;
  cancellation_reason?: string | null;
  is_child?: boolean;
}

export interface ClientWaitlistEntry {
  id: number;
  session_id: number;
  client_id: number;
  workout_name?: string | null;
  club_name?: string | null;
  start_time?: string | null;
  queue_position: number;
  status: string;
  offer_expires_at?: string | null;
}

export interface ClientClub {
  id: number;
  name: string;
  city_name?: string | null;
  address: string;
  phone: string;
  email: string;
  opening_hours: string;
  description?: string | null;
  main_photo_url?: string | null;
  is_active: number;
}

export interface ClientMembership {
  id: number;
  contract_number: string;
  client_id: number;
  client_name?: string | null;
  tariff_id: number;
  tariff_name?: string | null;
  price?: number | null;
  is_freeze_allowed?: number;
  max_freeze_days?: number;
  min_freeze_duration?: number;
  home_club_id: number;
  home_club_name?: string | null;
  start_date: string;
  end_date: string;
  original_end_date: string;
  status: string;
  days_left?: number | null;
  remaining_freeze_days: number;
  total_frozen_days: number;
  purchased_at: string;
  freezes: Array<{
    id: number;
    start_date: string;
    end_date: string;
    duration_days: number;
    reason: string;
    status: string;
  }>;
}

export interface FamilyMember {
  relation_id: number;
  child_id: number;
  child_name: string;
  birth_date?: string | null;
  gender?: string | null;
  relationship_type: string;
  can_manage_bookings: number;
  can_manage_membership: number;
}

export interface ClientNotification {
  id: number;
  type: string;
  title: string;
  message: string;
  is_read: number;
  created_at: string;
}

export interface ClientRegisterPayload {
  first_name: string;
  last_name: string;
  middle_name?: string;
  email: string;
  phone: string;
  password: string;
  birth_date?: string;
  gender?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
}