import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { Log, LogDocument } from "./schemas/log.schema";
import { CreateLogDto } from "./dto/create-log.dto";
import { EventsGateway } from "src/gateway/events.gateway";
import { GeoIpService } from "src/common/geoip.service";
import { console } from "inspector/promises";

@Injectable()
export class LogsService {
  constructor(
    @InjectModel(Log.name)
    private readonly logModel: Model<LogDocument>,
    private readonly eventsGateway: EventsGateway,
    private readonly geoIpService: GeoIpService,
  ) {}

  async create(dto: CreateLogDto): Promise<LogDocument> {
    const geo = await this.geoIpService.lookup(dto.ip);
    if (geo) {
      dto.country = geo.country;
      dto.countryCode = geo.countryCode;
      dto.city = geo.city;
      dto.latitude = geo.latitude;
      dto.longitude = geo.longitude;
      dto.isp = geo.isp;
      dto.asn = geo.asn;
    }

    const created = new this.logModel(dto);
    const saved = await created.save();

    this.eventsGateway.broadcastTimelineUpdated();
    return saved;
  }

  async deleteSimulated(ip?: string | string[]) {
    if (!ip) {
      return this.logModel.deleteMany({});
    }

    const ips = Array.isArray(ip)
      ? ip.filter(Boolean)
      : ip
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean);

    if (ips.length === 0) {
      return this.logModel.deleteMany({});
    }
    const result = await this.logModel.deleteMany({ ip: { $in: ips } });

    this.eventsGateway.broadcastTimelineUpdated();
    this.eventsGateway.broadcastStatsUpdated();
    this.eventsGateway.broadcastGeoDataUpdated();
    this.eventsGateway.broadcastLogDeleted();

    return result;
  }

  /** ดึง log ล่าสุด (สำหรับโหลดครั้งแรกตอนเปิด dashboard) */
  async findRecent(limit = 100): Promise<LogDocument[]> {
    return this.logModel.find().sort({ timestamp: -1 }).limit(limit).exec();
  }

  async filterLogs(filters: {
    tag?: string;
    isBlocked?: boolean;
    severity?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    attackType?: string;
  }): Promise<LogDocument[]> {
    const query: Record<string, any> = {};

    if (filters.tag) query.tag = filters.tag;
    if (filters.isBlocked !== undefined) query.isBlocked = filters.isBlocked;
    if (filters.severity) query.severity = filters.severity;
    if (filters.attackType) query.attackType = filters.attackType;

    return this.logModel.find(query).sort({ timestamp: -1 }).exec();
  }

  async getAttackTimeline() {
    return this.logModel.aggregate([
      { $match: { isBlocked: true } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d %H:00",
              date: "$timestamp",
              timezone: "Asia/Bangkok", // ปรับ timezone ตามที่ต้องการ
            },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);
  }

  async getGeoData() {
    return this.logModel.aggregate([
      {
        $match: {
          latitude: { $ne: null },
          longitude: { $ne: null },
          isBlocked: true,
        },
      },
      {
        $unwind: "$attackType",
      },
      {
        $group: {
          _id: {
            ip: "$ip",
            latitude: "$latitude",
            longitude: "$longitude",
          },
          ip: { $first: "$ip" },
          country: { $first: "$country" },
          countryCode: { $first: "$countryCode" },
          city: { $first: "$city" },
          latitude: { $first: "$latitude" },
          longitude: { $first: "$longitude" },
          isp: { $first: "$isp" },
          asn: { $first: "$asn" },
          attackTypes: { $addToSet: "$attackType" },
          totalAttacks: { $sum: 1 },
          lastAttack: { $max: "$timestamp" },
        },
      },
      {
        $sort: {
          totalAttacks: -1,
        },
      },
      {
        $project: {
          _id: 0,
          ip: 1,
          country: 1,
          countryCode: 1,
          city: {
            $ifNull: ["$city", "Unknown"],
          },
          latitude: 1,
          longitude: 1,
          isp: {
            $ifNull: ["$isp", "Unknown"],
          },
          asn: 1,
          attackTypes: 1,
          totalAttacks: 1,
          lastAttack: 1,
        },
      },
    ]);
  }

  async getCountryStats() {
    return this.logModel.aggregate([
      {
        $match: {
          isBlocked: true,
          country: { $ne: null },
        },
      },
      {
        $group: {
          _id: "$country",
          country: { $first: "$country" },
          countryCode: { $first: "$countryCode" },
          totalAttacks: { $sum: 1 },
        },
      },
      {
        $sort: {
          totalAttacks: -1,
        },
      },
      {
        $project: {
          _id: 0,
          country: 1,
          countryCode: 1,
          totalAttacks: 1,
        },
      },
    ]);
  }

  /** สถิติภาพรวมสำหรับกราฟ: จำนวนตาม tag, blocked vs allowed */
  async getStats() {
    const [byTag, byStatus, total, blockedTotal, byAttackType] =
      await Promise.all([
        this.logModel.aggregate([
          { $group: { _id: "$tag", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ]),
        this.logModel.aggregate([
          { $group: { _id: "$isBlocked", count: { $sum: 1 } } },
        ]),
        this.logModel.countDocuments(),
        this.logModel.countDocuments({ isBlocked: true }),
        this.logModel.aggregate([
          { $match: { isBlocked: true } },
          { $unwind: "$attackType" },
          {
            $group: {
              _id: "$attackType",
              count: { $sum: 1 },
            },
          },
          { $sort: { count: -1 } },
        ]),
      ]);

    return {
      total,
      blockedTotal,
      allowedTotal: total - blockedTotal,
      byTag: byTag.map((item) => ({ tag: item._id, count: item.count })),
      byStatus: byStatus.map((item) => ({
        isBlocked: item._id,
        count: item.count,
      })),
      byAttackType: byAttackType.map((item) => ({
        attackType: item._id,
        count: item.count,
      })),
    };
  }
}
