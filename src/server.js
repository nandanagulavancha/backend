import express from 'express';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { query, pool } from './db.js';
import { validateSubmission } from './validation.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 4000);
const HOST = process.env.HOST || '0.0.0.0';

app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({ limit: '32kb' }));

app.get('/health', async (_req, res) => {
  try {
    await query('SELECT 1');
    return res.status(200).json({ status: 'ok' });
  } catch (_err) {
    return res.status(503).json({ status: 'unavailable' });
  }
});

app.post('/submit-preferences', async (req, res) => {
  const validation = validateSubmission(req.body);

  if (!validation.ok) {
    return res.status(400).json({
      success: false,
      message: validation.message
    });
  }

  const { team_id, submitted_by, first_preference, second_preference, third_preference } = validation.data;

  try {
    const result = await query(
      `INSERT INTO problem_preference_submissions (
        team_id, submitted_by, first_preference, second_preference, third_preference
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING team_id, submitted_by, first_preference, second_preference, third_preference, created_at`,
      [team_id, submitted_by, first_preference, second_preference, third_preference]
    );

    return res.status(201).json({
      success: true,
      message: 'Preferences submitted successfully.',
      data: result.rows[0]
    });
  } catch (error) {
    if (error?.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'This team_id has already submitted preferences.'
      });
    }

    console.error('POST /submit-preferences failed:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error.'
    });
  }
});

app.get('/submissions', async (_req, res) => {
  try {
    const result = await query(
      `SELECT team_id, submitted_by, first_preference, second_preference, third_preference, created_at
       FROM problem_preference_submissions
       ORDER BY created_at DESC`
    );

    return res.status(200).json({
      success: true,
      count: result.rowCount,
      data: result.rows
    });
  } catch (error) {
    console.error('GET /submissions failed:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error.'
    });
  }
});

app.get('/submission/:teamId', async (req, res) => {
  const teamId = req.params.teamId?.trim();

  if (!teamId) {
    return res.status(400).json({
      success: false,
      message: 'teamId path parameter is required.'
    });
  }

  try {
    const result = await query(
      `SELECT team_id, submitted_by, first_preference, second_preference, third_preference, created_at
       FROM problem_preference_submissions
       WHERE team_id = $1
       LIMIT 1`,
      [teamId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Submission not found for provided teamId.'
      });
    }

    return res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('GET /submission/:teamId failed:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error.'
    });
  }
});

app.use((_req, res) => {
  return res.status(404).json({
    success: false,
    message: 'Route not found.'
  });
});

const server = app.listen(PORT, HOST, () => {
  console.log(`Server listening on ${HOST}:${PORT}`);
});

server.on('error', (err) => {
  console.error('HTTP server startup error:', err);
});

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down...`);

  server.close(async () => {
    if (pool) {
      await pool.end();
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
});
