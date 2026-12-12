# Cloud Support Desk

Live: https://cloud-support-desk.vercel.app

A simulated AWS account for first-level support practice. The instances, security groups, and DNS records are not a real account. The ticket table is a real SQLite database running in the browser, so the SQL you type is actually executed.

Five cases, each with one cause:

- `learn.campus.edu` answers on port 80 and hangs on 443 because the web security group has no HTTPS rule
- `api-1` is stopped, so the health check fails
- `www.campus.edu` still points at the retired host `web-old`
- `files-1` has a full disk and a failed instance status check
- `batch-1` has no public IP. Opening port 22 to the internet is the wrong close. The case is an escalation.

The SQL desk has four checks against the `tickets` table: open P1s, hosts with repeat tickets, open cases older than 8 hours, and resolved work by category. The desk clock is fixed at 2026-12-12 18:00:00 so the answers stay stable.

```bash
npm install
npm run dev
```
