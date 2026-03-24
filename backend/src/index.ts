import { createApplication } from "@specific-dev/framework";
import * as appSchema from './db/schema/schema.js';
import * as authSchema from './db/schema/auth-schema.js';
import { registerProfileRoutes } from './routes/profiles.js';
import { registerQuestionRoutes } from './routes/questions.js';
import { registerTimetableRoutes } from './routes/timetable.js';
import { registerWeakTopicRoutes } from './routes/weakTopics.js';
import { registerPracticeRoutes } from './routes/practice.js';
import { registerChallengeRoutes } from './routes/challenges.js';
import { registerVoiceCheckRoutes } from './routes/voiceCheck.js';
import { registerStatsRoutes } from './routes/stats.js';

const schema = { ...appSchema, ...authSchema };

export const app = await createApplication(schema);
export type App = typeof app;

app.withAuth();

// Register all route modules
registerProfileRoutes(app);
registerQuestionRoutes(app);
registerTimetableRoutes(app);
registerWeakTopicRoutes(app);
registerPracticeRoutes(app);
registerChallengeRoutes(app);
registerVoiceCheckRoutes(app);
registerStatsRoutes(app);

await app.run();
app.logger.info('StudyAI application running');
