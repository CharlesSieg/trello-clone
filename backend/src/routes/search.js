const express = require('express');
const pool = require('../db');
const router = express.Router();

// GET /api/search?q=query
router.get('/', async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.trim().length === 0) {
      return res.json({ boards: [], cards: [] });
    }

    const searchTerm = `%${q.trim()}%`;

    // Search boards
    const boardsResult = await pool.query(
      `SELECT id, title, description, background, archived
       FROM boards
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY archived ASC, title ASC
       LIMIT 10`,
      [searchTerm]
    );

    // Search cards
    const cardsResult = await pool.query(
      `SELECT c.id, c.title, c.description, c.archived, c.completed,
              c.list_id, l.title as list_title, l.board_id, b.title as board_title
       FROM cards c
       JOIN lists l ON l.id = c.list_id
       JOIN boards b ON b.id = l.board_id
       WHERE c.title ILIKE $1 OR c.description ILIKE $1
       ORDER BY c.archived ASC, c.updated_at DESC
       LIMIT 20`,
      [searchTerm]
    );

    res.json({
      boards: boardsResult.rows,
      cards: cardsResult.rows
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Search failed' });
  }
});

module.exports = router;
