export type BuyerStatus = 'pending' | 'approved' | 'rejected';
export type BotPanel = 'panel1' | 'panel2';
export type BuyerPlan = 'basic' | 'pro';

export interface Buyer {
  id: string;
  email: string;
  display_name: string;
  imvu_id: string | null;
  status: BuyerStatus;
  plan_label: string;
  plan: BuyerPlan | null;
  expired_at: string | null;
  max_rooms: number;
  rejected_reason: string | null;
  panel: BotPanel;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BotRoom {
  id: string;
  buyer_id: string;
  label: string;
  imvu_room_id: string;
  stream_url: string | null;
  playlist_enabled: boolean;
  active_playlist_id: string | null;
  welcome_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface Playlist {
  id: string;
  room_id: string;
  name: string;
  created_at: string;
}

export interface PlaylistTrack {
  id: string;
  room_id: string;
  playlist_id: string | null;
  title: string;
  youtube_url: string;
  added_by: string;
  position: number;
  created_at: string;
}

export interface ActivityEntry {
  id: string;
  buyer_id: string | null;
  room_id: string | null;
  actor: string;
  message: string;
  created_at: string;
}

export interface CustomLink {
  id: string;
  buyer_id: string;
  room_id: string | null;
  name: string;
  panel: BotPanel;
  created_at: string;
}

export interface AdminBuyerRow {
  id: string;
  email: string;
  display_name: string;
  imvu_id: string | null;
  status: BuyerStatus;
  plan_label: string;
  plan: BuyerPlan | null;
  expired_at: string | null;
  max_rooms: number;
  rejected_reason: string | null;
  approved_at: string | null;
  created_at: string;
  panel: BotPanel;
  room_count: number;
}

export interface AdminActivityRow {
  id: string;
  buyer_email: string | null;
  actor: string;
  message: string;
  created_at: string;
}

export interface AdminSlotRow {
  buyer_id: string;
  room_id: string;
  label: string;
  imvu_room_id: string;
  playlist_enabled: boolean;
  active_playlist: string | null;
  album_count: number;
  track_count: number;
}
