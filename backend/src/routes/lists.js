const express = require('express');
const pool = require('../db');
const router = express.Router();

// PUT /api/lists/reorder - Reorder lists (must be before /:id)
router.put('/reorder', async (req, res) => {
  try {
    const { board_id, list_ids } = req.body;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (let i = 0; i < list_ids.length; i++) {
        await client.query(
          'UPDATE lists SET position = $1 WHERE id = $2 AND board_id = $3',
          [i, list_ids[i], board_id]
        );
      }
      await client.query('COMMIT');
      res.json({ success: true });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to reorder lists' });
  }
});

// POST /api/lists - Create list
router.post('/', async (req, res) => {
  try {
    const { board_id, title } = req.body;
    if (!board_id || !title) {
      return res.status(400).json({ error: 'board_id and title are required' });
    }

    const posResult = await pool.query(
      'SELECT COALESCE(MAX(position), -1) + 1 as pos FROM lists WHERE board_id = $1',
      [board_id]
    );

    const { rows } = await pool.query(
      `INSERT INTO lists (board_id, title, position)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [board_id, title, posResult.rows[0].pos]
    );

    await pool.query(
      `INSERT INTO activities (board_id, action, details) VALUES ($1, $2, $3)`,
      [board_id, 'list_created', JSON.stringify({ title })]
    );

    res.status(201).json({ ...rows[0], cards: [] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create list' });
  }
});

// PUT /api/lists/:id - Update list
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title } = req.body;

    const { rows } = await pool.query(
      `UPDATE lists SET title = COALESCE($2, title), updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [id, title]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'List not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update list' });
  }
});

// DELETE /api/lists/:id - Delete list
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { rows } = await pool.query('DELETE FROM lists WHERE id = $1 RETURNING *', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'List not found' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete list' });
  }
});

// PATCH /api/lists/:id/archive - Toggle archive
router.patch('/:id/archive', async (req, res) => {
  try {
    const { id } = req.params;
    const { archived } = req.body;

    const { rows } = await pool.query(
      `UPDATE lists SET archived = $2, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id, archived]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'List not found' });

    await pool.query(
      `INSERT INTO activities (board_id, action, details) VALUES ($1, $2, $3)`,
      [rows[0].board_id, archived ? 'list_archived' : 'list_unarchived', JSON.stringify({ title: rows[0].title })]
    );

    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to archive list' });
  }
});

module.exports = router;
