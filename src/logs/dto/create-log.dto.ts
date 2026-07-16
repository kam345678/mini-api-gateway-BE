export class CreateLogDto {
  method!: string;
  path!: string;
  tag!: string;
  statusCode!: number;
  attackType!: string[];
  severity?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  reasons!:ReasonDetail[];
  maskedBody!: Record<string, any>;
  ip!: string;
  isSimulated!: boolean;

  // ===== GeoIP =====

  country?: string;

  countryCode?: string;

  city?: string;

  latitude?: number;

  longitude?: number;

  isp?: string;

  asn?: number;
  isBlocked!: boolean;
}

export class ReasonDetail{
  pattern!: string;
  description!: string;
  matchedSnippet!: string;
}