const express = require('express');
const pool = require('../db');
const router = express.Router();

// GET /api/export - Export all data
router.get('/export', async (req, res) => {
  try {
    const boards = await pool.query('SELECT * FROM boards ORDER BY position');
    const lists = await pool.query('SELECT * FROM lists ORDER BY position');
    const cards = await pool.query('SELECT * FROM cards ORDER BY position');
    const labels = await pool.query('SELECT * FROM labels ORDER BY created_at');
    const cardLabels = await pool.query('SELECT * FROM card_labels');
    const checklists = await pool.query('SELECT * FROM checklists ORDER BY position');
    const checklistItems = await pool.query('SELECT * FROM checklist_items ORDER BY position');

    res.json({
      version: 1,
      exported_at: new Date().toISOString(),
      data: {
        boards: boards.rows,
        lists: lists.rows,
        cards: cards.rows,
        labels: labels.rows,
        card_labels: cardLabels.rows,
        checklists: checklists.rows,
        checklist_items: checklistItems.rows,
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Export failed' });
  }
});

// POST /api/import - Import data
router.post('/import', async (req, res) => {
  const client = await pool.connect();
  try {
    const { data } = req.body;
    if (!data) return res.status(400).json({ error: 'No data provided' });

    await client.query('BEGIN');

    // Clear existing data
    await client.query('DELETE FROM activities');
    await client.query('DELETE FROM checklist_items');
    await client.query('DELETE FROM checklists');
    await client.query('DELETE FROM card_labels');
    await client.query('DELETE FROM cards');
    await client.query('DELETE FROM labels');
    await client.query('DELETE FROM lists');
    await client.query('DELETE FROM boards');

    // Import boards
    for (const b of (data.boards || [])) {
      await client.query(
        `INSERT INTO boards (id, title, description, background, archived, position, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [b.id, b.title, b.description, b.background, b.archived, b.position, b.created_at, b.updated_at]
      );
    }

    // Import lists
    for (const l of (data.lists || [])) {
      await client.query(
        `INSERT INTO lists (id, board_id, title, position, archived, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [l.id, l.board_id, l.title, l.position, l.archived, l.created_at, l.updated_at]
      );
    }

    // Import labels
    for (const l of (data.labels || [])) {
      await client.query(
        `INSERT INTO labels (id, board_id, name, color, created_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [l.id, l.board_id, l.name, l.color, l.created_at]
      );
    }

    // Import cards
    for (const c of (data.cards || [])) {
      await client.query(
        `INSERT INTO cards (id, list_id, title, description, position, due_date, completed, archived, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [c.id, c.list_id, c.title, c.description, c.position, c.due_date, c.completed, c.archived, c.created_at, c.updated_at]
      );
    }

    // Import card_labels
    for (const cl of (data.card_labels || [])) {
      await client.query(
        'INSERT INTO card_labels (card_id, label_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [cl.card_id, cl.label_id]
      );
    }

    // Import checklists
    for (const ch of (data.checklists || [])) {
      await client.query(
        `INSERT INTO checklists (id, card_id, title, position, created_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [ch.id, ch.card_id, ch.title, ch.position, ch.created_at]
      );
    }

    // Import checklist items
    for (const ci of (data.checklist_items || [])) {
      await client.query(
        `INSERT INTO checklist_items (id, checklist_id, title, completed, position, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [ci.id, ci.checklist_id, ci.title, ci.completed, ci.position, ci.created_at]
      );
    }

    await client.query('COMMIT');
    res.json({ success: true, message: 'Data imported successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Import failed' });
  } finally {
    client.release();
  }
});

module.exports = router;
