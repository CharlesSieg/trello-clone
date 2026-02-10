const express = require('express');
const pool = require('../db');
const router = express.Router();

// GET /api/boards - List all boards
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM boards ORDER BY position ASC, created_at DESC'
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch boards' });
  }
});

// POST /api/boards - Create board
router.post('/', async (req, res) => {
  try {
    const { title, description, background } = req.body;
    if (!title) return res.status(400).json({ error: 'Title is required' });

    const posResult = await pool.query('SELECT COALESCE(MAX(position), -1) + 1 as pos FROM boards');
    const position = posResult.rows[0].pos;

    const { rows } = await pool.query(
      `INSERT INTO boards (title, description, background, position)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [title, description || '', background || '#0079bf', position]
    );

    // Log activity
    await pool.query(
      `INSERT INTO activities (board_id, action, details)
       VALUES ($1, $2, $3)`,
      [rows[0].id, 'board_created', JSON.stringify({ title })]
    );

    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create board' });
  }
});

// GET /api/boards/:id - Get board with lists, cards, labels
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { include_archived } = req.query;

    const boardResult = await pool.query('SELECT * FROM boards WHERE id = $1', [id]);
    if (boardResult.rows.length === 0) {
      return res.status(404).json({ error: 'Board not found' });
    }

    const board = boardResult.rows[0];

    // Get lists
    let listQuery = 'SELECT * FROM lists WHERE board_id = $1';
    if (!include_archived) listQuery += ' AND archived = false';
    listQuery += ' ORDER BY position ASC';
    const listsResult = await pool.query(listQuery, [id]);

    // Get cards for all lists
    const listIds = listsResult.rows.map(l => l.id);
    let cards = [];
    if (listIds.length > 0) {
      let cardQuery = `
        SELECT c.*,
          COALESCE(
            (SELECT json_agg(json_build_object('id', l.id, 'name', l.name, 'color', l.color))
             FROM card_labels cl JOIN labels l ON l.id = cl.label_id
             WHERE cl.card_id = c.id), '[]'
          ) as labels,
          (SELECT COUNT(*) FROM checklists ch
           JOIN checklist_items ci ON ci.checklist_id = ch.id
           WHERE ch.card_id = c.id)::int as total_checklist_items,
          (SELECT COUNT(*) FROM checklists ch
           JOIN checklist_items ci ON ci.checklist_id = ch.id
           WHERE ch.card_id = c.id AND ci.completed = true)::int as completed_checklist_items
        FROM cards c
        WHERE c.list_id = ANY($1::uuid[])
      `;
      if (!include_archived) cardQuery += ' AND c.archived = false';
      cardQuery += ' ORDER BY c.position ASC';
      const cardsResult = await pool.query(cardQuery, [listIds]);
      cards = cardsResult.rows;
    }

    // Get labels for board
    const labelsResult = await pool.query(
      'SELECT * FROM labels WHERE board_id = $1 ORDER BY created_at ASC',
      [id]
    );

    // Organize cards by list
    const cardsByList = {};
    for (const card of cards) {
      if (!cardsByList[card.list_id]) cardsByList[card.list_id] = [];
      cardsByList[card.list_id].push(card);
    }

    board.lists = listsResult.rows.map(list => ({
      ...list,
      cards: cardsByList[list.id] || []
    }));

    board.labels = labelsResult.rows;

    res.json(board);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch board' });
  }
});

// PUT /api/boards/:id - Update board
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, background } = req.body;

    const { rows } = await pool.query(
      `UPDATE boards
       SET title = COALESCE($2, title),
           description = COALESCE($3, description),
           background = COALESCE($4, background),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id, title, description, background]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'Board not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update board' });
  }
});

// DELETE /api/boards/:id - Delete board
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { rows } = await pool.query('DELETE FROM boards WHERE id = $1 RETURNING id', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Board not found' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete board' });
  }
});

// PATCH /api/boards/:id/archive - Toggle archive
router.patch('/:id/archive', async (req, res) => {
  try {
    const { id } = req.params;
    const { archived } = req.body;

    const { rows } = await pool.query(
      `UPDATE boards SET archived = $2, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id, archived]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'Board not found' });

    await pool.query(
      `INSERT INTO activities (board_id, action, details) VALUES ($1, $2, $3)`,
      [id, archived ? 'board_archived' : 'board_unarchived', JSON.stringify({ title: rows[0].title })]
    );

    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to archive board' });
  }
});

// PUT /api/boards/reorder - Reorder boards
router.put('/reorder', async (req, res) => {
  try {
    const { board_ids } = req.body;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (let i = 0; i < board_ids.length; i++) {
        await client.query('UPDATE boards SET position = $1 WHERE id = $2', [i, board_ids[i]]);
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
    res.status(500).json({ error: 'Failed to reorder boards' });
  }
});

module.exports = router;
