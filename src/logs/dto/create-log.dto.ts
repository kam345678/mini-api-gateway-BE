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
  isBlocked!: boolean;
}

export class ReasonDetail{
  pattern!: string;
  description!: string;
  matchedSnippet!: string;
}