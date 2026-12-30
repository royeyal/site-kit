// Runs SQL on a Cloudflare D1 database through the cf command line, for scripts
// on a computer. The project needs the package `cf`.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

/** `database` is its ID. Without `live: true` it is the practice copy on this
    computer, so a script that forgets to say it can't touch the real one.
    `run` is for the tests. */
export function openDatabase({
  database,
  live = false,
  run = promisify(execFile),
}) {
  async function sql(statement) {
    try {
      const { stdout } = await run(
        'npx',
        [
          'cf',
          'd1',
          'raw',
          database,
          ...(live === true ? [] : ['--local']),
          '--sql',
          statement,
        ],
        { maxBuffer: 64e6 }
      );
      return JSON.parse(stdout);
    } catch (error) {
      // The default message repeats the whole statement and hides the reason.
      throw new Error(
        `The database refused: ${error.stderr || error.stdout || error.code || error.message}`
      );
    }
  }

  return {
    sql,
    /** Every row, as objects. */
    async rows(query) {
      const [{ results }] = await sql(query);
      return results.rows.map((row) =>
        Object.fromEntries(row.map((value, i) => [results.columns[i], value]))
      );
    },
    /** One command can't carry everything, so split it into smaller ones. */
    async inBatches(statements, limit = 60_000) {
      const batches = [''];
      for (const statement of statements) {
        if (batches.at(-1).length + statement.length > limit) batches.push('');
        batches[batches.length - 1] += `${statement}\n`;
      }
      for (const batch of batches) await sql(batch);
    },
  };
}
