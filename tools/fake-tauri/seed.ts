// Sample notes for the browser harness. Sample text only, not anyone's data.
type Row = Record<string, unknown>;
type J = Record<string, unknown>;

const text = (t: string, marks?: J[]): J => (marks ? { type: "text", text: t, marks } : { type: "text", text: t });
const p = (t: string): J => (t ? { type: "paragraph", content: [text(t)] } : { type: "paragraph" });
const h = (level: number, t: string): J => ({ type: "heading", attrs: { level }, content: [text(t)] });
const quote = (t: string): J => ({ type: "blockquote", content: [p(t)] });
const code = (t: string, language: string | null = null): J => ({ type: "codeBlock", attrs: { language }, content: [text(t)] });
const ul = (items: string[]): J => ({
  type: "bulletList",
  content: items.map((i) => ({ type: "listItem", content: [p(i)] })),
});
const tasks = (items: [boolean, string][]): J => ({
  type: "taskList",
  content: items.map(([checked, t]) => ({ type: "taskItem", attrs: { checked }, content: [p(t)] })),
});
const doc = (...content: J[]): string => JSON.stringify({ type: "doc", content });

const DAY = 86_400_000;
const now = Date.now();

interface Seed {
  id: string;
  title: string;
  folder: string | null;
  ago: number; // days
  pinned?: boolean;
  content: string;
}

const NOTES: Seed[] = [
  {
    id: "deploy", title: "Deploy checklist", folder: "work", ago: 2, pinned: true,
    content: doc(
      h(1, "Deploy checklist"),
      p("Run these in order on the staging host before touching production. ถ้าขั้นไหนล้ม ให้หยุดแล้วแจ้งทีมทันที"),
      h(2, "Steps"),
      tasks([[true, "Pull the latest image"], [false, "Run the database migrations"], [false, "ตรวจ health check ของทุกบริการ"]]),
      code("# staging host\ndocker compose pull\ndocker compose up -d --remove-orphans\ndocker compose ps", "bash"),
      h(2, "Rollback"),
      quote("Never deploy on a Friday afternoon."),
      p("Run the same commands again with the previous tag, then check the logs.")
    ),
  },
  {
    id: "docker", title: "Docker cheatsheet", folder: "work", ago: 5,
    content: doc(
      h(1, "Docker cheatsheet"),
      p("Commands I keep forgetting."),
      h(2, "Cleanup"),
      code('docker system df\ndocker image prune -a --filter "until=72h"', "bash"),
      h(2, "Logs"),
      code("docker compose logs -f --tail=100 api", "bash"),
      p("ใช้ --tail เสมอ ไม่งั้นล็อกยาวจนเลื่อนไม่ไหว")
    ),
  },
  {
    id: "nginx", title: "Nginx reverse proxy", folder: "work", ago: 11,
    content: doc(
      h(1, "Nginx reverse proxy"),
      p("Minimal config for putting the app behind nginx."),
      h(2, "Server block"),
      code("server {\n  listen 80;\n  server_name app.example.com;\n  location / {\n    proxy_pass http://127.0.0.1:8080;\n  }\n}", "nginx"),
      h(2, "Reload"),
      code("nginx -t && systemctl reload nginx", "bash")
    ),
  },
  {
    id: "meeting", title: "สรุปประชุมทีม", folder: "work", ago: 6,
    content: doc(
      h(1, "สรุปประชุมทีม"),
      p("ประชุมทีมประจำสัปดาห์ เรื่องย้ายเซิร์ฟเวอร์และแผนสำรองข้อมูล"),
      h(2, "Decisions"),
      ul(["ย้ายเซิร์ฟเวอร์เช้าวันเสาร์", "Backup ทุกคืนเวลา 02:00", "Owner: Nok"]),
      quote("ถ้าไม่มี rollback plan ก็ไม่ย้าย")
    ),
  },
  {
    id: "vendors", title: "Vendor contacts", folder: "work", ago: 7,
    content: doc(h(1, "Vendor contacts"), p("Who to call, and how fast they answer."), ul(["Network: support@example.com", "Hosting: ticket portal, 4 hour SLA", "ใบเสนอราคา: ติดต่อฝ่ายจัดซื้อ"])),
  },
  {
    id: "kickoff", title: "Kickoff with design", folder: "meetings", ago: 50,
    content: doc(h(1, "Kickoff with design"), p("First call with the design team about the new onboarding."), h(2, "Next"), tasks([[true, "Share the current flow"], [false, "Pick two reference apps"], [false, "นัดรีวิวรอบสอง"]])),
  },
  {
    id: "garden", title: "Garden plan · แผนสวนหลังบ้าน", folder: null, ago: 1,
    content: doc(
      h(1, "Garden plan · แผนสวนหลังบ้าน"),
      p("This spring the back corner becomes a small herb bed. ช่วงแรกขอลองปลูกแค่สามอย่างก่อน แล้วค่อยดูว่าแดดพอไหม"),
      h(2, "Before the weekend"),
      tasks([[true, "Measure the bed: 1.2 × 2.4 m"], [false, "ซื้อดินผสมและปุ๋ยคอก"], [false, "Order seeds: basil, mint, โหระพา"]]),
      quote("Water in the morning, never at noon."),
      code("bed:  1.2 m x 2.4 m\nsoil: 60% loam, 30% compost, 10% sand")
    ),
  },
  {
    id: "buy", title: "Things to buy", folder: null, ago: 9,
    content: doc(h(1, "Things to buy"), tasks([[false, "Printer paper"], [true, "USB-C cable"], [false, "กาแฟดริป"]]), p("Check the price at two shops before ordering online.")),
  },
];

export const SEED_FOLDERS = (): Row[] => [
  { id: "work", name: "Work", color: "#F25C54", sort_order: 0, created_at: now - 90 * DAY },
  { id: "meetings", name: "Meeting notes", color: "#64A6BD", sort_order: 1, created_at: now - 80 * DAY },
];

export const SEED_NOTES = (): Row[] =>
  NOTES.map((n) => ({
    id: n.id,
    title: n.title,
    content: n.content,
    created_at: now - (n.ago + 3) * DAY,
    updated_at: now - n.ago * DAY,
    is_manual_title: 0,
    is_pinned: n.pinned ? 1 : 0,
    folder_id: n.folder,
  }));
