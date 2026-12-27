import { DurableObject } from "cloudflare:workers";

const MINUTE = 60_000, DAY = 86_400_000, BURST = 4, DAILY = 24;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export const validID = (id) => typeof id === "string" && UUID.test(id);

/* One SQLite-backed object for the whole class, including all deployment versions.
 * Each reservation is committed BEFORE posting to TokenPlan. Failed/uncertain
 * upstream attempts still count. Only a random request ID and timestamp persist.
 */
export class ClassLimit extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.storage = ctx.storage;
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS used (id TEXT PRIMARY KEY, t INTEGER NOT NULL)");
  }
  async reserve(id) {
    if (!validID(id)) return {status:400};
    const now = Date.now();
    const result = this.storage.transactionSync(() => {
      this.sql.exec("DELETE FROM used WHERE t <= ?", now - DAY);
      if (this.sql.exec("SELECT 1 FROM used WHERE id=?", id).toArray().length) return {status:409};
      const all = this.sql.exec("SELECT t FROM used ORDER BY t").toArray();
      const recent = all.filter(({t}) => t > now - MINUTE);
      const expires = all.length >= DAILY ? all[0].t + DAY :
                      recent.length >= BURST ? recent[0].t + MINUTE : 0;
      if (expires) return {status:429, wait:Math.max(1, Math.ceil((expires-now)/1000))};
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
