import { useEffect, useMemo, useState } from "react";
import initSqlJs, { type Database, type QueryExecResult } from "sql.js";
import {
  addRule,
  clearDisk,
  initialAccount,
  removeRule,
  setDns,
  startInstance,
  tickets,
  worldSsh,
  type Account,
} from "./model.ts";
import { challenges, isReadOnlySelect, seedSql } from "./sqlDesk.ts";

const KEY = "csd-v1";

interface Saved {
  account: Account;
  escalated: string[];
  resolved: string[];
  notes: Record<string, string>;
  passed: string[];
}

function blankNotes(): Record<string, string> {
  return Object.fromEntries(tickets.map((ticket) => [ticket.id, ""]));
}

function load(): Saved {
  const empty: Saved = { account: initialAccount(), escalated: [], resolved: [], notes: blankNotes(), passed: [] };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty;
    const saved = JSON.parse(raw) as Saved;
    return {
      account: saved.account?.instances ? saved.account : empty.account,
      escalated: saved.escalated ?? [],
      resolved: saved.resolved ?? [],
      notes: { ...empty.notes, ...saved.notes },
      passed: saved.passed ?? [],
    };
  } catch {
    return empty;
  }
}

interface Grid {
  columns: string[];
  values: string[][];
}

function pack(result: QueryExecResult[]): Grid {
  if (!result[0]) return { columns: [], values: [] };
  return {
    columns: result[0].columns.map((column) => column.toLowerCase()),
    values: result[0].values.map((row) => row.map((cell) => (cell == null ? "" : String(cell)))),
  };
}

export function App() {
  const saved = useMemo(load, []);
  const [account, setAccount] = useState(saved.account);
  const [escalated, setEscalated] = useState(saved.escalated);
  const [resolved, setResolved] = useState(saved.resolved);
  const [notes, setNotes] = useState(saved.notes);
  const [passed, setPassed] = useState(saved.passed);
  const [ticketId, setTicketId] = useState(tickets[0].id);
  const [queueQuery, setQueueQuery] = useState("");
  const [tab, setTab] = useState<"resources" | "sql" | "case">("resources");
  const [selected, setSelected] = useState("i-0web");
  const [sgId, setSgId] = useState("sg-web");
  const [port, setPort] = useState("443");
  const [cidr, setCidr] = useState("0.0.0.0/0");
  const [notice, setNotice] = useState("");
  const [db, setDb] = useState<Database | null>(null);
  const [sqlError, setSqlError] = useState("");
  const [query, setQuery] = useState("SELECT id, priority, host, summary FROM tickets WHERE status = 'open' ORDER BY opened_at;");
  const [grid, setGrid] = useState<Grid | null>(null);
  const [challengeId, setChallengeId] = useState(challenges[0].id);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify({ account, escalated, resolved, notes, passed }));
  }, [account, escalated, resolved, notes, passed]);

  useEffect(() => {
    let live = true;
    void initSqlJs({ locateFile: () => "/sql-wasm.wasm" }).then((SQL) => {
      if (!live) return;
      const database = new SQL.Database();
      database.run(seedSql());
      setDb(database);
    }).catch((error: unknown) => {
      if (live) setSqlError(error instanceof Error ? error.message : "SQL engine failed to load");
    });
    return () => { live = false; };
  }, []);

  const ticket = tickets.find((item) => item.id === ticketId) ?? tickets[0];
  const escalatedNow = escalated.includes(ticket.id);
  const block = ticket.blocked(account);
  const fixed = ticket.solved(account, escalatedNow);
  const noteOk = (notes[ticket.id] ?? "").trim().length >= 40;
  const focus: Record<string, string> = {
    "TCK-441": "i-0web",
    "TCK-442": "i-0api",
    "TCK-443": "i-0old",
    "TCK-444": "i-0files",
    "TCK-445": "i-0batch",
  };

  function runSql(check = false) {
    if (!db) {
      setSqlError("SQL engine is still loading.");
      return;
    }
    if (!isReadOnlySelect(query)) {
      setSqlError("Only one SELECT is allowed. Writes are turned off on this desk.");
      setGrid(null);
      return;
    }
    try {
      const user = pack(db.exec(query));
      setGrid(user);
      setSqlError("");
      if (!check) return;
      const challenge = challenges.find((item) => item.id === challengeId) ?? challenges[0];
      const expected = pack(db.exec(challenge.sql));
      const same = JSON.stringify(user) === JSON.stringify(expected);
      if (!same) {
        setSqlError(user.values.length === expected.values.length
          ? "The shape is close, but the columns, values, or order do not match the question."
          : `That returned ${user.values.length} row${user.values.length === 1 ? "" : "s"}. Read the question again.`);
        return;
      }
      setPassed((prev) => prev.includes(challenge.id) ? prev : [...prev, challenge.id]);
      setSqlError("");
      setNotice(`${challenge.title} matches.`);
    } catch (error) {
      setGrid(null);
      setSqlError(error instanceof Error ? error.message : "Query failed");
    }
  }

  function fileCase() {
    if (block || !fixed || !noteOk) {
      setNotice("The resource is not in the right state yet, or the customer update is still too thin.");
      return;
    }
    setResolved((prev) => prev.includes(ticket.id) ? prev : [...prev, ticket.id]);
    setNotice("Case filed.");
  }

  function resetAll() {
    setAccount(initialAccount());
    setEscalated([]);
    setResolved([]);
    setNotes(blankNotes());
    setNotice("Account restored to the start of the shift.");
  }

  const challenge = challenges.find((item) => item.id === challengeId) ?? challenges[0];

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>Cloud Support Desk</h1>
          <p>Simulated account campus-prod. {resolved.length} of {tickets.length} cases filed. {passed.length} of {challenges.length} SQL checks passed.</p>
          <div className="meter" aria-hidden="true"><i style={{ width: `${(resolved.length / tickets.length) * 100}%` }} /></div>
        </div>
        <div className="tabs">
          {(["resources", "sql", "case"] as const).map((item) => (
            <button key={item} type="button" aria-pressed={tab === item} onClick={() => setTab(item)}>
              {item === "resources" ? "Account" : item === "sql" ? "SQL desk" : "Runbook"}
            </button>
          ))}
          <button className="ghost" type="button" onClick={resetAll}>Reset account</button>
        </div>
      </header>
      <div className="layout">
        <aside className="panel queue">
          <h2>Queue</h2>
          <input className="search" placeholder="Search case or customer" value={queueQuery} onChange={(event) => setQueueQuery(event.target.value)} />
          {tickets.filter((item) => `${item.title} ${item.id} ${item.customer}`.toLowerCase().includes(queueQuery.toLowerCase())).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`ticket${item.id === ticket.id ? " active" : ""}${resolved.includes(item.id) ? " done" : ""}`}
              onClick={() => {
                setTicketId(item.id);
                setSelected(focus[item.id] ?? selected);
                setNotice("");
              }}
            >
              <span className="row">
                <span className={`pill ${item.priority === "P1" ? "" : item.priority.toLowerCase()}`}>{item.priority}</span>
                <span className="muted">{item.id}</span>
              </span>
              <strong>{item.title}</strong>
              <span className="muted">{item.customer}{resolved.includes(item.id) ? " · filed" : ""}</span>
            </button>
          ))}
        </aside>

        <div className="stack">
          {worldSsh(account) && <div className="banner">Port 22 is open to 0.0.0.0/0. That is not a fix. Remove the rule.</div>}
          {notice && <p className={notice.startsWith("Case") || notice.includes("matches") || notice.startsWith("Account") ? "good" : "muted"}>{notice}</p>}

          {tab === "resources" && (
            <>
              <section className="panel">
                <h2>Instances</h2>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Name</th><th>State</th><th>Checks</th><th>Address</th><th>Disk</th><th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {account.instances.map((item) => (
                        <tr key={item.id} className={`pick${selected === item.id ? " selected" : ""}`} onClick={() => setSelected(item.id)}>
                          <td>{item.name}<div className="muted">{item.subnet} · {item.az}</div></td>
                          <td className={item.state === "stopped" ? "bad" : ""}>{item.state}</td>
                          <td className={item.instanceCheck === "impaired" ? "bad" : ""}>
                            {item.state === "stopped" ? "unavailable" : `${item.systemCheck} / ${item.instanceCheck}`}
                          </td>
                          <td>{item.publicIp ?? "no public IP"}<div className="muted">{item.privateIp}</div></td>
                          <td>
                            <div className={`bar${item.diskUsedPct >= 90 ? " warn" : ""}`}><span style={{ width: `${item.diskUsedPct}%` }} /></div>
                            {item.diskUsedPct}%
                          </td>
                          <td>
                            {item.state === "stopped" && <button className="primary" type="button" onClick={(event) => { event.stopPropagation(); setAccount(startInstance(account, item.id)); }}>Start</button>}
                            {item.diskUsedPct >= 90 && <button className="primary" type="button" onClick={(event) => { event.stopPropagation(); setAccount(clearDisk(account, item.id)); }}>Clear archived logs</button>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              <section className="panel">
                <h2>Security groups</h2>
                <div className="rules">
                  {account.groups.map((group) => (
                    <div key={group.id}>
                      <strong>{group.name}</strong> <span className="muted">{group.id}</span>
                      {group.inbound.map((rule, index) => (
                        <div key={`${group.id}-${index}`} className="rule">
                          <span>tcp {rule.port} from {rule.cidr}</span>
                          <span className="muted">{rule.description}</span>
                          <button className="danger" type="button" onClick={() => setAccount(removeRule(account, group.id, index))}>Remove</button>
                        </div>
                      ))}
                    </div>
                  ))}
                  <form className="rule" onSubmit={(event) => {
                    event.preventDefault();
                    const parsed = Number(port);
                    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535 || !cidr.trim()) return;
                    setAccount(addRule(account, sgId, { port: parsed, cidr: cidr.trim(), description: "added during the case" }));
                  }}>
                    <select aria-label="Security group" value={sgId} onChange={(event) => setSgId(event.target.value)}>
                      {account.groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
                    </select>
                    <input aria-label="Port" value={port} onChange={(event) => setPort(event.target.value)} />
                    <input aria-label="CIDR" value={cidr} onChange={(event) => setCidr(event.target.value)} />
                    <button className="primary" type="submit">Add rule</button>
                  </form>
                </div>
              </section>
              <section className="panel">
                <h2>DNS</h2>
                <div className="dns">
                  {account.dns.map((record) => (
                    <form key={record.name} className="dns-row" onSubmit={(event) => event.preventDefault()}>
                      <strong>{record.name}</strong>
                      <input aria-label={record.name} value={record.value} onChange={(event) => setAccount(setDns(account, record.name, event.target.value))} />
                      <span className="muted">A</span>
                    </form>
                  ))}
                </div>
              </section>
            </>
          )}

          {tab === "sql" && (
            <section className="panel">
              <h2>Ticket SQL</h2>
              <p className="muted">The clock for these questions is 2026-12-12 18:00:00. The table is tickets. Writes are rejected.</p>
              <div className="cards">
                {challenges.map((item) => (
                  <button key={item.id} type="button" className={`challenge${passed.includes(item.id) ? " pass" : ""}`} onClick={() => setChallengeId(item.id)}>
                    <strong>{item.title}</strong>{passed.includes(item.id) ? " · passed" : ""}
                    <div className="muted">{item.prompt}</div>
                  </button>
                ))}
              </div>
              <p className="muted">Hint: {challenge.hint}</p>
              <textarea className="sql" aria-label="SQL" value={query} onChange={(event) => setQuery(event.target.value)} spellCheck={false} />
              <div className="row">
                <button className="primary" type="button" onClick={() => runSql(false)}>Run</button>
                <button className="ghost" type="button" onClick={() => runSql(true)}>Check against question</button>
              </div>
              {sqlError && <p className="bad">{sqlError}</p>}
              {grid && (
                <div className="table-wrap">
                  <table>
                    <thead><tr>{grid.columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
                    <tbody>
                      {grid.values.length === 0 && <tr><td>No rows</td></tr>}
                      {grid.values.map((row, index) => (
                        <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {tab === "case" && (
            <section className="panel">
              <h2>{ticket.id} · {ticket.title}</h2>
              <p>{ticket.body}</p>
              <p className="muted">{ticket.runbook}</p>
              <p className={fixed ? "good" : "bad"}>{fixed ? "The account matches the runbook." : "The account does not match the runbook yet."}</p>
              {block && <div className="banner">{block}</div>}
              {ticket.id === "TCK-445" && (
                <button className="ghost" type="button" onClick={() => setEscalated((prev) => prev.includes(ticket.id) ? prev : [...prev, ticket.id])}>
                  {escalatedNow ? "Escalated to network" : "Escalate to network for VPN or a bastion"}
                </button>
              )}
              <label>
                Customer update
                <textarea value={notes[ticket.id] ?? ""} onChange={(event) => setNotes({ ...notes, [ticket.id]: event.target.value })} />
              </label>
              <button className="primary" type="button" onClick={fileCase}>File case</button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
