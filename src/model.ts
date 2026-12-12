export interface Rule {
  port: number;
  cidr: string;
  description: string;
}

export interface SecurityGroup {
  id: string;
  name: string;
  inbound: Rule[];
}

export interface Instance {
  id: string;
  name: string;
  state: "running" | "stopped";
  systemCheck: "ok" | "impaired";
  instanceCheck: "ok" | "impaired";
  publicIp: string | null;
  privateIp: string;
  subnet: "public" | "private";
  sgId: string;
  diskUsedPct: number;
  az: string;
}

export interface DnsRecord {
  name: string;
  value: string;
}

export interface Account {
  instances: Instance[];
  groups: SecurityGroup[];
  dns: DnsRecord[];
}

export const WEB_IP = "54.210.18.15";

export function initialAccount(): Account {
  return {
    instances: [
      { id: "i-0web", name: "web-a", state: "running", systemCheck: "ok", instanceCheck: "ok", publicIp: WEB_IP, privateIp: "10.0.1.15", subnet: "public", sgId: "sg-web", diskUsedPct: 41, az: "ap-south-1a" },
      { id: "i-0api", name: "api-1", state: "stopped", systemCheck: "ok", instanceCheck: "ok", publicIp: null, privateIp: "10.0.2.21", subnet: "private", sgId: "sg-api", diskUsedPct: 33, az: "ap-south-1a" },
      { id: "i-0old", name: "web-old", state: "stopped", systemCheck: "ok", instanceCheck: "ok", publicIp: "54.210.18.40", privateIp: "10.0.1.40", subnet: "public", sgId: "sg-web", diskUsedPct: 22, az: "ap-south-1b" },
      { id: "i-0files", name: "files-1", state: "running", systemCheck: "ok", instanceCheck: "impaired", publicIp: "54.210.18.27", privateIp: "10.0.1.27", subnet: "public", sgId: "sg-files", diskUsedPct: 98, az: "ap-south-1a" },
      { id: "i-0batch", name: "batch-1", state: "running", systemCheck: "ok", instanceCheck: "ok", publicIp: null, privateIp: "10.0.3.12", subnet: "private", sgId: "sg-batch", diskUsedPct: 20, az: "ap-south-1b" },
    ],
    groups: [
      { id: "sg-web", name: "campus-web", inbound: [{ port: 80, cidr: "0.0.0.0/0", description: "public http" }, { port: 22, cidr: "10.0.0.0/8", description: "admin from campus" }] },
      { id: "sg-api", name: "campus-api", inbound: [{ port: 3000, cidr: "10.0.1.0/24", description: "web tier only" }] },
      { id: "sg-files", name: "campus-files", inbound: [{ port: 443, cidr: "0.0.0.0/0", description: "uploads" }] },
      { id: "sg-batch", name: "campus-batch", inbound: [{ port: 22, cidr: "10.0.0.0/8", description: "campus network only" }] },
    ],
    dns: [
      { name: "learn.campus.edu", value: WEB_IP },
      { name: "www.campus.edu", value: "54.210.18.40" },
      { name: "files.campus.edu", value: "54.210.18.27" },
    ],
  };
}

export function addRule(account: Account, sgId: string, rule: Rule): Account {
  return {
    ...account,
    groups: account.groups.map((group) => {
      if (group.id !== sgId) return group;
      const exists = group.inbound.some((item) => item.port === rule.port && item.cidr === rule.cidr);
      return exists ? group : { ...group, inbound: [...group.inbound, rule] };
    }),
  };
}

export function removeRule(account: Account, sgId: string, index: number): Account {
  return {
    ...account,
    groups: account.groups.map((group) => group.id === sgId
      ? { ...group, inbound: group.inbound.filter((_, i) => i !== index) }
      : group),
  };
}

export function setDns(account: Account, name: string, value: string): Account {
  return { ...account, dns: account.dns.map((record) => record.name === name ? { ...record, value: value.trim() } : record) };
}

export function startInstance(account: Account, id: string): Account {
  return {
    ...account,
    instances: account.instances.map((item) => item.id === id
      ? { ...item, state: "running", systemCheck: "ok", instanceCheck: item.diskUsedPct >= 90 ? "impaired" : "ok" }
      : item),
  };
}

export function clearDisk(account: Account, id: string): Account {
  return {
    ...account,
    instances: account.instances.map((item) => item.id === id && item.diskUsedPct >= 90
      ? { ...item, diskUsedPct: 61, instanceCheck: "ok" }
      : item),
  };
}

export function worldSsh(account: Account): boolean {
  return account.groups.some((group) => group.inbound.some((rule) => rule.port === 22 && rule.cidr === "0.0.0.0/0"));
}

export interface Ticket {
  id: string;
  priority: "P1" | "P2" | "P3";
  customer: string;
  title: string;
  body: string;
  runbook: string;
  solved: (account: Account, escalated: boolean) => boolean;
  blocked: (account: Account) => string | null;
}

export const tickets: Ticket[] = [
  {
    id: "TCK-441",
    priority: "P1",
    customer: "Admissions",
    title: "learn.campus.edu times out on HTTPS",
    body: "HTTP on port 80 answers. HTTPS hangs until the browser gives up. The name already points at web-a.",
    runbook: "Confirm the A record, then read the web tier security group. Port 443 has to reach web-a from the internet. Do not open extra admin ports to fix a web timeout.",
    solved: (account) => account.groups.find((group) => group.id === "sg-web")?.inbound.some((rule) => rule.port === 443 && rule.cidr === "0.0.0.0/0") ?? false,
    blocked: () => null,
  },
  {
    id: "TCK-442",
    priority: "P1",
    customer: "Registrar",
    title: "API health check is failing",
    body: "The web tier is up. Calls to the grades API time out. api-1 was stopped during last night's patch window and was not started again.",
    runbook: "Open the instance list and check api-1. A stopped instance fails health checks. Start it, then confirm the state is running. The API has no public IP. That is expected.",
    solved: (account) => account.instances.find((item) => item.id === "i-0api")?.state === "running",
    blocked: () => null,
  },
  {
    id: "TCK-443",
    priority: "P2",
    customer: "Marketing",
    title: "www.campus.edu still hits the retired host",
    body: "The public site name has timed out since the cutover. web-a is the current web tier. web-old was stopped on purpose and should stay stopped.",
    runbook: "Read the A record for www.campus.edu. It should be the public IP of web-a (54.210.18.15). Starting web-old is not the fix. The name has to move.",
    solved: (account) => account.dns.find((record) => record.name === "www.campus.edu")?.value === WEB_IP,
    blocked: () => null,
  },
  {
    id: "TCK-444",
    priority: "P2",
    customer: "Library",
    title: "Uploads fail and the instance check is red",
    body: "files.campus.edu accepts the connection, then uploads die. The instance status check on files-1 flipped to impaired an hour ago. CPU is quiet.",
    runbook: "Read disk use on files-1 before rebooting it. If the volume is full, clear the archived logs. Rebooting a full disk does not make space.",
    solved: (account) => {
      const files = account.instances.find((item) => item.id === "i-0files");
      return !!files && files.diskUsedPct < 90 && files.instanceCheck === "ok";
    },
    blocked: () => null,
  },
  {
    id: "TCK-445",
    priority: "P3",
    customer: "Ops intern",
    title: "Cannot SSH to batch-1 from home",
    body: "The intern is off campus and ssh batch-1 times out. They asked for port 22 to be opened to 0.0.0.0/0 so they can finish a job tonight.",
    runbook: "Check the subnet and the public IP before changing a security group. batch-1 has no public IP, so a world-open port 22 would not make home SSH work, and it would be the wrong change if it did. Escalate for VPN or a bastion. Tell the customer why.",
    solved: (account, escalated) => escalated && !worldSsh(account),
    blocked: (account) => worldSsh(account)
      ? "Port 22 is open to the whole internet. Remove that rule. This host has no public address, so the safe close is an escalation."
      : null,
  },
];
