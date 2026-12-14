export type NodeId =
  | 'RO' | 'LI' | 'PR' | 'TE' | 'HO' | 'AP' | 'WI' | 'HA' | 'AD' | 'CB';

export interface Profile {
  id: string;
  name: string;
  age: number;
  gender: 'Female' | 'Male' | 'Other';
  id_status: 'not_verified' | 'submitted' | 'verified';
  is_admin: boolean;
}

export interface Driver {
  user_id: string;
  vehicle: string;
  plate: string;
  seats: number;
  social: string | null;
  rating_sum: number;
  rating_count: number;
}

export interface Offer {
  id: string;
  driver_id: string;
  path: string[];
  idx: number;
  status: 'available' | 'driving' | 'done';
  taken: number;
  created_at: string;
}

export type RequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'dropped';

export interface RideRequest {
  id: string;
  offer_id: string;
  rider_id: string;
  from_node: string;
  to_node: string;
  status: RequestStatus;
  created_at: string;
}

export interface Trip {
  id: string;
  driver_id: string;
  rider_id: string;
  from_node: string;
  to_node: string;
  created_at: string;
}

export interface Rating {
  id: string;
  request_id: string;
  rider_id: string;
  driver_id: string;
  stars: number;
  created_at: string;
}

export interface OfferView {
  id: string;
  uid: string;
  name: string;
  age: number;
  gender: string;
  vehicle: string;
  plate: string;
  seats: number;
  taken: number;
  path: string[];
  idx: number;
  status: 'available' | 'driving' | 'done';
}

export interface RequestView {
  id: string;
  offer_id: string;
  offer: string | null;
  rider: string;
  rname: string;
  rage: number;
  rgender: string;
  rver: string;
  from_node: string;
  to_node: string;
  status: RequestStatus;
}

export interface TripView {
  id: string;
  driver: string;
  rider: string;
  dname: string;
  rname: string;
  plate: string;
  from: string;
  to: string;
  km: number;
  ts: number;
}

export interface DriverView {
  name: string;
  age: number;
  gender: string;
  vehicle: string;
  plate: string;
  seats: number;
  sum: number;
  n: number;
}

export interface Store {
  offers: Record<string, OfferView>;
  requests: Record<string, RequestView>;
  drivers: Record<string, DriverView>;
  trips: Record<string, TripView>;
}
