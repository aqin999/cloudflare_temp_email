export interface OpenSettings {
  title?: string;
  prefix?: string;
  domains?: string[];
  domainLabels?: string[];
  defaultDomains?: string[];
  needAuth?: boolean;
  enableUserCreateEmail?: boolean;
  enableUserDeleteEmail?: boolean;
  enableSendMail?: boolean;
  isS3Enabled?: boolean;
  copyright?: string;
  version?: string;
  showGithub?: boolean;
}

export interface AddressSettings {
  address: string;
  auto_reply?: unknown;
  send_balance?: number;
}

export interface NewAddressPayload {
  enablePrefix?: boolean;
  name?: string;
  domain?: string;
  enableRandomSubdomain?: boolean;
}

export interface NewAddressResponse {
  jwt: string;
  address: string;
  address_id: number;
}
