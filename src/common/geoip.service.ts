import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import * as maxmind from "maxmind";
import * as path from "path";

export interface GeoIpResult {
  country?: string;
  countryCode?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  isp?: string;
  asn?: number;
}

@Injectable()
export class GeoIpService implements OnModuleInit {
  private readonly logger = new Logger(GeoIpService.name);

  private cityReader?: maxmind.Reader<any>;
  private asnReader?: maxmind.Reader<any>;

  async onModuleInit() {
    const dir = path.join(process.cwd(), "geoip");
    try {
      this.cityReader = await maxmind.open(
        path.join(dir, "GeoLite2-City.mmdb"),
      );
    } catch (err) {
      this.logger.warn(`GeoLite2-City not loaded: ${(err as Error).message}`);
    }
    try {
      this.asnReader = await maxmind.open(path.join(dir, "GeoLite2-ASN.mmdb"));
    } catch (err) {
      this.logger.warn(`GeoLite2-ASN not loaded: ${(err as Error).message}`);
    }
  }

  lookup(ip: string): GeoIpResult {
    const city = this.cityReader?.get(ip) as any;
    const asn = this.asnReader?.get(ip) as any;
    return {
      country: city?.country?.names?.en,
      countryCode: city?.country?.iso_code,
      city: city?.city?.names?.en,
      latitude: city?.location?.latitude,
      longitude: city?.location?.longitude,
      isp: asn?.autonomous_system_organization,
      asn: asn?.autonomous_system_number,
    };
  }
}
