import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import pg from "pg";

const intervalMs = 15 * 60 * 1000;
const outputDirectory = resolve("recovery-backups");
const connectionString = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL || process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL or a Vercel POSTGRES_URL is required.");

const csvCell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
const safeTimestamp = () => new Date().toISOString().replaceAll(":", "-").replace(".", "-");

async function saveSnapshot() {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    const eventResult = await client.query("SELECT id,name FROM events WHERE name=$1 ORDER BY id DESC LIMIT 1", ["SayChis27"]);
    const event = eventResult.rows[0];
    if (!event) throw new Error("SayChis27 event not found.");
    const result = await client.query(`SELECT g.id guest_id,g.guest_number,g.full_name,g.email,g.phone,g.category,g.table_number,g.table_name,g.additional_guests,g.status guest_status,
      i.id invitation_id,i.reference,i.token,i.status invitation_status,
      mail.status email_status,mail.recipient email_recipient,mail.provider_id gmail_message_id,mail.sent_at email_updated_at,mail.error_message email_error
      FROM invitees g LEFT JOIN invitations i ON i.invitee_id=g.id
      LEFT JOIN LATERAL (SELECT status,recipient,provider_id,sent_at,error_message FROM invitation_emails WHERE invitee_id=g.id ORDER BY sent_at DESC,id DESC LIMIT 1) mail ON TRUE
      WHERE g.event_id=$1 ORDER BY g.id`, [event.id]);
    const headers = ["guest_id","guest_number","full_name","email","phone","category","table_number","table_name","admits","guest_status","invitation_id","invitation_reference","qr_token","invitation_status","email_status","email_recipient","gmail_message_id","email_updated_at","email_error"];
    const lines = [headers.map(csvCell).join(","), ...result.rows.map((item) => [item.guest_id,item.guest_number,item.full_name,item.email,item.phone,item.category,item.table_number,item.table_name,1+Number(item.additional_guests??0),item.guest_status,item.invitation_id,item.reference,item.token,item.invitation_status,item.email_status,item.email_recipient,item.gmail_message_id,item.email_updated_at?new Date(item.email_updated_at).toISOString():"",item.email_error].map(csvCell).join(","))];
    const csv = `${lines.join("\r\n")}\r\n`;
    const sent = result.rows.filter((item) => item.email_status === "sent").length;
    await mkdir(outputDirectory, { recursive:true, mode:0o700 });
    const versioned = resolve(outputDirectory, `saychis27-recovery-${sent}-sent-${safeTimestamp()}.csv`);
    await Promise.all([writeFile(versioned, csv, { mode:0o600 }), writeFile(resolve(outputDirectory, "saychis27-recovery-latest.csv"), csv, { mode:0o600 })]);
    console.log(`[${new Date().toLocaleString("en-NG", { timeZone:"Africa/Lagos" })}] Saved ${result.rows.length} guests, ${sent} sent: ${versioned}`);
  } finally {
    await client.end();
  }
}

await saveSnapshot();
console.log("Recovery watcher is running every 15 minutes. Keep this terminal open; press Ctrl+C to stop.");
setInterval(() => void saveSnapshot().catch((error) => console.error(`[${new Date().toISOString()}] Snapshot failed:`, error.message)), intervalMs);
