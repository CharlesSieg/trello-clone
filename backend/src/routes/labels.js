const express = require('express');
const pool = require('../db');
const router = express.Router();

// POST /api/labels - Create label
router.post('/', async (req, res) => {
  try {
    const { board_id, name, color } = req.body;
    if (!board_id || !color) {
      return res.status(400).json({ error: 'board_id and color are required' });
    }

    const { rows } = await pool.query(
      `INSERT INTO labels (board_id, name, color) VALUES ($1, $2, $3) RETURNING *`,
      [board_id, name || '', color]
    );

    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create label' });
  }
});

// PUT /api/labels/:id - Update label
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, color } = req.body;

    const { rows } = await pool.query(
      `UPDATE labels SET name = COALESCE($2, name), color = COALESCE($3, color)
       WHERE id = $1 RETURNING *`,
      [id, name, color]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'Label not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update label' });
  }
});

// DELETE /api/labels/:id - Delete label
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM labels WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete label' });
  }
});

module.exports = router;
