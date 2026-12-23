/* Starts the API: applies any new migrations, loads the starter content once, then listens. */
import { config } from './config.js';
import { migrate } from './migrate.js';
import { seed } from './seed.js';
import { createApp } from './app.js';
import { db } from './db.js';
import { startCampaignWorker } from './campaigns.js';
import { startReminderWorker } from './whatsapp.js';
import { startAutomation } from './automation.js';
import { runPartnerReminders } from './routes/partnersAdmin.js';

await migrate();
await seed();
const server = createApp().listen(config.port, config.host, () => console.log(`admin API on http://${config.host}:${config.port}`));
// campaign emails go out slowly in the background
startCampaignWorker();
// an email reminder about an hour before each booked call
startReminderWorker();
// the team's morning digest and the uptime checks (Settings → Automatic emails)
startAutomation();
// marketers programme: daily staff reminders and meeting notes to marketers
setInterval(() => runPartnerReminders().catch((e) => console.error('[partner-reminders]', e.message)), 5 * 60000).unref();

const stop = () => server.close(() => db.close().finally(() => process.exit(0)));
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
