import pg from "pg";
import XLSX from "xlsx";

const [filename, eventIdInput, category = "Bride's Family"] = process.argv.slice(2);
const eventId = Number(eventIdInput);
const connectionString = process.env.DATABASE_URL ?? process.env.POSTGRES_URL_NON_POOLING ?? process.env.POSTGRES_URL;

if (!connectionString || !filename || !Number.isInteger(eventId) || eventId < 1) {
  console.error('Usage: npm run db:import-guests -- "../Guestlist.xlsx" EVENT_ID "Category"');
  process.exit(1);
}

const workbook = XLSX.readFile(filename);
const sheet = workbook.Sheets.Guestlist ?? workbook.Sheets[workbook.SheetNames[0]];
const sourceRows = XLSX.utils.sheet_to_json(sheet, { defval: null, raw: false });
const text = (value) => {
  const normalized = String(value ?? "").trim();
  return normalized || null;
};
const tableNumber = (value) => {
  const normalized = text(value);
  return normalized?.replace(/^Table\s+/i, "") ?? null;
};

const guests = sourceRows
  .map((source) => ({
    guestNumber: text(source["Guest #"] ?? source.guest_number),
    fullName: text(source["Full Name"] ?? source.full_name),
    email: text(source["Email Address"] ?? source.email)?.toLowerCase() ?? null,
    phone: text(source["Phone Number"] ?? source.phone),
    rsvpStatus: text(source["RSVP Status"] ?? source.rsvp_status),
    whoseGuest: text(source["Whose Guest?"] ?? source.whose_guest),
    tableNumber: tableNumber(source["Table No."] ?? source.table_number),
    tableName: text(source["Table Name"] ?? source.table_name),
    comments: text(source.Notes ?? source.comments),
  }))
  .filter((guest) => guest.fullName);

if (!guests.length) throw new Error("The workbook does not contain any named guests.");

const connection = new pg.Client({ connectionString });
await connection.connect();

try {
  await connection.query("BEGIN");
  const event = await connection.query("SELECT name FROM events WHERE id=$1", [eventId]);
  if (!event.rowCount) throw new Error(`Event ${eventId} does not exist.`);

  let inserted = 0;
  let updated = 0;
  for (const guest of guests) {
    const attending = guest.rsvpStatus?.toLowerCase() === "yes" ? true : null;
    const result = await connection.query(
      `INSERT INTO invitees
        (event_id,guest_number,full_name,email,phone,attending,rsvp_status,whose_guest,category,table_number,table_name,comments)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (event_id,guest_number,category) WHERE guest_number IS NOT NULL
       DO UPDATE SET full_name=EXCLUDED.full_name,email=EXCLUDED.email,phone=EXCLUDED.phone,
         attending=EXCLUDED.attending,rsvp_status=EXCLUDED.rsvp_status,whose_guest=EXCLUDED.whose_guest,
         table_number=EXCLUDED.table_number,table_name=EXCLUDED.table_name,comments=EXCLUDED.comments,
         updated_at=CURRENT_TIMESTAMP
       RETURNING (xmax = 0) AS inserted`,
      [eventId,guest.guestNumber,guest.fullName,guest.email,guest.phone,attending,guest.rsvpStatus,
        guest.whoseGuest,category,guest.tableNumber,guest.tableName,guest.comments],
    );
    if (result.rows[0].inserted) inserted += 1;
    else updated += 1;
  }

  await connection.query("COMMIT");
  console.log(`${event.rows[0].name}: ${inserted} guests inserted, ${updated} updated.`);
} catch (error) {
  await connection.query("ROLLBACK");
  throw error;
} finally {
  await connection.end();
}
