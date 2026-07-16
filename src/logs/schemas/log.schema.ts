import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Document } from "mongoose";

export type LogDocument = Log & Document;

@Schema({ _id: false })
export class ReasonDetail {
  @Prop({ required: true })
  pattern!: string;

  @Prop({ required: true })
  description!: string;

  @Prop({ required: true })
  matchedSnippet!: string;
}

export const ReasonDetailSchema = SchemaFactory.createForClass(ReasonDetail);

@Schema({ timestamps: { createdAt: "timestamp", updatedAt: false } })
export class Log {
  @Prop({ required: true })
  method!: string;

  @Prop({ required: true })
  path!: string;

  @Prop({ required: true, default: "GENERAL" })
  tag!: string;

  @Prop({ required: true, default: 200 })
  statusCode!: number;

  @Prop({ required: true, default: false })
  isBlocked!: boolean;

  @Prop({ type: [String], default: [] })
  attackType!: string[];

  @Prop({
    type: [ReasonDetailSchema],
    default: [],
  })
  reasons!: ReasonDetail[];

  @Prop({
    required: false,
    enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
  })
  severity?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

  // เก็บเฉพาะ body ที่ผ่านการ Mask แล้วเท่านั้น
  @Prop({ type: Object, default: {} })
  maskedBody!: Record<string, any>;

  @Prop({ default: "" })
  ip!: string;

  @Prop({ default: false })
  isSimulated!: boolean;

  @Prop()
  country?: string;

  @Prop()
  countryCode?: string;

  @Prop()
  city?: string;

  @Prop()
  latitude?: number;

  @Prop()
  longitude?: number;

  @Prop()
  isp?: string;

  @Prop()
  asn?: number;
}

export const LogSchema = SchemaFactory.createForClass(Log);
