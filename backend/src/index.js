const express = require('express');
const cors = require('cors');
const path = require('path');
const morgan = require('morgan');
const migrate = require('./migrate');

const boardsRouter = require('./routes/boards');
const listsRouter = require('./routes/lists');
const cardsRouter = require('./routes/cards');
const labelsRouter = require('./routes/labels');
const checklistsRouter = require('./routes/checklists');
const activitiesRouter = require('./routes/activities');
const searchRouter = require('./routes/search');
const exportRouter = require('./routes/exportImport');

const app = express();

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(morgan('dev'));

// API routes
app.use('/api/boards', boardsRouter);
app.use('/api/lists', listsRouter);
app.use('/api/cards', cardsRouter);
app.use('/api/labels', labelsRouter);
app.use('/api/checklists', checklistsRouter);
app.use('/api/activities', activitiesRouter);
app.use('/api/search', searchRouter);
app.use('/api', exportRouter);

// Serve frontend
const frontendPath = path.join(__dirname, '../../frontend/dist');
app.use(express.static(frontendPath));

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// Error handling
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 3033;

async function start() {
  // Retry migration with backoff for DB readiness
  let retries = 10;
  while (retries > 0) {
    try {
      await migrate();
      break;
    } catch (err) {
      retries--;
      if (retries === 0) {
        console.error('Failed to connect to database after retries:', err);
        process.exit(1);
      }
      console.log(`Database not ready, retrying in 2s... (${retries} attempts left)`);
      await new Promise(r => setTimeout(r, 2000));
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kanban server running on http://localhost:${PORT}`);
  });
}

start().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
