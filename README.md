# Mini API Gateway & Request Inspector — Backend (NestJS + TypeScript)

Backend สำหรับระบบด่านคัดกรอง API แบบ "Inspector Passthrough": รับ Request, ตรวจสอบความปลอดภัย 3 ด่าน, บันทึกลง MongoDB และ broadcast แบบ real-time ผ่าน Socket.io

## เทคโนโลยี
- NestJS 10 + TypeScript
- MongoDB (Mongoose)
- Socket.io

## Flow การทำงาน

```
Request เข้า (POST/GET/... /api/inspect/*)
   │
   ▼
[ด่าน 1] Injection Detection  (ตรวจจาก raw body ต้นฉบับ)
   │   ├─ พบ pattern อันตราย ──► Mask body ก่อนบันทึก ──► Save (isBlocked:true) 
   │   │                          ──► Broadcast Socket.io ──► Response 400 (จบ)
   │   └─ ไม่พบ ──► ผ่านต่อ
   ▼
[ด่าน 2] Tagging  (แปะ tag ตาม path เช่น /auth -> AUTH)
   ▼
[ด่าน 3] Masking  (mask sensitive field เช่น password/pwd/pin ก่อนบันทึก)
   ▼
Save MongoDB (isBlocked:false) + Broadcast Socket.io ('new-log' event)
   ▼
Response 200
```

⚠️ **สำคัญ**: ลำดับ Injection Detection ต้องมาก่อน Masking เสมอ เพราะถ้า mask ก่อน
(เช่น `pin` กลายเป็น `********`) RegEx จะตรวจไม่เจอ payload ที่ซ่อนอยู่ในฟิลด์นั้น

## โครงสร้างโปรเจกต์

```
src/
├── main.ts                          # entry point, global prefix /api, CORS
├── app.module.ts                    # รวม module + กำหนดลำดับ middleware
├── config/configuration.ts          # อ่าน env vars
├── common/
│   ├── injection-detection.util.ts  # RegEx ตรวจ SQLi/XSS
│   ├── masking.util.ts              # Mask sensitive field แบบ recursive
│   └── tagging.util.ts              # Resolve tag จาก path
├── middleware/
│   ├── injection-detection.middleware.ts  # ด่าน 1 (block ทันทีถ้าพบ)
│   ├── tagging.middleware.ts               # ด่าน 2
│   └── middleware.module.ts
├── logs/
│   ├── schemas/log.schema.ts         # Mongoose schema
│   ├── dto/create-log.dto.ts
│   ├── logs.service.ts               # create / findRecent / getStats (aggregation)
│   ├── logs.controller.ts            # GET /api/logs, GET /api/logs/stats
│   └── logs.module.ts
├── gateway/
│   ├── events.gateway.ts             # Socket.io: emit('new-log', log)
│   └── gateway.module.ts
└── proxy/
    ├── proxy.controller.ts           # จุดรับ request หลัก (ด่าน 3 + save + broadcast)
    └── proxy.module.ts
```

## ติดตั้งและรัน

```bash
# 1. ติดตั้ง dependencies
npm install

# 2. คัดลอกไฟล์ env
cp .env.example .env
# แก้ MONGO_URI / PORT / CORS_ORIGIN ตามต้องการ

# 3. รัน MongoDB (ถ้ายังไม่ได้รัน) เช่นผ่าน Docker
docker run -d -p 27017:27017 --name mongo mongo:7

# 4. Start dev server (watch mode)
npm run start:dev
```

Server จะรันที่ `http://localhost:3001/api` (ตาม PORT ที่ตั้งไว้)

## API Endpoints

### 1. จุดรับ Request เพื่อตรวจสอบ (ทุก method: GET/POST/PUT/PATCH/DELETE)
```
ALL /api/inspect/*
```
ตัวอย่าง:
```bash
curl -X POST http://localhost:3001/api/inspect/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "john", "password": "1234"}'
```
Response (ปกติ):
```json
{ "success": true, "message": "Request inspected and logged successfully", "tag": "AUTH" }
```

ตัวอย่าง Request ที่มี Injection:
```bash
curl -X POST http://localhost:3001/api/inspect/search \
  -H "Content-Type: application/json" \
  -d '{"q": "\" OR 1=1 --"}'
```
Response (ถูกบล็อก, HTTP 400):
```json
{ "success": false, "message": "Request blocked: potential injection pattern detected", "detectedPatterns": ["SQLi"] }
```

### 2. ดึง Log ล่าสุด (สำหรับโหลดตอนเปิด Dashboard)
```
GET /api/logs?limit=100
```

### 3. ดึงสถิติสำหรับกราฟ
```
GET /api/logs/stats
```
Response ตัวอย่าง:
```json
{
  "total": 42,
  "blockedTotal": 5,
  "allowedTotal": 37,
  "byTag": [{ "tag": "AUTH", "count": 20 }, { "tag": "GENERAL", "count": 22 }],
  "byStatus": [{ "isBlocked": false, "count": 37 }, { "isBlocked": true, "count": 5 }]
}
```

### 4. Socket.io Event (Real-time)
Client เชื่อมต่อไปที่ root ของ server (`http://localhost:3001`) แล้ว listen event:
```js
socket.on('new-log', (log) => { /* อัปเดตตาราง/กราฟ */ });
```

## หมายเหตุ / ข้อจำกัดที่ทราบอยู่แล้ว
- Injection Detection เป็นแบบ RegEx พื้นฐาน เหมาะกับ Demo/Educational ไม่ใช่ WAF ระดับ Production
- โหมดปัจจุบันเป็น **Inspector Passthrough** (รับ-ตรวจสอบ-log เท่านั้น) ยังไม่ได้ forward request จริงไปยัง backend ปลายทาง — หากต้องการทำ Reverse Proxy จริงในอนาคต ให้เพิ่ม `HttpService` เรียกปลายทางต่อจากขั้นตอน save log ใน `proxy.controller.ts`
