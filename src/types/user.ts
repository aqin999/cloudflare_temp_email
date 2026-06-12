export interface UserOpenSettings {
  enable?: boolean;
  enableMailVerify?: boolean;
  oauth2ClientIDs?: Array<{ clientID: string; name: string; icon?: string }>;
}

export interface UserSettings {
  user_email?: string;
  user_id?: number | string;
  exp?: number;
  iat?: number;
  is_admin?: boolean;
  access_token?: string | null;
  new_user_token?: string | null;
  user_role?: { role?: string; domains?: string[]; prefix?: string } | string | null;
}

export interface BoundAddress {
  id: number;
  name: string;
  mail_count?: number;
  send_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface BoundAddressResponse {
  results: BoundAddress[];
}
