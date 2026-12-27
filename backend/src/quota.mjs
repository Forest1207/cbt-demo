import { DurableObject } from "cloudflare:workers";

const DAY = 86_400_000;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export const validID = (id) => typeof id === "string" && UUID.test(id);

/* Deduplicate a request for 24 hours, including retries across releases. Store only its ID and timestamp. */
export class ClassLimit extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.storage = ctx.storage;
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS used (id TEXT PRIMARY KEY, t INTEGER NOT NULL)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS used_time ON used(t)");
  }
  async reserve(id) {
    if (!validID(id)) return {status:400};
    const now = Date.now();
    const result = this.storage.transactionSync(() => {
      this.sql.exec("DELETE FROM used WHERE t <= ?", now - DAY);
      if (this.sql.exec("SELECT 1 FROM used WHERE id=?", id).toArray().length) return {status:409};
      this.sql.exec("INSERT INTO used(id,t) VALUES(?,?)", id, now);
      return {status:200};
    });
    if (result.status === 200 && (await this.storage.getAlarm()) === null) {
      await this.storage.setAlarm(now + DAY);
    }
    return result;
  }
  async alarm() {
    this.sql.exec("DELETE FROM used WHERE t <= ?", Date.now() - DAY);
    const row = this.sql.exec("SELECT MIN(t) AS t FROM used").one();
    if (row.t !== null) await this.storage.setAlarm(row.t + DAY);
  }
}
