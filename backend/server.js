
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const line = require("@line/bot-sdk");
const { createClient } = require("@supabase/supabase-js");

const app = express();

// ========================================
// ENVIRONMENT VARIABLES
// ========================================

const requiredEnv = [
  "LINE_CHANNEL_ACCESS_TOKEN",
  "LINE_CHANNEL_SECRET",
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "WEBHOOK_SECRET",
  "FRONTEND_URL"
];

for (const key of requiredEnv) {
  if (!process.env[key]) {
    console.error(`Missing environment variable: ${key}`);
    process.exit(1);
  }
}

// ========================================
// LINE CONFIGURATION
// ========================================

const config = {
  channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN,
  channelSecret: process.env.LINE_CHANNEL_SECRET
};

const client = new line.messagingApi.MessagingApiClient(config);

// ========================================
// SUPABASE CONFIGURATION
// ========================================

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  }
);

app.use(cors({
  origin: process.env.FRONTEND_URL
}));

// ========================================
// ERROR HANDLING
// ========================================

function logError(title, error) {
  let message = String(error?.message || "Unknown error");

  for (const key of requiredEnv) {
    const value = process.env[key];

    if (value) {
      message = message.split(value).join("[REDACTED]");
    }
  }

  message = message.replace(
    /U[0-9a-f]{32}/gi,
    "[LINE_ID]"
  );

  console.error(title, {
    code: error?.code,
    status: error?.statusCode || error?.status,
    message
  });
}

function isValidLineId(userId) {
  return (
    typeof userId === "string" &&
    /^U[0-9a-f]{32}$/i.test(userId)
  );
}

// ========================================
// LINE WEBHOOK
// ========================================

app.post(
  "/webhook",
  line.middleware(config),
  async (req, res) => {
    try {
      const events = req.body.events || [];

      for (const event of events) {
        console.log("LINE Event:", event.type);

        if (
          process.env.LOG_LINE_USER_ID === "true" &&
          event.source?.type === "user" &&
          isValidLineId(event.source.userId)
        ) {
          console.log("LINE User ID:", event.source.userId);
        }
      }

      return res.status(200).json({
        success: true
      });

    } catch (error) {
      logError("LINE Webhook Error:", error);

      return res.status(500).json({
        success: false
      });
    }
  }
);

app.use(express.json({ limit: "100kb" }));

// ========================================
// WEBHOOK SECURITY + DEBUG V2.1
// ========================================

function verifySecret(req, res, next) {
  const received = Buffer.from(
    req.get("x-webhook-secret") || ""
  );

  const expected = Buffer.from(
    process.env.WEBHOOK_SECRET || ""
  );

  const matched =
    expected.length > 0 &&
    received.length === expected.length &&
    crypto.timingSafeEqual(received, expected);

  console.log("");
  console.log("===== WEBHOOK DEBUG =====");
  console.log("Header exists:", received.length > 0);
  console.log("Received length:", received.length);
  console.log("Expected length:", expected.length);
  console.log("Secret matched:", matched);
  console.log("=========================");

  if (!matched) {
    console.log("Webhook rejected: Unauthorized");

    return res.status(401).json({
      success: false,
      message: "Unauthorized"
    });
  }

  console.log("Webhook authentication: SUCCESS");

  next();
}

// ========================================
// LINE FLEX MESSAGE
// ========================================

function createFlexMessage(requestId, status) {

  const templates = {
    PENDING: {
      title: "มีคำร้องใหม่",
      label: "รออนุมัติ",
      color: "#12365B",
      description:
        "มีคำร้องใหม่เข้าสู่ระบบ กรุณาตรวจสอบและพิจารณาอนุมัติ",
      button: "ตรวจสอบคำร้อง"
    },

    APPROVED: {
      title: "อนุมัติคำร้องสำเร็จ",
      label: "อนุมัติแล้ว",
      color: "#15803D",
      description:
        "คำร้องของคุณได้รับการอนุมัติเรียบร้อยแล้ว",
      button: "ดูสถานะคำร้อง"
    },

    REJECTED: {
      title: "คำร้องไม่ได้รับการอนุมัติ",
      label: "ไม่อนุมัติ",
      color: "#DC2626",
      description:
        "กรุณาเข้าสู่เว็บไซต์เพื่อตรวจสอบรายละเอียดเพิ่มเติม",
      button: "ดูรายละเอียด"
    }
  };

  const data = templates[status];

  if (!data) {
    throw new Error("Unsupported notification status");
  }

  const bubble = {
    type: "bubble",
    size: "mega",

    header: {
      type: "box",
      layout: "vertical",
      backgroundColor: data.color,
      paddingAll: "20px",

      contents: [
        {
          type: "text",
          text: "BPH DATA CENTER",
          color: "#FFFFFF",
          size: "xs",
          weight: "bold"
        },
        {
          type: "text",
          text: data.title,
          color: "#FFFFFF",
          size: "xl",
          weight: "bold",
          wrap: true,
          margin: "md"
        }
      ]
    },

    body: {
      type: "box",
      layout: "vertical",
      spacing: "lg",
      paddingAll: "20px",

      contents: [
        {
          type: "text",
          text: "REQUEST INFORMATION",
          size: "xs",
          color: "#64748B",
          weight: "bold"
        },
        {
          type: "text",
          text: `REQ-${requestId}`,
          size: "xxl",
          weight: "bold",
          color: "#12365B"
        },
        {
          type: "separator"
        },
        {
          type: "box",
          layout: "horizontal",

          contents: [
            {
              type: "text",
              text: "สถานะ",
              color: "#64748B",
              size: "sm"
            },
            {
              type: "text",
              text: data.label,
              color: data.color,
              weight: "bold",
              size: "sm",
              align: "end"
            }
          ]
        },
        {
          type: "separator"
        },
        {
          type: "text",
          text: data.description,
          size: "sm",
          color: "#334155",
          wrap: true
        }
      ]
    }
  };

  // ปุ่มเข้าสู่เว็บไซต์ออนไลน์
  const website = process.env.PUBLIC_WEBSITE_URL;

  let websiteUrl = null;

  try {
    if (website) {
      const parsed = new URL(website);

      if (
        parsed.protocol === "https:" &&
        !parsed.username &&
        !parsed.password
      ) {
        websiteUrl = parsed.href;
      }
    }
  } catch {
    // URL ไม่ถูกต้อง ให้ส่งการ์ดโดยไม่มีปุ่ม
  }

  if (websiteUrl) {
    bubble.footer = {
      type: "box",
      layout: "vertical",
      paddingAll: "15px",

      contents: [
        {
          type: "button",
          style: "primary",
          color: data.color,

          action: {
            type: "uri",
            label: data.button,
            uri: websiteUrl
          }
        }
      ]
    };
  }

  return {
    type: "flex",
    altText: `${data.title} REQ-${requestId}`,
    contents: bubble
  };
}

// ========================================
// SEND LINE MESSAGE
// ========================================

async function sendLineMessage(userId, message) {

  if (!isValidLineId(userId)) {
    throw new Error("Invalid LINE User ID");
  }

  await client.pushMessage({
    to: userId,
    messages: [message]
  });

  console.log("LINE Flex Message sent successfully");
}

// ========================================
// HEALTH CHECK
// ========================================

app.get("/", (req, res) => {
  res.json({
    success: true,
    service: "BPH DATA CENTER",
    version: "2.1",
    status: "ONLINE"
  });
});

// ========================================
// SUPABASE DATABASE WEBHOOK
// ========================================

app.post(
  "/supabase/request-events",
  verifySecret,
  async (req, res) => {

    try {

      const {
        type,
        table,
        schema,
        record,
        old_record
      } = req.body || {};

      console.log("");
      console.log("===== SUPABASE EVENT =====");
      console.log("Event:", type);
      console.log("Table:", table);
      console.log("Schema:", schema);

      if (
        schema !== "public" ||
        table !== "requests" ||
        !record?.request_id
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid webhook payload"
        });
      }

      // ดึงข้อมูลคำร้องจริงจากฐานข้อมูล
      const {
        data: request,
        error: requestError
      } = await supabase
        .from("requests")
        .select("request_id, requester_id, status")
        .eq("request_id", record.request_id)
        .single();

      if (requestError) {
        logError("Request Lookup Error:", requestError);
        throw new Error("Request lookup failed");
      }

      if (!request) {
        throw new Error("Request not found");
      }

      console.log("Request ID:", request.request_id);
      console.log("Request Status:", request.status);

      // ====================================
      // NEW REQUEST - NOTIFY ADMIN
      // ====================================

      if (
        type === "INSERT" &&
        request.status === "PENDING"
      ) {

        console.log("Searching for supervisors...");

        const {
          data: admins,
          error: adminError
        } = await supabase
          .from("users")
          .select("line_user_id")
          .eq("role", "SUPERVISOR")
          .not("line_user_id", "is", null);

        if (adminError) {
          logError("Supervisor Lookup Error:", adminError);
          throw new Error("Supervisor lookup failed");
        }

        console.log(
          "Supervisor records:",
          admins?.length || 0
        );

        const recipients = [
          ...new Set(
            (admins || [])
              .map(admin => admin.line_user_id)
              .filter(isValidLineId)
          )
        ];

        console.log(
          "Valid LINE recipients:",
          recipients.length
        );

        if (recipients.length === 0) {

          console.log("No valid supervisor LINE ID");

          return res.status(422).json({
            success: false,
            message: "No valid supervisor LINE ID"
          });
        }

        const message = createFlexMessage(
          request.request_id,
          "PENDING"
        );

        console.log("Sending Admin Flex Message...");

        const results = await Promise.allSettled(
          recipients.map(userId =>
            sendLineMessage(userId, message)
          )
        );

        for (const result of results) {
          if (result.status === "rejected") {
            logError("LINE Push Error:", result.reason);
          }
        }

        const sent = results.filter(
          result => result.status === "fulfilled"
        ).length;

        console.log(
          `Admin notifications: ${sent}/${recipients.length}`
        );

        return res.status(
          sent === recipients.length ? 200 : 502
        ).json({
          success: sent === recipients.length,
          sent
        });
      }

      // ====================================
      // APPROVED / REJECTED - NOTIFY USER
      // ====================================

      if (
        type === "UPDATE" &&
        old_record &&
        old_record.status === "PENDING" &&
        ["APPROVED", "REJECTED"].includes(record.status) &&
        request.status === record.status
      ) {

        console.log("Searching for requester...");

        const {
          data: requester,
          error: requesterError
        } = await supabase
          .from("users")
          .select("line_user_id")
          .eq("user_id", request.requester_id)
          .single();

        if (requesterError) {
          logError(
            "Requester Lookup Error:",
            requesterError
          );

          throw new Error("Requester lookup failed");
        }

        if (!isValidLineId(requester?.line_user_id)) {

          console.log("Invalid requester LINE ID");

          return res.status(422).json({
            success: false,
            message: "Invalid requester LINE ID"
          });
        }

        const message = createFlexMessage(
          request.request_id,
          request.status
        );

        if (request.status === "APPROVED") {
          const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
          const codeHash = crypto.createHash("sha256").update(code).digest("hex");
          const { error: codeError } = await supabase.from("request_verification").insert({request_id: request.request_id, code_hash: codeHash});
          if (codeError) throw new Error("Verification code creation failed");
          message.contents.body.contents.push({type:"text",text:"รหัสยืนยัน: " + code,weight:"bold",size:"xl",wrap:true});
        }
        console.log("Sending User Flex Message...");

        await sendLineMessage(
          requester.line_user_id,
          message
        );

        console.log("Requester notification sent");

        return res.status(200).json({
          success: true
        });
      }

      // Event ที่ไม่ต้องส่งแจ้งเตือน
      console.log("No notification required");

      return res.status(200).json({
        success: true,
        message: "No notification required"
      });

    } catch (error) {

      logError("Notification Error:", error);

      return res.status(500).json({
        success: false,
        message: "Notification failed"
      });
    }
  }
);

// ========================================
// START SERVER
// ========================================

require("./line-connect")(app, supabase);

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log("");
  console.log("==============================");
  console.log("BPH DATA CENTER V2.1");
  console.log(`Server running on port ${PORT}`);
  console.log("LINE Flex Message Ready");
  console.log("Supabase Webhook Ready");
  console.log("Webhook Debug Enabled");
  console.log("==============================");
});

server.on("error", error => {
  logError("Server Error:", error);
  process.exit(1);
});
