export interface TicketRow {
  id: string;
  opened: string;
  priority: string;
  status: string;
  host: string;
  category: string;
  assignee: string;
  summary: string;
}

export const ticketRows: TicketRow[] = [
  { id: "TCK-441", opened: "2026-12-12 16:40:00", priority: "P1", status: "open", host: "web-a", category: "security-group", assignee: "unassigned", summary: "HTTPS times out" },
  { id: "TCK-442", opened: "2026-12-12 16:10:00", priority: "P1", status: "open", host: "api-1", category: "app", assignee: "unassigned", summary: "API health failing" },
  { id: "TCK-443", opened: "2026-12-12 15:05:00", priority: "P2", status: "open", host: "web-old", category: "dns", assignee: "unassigned", summary: "www points at retired host" },
  { id: "TCK-444", opened: "2026-12-12 09:20:00", priority: "P2", status: "open", host: "files-1", category: "disk", assignee: "unassigned", summary: "Uploads fail, disk full" },
  { id: "TCK-445", opened: "2026-12-12 11:00:00", priority: "P3", status: "open", host: "batch-1", category: "access", assignee: "unassigned", summary: "SSH from home fails" },
  { id: "TCK-410", opened: "2026-12-12 07:15:00", priority: "P1", status: "open", host: "files-1", category: "disk", assignee: "mina", summary: "Morning disk alert still open" },
  { id: "TCK-408", opened: "2026-12-12 08:05:00", priority: "P2", status: "open", host: "web-a", category: "app", assignee: "ravi", summary: "Sticky session report from exams" },
  { id: "TCK-390", opened: "2026-12-11 13:00:00", priority: "P3", status: "resolved", host: "web-a", category: "dns", assignee: "mina", summary: "TTL lowered before cutover" },
  { id: "TCK-388", opened: "2026-12-11 10:12:00", priority: "P2", status: "resolved", host: "files-1", category: "disk", assignee: "ravi", summary: "Log archive filled /var" },
  { id: "TCK-381", opened: "2026-12-10 18:40:00", priority: "P2", status: "resolved", host: "files-1", category: "disk", assignee: "mina", summary: "Upload volume at 96 percent" },
  { id: "TCK-376", opened: "2026-12-10 09:05:00", priority: "P3", status: "resolved", host: "api-1", category: "app", assignee: "ravi", summary: "API restart after patch" },
  { id: "TCK-370", opened: "2026-12-09 16:22:00", priority: "P1", status: "resolved", host: "api-1", category: "app", assignee: "mina", summary: "Grades API 504" },
  { id: "TCK-366", opened: "2026-12-09 11:18:00", priority: "P2", status: "resolved", host: "web-a", category: "security-group", assignee: "ravi", summary: "Port 443 missing after rebuild" },
  { id: "TCK-360", opened: "2026-12-08 15:45:00", priority: "P3", status: "resolved", host: "batch-1", category: "access", assignee: "mina", summary: "Bastion request for vendor" },
  { id: "TCK-355", opened: "2026-12-08 08:30:00", priority: "P2", status: "resolved", host: "web-old", category: "dns", assignee: "ravi", summary: "Old name left in a bookmark" },
  { id: "TCK-349", opened: "2026-12-07 19:10:00", priority: "P1", status: "resolved", host: "api-1", category: "app", assignee: "mina", summary: "API process not listening" },
  { id: "TCK-344", opened: "2026-12-07 12:00:00", priority: "P2", status: "resolved", host: "files-1", category: "disk", assignee: "ravi", summary: "Cleared week-old logs" },
  { id: "TCK-340", opened: "2026-12-06 17:25:00", priority: "P3", status: "resolved", host: "web-a", category: "app", assignee: "mina", summary: "Cache header question" },
  { id: "TCK-336", opened: "2026-12-06 09:40:00", priority: "P2", status: "resolved", host: "api-1", category: "app", assignee: "ravi", summary: "Health path returned 500" },
  { id: "TCK-330", opened: "2026-12-05 14:15:00", priority: "P2", status: "resolved", host: "web-a", category: "dns", assignee: "mina", summary: "Staging name pointed at prod" },
  { id: "TCK-328", opened: "2026-12-05 10:05:00", priority: "P3", status: "resolved", host: "batch-1", category: "access", assignee: "ravi", summary: "VPN group missing one user" },
  { id: "TCK-321", opened: "2026-12-04 16:50:00", priority: "P1", status: "resolved", host: "web-a", category: "app", assignee: "mina", summary: "Homepage 502 during deploy" },
  { id: "TCK-318", opened: "2026-12-04 08:20:00", priority: "P2", status: "resolved", host: "api-1", category: "app", assignee: "ravi", summary: "Pool exhausted under exam load" },
];

function quote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

export function seedSql(): string {
  const values = ticketRows.map((row) => `(${[row.id, row.opened, row.priority, row.status, row.host, row.category, row.assignee, row.summary].map(quote).join(", ")})`).join(",\n");
  return `
    CREATE TABLE tickets (
      id TEXT PRIMARY KEY,
      opened_at TEXT,
      priority TEXT,
      status TEXT,
      host TEXT,
      category TEXT,
      assignee TEXT,
      summary TEXT
    );
    INSERT INTO tickets (id, opened_at, priority, status, host, category, assignee, summary) VALUES
    ${values};
  `;
}

export interface Challenge {
  id: string;
  title: string;
  prompt: string;
  hint: string;
  sql: string;
}

export const challenges: Challenge[] = [
  {
    id: "open-p1",
    title: "Open P1 queue",
    prompt: "Return id, host, and summary for open P1 tickets, oldest first.",
    hint: "Filter status and priority, then order by opened_at.",
    sql: "SELECT id, host, summary FROM tickets WHERE status = 'open' AND priority = 'P1' ORDER BY opened_at ASC",
  },
  {
    id: "repeat-hosts",
    title: "Hosts that keep coming back",
    prompt: "Return host and ticket_count for hosts with 3 or more tickets, busiest first.",
    hint: "GROUP BY host, filter with HAVING, and count every row for that host.",
    sql: "SELECT host, COUNT(*) AS ticket_count FROM tickets GROUP BY host HAVING COUNT(*) >= 3 ORDER BY ticket_count DESC, host ASC",
  },
  {
    id: "aging",
    title: "Open cases older than 8 hours",
    prompt: "The desk clock is 2026-12-12 18:00:00. Return id, host, and opened_at for open tickets opened before 10:00 that day, oldest first.",
    hint: "Compare opened_at to the timestamp 2026-12-12 10:00:00 and keep status = 'open'.",
    sql: "SELECT id, host, opened_at FROM tickets WHERE status = 'open' AND opened_at < '2026-12-12 10:00:00' ORDER BY opened_at ASC",
  },
  {
    id: "resolved-category",
    title: "Where resolved work actually went",
    prompt: "Return category and resolved_count for resolved tickets only, highest count first.",
    hint: "Filter status = 'resolved', group by category, and order by the count.",
    sql: "SELECT category, COUNT(*) AS resolved_count FROM tickets WHERE status = 'resolved' GROUP BY category ORDER BY resolved_count DESC, category ASC",
  },
];

export function isReadOnlySelect(sql: string): boolean {
  const compact = sql.trim().replace(/;+\s*$/, "");
  if (compact.includes(";")) return false;
  return /^select\b/i.test(compact) && !/\b(insert|update|delete|drop|alter|attach|pragma|create)\b/i.test(compact);
}
