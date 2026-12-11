// One reminder pass from the command line: `npm run reminders`. Safe to run any time.
import { runReminderPass } from "../src/lib/reminders";
import { db } from "../src/lib/db";

runReminderPass()
  .then((r) => console.log(`checked ${r.checked} clients, sent ${r.sent} reminders`))
  .finally(() => db.$disconnect());
