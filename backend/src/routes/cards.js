const express = require('express');
const pool = require('../db');
const router = express.Router();

// PUT /api/cards/reorder - Reorder cards within a list (must be before /:id)
router.put('/reorder', async (req, res) => {
  try {
    const { list_id, card_ids } = req.body;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (let i = 0; i < card_ids.length; i++) {
        await client.query(
          'UPDATE cards SET position = $1 WHERE id = $2 AND list_id = $3',
          [i, card_ids[i], list_id]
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
    res.status(500).json({ error: 'Failed to reorder cards' });
  }
});

// POST /api/cards - Create card
router.post('/', async (req, res) => {
  try {
    const { list_id, title, description } = req.body;
    if (!list_id || !title) {
      return res.status(400).json({ error: 'list_id and title are required' });
    }

    const posResult = await pool.query(
      'SELECT COALESCE(MAX(position), -1) + 1 as pos FROM cards WHERE list_id = $1',
      [list_id]
    );

    const { rows } = await pool.query(
      `INSERT INTO cards (list_id, title, description, position)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [list_id, title, description || '', posResult.rows[0].pos]
    );

    const card = { ...rows[0], labels: [], total_checklist_items: 0, completed_checklist_items: 0 };

    // Log activity
    const listResult = await pool.query('SELECT board_id FROM lists WHERE id = $1', [list_id]);
    if (listResult.rows.length > 0) {
      await pool.query(
        `INSERT INTO activities (board_id, card_id, action, details) VALUES ($1, $2, $3, $4)`,
        [listResult.rows[0].board_id, card.id, 'card_created', JSON.stringify({ title })]
      );
    }

    res.status(201).json(card);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create card' });
  }
});

// GET /api/cards/:id - Get card with all details
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const cardResult = await pool.query(`
      SELECT c.*,
        COALESCE(
          (SELECT json_agg(json_build_object('id', l.id, 'name', l.name, 'color', l.color))
           FROM card_labels cl JOIN labels l ON l.id = cl.label_id
           WHERE cl.card_id = c.id), '[]'
        ) as labels
      FROM cards c
      WHERE c.id = $1
    `, [id]);

    if (cardResult.rows.length === 0) {
      return res.status(404).json({ error: 'Card not found' });
    }

    const card = cardResult.rows[0];

    // Get checklists with items
    const checklistsResult = await pool.query(
      'SELECT * FROM checklists WHERE card_id = $1 ORDER BY position ASC',
      [id]
    );

    const checklists = [];
    for (const cl of checklistsResult.rows) {
      const itemsResult = await pool.query(
        'SELECT * FROM checklist_items WHERE checklist_id = $1 ORDER BY position ASC',
        [cl.id]
      );
      checklists.push({ ...cl, items: itemsResult.rows });
    }

    card.checklists = checklists;

    // Get activities for this card
    const activitiesResult = await pool.query(
      'SELECT * FROM activities WHERE card_id = $1 ORDER BY created_at DESC LIMIT 20',
      [id]
    );
    card.activities = activitiesResult.rows;

    res.json(card);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch card' });
  }
});

// PUT /api/cards/:id - Update card
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, due_date, completed } = req.body;

    const { rows } = await pool.query(
      `UPDATE cards
       SET title = COALESCE($2, title),
           description = COALESCE($3, description),
           due_date = $4,
           completed = COALESCE($5, completed),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id, title, description, due_date !== undefined ? due_date : undefined, completed]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'Card not found' });

    // Get the board_id for activity logging
    const listResult = await pool.query('SELECT board_id FROM lists WHERE id = $1', [rows[0].list_id]);
    if (listResult.rows.length > 0) {
      await pool.query(
        `INSERT INTO activities (board_id, card_id, action, details) VALUES ($1, $2, $3, $4)`,
        [listResult.rows[0].board_id, id, 'card_updated', JSON.stringify({ title: rows[0].title })]
      );
    }

    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update card' });
  }
});

// DELETE /api/cards/:id - Delete card
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { rows } = await pool.query('DELETE FROM cards WHERE id = $1 RETURNING *', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Card not found' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete card' });
  }
});

// PATCH /api/cards/:id/archive - Toggle archive
router.patch('/:id/archive', async (req, res) => {
  try {
    const { id } = req.params;
    const { archived } = req.body;

    const { rows } = await pool.query(
      `UPDATE cards SET archived = $2, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id, archived]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'Card not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to archive card' });
  }
});

// PUT /api/cards/:id/move - Move card to different list
router.put('/:id/move', async (req, res) => {
  try {
    const { id } = req.params;
    const { list_id, position } = req.body;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Get current card info
      const cardResult = await client.query('SELECT * FROM cards WHERE id = $1', [id]);
      if (cardResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Card not found' });
      }

      const card = cardResult.rows[0];
      const oldListId = card.list_id;

      // Update card's list and position
      await client.query(
        'UPDATE cards SET list_id = $2, position = $3, updated_at = NOW() WHERE id = $1',
        [id, list_id, position]
      );

      // Reorder cards in the destination list
      const destCards = await client.query(
        'SELECT id FROM cards WHERE list_id = $1 AND id != $2 AND archived = false ORDER BY position ASC',
        [list_id, id]
      );
      const destCardIds = destCards.rows.map(c => c.id);
      destCardIds.splice(position, 0, id);
      for (let i = 0; i < destCardIds.length; i++) {
        await client.query('UPDATE cards SET position = $1 WHERE id = $2', [i, destCardIds[i]]);
      }

      // Reorder source list if different
      if (oldListId !== list_id) {
        const sourceCards = await client.query(
          'SELECT id FROM cards WHERE list_id = $1 AND archived = false ORDER BY position ASC',
          [oldListId]
        );
        for (let i = 0; i < sourceCards.rows.length; i++) {
          await client.query('UPDATE cards SET position = $1 WHERE id = $2', [i, sourceCards.rows[i].id]);
        }
      }

      await client.query('COMMIT');

      // Log activity
      const listResult = await pool.query('SELECT board_id, title FROM lists WHERE id = $1', [list_id]);
      const oldListResult = await pool.query('SELECT title FROM lists WHERE id = $1', [oldListId]);
      if (listResult.rows.length > 0) {
        await pool.query(
          `INSERT INTO activities (board_id, card_id, action, details) VALUES ($1, $2, $3, $4)`,
          [listResult.rows[0].board_id, id, 'card_moved',
           JSON.stringify({
             title: card.title,
             from: oldListResult.rows[0]?.title,
             to: listResult.rows[0].title
           })]
        );
      }

      res.json({ success: true });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to move card' });
  }
});

// POST /api/cards/:id/labels - Add label to card
router.post('/:id/labels', async (req, res) => {
  try {
    const { id } = req.params;
    const { label_id } = req.body;

    await pool.query(
      'INSERT INTO card_labels (card_id, label_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [id, label_id]
    );

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add label' });
  }
});

// DELETE /api/cards/:id/labels/:labelId - Remove label from card
router.delete('/:id/labels/:labelId', async (req, res) => {
  try {
    const { id, labelId } = req.params;
    await pool.query('DELETE FROM card_labels WHERE card_id = $1 AND label_id = $2', [id, labelId]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to remove label' });
  }
});

module.exports = router;
