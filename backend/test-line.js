
require("dotenv").config();

const line = require("@line/bot-sdk");
const { createClient } = require("@supabase/supabase-js");

const client = new line.messagingApi.MessagingApiClient({
  channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN
});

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

async function test() {
  try {
    console.log("1. Testing Supabase...");

    const { data, error } = await supabase
      .from("users")
      .select("line_user_id")
      .eq("role", "SUPERVISOR")
      .eq("email", "admin@example.com")
      .single();

    if (error) {
      console.log("Supabase Error:", error.code, error.message);
      return;
    }

    console.log("Supabase: OK");

    if (!/^U[0-9a-f]{32}$/i.test(data?.line_user_id || "")) {
      console.log("Admin LINE ID: INVALID");
      return;
    }

    console.log("Admin LINE ID: OK");
    console.log("2. Testing LINE API...");

    await client.pushMessage({
      to: data.line_user_id,
      messages: [
        {
          type: "text",
          text: "BPH V2 - ทดสอบระบบแจ้งเตือน LINE สำเร็จ"
        }
      ]
    });

    console.log("LINE API: SUCCESS");

  } catch (error) {
    console.log("LINE API: FAILED");
    console.log("Status:", error.statusCode || error.status);
  }
}

test();
