const express = require('express');
const pool = require('../db');
const router = express.Router();

// POST /api/checklists - Create checklist
router.post('/', async (req, res) => {
  try {
    const { card_id, title } = req.body;
    if (!card_id) return res.status(400).json({ error: 'card_id is required' });

    const posResult = await pool.query(
      'SELECT COALESCE(MAX(position), -1) + 1 as pos FROM checklists WHERE card_id = $1',
      [card_id]
    );

    const { rows } = await pool.query(
      `INSERT INTO checklists (card_id, title, position)
       VALUES ($1, $2, $3) RETURNING *`,
      [card_id, title || 'Checklist', posResult.rows[0].pos]
    );

    res.status(201).json({ ...rows[0], items: [] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create checklist' });
  }
});

// PUT /api/checklists/:id - Update checklist
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title } = req.body;

    const { rows } = await pool.query(
      'UPDATE checklists SET title = COALESCE($2, title) WHERE id = $1 RETURNING *',
      [id, title]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'Checklist not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update checklist' });
  }
});

// DELETE /api/checklists/:id - Delete checklist
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM checklists WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete checklist' });
  }
});

// POST /api/checklists/:id/items - Create checklist item
router.post('/:id/items', async (req, res) => {
  try {
    const { id } = req.params;
    const { title } = req.body;
    if (!title) return res.status(400).json({ error: 'title is required' });

    const posResult = await pool.query(
      'SELECT COALESCE(MAX(position), -1) + 1 as pos FROM checklist_items WHERE checklist_id = $1',
      [id]
    );

    const { rows } = await pool.query(
      `INSERT INTO checklist_items (checklist_id, title, position)
       VALUES ($1, $2, $3) RETURNING *`,
      [id, title, posResult.rows[0].pos]
    );

    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create checklist item' });
  }
});

// PUT /api/checklist-items/:id - Update checklist item
router.put('/items/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, completed } = req.body;

    const { rows } = await pool.query(
      `UPDATE checklist_items
       SET title = COALESCE($2, title), completed = COALESCE($3, completed)
       WHERE id = $1 RETURNING *`,
      [id, title, completed]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'Item not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update checklist item' });
  }
});

// DELETE /api/checklist-items/:id - Delete checklist item
router.delete('/items/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM checklist_items WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete checklist item' });
  }
});

module.exports = router;
