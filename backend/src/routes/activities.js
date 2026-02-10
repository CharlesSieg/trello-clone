const express = require('express');
const pool = require('../db');
const router = express.Router();

// GET /api/activities?board_id=xxx
router.get('/', async (req, res) => {
  try {
    const { board_id, limit } = req.query;

    let query = 'SELECT * FROM activities';
    const params = [];

    if (board_id) {
      params.push(board_id);
      query += ` WHERE board_id = $${params.length}`;
    }

    query += ' ORDER BY created_at DESC';

    const maxLimit = Math.min(parseInt(limit) || 50, 200);
    params.push(maxLimit);
    query += ` LIMIT $${params.length}`;

    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch activities' });
  }
});

module.exports = router;
